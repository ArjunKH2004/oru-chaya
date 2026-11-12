import { Ctx, LIMITS, json, fail, visitorHash, recentBy, cleanText, whyRejected } from '../../../server/lib';

/** GET /api/guestbook → the latest messages on the wall. */
export async function onRequestGet({ env }: Ctx) {
  const r = await env.DB.prepare('SELECT id, name, body, x, y, rot, color, created_at FROM messages WHERE hidden = 0 ORDER BY created_at DESC LIMIT ?').bind(LIMITS.wallMessages).all();
  // oldest first, so newer notes are stuck on top
  return json({ messages: r.results.reverse(), limits: { name: LIMITS.nameMax, message: LIMITS.messageMax } });
}

/** POST /api/guestbook  { name, message, x, y, rot, color } → stick a note on the board. */
export async function onRequestPost({ request, env }: Ctx) {
  let body: { name?: unknown; message?: unknown; x?: unknown; y?: unknown; rot?: unknown; color?: unknown };
  try { body = await request.json(); } catch { return fail('Bad request.'); }
  const name = cleanText(body.name, LIMITS.nameMax) || 'A visitor';
  const message = cleanText(body.message, LIMITS.messageMax);
  if (message.length < 2) return fail('Write a little something first.');
  const bad = whyRejected(name) ?? whyRejected(message);
  if (bad) return fail(bad);
  const who = await visitorHash(request, env);
  const { last, today } = await recentBy(env, 'messages', who);
  if (today >= LIMITS.messagesPerDay) return fail("That's plenty of notes for today. Come back tomorrow!", 429);
  const wait = Math.ceil((last + LIMITS.messageEverySec * 1000 - Date.now()) / 1000);
  if (wait > 0) return fail(`Give it a moment: you can pin another note in ${wait}s.`, 429);
  const num = (v: unknown, lo: number, hi: number, d: number) => { const n = Number(v); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d; };
  const x = num(body.x, 0.06, 0.94, 0.5), y = num(body.y, 0.16, 0.92, 0.55), rot = num(body.rot, -0.3, 0.3, 0), color = Math.round(num(body.color, 0, 4, 0));
  const now = Date.now();
  const res = await env.DB.prepare('INSERT INTO messages (name, body, x, y, rot, color, created_at, ip_hash) VALUES (?, ?, ?, ?, ?, ?, ?, ?) RETURNING id').bind(name, message, x, y, rot, color, now, who).first<{ id: number }>();
  return json({ ok: true, message: { id: res?.id ?? 0, name, body: message, x, y, rot, color, created_at: now } }, 201);
}
