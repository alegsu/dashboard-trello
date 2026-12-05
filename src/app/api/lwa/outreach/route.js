import { NextResponse } from 'next/server';
import { prisma } from '@/utils/prisma';
import nodemailer from 'nodemailer';
import MailComposer from 'nodemailer/lib/mail-composer';
import { ImapFlow } from 'imapflow';
import crypto from 'crypto';
import { getWorkspaceMailConfig } from '../mail-config/route';
import { buildSitohHtmlEmail, buildSitohPlainText } from '@/utils/sitohEmailTemplate';
import { outreachSuppressionKey } from '@/utils/outreachSuppression';
import { syncOutreachToPipeline, backfillWorkspaceOutreachToPipeline } from '@/utils/outreachPipelineSync';

async function detectSentMailbox(imapClient) {
  try {
    const mailboxes = await imapClient.list();
    const bySpecialUse = mailboxes.find(
      (m) => m.specialUse === '\\Sent' || (m.flags && typeof m.flags.has === 'function' && m.flags.has('\\Sent'))
    );
    if (bySpecialUse?.path) return bySpecialUse.path;

    const exact = mailboxes.find((m) =>
      /^(?:inbox[./])?(?:sent|sent items|sent messages|posta inviata|inviata|inviati)$/i.test(String(m.path || m.name || '').trim())
    );
    if (exact?.path) return exact.path;

    const partial = mailboxes.find((m) =>
      /(?:^|[./ ])(?:sent|inviat)/i.test(String(m.path || m.name || ''))
    );
    if (partial?.path) return partial.path;
  } catch (err) {
    console.error('[IMAP Sent detect]', err?.message);
  }
  return 'Sent';
}

function buildRawMimeBuffer(mailOptions) {
  return new Promise((resolve, reject) => {
    const composer = new MailComposer(mailOptions);
    composer.compile().build((err, message) => {
      if (err) reject(err);
      else resolve(message);
    });
  });
}

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

function resolvePublicBaseUrl(request) {
  if (process.env.NEXT_PUBLIC_BASE_URL) return process.env.NEXT_PUBLIC_BASE_URL.replace(/\/+$/, '');
  if (process.env.NEXT_PUBLIC_APP_URL) return process.env.NEXT_PUBLIC_APP_URL.replace(/\/+$/, '');
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL.replace(/^https?:\/\//i, '').replace(/\/+$/, '')}`;
  try {
    return new URL(request.url).origin;
  } catch {
    return 'https://dashboard-trello.vercel.app';
  }
}

// GET /api/lwa/outreach?workspace=... - Storico completo di tutte le attività contattate via mail + stato live in Pipeline
export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const workspace = (searchParams.get('workspace') || 'Sitoh!').trim();

    await backfillWorkspaceOutreachToPipeline(workspace).catch(() => {});

    const [emails, pipelineLeads] = await Promise.all([
      prisma.lwaOutreachEmail.findMany({
        where: { workspace },
        orderBy: { sentAt: 'desc' },
        take: 500
      }),
      prisma.lead.findMany({
        where: { brand: workspace },
        select: {
          id: true,
          companyName: true,
          email: true,
          phone: true,
          status: true,
          stageEnteredAt: true,
          appointmentDate: true
        }
      })
    ]);

    const leadById = new Map(pipelineLeads.map(l => [l.id, l]));
    const leadByEmail = new Map();
    for (const l of pipelineLeads) {
      if (l.email) leadByEmail.set(l.email.trim().toLowerCase(), l);
    }

    const enrichedEmails = emails.map(e => {
      const linked =
        (e.pipelineLeadId && leadById.get(e.pipelineLeadId)) ||
        (e.toEmail && leadByEmail.get(e.toEmail.trim().toLowerCase())) ||
        null;
      return {
        ...e,
        pipelineLead: linked
      };
    });

    const activeEmails = enrichedEmails.filter(e => !e.archivedAt);
    const archivedEmails = enrichedEmails.filter(e => Boolean(e.archivedAt));

    const stats = {
      total: activeEmails.length,
      allTotal: enrichedEmails.length,
      archived: archivedEmails.length,
      sent: activeEmails.filter(e => e.status === 'SENT').length,
      replied: activeEmails.filter(e => e.status === 'REPLIED').length,
      declined: activeEmails.filter(e => e.status === 'DECLINED').length,
      errors: activeEmails.filter(e => e.status === 'ERROR').length
    };

    return NextResponse.json({ emails: enrichedEmails, stats });
  } catch (error) {
    console.error('[LWA Outreach GET]', error);
    return NextResponse.json({ error: 'Errore caricamento storico email' }, { status: 500 });
  }
}

