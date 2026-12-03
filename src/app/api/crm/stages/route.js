import { NextResponse } from 'next/server';
import { prisma } from '@/utils/prisma';
import { DEFAULT_CRM_STAGES } from '@/utils/permissions';

export const dynamic = 'force-dynamic';

function slugifyStage(label) {
  const base = String(label || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .toUpperCase();
  return base || `STAGE_${Date.now()}`;
}

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const workspace = (searchParams.get('workspace') || 'ShinyUp').trim();

    let stages = await prisma.crmStage.findMany({
      where: { workspace },
      orderBy: { order: 'asc' }
    });

    if (stages.length === 0) {
      await prisma.crmStage.createMany({
        data: DEFAULT_CRM_STAGES.map(s => ({
          workspace,
          slug: s.slug,
          label: s.label,
          color: s.color,
          order: s.order,
          followUpDays: s.followUpDays,
          autoActionHint: s.autoActionHint
        })),
        skipDuplicates: true
      });
      stages = await prisma.crmStage.findMany({
        where: { workspace },
        orderBy: { order: 'asc' }
      });
    }

    return NextResponse.json(stages);
  } catch (error) {
    console.error('[CRM Stages GET]', error);
    return NextResponse.json({ error: 'Errore caricamento colonne pipeline' }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const body = await request.json();
    const workspace = String(body.workspace || 'ShinyUp').trim();
    const label = String(body.label || '').trim();
    if (!label) {
      return NextResponse.json({ error: 'Inserisci un nome per la colonna' }, { status: 400 });
    }

    const existing = await prisma.crmStage.findMany({
      where: { workspace },
      orderBy: { order: 'asc' }
    });

    let slug = body.slug ? slugifyStage(body.slug) : slugifyStage(label);
    if (existing.some(s => s.slug === slug)) {
      slug = `${slug}_${Date.now().toString().slice(-4)}`;
    }

    // Inserisci di default prima di VINTO/PERSO se esistono, così le nuove fasi operative sono in ordine logico
    let targetOrder = body.order !== undefined ? parseInt(body.order, 10) : existing.length;
    if (body.order === undefined) {
      const vintoIdx = existing.findIndex(s => s.slug === 'VINTO');
      if (vintoIdx !== -1) {
        targetOrder = existing[vintoIdx].order;
        // Shift VINTO and following stages down by 1
        const toShift = existing.filter(s => s.order >= targetOrder);
        await Promise.all(
          toShift.map(s =>
            prisma.crmStage.update({
              where: { id: s.id },
              data: { order: s.order + 1 }
            })
          )
        );
      }
    }

    const created = await prisma.crmStage.create({
      data: {
        workspace,
        slug,
        label,
        color: body.color || '#3b82f6',
        order: Number.isNaN(targetOrder) ? existing.length : targetOrder,
        followUpDays: body.followUpDays !== undefined ? Math.max(0, parseInt(body.followUpDays, 10) || 0) : 3,
        autoActionHint: body.autoActionHint ? String(body.autoActionHint).trim() : null
      }
    });

    return NextResponse.json(created, { status: 201 });
  } catch (error) {
    console.error('[CRM Stages POST]', error);
    return NextResponse.json({ error: 'Errore creazione colonna pipeline' }, { status: 500 });
  }
}

// PUT /api/crm/stages - Riordino batch delle colonne
export async function PUT(request) {
  try {
    const body = await request.json();
    const { stageIds } = body;
    if (!Array.isArray(stageIds)) {
      return NextResponse.json({ error: 'stageIds deve essere un array' }, { status: 400 });
    }

    await Promise.all(
      stageIds.map((id, idx) =>
        prisma.crmStage.update({
          where: { id },
          data: { order: idx }
        })
      )
    );

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('[CRM Stages PUT reorder]', error);
    return NextResponse.json({ error: 'Errore riordino colonne' }, { status: 500 });
  }
}
