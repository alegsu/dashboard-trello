import { NextResponse } from 'next/server';
import { prisma } from '@/utils/prisma';
import {
  getMetaConfig,
  maskSecret,
  META_SETTING_KEYS,
  testMetaToken
} from '@/utils/metaGraph';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const { accessToken, pageClientMap, manualPages } = await getMetaConfig();
    return NextResponse.json({
      configured: Boolean(accessToken) || manualPages.length > 0,
      hasSystemToken: Boolean(accessToken),
      maskedToken: maskSecret(accessToken),
      openaiConfigured: Boolean(process.env.OPENAI_API_KEY),
      pageClientMap,
      manualPages: manualPages.map((p) => ({
        id: p.id,
        name: p.name,
        maskedToken: maskSecret(p.accessToken)
      }))
    });
  } catch (error) {
    console.error('[meta-qa/settings GET]', error);
    return NextResponse.json(
      { error: 'Errore lettura configurazione Meta QA' },
      { status: 500 }
    );
  }
}

export async function POST(request) {
  try {
    const body = await request.json();
    const { action, accessToken, pageClientMap, addManualPage, removeManualPageId } = body || {};

    if (action === 'test') {
      const current = await getMetaConfig();
      const tokenToTest = String(accessToken || current.accessToken || '').trim();
      if (!tokenToTest) {
        return NextResponse.json(
          { error: 'Inserisci un token Meta prima di eseguire il test.' },
          { status: 400 }
        );
      }
      const result = await testMetaToken(tokenToTest);
      return NextResponse.json({ success: true, ...result });
    }

    if (accessToken !== undefined) {
      const clean = String(accessToken || '').trim();
      if (!clean) {
        await prisma.systemSetting.deleteMany({
          where: { key: META_SETTING_KEYS.ACCESS_TOKEN }
        });
      } else {
        await prisma.systemSetting.upsert({
          where: { key: META_SETTING_KEYS.ACCESS_TOKEN },
          update: { value: clean },
          create: { key: META_SETTING_KEYS.ACCESS_TOKEN, value: clean }
        });
      }
    }

    if (pageClientMap !== undefined && pageClientMap && typeof pageClientMap === 'object') {
      const sanitized = {};
      for (const [k, v] of Object.entries(pageClientMap)) {
        if (k && v) sanitized[String(k)] = String(v);
      }
      await prisma.systemSetting.upsert({
        where: { key: META_SETTING_KEYS.PAGE_CLIENT_MAP },
        update: { value: JSON.stringify(sanitized) },
        create: { key: META_SETTING_KEYS.PAGE_CLIENT_MAP, value: JSON.stringify(sanitized) }
      });
    }

    if (addManualPage && addManualPage.id && addManualPage.accessToken) {
      const current = await getMetaConfig();
      const next = current.manualPages.filter((p) => p.id !== String(addManualPage.id).trim());
      next.push({
        id: String(addManualPage.id).trim(),
        name: String(addManualPage.name || `Pagina ${addManualPage.id}`).trim(),
        accessToken: String(addManualPage.accessToken).trim()
      });
      await prisma.systemSetting.upsert({
        where: { key: META_SETTING_KEYS.MANUAL_PAGES },
        update: { value: JSON.stringify(next) },
        create: { key: META_SETTING_KEYS.MANUAL_PAGES, value: JSON.stringify(next) }
      });
    }

    if (removeManualPageId) {
      const current = await getMetaConfig();
      const next = current.manualPages.filter((p) => p.id !== String(removeManualPageId).trim());
      await prisma.systemSetting.upsert({
        where: { key: META_SETTING_KEYS.MANUAL_PAGES },
        update: { value: JSON.stringify(next) },
        create: { key: META_SETTING_KEYS.MANUAL_PAGES, value: JSON.stringify(next) }
      });
    }

    const updated = await getMetaConfig();
    return NextResponse.json({
      success: true,
      configured: Boolean(updated.accessToken) || updated.manualPages.length > 0,
      hasSystemToken: Boolean(updated.accessToken),
      maskedToken: maskSecret(updated.accessToken),
      openaiConfigured: Boolean(process.env.OPENAI_API_KEY),
      pageClientMap: updated.pageClientMap,
      manualPages: updated.manualPages.map((p) => ({
        id: p.id,
        name: p.name,
        maskedToken: maskSecret(p.accessToken)
      }))
    });
  } catch (error) {
    console.error('[meta-qa/settings POST]', error);
    return NextResponse.json(
      { error: error?.message || 'Errore salvataggio configurazione Meta' },
      { status: 400 }
    );
  }
}
