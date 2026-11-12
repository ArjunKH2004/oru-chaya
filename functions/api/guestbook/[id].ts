import { Ctx, json, fail, isAdmin } from '../../../server/lib';

/** PATCH /api/guestbook/:id  { x, y, rot? } → move a sticky note. Admin only (Authorization: Bearer ADMIN_TOKEN). */
export async function onRequestPatch({ request, env, params }: Ctx) {
  if (!isAdmin(request, env)) return fail('Only the admin can move notes.', 403);
  const id = Number(params.id);
  if (!Number.isInteger(id) || id <= 0) return fail('Not found.', 404);
  let b: { x?: unknown; y?: unknown; rot?: unknown };
  try { b = await request.json(); } catch { return fail('Bad request.'); }
  const num = (v: unknown, lo: number, hi: number) => { const n = Number(v); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : null; };
  const x = num(b.x, 0.06, 0.94), y = num(b.y, 0.16, 0.92), rot = num(b.rot, -0.3, 0.3);
  if (x === null || y === null) return fail('Bad request.');
  await env.DB.prepare('UPDATE messages SET x = ?, y = ?, rot = COALESCE(?, rot) WHERE id = ?').bind(x, y, rot, id).run();
  return json({ ok: true });
}
