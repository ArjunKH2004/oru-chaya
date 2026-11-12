import { Appearance } from './npcs';
import { DrinkId, ItemId, SnackId, SNACK_ORDER } from './foods';

/** Random walk-in customers: a look, a name and an order, different every time. */
const pick = <T,>(a: readonly T[]) => a[Math.floor(Math.random() * a.length)];
const rnd = (a: number, b: number) => a + Math.random() * (b - a);

const SKIN = [0x6a3f26, 0x744628, 0x7e4e30, 0x845436, 0x8c5c3c, 0x966646, 0xa0704e];
const SHIRTS = [0xf2f0e8, 0xe8e2d0, 0x8fb4d8, 0x5a6a8a, 0x3a8a9a, 0xd8b040, 0xc0392b, 0x2e6fb0, 0x4a7a4a, 0x7a3a6a, 0xb09a62, 0x333333, 0xe39a5a, 0x9ab84a];
const DARK = [0x2a2a30, 0x2f3f6a, 0x3a3a3a, 0x4a4a6a, 0x5a4a3a, 0x1e2a44];
const LUNGI = [0x2f3f6a, 0x6a2a2a, 0x2a5a3a, 0x5a3a6a, 0x3a5a7a];
const SAREE = [0x8a3a6a, 0x5aa05a, 0xc0392b, 0xe0a030, 0x2a6aa0, 0x9a3a2a, 0x3a8a8a, 0xd06a8a];
const HAIR = [0x0e0a08, 0x14100c, 0x1a1410, 0x2a2420];
const GREY = [0x9a9a92, 0xc8c8c0, 0xd8d8d0];

export const MALE_NAMES: [string, string][] = [['ബിജു', 'Biju'], ['സുനിൽ', 'Sunil'], ['അനിൽ', 'Anil'], ['ജോസ്', 'Jose'], ['അബ്ദുൾ', 'Abdul'], ['സന്തോഷ്', 'Santhosh'], ['രവി', 'Ravi'], ['ഫിറോസ്', 'Firoz'], ['ജോർജ്', 'George'], ['മനോജ്', 'Manoj'], ['ഹരി', 'Hari'], ['ബഷീർ', 'Basheer'], ['തോമസ്', 'Thomas'], ['വിനോദ്', 'Vinod'], ['അജയ്', 'Ajay'], ['സലീം', 'Saleem'],
  ['ഗോപി', 'Gopi'], ['ഷിബു', 'Shibu'], ['നൗഷാദ്', 'Noushad'], ['ബെന്നി', 'Benny'], ['സുരേഷ്', 'Suresh'], ['പ്രകാശ്', 'Prakash'], ['ജെയിംസ്', 'James'], ['അഷ്റഫ്', 'Ashraf'],
  ['ദിനേശ്', 'Dinesh'], ['സജി', 'Saji'], ['റഷീദ്', 'Rasheed'], ['ടോമി', 'Tomy'], ['ഉണ്ണി', 'Unni'], ['കണ്ണൻ', 'Kannan'], ['ഷാനവാസ്', 'Shanavas'], ['ജോൺസൺ', 'Johnson']];
export const FEMALE_NAMES: [string, string][] = [['സിന്ധു', 'Sindhu'], ['മിനി', 'Mini'], ['ഷൈനി', 'Shiny'], ['ആമിന', 'Amina'], ['രമ്യ', 'Ramya'], ['ബിന്ദു', 'Bindu'], ['മേരി', 'Mary'], ['ദീപ', 'Deepa'], ['ഫാത്തിമ', 'Fathima'], ['ലത', 'Latha'],
  ['ശാന്ത', 'Shantha'], ['സുമ', 'Suma'], ['റസിയ', 'Rasiya'], ['ജിഷ', 'Jisha'], ['സൗമ്യ', 'Soumya'], ['ഗീത', 'Geetha'], ['ആനി', 'Annie'], ['ഷെറിൻ', 'Sherin'],
  ['നസീമ', 'Naseema'], ['ലക്ഷ്മി', 'Lakshmi'], ['റീന', 'Reena'], ['അശ്വതി', 'Aswathy']];

