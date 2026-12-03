import { NextResponse } from 'next/server';
import { prisma } from '@/utils/prisma';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const workspace = searchParams.get('workspace');

    const leads = await prisma.lead.findMany({
      where: workspace && workspace !== 'ALL' ? { brand: workspace } : undefined,
      include: {
        assignedTo: true
      },
      orderBy: [
        { stageEnteredAt: 'asc' },
        { createdAt: 'asc' }
      ]
    });

    return NextResponse.json(leads);
  } catch (error) {
    console.error('Error fetching leads:', error);
    return NextResponse.json({ error: 'Errore durante il fetch dei lead' }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const body = await request.json();
    const {
      companyName,
      contactName,
      email,
      phone,
      value,
      source,
      brand,
      status,
      assignedToId,
      notes,
      nextActionDate,
      appointmentDate,
      appointmentNote
    } = body;

    if (!companyName) {
      return NextResponse.json({ error: 'Il nome azienda è obbligatorio' }, { status: 400 });
    }

    const newLead = await prisma.lead.create({
      data: {
        companyName,
        contactName,
        email,
        phone,
        value: value ? parseFloat(value) : null,
        source,
        brand: brand || 'ShinyUp',
        status: status || 'LEAD',
        stageEnteredAt: new Date(),
        notes,
        assignedToId: assignedToId || null,
        nextActionDate: nextActionDate ? new Date(nextActionDate) : null,
        appointmentDate: appointmentDate ? new Date(appointmentDate) : null,
        appointmentNote: appointmentNote || null
      },
      include: {
        assignedTo: true
      }
    });

    return NextResponse.json(newLead);
  } catch (error) {
    console.error('Error creating lead:', error);
    return NextResponse.json({ error: 'Errore durante la creazione del lead' }, { status: 500 });
  }
}
