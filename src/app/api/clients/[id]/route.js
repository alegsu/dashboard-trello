import { NextResponse } from 'next/server';
import { prisma } from '@/utils/prisma';

export async function PUT(request, { params }) {
  try {
    const { id } = await params;
    const body = await request.json();

    const updatedClient = await prisma.client.update({
      where: { id },
      data: {
        ...(body.name !== undefined && { name: body.name }),
        ...(body.notebookLmUrl !== undefined && { notebookLmUrl: body.notebookLmUrl }),
        ...(body.claudeUrl !== undefined && { claudeUrl: body.claudeUrl }),
        ...(body.notes !== undefined && { notes: body.notes }),
        ...(body.color !== undefined && { color: body.color }),
        ...(body.agencyBrand !== undefined && ['ShinyUp', 'Daphlab'].includes(body.agencyBrand) && { agencyBrand: body.agencyBrand }),
        ...(body.status !== undefined && { status: body.status }),
        ...(body.socialPlan !== undefined && { socialPlan: body.socialPlan }),
        ...(body.pedSheets !== undefined && { pedSheets: body.pedSheets }),
        ...(body.sheetData !== undefined && { sheetData: body.sheetData }),
        ...(body.collaborators !== undefined && {
          collaborators: {
            set: (Array.isArray(body.collaborators) ? body.collaborators : []).map(userId => ({ id: userId }))
          }
        })
      },
      include: {
        collaborators: true,
        accesses: true
      }
    });

    return NextResponse.json(updatedClient);
  } catch (err) {
    console.error('Errore durante aggiornamento cliente:', err);
    return NextResponse.json({ error: 'Errore durante aggiornamento cliente' }, { status: 500 });
  }
}

export async function DELETE(request, { params }) {
  try {
    const { id } = await params;
    await prisma.client.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch (err) {
    return NextResponse.json({ error: 'Errore durante eliminazione cliente' }, { status: 500 });
  }
}
