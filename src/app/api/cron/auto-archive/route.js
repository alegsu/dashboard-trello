import { NextResponse } from 'next/server';
import { runAutoArchive } from '@/utils/autoArchive';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const customDays = searchParams.get('days') ? parseInt(searchParams.get('days'), 10) : null;
    const result = await runAutoArchive(customDays);
    return NextResponse.json(result);
  } catch (error) {
    return NextResponse.json({ error: error.message || "Errore interno durante l'archiviazione" }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    let customDays = null;
    try {
      const body = await request.json();
      if (body.days) customDays = parseInt(body.days, 10);
    } catch (_) {}
    const result = await runAutoArchive(customDays);
    return NextResponse.json(result);
  } catch (error) {
    return NextResponse.json({ error: error.message || "Errore interno durante l'archiviazione" }, { status: 500 });
  }
}
