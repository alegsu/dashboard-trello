import { NextResponse } from 'next/server';
import { prisma } from '@/utils/prisma';
import nodemailer from 'nodemailer';
import { ImapFlow } from 'imapflow';

export const dynamic = 'force-dynamic';
export const maxDuration = 30;

function settingKeyForWorkspace(workspace) {
  const clean = String(workspace || 'Sitoh!').trim() || 'Sitoh!';
  return `LWA_MAIL_CONFIG:${clean}`;
}

export async function getWorkspaceMailConfig(workspace) {
  const row = await prisma.systemSetting.findUnique({
    where: { key: settingKeyForWorkspace(workspace) }
  });
  if (!row?.value) {
    return {
      fromName: workspace === 'Sitoh!' ? 'Sitoh! — Siti web per chi lavora davvero' : `${workspace} — Commerciale`,
      fromEmail: '',
      replyTo: '',
      senderPhone: '',
      noRedirectUrl: 'https://sitoh.it/proposta-sitoh/',
      smtpHost: '',
      smtpPort: 465,
      smtpSecure: true,
      smtpUser: '',
      smtpPass: '',
      imapHost: '',
      imapPort: 993,
      imapSecure: true,
      imapUser: '',
      imapPass: '',
      imapFolder: 'INBOX'
    };
  }
  try {
    return JSON.parse(row.value);
  } catch {
    return {};
  }
}

function maskConfig(cfg) {
  return {
    fromName: cfg.fromName || '',
    fromEmail: cfg.fromEmail || '',
    replyTo: cfg.replyTo || '',
    senderPhone: cfg.senderPhone || '',
    noRedirectUrl: cfg.noRedirectUrl || 'https://sitoh.it/proposta-sitoh/',
    smtpHost: cfg.smtpHost || '',
    smtpPort: cfg.smtpPort ?? 465,
    smtpSecure: cfg.smtpSecure !== false,
    smtpUser: cfg.smtpUser || '',
    smtpPassSet: Boolean(cfg.smtpPass),
    imapHost: cfg.imapHost || '',
    imapPort: cfg.imapPort ?? 993,
    imapSecure: cfg.imapSecure !== false,
    imapUser: cfg.imapUser || '',
    imapPassSet: Boolean(cfg.imapPass),
    imapFolder: cfg.imapFolder || 'INBOX',
    smtpConfigured: Boolean(cfg.smtpHost && cfg.smtpUser && cfg.smtpPass),
    imapConfigured: Boolean(cfg.imapHost && cfg.imapUser && cfg.imapPass)
  };
}

// GET /api/lwa/mail-config?workspace=...
export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const workspace = searchParams.get('workspace') || 'Sitoh!';
    const cfg = await getWorkspaceMailConfig(workspace);
    return NextResponse.json(maskConfig(cfg));
  } catch (error) {
    console.error('[LWA Mail Config GET]', error);
    return NextResponse.json({ error: 'Errore caricamento configurazione email' }, { status: 500 });
  }
}

// POST /api/lwa/mail-config - Salva server SMTP (uscita) e IMAP (entrata) per workspace
export async function POST(request) {
  try {
    const body = await request.json();
    const workspace = String(body.workspace || 'Sitoh!').trim() || 'Sitoh!';
    const existing = await getWorkspaceMailConfig(workspace);

    const nextConfig = {
      fromName: String(body.fromName ?? existing.fromName ?? '').trim(),
      fromEmail: String(body.fromEmail ?? existing.fromEmail ?? '').trim(),
      replyTo: String(body.replyTo ?? existing.replyTo ?? '').trim(),
      senderPhone: String(body.senderPhone ?? existing.senderPhone ?? '').trim(),
      noRedirectUrl: String(body.noRedirectUrl ?? existing.noRedirectUrl ?? '').trim(),
      smtpHost: String(body.smtpHost ?? existing.smtpHost ?? '').trim(),
      smtpPort: parseInt(body.smtpPort ?? existing.smtpPort ?? 465, 10) || 465,
      smtpSecure: body.smtpSecure !== undefined ? Boolean(body.smtpSecure) : (existing.smtpSecure !== false),
      smtpUser: String(body.smtpUser ?? existing.smtpUser ?? '').trim(),
      smtpPass: body.smtpPass && String(body.smtpPass).trim() !== '' ? String(body.smtpPass) : (existing.smtpPass || ''),
      imapHost: String(body.imapHost ?? existing.imapHost ?? '').trim(),
      imapPort: parseInt(body.imapPort ?? existing.imapPort ?? 993, 10) || 993,
      imapSecure: body.imapSecure !== undefined ? Boolean(body.imapSecure) : (existing.imapSecure !== false),
      imapUser: String(body.imapUser ?? existing.imapUser ?? '').trim(),
      imapPass: body.imapPass && String(body.imapPass).trim() !== '' ? String(body.imapPass) : (existing.imapPass || ''),
      imapFolder: String(body.imapFolder ?? existing.imapFolder ?? 'INBOX').trim() || 'INBOX'
    };

    const key = settingKeyForWorkspace(workspace);
    await prisma.systemSetting.upsert({
      where: { key },
      update: { value: JSON.stringify(nextConfig) },
      create: { key, value: JSON.stringify(nextConfig) }
    });

    return NextResponse.json({ success: true, config: maskConfig(nextConfig) });
  } catch (error) {
    console.error('[LWA Mail Config POST]', error);
    return NextResponse.json({ error: error.message || 'Errore salvataggio configurazione email' }, { status: 500 });
  }
}

