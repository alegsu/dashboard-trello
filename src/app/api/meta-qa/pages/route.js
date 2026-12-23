import { NextResponse } from 'next/server';
import { fetchAllManagedPages } from '@/utils/metaGraph';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const pages = await fetchAllManagedPages();
    // Never expose page access tokens to the client
    const safePages = pages.map((p) => ({
      id: p.id,
      name: p.name,
      pictureUrl: p.pictureUrl,
      instagramId: p.instagramId,
      instagramUsername: p.instagramUsername,
      clientId: p.clientId,
      source: p.source
    }));
    return NextResponse.json({ pages: safePages });
  } catch (error) {
    console.error('[meta-qa/pages GET]', error);
    return NextResponse.json(
      { error: error?.message || 'Errore nel recupero delle Pagine Meta' },
      { status: 400 }
    );
  }
}
