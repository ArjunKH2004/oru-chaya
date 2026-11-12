import * as THREE from 'three';
import { NAV_EDGES, NAV_NODES } from '../world/Layout';

/** Dijkstra over the hand-placed waypoint graph. */
const adj = new Map<string, { to: string; d: number }[]>();
for (const [a, b] of NAV_EDGES) {
  const d = NAV_NODES[a].distanceTo(NAV_NODES[b]);
  if (!adj.has(a)) adj.set(a, []); if (!adj.has(b)) adj.set(b, []);
  adj.get(a)!.push({ to: b, d }); adj.get(b)!.push({ to: a, d });
}
export function nearestNode(p: THREE.Vector3): string {
  let best = 'front', bd = Infinity;
  for (const [k, v] of Object.entries(NAV_NODES)) { const d = (v.x - p.x) ** 2 + (v.z - p.z) ** 2; if (d < bd) { bd = d; best = k; } }
  return best;
}
export function route(from: string, to: string): THREE.Vector3[] {
  const dist = new Map<string, number>([[from, 0]]); const prev = new Map<string, string>();
  const open = new Set<string>([from]);
  while (open.size) {
    let u = ''; let ud = Infinity;
    for (const n of open) { const d = dist.get(n) ?? Infinity; if (d < ud) { ud = d; u = n; } }
    open.delete(u);
    if (u === to) break;
    for (const e of adj.get(u) ?? []) {
      const nd = ud + e.d;
      if (nd < (dist.get(e.to) ?? Infinity)) { dist.set(e.to, nd); prev.set(e.to, u); open.add(e.to); }
    }
  }
  const path: THREE.Vector3[] = []; let c: string | undefined = to;
  if (!prev.has(to) && from !== to) return [NAV_NODES[to].clone()];
  while (c) { path.unshift(NAV_NODES[c].clone()); if (c === from) break; c = prev.get(c); }
  return path;
}
/** Path from an arbitrary point to a target point via graph nodes. */
export function pathBetween(p: THREE.Vector3, target: THREE.Vector3, viaTarget?: string): THREE.Vector3[] {
  const a = nearestNode(p); const b = viaTarget ?? nearestNode(target);
  const r = route(a, b);
  // skip the first node if we're basically past it
  if (r.length > 1 && r[0].distanceTo(p) < 0.6) r.shift();
  r.push(target.clone());
  return r;
}
