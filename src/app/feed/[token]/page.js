import { prisma } from '@/utils/prisma';
import { serializeFeed } from '@/utils/igFeed';
import ClientApprovalPortal from '@/components/ClientApprovalPortal';
import InstagramFeedEditor from '@/components/InstagramFeedEditor';

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }) {
  const { token } = await params;
  const feed = await prisma.instagramFeed.findUnique({
    where: { shareToken: token },
    include: { client: { select: { name: true } } }
  });

  if (!feed || !feed.shareEnabled) {
    return { title: 'Portale Approvazione Contenuti' };
  }

  const name = feed.displayName || feed.client?.name || feed.handle || 'Cliente';
  return {
    title: `${name} · Portale Approvazione Contenuti`,
    description: `Approva definitivamente i contenuti editoriali di ${name} con registrazione di data e ora`
  };
}

export default async function PublicFeedPage({ params, searchParams }) {
  const { token } = await params;
  const sp = await searchParams;
  const viewMode = sp?.view || 'approval';

  const feed = await prisma.instagramFeed.findUnique({
    where: { shareToken: token },
    include: {
      client: { select: { id: true, name: true } },
      posts: { orderBy: [{ order: 'asc' }, { createdAt: 'desc' }] }
    }
  });

  if (!feed || !feed.shareEnabled) {
    return (
      <main
        style={{
          minHeight: '100vh',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '2rem',
          background: '#f4f6f9',
          color: '#0f172a',
          fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
          textAlign: 'center'
        }}
      >
        <div style={{ fontSize: '3rem', marginBottom: '0.8rem' }}>🔒</div>
        <h1 style={{ margin: '0 0 0.5rem', fontSize: '1.35rem' }}>Portale non disponibile</h1>
        <p style={{ margin: 0, color: '#64748b', maxWidth: '420px', fontSize: '0.95rem' }}>
          Questo link di approvazione contenuti non è valido oppure è stato disattivato dall&apos;agenzia.
        </p>
      </main>
    );
  }

  const serialized = serializeFeed(feed, { isPublic: true, shareToken: token });

  if (viewMode === 'ig') {
    return (
      <InstagramFeedEditor
        mode="public"
        initialFeed={serialized}
        shareToken={token}
      />
    );
  }

  return (
    <ClientApprovalPortal
      initialFeed={serialized}
      shareToken={token}
    />
  );
}
