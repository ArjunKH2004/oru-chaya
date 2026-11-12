import { Ctx, LIMITS, json, fail, visitorHash, recentBy, imageInfo, sha256hex, MOVE_STICKERS, cleanText, whyRejected } from '../../../server/lib';

/** GET /api/stickers → the most recent stickers, oldest first (so newer ones are drawn on top). */
export async function onRequestGet({ env }: Ctx) {
  const r = await env.DB.prepare('SELECT id, name, w, h, x, y, rot, size, created_at FROM stickers WHERE hidden = 0 ORDER BY created_at DESC LIMIT ?').bind(LIMITS.wallStickers).all();
  return json({ stickers: r.results.reverse(), anyoneCanMove: MOVE_STICKERS === 'anyone', limits: { bytes: LIMITS.stickerBytes, px: LIMITS.stickerPx, types: ['image/png'], heightCm: [13.5, 18] } });
}

/** POST /api/stickers  multipart: file, name, x, y, rot, size → stick it on the wall. */
export async function onRequestPost({ request, env }: Ctx) {
  const len = Number(request.headers.get('content-length') ?? 0);
  if (len > LIMITS.stickerBytes + 16 * 1024) return fail('That file is too big (max 256 KB).', 413);
  let form: FormData;
  try { form = await request.formData(); } catch { return fail('Bad request.'); }
  const file = form.get('file');
  if (!file || typeof file === 'string') return fail('Choose a sticker image.');
  const buf = await (file as Blob).arrayBuffer();
  if (buf.byteLength > LIMITS.stickerBytes) return fail('That file is too big (max 256 KB).', 413);
  const info = imageInfo(buf);
  if (!info) return fail('Stickers must be PNG images.');
  if (info.w < 16 || info.h < 16 || info.w > LIMITS.stickerPx || info.h > LIMITS.stickerPx) return fail(`Stickers must be between 16 and ${LIMITS.stickerPx} px on each side.`);
  const num = (k: string, lo: number, hi: number, d: number) => { const raw = form.get(k); if (raw === null || raw === '') return d; const v = Number(raw); return Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d; };
  const x = num('x', 0.07, 0.93, 0.5), y = num('y', 0.12, 0.9, 0.5), rot = num('rot', -0.5, 0.5, 0), size = num('size', 0.135, 0.18, 0.18); // height on the wall in metres: 13.5–18 cm
  const name = cleanText(form.get('name'), LIMITS.nameMax);
  if (!name) return fail('Add your name, so people know whose sticker it is.');
  const badName = whyRejected(name); if (badName) return fail(badName);
  const who = await visitorHash(request, env);
  const { last, today } = await recentBy(env, 'stickers', who);
  if (today >= LIMITS.stickersPerDay) return fail("You've stuck plenty today. Come back tomorrow!", 429);
  const wait = Math.ceil((last + LIMITS.stickerEverySec * 1000 - Date.now()) / 1000);
  if (wait > 0) return fail(`Give it a moment: you can add another sticker in ${Math.ceil(wait / 60)} min.`, 429);
  const id = crypto.randomUUID();
  const editKey = crypto.randomUUID() + crypto.randomUUID(); // kept by the poster's browser, only its hash is stored
  await env.DB.prepare('INSERT INTO sticker_images (id, data) VALUES (?, ?)').bind(id, buf).run();
  const now = Date.now();
  await env.DB.prepare('INSERT INTO stickers (id, name, mime, w, h, x, y, rot, size, created_at, ip_hash, edit_hash) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
    .bind(id, name, info.mime, info.w, info.h, x, y, rot, size, now, who, await sha256hex(editKey)).run();
  return json({ ok: true, sticker: { id, name, w: info.w, h: info.h, x, y, rot, size, created_at: now }, editKey }, 201);
}
