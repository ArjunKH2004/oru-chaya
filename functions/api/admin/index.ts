import { Ctx, json, fail, isAdmin } from '../../../server/lib';

/** GET /api/admin → everything (including hidden), newest first. Needs the admin token. */
export async function onRequestGet({ request, env }: Ctx) {
  if (!isAdmin(request, env)) return fail('Not allowed.', 401);
  const m = await env.DB.prepare('SELECT id, name, body, created_at, hidden FROM messages ORDER BY created_at DESC LIMIT 300').all();
  const s = await env.DB.prepare('SELECT id, name, w, h, created_at, hidden FROM stickers ORDER BY created_at DESC LIMIT 300').all();
  return json({ messages: m.results, stickers: s.results });
}

/** POST /api/admin  { kind: 'message'|'sticker', id, action: 'hide'|'show'|'delete' } */
export async function onRequestPost({ request, env }: Ctx) {
  if (!isAdmin(request, env)) return fail('Not allowed.', 401);
  let b: { kind?: string; id?: string | number; action?: string };
  try { b = await request.json(); } catch { return fail('Bad request.'); }
  const table = b.kind === 'sticker' ? 'stickers' : b.kind === 'message' ? 'messages' : null;
  if (!table || b.id === undefined) return fail('Bad request.');
  if (b.action === 'hide' || b.action === 'show') {
    await env.DB.prepare(`UPDATE ${table} SET hidden = ? WHERE id = ?`).bind(b.action === 'hide' ? 1 : 0, b.id).run();
  } else if (b.action === 'delete') {
    if (table === 'stickers') await env.DB.prepare('DELETE FROM sticker_images WHERE id = ?').bind(b.id).run();
    await env.DB.prepare(`DELETE FROM ${table} WHERE id = ?`).bind(b.id).run();
  } else return fail('Bad request.');
  return json({ ok: true });
}
