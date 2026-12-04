// Template HTML email commerciale ufficiale Sitoh! (www.sitoh.it)
// Design tokens fedeli a sitoh-landing/style.css:
// --sitoh-paper: #faf8f4 | --sitoh-ink: #111111 | --sitoh-blue: #b9d9ea | --sitoh-muted: #55554f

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
    issues.push('Non risulta ancora un sito web proprietario collegato alla vostra scheda Google: chi vi cerca rischia di finire subito dal vicino.');
    return issues;
  }

  if (!lead.reachable) {
    issues.push('Il sito al momento risulta irraggiungibile o lento ad aprirsi: chi clicca da Google rischia di chiudere subito la pagina.');
  }

  if (lead.designRating === 'BRUTTO') {
    issues.push('La grafica appare datata rispetto agli standard di oggi: chi vi scopre da telefono decide in 3 secondi se contattarvi o passare oltre.');
  } else if (lead.designRating === 'DATATO') {
    issues.push('L’aspetto visivo del sito può essere svecchiato e reso molto più chiaro, veloce e moderno per trasformare le visite in richieste.');
  }

  if (lead.normativaGrade === 'rosso' || lead.normativaGrade === 'giallo') {
    issues.push('Alcuni dettagli lato Privacy / Cookie / HTTPS e dati aziendali nel footer andrebbero sistemati per stare tranquilli con le norme attuali.');
  }

  if (lead.responsiveGrade === 'rosso' || lead.responsiveGrade === 'giallo') {
    issues.push('Da smartphone la lettura non risulta comodissima — ed è proprio dal telefono che arriva oggi la maggior parte delle ricerche locali.');
  }

  if (lead.aggiornamentoGrade === 'rosso' || lead.aggiornamentoGrade === 'giallo') {
    issues.push('Il sito sembra fermo da un po’ di tempo: Google tende a premiare e mostrare più in alto le attività con pagine fresche e aggiornate.');
  }

  if (issues.length === 0) {
    issues.push('Abbiamo visto margini interessanti per rendere la vostra presenza online più moderna, rapida da leggere su smartphone e orientata a generare contatti.');
  }

  return issues.slice(0, 4);
}

export function buildDefaultSitohSubject(lead) {
  const domain = cleanDomainDisplay(lead?.website);
  const name = String(lead?.name || 'la vostra attività').trim();
  if (domain) {
    return `Houston, abbiamo dato un'occhiata a ${domain} 👀 — un'idea da Sitoh!`;
  }
  return `Un'idea pronta per il sito di ${name} — Sitoh!`;
}

