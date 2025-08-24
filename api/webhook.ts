import type { VercelRequest, VercelResponse } from '@vercel/node';

const MAKE = process.env.MAKE_WEBHOOK_URL!;

function tryParse(raw: any): any {
  if (!raw) return {};
  if (typeof raw === 'object') return raw;
  try { return JSON.parse(String(raw)); } catch { return {}; }
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    console.log('[gateway] non-POST:', req.method);
    return res.status(200).send('ok');
  }

  let body: any = tryParse(req.body);
  const msg = body?.message || body?.messages?.[0] || {};
  const chatId: string = body?.chatId || msg?.chatId || msg?.from || msg?.key?.remoteJid || '';

  const isGroup =
    /@g\.us$/.test(chatId) ||
    body?.isGroup === true ||
    msg?.isGroup === true ||
    msg?.isGroupMsg === true;

  console.log('[gateway] incoming', { chatId, isGroup });

  if (isGroup) {
    console.log('[gateway] ignored: group');
    return res.status(200).send('ignored (group)');
  }

  try {
    const r = await fetch(MAKE, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    });
    const text = await r.text();
    console.log('[gateway] forwarded to Make', { status: r.status, len: text?.length ?? 0 });
    return res.status(r.status).send(text || 'ok');
  } catch (e: any) {
    console.error('[gateway] error forwarding to Make', e?.message || e);
    return res.status(500).send('error forwarding to Make');
  }
}
