import { Ctx } from '../../server/lib';

/**
 * GET /api/stats → public totals for the community wall, for the maker's
 * portfolio (kharjun.com) to show on the project card. Counts only, nothing
 * about who posted. Notes or stickers removed by the admin aren't counted.
 */
export async function onRequestGet({ env }: Ctx) {
  const [notes, stickers] = await Promise.all([
    env.DB.prepare('SELECT COUNT(*) AS n FROM messages WHERE hidden = 0').first<{ n: number }>(),
    env.DB.prepare('SELECT COUNT(*) AS n FROM stickers WHERE hidden = 0').first<{ n: number }>(),
  ]);
  return new Response(JSON.stringify({ notes: Number(notes?.n ?? 0), stickers: Number(stickers?.n ?? 0) }), {
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'public, max-age=60', // a minute old is fine; keeps the D1 reads down
      'access-control-allow-origin': 'https://kharjun.com', // same site already; this covers oru-chaya.pages.dev too
    },
  });
}
