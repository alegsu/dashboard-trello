// Template HTML email commerciale ufficiale Sitoh! (www.sitoh.it)
// Pulito, compatto, senza bordi, leggibile su qualsiasi client e smartphone.

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function cleanDomainDisplay(website) {
  return String(website || '')
    .trim()
    .replace(/^https?:\/\//i, '')
    .replace(/\/+$/, '');
}

export function getPrimaryEmailFromLead(lead) {
  if (!lead) return '';
  const emails = lead.audit?.contacts?.emails || [];
  if (Array.isArray(emails) && emails.length > 0) {
    const nonPec = emails.find(e => !/pec|legalmail|postecert|arubapec/i.test(e));
    return String(nonPec || emails[0] || '').trim();
  }
  return '';
}

export function extractLeadIssuesForEmail(lead) {
  const issues = [];
  if (!lead) return issues;

  if (!lead.website) {
    issues.push('Non risulta ancora un sito web proprietario collegato alla scheda Google.');
    return issues;
  }

  if (!lead.reachable) {
    issues.push('Il sito al momento risulta lento ad aprirsi o non raggiungibile.');
  }

  if (lead.designRating === 'BRUTTO') {
    issues.push('La grafica appare datata rispetto agli standard di oggi, soprattutto da smartphone.');
  } else if (lead.designRating === 'DATATO') {
    issues.push('L’aspetto visivo può essere svecchiato per rendere subito più chiari servizi e contatti.');
  }

  if (lead.normativaGrade === 'rosso' || lead.normativaGrade === 'giallo') {
    issues.push('Mancano o vanno sistemati alcuni dettagli su Privacy, Cookie, HTTPS o dati aziendali nel footer.');
  }

  if (lead.responsiveGrade === 'rosso' || lead.responsiveGrade === 'giallo') {
    issues.push('Da telefono la lettura non è comodissima — ed è da lì che arriva la maggior parte delle ricerche.');
  }

  if (lead.aggiornamentoGrade === 'rosso' || lead.aggiornamentoGrade === 'giallo') {
    issues.push('Il sito sembra fermo da un po’ di tempo e Google premia le pagine aggiornate.');
  }

  if (issues.length === 0) {
    issues.push('Ci sono buoni margini per renderlo più veloce su smartphone e più efficace nel portare richieste.');
  }

  return issues.slice(0, 3);
}

export function buildDefaultSitohSubject(lead) {
  const domain = cleanDomainDisplay(lead?.website);
  const name = String(lead?.name || 'la vostra attività').trim();
  if (domain) {
    return `Un'idea per ${domain} — Sitoh!`;
  }
  return `Un'idea per il sito di ${name} — Sitoh!`;
}

export function buildDefaultSitohIntro(lead) {
  const domain = cleanDomainDisplay(lead?.website);
  if (domain) {
    return `Abbiamo dato un'occhiata al vostro sito (${domain}) e ci siamo detti che con un sito nuovo, pulito e pronto sul telefono fareste davvero un'ottima figura.`;
  }
  return `Vi abbiamo cercati online e ci siamo detti che la vostra attività meriterebbe un sito proprio, pulito e facilissimo da trovare su Google.`;
}

export function buildYesMailtoHref({ replyEmail = 'ciao@sitoh.it', businessName = '', website = '' }) {
  // Mai usare encodeURIComponent sull'indirizzo email dopo mailto:, altrimenti "@" diventa "%40" e Gmail lascia il campo "A" vuoto!
  const cleanReply = String(replyEmail || 'ciao@sitoh.it').replace(/[\s<>]/g, '').trim() || 'ciao@sitoh.it';
  const domain = cleanDomainDisplay(website);
  const subject = `SÌ, MI INTERESSA! Demo Sitoh! per ${businessName || 'la mia attività'}`;
  const body = [
    '✅ SÌ, MI INTERESSA!',
    '',
    `Ciao team di Sitoh!, vorrei vedere la demo gratuita senza impegno del nuovo sito a 99 €/mese per ${businessName || 'la mia attività'}${domain ? ` (${domain})` : ''}.`,
    '',
    'Potete ricontattarmi rispondendo qui oppure al mio numero: '
  ].join('\n');
  return `mailto:${cleanReply}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

export function buildSitohHtmlEmail({
  businessName = '',
  website = '',
  issues = [],
  customIntro = '',
  customClosing = '',
  yesCtaText = '✅ SÌ, MI INTERESSA! Fammi vedere la demo →',
  noCtaText = 'No, non mi interessa',
  ctaUrl = 'https://www.sitoh.it',
  replyEmail = 'ciao@sitoh.it',
  noUrl = '{{NO_URL}}',
  senderName = 'Il team di Sitoh!',
  senderPhone = '',
  showPricing = true
}) {
  const domain = cleanDomainDisplay(website);
  const safeDomain = escapeHtml(domain);
  // Rimuove eventuale "Ciao ...!" duplicato se qualcuno lo ha scritto nel campo customIntro
  const rawIntro = (customIntro?.trim() || buildDefaultSitohIntro({ name: businessName, website }))
    .replace(/^(?:👋\s*)?ciao[^!.\n]{0,60}[!.]\s*/i, '');
  const closingText =
    customClosing?.trim() ||
    'Se vi va, vi prepariamo una demo gratuita del vostro nuovo sito con testi, orari e contatti reali. La guardate con calma, senza alcun impegno, e decidete solo se vi piace.';

  const yesHref = buildYesMailtoHref({ replyEmail, businessName, website });
  const safeNoUrl = escapeHtml(noUrl || '{{NO_URL}}');

  const issuesListHtml = (Array.isArray(issues) && issues.length > 0 ? issues : [])
    .map(
      (item) => `
        <tr>
          <td valign="top" width="14" style="padding: 3px 6px 3px 0; font-size: 14px; line-height: 1.5; color: #3d6f8a;">•</td>
          <td style="padding: 3px 0; font-size: 14px; line-height: 1.5; color: #2b2b28; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif;">
            ${escapeHtml(item)}
          </td>
        </tr>`
    )
    .join('');

  const pricingLineHtml = showPricing
    ? `<p style="margin: 14px 0 0 0; padding: 12px 14px; background-color: #f4f7f9; border-radius: 8px; font-size: 14px; line-height: 1.5; color: #1c1c1a;">
         <strong>Il prezzo, tutto qui:</strong> solo <strong>99 €/mese per 12 mesi</strong> (+ IVA). Dopo il primo anno il pagamento finisce e <strong>il sito, il dominio e tutti i file restano vostri al 100%</strong>.
       </p>`
    : '';

  return `<!DOCTYPE html>
<html lang="it">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Sitoh! — Siti web per chi lavora davvero</title>
</head>
<body style="margin: 0; padding: 0; background-color: #ffffff; color: #1c1c1a; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color: #ffffff;">
    <tr>
      <td align="center" style="padding: 20px 16px;">
        <table role="presentation" width="560" cellspacing="0" cellpadding="0" border="0" style="max-width: 560px; width: 100%; text-align: left;">

          <!-- Header minimale senza bordi -->
          <tr>
            <td style="padding: 0 0 16px 0;">
              <a href="${escapeHtml(ctaUrl)}" target="_blank" style="text-decoration: none; color: #111111; font-size: 24px; font-weight: 900; letter-spacing: -0.04em;">
                Sitoh<span style="display: inline-block; margin-left: 2px; padding: 0 7px; background-color: #b9d9ea; border-radius: 999px; font-size: 18px; line-height: 1.25; color: #111111;">!</span>
              </a>
              <span style="margin-left: 10px; font-size: 12px; color: #70706a;">Siti web per chi lavora davvero</span>
            </td>
          </tr>

          <!-- Saluto semplice + Intro -->
          <tr>
            <td style="padding: 0 0 12px 0; font-size: 15px; line-height: 1.6; color: #1c1c1a;">
              <p style="margin: 0 0 10px 0; font-size: 17px; font-weight: 700; color: #111111;">Ciao!</p>
              <p style="margin: 0;">${escapeHtml(rawIntro).replace(/\n/g, '<br />')}</p>
            </td>
          </tr>

          <!-- Punti notati sul sito (sfondo morbido, zero bordi) -->
          ${
            issuesListHtml
              ? `
          <tr>
            <td style="padding: 4px 0 14px 0;">
              <div style="background-color: #faf8f4; border-radius: 8px; padding: 12px 14px;">
                <div style="font-size: 12px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.04em; color: #66665f; margin-bottom: 6px;">
                  Cosa abbiamo notato${safeDomain ? ` su ${safeDomain}` : ''}
                </div>
                <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
                  ${issuesListHtml}
                </table>
              </div>
            </td>
          </tr>`
              : ''
          }

          <!-- Proposta + 3 passi compatti + Prezzo -->
          <tr>
            <td style="padding: 0 0 18px 0; font-size: 15px; line-height: 1.6; color: #1c1c1a;">
              <p style="margin: 0 0 12px 0;">${escapeHtml(closingText).replace(/\n/g, '<br />')}</p>
              <p style="margin: 0 0 6px 0; font-size: 14px; font-weight: 700; color: #111111;">Come funziona (zero sbatti):</p>
              <p style="margin: 0; font-size: 14px; line-height: 1.65; color: #33332f;">
                <strong>1.</strong> Prepariamo prima la demo gratuita con i vostri contenuti reali.<br />
                <strong>2.</strong> La guardate con calma e la sistemiamo insieme.<br />
                <strong>3.</strong> Se vi piace va online, altrimenti amici come prima.
              </p>
              ${pricingLineHtml}
            </td>
          </tr>

          <!-- Pulsanti SÌ / NO chiari, compatti, senza bordi pesanti -->
          <tr>
            <td style="padding: 4px 0 18px 0;">
              <div style="margin-bottom: 10px;">
                <a href="${escapeHtml(yesHref)}" style="display: inline-block; background-color: #22a05b; color: #ffffff; text-decoration: none; font-weight: 700; font-size: 15px; padding: 13px 22px; border-radius: 8px;">
                  ${escapeHtml(yesCtaText)}
                </a>
              </div>
              <div style="font-size: 12px; color: #70706a; margin-bottom: 12px;">
                Cliccando si apre la mail già pronta con scritto <strong>«SÌ, MI INTERESSA!»</strong> — basta premere Invia.
              </div>
              <div>
                <a href="${safeNoUrl}" target="_blank" style="display: inline-block; background-color: #f3f2ee; color: #55554f; text-decoration: none; font-weight: 600; font-size: 13px; padding: 8px 14px; border-radius: 6px;">
                  ${escapeHtml(noCtaText)}
                </a>
              </div>
            </td>
          </tr>

          <!-- Firma e link puliti -->
          <tr>
            <td style="padding: 12px 0 0 0; font-size: 13px; line-height: 1.55; color: #66665f;">
              Un saluto,<br />
              <strong style="color: #111111;">${escapeHtml(senderName)}</strong> · <a href="${escapeHtml(ctaUrl)}" target="_blank" style="color: #2b6cb0; text-decoration: none;">www.sitoh.it</a>${senderPhone ? ` · ${escapeHtml(senderPhone)}` : ''}<br />
              <span style="font-size: 11px; color: #8c8c85;">
                Non vi interessa? Cliccate «${escapeHtml(noCtaText)}» qui sopra o rispondete «no grazie» e non vi riscriveremo più.
              </span>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export function buildSitohPlainText({
  businessName = '',
  website = '',
  issues = [],
  customIntro = '',
  customClosing = '',
  ctaUrl = 'https://www.sitoh.it',
  noUrl = '',
  senderName = 'Il team di Sitoh!',
  senderPhone = '',
  showPricing = true
}) {
  const domain = cleanDomainDisplay(website);
  const rawIntro = (customIntro?.trim() || buildDefaultSitohIntro({ name: businessName, website }))
    .replace(/^(?:👋\s*)?ciao[^!.\n]{0,60}[!.]\s*/i, '');
  const closingText =
    customClosing?.trim() ||
    'Se vi va, vi prepariamo una demo gratuita del vostro nuovo sito con testi, orari e contatti reali. La guardate con calma, senza alcun impegno, e decidete solo se vi piace.';

  return [
    'Ciao!',
    '',
    rawIntro,
    '',
    issues.length > 0 ? `Cosa abbiamo notato${domain ? ` su ${domain}` : ''}:` : '',
    ...issues.map(i => `- ${i}`),
    '',
    closingText,
    '',
    'Come funziona:',
    '1. Prepariamo prima la demo gratuita con i vostri contenuti reali.',
    '2. La guardate con calma e la sistemiamo insieme.',
    '3. Se vi piace va online, altrimenti amici come prima.',
    showPricing ? '\nPrezzo: solo 99 €/mese per 12 mesi (+ IVA). Dopo il primo anno il sito, il dominio e tutti i file restano vostri al 100%.' : '',
    '',
    'SÌ, MI INTERESSA! -> Rispondi a questa email scrivendo "SÌ, fammi vedere la demo!"',
    noUrl ? `No, non mi interessa -> ${noUrl}` : 'Non vi interessa? Rispondete "no grazie" e non vi riscriveremo più.',
    '',
    `${senderName} — www.sitoh.it${senderPhone ? ` — ${senderPhone}` : ''}`
  ]
    .filter(line => line !== null && line !== undefined)
    .join('\n');
}
