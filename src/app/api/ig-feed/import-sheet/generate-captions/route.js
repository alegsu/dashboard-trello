import { NextResponse } from 'next/server';
import OpenAI from 'openai';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

// POST /api/ig-feed/import-sheet/generate-captions - Genera bozze caption Instagram AI dai brief del piano editoriale
export async function POST(request) {
  try {
    if (!process.env.OPENAI_API_KEY) {
      return NextResponse.json({ error: 'Chiave OPENAI_API_KEY non configurata sul server' }, { status: 500 });
    }

    const body = await request.json();
    const { brandName = '', aiTonePrompt = '', bilingual = false, items = [] } = body;

    if (!Array.isArray(items) || items.length === 0) {
      return NextResponse.json({ error: 'Nessun post selezionato per la generazione' }, { status: 400 });
    }

    const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

    const toneInstruction = aiTonePrompt?.trim()
      ? `Brand tone of voice: ${aiTonePrompt.trim()}`
      : 'Use an authentic, refined, engaging Instagram editorial tone suited to the brand.';

    const langInstruction = bilingual
      ? 'For each post, write BOTH a polished Italian caption ("caption") AND a natural English version ("captionEn").'
      : 'For each post, write a polished Italian caption ("caption") and leave "captionEn" as "". (If the brief is strictly in English for an international brand, you may still write the primary caption in Italian unless the brand tone specifies English.)';

    const systemPrompt = `You are a senior social media copywriter creating Instagram captions${brandName ? ` for "${brandName}"` : ''}.
${toneInstruction}
${langInstruction}
Rules:
- Keep captions concise, scannable, with tasteful line breaks, 1-3 relevant emojis max, a natural CTA aligned with the post's objective, and 5-8 relevant hashtags at the bottom.
- Never invent specific prices, dates, or technical specs that are not in the brief.
- Return ONLY a valid JSON object of shape: { "items": [ { "tempId": "...", "caption": "...", "captionEn": "..." } ] }.`;

    // Elabora a blocchi di max 8 post per restare veloci e precisi
    const batches = [];
    for (let i = 0; i < items.length; i += 8) {
      batches.push(items.slice(i, i + 8));
    }

    const captionsMap = {};

    await Promise.all(
      batches.map(async (batch) => {
        const compactBriefs = batch.map((it) => ({
          tempId: it.tempId,
          date: it.scheduledDate || '',
          format: it.formatRaw || it.type || 'post',
          topic: it.topic || '',
          objective: it.objective || '',
          brief: it.content || '',
          note: it.note || ''
        }));

        const completion = await openai.chat.completions.create({
          model: 'gpt-4o-mini',
          temperature: 0.6,
          response_format: { type: 'json_object' },
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: JSON.stringify({ posts: compactBriefs }) }
          ]
        });

        const raw = completion.choices?.[0]?.message?.content || '{}';
        const parsed = JSON.parse(raw);
        const list = Array.isArray(parsed.items) ? parsed.items : [];
        for (const entry of list) {
          if (entry?.tempId) {
            captionsMap[entry.tempId] = {
              caption: String(entry.caption || '').trim(),
              captionEn: String(entry.captionEn || '').trim()
            };
          }
        }
      })
    );

    return NextResponse.json({ captions: captionsMap });
  } catch (error) {
    console.error('[IG Sheet AI Captions] Error:', error);
    return NextResponse.json(
      { error: error?.message || 'Errore generazione copy con AI' },
      { status: 500 }
    );
  }
}
