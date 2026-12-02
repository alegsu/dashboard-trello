import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { test } from 'node:test';
import { routeSitohMessages } from './sitoh-whatsapp-relay.mjs';

const start = 'Ciao TOH! Arrivo da Sitoh! e vorrei la demo del mio sito.';
const config = { SITOH_WHATSAPP_RELAY_KEY: 'test-key', SITOH_WHATSAPP_META_APP_SECRET: 'test-meta-secret' };
const number = '1157873830737599';
const clock = Date.parse('2026-12-02T20:50:00Z');

function message(sender, id, text) {
  return { from: sender, id: 'wamid.' + id, type: 'text', text: { body: text } };
}

function fixture() {
  const stored = new Map();
  const calls = [];
  const sent = [];
  async function deliver(messages, options = {}) {
    const body = {
      object: 'whatsapp_business_account',
      entry: [{ changes: [{ field: 'messages', value: { metadata: { phone_number_id: options.number ?? number }, messages } }] }],
    };
    const rawBody = JSON.stringify(body);
    const signature = options.signature ?? 'sha256=' + createHmac('sha256', config.SITOH_WHATSAPP_META_APP_SECRET).update(rawBody).digest('hex');
    return routeSitohMessages({
      body, rawBody, signature, env: options.env ?? config, now: clock,
      settings: {
        findUnique: async ({ where }) => stored.has(where.key) ? { value: stored.get(where.key) } : null,
        upsert: async ({ where, update }) => stored.set(where.key, update.value),
      },
      fetcher: async (_url, request) => {
        assert.equal(request.headers['X-Sitoh-Relay-Key'], config.SITOH_WHATSAPP_RELAY_KEY);
        const payload = JSON.parse(request.body);
        calls.push(payload);
        if (payload.kind === 'delivery') return Response.json({ ok: true });
        const inbound = payload.event.messages[0];
        return Response.json({ messageId: inbound.id, reply: inbound.text.body === start ? 'Come si chiama la tua attività?' : 'Mi dai l’indirizzo completo?' });
      },
      send: async (...args) => { sent.push(args); return 'wamid.out'; },
    });
  }
  return { deliver, calls, sent, stored };
}

const remaining = result => result.entry.flatMap(entry => entry.changes.flatMap(change => change.value.messages));

test('Smista l’avvio e le risposte successive a TOH! e conserva gli altri messaggi', async () => {
  const { deliver, calls, sent } = fixture();
  const from = '390009002126';
  const other = message('390009002199', 'unrelated', 'Cosa c’è da fare oggi?');
  const first = await deliver([message(from, 'first', start), other]);
  assert.deepEqual(remaining(first), [other]);
  assert.deepEqual(remaining(await deliver([message(from, 'next', 'Pizzeria di prova')])), []);
  assert.deepEqual(sent.map(args => args[2]), ['Come si chiama la tua attività?', 'Mi dai l’indirizzo completo?']);
  assert.deepEqual(calls.map(call => call.kind), ['message', 'delivery', 'message', 'delivery']);
  assert.equal(calls[3].outboundId, 'wamid.out');
});

test('Richiede la firma Meta per aprire un dialogo Sitoh!', async () => {
  const { deliver, calls, sent, stored } = fixture();
  const first = await deliver([message('390009002126', 'spoof', start)], { signature: 'invalid' });
  assert.deepEqual(remaining(first), []);
  assert.equal(stored.size, 0);
  assert.deepEqual(calls, []);
  assert.deepEqual(sent, []);
});

test('Il canale resta invariato a integrazione spenta o per un altro numero', async () => {
  const { deliver, calls } = fixture();
  const seed = message('390009002126', 'first', start);
  assert.deepEqual(remaining(await deliver([seed], { env: {} })), [seed]);
  assert.deepEqual(remaining(await deliver([seed], { number: '1000000000' })), [seed]);
  assert.deepEqual(calls, []);
});