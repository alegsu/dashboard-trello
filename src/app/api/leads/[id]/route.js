import { NextResponse } from 'next/server';
import { prisma } from '@/utils/prisma';

export async function PUT(request, { params }) {
  try {
    const { id } = await params;
    const body = await request.json();

    const existing = await prisma.lead.findUnique({ where: { id }, select: { status: true } });
    const statusChanged = body.status !== undefined && existing && body.status !== existing.status;

    const updatedLead = await prisma.lead.update({
      where: { id },
      data: {
        ...(body.companyName !== undefined && { companyName: body.companyName }),
        ...(body.contactName !== undefined && { contactName: body.contactName }),
        ...(body.email !== undefined && { email: body.email }),
        ...(body.phone !== undefined && { phone: body.phone }),
        ...(body.value !== undefined && { value: body.value !== null && body.value !== '' ? parseFloat(body.value) : null }),
        ...(body.source !== undefined && { source: body.source }),
        ...(body.brand !== undefined && { brand: body.brand }),
        ...(body.status !== undefined && { status: body.status }),
        ...(statusChanged && !body.stageEnteredAt ? { stageEnteredAt: new Date() } : {}),
        ...(body.stageEnteredAt !== undefined && { stageEnteredAt: new Date(body.stageEnteredAt) }),
        ...(body.notes !== undefined && { notes: body.notes }),
        ...(body.assignedToId !== undefined && { assignedToId: body.assignedToId || null }),
        ...(body.nextActionDate !== undefined && { nextActionDate: body.nextActionDate ? new Date(body.nextActionDate) : null }),
        ...(body.appointmentDate !== undefined && { appointmentDate: body.appointmentDate ? new Date(body.appointmentDate) : null }),
        ...(body.appointmentNote !== undefined && { appointmentNote: body.appointmentNote || null }),
      },
      include: {
        assignedTo: true
      }
    });

    return NextResponse.json(updatedLead);
  } catch (error) {
    console.error('Error updating lead:', error);
    return NextResponse.json({ error: 'Errore durante l\'aggiornamento del lead' }, { status: 500 });
  }
}

export async function DELETE(request, { params }) {
  try {
    const { id } = await params;

    await prisma.lead.delete({
      where: { id }
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error deleting lead:', error);
    return NextResponse.json({ error: 'Errore durante l\'eliminazione del lead' }, { status: 500 });
  }
}
