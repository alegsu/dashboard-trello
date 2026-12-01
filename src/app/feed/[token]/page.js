import { prisma } from '@/utils/prisma';
import { serializeFeed } from '@/utils/igFeed';
import InstagramFeedEditor from '@/components/InstagramFeedEditor';

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }) {
  const { token } = await params;
  const feed = await prisma.instagramFeed.findUnique({
    where: { shareToken: token },
    include: { client: { select: { name: true } } }
  });

  if (!feed || !feed.shareEnabled) {
    return { title: 'Anteprima Feed Instagram' };
  }

  const name = feed.displayName || feed.client?.name || feed.handle || 'Instagram';
  return {
    title: `${name} · Anteprima Feed Instagram`,
    description: `Anteprima visuale del piano editoriale Instagram di ${name}`
  };
}

export default async function PublicFeedPage({ params }) {
  const { token } = await params;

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
          background: '#fafafa',
          color: '#111',
          fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
          textAlign: 'center'
        }}
      >
        <div style={{ fontSize: '3rem', marginBottom: '0.8rem' }}>📸</div>
        <h1 style={{ margin: '0 0 0.5rem', fontSize: '1.35rem' }}>Anteprima non disponibile</h1>
        <p style={{ margin: 0, color: '#666', maxWidth: '400px', fontSize: '0.95rem' }}>
          Questo link di condivisione del feed Instagram non è valido oppure è stato disattivato dall&apos;agenzia.
        </p>
      </main>
    );
  }

  const serialized = serializeFeed(feed, { isPublic: true, shareToken: token });

  return (
    <InstagramFeedEditor
      mode="public"
      initialFeed={serialized}
      shareToken={token}
    />
  );
}
