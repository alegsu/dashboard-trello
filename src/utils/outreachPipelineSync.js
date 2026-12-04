import { prisma } from '@/utils/prisma';
import { DEFAULT_CRM_STAGES } from '@/utils/permissions';

const ADVANCED_STAGES = new Set([
  'SECONDO_CONTATTO',
  'TERZO_CONTATTO',
  'PREVENTIVO',
  'TRATTATIVA',
  'VINTO'
]);

const STAGE_DEFS = {
  OPPORTUNITA: {
    slug: 'OPPORTUNITA',
    label: '🎯 Opportunità',
    color: '#10b981',
    followUpDays: 2,
    autoActionHint: 'Ha risposto / mostrato interesse — ricontatta subito'
  },
  LEAD: {
    slug: 'LEAD',
    label: 'Da Contattare',
    color: '#64748b',
    followUpDays: 3,
    autoActionHint: 'Primo tentativo di contatto entro 3 giorni'
  },
  PRIMO_CONTATTO: {
    slug: 'PRIMO_CONTATTO',
    label: '1° Contatto',
    color: '#3b82f6',
    followUpDays: 4,
    autoActionHint: 'Email inviata: ricontatta telefonicamente o via WhatsApp se nessuna risposta'
  },
  NO: {
    slug: 'NO',
    label: '🚫 No',
    color: '#dc2626',
    followUpDays: 0,
    autoActionHint: 'Ha cliccato "No, non mi interessa" dalla mail Sitoh!'
  }
};

export async function ensureWorkspaceStage(workspace, stageDef) {
  const ws = String(workspace || 'Sitoh!').trim() || 'Sitoh!';
  const existing = await prisma.crmStage.findMany({
    where: { workspace: ws },
    orderBy: { order: 'asc' }
  });

  if (existing.length === 0) {
    await prisma.crmStage.createMany({
      data: DEFAULT_CRM_STAGES.map((s) => ({
        workspace: ws,
        slug: s.slug,
        label: s.label,
        color: s.color,
        order: s.order,
        followUpDays: s.followUpDays,
        autoActionHint: s.autoActionHint
      })),
      skipDuplicates: true
    });
  }

  const found = await prisma.crmStage.findFirst({
    where: { workspace: ws, slug: stageDef.slug }
  });

  if (!found) {
    const latestStages = await prisma.crmStage.findMany({
      where: { workspace: ws },
      orderBy: { order: 'asc' }
    });
    const maxOrder = latestStages.reduce((m, s) => Math.max(m, s.order), 0);
    await prisma.crmStage.create({
      data: {
        workspace: ws,
        slug: stageDef.slug,
        label: stageDef.label,
        color: stageDef.color,
        order: maxOrder + 1,
        followUpDays: stageDef.followUpDays ?? 0,
        autoActionHint: stageDef.autoActionHint || null
      }
    });
  }
}

function formatRomeTimestamp(date = new Date()) {
  try {
    return new Date(date).toLocaleString('it-IT', { timeZone: 'Europe/Rome' });
  } catch {
    return new Date(date).toISOString();
  }
}

/**
 * Sincronizza automaticamente un evento di outreach (SENT, REPLIED, DECLINED, RECONSIDER)
 * nella Pipeline CRM dello spazio di lavoro, evitando duplicati e mantenendo lo storico nelle note.
 */
