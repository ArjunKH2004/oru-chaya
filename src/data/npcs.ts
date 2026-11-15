import { DrinkId, SnackId } from './foods';

export interface Appearance {
  skin: number; shirt: number; shirtPattern?: 'check' | 'stripe' | 'plain'; lower: number; lowerType: 'mundu' | 'lungi' | 'trousers' | 'churidar' | 'saree';
  hair: number; hairStyle: 'short' | 'bald' | 'long' | 'side' | 'grey'; female?: boolean; moustache?: boolean; beard?: boolean; specs?: boolean; towel?: boolean; bag?: number; cap?: number;
  height: number; build: number; // multipliers
}
export interface OrderOption { items: [DrinkId | SnackId, number][]; weight: number }
export interface Visit { arrive: string; stay: number; /** how likely this visit is on a given day (default: most days) */ chance?: number; /** comes every N days (from minDay), instead of by chance */ every?: number; /** not before this day */ minDay?: number; seat?: string[]; orders?: OrderOption[]; standAtCounter?: boolean; from?: 'east' | 'west' | 'north' | 'bus' | 'auto' }
export interface NPCDef {
  id: string; name: string; nameMl: string; role: string; roleMl: string;
  personality: 'argumentative' | 'talkative' | 'quiet' | 'sarcastic' | 'gossip' | 'brisk' | 'gentle' | 'cheerful';
  voice: { pitch: number; speed: number; breath: number };
  calls: string; callsEn: string; // how they address the player
  favouriteDrink: DrinkId; favouriteSnack?: SnackId; snackPrefs: SnackId[];
  appearance: Appearance;
  visits: Visit[];
  relationships: Record<string, 'friend' | 'frequent_argument' | 'teasing' | 'familiar' | 'respect' | 'rival' | 'classmate'>;
  topics: string[];
  pays: 'cash' | 'exact' | 'upi' | 'credit-sometimes';
  color: string; // subtitle colour
  readsPaper?: boolean;
  /** the shop's owner (visits now and then; no surprise extra visits) */
  owner?: boolean;
}

const O = (items: [DrinkId | SnackId, number][], weight = 1): OrderOption => ({ items, weight });

