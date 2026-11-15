/**
 * Data-driven conversations. Roles (A/B/C) are filled by NPCs present in the shop.
 * Types: casual (~70%), tease (~20%), argument (~10%), player (NPC addresses the player).
 * Text templates: {P}/{Pen} – how the speaker addresses the player; {A},{B},{C} – names;
 * {home}/{homeTo} – remembered hometown.
 */
export type Role = 'A' | 'B' | 'C';
export type Act = 'laugh' | 'gesture' | 'nod' | 'lookP' | 'lookOther' | 'paperDown' | 'stand' | 'poster' | 'photo' | 'groupPhoto';
export interface ConvoCtx {
  day: number; hour: number; raining: boolean; cloud: number;
  flag: (k: string) => any; today: (k: string) => any;
  present: (id: string) => boolean; roleId: (r: Role) => string | undefined;
  readPaperToday: boolean; stains: number; umbrellaOwner?: string | null;
}
export interface LineStep { s: Role; ml: string; en: string; heat?: number; act?: Act }
export interface ChoiceDef { ml: string; en: string; set?: Record<string, any>; setToday?: Record<string, any>; fav?: Partial<Record<Role, number>>; reply?: Step[]; tag?: string; show?: (c: ConvoCtx) => boolean; effect?: string }
export interface AskStep { ask: Role; ml: string; en: string; choices: ChoiceDef[]; timeout?: Step[] }
export interface CondStep { if: (c: ConvoCtx) => boolean; then: Step[]; else?: Step[] }
export type Step = LineStep | AskStep | CondStep;
export type ConvoType = 'casual' | 'tease' | 'argument' | 'player';
export interface ConvoDef {
  id: string; type: ConvoType; topic: string;
  roles: Partial<Record<Role, string[] | '*'>>;
  when?: (c: ConvoCtx) => boolean;
  steps: Step[];
  once?: 'day' | 'ever';
  weight?: number;
  memory?: string; // flag set when heard
  natural?: 'fizzle' | 'leaves' | 'joke';
}

const L = (s: Role, ml: string, en: string, heat?: number, act?: Act): LineStep => ({ s, ml, en, heat, act });
const UNCLES = ['kunjappan', 'mathai'];
const OLDIES = ['vasu', 'kunjappan', 'mathai', 'sreedharan', 'shaji', 'babu', 'leela'];

