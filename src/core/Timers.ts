/**
 * Game-time timers: like setTimeout, but they advance with the simulation,
 * so they pause with the game and stay in step when time is skipped.
 */
interface T { at: number; fn: () => void }
let now = 0;
let list: T[] = [];
export function later(fn: () => void, ms = 0): void { list.push({ at: now + ms / 1000, fn }); }
export function tickTimers(dt: number) {
  now += dt;
  if (!list.length) return;
  const due = list.filter((t) => t.at <= now);
  if (!due.length) return;
  list = list.filter((t) => t.at > now);
  for (const t of due) { try { t.fn(); } catch (e) { console.error(e); } }
}
