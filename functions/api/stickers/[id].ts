import { Ctx, json, fail, sha256hex, MOVE_STICKERS, blobBytes, isAdmin } from '../../../server/lib';

/** GET /api/stickers/:id → the sticker image (stored in D1, cached for a long time: stickers never change). */
export async function onRequestGet({ env, params }: Ctx) {
  const id = String(params.id ?? '');
  if (!/^[0-9a-f-]{36}$/.test(id)) return new Response('Not found', { status: 404 });
  const row = await env.DB.prepare('SELECT s.mime, s.hidden, i.data FROM stickers s JOIN sticker_images i ON i.id = s.id WHERE s.id = ?').bind(id).first<{ mime: string; hidden: number; data: unknown }>();
  if (!row || row.hidden) return new Response('Not found', { status: 404 });
  const bytes = blobBytes(row.data);
  if (!bytes) return new Response('Not found', { status: 404 });
  return new Response(bytes, { headers: { 'content-type': row.mime, 'cache-control': 'public, max-age=31536000, immutable', 'x-content-type-options': 'nosniff' } });
}

/** PATCH /api/stickers/:id  { key, x, y, rot, size? } → move a sticker (yours, unless MOVE_STICKERS is 'anyone'). */
export async function onRequestPatch({ request, env, params }: Ctx) {
  const id = String(params.id ?? '');
  if (!/^[0-9a-f-]{36}$/.test(id)) return fail('Not found.', 404);
  let b: { key?: unknown; x?: unknown; y?: unknown; rot?: unknown; size?: unknown };
  try { b = await request.json(); } catch { return fail('Bad request.'); }
  const row = await env.DB.prepare('SELECT edit_hash, hidden FROM stickers WHERE id = ?').bind(id).first<{ edit_hash: string | null; hidden: number }>();
  if (!row || row.hidden) return fail('Not found.', 404);
  if (MOVE_STICKERS !== 'anyone' && !isAdmin(request, env)) {
    const key = typeof b.key === 'string' ? b.key : '';
    if (!key || !row.edit_hash || (await sha256hex(key)) !== row.edit_hash) return fail('You can only move your own stickers.', 403);
  }
  const num = (v: unknown, lo: number, hi: number) => { const n = Number(v); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : null; };
  const x = num(b.x, 0.07, 0.93), y = num(b.y, 0.12, 0.9), rot = num(b.rot, -0.5, 0.5);
  const size = b.size === undefined || b.size === null ? null : num(b.size, 0.135, 0.18); // 13.5–18 cm
  if (x === null || y === null) return fail('Bad request.');
  await env.DB.prepare('UPDATE stickers SET x = ?, y = ?, rot = COALESCE(?, rot), size = COALESCE(?, size) WHERE id = ?').bind(x, y, rot, size, id).run();
  return json({ ok: true });
}
