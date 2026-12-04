import { NextResponse } from 'next/server';
import { prisma } from '@/utils/prisma';
import { ImapFlow } from 'imapflow';
import { getWorkspaceMailConfig } from '../../mail-config/route';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

function extractPlainSnippet(rawSource) {
  if (!rawSource) return '';
  const text = rawSource.toString('utf8');
  // Separa header dal corpo
  const sepIdx = text.indexOf('\r\n\r\n') !== -1 ? text.indexOf('\r\n\r\n') + 4 : text.indexOf('\n\n') + 2;
  let body = sepIdx > 3 ? text.slice(sepIdx) : text;

  // Rimuovi blocchi base64/allegati e tag HTML se presenti
  body = body
    .replace(/--[A-Za-z0-9_=-]{6,}[\s\S]*?Content-Transfer-Encoding:\s*base64[\s\S]*?(?=--|$)/gi, ' ')
    .replace(/Content-[A-Za-z-]+:[^\r\n]+/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/=\r?\n/g, '')
    .replace(/=([0-9A-F]{2})/gi, (_, hex) => {
      try { return String.fromCharCode(parseInt(hex, 16)); } catch { return ''; }
    })
    .replace(/\s+/g, ' ')
    .trim();

  return body.slice(0, 420);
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
      where: { workspace, status: { in: ['SENT', 'REPLIED'] } },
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
        // Analizza gli ultimi 150 messaggi nella casella in entrata
        const startSeq = Math.max(1, totalExists - 149);
        const range = `${startSeq}:*`;

        for await (const msg of client.fetch(range, {
          envelope: true,
          headers: ['in-reply-to', 'references'],
          source: { start: 0, maxLength: 14000 }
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
            const alreadyNewer =
              matchedOutreach.status === 'REPLIED' &&
              matchedOutreach.repliedAt &&
              new Date(matchedOutreach.repliedAt).getTime() >= msgDate.getTime();

            if (!alreadyNewer) {
              const snippet = extractPlainSnippet(msg.source);
              const updated = await prisma.lwaOutreachEmail.update({
                where: { id: matchedOutreach.id },
                data: {
                  status: 'REPLIED',
                  repliedAt: msgDate,
                  replyFrom: env.from?.[0]?.address || fromAddr,
                  replySubject: String(env.subject || '').slice(0, 220),
                  replySnippet: snippet || '(Risposta ricevuta nella casella IMAP)'
                }
              });
              if (matchedOutreach.status !== 'REPLIED') newlyReplied++;
              matchedOutreach.status = 'REPLIED';
              matchedOutreach.repliedAt = updated.repliedAt;
            }
          }
        }
      }
    } finally {
      lock.release();
    }

    await client.logout();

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