export const CONVERSATIONS: ConvoDef[] = [
  // ───────────── casual ─────────────
  { id: 'c_weather_morning', type: 'casual', topic: 'weather', roles: { A: '*', B: '*' }, when: (c) => c.hour < 12 && !c.raining, steps: [
    L('A', 'ഇന്ന് നല്ല വെയിലാണല്ലോ.', 'Lovely sunshine today.'),
    L('B', 'ഉച്ചയാവുമ്പോഴേക്കും മഴ വരും, നോക്കിക്കോ.', 'Rain by noon, you watch.'),
    L('A', 'എല്ലാ ദിവസവും ഇതുതന്നെ പറയും.', 'You say that every day.'),
    L('B', 'ഒരു ദിവസം ശരിയാവുമല്ലോ.', "One day I'll be right.", 0, 'laugh'),
  ] },
  { id: 'c_road', type: 'casual', topic: 'roads', roles: { A: ['vasu', 'kunjappan', 'shaji', 'babu'], B: '*' }, steps: [
    L('A', 'ആ കലുങ്കിന്റെ അടുത്ത് വലിയൊരു കുഴിയാ.', "There's a huge pothole near the culvert."),
    L('B', 'ഇന്നലെ ഒരു സ്കൂട്ടർ അതിൽ വീണു.', 'A scooter fell into it yesterday.'),
    L('A', 'പഞ്ചായത്തിൽ പരാതി കൊടുത്തിട്ട് മൂന്ന് മാസമായി.', "It's been three months since we complained to the panchayat."),
    L('B', 'പരാതി അവിടെ ഏതെങ്കിലും ഫയലിൽ ഉറങ്ങുന്നുണ്ടാവും.', 'The complaint must be asleep in some file there.'),
  ] },
  { id: 'c_petrol', type: 'casual', topic: 'petrol', roles: { A: ['shaji'], B: '*' }, steps: [
    L('A', 'പെട്രോളിന് വീണ്ടും വില കൂടി.', "Petrol's gone up again."),
    L('B', 'ഇനി ഓട്ടോ ചാർജും കൂട്ടുമോ?', 'Will you raise auto fares now?'),
    L('A', 'കൂട്ടാതെ എന്ത് ചെയ്യും? നിങ്ങൾ ആരെങ്കിലും പെട്രോൾ അടിച്ചു തരുമോ?', 'What else can I do? Will any of you fill my tank?', 0, 'gesture'),
    L('B', 'ഞാൻ നടന്നോളാം.', "I'll walk."),
  ] },
  { id: 'c_bus_crowd', type: 'casual', topic: 'bus_routes', roles: { A: ['rajan'], B: '*' }, steps: [
    L('A', 'ഇന്ന് ബസിൽ ഭയങ്കര തിരക്ക്.', 'The bus is packed today.'),
    L('B', 'സ്കൂൾ തുറന്നില്ലേ, അതാ.', "Schools have reopened, that's why."),
    L('A', 'ഫുട്ബോർഡിൽ തൂങ്ങി നിൽക്കുന്ന പിള്ളേരെ കണ്ടാൽ എനിക്ക് പേടിയാവും.', 'Kids hanging off the footboard scare me.'),
  ] },
  { id: 'c_rubber', type: 'casual', topic: 'rubber', roles: { A: ['mathai'], B: '*' }, steps: [
    L('A', 'റബ്ബറിന് ഇപ്പോഴും വിലയില്ല.', 'Still no price for rubber.'),
    L('B', 'ടാപ്പിംഗ് നിർത്തിയോ?', 'Have you stopped tapping?'),
    L('A', 'ഈ മഴയത്ത് എന്ത് ടാപ്പിംഗ്. മരങ്ങൾക്ക് പോലും മടിയാ.', 'Tapping, in this rain? Even the trees are lazy.'),
  ] },
  { id: 'c_gulf_rumour', type: 'casual', topic: 'gossip', roles: { A: '*', B: '*' }, steps: [
    L('A', 'തെക്കേലെ രമേശന്റെ മോൻ ദുബായിൽ നിന്ന് വന്നിട്ടുണ്ട്.', "Ramesan's son from down the road is back from Dubai."),
    L('B', 'പുതിയ കാറും വാങ്ങിയെന്ന് കേട്ടു.', 'Heard he bought a new car too.'),
    L('A', 'കാറല്ല, ബൈക്കാ. ആളുകൾ ഓരോന്ന് പറയും.', 'Not a car, a bike. People will say anything.'),
    L('B', 'നീ തന്നെയല്ലേ ഇന്നലെ കാർ എന്ന് പറഞ്ഞത്?', "Weren't you the one who said 'car' yesterday?", 0, 'laugh'),
  ] },
  { id: 'c_powercut', type: 'casual', topic: 'complaints', roles: { A: '*', B: '*' }, steps: [
    L('A', 'ഇന്നലെ രാത്രി മൂന്ന് മണിക്കൂർ കറന്റ് ഇല്ലായിരുന്നു.', 'No power for three hours last night.'),
    L('B', 'ഞാൻ ഉറങ്ങിപ്പോയി, അറിഞ്ഞില്ല.', "I was asleep, didn't notice."),
    L('A', 'നിനക്ക് ഭാഗ്യമുണ്ട്. ഫാനില്ലാതെ എനിക്ക് ഉറക്കം വരില്ല.', "Lucky you. I can't sleep without the fan."),
  ] },
  { id: 'c_festival', type: 'casual', topic: 'local_news', roles: { A: OLDIES, B: '*' }, steps: [
    L('A', 'ഉത്സവത്തിന് ഇത്തവണ ആനയുണ്ടോ?', 'Is there an elephant for the festival this time?'),
    L('B', 'രണ്ടെണ്ണം ഉണ്ടെന്നാ കേട്ടത്.', 'Heard there are two.'),
    L('A', 'കഴിഞ്ഞ തവണ ആന ഇടഞ്ഞത് ഓർമ്മയുണ്ടോ?', 'Remember when the elephant went wild last time?'),
    L('B', 'ഓർമ്മയുണ്ടോന്നോ! ഞാനാ ആ മതിൽ ചാടിയത്.', "Remember? I'm the one who jumped that wall!", 0, 'laugh'),
  ] },
  { id: 'c_movie', type: 'casual', topic: 'movies', roles: { A: '*', B: '*' }, steps: [
    L('A', 'പുതിയ പടം കണ്ടോ, "മഴത്തുള്ളി"?', 'Seen the new film, "Mazhathulli"?'),
    L('B', 'കണ്ടു. ഇന്റർവെൽ വരെ കൊള്ളാം.', 'I did. Good till the interval.'),
    L('A', 'അതിന് ശേഷം?', 'And after?'),
    L('B', 'അതിന് ശേഷം ഞാൻ ഉറങ്ങിപ്പോയി.', 'After that I fell asleep.'),
  ] },
  { id: 'c_college', type: 'casual', topic: 'college', roles: { A: ['rahul'], B: ['anu'] }, steps: [
    L('A', 'നാളെ ഇന്റേണൽ എക്സാം ഉണ്ടെന്ന് അറിഞ്ഞോ?', "Did you know there's an internal exam tomorrow?"),
    L('B', 'ഉണ്ടോ? ആരും പറഞ്ഞില്ലല്ലോ!', 'Is there? Nobody told me!'),
    L('A', 'വാട്ട്സ്ആപ്പ് ഗ്രൂപ്പിൽ ഇട്ടിരുന്നു.', 'It was posted in the WhatsApp group.'),
    L('B', 'ആ ഗ്രൂപ്പിൽ ദിവസം അഞ്ഞൂറ് ഗുഡ് മോർണിംഗ് വരും. ഞാൻ നോക്കാറില്ല.', "That group gets five hundred good-mornings a day. I don't look."),
  ] },
  { id: 'c_college2', type: 'casual', topic: 'college', roles: { A: ['anu'], B: ['rahul'] }, steps: [
    L('A', 'ബസ് കൺസഷൻ കാർഡ് പുതുക്കിയോ?', 'Did you renew your bus concession card?'),
    L('B', 'ഇല്ല. ആ കണ്ടക്ടർ ഇന്നും എന്നെ നോക്കി.', 'No. That conductor gave me a look again today.'),
    L('A', 'ആ നോട്ടത്തിന് രണ്ട് രൂപയുടെ വിലയുണ്ട്.', "That look is worth two rupees.", 0, 'laugh'),
  ] },
  { id: 'c_psc', type: 'casual', topic: 'jobs', roles: { A: ['babu'], B: '*' }, steps: [
    L('A', 'പി.എസ്.സി. ലിസ്റ്റ് വന്നു.', 'The PSC rank list is out.'),
    L('B', 'നിന്റെ അനിയന്റെ പേരുണ്ടോ?', "Is your brother's name on it?"),
    L('A', 'ഉണ്ട്! നാൽപ്പത്തിരണ്ടാം റാങ്ക്.', 'Yes! Rank forty-two.', 0, 'gesture'),
    L('B', 'എന്നാൽ ഇന്നത്തെ ചായ നിന്റെ വക.', "Then today's tea is on you.", 0, 'laugh'),
  ] },
  { id: 'c_dog', type: 'casual', topic: 'complaints', roles: { A: '*', B: '*' }, steps: [
    L('A', 'ആ തെരുവുപട്ടി ഇന്നും എന്റെ പിന്നാലെ ഓടി.', 'That stray dog chased me again today.'),
    L('B', 'നീ അതിന് ബിസ്കറ്റ് കൊടുത്തിട്ടല്ലേ.', 'Because you fed it biscuits.'),
    L('A', 'ഒരു ദിവസം കൊടുത്തു. ഇപ്പോ അവൻ എന്നെ അവന്റെ ആളായി കണക്കാക്കുന്നു.', 'Once. Now it thinks I belong to it.'),
  ] },
  { id: 'c_pointless_sugar', type: 'casual', topic: 'nothing', roles: { A: '*', B: '*' }, steps: [
    L('A', 'ഈ ചായയ്ക്ക് ഇന്നലത്തേക്കാൾ മധുരം കൂടുതലാ.', "This tea's sweeter than yesterday's."),
    L('B', 'ഇന്നലെ നീ ഇവിടെ വന്നില്ലല്ലോ.', "You didn't come here yesterday."),
    L('A', 'എന്നാലും എനിക്കറിയാം.', 'Still, I know.'),
  ] },
  { id: 'c_pointless_crow', type: 'casual', topic: 'nothing', roles: { A: '*', B: '*' }, steps: [
    L('A', 'ആ കാക്ക രാവിലെ മുതൽ ആ പോസ്റ്റിൽ ഇരിക്കുവാ.', "That crow's been sitting on that pole since morning."),
    L('B', 'അതിനും പണിയൊന്നുമില്ല.', "It's got nothing to do either."),
    L('A', 'നമ്മളെപ്പോലെ.', 'Like us.'),
    L('B', 'ഉം.', 'Mm.'),
  ] },
  { id: 'c_wedding', type: 'casual', topic: 'family', roles: { A: ['leela', 'vasu', 'babu'], B: '*' }, steps: [
    L('A', 'ഞായറാഴ്ച സുമയുടെ മോളുടെ കല്യാണമാ.', "Suma's daughter's wedding is on Sunday."),
    L('B', 'സദ്യ ഓഡിറ്റോറിയത്തിലാണോ?', 'Is the feast at the auditorium?'),
    L('A', 'അതെ. പാലട പ്രഥമൻ ഉണ്ടെന്നാ കേട്ടത്.', "Yes. Heard there'll be palada pradhaman."),
    L('B', 'എന്നാൽ ഞാൻ ഉറപ്പായും പോകും.', "Then I'm definitely going."),
  ] },
  { id: 'c_rain', type: 'casual', topic: 'weather', roles: { A: '*', B: '*' }, when: (c) => c.raining, weight: 3, steps: [
    L('A', 'മഴ തുടങ്ങിയല്ലോ.', "The rain's started."),
    L('B', 'ഇനി ഒരു ചായ കൂടി കുടിക്കാതെ പോകാൻ പറ്റില്ല.', "Can't leave now without another tea."),
    L('A', 'ആ ഓല ഒന്ന് നോക്കണം, അവിടെ ചോരുന്നുണ്ട്.', "Someone should look at that thatch, it's leaking there.", 0, 'lookOther'),
  ] },
  { id: 'c_rain_umbrella', type: 'casual', topic: 'weather', roles: { A: '*', B: '*' }, when: (c) => c.raining, weight: 2, steps: [
    L('A', 'കുട എടുത്തില്ല.', "Didn't bring an umbrella."),
    L('B', 'രാവിലത്തെ വെയില് കണ്ടാൽ ആരെങ്കിലും കുട എടുക്കുമോ?', 'Who carries an umbrella after a sunny morning?'),
    L('A', 'മലയാളി എടുക്കണം. ഇത് കേരളമാ.', "A Malayali should. This is Kerala."),
  ] },
  { id: 'c_rain_old', type: 'casual', topic: 'weather', roles: { A: ['sreedharan', 'vasu', 'mathai'], B: '*' }, when: (c) => c.raining, steps: [
    L('A', 'പണ്ടത്തെ കർക്കിടക മഴ ഇങ്ങനെയൊന്നുമല്ലായിരുന്നു.', "The old Karkidakam rains weren't like this."),
    L('B', 'പിന്നെ എങ്ങനെ?', 'How then?'),
    L('A', 'ഒരാഴ്ച നിർത്താതെ പെയ്യും. ഈ റോഡ് ഒരു പുഴയാവും.', "A whole week without stopping. This road would become a river."),
  ] },
  { id: 'c_night', type: 'casual', topic: 'family', roles: { A: '*', B: '*' }, when: (c) => c.hour > 18.4, weight: 2, steps: [
    L('A', 'നേരം ഇരുട്ടി.', "It's got dark."),
    L('B', 'വീട്ടിൽ ചെന്നിട്ട് സീരിയൽ കാണാനുണ്ട്.', "There's a serial to watch at home."),
    L('A', 'ഞാനും. ഇന്ന് ആ അമ്മായിയമ്മ എന്ത് ചെയ്യുമോ ആവോ.', 'Me too. Who knows what that mother-in-law will do today.'),
  ] },
  { id: 'c_cricket_radio', type: 'casual', topic: 'cricket', roles: { A: ['kunjappan', 'rahul', 'rajan'], B: '*' }, when: (c) => c.hour > 11.5 && c.hour < 16.5, steps: [
    L('A', 'ഇന്നത്തെ കളി റേഡിയോയിൽ ഉണ്ടല്ലോ.', "Today's match is on the radio."),
    L('B', 'സ്കോർ എത്രയായി?', "What's the score?"),
    L('A', 'നൂറ്റി നാൽപ്പതിന് ഒന്ന്. ഓപ്പണർമാർ നന്നായി കളിക്കുന്നു.', '142 for one. The openers are playing well.'),
  ] },
  { id: 'c_old_banyan', type: 'casual', topic: 'old_days', roles: { A: ['sreedharan'], B: ['vasu', 'mathai', 'leela'] }, steps: [
    L('A', 'പണ്ട് ഇവിടെ ഒരു ആൽമരം ഉണ്ടായിരുന്നു.', 'There used to be a banyan tree here.'),
    L('B', 'ഓർമ്മയുണ്ട്. അതിന്റെ ചുവട്ടിലായിരുന്നു ബസ് കാത്തുനിന്നിരുന്നത്.', 'I remember. We used to wait for the bus under it.'),
    L('A', 'റോഡ് വീതി കൂട്ടിയപ്പോൾ മുറിച്ചു.', 'They cut it down when they widened the road.'),
    L('B', 'റോഡിന് വീതി കൂടി, കുഴികളും കൂടി.', 'The road got wider — and so did the potholes.'),
  ] },
  { id: 'c_about_player', type: 'casual', topic: 'gossip', roles: { A: ['leela', 'shaji', 'mathai'], B: '*' }, when: (c) => c.day >= 2, steps: [
    L('A', 'ഈ കടക്കാരൻ ഇന്നലെ കട അടച്ചിട്ട് എങ്ങോട്ടാ പോയത്?', 'Where did the shopkeeper go after closing yesterday?'),
    L('B', 'ആർക്കറിയാം. ഞാൻ ചോദിച്ചില്ല.', "Who knows. I didn't ask."),
    L('A', 'ഞാൻ കണ്ടു. നേരെ വീട്ടിലേക്ക്.', 'I saw. Straight home.'),
    L('B', 'അല്ലാതെ പിന്നെ എങ്ങോട്ട് പോകാൻ!', 'Where else would he go!', 0, 'laugh'),
  ] },
  { id: 'c_phone', type: 'casual', topic: 'complaints', roles: { A: OLDIES, B: '*' }, steps: [
    L('A', 'മോൾ ഒരു പുതിയ ഫോൺ വാങ്ങിത്തന്നു.', 'My daughter bought me a new phone.'),
    L('B', 'എന്നിട്ട്?', 'And?'),
    L('A', 'വിളിക്കാൻ മാത്രം അറിയില്ല. ബാക്കി എല്ലാം ചെയ്യും.', "Everything works except I can't figure out how to call."),
  ] },

  // ───────────── teasing / light disagreement ─────────────
  { id: 't_cricket_football', type: 'tease', topic: 'cricket', roles: { A: ['kunjappan'], B: ['mathai'], C: '*' }, steps: [
    L('A', 'ഇന്നലത്തെ കളി കണ്ടോ? എന്തൊരു സെഞ്ചുറി!', "See yesterday's match? What a century!", 0, 'gesture'),
    L('B', 'പതിനൊന്ന് പേർ ദിവസം മുഴുവൻ ഒരു പന്തിന്റെ പിന്നാലെ. അതാണോ കളി?', 'Eleven men after one ball all day. You call that a sport?', 1),
    L('A', 'ഫുട്ബോളിൽ തൊണ്ണൂറ് മിനിറ്റ് ഓടിയിട്ടും ഒരു ഗോളുമില്ല!', 'In football they run ninety minutes and score nothing!', 1),
    L('B', 'ഒരു ഗോൾ മതി, കുഞ്ഞപ്പാ. നിങ്ങളുടെ മുന്നൂറ് റൺസിനേക്കാൾ രസമാ.', 'One goal is enough, Kunjappa. More fun than your three hundred runs.'),
    L('C', 'ഇതുതന്നെ എല്ലാ ദിവസവും.', 'Same thing every day.', 0, 'laugh'),
  ] },
  { id: 't_shaji_students', type: 'tease', topic: 'college', roles: { A: ['shaji'], B: ['rahul', 'anu'] }, steps: [
    L('A', 'പഠിക്കാൻ പോകുവാണോ, അതോ കോളേജ് ചായ കുടിക്കാൻ മാത്രമാണോ?', 'Off to study, or is college just for tea?'),
    L('B', 'ചേട്ടാ, ചായക്കടയും ഒരു യൂണിവേഴ്സിറ്റിയാ. ഇവിടെ എല്ലാം പഠിക്കാം.', 'Chetta, a tea shop is a university too. You learn everything here.'),
    L('A', 'അത് ശരിയാ. രാഷ്ട്രീയം ഇവിടെ ഫ്രീയാ.', 'True. Politics here is free.', 0, 'laugh'),
  ] },
  { id: 't_shaji_kunjappan', type: 'tease', topic: 'cricket', roles: { A: ['shaji'], B: ['kunjappan'] }, steps: [
    L('A', 'കുഞ്ഞപ്പേട്ടാ, നിങ്ങളുടെ ടീം ഇന്നും തോറ്റോ?', 'Kunjappetta, did your team lose again?'),
    L('B', 'തോറ്റിട്ടില്ല. മഴ കാരണം കളി നിർത്തി.', "We didn't lose. Rain stopped play.", 1),
    L('A', 'എല്ലാ തവണയും മഴ നിങ്ങളെ രക്ഷിക്കും.', 'Every time, the rain saves you.', 0, 'laugh'),
  ] },
  { id: 't_vasu_leela', type: 'tease', topic: 'gossip', roles: { A: ['leela'], B: ['vasu'] }, steps: [
    L('A', 'മാഷേ, പത്രത്തിൽ എന്തുണ്ട് വിശേഷം?', "Mash, what's new in the paper?"),
    L('B', 'പത്രത്തിലുള്ളതെല്ലാം ലീല ഇന്നലെത്തന്നെ പറഞ്ഞല്ലോ.', 'Whatever is in the paper, Leela told us yesterday.', 0, 'paperDown'),
    L('A', 'അത് പിന്നെ, എനിക്ക് പത്രം വേണ്ടല്ലോ.', "Well, I don't need a newspaper.", 0, 'laugh'),
  ] },
  { id: 't_mathai_shaji', type: 'tease', topic: 'traffic', roles: { A: ['mathai'], B: ['shaji'] }, steps: [
    L('A', 'ഷാജീ, ഇന്നലെ കവല വരെ നൂറ് രൂപ ചോദിച്ചെന്ന് കേട്ടല്ലോ.', 'Shaji, heard you asked a hundred rupees to the junction yesterday.'),
    L('B', 'ആര് പറഞ്ഞു? എഴുപത്. അതും വെയിറ്റിംഗ് ചാർജ് ഉൾപ്പെടെ.', 'Who said that? Seventy. Including waiting charge.', 1),
    L('A', 'എന്നാൽ ഞാൻ നടന്നു പോകുന്നതാ നല്ലത്.', "Then I'm better off walking."),
  ] },

  // ───────────── genuinely heated ─────────────
  { id: 'a_bus', type: 'argument', topic: 'bus_routes', roles: { A: ['kunjappan'], B: ['mathai'] }, natural: 'fizzle', steps: [
    L('A', 'ഞാൻ പറഞ്ഞതല്ലേ ആ ബസ് ഇവിടെ നിർത്തില്ലെന്ന്.', "Didn't I tell you that bus won't stop here?", 1),
    L('B', 'നിനക്ക് എല്ലാം അറിയാമല്ലോ.', 'Of course. You know everything.', 1),
    L('A', 'അതെ, നിന്നേക്കാൾ അറിയാം.', 'Yes, more than you.', 2, 'gesture'),
    L('B', 'അത് കണ്ടാലും അറിയാം.', 'Yes, one look at you and it shows.', 2),
    L('A', 'ഇന്നലെ നീ ആ ബസ് കാത്ത് ഒരു മണിക്കൂർ നിന്നത് ഞാൻ കണ്ടു!', 'I saw you wait an hour for that bus yesterday!', 3, 'gesture'),
    L('B', 'ബസ് കാത്തല്ല, മഴ മാറാൻ കാത്തുനിന്നതാ!', "I wasn't waiting for the bus, I was waiting for the rain to stop!", 3, 'gesture'),
    L('A', 'ഇന്നലെ മഴയേ ഇല്ലായിരുന്നല്ലോ!', 'There was no rain yesterday!', 3),
    L('B', 'നിന്നോട് പറഞ്ഞിട്ട് കാര്യമില്ല.', "There's no point talking to you.", 2),
  ] },
  { id: 'a_selection', type: 'argument', topic: 'cricket', roles: { A: ['kunjappan'], B: ['mathai', 'shaji', 'rahul'] }, natural: 'fizzle', steps: [
    L('A', 'ഇന്നലെ കളി കണ്ടോ?', 'Did you see the match yesterday?'),
    L('B', 'കണ്ടു.', 'I did.'),
    L('A', 'അവനെ ടീമിൽ എടുക്കണ്ടായിരുന്നു.', "They shouldn't have picked him.", 1),
    L('B', 'നിനക്ക് കളിയെപ്പറ്റി എന്തറിയാം?', 'What do you know about the game?', 2),
    L('A', 'മുപ്പത് കൊല്ലം കളി കണ്ട എന്നോടോ?', "Me? I've been watching for thirty years!", 2, 'gesture'),
    L('B', 'കണ്ടിട്ടേ ഉള്ളൂ. ഒരു പന്ത് എറിഞ്ഞിട്ടുണ്ടോ ജീവിതത്തിൽ?', 'Only watched. Ever bowled a single ball in your life?', 3),
    L('A', 'നീ ഫുട്ബോൾ കളിച്ചിട്ടുണ്ടോ? എന്നിട്ടും എല്ലാ ദിവസവും പ്രസംഗമാണല്ലോ!', 'Have you ever played football? Still you lecture us every day!', 3, 'gesture'),
    L('B', 'അത് വേറെ കാര്യം!', "That's different!", 3),
  ] },
  { id: 'a_poster', type: 'argument', topic: 'politics', roles: { A: ['shaji'], B: ['mathai', 'kunjappan'] }, natural: 'leaves', steps: [
    L('A', 'ഈ റോഡ് ഇങ്ങനെ കിടക്കുന്നതിന് കാരണം നിങ്ങളുടെ ആളുകളാ.', "This road is in this state because of your people.", 1),
    L('B', 'എന്റെ ആളുകളോ? ഞാൻ ഒരു പാർട്ടിയിലുമില്ല.', "My people? I'm not in any party.", 1),
    L('A', 'പിന്നെ നിങ്ങളുടെ മതിലിൽ ആ പോസ്റ്റർ ഒട്ടിച്ചത് ആരാ?', 'Then who stuck that poster on your wall?', 2, 'gesture'),
    L('B', 'മതിൽ എന്റേതാ, പോസ്റ്റർ എന്റേതല്ല!', "The wall is mine, the poster isn't!", 2),
    L('A', 'മതിൽ കൊടുത്താൽ സമ്മതമല്ലേ?', "Lending the wall is consent, isn't it?", 3),
    L('B', 'നാളെ നിന്റെ ഓട്ടോയിൽ ഞാൻ ഒരു പോസ്റ്റർ ഒട്ടിക്കും. അപ്പോൾ അറിയാം!', "Tomorrow I'll stick a poster on your auto. Then you'll see!", 3, 'gesture'),
  ] },
  { id: 'a_fifty', type: 'argument', topic: 'money', roles: { A: ['shaji'], B: ['kunjappan'] }, natural: 'joke', steps: [
    L('A', 'കുഞ്ഞപ്പേട്ടാ, കഴിഞ്ഞ ആഴ്ച തന്ന അമ്പത് രൂപ?', 'Kunjappetta, the fifty rupees I lent you last week?', 1),
    L('B', 'അത് ഞാൻ തിരിച്ചു തന്നല്ലോ.', 'I gave that back.', 1),
    L('A', 'എപ്പോ? എനിക്ക് ഓർമ്മയില്ല.', "When? I don't remember.", 2),
    L('B', 'ആ മഴയുള്ള ദിവസം, ഇവിടെ വെച്ച്! ഈ കടക്കാരൻ സാക്ഷിയാ!', 'That rainy day, right here! The shopkeeper is my witness!', 2, 'lookP'),
    L('A', 'ആ സാക്ഷിയെ ഞാൻ വിശ്വസിക്കില്ല, അവൻ നിങ്ങളുടെ ആളാ!', "I don't trust that witness, he's on your side!", 3, 'gesture'),
    L('B', 'ഒരു അമ്പത് രൂപയ്ക്ക് വേണ്ടി ഇങ്ങനെ ബഹളം!', 'All this noise over fifty rupees!', 3),
  ] },
  { id: 'a_taste', type: 'argument', topic: 'shop', roles: { A: ['mathai'], B: ['kunjappan', 'shaji'] }, natural: 'fizzle', steps: [
    L('A', 'ഈ കാപ്പിക്ക് ഇന്ന് ഒരു രുചിയുമില്ല.', 'This coffee has no taste today.', 1),
    L('B', 'അത് നിന്റെ നാക്കിന്റെ കുഴപ്പമാ.', "That's your tongue's problem.", 1),
    L('A', 'എന്റെ നാക്കിന് ഒരു കുഴപ്പവുമില്ല. എല്ലാം കൃത്യമായി അറിയും.', "Nothing wrong with my tongue. It knows everything precisely.", 2),
    L('B', 'അതുകൊണ്ടാണല്ലോ എല്ലാവരെക്കുറിച്ചും കുറ്റം പറയുന്നത്.', "That's why you find fault with everyone.", 3, 'gesture'),
    L('A', 'ഞാൻ കുറ്റം പറയുന്നുണ്ടെങ്കിൽ അതിന് കാരണമുണ്ട്!', "If I find fault, there's a reason!", 3, 'gesture'),
  ] },
  { id: 'a_yesterday', type: 'argument', topic: 'old_argument', roles: { A: ['mathai', 'kunjappan'], B: ['kunjappan', 'mathai'] }, when: (c) => c.flag('arg_last_day') === c.day - 1, weight: 4, natural: 'joke', steps: [
    L('A', 'ഇന്നലത്തെ കാര്യം ഞാൻ മറന്നിട്ടില്ല, കേട്ടോ.', "I haven't forgotten yesterday, you know.", 1),
    L('B', 'ഏത് കാര്യം? ഓ, അതോ. നീ തോറ്റതല്ലേ.', 'What? Oh, that. You lost, remember?', 2),
    L('A', 'ആര് തോറ്റു? {P}, നീ പറ, ആരാ ജയിച്ചത്?', 'Who lost? {Pen}, you tell us — who won?', 2, 'lookP'),
    L('B', 'അവനോട് ചോദിക്കണ്ട. അവൻ ചായ ഉണ്ടാക്കട്ടെ.', "Don't ask him. Let him make tea.", 3),
  ] },

  // ───────────── Appu, the helper (only cast when he's hired and free) ─────────────
  { id: 'c_appu_studies', type: 'casual', topic: 'appu', roles: { A: ['vasu'], B: ['appu'] }, steps: [
    L('A', 'അപ്പൂ, പഠിത്തം എങ്ങനെ പോകുന്നു?', 'Appu, how are your studies going?'),
    L('B', 'രാത്രി പഠിക്കുന്നുണ്ട് മാഷേ. പകൽ ഇവിടെ.', 'I study at night, Mash. Days are for here.'),
    L('A', 'നല്ലത്. ജോലിയും പഠിത്തവും ഒരുമിച്ച്, അതാണ് മിടുക്ക്.', "Good. Work and study together, that's real cleverness.", 0, 'nod'),
    L('B', 'മാഷ് പറഞ്ഞാൽ പിന്നെ ശരിയാവും.', 'If Mash says so, it must be true.', 0, 'laugh'),
  ] },
  { id: 'c_appu_cricket', type: 'casual', topic: 'appu', roles: { A: ['kunjappan', 'rahul'], B: ['appu'] }, steps: [
    L('A', 'അപ്പൂ, ഞായറാഴ്ച കളിക്കാൻ വരുന്നോ?', 'Appu, coming to play on Sunday?'),
    L('B', 'ചേട്ടൻ ലീവ് തന്നാൽ വരാം.', "If the boss gives me leave, I'll come."),
    L('A', '{P}, ഇവന് ഒരു ദിവസം ലീവ് കൊടുക്ക്! ഞങ്ങൾക്ക് ഒരു ബൗളർ വേണം.', '{Pen}, give this one a day off! We need a bowler.', 0, 'lookP'),
    L('B', 'ഞാൻ ബൗളറല്ല, ബാറ്റ്സ്മാനാ.', "I'm not a bowler, I'm a batsman.", 0, 'laugh'),
  ] },
  { id: 't_appu_sweet', type: 'tease', topic: 'appu', roles: { A: ['shaji', 'mathai', 'babu'], B: ['appu'] }, steps: [
    L('A', 'ഇന്നത്തെ ചായ അപ്പു ഉണ്ടാക്കിയതാണോ? മധുരം കുറച്ച് കൂടുതലാ.', "Did Appu make today's tea? It's a bit too sweet."),
    L('B', 'ചേട്ടന് മധുരം ഇഷ്ടമാണെന്ന് എനിക്കറിയാം.', 'I know you like it sweet, chetta.'),
    L('A', 'ഹഹ, ഇവൻ ആളെ പഠിച്ചു.', "Haha, this one's learned his customers.", 0, 'laugh'),
  ] },
  { id: 't_appu_glass', type: 'tease', topic: 'appu', roles: { A: ['shaji', 'kunjappan', 'mathai'], B: ['appu'] }, steps: [
    L('A', 'അപ്പൂ, ഇന്ന് എത്ര ഗ്ലാസ് പൊട്ടിച്ചു?', 'Appu, how many glasses broken today?'),
    L('B', 'ഒന്നുമില്ല! ഇതുവരെ ഒന്നുപോലും പൊട്ടിച്ചിട്ടില്ല.', "None! Not a single one so far."),
    L('A', 'ഇതുവരെ. ദിവസം തീർന്നില്ലല്ലോ.', "So far. The day isn't over.", 0, 'laugh'),
  ] },
  { id: 'c_appu_film', type: 'casual', topic: 'appu', roles: { A: ['appu'], B: ['anu', 'rahul'] }, steps: [
    L('A', 'ആ പുതിയ സിനിമ കണ്ടോ?', 'Seen that new film?'),
    L('B', 'കണ്ടു! ഇന്റർവെൽ വരെ സൂപ്പർ.', 'Yes! Superb till the interval.', 0, 'gesture'),
    L('A', 'അതിനു ശേഷം?', 'And after?'),
    L('B', 'അതിനു ശേഷം ഞാൻ ഉറങ്ങിപ്പോയി.', 'After that I fell asleep.', 0, 'laugh'),
  ] },
  { id: 'c_appu_amma', type: 'casual', topic: 'appu', roles: { A: ['leela'], B: ['appu'] }, steps: [
    L('A', 'അപ്പൂ, നിന്റെ അമ്മയ്ക്ക് സുഖമാണോ?', 'Appu, is your mother well?'),
    L('B', 'സുഖമാ ചേച്ചീ. ചേച്ചിയെ തിരക്കി.', 'She is, chechi. She asked after you.'),
    L('A', 'ശനിയാഴ്ച ഞാൻ വീട്ടിലേക്ക് വരാമെന്ന് പറ.', "Tell her I'll drop by on Saturday."),
  ] },
  { id: 'c_appu_umbrella', type: 'casual', topic: 'appu', roles: { A: ['rajan', 'shaji', 'babu', 'leela', 'anu', 'vasu'], B: ['appu'] }, when: (c) => c.raining, steps: [
    L('A', 'അപ്പൂ, കുട കൊണ്ടുവന്നോ?', 'Appu, did you bring an umbrella?'),
    L('B', 'ഇല്ല. ഇന്ന് ഇവിടെത്തന്നെ ഉറങ്ങേണ്ടി വരും.', "No. Looks like I'm sleeping here tonight.", 0, 'laugh'),
  ] },
  { id: 'p_appu_job', type: 'player', topic: 'appu', roles: { A: ['appu'] }, once: 'day', weight: 2, steps: [
    { ask: 'A', ml: 'ചേട്ടാ, ഒരു കാര്യം ചോദിച്ചോട്ടെ? ഞാൻ പണി നന്നായി ചെയ്യുന്നുണ്ടോ?', en: 'Chetta, can I ask something? Am I doing the job well?', choices: [
      { ml: 'നന്നായി ചെയ്യുന്നുണ്ട്.', en: "You're doing well.", fav: { A: 1 }, reply: [L('A', 'സന്തോഷം ചേട്ടാ!', "That makes me happy, chetta!", 0, 'nod')] },
      { ml: 'കുറച്ചുകൂടി വേഗം വേണം.', en: 'A bit faster would help.', reply: [L('A', 'ശരി ചേട്ടാ, ശ്രമിക്കാം.', "Okay chetta, I'll try.")] },
      { ml: 'നീയില്ലാതെ ഇവിടെ നടക്കില്ല.', en: "This place wouldn't run without you.", fav: { A: 1 }, reply: [L('A', 'എന്നാൽ ശമ്പളം കൂട്ടുമോ?', 'So... a raise, then?', 0, 'laugh')] },
    ], timeout: [L('A', 'ശരി, പിന്നെ ചോദിക്കാം.', "Okay, I'll ask later.")] },
  ] },
  { id: 'p_appu_rush', type: 'player', topic: 'appu', roles: { A: ['appu'] }, once: 'day', weight: 2, when: (c) => c.hour >= 16, steps: [
    { ask: 'A', ml: 'ചേട്ടാ, വൈകുന്നേരത്തെ തിരക്ക് തുടങ്ങാറായി. ഗ്ലാസ് കഴുകി വെക്കട്ടെ?', en: 'Chetta, the evening rush is coming. Shall I wash up the glasses now?', choices: [
      { ml: 'വെക്ക്. നല്ല ബുദ്ധി.', en: 'Go ahead. Good thinking.', reply: [L('A', 'ശരി!', 'Okay!', 0, 'nod')] },
      { ml: 'ഇപ്പോ കുറച്ച് വിശ്രമിക്ക്.', en: 'Rest a bit for now.', reply: [L('A', 'ചേട്ടൻ നല്ല ആളാ. മുതലാളി ആയിരുന്നെങ്കിൽ സമ്മതിക്കില്ലായിരുന്നു.', "You're a good one, chetta. The muthalali would never allow it.", 0, 'laugh')] },
    ] },
  ] },

  // ───────────── the Anjooran poster (inside, by the entrance) and the bus-stop ad ─────────────
  { id: 'c_anjooran', type: 'casual', topic: 'films', roles: { A: OLDIES, B: '*' }, steps: [
    L('A', 'ആ പോസ്റ്റർ കണ്ടോ? അഞ്ഞൂറാൻ!', 'See that poster? Anjooran!', 0, 'poster'),
    L('B', 'ഗോഡ്ഫാദർ എത്ര തവണ കണ്ടെന്ന് എനിക്ക് തന്നെ അറിയില്ല.', "I've lost count of how many times I've watched Godfather."),
    L('A', 'കേറി വാടാ മക്കളേ!', '"Keri vaada makkale!"', 0, 'gesture'),
    L('B', 'ഹഹ! ആ ശബ്ദം ഇനി ആർക്കുമില്ല.', 'Haha! Nobody has a voice like that any more.', 0, 'laugh'),
  ] },
  { id: 't_anjooran_face', type: 'tease', topic: 'films', roles: { A: ['shaji', 'kunjappan'], B: ['rahul', 'anu'] }, steps: [
    L('A', 'പോസ്റ്ററിലെ അഞ്ഞൂറാനെ നോക്ക്. നിന്റെ അച്ഛൻ ദേഷ്യപ്പെടുമ്പോൾ ഇതേ മുഖമാ.', 'Look at Anjooran on the poster. Your dad makes that exact face when he\'s angry.', 0, 'poster'),
    L('B', 'ഞാൻ അച്ഛനോട് പറഞ്ഞുകൊടുക്കും.', "I'm telling Dad you said that."),
    L('A', 'അയ്യോ, വേണ്ട! അഞ്ഞൂറാനെക്കാൾ പേടിയാ.', "Ayyo, don't! He's scarier than Anjooran.", 0, 'laugh'),
  ] },
  { id: 'c_appu_anjooran', type: 'casual', topic: 'films', roles: { A: ['mathai', 'sreedharan', 'vasu'], B: ['appu'] }, steps: [
    L('A', 'അപ്പൂ, നീ ഗോഡ്ഫാദർ കണ്ടിട്ടുണ്ടോ?', 'Appu, have you seen Godfather?'),
    L('B', 'റീൽസിൽ കണ്ടിട്ടുണ്ട്. കേറി വാടാ മക്കളേ!', "On reels. Keri vaada makkale!", 0, 'poster'),
    L('A', 'റീൽസിലോ! ഇന്നത്തെ പിള്ളേര്...', 'On reels! Kids these days...', 0, 'laugh'),
  ] },
  { id: 'c_busad', type: 'casual', topic: 'busad', roles: { A: '*', B: ['vasu', 'kunjappan', 'mathai', 'sreedharan', 'shaji', 'babu', 'leela', 'rajan'] }, when: (c) => c.hour > 8, steps: [
    L('A', 'ബസ് സ്റ്റോപ്പിലെ ആ നീല പരസ്യം കണ്ടോ? QR ഒക്കെയുള്ളത്.', 'Seen that blue ad at the bus stop? The one with the QR code.'),
    L('B', 'നമ്മുടെ മുതലാളി അർജുന്റെയല്ലേ? ഡിസൈനർ ആണത്രേ. ഞാൻ സ്കാൻ ചെയ്തു.', "Arjun's? The muthalali? He's a designer, apparently. I scanned it."),
    L('A', 'ലോഗോ, പോസ്റ്റർ, ബോർഡ്, എല്ലാം ചെയ്യുമെന്നാ കേട്ടത്.', 'Heard he does logos, posters, boards, everything.'),
    L('B', 'എന്റെ മോളുടെ കല്യാണക്കുറി അവനെക്കൊണ്ട് ചെയ്യിക്കണം.', "I should get him to do my daughter's wedding card.", 0, 'nod'),
  ] },
  { id: 'c_busad_rajan', type: 'casual', topic: 'busad', roles: { A: ['rajan'], B: '*' }, steps: [
    L('A', 'ബസ് സ്റ്റോപ്പിൽ ആ പരസ്യത്തിന് മുന്നിൽ എപ്പോഴും ആരെങ്കിലും ഫോണും പിടിച്ച് നിൽക്കുന്നുണ്ടാവും.', "There's always someone standing in front of that bus-stop ad with their phone out."),
    L('B', 'QR സ്കാൻ ചെയ്യുന്നതാ. ബസ് വരുമ്പോൾ പോലും കയറില്ല.', "Scanning the QR. They don't even get on when the bus comes."),
    L('A', 'ഇന്നലെ ഒരാളെ ഞാൻ വിസിൽ അടിച്ച് വിളിക്കേണ്ടി വന്നു.', 'Yesterday I had to whistle one of them aboard.', 0, 'laugh'),
  ] },
  { id: 'p_anjooran', type: 'player', topic: 'films', roles: { A: ['vasu', 'sreedharan', 'mathai', 'leela'] }, once: 'ever', weight: 3, steps: [
    { ask: 'A', ml: '{P}, ആ അഞ്ഞൂറാന്റെ പോസ്റ്റർ നീ ഒട്ടിച്ചതാണോ?', en: '{Pen}, did you put up that Anjooran poster?', choices: [
      { ml: 'അതെ, കടയ്ക്ക് ഒരു ഐശ്വര്യം.', en: 'Yes, it brings the shop luck.', reply: [L('A', 'അഞ്ഞൂറാൻ നോക്കി നിൽക്കുമ്പോൾ ആരും കടം പറയില്ല.', 'With Anjooran watching, nobody will dare ask for credit.', 0, 'laugh')] },
      { ml: 'കേറി വാടാ മക്കളേ, അതാ കടയുടെ മുദ്രാവാക്യം.', en: '"Keri vaada makkale", that\'s the shop\'s motto.', fav: { A: 1 }, reply: [L('A', 'ഹഹ, അത് കൊള്ളാം!', 'Haha, I love it!', 0, 'laugh')] },
      { ml: 'അത് പണ്ടേ അവിടെയുണ്ട്.', en: "It's been there forever.", reply: [L('A', 'ഈ കടയ്ക്ക് അഞ്ഞൂറാനെക്കാൾ പ്രായമുണ്ടാവും.', "This shop's probably older than Anjooran.", 0, 'poster')] },
    ] },
  ] },
  { id: 'p_busad_board', type: 'player', topic: 'busad', roles: { A: ['shaji', 'babu', 'leela', 'rajan'] }, once: 'ever', weight: 2, when: (c) => c.day >= 2, steps: [
    { ask: 'A', ml: '{P}, ബസ് സ്റ്റോപ്പിലെ ആ ഡിസൈനറെ അറിയുമോ? കടയുടെ ബോർഡ് ചെയ്തത് അവനാണോ?', en: "{Pen}, know that designer from the bus-stop ad? Did he do the shop's signboard?", choices: [
      { ml: 'അത് നമ്മുടെ മുതലാളി തന്നെയാ.', en: "That's the muthalali himself.", reply: [L('A', 'ആഹാ! മുതലാളി ഡിസൈനറുമാണോ? അതാ ബോർഡിന് ഇത്ര ഭംഗി.', 'Aha! The owner designs too? No wonder the board looks so good.', 0, 'photo')] },
      { ml: 'അതെ, അവൻ തന്നെ.', en: "Yes, that's him.", reply: [L('A', 'അതാ ബോർഡിന് ഇത്ര ഭംഗി. എനിക്കും ഒന്ന് വേണം.', "That's why the board looks so good. I want one too.", 0, 'nod')] },
      { ml: 'അറിയില്ല, QR സ്കാൻ ചെയ്ത് നോക്ക്.', en: "Don't know. Scan the QR and see.", reply: [L('A', 'ശരി, പോകുമ്പോൾ നോക്കാം.', "Okay, I'll check on my way out.")] },
    ] },
  ] },

  // ───────────── the two photos on the back wall ─────────────
  { id: 'c_photo_founder', type: 'casual', topic: 'photos', roles: { A: OLDIES, B: '*' }, when: (c) => !c.present('arjun'), steps: [
    L('A', 'ആ ഫോട്ടോയിലുള്ളതാ ഈ കടയുടെ മുതലാളി. കണ്ടിട്ടുണ്ടോ?', "That's the owner of this shop in the photo, the muthalali. Ever seen him?", 0, 'photo'),
    L('B', 'ആ കൂളിംഗ് ഗ്ലാസ് വെച്ചവനോ? ഫോട്ടോയിൽ മാത്രമേ കണ്ടിട്ടുള്ളൂ.', 'The one in the sunglasses? Only ever seen him in that photo.'),
    L('A', 'ഇപ്പോ തിരുവനന്തപുരത്താ താമസം. ഇടയ്ക്കേ ഇങ്ങോട്ട് വരൂ.', 'He lives in Thiruvananthapuram now. Hardly ever comes by.'),
    L('A', '"ഒരു ചായ" എന്ന് ആദ്യം പറഞ്ഞത് അവനാ. കടയുടെ പേരും അങ്ങനെ വന്നതാ. നടത്തിപ്പ് മുഴുവൻ ഇവന്റെ കയ്യിലും.', 'He was the first to say "oru chaya". That\'s how the shop got its name. This one here does all the running, though.', 0, 'nod'),
  ] },
  { id: 'c_photo_ad', type: 'casual', topic: 'photos', roles: { A: ['rajan', 'shaji', 'anu', 'rahul'], B: '*' }, when: (c) => !c.present('arjun'), steps: [
    L('A', 'ആ ഫോട്ടോയിലുള്ളവനും ബസ് സ്റ്റോപ്പിലെ പരസ്യത്തിലുള്ളവനും ഒരാളാണോ?', 'Is the guy in that photo the same one as in the bus-stop ad?', 0, 'photo'),
    L('B', 'കൂളിംഗ് ഗ്ലാസ് മാറ്റി കണ്ണട വെച്ചാൽ ഒരേ മുഖം തന്നെ.', 'Swap the sunglasses for specs and it\'s the same face.'),
    L('A', 'അപ്പോ നമ്മുടെ മുതലാളി ഒരു ഡിസൈനറാണോ!', 'So our muthalali is a designer!', 0, 'laugh'),
  ] },
  { id: 'c_group_photo', type: 'casual', topic: 'photos', roles: { A: ['anu', 'rahul'], B: '*' }, steps: [
    L('A', 'ആ പുതിയ ഫോട്ടോ കണ്ടോ? ബാംഗ്ലൂരിൽ നിന്നാ.', "Seen the new photo? It's from Bengaluru.", 0, 'groupPhoto'),
    L('B', 'എല്ലാരും കൈ പൊക്കി നിൽക്കുന്നു. എന്താ പരിപാടി?', "Everyone's got their arms up. What's going on there?"),
    L('A', 'മുതലാളി ബാംഗ്ലൂർ പോയപ്പോൾ എടുത്തതാ. ഡിസൈനർമാരുടെ ഒരു വലിയ പരിപാടി.', "The muthalali took it on a trip to Bengaluru. Some big designers' event.", 0, 'gesture'),
    L('B', 'എന്തായാലും എല്ലാരും നല്ല സന്തോഷത്തിലാ.', 'Whatever it was, they all look so happy.'),
  ] },
  { id: 'c_group_old', type: 'casual', topic: 'photos', roles: { A: OLDIES, B: '*' }, steps: [
    L('A', 'ആ പിള്ളേരുടെ ഫോട്ടോ കാണുമ്പോൾ എന്റെ കോളേജ് കാലം ഓർമ്മ വരുന്നു.', 'That photo of the youngsters reminds me of my college days.', 0, 'groupPhoto'),
    L('B', 'നിങ്ങളുടെ കാലത്ത് ഇത്രയും കളർ ഉണ്ടായിരുന്നോ?', 'Was there this much colour in your day?', 0, 'laugh'),
    L('A', 'എല്ലാം ബ്ലാക്ക് ആൻഡ് വൈറ്റ്. പക്ഷേ സന്തോഷം ഇതുതന്നെ.', 'All black and white. But the happiness was the same.', 0, 'nod'),
  ] },
  { id: 'c_appu_group', type: 'casual', topic: 'photos', roles: { A: ['appu'], B: ['anu', 'rahul'] }, steps: [
    L('A', 'ഒരു ദിവസം ഞാനും ബാംഗ്ലൂർ പോകും, ആ ഫോട്ടോയിലെ പോലെ.', "One day I'm going to Bengaluru too, like in that photo.", 0, 'groupPhoto'),
    L('B', 'ഡിസൈൻ പഠിക്കാനോ?', 'To study design?'),
    L('A', 'ആദ്യം ചായ ഉണ്ടാക്കാൻ പഠിക്ക് എന്നാ ചേട്ടൻ പറയുന്നത്.', 'The boss says I should learn to make tea first.', 0, 'laugh'),
  ] },
  { id: 'p_photo_look', type: 'player', topic: 'photos', roles: { A: ['vasu', 'leela', 'mathai', 'shaji'] }, once: 'ever', weight: 3, when: (c) => !c.present('arjun'), steps: [
    { ask: 'A', ml: '{P}, നിന്റെ മുതലാളി എപ്പോഴാ ഇങ്ങോട്ട് വരുന്നത്? ഫോട്ടോയിൽ മാത്രമേ കാണാറുള്ളൂ.', en: '{Pen}, when does your muthalali ever come by? We only see him in that photo.', choices: [
      { ml: 'അദ്ദേഹം തിരുവനന്തപുരത്ത് തിരക്കിലാ.', en: "He's busy in Thiruvananthapuram.", reply: [L('A', 'തലസ്ഥാനത്തെ വലിയ ആളായി. കട നിന്റെ കയ്യിൽ ഭദ്രം.', "A big man in the capital now. The shop's safe in your hands.", 0, 'photo')] },
      { ml: 'കണക്ക് നോക്കാൻ മാത്രം വരും.', en: 'Only when the accounts need checking.', fav: { A: 1 }, reply: [L('A', 'എല്ലാ മുതലാളിമാരും അങ്ങനെയാ.', 'All owners are like that.', 0, 'laugh')] },
      { ml: 'ചുമരിൽ നിന്ന് എല്ലാം കാണുന്നുണ്ട്.', en: "He's watching everything from the wall.", reply: [L('A', 'എന്നാൽ ചായ നന്നായി അടിച്ചോ!', 'Then pour that tea properly!', 0, 'laugh')] },
    ] },
  ] },
  { id: 'p_group_photo', type: 'player', topic: 'photos', roles: { A: ['leela', 'vasu', 'anu', 'rahul'] }, once: 'ever', weight: 3, steps: [
    { ask: 'A', ml: '{P}, ആ ബാംഗ്ലൂർ ഫോട്ടോയിൽ നിന്റെ മുതലാളിയുമുണ്ടോ?', en: '{Pen}, is your muthalali in that Bengaluru photo?', choices: [
      { ml: 'ഉണ്ട്, കണ്ടുപിടിക്ക്!', en: 'He is. Find him!', reply: [L('A', 'ആ നടുക്ക് ഇരിക്കുന്നത്...? ഹഹ, എനിക്കറിയില്ല.', 'The one in the middle...? Haha, no idea.', 0, 'groupPhoto')] },
      { ml: 'ബാംഗ്ലൂർ പോയപ്പോഴുള്ള ഓർമ്മയാ.', en: "It's from his trip to Bengaluru.", reply: [L('A', 'നല്ല ഓർമ്മ. എല്ലാവരുടെയും മുഖത്ത് ചിരി.', "A lovely one. Everyone's smiling.", 0, 'groupPhoto')] },
      { ml: 'അത് കടയുടെ ഐശ്വര്യം.', en: 'It brings the shop luck.', reply: [L('A', 'അഞ്ഞൂറാനും ഈ പിള്ളേരും, നല്ല കൂട്ട്!', 'Anjooran and these kids, quite the company!', 0, 'laugh')] },
    ] },
  ] },

  // ───────────── Arjun, the owner (only when he's dropped in) ─────────────
  { id: 'c_arjun_bus', type: 'casual', topic: 'arjun', roles: { A: ['rajan', 'shaji', 'kunjappan'], B: ['arjun'] }, steps: [
    L('A', 'തിരുവനന്തപുരത്ത് നിന്ന് ബസിലാണോ വന്നത്?', 'Came all the way from Thiruvananthapuram by bus?'),
    L('B', 'ആ. നാല് മണിക്കൂർ. മൂന്ന് ഐഡിയ കിട്ടി, രണ്ടെണ്ണം മറന്നു.', 'Yeah. Four hours. Got three ideas, forgot two.'),
    L('A', 'ബാക്കി ഒരെണ്ണം?', 'And the third?'),
    L('B', 'ബസിലെ സീറ്റിന്റെ ഡിസൈനെപ്പറ്റി. ആർക്കും വേണ്ടാത്ത ഒന്ന്.', 'About the bus seats. Something nobody needs.', 0, 'laugh'),
  ] },
  { id: 'c_arjun_board', type: 'casual', topic: 'arjun', roles: { A: ['arjun'], B: ['vasu', 'mathai', 'sreedharan', 'leela', 'babu', 'shaji'] }, weight: 0.7, steps: [
    L('A', 'ആ ബോർഡിലെ letter spacing ഇപ്പോഴും എന്നെ അലട്ടുന്നുണ്ട്.', 'The letter spacing on that board still bothers me.', 0, 'lookOther'),
    L('B', 'അതിന് എന്താ കുഴപ്പം? വായിക്കാൻ പറ്റുന്നുണ്ടല്ലോ.', "What's wrong with it? I can read it fine."),
    L('A', 'അതാണ് പ്രശ്നം. ആർക്കും ഒരു കുഴപ്പവും തോന്നുന്നില്ല. എനിക്ക് മാത്രം.', "That's the problem. Nobody minds. Only me."),
    L('B', 'എന്നാൽ നീ അത് നോക്കാതിരുന്നാൽ പോരേ?', "Then can't you just not look at it?", 0, 'laugh'),
  ] },
  { id: 'c_arjun_film', type: 'casual', topic: 'arjun', roles: { A: ['rahul', 'anu', 'shaji', 'kunjappan'], B: ['arjun'] }, steps: [
    L('A', 'ആ പുതിയ പടം കണ്ടോ?', 'Seen the new film?'),
    L('B', 'കണ്ടു. Cinematography നന്നായിരുന്നു. കഥ... cinematography നന്നായിരുന്നു.', 'I did. The cinematography was good. The story... the cinematography was good.'),
    L('A', 'അത്രയ്ക്ക് മോശമാണോ?', 'That bad?', 0, 'laugh'),
    L('B', 'ഞാൻ ഒന്നും പറഞ്ഞില്ലല്ലോ.', "I didn't say anything."),
  ] },
  { id: 'c_arjun_game', type: 'casual', topic: 'arjun', roles: { A: ['rahul', 'anu'], B: ['arjun'] }, steps: [
    L('A', 'ചേട്ടൻ ഇപ്പോഴും games കളിക്കാറുണ്ടോ?', 'Do you still play games, chetta?'),
    L('B', 'കളിക്കുന്നതിനേക്കാൾ കൂടുതൽ, ഒരെണ്ണം ഉണ്ടാക്കിയാലോ എന്ന് ആലോചിക്കും.', 'Less playing, more thinking about making one.'),
    L('A', 'എന്തിനെപ്പറ്റി?', 'About what?'),
    L('B', 'ഒരു ചായക്കട. ആര് കളിക്കാനാ, അല്ലേ?', 'A tea shop. Who would play that, right?', 0, 'laugh'),
  ] },
  { id: 'c_arjun_vasu', type: 'casual', topic: 'arjun', roles: { A: ['vasu'], B: ['arjun'] }, steps: [
    L('A', 'അർജുനേ, നിനക്ക് ഇപ്പോ എന്താ ജോലി? ആളുകൾ ചോദിക്കുമ്പോൾ ഞാൻ എന്ത് പറയണം?', 'Arjun, what is your job these days? What do I tell people who ask?'),
    L('B', 'Designer എന്ന് പറഞ്ഞോ, മാഷേ.', 'Just say designer, Mash.'),
    L('A', 'എന്ത് ഡിസൈൻ?', 'Designing what?'),
    L('B', '...എല്ലാം. അതാ പ്രശ്നം.', '...Everything. That is the problem.', 0, 'nod'),
    L('A', 'ഹഹ. ഞങ്ങളുടെ കാലത്ത് ഒരാൾക്ക് ഒരു പണി. നിനക്ക് പത്ത്.', 'Haha. In our time a man had one job. You have ten.', 0, 'laugh'),
  ] },
  { id: 'c_arjun_leela', type: 'casual', topic: 'arjun', roles: { A: ['leela'], B: ['arjun'] }, steps: [
    L('A', 'മോനേ, എപ്പോഴും ആ ഫോണിൽ തന്നെയാണല്ലോ. കണ്ണ് പോകും.', "Mone, always on that phone. You'll ruin your eyes."),
    L('B', 'ഫോണിൽ അല്ല ചേച്ചീ, ജോലിയിലാ.', "I'm not on the phone, chechi. I'm working."),
    L('A', 'ഫോണിൽ ജോലിയോ? ഞങ്ങളുടെ കാലത്ത്...', 'Work, on a phone? In our day...'),
    L('B', '...ജോലി വയലിലായിരുന്നു. അറിയാം ചേച്ചീ.', '...work was out in the fields. I know, chechi.', 0, 'laugh'),
  ] },
  { id: 't_shaji_arjun', type: 'tease', topic: 'arjun', roles: { A: ['shaji', 'mathai'], B: ['arjun'] }, steps: [
    L('A', 'മുതലാളി വന്നല്ലോ! ഇന്ന് ചായക്ക് വില കൂടുമോ?', "The muthalali's here! Is tea going up today?", 0, 'laugh'),
    L('B', 'വില കൂട്ടണമെങ്കിൽ ഒരു presentation വേണം. അതിന് എനിക്ക് മടിയാ.', "Raising prices needs a presentation. I can't be bothered."),
    L('A', 'ഹഹ, അത് നന്നായി. മടി കാരണം ചായ ലാഭം.', 'Haha, good. Cheap tea, thanks to laziness.', 0, 'laugh'),
  ] },
  { id: 'c_arjun_cricket', type: 'casual', topic: 'arjun', roles: { A: ['kunjappan'], B: ['arjun'] }, steps: [
    L('A', 'ഇന്നലത്തെ കളി കണ്ടോ?', "Did you watch yesterday's match?"),
    L('B', 'Highlights കണ്ടു. മുഴുവൻ കാണാനുള്ള ക്ഷമ ഇല്ല.', 'Watched the highlights. No patience for the whole thing.'),
    L('A', 'അതെന്ത് ആരാധകനാ!', 'What kind of fan is that!', 1, 'gesture'),
    L('B', 'ഞാൻ ആരാധകനാണെന്ന് പറഞ്ഞിട്ടില്ലല്ലോ.', 'I never said I was a fan.'),
  ] },
  { id: 'c_arjun_rain', type: 'casual', topic: 'arjun', roles: { A: ['arjun'], B: '*' }, when: (c) => c.raining, steps: [
    L('A', 'ഈ മഴയുടെ ശബ്ദം റെക്കോർഡ് ചെയ്യണം. ഏതെങ്കിലും പ്രോജക്റ്റിന് ഉപകരിക്കും.', "I should record this rain. It'll be useful for some project."),
    L('B', 'ഏത് പ്രോജക്റ്റ്?', 'Which project?'),
    L('A', 'ഇതുവരെ തുടങ്ങിയിട്ടില്ലാത്ത ഒന്ന്.', "One I haven't started yet."),
  ] },
  { id: 'c_arjun_tea', type: 'casual', topic: 'arjun', roles: { A: ['arjun'], B: '*' }, steps: [
    L('A', 'തിരുവനന്തപുരത്ത് കഫേകളിൽ നൂറ്റമ്പത് രൂപയുടെ ചായ. ഇതിന്റെ പകുതി രുചിയില്ല.', 'In the city cafés, a hundred and fifty rupees for tea. Not half as good as this.'),
    L('B', 'എന്നാൽ ഇവിടെയും വില കൂട്ടിക്കോ.', 'Then put the price up here too.', 0, 'laugh'),
    L('A', 'ഇല്ല. അപ്പോ ഇതും ഒരു കഫേ ആവും. പിന്നെ എനിക്ക് പോകാൻ ഒരിടമില്ല.', "No. Then this becomes a café too, and I'll have nowhere to go."),
  ] },
  { id: 'c_arjun_shades', type: 'casual', topic: 'arjun', roles: { A: ['shaji', 'anu', 'rahul', 'babu'], B: ['arjun'] }, steps: [
    L('A', 'ആ ഫോട്ടോയിലെ കൂളിംഗ് ഗ്ലാസ് ഇപ്പോ എവിടെ?', 'Where are the sunglasses from that photo?', 0, 'photo'),
    L('B', 'അത് ഒരു phase ആയിരുന്നു. നമ്മൾ അതിനെപ്പറ്റി സംസാരിക്കില്ല.', 'That was a phase. We do not talk about it.'),
  ] },
  { id: 'c_arjun_config', type: 'casual', topic: 'arjun', roles: { A: ['anu', 'rahul', 'appu'], B: ['arjun'] }, steps: [
    L('A', 'ആ ബാംഗ്ലൂർ ഫോട്ടോയിൽ ചേട്ടൻ എവിടെയാ?', 'Where are you in that Bengaluru photo, chetta?', 0, 'groupPhoto'),
    L('B', 'കണ്ടുപിടിക്ക്. Hint: ചിരിക്കുന്നവരുടെ കൂട്ടത്തിലുണ്ട്.', "Find me. Hint: I'm one of the ones smiling."),
    L('A', 'എല്ലാവരും ചിരിക്കുന്നുണ്ടല്ലോ!', 'Everyone is smiling!'),
    L('B', 'അതാണ് Config. രണ്ട് ദിവസം, ഒരു വർഷത്തെ ഐഡിയകൾ.', "That's Config for you. Two days, a year's worth of ideas."),
  ] },
  { id: 'c_arjun_appu', type: 'casual', topic: 'arjun', roles: { A: ['appu'], B: ['arjun'] }, steps: [
    L('A', 'ചേട്ടാ, ഇന്നലെ പറഞ്ഞ ആ ഐഡിയ എന്തായി?', 'Chetta, what happened to that idea you mentioned yesterday?'),
    L('B', 'ഏത്? ഇന്നലെ ഏഴെണ്ണം ഉണ്ടായിരുന്നു.', 'Which one? There were seven yesterday.'),
    L('A', 'ആ ആപ്പ്.', 'The app.'),
    L('B', 'അത് ഇപ്പോ ഒരു animation ആയി. നാളെ ചിലപ്പോൾ ഒരു t-shirt ആവും.', "It's an animation now. Tomorrow it might be a t-shirt.", 0, 'laugh'),
  ] },
  { id: 'c_arjun_quiet', type: 'casual', topic: 'arjun', roles: { A: ['sreedharan'], B: ['arjun'] }, steps: [
    L('A', 'ഹും.', 'Hm.', 0, 'nod'),
    L('B', 'ഹും.', 'Hm.', 0, 'nod'),
    L('A', 'നല്ല ചായ.', 'Good tea.'),
    L('B', 'ആ.', 'Yeah.'),
  ] },
  { id: 'p_arjun_sales', type: 'player', topic: 'arjun', roles: { A: ['arjun'] }, once: 'day', weight: 3, steps: [
    { ask: 'A', ml: '{P}, എങ്ങനെയുണ്ട് കച്ചവടം?', en: "{Pen}, how's business?", choices: [
      { ml: 'നന്നായി പോകുന്നു.', en: "It's going well.", fav: { A: 1 }, reply: [L('A', 'നല്ലത്. ഞാൻ അതൊരു graph ആക്കി നോക്കട്ടെ... അല്ലെങ്കിൽ വേണ്ട, നീ പറഞ്ഞത് വിശ്വസിക്കാം.', "Good. Let me make a graph of it... actually no, I'll take your word for it.")] },
      { ml: 'മഴ കാരണം കുറച്ച് കുറവാ.', en: "A bit slow, because of the rain.", reply: [L('A', 'മഴയെ കുറ്റം പറഞ്ഞാൽ മതി. മഴ പരാതി പറയില്ലല്ലോ.', "Blame the rain. The rain won't complain.", 0, 'laugh')] },
      { ml: 'മുതലാളി വന്നപ്പോ കൂടി.', en: 'It picked up when you walked in.', reply: [L('A', 'Flattery. Noted. ശമ്പളം കൂടില്ല.', 'Flattery. Noted. Your salary is not going up.', 0, 'laugh')] },
    ], timeout: [L('A', 'തിരക്കാണല്ലേ. അതുതന്നെ ഉത്തരം.', "Busy, huh. That's an answer in itself.")] },
  ] },
  { id: 'p_arjun_sign', type: 'player', topic: 'arjun', roles: { A: ['arjun'] }, once: 'ever', weight: 2, steps: [
    { ask: 'A', ml: '{P}, ബോർഡിന്റെ നിറം ഒന്ന് മാറ്റിയാലോ? പച്ചയ്ക്ക് പകരം... അല്ലെങ്കിൽ വേണ്ട. അല്ലെങ്കിൽ...', en: '{Pen}, should we change the board\'s colour? Instead of the green... no, never mind. Or maybe...', choices: [
      { ml: 'മാറ്റണ്ട, ഇത് നല്ലതാ.', en: "Leave it, it's good.", reply: [L('A', 'ശരി. ഞാൻ ഒരു മൂന്ന് ദിവസം കൂടി ആലോചിക്കട്ടെ.', 'Okay. Let me think about it for three more days.')] },
      { ml: 'ചുവപ്പ് ആക്കിയാലോ?', en: 'How about red?', reply: [L('A', 'ചുവപ്പ്... ചായക്കടയ്ക്ക് ചുവപ്പ്... ഹ്മ്. Interesting. ഒരു moodboard ഉണ്ടാക്കണം.', 'Red... a red tea shop... hmm. Interesting. I need a moodboard.')] },
      { ml: 'മുതലാളി overthink ചെയ്യുകയാ.', en: "You're overthinking it.", fav: { A: 1 }, reply: [L('A', 'ഞാനോ? Overthinking-ഓ? ...ശരിയാ.', 'Me? Overthinking? ...Fair.', 0, 'laugh')] },
    ] },
  ] },
  { id: 'p_arjun_idea', type: 'player', topic: 'arjun', roles: { A: ['arjun'] }, once: 'day', weight: 2, steps: [
    { ask: 'A', ml: '{P}, ഒരു ഐഡിയ. ഓരോ ചായഗ്ലാസിലും ഒരു QR code. ഓരോ ഗ്ലാസിനും ഒരു കഥ.', en: '{Pen}, an idea. A QR code on every tea glass. Every glass gets a story.', choices: [
      { ml: 'അത് കൊള്ളാം!', en: "That's good!", reply: [L('A', 'അല്ലേ? ...നാളെ ആകുമ്പോഴേക്കും എനിക്ക് തന്നെ ബോറടിക്കും.', "Right? ...By tomorrow I'll be bored of it myself.")] },
      { ml: 'ഗ്ലാസ് കഴുകുമ്പോൾ QR പോവില്ലേ?', en: "Won't the QR wash off?", fav: { A: 1 }, reply: [L('A', '...അതാണ് എന്റെ എല്ലാ ഐഡിയകളുടെയും പ്രശ്നം. Reality.', '...That is the problem with all my ideas. Reality.', 0, 'laugh')] },
      { ml: 'ആദ്യം ഗ്ലാസ് പൊട്ടാതെ നോക്കാം.', en: "Let's first stop the glasses from breaking.", reply: [L('A', 'Fair point. Priorities.', 'Fair point. Priorities.', 0, 'nod')] },
    ] },
  ] },

  // ───────────── addressing the player ─────────────
  { id: 'p_hometown', type: 'player', topic: 'player', roles: { A: ['shaji', 'leela', 'babu', 'vasu'] }, once: 'ever', when: (c) => !c.flag('home'), weight: 5, steps: [
    { ask: 'A', ml: '{P}, നീ ഏത് നാട്ടുകാരനാ?', en: '{Pen}, where are you from?', choices: [
      { ml: 'കോട്ടയം.', en: 'Kottayam.', set: { home: 'kottayam' }, reply: [L('A', 'ആഹാ, കോട്ടയംകാരനാണോ! അതാ ചായക്ക് ഇത്ര രുചി.', "Ah, from Kottayam! That's why the tea is so good.")] },
      { ml: 'തൃശ്ശൂർ.', en: 'Thrissur.', set: { home: 'thrissur' }, reply: [L('A', 'തൃശ്ശൂരോ! പൂരത്തിന് പോകാറുണ്ടോ?', 'Thrissur! Do you go for Pooram?')] },
      { ml: 'കോഴിക്കോട്.', en: 'Kozhikode.', set: { home: 'kozhikode' }, reply: [L('A', 'കോഴിക്കോട്ടുകാരൻ ഇവിടെ ചായക്കട നടത്തുന്നോ! ഹൽവ കൊണ്ടുവരണം, കേട്ടോ.', 'Someone from Kozhikode running a tea shop here! Bring us halwa, okay?', 0, 'laugh')] },
      { ml: 'ഇവിടെത്തന്നെ.', en: 'Right here.', set: { home: 'here' }, reply: [L('A', 'ഓ, നമ്മുടെ നാട്ടുകാരൻ തന്നെ. എന്നിട്ടാണോ ഞാൻ ചോദിച്ചത്!', 'Oh, one of us. And here I am asking!', 0, 'laugh')] },
    ], timeout: [L('A', 'പറയാൻ ഇഷ്ടമില്ലേ? ശരി, ശരി.', "Don't want to say? Fine, fine.")] },
  ] },
  { id: 'p_hometown_follow', type: 'player', topic: 'player', roles: { A: ['shaji', 'leela', 'babu', 'vasu'] }, once: 'ever', weight: 6,
    when: (c) => !!c.flag('home') && c.flag('home') !== 'here' && c.day >= 2, steps: [
    { ask: 'A', ml: '{P}, കഴിഞ്ഞ ദിവസം {homeTo} പോയില്ലേ?', en: "{Pen}, didn't you go to {home} the other day?", choices: [
      { ml: 'പോയി, അമ്മയെ കാണാൻ.', en: 'Yes, to see my mother.', reply: [L('A', 'നല്ലത്. അമ്മയ്ക്ക് സുഖമല്ലേ?', 'Good. Is she keeping well?'), L('A', 'അടുത്ത തവണ എനിക്ക് അവിടുന്ന് എന്തെങ്കിലും കൊണ്ടുവാ.', 'Next time bring me something from there.')] },
      { ml: 'ഇല്ല, സമയം കിട്ടിയില്ല.', en: "No, didn't get the time.", reply: [L('A', 'ഈ കട നിന്നെ വിടില്ല, അല്ലേ.', "This shop won't let you go, huh.")] },
      { ml: 'നിങ്ങൾ എങ്ങനെ അറിഞ്ഞു?', en: 'How do you know that?', reply: [L('A', 'ഈ നാട്ടിൽ എല്ലാവർക്കും എല്ലാം അറിയാം.', 'In this place, everyone knows everything.', 0, 'laugh')] },
    ] },
  ] },
  { id: 'p_match', type: 'player', topic: 'cricket', roles: { A: ['kunjappan', 'rahul'], B: '*' }, once: 'day', weight: 3, steps: [
    { ask: 'A', ml: '{P}, നീ ഇന്നലെ കളി കണ്ടോ?', en: "{Pen}, did you watch yesterday's match?", choices: [
      { ml: 'കണ്ടു.', en: 'I did.', setToday: { match: 'saw' }, fav: { A: 1 }, reply: [L('A', 'കണ്ടല്ലോ! എന്തൊരു ഫിനിഷ്!', 'You saw it! What a finish!', 0, 'gesture')] },
      { ml: 'ഞാൻ കണ്ടില്ല.', en: "I didn't.", reply: [L('A', 'അയ്യോ! നീ എന്ത് മനുഷ്യനാ?', 'Ayyo! What kind of person are you?')] },
      { ml: 'നന്നായിരുന്നു.', en: 'It was good.', fav: { A: 1 }, reply: [L('A', 'അതാണ്! ഇവന് കളി അറിയാം.', 'That\'s it! This one knows the game.')] },
      { ml: 'അതത്ര പോരാ.', en: "It wasn't all that.", fav: { A: -1 }, set: { match_opinion: 'bad' }, reply: [L('A', 'പോരെന്നോ? നീയും മത്തായിയുടെ ആളാണോ?', "Not all that? Are you on Mathai's side too?", 1),
        { if: (c) => c.present('mathai'), then: [L('B', 'അവൻ പറഞ്ഞതാ ശരി!', "He's right!", 0, 'laugh')] }] },
    ], timeout: [L('A', 'ഓ, നീ തിരക്കിലാ. ശരി.', "Oh, you're busy. Okay.")] },
  ] },
  { id: 'p_rain_guess', type: 'player', topic: 'weather', roles: { A: ['shaji', 'mathai', 'vasu', 'babu', 'leela'] }, once: 'day', weight: 3, when: (c) => c.hour < 15.5 && !c.raining, steps: [
    { ask: 'A', ml: 'ഇന്ന് മഴ വരുമെന്ന് തോന്നുന്നുണ്ടോ?', en: 'Think it will rain today?', choices: [
      { ml: 'വരും, ഉറപ്പ്.', en: "It will, for sure.", setToday: { rainGuess: 'yes' }, reply: [L('A', 'ആകാശം കണ്ടിട്ട് എനിക്കും അങ്ങനെ തോന്നുന്നു.', 'Looking at the sky, I think so too.')] },
      { ml: 'ഇല്ല, തോന്നുന്നില്ല.', en: "No, I don't think so.", setToday: { rainGuess: 'no' }, reply: [L('A', 'നോക്കാം. ഞാൻ ഓർത്തുവെക്കും, കേട്ടോ.', "We'll see. I'll remember you said that.")] },
      { ml: 'ആർക്കറിയാം, ഇത് കേരളമല്ലേ.', en: "Who knows — it's Kerala.", reply: [L('A', 'അത് ശരി.', 'True enough.', 0, 'laugh')] },
    ] },
  ] },
  { id: 'p_rain_result', type: 'player', topic: 'weather', roles: { A: ['shaji', 'mathai', 'vasu', 'babu', 'leela', 'kunjappan', 'anu', 'rahul'] }, once: 'day', weight: 8, when: (c) => c.raining && !!c.today('rainGuess'), steps: [
    { if: (c) => c.today('rainGuess') === 'no', then: [L('A', 'മഴ വരില്ലെന്ന് പറഞ്ഞ ആൾ എവിടെ? ഹഹ!', "Where's the one who said it won't rain? Haha!", 0, 'laugh')],
      else: [L('A', '{P} പറഞ്ഞത് ശരിയായല്ലോ! മഴ വന്നു.', '{Pen} was right! The rain came.', 0, 'lookP')] },
  ] },
  { id: 'p_road', type: 'player', topic: 'roads', roles: { A: ['vasu', 'babu'] }, once: 'day', weight: 2, steps: [
    { ask: 'A', ml: '{P}, ഈ റോഡ് എന്ന് ശരിയാകും?', en: '{Pen}, when will this road ever be fixed?', choices: [
      { ml: 'ഇലക്ഷന് മുമ്പ് ശരിയാകും.', en: 'Just before the election.', reply: [L('A', 'ഹഹ, അത് കൊള്ളാം. അത് സത്യവുമാ.', "Haha, good one. And true.", 0, 'laugh')] },
      { ml: 'ഒരിക്കലും ശരിയാവില്ല.', en: 'Never.', reply: [L('A', 'അങ്ങനെ നിരാശപ്പെടല്ലേ.', "Don't lose hope like that.")] },
      { ml: 'ഫണ്ട് അനുവദിച്ചെന്ന് പത്രത്തിൽ കണ്ടു.', en: 'The paper said funds were sanctioned.', show: (c) => c.readPaperToday, fav: { A: 1 }, reply: [L('A', 'ആഹാ, നീയും പത്രം വായിക്കുമല്ലേ! സന്തോഷം.', 'Ah, you read the paper too! Good to see.')] },
    ] },
  ] },
  { id: 'p_paper', type: 'player', topic: 'news', roles: { A: ['vasu'] }, once: 'day', weight: 3, steps: [
    { ask: 'A', ml: '{P}, ഇന്നത്തെ പത്രം കണ്ടോ?', en: "{Pen}, seen today's paper?", choices: [
      { ml: 'കണ്ടു.', en: 'Yes.', reply: [{ if: (c) => c.readPaperToday, then: [L('A', 'റോഡ് പണി വീണ്ടും നീളുമെന്ന്. നമ്മുടെ റോഡ് തന്നെയാവും.', "Road work delayed again, it says. Must be ours.")],
        else: [L('A', 'എന്നിട്ട് ഒന്നും പറയാനില്ലേ? വായിക്കാതെ കണ്ടെന്ന് പറയല്ലേ, മോനേ.', "And nothing to say? Don't claim you read it when you didn't, mone.", 0, 'laugh')] }] },
      { ml: 'ഇല്ല, തിരക്കായിരുന്നു.', en: "No, I've been busy.", reply: [L('A', 'സമയം കിട്ടുമ്പോൾ നോക്ക്. ലോകം അറിയണ്ടേ.', 'Look when you get time. One should know the world.')] },
    ] },
  ] },
  { id: 'p_movie', type: 'player', topic: 'movies', roles: { A: ['anu', 'rahul'], B: ['rahul', 'anu'] }, once: 'day', weight: 3, steps: [
    { ask: 'A', ml: 'ചേട്ടാ, "മഴത്തുള്ളി" കണ്ടോ?', en: 'Chetta, seen "Mazhathulli"?', choices: [
      { ml: 'കണ്ടു, കൊള്ളാം.', en: 'Yes, it was good.', reply: [L('A', 'ഞാൻ പറഞ്ഞില്ലേ!', 'Told you!', 0, 'gesture'), L('B', 'ചേട്ടന് ടേസ്റ്റില്ല.', "Chetta has no taste.", 0, 'laugh')] },
      { ml: 'കണ്ടില്ല.', en: "Haven't seen it.", reply: [L('A', 'കാണണം. ക്ലൈമാക്സ് പൊളിയാ.', 'You must. The climax is brilliant.')] },
      { ml: 'സിനിമ കാണാൻ സമയമെവിടെ?', en: 'Where do I have time for films?', reply: [L('B', 'കട അടച്ചിട്ട് സെക്കൻഡ് ഷോയ്ക്ക് പോ ചേട്ടാ!', 'Close up and go for the second show, chetta!')] },
    ] },
  ] },
  { id: 'p_opinion', type: 'player', topic: 'cricket', roles: { A: ['kunjappan'], B: ['mathai'] }, once: 'day', weight: 3, steps: [
    L('A', 'ഇവനോട് ചോദിക്കാം.', "Let's ask him.", 0, 'lookP'),
    { ask: 'A', ml: '{P}, നീ പറ. ക്രിക്കറ്റോ ഫുട്ബോളോ?', en: '{Pen}, you tell us. Cricket or football?', choices: [
      { ml: 'ക്രിക്കറ്റ്.', en: 'Cricket.', set: { sided: 'kunjappan' }, fav: { A: 1, B: -1 }, reply: [L('A', 'കണ്ടോ! അവന് വിവരമുണ്ട്.', 'See! He has sense.', 0, 'gesture'), L('B', 'നീയും അവന്റെ കൂടെയാണോ?', "You're with him too?", 1)] },
      { ml: 'ഫുട്ബോൾ.', en: 'Football.', set: { sided: 'mathai' }, fav: { A: -1, B: 1 }, reply: [L('B', 'അതാണ്! ഇവൻ നമ്മുടെ ആള്.', "That's it! He's one of us.", 0, 'laugh'), L('A', 'ഹും. ഇവന്റെ ചായയ്ക്ക് ഇനി മധുരം കുറവാ.', 'Hmph. His tea will be less sweet from now on.', 1)] },
      { ml: 'രണ്ടും ഇഷ്ടമാ.', en: 'I like both.', reply: [L('A', 'ഒന്ന് പറ!', 'Pick one!'), L('B', 'രാഷ്ട്രീയക്കാരനാവാൻ പറ്റിയ ആള്.', 'Born to be a politician.', 0, 'laugh')] },
      { ml: 'എനിക്ക് കബഡിയാ ഇഷ്ടം.', en: 'I prefer kabaddi.', reply: [L('A', 'ഹഹഹ!', 'Hahaha!', 0, 'laugh'), L('B', 'ഇവനെക്കൊണ്ട് തോറ്റു.', "We're no match for this one.", 0, 'laugh')] },
    ], timeout: [L('B', 'അവൻ മിണ്ടില്ല. ബുദ്ധിമാൻ.', "He won't say. Smart man.")] },
  ] },
  { id: 'p_sided_followup', type: 'player', topic: 'memory', roles: { A: ['mathai', 'kunjappan'] }, once: 'day', weight: 6, when: (c) => !!c.flag('sided') && c.flag('sided') !== c.roleId('A') && c.day >= 2, steps: [
    { ask: 'A', ml: 'കഴിഞ്ഞ തവണ നീ മറ്റേ ആളുടെ ഭാഗത്തായിരുന്നല്ലോ. ഇന്ന് ആരുടെ കൂടെയാ?', en: 'Last time you took the other fellow\'s side. Whose side are you on today?', choices: [
      { ml: 'ഞാൻ ആരുടെയും ഭാഗത്തില്ല.', en: "I'm on nobody's side.", set: { sided: '' }, reply: [L('A', 'ബുദ്ധിമാൻ. കച്ചവടക്കാരന് അതാ നല്ലത്.', 'Wise. Best for a shopkeeper.')] },
      { ml: 'നിങ്ങളുടെ കൂടെ.', en: 'Yours.', fav: { A: 1 }, effect: 'sideWithA', reply: [L('A', 'അങ്ങനെ വരട്ടെ!', "That's more like it!", 0, 'laugh')] },
    ] },
  ] },
  { id: 'p_leela_gossip', type: 'player', topic: 'gossip', roles: { A: ['leela'] }, once: 'day', weight: 5, when: (c) => !c.flag('gossip1'), steps: [
    { ask: 'A', ml: 'അറിഞ്ഞോ? തെക്കേലെ വീട്ടിലെ പയ്യന് ഗൾഫിൽ ജോലി കിട്ടി.', en: 'Heard? The boy from the house down south got a job in the Gulf.', choices: [
      { ml: 'ആണോ? നല്ല കാര്യം.', en: "Really? That's good.", set: { gossip1: 'good' }, reply: [L('A', 'ഉം. പക്ഷേ ശമ്പളം അത്ര പോരാന്നാ കേട്ടത്.', "Mm. But I hear the salary isn't great.")] },
      { ml: 'ആരു പറഞ്ഞു?', en: 'Who told you?', set: { gossip1: 'who' }, reply: [L('A', 'ആരും പറഞ്ഞില്ല. എനിക്ക് അറിയാം.', 'Nobody told me. I just know.')] },
      { ml: 'എനിക്ക് ഇതൊന്നും അറിയണ്ട, ചേച്ചി.', en: "I don't need to know all this, chechi.", set: { gossip1: 'no' }, fav: { A: -1 }, reply: [L('A', 'ഓ, വലിയ ആള്. നാളെ നീ തന്നെ ചോദിക്കും.', "Oh, too grand for it. Tomorrow you'll be the one asking.")] },
    ] },
  ] },
  { id: 'p_leela_gossip2', type: 'player', topic: 'gossip', roles: { A: ['leela'] }, once: 'ever', weight: 7, when: (c) => !!c.flag('gossip1') && c.day >= 2, steps: [
    L('A', '{P}, ആ ഗൾഫ് പയ്യന്റെ കാര്യം ഓർമ്മയുണ്ടോ?', '{Pen}, remember that Gulf boy?'),
    { ask: 'A', ml: 'അവൻ തിരിച്ചു വന്നു! ഒരാഴ്ച കൊണ്ട്!', en: 'He came back! Within a week!', choices: [
      { ml: 'അയ്യോ, എന്തുപറ്റി?', en: 'Oh no, what happened?', reply: [L('A', 'ചൂട് സഹിക്കാൻ പറ്റിയില്ലെന്ന്. ഇവിടത്തെ ഉഷ്ണം പോലും സഹിക്കാത്തവനാ.', "Couldn't bear the heat, he says. This one can't even take our summer.", 0, 'laugh')] },
      { ml: 'ചേച്ചി ഇതൊക്കെ എങ്ങനെ അറിയുന്നു?', en: 'Chechi, how do you know all this?', reply: [L('A', 'എന്റെ വീട്ടിന്റെ മുന്നിലൂടെയാ എല്ലാവരും പോകുന്നത്.', 'Everyone passes in front of my house.')] },
    ] },
  ] },
  { id: 'p_sree_1', type: 'player', topic: 'old_days', roles: { A: ['sreedharan'] }, once: 'day', weight: 6, when: (c) => (c.flag('fam_sreedharan') ?? 0) < 2, steps: [
    L('A', 'മഴക്കാലം... പണ്ടത്തെപ്പോലെയല്ല.', 'The monsoon... it isn\'t what it used to be.'),
  ] },
  { id: 'p_sree_2', type: 'player', topic: 'old_days', roles: { A: ['sreedharan'] }, once: 'day', weight: 8, when: (c) => (c.flag('fam_sreedharan') ?? 0) >= 2 && !c.flag('sree_story1'), steps: [
    { ask: 'A', ml: 'ആ ഭിത്തിയിലെ ഫോട്ടോ കണ്ടിട്ടുണ്ടോ, മോനേ?', en: 'Have you seen the photo on that wall, mone?', choices: [
      { ml: 'ഉണ്ട്. ആരാ അത്?', en: "Yes. Who is that?", set: { sree_story1: true }, reply: [L('A', 'ഗോപാലൻ. ഈ കട തുടങ്ങിയ ആൾ.', 'Gopalan. The man who started this shop.'), L('A', 'ഞങ്ങൾ ഒരുമിച്ചാ വളർന്നത്.', 'We grew up together.')] },
      { ml: 'ഇല്ല.', en: 'No.', reply: [L('A', 'ഒന്ന് നോക്ക്. പിന്നെ പറയാം.', "Take a look. I'll tell you later.")] },
    ] },
  ] },
  { id: 'p_sree_3', type: 'player', topic: 'old_days', roles: { A: ['sreedharan'] }, once: 'ever', weight: 8, when: (c) => !!c.flag('sree_story1') && c.day >= 3, steps: [
    L('A', 'ഗോപാലൻ ഉണ്ടാക്കുന്ന ചായക്ക് ഒരു പ്രത്യേക രുചിയായിരുന്നു.', "Gopalan's tea had a taste of its own."),
    { ask: 'A', ml: '...', en: '...', choices: [
      { ml: 'എന്റെ ചായ എങ്ങനെയുണ്ട്?', en: 'And how is mine?', set: { sree_story2: true }, reply: [L('A', '...അതുപോലെ തന്നെ. ഏകദേശം.', '...Just like his. Almost.', 0, 'nod')] },
      { ml: 'അദ്ദേഹം ഇപ്പോൾ?', en: 'Where is he now?', set: { sree_story2: true }, reply: [L('A', 'പോയി. നാലഞ്ച് കൊല്ലമായി.', "Gone. Four or five years now."), L('A', 'ആ ചുമരിലെ ക്ലോക്ക് നിന്നതും അന്നുതന്നെയാ. ആരും നന്നാക്കിയില്ല.', "That clock on the wall stopped the same day. Nobody fixed it.")] },
    ] },
  ] },
  { id: 'p_sree_4', type: 'player', topic: 'old_days', roles: { A: ['sreedharan'] }, once: 'day', weight: 5, when: (c) => !!c.flag('sree_story2'), steps: [
    L('A', 'നാളെയും വരാം, മോനേ.', "I'll come again tomorrow, mone.", 0, 'nod'),
  ] },
  { id: 'p_umbrella', type: 'player', topic: 'memory', roles: { A: '*' }, once: 'day', weight: 20, when: (c) => !!c.umbrellaOwner && c.umbrellaOwner === c.roleId('A') && c.flag('umbrella_day') < c.day, steps: [
    { ask: 'A', ml: '{P}, എന്റെ കുട ഇവിടെ മറന്നുവെച്ചോ?', en: '{Pen}, did I leave my umbrella here?', choices: [
      { ml: 'ഉണ്ട്, ദാ അവിടെ തൂക്കിയിട്ടിട്ടുണ്ട്.', en: "Yes, it's hanging right there.", effect: 'returnUmbrella', fav: { A: 1 }, reply: [L('A', 'ഹാവൂ! ഈ കൊല്ലം കളയാതെ പോയ ആദ്യത്തെ കുടയാ.', "Phew! First umbrella this year I haven't lost.", 0, 'laugh')] },
      { ml: 'കണ്ടില്ലല്ലോ.', en: "Haven't seen it.", reply: [L('A', 'അയ്യോ... ശരി, പോട്ടെ.', 'Ayyo... oh well.')] },
    ] },
  ] },
  { id: 'p_counter', type: 'player', topic: 'shop', roles: { A: ['mathai', 'leela', 'kunjappan'] }, once: 'day', weight: 6, when: (c) => c.stains >= 4, steps: [
    { ask: 'A', ml: '{P}, ആ കൗണ്ടർ ഒന്ന് തുടയ്ക്കണ്ടേ?', en: "{Pen}, shouldn't that counter get a wipe?", choices: [
      { ml: 'ഇപ്പോ തുടയ്ക്കാം.', en: "I'll wipe it now.", reply: [L('A', 'ഉം.', 'Mm.')] },
      { ml: 'അത് പഴമയുടെ അടയാളമാ.', en: "That's the mark of heritage.", reply: [L('A', 'ഹഹ, പഴമ!', 'Haha, heritage!', 0, 'laugh')] },
    ] },
  ] },
  { id: 'p_rajan_quick', type: 'player', topic: 'bus_routes', roles: { A: ['rajan'] }, once: 'day', weight: 4, steps: [
    L('A', 'ഇന്ന് പത്ത് മിനിറ്റ് ലേറ്റാ. ഡ്രൈവർ ഇന്നലെ കല്യാണത്തിന് പോയതാ.', "Ten minutes late today. The driver went to a wedding last night."),
    { ask: 'A', ml: 'നീ എപ്പഴാ കട തുറന്നത്?', en: 'What time did you open up?', choices: [
      { ml: 'ഏഴ് മണിക്ക്.', en: 'Seven.', reply: [L('A', 'നമ്മളൊക്കെ നേരത്തെ എഴുന്നേൽക്കുന്നവരാ.', "We're the early risers of this world.")] },
      { ml: 'കുറച്ച് വൈകി.', en: 'A bit late.', reply: [L('A', 'ബസും കടയും ഒരുപോലെ.', 'Buses and shops — same story.', 0, 'laugh')] },
    ] },
  ] },
];