export function buildDefaultSitohIntro(lead) {
  const name = String(lead?.name || 'la vostra attività').trim();
  const domain = cleanDomainDisplay(lead?.website);
  if (domain) {
    return `Ciao ${name}! Abbiamo dato un'occhiata al vostro sito (${domain}) e ci siamo detti: «con un sito nuovo, pulito e pronto sul telefono, farebbero una figura pazzesca».`;
  }
  return `Ciao ${name}! Vi abbiamo cercati online e ci siamo detti: «un'attività così meriterebbe un sito proprio, pulito e facilissimo da trovare su Google».`;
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
  const safeName = escapeHtml(businessName || 'la tua attività');
  const domain = cleanDomainDisplay(website);
  const safeDomain = escapeHtml(domain);
  const introText = customIntro?.trim() || buildDefaultSitohIntro({ name: businessName, website });
  const closingText =
    customClosing?.trim() ||
    'Non ti chiediamo di immaginarlo: se vuoi, ti prepariamo una demo gratuita del vostro nuovo sito con i vostri testi, orari e contatti. La guardi con calma, senza alcun impegno, e decidi solo se ti piace.';

  const yesHref = buildYesMailtoHref({ replyEmail, businessName, website });
  const safeNoUrl = escapeHtml(noUrl || '{{NO_URL}}');

  const issuesListHtml = (Array.isArray(issues) && issues.length > 0 ? issues : [])
    .map(
      (item) => `
        <tr>
          <td valign="top" style="padding: 6px 10px 6px 0; font-size: 15px; line-height: 1.45; color: #e5484d; font-weight: 800;">●</td>
          <td style="padding: 6px 0; font-size: 14px; line-height: 1.5; color: #2b2b28; font-family: 'Outfit', -apple-system, BlinkMacSystemFont, 'Segoe UI', Arial, sans-serif;">
            ${escapeHtml(item)}
          </td>
        </tr>`
    )
    .join('');

  const pricingBlockHtml = showPricing
    ? `
      <tr>
        <td style="padding: 0 28px 22px 28px;">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color: #faf8f4; border: 1.5px solid #111111; border-radius: 14px;">
            <tr>
              <td style="padding: 16px 18px; font-family: 'Outfit', -apple-system, BlinkMacSystemFont, 'Segoe UI', Arial, sans-serif;">
                <div style="font-size: 11px; font-weight: 800; letter-spacing: 0.08em; text-transform: uppercase; color: #3d6f8a; margin-bottom: 4px;">
                  Il prezzo. Tutto qui.
                </div>
                <div style="font-size: 21px; font-weight: 900; color: #111111; line-height: 1.25;">
                  Solo 99 € al mese, per 12 mesi <span style="font-size: 12px; font-weight: 500; color: #55554f;">(+ IVA)</span>
                </div>
                <div style="font-size: 13px; color: #55554f; line-height: 1.45; margin-top: 6px;">
                  Dopo il primo anno <strong>il sito resta tuo</strong>, il pagamento a Sitoh! finisce e ti consegniamo dominio intestato a te, accessi e file completi. Zero vincoli, zero sorprese.
                </div>
              </td>
            </tr>
          </table>
        </td>
      </tr>`
    : '';

  return `<!DOCTYPE html>
<html lang="it">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Sitoh! — Siti web per chi lavora davvero</title>
</head>
<body style="margin: 0; padding: 0; background-color: #faf8f4; color: #111111; font-family: 'Outfit', -apple-system, BlinkMacSystemFont, 'Segoe UI', Arial, sans-serif;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color: #faf8f4; padding: 28px 14px;">
    <tr>
      <td align="center">
        <!-- Main Sitoh! Card -->
        <table role="presentation" width="600" cellspacing="0" cellpadding="0" border="0" style="max-width: 600px; width: 100%; background-color: #ffffff; border: 2px solid #111111; border-radius: 18px; overflow: hidden; box-shadow: 6px 6px 0 #b9d9ea;">

          <!-- Top Header Brand Bar -->
          <tr>
            <td style="background-color: #faf8f4; padding: 20px 28px; border-bottom: 1.5px solid #111111;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
                <tr>
                  <td align="left" valign="middle">
                    <a href="${escapeHtml(ctaUrl)}" target="_blank" style="text-decoration: none; color: #111111; font-size: 30px; font-weight: 900; letter-spacing: -0.045em; font-family: 'Outfit', -apple-system, BlinkMacSystemFont, 'Segoe UI', Arial, sans-serif;">
                      Sitoh<span style="display: inline-block; margin-left: 3px; padding: 1px 8px; background-color: #b9d9ea; border: 1.5px solid #111111; border-radius: 999px; font-size: 20px; line-height: 1.1; vertical-align: middle;">!</span>
                    </a>
                  </td>
                  <td align="right" valign="middle" style="font-size: 12px; font-weight: 600; color: #55554f;">
                    Siti web per chi lavora davvero
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Friendly Sky-Blue Intro Bubble (Sitoh! TOH style) -->
          <tr>
            <td style="padding: 26px 28px 16px 28px;">
              <div style="background-color: #b9d9ea; border: 1.5px solid #111111; border-radius: 4px 16px 16px 16px; padding: 16px 18px; font-size: 15px; line-height: 1.55; color: #111111;">
                <strong style="display: block; font-size: 17px; margin-bottom: 6px;">👋 Ciao ${safeName}!</strong>
                ${escapeHtml(introText).replace(/\n/g, '<br />')}
              </div>
            </td>
          </tr>

          <!-- Audit Findings Box -->
          ${
            issuesListHtml
              ? `
          <tr>
            <td style="padding: 6px 28px 18px 28px;">
              <div style="font-size: 12px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.06em; color: #55554f; margin-bottom: 8px;">
                🔍 Cosa abbiamo notato${safeDomain ? ` su <span style="font-family: monospace; color: #111111;">${safeDomain}</span>` : ''}
              </div>
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color: #fffaf8; border: 1px solid #e6ddd5; border-left: 4px solid #e5484d; border-radius: 10px; padding: 10px 14px;">
                ${issuesListHtml}
              </table>
            </td>
          </tr>`
              : ''
          }

          <!-- Solution Copy -->
          <tr>
            <td style="padding: 4px 28px 18px 28px; font-size: 15px; line-height: 1.6; color: #2b2b28;">
              ${escapeHtml(closingText).replace(/\n/g, '<br />')}
            </td>
          </tr>

          <!-- 3 Steps: Tre passi. Zero sbatti. -->
          <tr>
            <td style="padding: 0 28px 22px 28px;">
              <div style="font-size: 17px; font-weight: 800; color: #111111; margin-bottom: 10px;">
                Tre passi. Zero sbatti.
              </div>
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
                <tr>
                  <td width="33%" valign="top" style="padding: 10px; background-color: #faf8f4; border: 1px solid #d8d4cc; border-radius: 10px;">
                    <div style="display: inline-block; width: 22px; height: 22px; line-height: 22px; text-align: center; background-color: #111111; color: #faf8f4; border-radius: 50%; font-size: 12px; font-weight: 800; margin-bottom: 6px;">1</div>
                    <div style="font-size: 13px; font-weight: 800; color: #111111; margin-bottom: 3px;">Prepariamo la demo</div>
                    <div style="font-size: 12px; color: #55554f; line-height: 1.4;">Con i vostri servizi, foto, orari e contatti reali.</div>
                  </td>
                  <td width="8"></td>
                  <td width="33%" valign="top" style="padding: 10px; background-color: #faf8f4; border: 1px solid #d8d4cc; border-radius: 10px;">
                    <div style="display: inline-block; width: 22px; height: 22px; line-height: 22px; text-align: center; background-color: #111111; color: #faf8f4; border-radius: 50%; font-size: 12px; font-weight: 800; margin-bottom: 6px;">2</div>
                    <div style="font-size: 13px; font-weight: 800; color: #111111; margin-bottom: 3px;">Decidi con calma</div>
                    <div style="font-size: 12px; color: #55554f; line-height: 1.4;">La guardi senza impegno e la sistemiamo insieme.</div>
                  </td>
                  <td width="8"></td>
                  <td width="33%" valign="top" style="padding: 10px; background-color: #faf8f4; border: 1px solid #d8d4cc; border-radius: 10px;">
                    <div style="display: inline-block; width: 22px; height: 22px; line-height: 22px; text-align: center; background-color: #2fb36b; color: #ffffff; border-radius: 50%; font-size: 12px; font-weight: 800; margin-bottom: 6px;">3</div>
                    <div style="font-size: 13px; font-weight: 800; color: #111111; margin-bottom: 3px;">Online e resta tuo</div>
                    <div style="font-size: 12px; color: #55554f; line-height: 1.4;">Dominio intestato a te, accessi e copia completa.</div>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Transparent Price Card -->
          ${pricingBlockHtml}

          <!-- SUPER EVIDENT TWO-CHOICE RESPONSE BOX (SÌ / NO) -->
          <tr>
            <td style="padding: 0 28px 22px 28px;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color: #f0f9f4; border: 2px solid #111111; border-radius: 16px; box-shadow: 4px 4px 0 #b9d9ea;">
                <tr>
                  <td align="center" style="padding: 20px 18px 18px 18px; font-family: 'Outfit', -apple-system, BlinkMacSystemFont, 'Segoe UI', Arial, sans-serif;">
                    <div style="font-size: 13px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.06em; color: #1e7a48; margin-bottom: 6px;">
                      ⚡ Rispondi con un solo click — Zero impegno
                    </div>
                    <div style="font-size: 16px; font-weight: 800; color: #111111; margin-bottom: 16px;">
                      Vuoi vedere la demo gratuita del nuovo sito di ${safeName}?
                    </div>

                    <!-- YES BUTTON (Pre-filled Mailto with big YES) -->
                    <div style="margin-bottom: 14px;">
                      <a href="${escapeHtml(yesHref)}" style="display: inline-block; background-color: #2fb36b; color: #ffffff; text-decoration: none; font-weight: 900; font-size: 16px; padding: 15px 28px; border-radius: 999px; border: 2px solid #111111; box-shadow: 4px 4px 0 #111111;">
                        ${escapeHtml(yesCtaText)}
                      </a>
                    </div>

                    <div style="font-size: 12px; color: #55554f; margin-bottom: 14px;">
                      (Si apre subito la tua mail già pre-compilata con un bel <strong>«SÌ, MI INTERESSA!»</strong> — ti basta premere Invia!)
                    </div>

                    <!-- NO BUTTON (Opens FOMO landing & moves to pipeline NO) -->
                    <div>
                      <a href="${safeNoUrl}" target="_blank" style="display: inline-block; background-color: #faf8f4; color: #55554f; text-decoration: none; font-weight: 700; font-size: 13px; padding: 9px 20px; border-radius: 999px; border: 1.5px solid #b5b5ae;">
                        ❌ ${escapeHtml(noCtaText)}
                      </a>
                    </div>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <tr>
            <td align="center" style="padding: 0 28px 22px 28px; font-size: 13px; color: #55554f; line-height: 1.5;">
              Vuoi prima curiosare come lavoriamo? <a href="${escapeHtml(ctaUrl)}" target="_blank" style="color: #111111; font-weight: 700; text-decoration: underline;">Scopri Sitoh! su www.sitoh.it →</a>
              ${senderPhone ? `<br />Se preferisci a voce o WhatsApp: <strong style="color: #111111;">${escapeHtml(senderPhone)}</strong>` : ''}
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="background-color: #faf8f4; border-top: 1px solid #d8d4cc; padding: 16px 28px; font-size: 12px; color: #6f6f67; line-height: 1.5;">
              <strong style="color: #111111;">${escapeHtml(senderName)}</strong> · <a href="${escapeHtml(ctaUrl)}" target="_blank" style="color: #3d6f8a; text-decoration: underline;">www.sitoh.it</a><br />
              Sitoh! — da un'idea di ShinyUp.<br />
              <span style="font-size: 11px; color: #77776f;">
                Non ti interessa? Clicca «No, non mi interessa» qui sopra o rispondi «no grazie» e non ti disturbiamo più, promesso!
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
  const introText = customIntro?.trim() || buildDefaultSitohIntro({ name: businessName, website });
  const closingText =
    customClosing?.trim() ||
    'Non ti chiediamo di immaginarlo: se vuoi, ti prepariamo una demo gratuita del vostro nuovo sito con i vostri testi, orari e contatti. La guardi con calma, senza alcun impegno, e decidi solo se ti piace.';

  return [
    `Ciao ${businessName || 'team'}!`,
    '',
    introText,
    '',
    issues.length > 0 ? `Cosa abbiamo notato${domain ? ` su ${domain}` : ''}:` : '',
    ...issues.map(i => `- ${i}`),
    '',
    closingText,
    '',
    'Tre passi. Zero sbatti:',
    '1) Prepariamo prima la demo con i vostri servizi, orari e contatti.',
    '2) La guardi con calma e la sistemiamo insieme.',
    '3) Va online e resta tuo (dominio intestato a te, accessi e file completi).',
    showPricing ? '\nPrezzo trasparente: solo 99 €/mese per 12 mesi (+ IVA). Dopo il primo anno il sito resta tuo al 100%.' : '',
    '',
    '✅ SÌ, MI INTERESSA! → Rispondi a questa email scrivendo "SÌ, fammi vedere la demo!"',
    noUrl ? `❌ No, non mi interessa → ${noUrl}` : '❌ Non ti interessa? Rispondi "no grazie" e non ti disturbiamo più.',
    '',
    `Scopri come funziona: ${ctaUrl}`,
    senderPhone ? `Telefono / WhatsApp: ${senderPhone}` : '',
    '',
    `${senderName} — Sitoh! (www.sitoh.it)`
  ]
    .filter(line => line !== null && line !== undefined)
    .join('\n');
}
