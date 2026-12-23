import { NextResponse } from 'next/server';
import { prisma } from '@/utils/prisma';

export const dynamic = 'force-dynamic';

export async function PATCH(request, context) {
  try {
    const params = await context.params;
    const id = params?.id;
    if (!id) {
      return NextResponse.json({ error: 'ID audit mancante' }, { status: 400 });
    }

    const body = await request.json();
    const resolved = Boolean(body?.resolved);

    const updated = await prisma.metaPostAudit.update({
      where: { id: String(id) },
      data: { resolved }
    });

    return NextResponse.json({
      success: true,
      id: updated.id,
      resolved: updated.resolved
    });
  } catch (error) {
    console.error('[meta-qa/audit PATCH]', error);
    return NextResponse.json(
      { error: 'Errore aggiornamento stato audit' },
      { status: 500 }
    );
  }
}