export const NPCS: NPCDef[] = [
  {
    id: 'rajan', name: 'Rajan', nameMl: 'രാജൻ', role: 'Bus conductor', roleMl: 'ബസ് കണ്ടക്ടർ', personality: 'brisk',
    voice: { pitch: 128, speed: 1.35, breath: 0.7 }, calls: 'ചേട്ടാ', callsEn: 'chetta',
    favouriteDrink: 'kattan', snackPrefs: ['parippuvada'],
    appearance: { skin: 0x8a5a3c, shirt: 0xb8a070, lower: 0x6b5a3a, lowerType: 'trousers', hair: 0x1a1410, hairStyle: 'short', moustache: true, bag: 0x3a2412, height: 1.0, build: 0.95 },
    visits: [
      { arrive: '07:12', stay: 9, standAtCounter: true, from: 'bus', orders: [O([['kattan', 1]], 4), O([['kattan', 1], ['parippuvada', 1]], 1)] },
      { arrive: '13:08', stay: 9, standAtCounter: true, from: 'bus', orders: [O([['kattan', 1]], 2), O([['chaya', 1]], 1)] },
    ],
    relationships: { shaji: 'friend', mathai: 'familiar' }, topics: ['bus_routes', 'roads', 'traffic'], pays: 'exact', color: '#e8c070',
  },
  {
    id: 'vasu', name: 'Vasu Mash', nameMl: 'വാസു മാഷ്', role: 'Retired teacher', roleMl: 'റിട്ട. അധ്യാപകൻ', personality: 'gentle',
    voice: { pitch: 112, speed: 0.85, breath: 0.5 }, calls: 'മോനേ', callsEn: 'mone',
    favouriteDrink: 'chaya', favouriteSnack: 'parippuvada', snackPrefs: ['parippuvada', 'uzhunnuvada', 'baji'],
    appearance: { skin: 0x9a6a48, shirt: 0xf2f0e8, lower: 0xf4f2ea, lowerType: 'mundu', hair: 0xd8d8d0, hairStyle: 'grey', moustache: true, specs: true, height: 0.98, build: 0.95 },
    visits: [{ arrive: '07:40', stay: 120, seat: ['L1', 'L2'], from: 'west', orders: [O([['chaya', 1], ['parippuvada', 1]], 3), O([['chaya', 1], ['uzhunnuvada', 1]], 1)] }],
    relationships: { kunjappan: 'friend', mathai: 'friend', leela: 'familiar', sreedharan: 'respect', anu: 'familiar' },
    topics: ['local_news', 'politics', 'weather', 'roads'], pays: 'exact', color: '#cfe0f0', readsPaper: true,
  },
  {
    id: 'shaji', name: 'Shaji', nameMl: 'ഷാജി', role: 'Auto driver', roleMl: 'ഓട്ടോ ഡ്രൈവർ', personality: 'talkative',
    voice: { pitch: 140, speed: 1.2, breath: 0.8 }, calls: 'ചേട്ടാ', callsEn: 'chetta',
    favouriteDrink: 'chaya', favouriteSnack: 'pazhampori', snackPrefs: ['pazhampori', 'baji', 'parippuvada'],
    appearance: { skin: 0x7a4a2c, shirt: 0xb09a62, lower: 0x2a2a30, lowerType: 'trousers', hair: 0x14100c, hairStyle: 'short', moustache: true, height: 1.02, build: 1.05 },
    visits: [
      { arrive: '08:35', stay: 45, seat: ['M2', 'M4', 'V3'], from: 'auto', orders: [O([['chaya', 1], ['pazhampori', 1]], 3), O([['chaya', 1], ['baji', 1]], 1)] },
      { arrive: '16:15', stay: 55, seat: ['V3', 'M2', 'V4'], from: 'auto', orders: [O([['chaya', 1], ['pazhampori', 1]], 2), O([['kattan', 1], ['pazhampori', 2]], 1)] },
    ],
    relationships: { rajan: 'friend', kunjappan: 'teasing', mathai: 'rival', rahul: 'teasing', leela: 'familiar' },
    topics: ['traffic', 'politics', 'petrol', 'movies', 'local_news'], pays: 'credit-sometimes', color: '#f0b080',
  },
  {
    id: 'kunjappan', name: 'Kunjappan', nameMl: 'കുഞ്ഞപ്പൻ', role: 'Retired clerk, cricket fanatic', roleMl: 'ക്രിക്കറ്റ് ഭ്രാന്തൻ', personality: 'argumentative',
    voice: { pitch: 122, speed: 1.05, breath: 0.6 }, calls: 'മോനേ', callsEn: 'mone',
    favouriteDrink: 'chaya', favouriteSnack: 'uzhunnuvada', snackPrefs: ['uzhunnuvada', 'parippuvada', 'bonda'],
    appearance: { skin: 0x8c5c3c, shirt: 0x8fb4d8, lower: 0xf2f0e6, lowerType: 'mundu', hair: 0x2a2420, hairStyle: 'bald', moustache: true, height: 0.96, build: 1.15 },
    visits: [
      { arrive: '09:35', stay: 105, seat: ['M1', 'M3'], from: 'west', orders: [O([['chaya', 1], ['uzhunnuvada', 1]], 3), O([['chaya', 1]], 1)] },
      { arrive: '17:00', stay: 90, seat: ['M1', 'M3'], from: 'west', orders: [O([['chaya', 1], ['uzhunnuvada', 1]], 2), O([['kaapi', 1], ['bonda', 1]], 1)] },
    ],
    relationships: { mathai: 'frequent_argument', vasu: 'friend', shaji: 'teasing' },
    topics: ['cricket', 'politics', 'local_news'], pays: 'cash', color: '#a8d0f0',
  },
  {
    id: 'mathai', name: 'Mathai', nameMl: 'മത്തായി', role: 'Rubber farmer, football fan', roleMl: 'റബ്ബർ കർഷകൻ', personality: 'sarcastic',
    voice: { pitch: 98, speed: 0.95, breath: 0.7 }, calls: 'മോനേ', callsEn: 'mone',
    favouriteDrink: 'kaapi', favouriteSnack: 'bonda', snackPrefs: ['bonda', 'pazhampori', 'uzhunnuvada'],
    appearance: { skin: 0x7c5034, shirt: 0x4a7a4a, shirtPattern: 'check', lower: 0x2f3f6a, lowerType: 'lungi', hair: 0x9a9a92, hairStyle: 'grey', beard: true, height: 1.03, build: 1.0 },
    visits: [
      { arrive: '09:50', stay: 95, seat: ['M3', 'M4'], from: 'north', orders: [O([['kaapi', 1], ['bonda', 1]], 3), O([['kaapi', 1], ['pazhampori', 1]], 1)] },
      { arrive: '17:10', stay: 85, seat: ['M3', 'M4'], from: 'north', orders: [O([['kaapi', 1], ['bonda', 1]], 2), O([['chaya', 1]], 1)] },
    ],
    relationships: { kunjappan: 'frequent_argument', shaji: 'rival', vasu: 'friend' },
    topics: ['football', 'rubber', 'politics', 'weather'], pays: 'cash', color: '#b8e0a0',
  },
  {
    id: 'leela', name: 'Leela Chechi', nameMl: 'ലീല ചേച്ചി', role: 'Neighbour', roleMl: 'അയൽക്കാരി', personality: 'gossip',
    voice: { pitch: 235, speed: 1.15, breath: 0.6 }, calls: 'മോനേ', callsEn: 'mone',
    favouriteDrink: 'kattan', favouriteSnack: 'baji', snackPrefs: ['baji', 'pazhampori'],
    appearance: { skin: 0x8f5e40, shirt: 0x8a3a6a, lower: 0x8a3a6a, lowerType: 'saree', hair: 0x14100c, hairStyle: 'long', female: true, height: 0.92, build: 1.05 },
    visits: [{ arrive: '11:05', stay: 32, standAtCounter: true, from: 'east', orders: [O([['kattan', 1], ['baji', 1]], 2), O([['chaya', 1]], 1)] }],
    relationships: { vasu: 'familiar', shaji: 'familiar', sreedharan: 'familiar' }, topics: ['gossip', 'family', 'local_news'], pays: 'exact', color: '#f0a8c8',
  },
  {
    id: 'babu', name: 'Postman Babu', nameMl: 'പോസ്റ്റ്മാൻ ബാബു', role: 'Postman', roleMl: 'പോസ്റ്റ്മാൻ', personality: 'cheerful',
    voice: { pitch: 145, speed: 1.1, breath: 0.6 }, calls: 'ചേട്ടാ', callsEn: 'chetta',
    favouriteDrink: 'kaapi', favouriteSnack: 'puffs', snackPrefs: ['puffs', 'parippuvada'],
    appearance: { skin: 0x845436, shirt: 0xc4a46a, lower: 0xc4a46a, lowerType: 'trousers', hair: 0x1a1410, hairStyle: 'side', moustache: true, bag: 0x7a2a1a, cap: 0xc4a46a, height: 1.0, build: 0.95 },
    visits: [{ arrive: '12:25', stay: 35, seat: ['L3', 'L4'], from: 'east', orders: [O([['kaapi', 1], ['puffs', 1]], 3), O([['vellam', 1], ['kaapi', 1]], 1)] }],
    relationships: { vasu: 'respect', leela: 'familiar' }, topics: ['local_news', 'jobs', 'family'], pays: 'cash', color: '#e8d090',
  },
  {
    id: 'anu', name: 'Anu', nameMl: 'അനു', role: 'College student', roleMl: 'കോളേജ് വിദ്യാർത്ഥിനി', personality: 'cheerful',
    voice: { pitch: 255, speed: 1.25, breath: 0.5 }, calls: 'ചേട്ടാ', callsEn: 'chetta',
    favouriteDrink: 'chaya', favouriteSnack: 'puffs', snackPrefs: ['puffs', 'pazhampori', 'baji'],
    appearance: { skin: 0x9a6848, shirt: 0x3a8a9a, lower: 0xe8e0d0, lowerType: 'churidar', hair: 0x0e0a08, hairStyle: 'long', female: true, bag: 0x2a2a3a, height: 0.93, build: 0.9 },
    visits: [{ arrive: '16:00', stay: 55, seat: ['V1', 'V2', 'M4'], from: 'north', orders: [O([['chaya', 1], ['puffs', 1]], 2), O([['chaya', 1]], 1)] }],
    relationships: { rahul: 'classmate', vasu: 'familiar' }, topics: ['college', 'movies', 'jobs'], pays: 'upi', color: '#a0e0e0',
  },
  {
    id: 'rahul', name: 'Rahul', nameMl: 'രാഹുൽ', role: 'College student', roleMl: 'കോളേജ് വിദ്യാർത്ഥി', personality: 'cheerful',
    voice: { pitch: 165, speed: 1.3, breath: 0.6 }, calls: 'ചേട്ടാ', callsEn: 'chetta',
    favouriteDrink: 'chaya', favouriteSnack: 'pazhampori', snackPrefs: ['pazhampori', 'puffs', 'bonda'],
    appearance: { skin: 0x7e4e30, shirt: 0xd04a3a, lower: 0x2e4a7a, lowerType: 'trousers', hair: 0x0e0a08, hairStyle: 'short', bag: 0x1a3a2a, height: 1.04, build: 0.92 },
    visits: [{ arrive: '16:02', stay: 55, seat: ['V2', 'V1', 'M3'], from: 'north', orders: [O([['chaya', 1], ['pazhampori', 1]], 2), O([['chaya', 1], ['pazhampori', 2]], 1)] }],
    relationships: { anu: 'classmate', shaji: 'teasing' }, topics: ['college', 'cricket', 'movies', 'football'], pays: 'upi', color: '#f0a090',
  },
  {
    id: 'sreedharan', name: 'Sreedharan', nameMl: 'ശ്രീധരൻ', role: 'The quiet regular', roleMl: 'സ്ഥിരം', personality: 'quiet',
    voice: { pitch: 104, speed: 0.75, breath: 0.9 }, calls: 'മോനേ', callsEn: 'mone',
    favouriteDrink: 'kattan', snackPrefs: ['uzhunnuvada'],
    appearance: { skin: 0x7a4c32, shirt: 0xe8e2d0, lower: 0xe4dcc8, lowerType: 'mundu', hair: 0xc8c8c0, hairStyle: 'grey', towel: true, height: 0.97, build: 0.82 },
    visits: [{ arrive: '17:45', stay: 85, seat: ['R1', 'R2'], from: 'east', orders: [O([['kattan', 1]], 5), O([['kattan', 1], ['uzhunnuvada', 1]], 1)] }],
    relationships: { vasu: 'respect', leela: 'familiar' }, topics: ['old_days', 'weather'], pays: 'credit-sometimes', color: '#d8d0c0',
  },
  {
    // the owner: a multidisciplinary designer who lives in Thiruvananthapuram and drops in now and then
    id: 'arjun', name: 'Arjun', nameMl: 'അർജുൻ', role: 'The owner (muthalali), a designer', roleMl: 'മുതലാളി', personality: 'sarcastic',
    voice: { pitch: 118, speed: 1.0, breath: 0.6 }, calls: 'ഡാ', callsEn: 'da',
    favouriteDrink: 'kattan', favouriteSnack: 'pazhampori', snackPrefs: ['pazhampori', 'parippuvada'],
    appearance: { skin: 0x8a5a3c, shirt: 0xeeeae0, lower: 0x2e3a52, lowerType: 'trousers', hair: 0x0e0a08, hairStyle: 'side', specs: true, beard: true, moustache: true, bag: 0x2a2a2e, height: 1.0, build: 0.94 },
    // every other day from Day 2, off the afternoon bus; stays till closing
    visits: [{ arrive: '15:30', stay: 600, seat: ['R2', 'R1', 'V4'], from: 'bus', every: 2, minDay: 2, orders: [O([['kattan', 1], ['pazhampori', 1]], 3), O([['kattan', 1]], 2), O([['chaya', 1]], 1)] }],
    relationships: { appu: 'friend', vasu: 'respect', leela: 'familiar', shaji: 'teasing', rahul: 'familiar', anu: 'familiar' },
    topics: ['films', 'games', 'design', 'ideas', 'weather'], pays: 'exact', color: '#ffd6a0', owner: true,
  },
];
export const NPC_BY_ID = Object.fromEntries(NPCS.map((n) => [n.id, n])) as Record<string, NPCDef>;

/** Generic passers-by for rain shelter & road life. */
export const EXTRAS: Appearance[] = [
  { skin: 0x845436, shirt: 0x5a6a8a, lower: 0xe8e0d0, lowerType: 'mundu', hair: 0x1a1410, hairStyle: 'short', moustache: true, height: 1, build: 1 },
  { skin: 0x7a4a2c, shirt: 0xd8b040, lower: 0x3a3a3a, lowerType: 'trousers', hair: 0x1a1410, hairStyle: 'side', height: 1.02, build: 0.95 },
  { skin: 0x9a6848, shirt: 0x5aa05a, lower: 0x5aa05a, lowerType: 'saree', hair: 0x0e0a08, hairStyle: 'long', height: 0.92, build: 1 },
  { skin: 0x8c5c3c, shirt: 0xeeeeee, lower: 0x2a3a5a, lowerType: 'lungi', hair: 0x9a9a92, hairStyle: 'grey', beard: true, height: 0.98, build: 1.05 },
  { skin: 0x7e4e30, shirt: 0x2a2a2a, lower: 0x4a4a6a, lowerType: 'trousers', hair: 0x0e0a08, hairStyle: 'short', bag: 0x6a2a2a, height: 1.03, build: 0.9 },
];