// POST /api/lwa/outreach - Invia email HTML Sitoh! a 1 o più destinatari selezionati
export async function POST(request) {
  try {
    const body = await request.json();
    const workspace = String(body.workspace || 'Sitoh!').trim() || 'Sitoh!';
    const sentById = body.sentById || null;
    const items = Array.isArray(body.items) ? body.items : [];

    if (items.length === 0) {
      return NextResponse.json({ error: 'Nessun destinatario selezionato' }, { status: 400 });
    }

    const cfg = await getWorkspaceMailConfig(workspace);
    if (!cfg.smtpHost || !cfg.smtpUser || !cfg.smtpPass) {
      return NextResponse.json(
        { error: `Server email in uscita (SMTP) non configurato per "${workspace}". Clicca su "⚙️ Server Mail" per inserire SMTP e IMAP.` },
        { status: 400 }
      );
    }

    const transporter = nodemailer.createTransport({
      host: cfg.smtpHost,
      port: parseInt(cfg.smtpPort, 10) || 465,
      secure: cfg.smtpSecure !== false,
      auth: {
        user: cfg.smtpUser,
        pass: cfg.smtpPass
      },
      connectionTimeout: 12000,
      greetingTimeout: 12000,
      tls: { rejectUnauthorized: false }
    });

    const baseUrl = resolvePublicBaseUrl(request);
    const fromAddress = cfg.fromEmail || cfg.smtpUser;
    const fromHeader = cfg.fromName ? `"${cfg.fromName.replace(/"/g, '')}" <${fromAddress}>` : fromAddress;
    const replyToHeader = cfg.replyTo || fromAddress;
    const domainPart = (fromAddress.split('@')[1] || 'sitoh.it').replace(/[^a-z0-9.-]/gi, '');

    const results = [];
    let sentCount = 0;
    let errorCount = 0;
    let skippedCount = 0;
    let savedToSentCount = 0;
    let sentMailboxPath = '';

    // Prepara connessione IMAP opzionale per salvare copia nella cartella "Posta Inviata" dell'host (IMAP APPEND).
    // Su Gmail SMTP la copia in Sent avviene già lato server, quindi la saltiamo per evitare duplicati.
    const isGmailHost = /gmail\.com|googlemail\.com/i.test(`${cfg.smtpHost || ''} ${cfg.imapHost || ''}`);
    let imapClient = null;
    if (!isGmailHost && cfg.imapHost && cfg.imapUser && cfg.imapPass) {
      try {
        imapClient = new ImapFlow({
          host: cfg.imapHost,
          port: parseInt(cfg.imapPort, 10) || 993,
          secure: cfg.imapSecure !== false,
          auth: { user: cfg.imapUser, pass: cfg.imapPass },
          logger: false,
          connectionTimeout: 10000,
          greetingTimeout: 10000,
          tls: { rejectUnauthorized: false }
        });
        await imapClient.connect();
        sentMailboxPath = await detectSentMailbox(imapClient);
      } catch (imapInitErr) {
        console.error('[Outreach IMAP Sent connect skipped]', imapInitErr?.message);
        try { if (imapClient) await imapClient.logout(); } catch {}
        imapClient = null;
      }
    }

    try {
      for (let i = 0; i < items.length; i++) {
        const item = items[i];
        const toEmail = String(item.toEmail || '').trim();
        if (!toEmail || !toEmail.includes('@')) continue;

        const businessName = String(item.businessName || '').trim() || 'Attività';
        const website = String(item.website || '').trim();
        const subject = String(item.subject || `Un'idea pronta per ${businessName} — Sitoh!`).trim();
        const issues = Array.isArray(item.issues) ? item.issues : [];

        const trackingToken = crypto.randomBytes(12).toString('hex');
        const customNoRedirect = String(item.noRedirectUrl ?? cfg.noRedirectUrl ?? 'https://sitoh.it/proposta-sitoh/').trim() || 'https://sitoh.it/proposta-sitoh/';
        const noUrl = `${baseUrl}/api/lwa/outreach/response/${trackingToken}?action=no&redirect=${encodeURIComponent(customNoRedirect)}`;

        let htmlBody;
        if (item.customHtml && String(item.customHtml).trim()) {
          htmlBody = String(item.customHtml)
            .replace(/\{\{NO_URL\}\}/g, noUrl)
            .replace(/https?:\/\/[^"'\s]*\/sitoh-response\/preview\?action=no/gi, noUrl)
            .replace(/\{\{BUSINESS_NAME\}\}/g, businessName)
            .replace(/\{\{WEBSITE\}\}/g, website);
        } else {
          htmlBody = buildSitohHtmlEmail({
            businessName,
            website,
            issues,
            customIntro: item.customIntro || '',
            customClosing: item.customClosing || '',
            yesCtaText: item.yesCtaText || '✅ SÌ, MI INTERESSA! Fammi vedere la demo →',
            noCtaText: item.noCtaText || 'No, non mi interessa',
            ctaUrl: item.ctaUrl || 'https://www.sitoh.it',
            replyEmail: replyToHeader,
            noUrl,
            senderName: cfg.fromName || 'Il team di Sitoh!',
            senderPhone: cfg.senderPhone || '',
            showPricing: item.showPricing !== false
          });
        }

        const textBody = buildSitohPlainText({
          businessName,
          website,
          issues,
          customIntro: item.customIntro || '',
          customClosing: item.customClosing || '',
          ctaUrl: item.ctaUrl || 'https://www.sitoh.it',
          noUrl,
          senderName: cfg.fromName || 'Il team di Sitoh!',
          senderPhone: cfg.senderPhone || '',
          showPricing: item.showPricing !== false
        });

        const generatedMessageId = `<sitoh-${Date.now()}-${crypto.randomBytes(5).toString('hex')}@${domainPart}>`;

        const key = outreachSuppressionKey(workspace, toEmail);
        if (await prisma.systemSetting.findUnique({ where: { key } })) {
          skippedCount++;
          continue;
        }

        try {
          const mailOptions = {
            from: fromHeader,
            to: toEmail,
            replyTo: replyToHeader,
            subject,
            text: textBody,
            html: htmlBody,
            messageId: generatedMessageId,
            date: new Date()
          };
          const info = await transporter.sendMail(mailOptions);

          // Salva copia nella cartella "Posta Inviata" dell'host tramite IMAP APPEND
          if (imapClient && sentMailboxPath) {
            try {
              const rawMime = await buildRawMimeBuffer({
                ...mailOptions,
                messageId: info.messageId || generatedMessageId
              });
              await imapClient.append(sentMailboxPath, rawMime, ['\\Seen'], mailOptions.date);
              savedToSentCount++;
            } catch (appendErr) {
              console.error('[Outreach IMAP APPEND error]', appendErr?.message);
            }
          }

          const record = await prisma.lwaOutreachEmail.create({
            data: {
              trackingToken,
              workspace,
              lwaLeadId: item.lwaLeadId || null,
              businessName,
              website,
              toEmail,
              subject,
              htmlBody,
              messageId: info.messageId || generatedMessageId,
              status: 'SENT',
              sentById,
              sentAt: new Date()
            }
          });

          // Traccia subito l'attività contattata nella Pipeline (colonna 1° Contatto)!
          const pipelineLead = await syncOutreachToPipeline(record, {
            eventType: 'SENT',
            sourceLabel: `Email ${workspace} (LWA)`,
            noteLine: `✉️ Email di presentazione inviata a ${toEmail} — Oggetto: "${subject}"`
          }).catch((syncErr) => {
            console.error('[Outreach->Pipeline sync error]', syncErr?.message);
            return null;
          });

          sentCount++;
          results.push({ ...record, pipelineLeadId: pipelineLead?.id || record.pipelineLeadId });
        } catch (sendErr) {
          const record = await prisma.lwaOutreachEmail.create({
            data: {
              trackingToken,
              workspace,
              lwaLeadId: item.lwaLeadId || null,
              businessName,
              website,
              toEmail,
              subject,
              htmlBody,
              messageId: generatedMessageId,
              status: 'ERROR',
              errorMessage: String(sendErr?.message || 'Errore invio SMTP').slice(0, 300),
              sentById,
              sentAt: new Date()
            }
          });
          errorCount++;
          results.push(record);
        }

        if (i < items.length - 1) {
          await new Promise(r => setTimeout(r, 350));
        }
      }
    } finally {
      if (imapClient) {
        try { await imapClient.logout(); } catch {}
      }
    }

    return NextResponse.json({
      sentCount,
      errorCount,
      skippedCount,
      savedToSentCount,
      sentMailboxPath: savedToSentCount > 0 ? sentMailboxPath : '',
      records: results
    });
  } catch (error) {
    console.error('[LWA Outreach POST]', error);
    return NextResponse.json({ error: error.message || 'Errore durante invio email' }, { status: 500 });
  }
}

// PATCH /api/lwa/outreach - Nasconde/archivia o ripristina email inviate (singole, selezionate, vecchie o rifiutate)
export async function PATCH(request) {
  try {
    const body = await request.json();
    const workspace = String(body.workspace || 'Sitoh!').trim() || 'Sitoh!';
    const archived = body.archived !== false; // true = archivia/nascondi, false = ripristina
    const ids = Array.isArray(body.ids) ? body.ids.filter(Boolean) : [];
    const olderThanDays = Number(body.olderThanDays || 0);
    const statusTarget = body.statusTarget ? String(body.statusTarget).trim().toUpperCase() : '';

    const where = { workspace };

    if (ids.length > 0) {
      where.id = { in: ids };
    } else if (olderThanDays > 0) {
      const cutoff = new Date(Date.now() - olderThanDays * 24 * 60 * 60 * 1000);
      where.sentAt = { lte: cutoff };
      where.archivedAt = null;
      if (statusTarget) where.status = statusTarget;
    } else if (statusTarget) {
      where.status = statusTarget;
      where.archivedAt = null;
    } else {
      return NextResponse.json({ error: 'Specifica ids, olderThanDays o statusTarget' }, { status: 400 });
    }

    const result = await prisma.lwaOutreachEmail.updateMany({
      where,
      data: { archivedAt: archived ? new Date() : null }
    });

    return NextResponse.json({ updatedCount: result.count, archived });
  } catch (error) {
    console.error('[LWA Outreach PATCH]', error);
    return NextResponse.json({ error: error.message || 'Errore aggiornamento archivio email' }, { status: 500 });
  }
}
