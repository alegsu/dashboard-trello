import { NextResponse } from 'next/server';
import { prisma } from '@/utils/prisma';
import { fetchAllManagedPages, fetchScheduledPostsForPage } from '@/utils/metaGraph';

export const dynamic = 'force-dynamic';

function serializeAudit(audit, currentContentHash) {
  if (!audit) return null;
  let issues = [];
  let ocrTexts = [];
  try {
    issues = JSON.parse(audit.issuesJson || '[]');
  } catch {
    issues = [];
  }
  try {
    ocrTexts = JSON.parse(audit.ocrTextsJson || '[]');
  } catch {
    ocrTexts = [];
  }
  return {
    id: audit.id,
    status: audit.status,
    score: audit.score,
    summary: audit.summary,
    issues,
    correctedCopy: audit.correctedCopy,
    ocrTexts,
    resolved: audit.resolved,
    analyzedAt: audit.analyzedAt,
    stale: Boolean(currentContentHash && audit.contentHash !== currentContentHash)
  };
}

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const pageIdParam = (searchParams.get('pageId') || 'ALL').trim();

    const allPages = await fetchAllManagedPages();
    if (allPages.length === 0) {
      return NextResponse.json({
        posts: [],
        pageErrors: [],
        message: 'Nessuna Pagina Meta trovata. Verifica il token e i permessi nelle impostazioni.'
      });
    }

    const targetPages =
      pageIdParam === 'ALL'
        ? allPages
        : allPages.filter((p) => p.id === pageIdParam);

    if (targetPages.length === 0) {
      return NextResponse.json(
        { error: 'Pagina Meta selezionata non trovata.' },
        { status: 404 }
      );
    }

    const posts = [];
    const pageErrors = [];

    // Fetch in small parallel batches to respect Meta rate limits
    const BATCH_SIZE = 5;
    for (let i = 0; i < targetPages.length; i += BATCH_SIZE) {
      const batch = targetPages.slice(i, i + BATCH_SIZE);
      const results = await Promise.allSettled(
        batch.map((page) => fetchScheduledPostsForPage(page))
      );
      results.forEach((res, idx) => {
        const page = batch[idx];
        if (res.status === 'fulfilled') {
          posts.push(...res.value);
        } else {
          pageErrors.push({
            pageId: page.id,
            pageName: page.name,
            error: res.reason?.message || 'Errore sconosciuto'
          });
        }
      });
    }

    // Sort chronologically by scheduledTime ascending
    posts.sort((a, b) => {
      const ta = a.scheduledTime ? new Date(a.scheduledTime).getTime() : Number.MAX_SAFE_INTEGER;
      const tb = b.scheduledTime ? new Date(b.scheduledTime).getTime() : Number.MAX_SAFE_INTEGER;
      return ta - tb;
    });

    const postIds = posts.map((p) => p.metaPostId);
    const audits =
      postIds.length > 0
        ? await prisma.metaPostAudit.findMany({
            where: { metaPostId: { in: postIds } }
          })
        : [];

    const auditByPostId = new Map(audits.map((a) => [a.metaPostId, a]));

    const enriched = posts.map((post) => ({
      ...post,
      audit: serializeAudit(auditByPostId.get(post.metaPostId), post.contentHash)
    }));

    return NextResponse.json({
      posts: enriched,
      pageErrors,
      scannedPagesCount: targetPages.length
    });
  } catch (error) {
    console.error('[meta-qa/posts GET]', error);
    return NextResponse.json(
      { error: error?.message || 'Errore nel recupero dei post schedulati da Meta' },
      { status: 400 }
    );
  }
}
