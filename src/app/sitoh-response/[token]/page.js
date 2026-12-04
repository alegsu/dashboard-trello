"use client";
import React, { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';

export default function SitohResponsePage() {
  const params = useParams();
  const token = params?.token || '';

  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [data, setData] = useState(null);
  const [reconsidered, setReconsidered] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [phone, setPhone] = useState('');
  const [note, setNote] = useState('');

  useEffect(() => {
    if (!token) return;
    let active = true;
    (async () => {
      try {
        const res = await fetch(`/api/lwa/outreach/response/${encodeURIComponent(token)}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'no' })
        });
        if (!active) return;
        if (!res.ok) {
          setNotFound(true);
        } else {
          const json = await res.json();
          setData(json);
          if (json.status === 'REPLIED') setReconsidered(true);
        }
      } catch {
        if (active) setNotFound(true);
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => { active = false; };
  }, [token]);

  const handleReconsider = async (e) => {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    try {
      const res = await fetch(`/api/lwa/outreach/response/${encodeURIComponent(token)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'reconsider', phone, note })
      });
      if (res.ok) {
        const json = await res.json();
        setData(json);
        setReconsidered(true);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const cleanDomain = (data?.website || '').replace(/^https?:\/\//i, '').replace(/\/+$/, '');

  return (
    <div
      style={{
        minHeight: '100vh',
        background: '#faf8f4',
        color: '#111111',
        fontFamily: "'Outfit', -apple-system, BlinkMacSystemFont, 'Segoe UI', Arial, sans-serif",
        padding: '2rem 1rem 4rem',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center'
      }}
    >
      {/* Top Sitoh! Brand Header */}
      <header style={{ width: '100%', maxWidth: '680px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.8rem', paddingBottom: '0.9rem', borderBottom: '1.5px solid rgba(17,17,17,0.14)' }}>
        <a href="https://www.sitoh.it" target="_blank" rel="noopener noreferrer" style={{ textDecoration: 'none', color: '#111111', fontSize: '2rem', fontWeight: 900, letterSpacing: '-0.045em', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
          Sitoh
          <span style={{ display: 'inline-block', padding: '1px 9px', background: '#b9d9ea', border: '2px solid #111111', borderRadius: '999px', fontSize: '1.25rem', lineHeight: 1.1 }}>!</span>
        </a>
        <span style={{ fontSize: '0.84rem', fontWeight: 600, color: '#55554f' }}>
          Siti web per chi lavora davvero
        </span>
      </header>

      <main style={{ width: '100%', maxWidth: '680px' }}>
        {loading ? (
          <div style={{ background: '#ffffff', border: '2px solid #111111', borderRadius: '18px', boxShadow: '6px 6px 0 #b9d9ea', padding: '3rem 2rem', textAlign: 'center', fontWeight: 700 }}>
            Un attimo…
          </div>
        ) : notFound ? (
          <div style={{ background: '#ffffff', border: '2px solid #111111', borderRadius: '18px', boxShadow: '6px 6px 0 #b9d9ea', padding: '2.5rem 2rem', textAlign: 'center' }}>
            <h1 style={{ margin: '0 0 0.6rem', fontSize: '1.6rem' }}>Link non trovato</h1>
            <p style={{ color: '#55554f', marginBottom: '1.5rem' }}>Questo link non è più attivo, ma puoi sempre scoprire come funziona Sitoh! qui sotto.</p>
            <a href="https://www.sitoh.it" style={{ display: 'inline-block', background: '#111111', color: '#faf8f4', textDecoration: 'none', fontWeight: 700, padding: '0.85rem 1.8rem', borderRadius: '999px', boxShadow: '4px 4px 0 #b9d9ea' }}>
              Vai su www.sitoh.it →
            </a>
          </div>
        ) : reconsidered ? (
          /* CELEBRATION STATE WHEN PROSPECT RECONSIDERS */
          <div style={{ background: '#ffffff', border: '2px solid #111111', borderRadius: '18px', boxShadow: '8px 8px 0 #2fb36b', padding: '2.4rem 2rem', textAlign: 'center' }}>
            <div style={{ display: 'inline-block', padding: '5px 14px', borderRadius: '999px', background: '#e7f8ef', border: '1.5px solid #2fb36b', color: '#1b7a46', fontWeight: 800, fontSize: '0.82rem', marginBottom: '1rem' }}>
              🎉 OTTIMA SCELTA!
            </div>
            <h1 style={{ margin: '0 0 0.8rem', fontSize: '1.9rem', lineHeight: 1.15, letterSpacing: '-0.03em' }}>
              Grande {data.businessName}! Ti prepariamo la demo senza impegno 🚀
            </h1>
            <p style={{ fontSize: '1rem', color: '#55554f', lineHeight: 1.6, margin: '0 auto 1.6rem', maxWidth: '520px' }}>
              Abbiamo già avvisato il team di <strong>Sitoh!</strong>: prepariamo l&apos;anteprima del vostro nuovo sito a <strong>99 €/mese</strong> e ti ricontattiamo prestissimo per fartela vedere con calma.
            </p>
            <div style={{ display: 'flex', justifyContent: 'center', gap: '0.8rem', flexWrap: 'wrap' }}>
              <a
                href="https://www.sitoh.it"
                target="_blank"
                rel="noopener noreferrer"
                style={{ display: 'inline-block', background: '#111111', color: '#faf8f4', textDecoration: 'none', fontWeight: 700, padding: '0.85rem 1.7rem', borderRadius: '999px', boxShadow: '4px 4px 0 #b9d9ea' }}
              >
                Scopri di più su www.sitoh.it →
              </a>
            </div>
          </div>
        ) : (
          /* MAIN FOMO LANDING WHEN PROSPECT CLICKS "NO, NON MI INTERESSA" */
          <div style={{ background: '#ffffff', border: '2px solid #111111', borderRadius: '18px', boxShadow: '8px 8px 0 #b9d9ea', overflow: 'hidden' }}>
            {/* Top Alert Banner */}
            <div style={{ background: '#fff3f2', borderBottom: '1.5px solid #111111', padding: '1.25rem 2rem', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.6rem' }}>
              <span style={{ display: 'inline-block', padding: '4px 12px', borderRadius: '999px', background: '#e5484d', color: '#ffffff', fontWeight: 800, fontSize: '0.78rem', letterSpacing: '0.03em' }}>
                😔 OCCASIONE MANCATA
              </span>
              <span style={{ fontSize: '0.8rem', color: '#55554f', fontWeight: 600 }}>
                Preferenza registrata · Non ti riscriveremo più
              </span>
            </div>

            <div style={{ padding: '2rem' }}>
              <h1 style={{ margin: '0 0 0.8rem', fontSize: 'clamp(1.55rem, 4vw, 2.05rem)', lineHeight: 1.15, letterSpacing: '-0.035em' }}>
                Peccato {data.businessName}… stai lasciando andare il tuo nuovo sito a soli{' '}
                <span style={{ background: '#b9d9ea', padding: '0 8px', borderRadius: '8px', display: 'inline-block' }}>
                  99 € al mese
                </span>{' '}
                😅
              </h1>

              <p style={{ fontSize: '1rem', color: '#55554f', lineHeight: 1.6, margin: '0 0 1.5rem' }}>
                Nessun problema, abbiamo segnato il tuo <strong>«No»</strong> e rispettiamo la tua scelta: non riceverai altre nostre email.
                {cleanDomain ? (
                  <> Però mentre <strong style={{ color: '#111111' }}>{cleanDomain}</strong> resta com&apos;è oggi, i clienti in zona che cercano su Google da smartphone scelgono chi trovano meglio online.</>
                ) : null}
              </p>

              {/* What you're giving up box */}
              <div style={{ background: '#faf8f4', border: '1.5px solid #111111', borderRadius: '14px', padding: '1.25rem 1.4rem', marginBottom: '1.8rem' }}>
                <div style={{ fontSize: '0.78rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.06em', color: '#e5484d', marginBottom: '0.75rem' }}>
                  👀 Cosa stai lasciando sul tavolo oggi
                </div>
                <ul style={{ margin: 0, paddingLeft: '1.15rem', display: 'flex', flexDirection: 'column', gap: '0.55rem', fontSize: '0.94rem', lineHeight: 1.45, color: '#2b2b28' }}>
                  <li><strong>Demo pronta gratis e senza impegno:</strong> prima vedi il nuovo sito fatto apposta per <strong>{data.businessName}</strong>, poi decidi.</li>
                  <li><strong>Solo 99 € al mese per 12 mesi (+ IVA):</strong> nessun anticipo folle da migliaia di euro.</li>
                  <li><strong>Dopo 12 mesi il sito resta tuo al 100%:</strong> il pagamento a Sitoh! finisce per sempre e ti consegniamo dominio, accessi e tutti i file.</li>
                  <li><strong>Veloce su telefono, chiaro su Google e a norma GDPR/Cookie</strong> — zero sbatti tecnici.</li>
                </ul>
              </div>

              {/* Second Chance Reconsider Box */}
              <form
                onSubmit={handleReconsider}
                style={{
                  background: '#b9d9ea',
                  border: '2px solid #111111',
                  borderRadius: '16px',
                  padding: '1.35rem 1.5rem',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.85rem'
                }}
              >
                <div>
                  <strong style={{ fontSize: '1.12rem', display: 'block', marginBottom: '0.25rem' }}>
                    ✋ Aspetta… ci hai ripensato?
                  </strong>
                  <span style={{ fontSize: '0.88rem', color: '#1e293b', lineHeight: 1.45 }}>
                    Vedere la demo per <strong>{data.businessName}</strong> non costa nulla e non ti impegna a niente. Se vuoi darle almeno un&apos;occhiata, clicca qui sotto:
                  </span>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '0.6rem' }}>
                  <input
                    type="text"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="Tuo telefono / WhatsApp (facoltativo)"
                    style={{ padding: '0.7rem 0.9rem', borderRadius: '10px', border: '1.5px solid #111111', background: '#ffffff', color: '#111111', fontSize: '0.9rem' }}
                  />
                  <input
                    type="text"
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="Quando preferisci sentirti? (facoltativo)"
                    style={{ padding: '0.7rem 0.9rem', borderRadius: '10px', border: '1.5px solid #111111', background: '#ffffff', color: '#111111', fontSize: '0.9rem' }}
                  />
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  style={{
                    padding: '0.95rem 1.6rem',
                    borderRadius: '999px',
                    border: '2px solid #111111',
                    background: '#2fb36b',
                    color: '#ffffff',
                    boxShadow: '4px 4px 0 #111111',
                    fontWeight: 900,
                    fontSize: '1rem',
                    cursor: submitting ? 'wait' : 'pointer'
                  }}
                >
                  {submitting ? 'Invio richiesta…' : '✅ Sì, ci ho ripensato! Fammi vedere la demo a 99 €/mese →'}
                </button>
              </form>

              <div style={{ textAlign: 'center', marginTop: '1.4rem', fontSize: '0.82rem', color: '#6f6f67' }}>
                Altrimenti buon lavoro e alla prossima! 👋 ·{' '}
                <a href="https://www.sitoh.it" target="_blank" rel="noopener noreferrer" style={{ color: '#3d6f8a', fontWeight: 700 }}>
                  www.sitoh.it
                </a>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