export async function syncOutreachToPipeline(
  outreach,
  {
    eventType = 'SENT', // 'SENT' | 'REPLIED' | 'DECLINED' | 'RECONSIDER'
    noteLine = '',
    sourceLabel = '',
    phone = '',
    lwaLead = null,
    eventDate = null
  } = {}
) {
  if (!outreach) return null;
  const workspace = String(outreach.workspace || 'Sitoh!').trim() || 'Sitoh!';
  const effectiveDate = eventDate ? new Date(eventDate) : new Date();

  let targetSlug = 'PRIMO_CONTATTO';
  let defaultSource = 'Email Sitoh! (LWA)';
  let defaultNote = `✉️ Email inviata a ${outreach.toEmail} — Oggetto: "${outreach.subject}"`;

  if (eventType === 'REPLIED') {
    targetSlug = 'OPPORTUNITA';
    defaultSource = 'Email Sitoh! (Risposta ricevuta)';
    defaultNote = `💬 RISPOSTA EMAIL RICEVUTA da ${outreach.replyFrom || outreach.toEmail}${outreach.replySubject ? ` — Oggetto: "${outreach.replySubject}"` : ''}${outreach.replySnippet ? `\n${outreach.replySnippet}` : ''}`;
  } else if (eventType === 'DECLINED') {
    targetSlug = 'NO';
    defaultSource = 'Email Sitoh! (Click No)';
    defaultNote = '🚫 Ha cliccato "No, non mi interessa" dalla mail di presentazione Sitoh! → spostato in colonna 🚫 No.';
  } else if (eventType === 'RECONSIDER') {
    targetSlug = 'OPPORTUNITA';
    defaultSource = 'Landing Sitoh! (Ci ha ripensato - SÌ)';
    defaultNote = '🔥 CI HA RIPENSATO dalla landing Sitoh! Vuole vedere la demo gratuita a 99 €/mese.';
  }

  await ensureWorkspaceStage(workspace, STAGE_DEFS[targetSlug] || STAGE_DEFS.PRIMO_CONTATTO);

  // Recupera info extra dal LwaLead se collegato (telefono, città, categoria, opportunità collegata)
  let linkedLwa = lwaLead;
  if (!linkedLwa && outreach.lwaLeadId) {
    linkedLwa = await prisma.lwaLead.findUnique({ where: { id: outreach.lwaLeadId } }).catch(() => null);
  }
  const effectivePhone = String(phone || linkedLwa?.phone || '').trim();
  const effectiveWebsite = String(outreach.website || linkedLwa?.website || '').trim();
  const effectiveCity = [linkedLwa?.city, linkedLwa?.province].filter(Boolean).join(' ');
  const effectiveCategory = linkedLwa?.category || '';

  // Trova eventuale Lead già presente in Pipeline nello stesso workspace
  let lead = null;
  if (outreach.pipelineLeadId) {
    lead = await prisma.lead.findUnique({ where: { id: outreach.pipelineLeadId } });
  }
  if (!lead && linkedLwa?.opportunityId) {
    const linkedOpp = await prisma.opportunity.findUnique({ where: { id: linkedLwa.opportunityId } }).catch(() => null);
    if (linkedOpp?.convertedLeadId) {
      lead = await prisma.lead.findUnique({ where: { id: linkedOpp.convertedLeadId } }).catch(() => null);
    }
  }
  if (!lead && outreach.toEmail) {
    lead = await prisma.lead.findFirst({
      where: {
        brand: workspace,
        email: { equals: outreach.toEmail.trim(), mode: 'insensitive' }
      }
    });
  }
  if (!lead && outreach.businessName) {
    lead = await prisma.lead.findFirst({
      where: {
        brand: workspace,
        companyName: { equals: outreach.businessName.trim(), mode: 'insensitive' }
      }
    });
  }

  const finalNoteText = noteLine || defaultNote;
  const appendedNote = `[${formatRomeTimestamp(effectiveDate)}] ${finalNoteText}`;

  if (lead) {
    let nextStatus = lead.status;
    let shouldResetTimer = false;

    if (eventType === 'SENT') {
      // Se era in Da Contattare o Opportunità, avanza automaticamente in 1° Contatto!
      // Se era già in 1° Contatto, aggiorna timer; se era più avanti (Preventivo, Trattativa, Vinto) mantiene lo stadio.
      if (['LEAD', 'OPPORTUNITA', 'PRIMO_CONTATTO'].includes(lead.status) || !lead.status) {
        nextStatus = 'PRIMO_CONTATTO';
        shouldResetTimer = true;
      }
    } else if (eventType === 'REPLIED' || eventType === 'RECONSIDER') {
      if (!['PREVENTIVO', 'TRATTATIVA', 'VINTO'].includes(lead.status)) {
        nextStatus = 'OPPORTUNITA';
        shouldResetTimer = true;
      }
    } else if (eventType === 'DECLINED') {
      if (!['VINTO', 'TRATTATIVA'].includes(lead.status)) {
        nextStatus = 'NO';
        shouldResetTimer = true;
      }
    }

    // Evita di duplicare esattamente la stessa riga di nota se richiamato due volte
    const alreadyHasExactNote = lead.notes && lead.notes.includes(finalNoteText);
    const updatedNotes = alreadyHasExactNote
      ? lead.notes
      : (lead.notes ? `${lead.notes}\n\n${appendedNote}` : appendedNote);

    lead = await prisma.lead.update({
      where: { id: lead.id },
      data: {
        status: nextStatus,
        ...(shouldResetTimer ? { stageEnteredAt: effectiveDate } : {}),
        ...(!lead.email && outreach.toEmail ? { email: outreach.toEmail.trim() } : {}),
        ...(effectivePhone && !lead.phone ? { phone: effectivePhone } : {}),
        ...(sourceLabel && !lead.source ? { source: sourceLabel } : {}),
        notes: updatedNotes
      }
    });
  } else {
    const headerLines = [
      effectiveWebsite ? `🌐 Sito web: ${effectiveWebsite}` : '',
      effectiveCategory ? `📂 Categoria: ${effectiveCategory}` : '',
      effectiveCity ? `📍 Zona: ${effectiveCity}` : '',
      `✉️ Email contattata: ${outreach.toEmail}`,
      `📨 Oggetto mail: ${outreach.subject}`,
      '',
      appendedNote
    ].filter((l, idx, arr) => l !== '' || (idx > 0 && arr[idx - 1] !== ''));

    lead = await prisma.lead.create({
      data: {
        companyName: outreach.businessName || 'Attività',
        email: outreach.toEmail || null,
        phone: effectivePhone || null,
        brand: workspace,
        status: targetSlug,
        stageEnteredAt: effectiveDate,
        source: sourceLabel || defaultSource,
        notes: headerLines.join('\n'),
        assignedToId: outreach.sentById || null
      }
    });
  }

  // Salva il collegamento pipelineLeadId sul record LwaOutreachEmail
  if (outreach.id && outreach.pipelineLeadId !== lead.id) {
    await prisma.lwaOutreachEmail.update({
      where: { id: outreach.id },
      data: { pipelineLeadId: lead.id }
    }).catch(() => {});
  }

  // Se il LwaLead aveva anche una scheda nel Radar Opportunità, aggiorna stato e collegamento
  if (linkedLwa?.opportunityId) {
    const nextOppStatus =
      eventType === 'REPLIED' || eventType === 'RECONSIDER'
        ? 'CONVERTITA'
        : eventType === 'DECLINED'
          ? 'SCARTATA'
          : 'CONTATTATA';
    await prisma.opportunity.update({
      where: { id: linkedLwa.opportunityId },
      data: {
        convertedLeadId: lead.id,
        status: nextOppStatus,
        ...(outreach.toEmail ? { email: outreach.toEmail } : {})
      }
    }).catch(() => {});
  }

  return lead;
}