// PUT /api/lwa/mail-config - Testa connessione SMTP (uscita) e/o IMAP (entrata)
export async function PUT(request) {
  try {
    const body = await request.json();
    const workspace = String(body.workspace || 'Sitoh!').trim() || 'Sitoh!';
    const testType = body.testType || 'both'; // 'smtp' | 'imap' | 'both'
    const saved = await getWorkspaceMailConfig(workspace);

    const cfg = {
      smtpHost: body.smtpHost || saved.smtpHost,
      smtpPort: parseInt(body.smtpPort || saved.smtpPort || 465, 10),
      smtpSecure: body.smtpSecure !== undefined ? Boolean(body.smtpSecure) : (saved.smtpSecure !== false),
      smtpUser: body.smtpUser || saved.smtpUser,
      smtpPass: body.smtpPass || saved.smtpPass,
      imapHost: body.imapHost || saved.imapHost,
      imapPort: parseInt(body.imapPort || saved.imapPort || 993, 10),
      imapSecure: body.imapSecure !== undefined ? Boolean(body.imapSecure) : (saved.imapSecure !== false),
      imapUser: body.imapUser || saved.imapUser,
      imapPass: body.imapPass || saved.imapPass,
      imapFolder: body.imapFolder || saved.imapFolder || 'INBOX'
    };

    const results = { smtp: null, imap: null };

    if (testType === 'smtp' || testType === 'both') {
      if (!cfg.smtpHost || !cfg.smtpUser || !cfg.smtpPass) {
        results.smtp = { ok: false, message: 'Compila Host, Utente e Password SMTP.' };
      } else {
        try {
          const transporter = nodemailer.createTransport({
            host: cfg.smtpHost,
            port: cfg.smtpPort,
            secure: cfg.smtpSecure,
            auth: { user: cfg.smtpUser, pass: cfg.smtpPass },
            connectionTimeout: 9000,
            greetingTimeout: 9000,
            tls: { rejectUnauthorized: false }
          });
          await transporter.verify();
          results.smtp = { ok: true, message: `Connessione SMTP riuscita (${cfg.smtpHost}:${cfg.smtpPort})` };
        } catch (err) {
          results.smtp = { ok: false, message: err.message || 'Errore connessione SMTP' };
        }
      }
    }

    if (testType === 'imap' || testType === 'both') {
      if (!cfg.imapHost || !cfg.imapUser || !cfg.imapPass) {
        results.imap = { ok: false, message: 'Compila Host, Utente e Password IMAP.' };
      } else {
        let client;
        try {
          client = new ImapFlow({
            host: cfg.imapHost,
            port: cfg.imapPort,
            secure: cfg.imapSecure,
            auth: { user: cfg.imapUser, pass: cfg.imapPass },
            logger: false,
            connectionTimeout: 9000,
            greetingTimeout: 9000,
            tls: { rejectUnauthorized: false }
          });
          await client.connect();
          const lock = await client.getMailboxLock(cfg.imapFolder || 'INBOX');
          const totalMsgs = client.mailbox?.exists ?? 0;
          lock.release();
          await client.logout();
          results.imap = { ok: true, message: `Connessione IMAP riuscita (${totalMsgs} email in ${cfg.imapFolder || 'INBOX'})` };
        } catch (err) {
          try { if (client) await client.logout(); } catch {}
          results.imap = { ok: false, message: err.message || 'Errore connessione IMAP' };
        }
      }
    }

    return NextResponse.json(results);
  } catch (error) {
    console.error('[LWA Mail Config Test PUT]', error);
    return NextResponse.json({ error: error.message || 'Errore test server email' }, { status: 500 });
  }
}
