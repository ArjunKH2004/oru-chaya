import type { Game } from './Game';
import { Save } from './Save';
import { SPOTS } from '../world/Layout';
import { STATIONS } from '../audio/Radio';

/**
 * Mid-day autosave: close the tab halfway through the day and pick up where you left off.
 * The cross-day memory lives in Save; this is just "where were we today".
 * Customers who were in the shop, and whatever was in your hands, don't survive the break —
 * the people wander off and the glasses get tidied back onto the tray.
 */
const KEY = 'oruchaya.resume.v1';

export interface ResumeData {
  v: 1; day: number; savedAt: number;
  minutes: number;
  player: { x: number; z: number; yaw: number; pitch: number };
  open: boolean; onBreak?: boolean; lightsOn: boolean; fanOn: boolean; stain: number;
  radio: { on: boolean; station: number; volume: number; minutesPlayed: number };
  stock: Record<string, number>; reserve: Record<string, number>; decoction: number;
  log: Record<string, unknown>;
  today: [string, unknown][];
}

function get(): string | null { try { return localStorage.getItem(KEY); } catch { return null; } }
function set(v: string) { try { localStorage.setItem(KEY, v); } catch { /* private mode / full */ } }

export const Resume = {
  /** Today's unfinished day, if there is one. */
  peek(): ResumeData | null {
    const raw = get(); if (!raw) return null;
    try { const d = JSON.parse(raw) as ResumeData; return d.v === 1 && d.day === Save.day ? d : null; } catch { return null; }
  },
  clear() { try { localStorage.removeItem(KEY); } catch { /* */ } },

  write(g: Game) {
    if (!g.running || g.ended || g.routine.closing || g.routine.closed) return;
    const p = g.player; const r = g.routine;
    const log: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(g.log)) log[k] = v instanceof Set ? [...v] : v;
    const d: ResumeData = {
      v: 1, day: Save.day, savedAt: Date.now(),
      minutes: g.time.minutes,
      player: { x: p.pos.x, z: p.pos.z, yaw: p.yaw, pitch: p.pitch },
      open: r.open || r.shutterAnim > 0, onBreak: r.onBreak && r.shutterAnim <= 0, lightsOn: r.lightsOn, fanOn: r.fanOn, stain: r.stainLevel,
      radio: { on: g.radio.on, station: g.radio.stationIndex, volume: g.radio.volume, minutesPlayed: g.radio.minutesPlayed },
      stock: { ...g.food.stock }, reserve: { ...g.food.reserve }, decoction: g.tea.decoction,
      log, today: [...g.today.entries()].filter(([, v]) => ['string', 'number', 'boolean'].includes(typeof v)),
    };
    set(JSON.stringify(d));
    Save.write(); // NPC memory, flags etc. go along with it
  },

  /** Put the world back the way it was (call after build, before start). */
  apply(g: Game, d: ResumeData) {
    g.time.minutes = d.minutes;
    // the player, standing where they were
    g.player.pos.set(d.player.x, g.player.pos.y, d.player.z);
    g.player.yaw = d.player.yaw; g.player.pitch = d.player.pitch;
    // the shop
    const r = g.routine; const shop = g.shop;
    if (d.open) { shop.shutterOpen = 1; r.open = true; r.shutterAnim = 0; shop.setShutterCollider(false); g.interact.refresh(); }
    r.onBreak = !d.open && !!d.onBreak;
    r.lightsOn = d.lightsOn; shop.switches.lightLever.position.y = SPOTS.switchboard.y + (d.lightsOn ? 0.015 : -0.015);
    r.fanOn = d.fanOn; r.fanSpeed = d.fanOn ? 1 : 0; shop.switches.fanLever.position.y = SPOTS.switchboard.y + (d.fanOn ? 0.015 : -0.015);
    r.stainLevel = d.stain ?? 0;
    // the counter
    for (const [k, v] of Object.entries(d.stock)) (g.food.stock as Record<string, number>)[k] = v;
    for (const [k, v] of Object.entries(d.reserve)) (g.food.reserve as Record<string, number>)[k] = v;
    g.food.refreshAll();
    g.tea.decoction = d.decoction;
    // today's memories (for the postcard)
    for (const [k, v] of Object.entries(d.log)) {
      if (!(k in g.log)) continue;
      (g.log as unknown as Record<string, unknown>)[k] = k === 'regulars' ? new Set(v as string[]) : v;
    }
    for (const [k, v] of d.today) g.today.set(k, v);
    // weather jumps straight to how it is at this hour, no fade-in
    const w = g.weather; w.rain = w.targetRain(d.minutes); w.wetness = w.rain > 0.05 ? 1 : 0;
    // regulars whose visit time has already gone by don't all show up at once
    g.npcs.skipVisitsBefore(d.minutes);
    g.radio.stationIndex = Math.min(d.radio.station, STATIONS.length - 1);
    g.radio.dial = g.radio.targetDial = g.radio.station.freq;
    g.radio.setVolume(d.radio.volume); g.radio.minutesPlayed = d.radio.minutesPlayed;
  },

  /** Bits that need the audio graph running (call after start). */
  afterStart(g: Game, d: ResumeData) {
    if (d.radio.on && !g.radio.on) g.radio.toggle();
  },
};