/**
 * Backfill idempotente: garantisce che eventuali email inviate prima dell'attivazione del sync
 * (con pipelineLeadId = null) compaiano automaticamente nella Pipeline dello spazio!
 */
export async function backfillWorkspaceOutreachToPipeline(workspace) {
  const ws = String(workspace || '').trim();
  if (!ws || ws === 'ALL') return 0;

  const missing = await prisma.lwaOutreachEmail.findMany({
    where: {
      workspace: ws,
      pipelineLeadId: null,
      status: { in: ['SENT', 'REPLIED', 'DECLINED'] }
    },
    orderBy: { sentAt: 'asc' },
    take: 50
  });

  if (missing.length === 0) return 0;

  let synced = 0;
  for (const record of missing) {
    const evType =
      record.status === 'REPLIED'
        ? 'REPLIED'
        : record.status === 'DECLINED'
          ? 'DECLINED'
          : 'SENT';
    const evDate =
      evType === 'REPLIED'
        ? (record.repliedAt || record.sentAt)
        : evType === 'DECLINED'
          ? (record.declinedAt || record.sentAt)
          : record.sentAt;
    await syncOutreachToPipeline(record, {
      eventType: evType,
      eventDate: evDate
    }).catch((err) => console.error('[Backfill outreach->pipeline]', err?.message));
    synced++;
  }
  return synced;
}
