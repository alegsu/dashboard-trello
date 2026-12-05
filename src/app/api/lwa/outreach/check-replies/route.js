import { NextResponse } from 'next/server';
import { prisma } from '@/utils/prisma';
import { ImapFlow } from 'imapflow';
import { simpleParser } from 'mailparser';
import { getWorkspaceMailConfig } from '../../mail-config/route';
import { syncOutreachToPipeline, backfillWorkspaceOutreachToPipeline } from '@/utils/outreachPipelineSync';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

function stripHtmlTags(html) {
  return String(html || '')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<blockquote[\s\S]*?<\/blockquote>/gi, ' ')
    .replace(/<div[^>]*class=["'][^"']*gmail_quote[^"']*["'][\s\S]*$/gi, ' ')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/p>/gi, '\n')
    .replace(/<\/div>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'");
}

function cleanReplyText(rawText) {
  let text = String(rawText || '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');

  // Taglia via la parte citata del messaggio precedente (Gmail, Outlook, Apple Mail, Thunderbird, IT/EN)
  const quoteCutPatterns = [
    /\n\s*Il\s+(?:giorno\s+)?[^\n]{6,80}\s+ha\s+scritto\s*:[\s\S]*$/i,
    /\n\s*On\s+[^\n]{6,90}\s+wrote\s*:[\s\S]*$/i,
    /\n\s*-----+\s*(?:Messaggio originale|Original Message|Forwarded message)\s*-----+[\s\S]*$/i,
    /\n\s*Da\s*:\s*[^\n]+\n\s*(?:Inviato|Data|Oggetto|A)\s*:[\s\S]*$/i,
    /\n\s*From\s*:\s*[^\n]+\n\s*(?:Sent|Date|Subject|To)\s*:[\s\S]*$/i,
    /\n\s*_{6,}\s*\n[\s\S]*$/
  ];

  for (const re of quoteCutPatterns) {
    text = text.replace(re, '');
  }

  // Rimuovi eventuali righe citate che iniziano con ">" e firme lunghe "-- "
  const lines = text.split('\n');
  const cleanLines = [];
  for (const line of lines) {
    const trimmed = line.trim();
    if (trimmed.startsWith('>')) continue;
    if (trimmed === '--' && cleanLines.length > 0) break;
    cleanLines.push(line.trimEnd());
  }

  const joined = cleanLines
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  return joined.slice(0, 1200);
}

async function parseCleanReply(rawSource) {
  if (!rawSource) return '';
  try {
    const parsed = await simpleParser(rawSource);
    const baseText = parsed.text && parsed.text.trim()
      ? parsed.text
      : stripHtmlTags(parsed.html || '');
    const cleaned = cleanReplyText(baseText);
    if (cleaned) return cleaned;
    return String(baseText || '').trim().slice(0, 600);
  } catch (err) {
    console.error('[IMAP simpleParser fallback]', err?.message);
    return String(rawSource.toString('utf8') || '').slice(0, 400);
  }
}

function looksCorruptedSnippet(snippet) {
  if (!snippet) return true;
  return /--[0-9a-f]{14,}|â€|Ã«|Ã¨|Ã |ðŸ|ha scritto:\s*>/i.test(snippet);
}

// POST /api/lwa/outreach/check-replies - Controlla la casella IMAP in entrata per risposte alle email inviate
export async function POST(request) {
  let client = null;
  try {
    const body = await request.json();
    const workspace = String(body.workspace || 'Sitoh!').trim() || 'Sitoh!';

    const cfg = await getWorkspaceMailConfig(workspace);
    if (!cfg.imapHost || !cfg.imapUser || !cfg.imapPass) {
      return NextResponse.json(
        { error: `Server email in entrata (IMAP) non configurato per "${workspace}". Apri "⚙️ Server Mail" per inserirlo.` },
        { status: 400 }
      );
    }

    const tracked = await prisma.lwaOutreachEmail.findMany({
      where: { workspace, status: { in: ['SENT', 'REPLIED', 'DECLINED'] } },
      orderBy: { sentAt: 'desc' },
      take: 250
    });

    if (tracked.length === 0) {
      return NextResponse.json({ checkedMessages: 0, newlyReplied: 0, emails: [] });
    }

    const byMessageId = new Map();
    const byRecipientEmail = new Map();
    for (const item of tracked) {
      if (item.messageId) {
        byMessageId.set(item.messageId.trim().toLowerCase(), item);
      }
      const em = String(item.toEmail || '').trim().toLowerCase();
      if (em) {
        if (!byRecipientEmail.has(em)) byRecipientEmail.set(em, []);
        byRecipientEmail.get(em).push(item);
      }
    }

    client = new ImapFlow({
      host: cfg.imapHost,
      port: parseInt(cfg.imapPort, 10) || 993,
      secure: cfg.imapSecure !== false,
      auth: { user: cfg.imapUser, pass: cfg.imapPass },
      logger: false,
      connectionTimeout: 12000,
      greetingTimeout: 12000,
      tls: { rejectUnauthorized: false }
    });

    await client.connect();
    const folder = cfg.imapFolder || 'INBOX';
    const lock = await client.getMailboxLock(folder);

    let checkedMessages = 0;
    let newlyReplied = 0;

    try {
      const totalExists = client.mailbox?.exists || 0;
      if (totalExists > 0) {
        const startSeq = Math.max(1, totalExists - 149);
        const range = `${startSeq}:*`;

        for await (const msg of client.fetch(range, {
          envelope: true,
          headers: ['in-reply-to', 'references'],
          source: { start: 0, maxLength: 65000 }
        })) {
          checkedMessages++;
          const env = msg.envelope || {};
          const fromAddr = String(env.from?.[0]?.address || '').trim().toLowerCase();
          const msgDate = env.date ? new Date(env.date) : new Date();
          const inReplyTo = String(env.inReplyTo || '').trim().toLowerCase();
          const rawHeaders = msg.headers ? msg.headers.toString('utf8').toLowerCase() : '';

          let matchedOutreach = null;

          // 1. Match esatto per In-Reply-To / References
          if (inReplyTo && byMessageId.has(inReplyTo)) {
            matchedOutreach = byMessageId.get(inReplyTo);
          } else {
            for (const [mid, item] of byMessageId.entries()) {
              if (mid && rawHeaders.includes(mid)) {
                matchedOutreach = item;
                break;
              }
            }
          }

          // 2. Match per indirizzo mittente == destinatario contattato (in data successiva all'invio)
          if (!matchedOutreach && fromAddr && byRecipientEmail.has(fromAddr)) {
            const candidates = byRecipientEmail.get(fromAddr);
            matchedOutreach = candidates.find(c => msgDate.getTime() >= new Date(c.sentAt).getTime() - 60000) || null;
          }

          if (matchedOutreach) {
            const needsReclean = looksCorruptedSnippet(matchedOutreach.replySnippet);
            const isNewer =
              !matchedOutreach.repliedAt ||
              msgDate.getTime() > new Date(matchedOutreach.repliedAt).getTime();

            if (matchedOutreach.status !== 'REPLIED' || isNewer || needsReclean) {
              const cleanSnippet = await parseCleanReply(msg.source);
              const updated = await prisma.lwaOutreachEmail.update({
                where: { id: matchedOutreach.id },
                data: {
                  status: 'REPLIED',
                  repliedAt: msgDate,
                  archivedAt: null,
                  replyFrom: env.from?.[0]?.address || fromAddr,
                  replySubject: String(env.subject || '').slice(0, 220),
                  replySnippet: cleanSnippet || '(Risposta ricevuta nella casella IMAP)'
                }
              });

              // Sposta automaticamente l'attività in Pipeline -> 🎯 Opportunità con il testo della risposta nelle note!
              const pipelineLead = await syncOutreachToPipeline(updated, {
                eventType: 'REPLIED',
                eventDate: msgDate,
                sourceLabel: `Email ${workspace} (Risposta ricevuta)`,
                noteLine: `💬 RISPOSTA EMAIL RICEVUTA da ${updated.replyFrom || updated.toEmail}${updated.replySubject ? ` — "${updated.replySubject}"` : ''}:\n${updated.replySnippet}`
              }).catch((syncErr) => {
                console.error('[Reply->Pipeline sync error]', syncErr?.message);
                return null;
              });

              if (matchedOutreach.status !== 'REPLIED') newlyReplied++;
              matchedOutreach.status = 'REPLIED';
              matchedOutreach.repliedAt = updated.repliedAt;
              matchedOutreach.replySnippet = updated.replySnippet;
              if (pipelineLead?.id) matchedOutreach.pipelineLeadId = pipelineLead.id;
            }
          }
        }
      }
    } finally {
      lock.release();
    }

    await client.logout();

    // Sincronizza in Pipeline anche eventuali invii/risposte pregressi ancora privi di pipelineLeadId
    await backfillWorkspaceOutreachToPipeline(workspace).catch(() => {});

    const refreshed = await prisma.lwaOutreachEmail.findMany({
      where: { workspace },
      orderBy: { sentAt: 'desc' },
      take: 250
    });

    return NextResponse.json({
      checkedMessages,
      newlyReplied,
      emails: refreshed
    });
  } catch (error) {
    try { if (client) await client.logout(); } catch {}
    console.error('[LWA Check Replies POST]', error);
    return NextResponse.json({ error: error.message || 'Errore controllo casella IMAP' }, { status: 500 });
  }
}