export interface RandomPerson { ap: Appearance; female: boolean; nameMl: string; name: string; pitch: number; old: boolean }

/** A random walk-in. Names in `taken` (everyone already around) are never reused, so no two people share a name. */
export function randomPerson(taken: Set<string> = new Set()): RandomPerson {
  const female = Math.random() < 0.3;
  const old = Math.random() < 0.3;
  const young = !old && Math.random() < 0.35;
  const ap: Appearance = female
    ? (() => {
      const saree = Math.random() < (old ? 0.8 : 0.45);
      const col = saree ? pick(SAREE) : pick(SHIRTS);
      return { skin: pick(SKIN), shirt: col, lower: saree ? col : pick([0xe8e0d0, 0xf2f0e8, 0x2a2a3a, 0x8a3a6a]), lowerType: saree ? 'saree' : 'churidar',
        hair: old ? pick(GREY) : pick(HAIR), hairStyle: 'long', female: true, specs: Math.random() < (old ? 0.4 : 0.1), bag: Math.random() < 0.3 ? pick(DARK) : undefined,
        height: rnd(0.88, 0.97), build: rnd(0.85, 1.12) } as Appearance;
    })()
    : (() => {
      const r = Math.random();
      const lowerType = young ? (r < 0.8 ? 'trousers' : 'lungi') : old ? (r < 0.65 ? 'mundu' : r < 0.85 ? 'lungi' : 'trousers') : (r < 0.35 ? 'mundu' : r < 0.6 ? 'lungi' : 'trousers');
      const lower = lowerType === 'mundu' ? pick([0xf4f2ea, 0xe8e0d0, 0xf2eedc]) : lowerType === 'lungi' ? pick(LUNGI) : pick(DARK);
      const h = Math.random();
      return { skin: pick(SKIN), shirt: pick(SHIRTS), shirtPattern: Math.random() < 0.25 ? pick(['check', 'stripe'] as const) : 'plain', lower, lowerType,
        hair: old ? pick(GREY) : pick(HAIR), hairStyle: old ? (h < 0.5 ? 'grey' : 'bald') : (h < 0.5 ? 'short' : h < 0.85 ? 'side' : 'bald'),
        moustache: Math.random() < (young ? 0.35 : 0.7), beard: Math.random() < 0.15, specs: Math.random() < (old ? 0.4 : 0.12),
        towel: lowerType === 'mundu' && Math.random() < 0.3, bag: Math.random() < (young ? 0.45 : 0.15) ? pick(DARK) : undefined, cap: Math.random() < 0.05 ? pick(DARK) : undefined,
        height: rnd(0.94, 1.07), build: rnd(0.85, 1.18) } as Appearance;
    })();
  const pool = female ? FEMALE_NAMES : MALE_NAMES;
  const free = pool.filter(([, en]) => !taken.has(en));
  const [nameMl, name] = pick(free.length ? free : pool);
  const pitch = female ? rnd(205, 265) : old ? rnd(95, 125) : young ? rnd(140, 175) : rnd(110, 150);
  return { ap, female, nameMl, name, pitch, old };
}

/** A believable order: mostly tea, often a snack. */
export function randomOrder(): { items: [ItemId, number][]; prefs: SnackId[] } {
  const r = Math.random();
  const drink: DrinkId = r < 0.5 ? 'chaya' : r < 0.75 ? 'kattan' : r < 0.95 ? 'kaapi' : 'vellam';
  const prefs = [...SNACK_ORDER].sort(() => Math.random() - 0.5);
  const items: [ItemId, number][] = [[drink, 1]];
  if (Math.random() < 0.6) items.push([prefs[0], Math.random() < 0.15 ? 2 : 1]);
  if (drink === 'vellam') items.unshift(['chaya', 1]);
  return { items, prefs };
}
