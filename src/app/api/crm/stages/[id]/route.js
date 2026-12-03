import { NextResponse } from 'next/server';
import { prisma } from '@/utils/prisma';

export const dynamic = 'force-dynamic';

export async function PUT(request, { params }) {
  try {
    const { id } = await params;
    const body = await request.json();

    const updated = await prisma.crmStage.update({
      where: { id },
      data: {
        ...(body.label !== undefined && { label: String(body.label).trim() }),
        ...(body.color !== undefined && { color: body.color }),
        ...(body.order !== undefined && { order: parseInt(body.order, 10) }),
        ...(body.followUpDays !== undefined && { followUpDays: Math.max(0, parseInt(body.followUpDays, 10) || 0) }),
        ...(body.autoActionHint !== undefined && { autoActionHint: body.autoActionHint ? String(body.autoActionHint).trim() : null })
      }
    });

    return NextResponse.json(updated);
  } catch (error) {
    console.error('[CRM Stage PUT]', error);
    return NextResponse.json({ error: 'Errore aggiornamento colonna' }, { status: 500 });
  }
}

export async function DELETE(request, { params }) {
  try {
    const { id } = await params;
    const stage = await prisma.crmStage.findUnique({ where: { id } });
    if (!stage) {
      return NextResponse.json({ error: 'Colonna non trovata' }, { status: 404 });
    }

    const siblings = await prisma.crmStage.findMany({
      where: { workspace: stage.workspace, id: { not: id } },
      orderBy: { order: 'asc' }
    });

    if (siblings.length === 0) {
      return NextResponse.json({ error: 'Non puoi eliminare l’ultima colonna della pipeline' }, { status: 400 });
    }

    // Sposta eventuali lead presenti in questa colonna nella prima colonna disponibile (preferendo OPPORTUNITA o LEAD)
    const fallback =
      siblings.find(s => s.slug === 'OPPORTUNITA') ||
      siblings.find(s => s.slug === 'LEAD') ||
      siblings[0];

    await prisma.lead.updateMany({
      where: { brand: stage.workspace, status: stage.slug },
      data: { status: fallback.slug, stageEnteredAt: new Date() }
    });

    await prisma.crmStage.delete({ where: { id } });

    return NextResponse.json({ success: true, movedTo: fallback.slug });
  } catch (error) {
    console.error('[CRM Stage DELETE]', error);
    return NextResponse.json({ error: 'Errore eliminazione colonna' }, { status: 500 });
  }
}
