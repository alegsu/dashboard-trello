import { createHmac, timingSafeEqual } from 'node:crypto';

const sitohPhoneId = '1157873830737599';
const relayUrl = 'https://shinyupdev.app.n8n.cloud/webhook/sitoh-whatsapp-relay';
const sessionDuration = 30 * 24 * 60 * 60 * 1000;

function isVerified(rawBody, signature, appSecret) {
  if (!/^sha256=[a-f0-9]{64}$/i.test(signature ?? '')) return false;
  const expected = createHmac('sha256', appSecret).update(rawBody).digest();
  return timingSafeEqual(expected, Buffer.from(signature.slice(7), 'hex'));
}

function startsSitohConversation(message) {
  const text = message.text?.body;
  return typeof text === 'string' && /(?:\barrivo da sitoh\b|\bciao toh\b)[\s\S]*?\bdemo\b/i.test(text);
}

async function callRelay(fetcher, key, payload, timeout) {
  const response = await fetcher(relayUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Sitoh-Relay-Key': key },
    body: JSON.stringify(payload),
    redirect: 'error',
    signal: AbortSignal.timeout(timeout),
  });
  if (!response.ok) throw new Error('TOH! relay HTTP ' + response.status);
  return response.json();
}

export async function routeSitohMessages({
  body, rawBody, signature, settings, send, env = process.env, fetcher = fetch, now = Date.now(),
}) {
  const key = env.SITOH_WHATSAPP_RELAY_KEY;
  const appSecret = env.SITOH_WHATSAPP_META_APP_SECRET;
  if (!key || !appSecret || body.object !== 'whatsapp_business_account') return body;

  const verified = isVerified(rawBody, signature, appSecret);
  const remaining = [];
  for (const entry of body.entry ?? []) {
    const changes = [];
    for (const change of entry.changes ?? []) {
      const value = change.value;
      if (change.field !== 'messages' || value?.metadata?.phone_number_id !== sitohPhoneId) {
        changes.push(change);
        continue;
      }

      const messages = [];
      for (const message of value.messages ?? []) {
        const sender = String(message.from ?? '');
        const messageId = message.id;
        if (!/^\d{7,18}$/.test(sender) || typeof messageId !== 'string' || !messageId.startsWith('wamid.')) {
          messages.push(message);
          continue;
        }
        const seed = startsSitohConversation(message);
        const sessionKey = 'SITOH_WA_SESSION:' + createHmac('sha256', key).update(sender).digest('hex');
        const session = await settings.findUnique({ where: { key: sessionKey } });
        const active = Number(session?.value) >= now;
        if (!seed && !active) {
          messages.push(message);
          continue;
        }
        if (!verified) {
          console.warn('Firma Meta non valida per un messaggio Sitoh!');
          continue;
        }

        try {
          if (seed || Number(session?.value) < now + sessionDuration / 2) {
            const expires = String(now + sessionDuration);
            await settings.upsert({
              where: { key: sessionKey },
              create: { key: sessionKey, value: expires },
              update: { value: expires },
            });
          }
          const event = { metadata: value.metadata, messages: [message] };
          const result = await callRelay(fetcher, key, { kind: 'message', event }, 26000);
          if (result?.messageId !== messageId || typeof result.reply !== 'string' || !result.reply.trim()) continue;

          let outboundId = '';
          try {
            outboundId = await send(sitohPhoneId, sender, result.reply.slice(0, 4096));
          } finally {
            await callRelay(fetcher, key, {
              kind: 'delivery', messageId, outboundId: outboundId || '',
            }, 9000);
          }
        } catch (error) {
          console.error('TOH! non ha completato il turno WhatsApp:', error.message);
        }
      }
      if (messages.length) changes.push({ ...change, value: { ...value, messages } });
    }
    if (changes.length) remaining.push({ ...entry, changes });
  }
  return { ...body, entry: remaining };
}