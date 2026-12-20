import { NextResponse } from 'next/server';
import { prisma } from '@/utils/prisma';
import { serializeFeed, safeParseApprovalLog } from '@/utils/igFeed';

export const dynamic = 'force-dynamic';

function extractClientIp(request) {
  const fwd = request.headers.get('x-forwarded-for');
  if (fwd) return fwd.split(',')[0].trim().slice(0, 64);
  return (request.headers.get('x-real-ip') || '').trim().slice(0, 64) || null;
}

// POST /api/ig-feed/public/[token]/approve-bulk - Approva e blocca definitivamente un insieme di contenuti non ancora bloccati
export async function POST(request, { params }) {
  try {
    const { token } = await params;
    const body = await request.json();

    if (body.confirmLock !== true) {
      return NextResponse.json(
        { error: 'È richiesta la conferma esplicita per bloccare definitivamente i contenuti.' },
        { status: 400 }
      );
    }

    const feed = await prisma.instagramFeed.findUnique({
      where: { shareToken: token },
      include: { posts: true }
    });
    if (!feed || !feed.shareEnabled) {
      return NextResponse.json({ error: 'Link di condivisione non valido o disattivato' }, { status: 404 });
    }
    if (feed.shareMode === 'VIEW') {
      return NextResponse.json({ error: 'Questo link è in sola lettura' }, { status: 403 });
    }

    const requestedIds = Array.isArray(body.postIds) && body.postIds.length > 0 ? new Set(body.postIds) : null;
    const targets = feed.posts.filter(
      (p) => !p.approvalLocked && (!requestedIds || requestedIds.has(p.id))
    );

    if (targets.length === 0) {
      return NextResponse.json({ error: 'Tutti i contenuti selezionati sono già approvati e bloccati.' }, { status: 400 });
    }

    const now = new Date();
    const actor = String(body.approvedBy || '').trim().slice(0, 80) || 'Cliente';
    const clientIp = extractClientIp(request);

    await prisma.$transaction(
      targets.map((p) => {
        const existingLog = safeParseApprovalLog(p.approvalLog);
        return prisma.instagramFeedPost.update({
          where: { id: p.id },
          data: {
            approvalStatus: 'APPROVED',
            approvalLocked: true,
            approvedAt: now,
            approvedBy: actor,
            approvalIp: clientIp,
            approvalLog: JSON.stringify([
              ...existingLog,
              {
                at: now.toISOString(),
                action: 'APPROVED_LOCKED',
                actor,
                note: (p.clientNote || '').trim()
              }
            ])
          }
        });
      })
    );

    const refreshed = await prisma.instagramFeed.findUnique({
      where: { id: feed.id },
      include: {
        client: { select: { id: true, name: true, agencyBrand: true } },
        posts: { orderBy: [{ order: 'asc' }, { createdAt: 'desc' }] }
      }
    });

    return NextResponse.json({
      feed: serializeFeed(refreshed, { isPublic: true, shareToken: token }),
      lockedCount: targets.length,
      approvedAt: now.toISOString()
    });
  } catch (error) {
    console.error('[IG Feed Public Bulk Approve] Error:', error);
    return NextResponse.json({ error: 'Errore durante la conferma approvazione' }, { status: 500 });
  }
}
