/** Persistent memory across days (localStorage). */
export interface NPCMemoryData { visits: number; familiarity: number; lastDay: number; favour: number; notes: string[] }
export interface SaveData {
  version: number;
  day: number;
  flags: Record<string, string | number | boolean>;
  npcs: Record<string, NPCMemoryData>;
  convoHistory: Record<string, number>;
  credit: { name: string; amount: number }[];
  umbrella?: { owner: string; day: number } | null;
  /** The shop's savings (each day's takings, minus wages), carried from day to day. */
  savings?: number;
  /** A hired helper. */
  helper?: { hired: boolean; since: number; tasks?: Partial<Record<string, boolean>>; mood?: number; paidDay?: number; lastWage?: number; lastWageRec?: number; quitting?: boolean } | null;
}
export interface Settings {
  quality: 'low' | 'medium' | 'high';
  master: number; radio: number; ambient: number; dialogue: number;
  lang: 'ml' | 'ml+en' | 'en';
  sensitivity: number;
  invertY: boolean;
  weather: 'dynamic' | 'clear' | 'monsoon';
  fov: number;
  /** Which controls to use: work it out, or always keyboard & mouse / controller / touch. */
  controls: 'auto' | 'keyboard' | 'controller' | 'touch';
  /** Like Minecraft's game modes: run the shop, or float around as an invisible spectator. */
  gameMode: 'shopkeeper' | 'spectator';
  /** Minecraft-style name tags above people. */
  nameTags: boolean;
}
const KEY = 'oruchaya.save.v1';
const SKEY = 'oruchaya.settings.v1';

export const defaultSettings: Settings = {
  quality: 'medium', master: 0.8, radio: 0.7, ambient: 0.8, dialogue: 0.9,
  lang: 'ml+en', sensitivity: 1, invertY: false, weather: 'dynamic', fov: 70, controls: 'auto', gameMode: 'shopkeeper', nameTags: true,
};

function fresh(): SaveData {
  return { version: 1, day: 1, flags: {}, npcs: {}, convoHistory: {}, credit: [
    { name: 'ശ്രീധരൻ', amount: 140 }, { name: 'ഷാജി (ഓട്ടോ)', amount: 60 }, { name: 'കുഞ്ഞപ്പൻ', amount: 35 },
  ], umbrella: null };
}

function safeGet(k: string): string | null { try { return localStorage.getItem(k); } catch { return null; } }
function safeSet(k: string, v: string) { try { localStorage.setItem(k, v); } catch { /* private mode */ } }

export const Save = {
  data: fresh() as SaveData,
  settings: { ...defaultSettings } as Settings,
  load() {
    const raw = safeGet(KEY);
    if (raw) { try { this.data = { ...fresh(), ...JSON.parse(raw) }; } catch { this.data = fresh(); } }
    const sraw = safeGet(SKEY);
    if (sraw) { try { this.settings = { ...defaultSettings, ...JSON.parse(sraw) }; } catch { /* */ } }
  },
  write() { safeSet(KEY, JSON.stringify(this.data)); },
  writeSettings() { safeSet(SKEY, JSON.stringify(this.settings)); },
  reset() { this.data = fresh(); this.write(); },
  get day(): number { return this.data.day; },
  npc(id: string): NPCMemoryData {
    if (!this.data.npcs[id]) this.data.npcs[id] = { visits: 0, familiarity: 0, lastDay: 0, favour: 0, notes: [] };
    return this.data.npcs[id];
  },
  flag(k: string): any { return this.data.flags[k]; },
  setFlag(k: string, v: string | number | boolean = true) { this.data.flags[k] = v; },
};
