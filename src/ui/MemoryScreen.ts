import type { Game } from '../core/Game';
import { SNACKS, SnackId, DRINKS, DrinkId } from '../data/foods';
import { NPC_BY_ID } from '../data/npcs';

/** The end-of-day postcard — a little memory, not a score screen. */
export function showMemory(game: Game, img: string, onNext: () => void) {
  const L = game.log; const day = game.save.day;
  const el = (id: string) => document.getElementById(id)!;
  (el('pcimg') as HTMLImageElement).src = img;
  el('pcday').textContent = `DAY ${String(day).padStart(2, '0')}`;
  const items: string[] = [];
  const t = L.teas;
  if (L.teaTotal) items.push(`${L.teaTotal} ${L.teaTotal === 1 ? 'tea' : 'teas'} poured${t.kattan ? ` (${t.kattan} kattan${t.kaapi ? `, ${t.kaapi} coffee` : ''})` : t.kaapi ? ` (${t.kaapi} coffee)` : ''}.`);
  else items.push('Not a single tea poured. The kettle simmered for nobody.');
  if (L.snacksServed) items.push(`${L.snacksServed} snack${L.snacksServed > 1 ? 's' : ''} handed over the counter.`);
  if (L.regulars.size) items.push(`${L.regulars.size} regular${L.regulars.size > 1 ? 's' : ''} came by.`);
  if (L.rainStart) items.push(`Rain started at ${L.rainStart}.`); else items.push('No rain today. Unusual.');
  if (L.joined) items.push(`You joined ${L.joined} conversation${L.joined > 1 ? 's' : ''}.`);
  if (L.argumentsHeard) items.push(`You heard ${L.argumentsHeard} argument${L.argumentsHeard > 1 ? 's' : ''}${L.intervened ? `, and stepped into ${L.intervened}` : ''}.`);
  if (L.umbrellaLeftBy) items.push('Someone left an umbrella behind.');
  const rm = Math.round(game.radio.minutesPlayed);
  if (rm > 5) items.push(`The radio played for ${rm >= 60 ? `${Math.floor(rm / 60)} hour${rm >= 120 ? 's' : ''}${rm % 60 > 10 ? ` ${rm % 60} min` : ''}` : `${rm} minutes`}.`);
  else items.push('The radio stayed quiet all day.');
  if (L.ate.length) items.push(`You ate ${L.ate.map((s) => SNACKS[s as SnackId]?.en.toLowerCase() ?? s).join(', ')}.`);
  if (L.drank.length && !L.ate.length) items.push(`You had a ${DRINKS[L.drank[0] as DrinkId]?.en.split(' (')[0].toLowerCase()} yourself.`);
  if (L.breaks) items.push(L.breaks === 1 ? 'You pulled the shutter down for a break.' : `You pulled the shutter down ${L.breaks} times.`);
  if (L.helperServed || L.helperWashed) items.push(`Appu served ${L.helperServed} drink${L.helperServed === 1 ? '' : 's'} and washed ${L.helperWashed} glass${L.helperWashed === 1 ? '' : 'es'}.`);
  if (L.wagePaid) items.push(`Paid Appu ₹${L.wagePaid}${L.wageRec ? ` (fair: ₹${L.wageRec})` : ''}. Savings: ₹${game.save.data.savings ?? 0}.`);
  if (L.helperQuit) items.push(L.wagePaid ? "Appu wasn't happy with his pay, so he won't be back." : "Couldn't pay Appu today, so he won't be back.");
  else if (L.takings) items.push(`₹${L.takings} into savings (now ₹${game.save.data.savings ?? 0}).`);
  if (L.paperRead) items.push('You read the paper.');
  if (L.glassesWashed > 4) items.push(`${L.glassesWashed} glasses washed.`);
  if (L.lastCustomerLeft) items.push(`The last customer left at ${L.lastCustomerLeft}.`);
  const list = el('pclist'); list.innerHTML = items.slice(0, 10).map((s) => `<li>${s}</li>`).join('');
  el('pcmoment').textContent = moment(game);
  el('memory').classList.add('show');
  el('bNextDay').onclick = onNext;
  const embedded = (() => { try { return window.self !== window.top; } catch { return true; } })();
  el('bSaveCard').hidden = embedded;
  el('bSaveCard').onclick = () => { void saveCard(img, day, items.slice(0, 10)); };
}

function moment(game: Game): string {
  const m = game.log.moments;
  const name = (id: string) => NPC_BY_ID[id]?.name ?? id;
  for (const x of m) {
    if (x.startsWith('sided:')) { const [, w, l] = x.split(':'); return `You told ${name(l)} that ${name(w)} was right. ${name(l)} won't forget that soon.`; }
    if (x.startsWith('left-angry:')) return `${name(x.split(':')[1])} walked out in a huff. He'll be back tomorrow. They always are.`;
    if (x.startsWith('calmed:')) { const [, a, b] = x.split(':'); return `${name(a)} and ${name(b)} argued about nothing. You told them to stop. Somebody laughed.`; }
    if (x.startsWith('gave:')) return `You didn't let ${name(x.split(':')[1])} pay today.`;
    if (x === 'umbrella-returned') return 'An umbrella found its way home.';
  }
  if (game.save.flag('sree_story2')) return 'Sreedharan said your tea tastes almost like Gopalan\'s.';
  if (game.log.ate.length) return 'At some point, you sat down and had something yourself.';
  return 'An ordinary day at the chaayakada.';
}

/** Load an image, or null if it isn't there. */
function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((res) => { const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); im.src = src; });
}

/** Word-wrap a line to a width; returns the lines. */
function wrap(g: CanvasRenderingContext2D, text: string, width: number): string[] {
  const out: string[] = []; let line = '';
  for (const w of text.split(' ')) {
    const t = line ? line + ' ' + w : w;
    if (g.measureText(t).width > width && line) { out.push(line); line = '  ' + w; } else line = t;
  }
  if (line) out.push(line);
  return out;
}

/**
 * The postcard as a 1600×1000 PNG. Uses the designed card (public/assets/postcard/postcard.jpg:
 * paper, tilted photo frame, title, sign-off, credits) when it's there; otherwise a plain cream card.
 */
async function saveCard(img: string, day: number, items: string[]) {
  const c = document.createElement('canvas'); c.width = 1600; c.height = 1000;
  const g = c.getContext('2d')!;
  const [photo, bg] = await Promise.all([loadImage(img), loadImage('assets/postcard/postcard.jpg')]);
  if (bg) {
    // the design's handwriting is Bright Chalk; it's only used if its file has been added
    // (public/assets/fonts/BrightChalk.woff2, used with the owner's permission for this non-commercial game). Otherwise Gochi Hand (OFL).
    const tryFont = async (family: string, url: string) => { try { document.fonts.add(await new FontFace(family, `url('${url}')`).load()); return true; } catch { return false; } };
    const chalk = await tryFont('Bright Chalk', 'assets/fonts/BrightChalk.woff2');
    if (!chalk) await tryFont('Gochi Hand', 'assets/fonts/gochihand-400-latin.woff2');
    const HAND = `${chalk ? "'Bright Chalk', " : ''}'Gochi Hand', 'Segoe Print', 'Comic Sans MS', cursive`;
    g.drawImage(bg, 0, 0, 1600, 1000);
    // the photo sits in the tilted frame: 800×600, corner at (17.92, 195.93), turned 8° anticlockwise
    if (photo) { g.save(); g.translate(17.9229, 195.927); g.rotate((-8 * Math.PI) / 180); g.drawImage(photo, 0, 0, 800, 600); g.restore(); }
    // "Day N" under the title
    g.fillStyle = '#111'; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    g.font = `64px ${HAND}`; g.fillText(`Day ${day}`, 1229, 230);
    // the day's list, inside the grey box (939, 269, 595 × 551)
    g.textAlign = 'left';
    let size = 30; let lines: string[] = [];
    for (; size >= 20; size -= 2) {
      g.font = `${size}px ${HAND}`;
      lines = items.flatMap((s) => wrap(g, '— ' + s, 595 - 44));
      if (lines.length * size * 1.45 <= 551 - 40) break;
    }
    g.fillStyle = '#1a1a1a';
    lines.forEach((l, i) => g.fillText(l, 960, 269 + 22 + size + i * size * 1.45));
  } else {
    g.fillStyle = '#f6efdc'; g.fillRect(0, 0, 1600, 1000);
    if (photo) { g.save(); g.translate(60, 70); g.rotate(0.015); g.fillStyle = '#fff'; g.fillRect(-12, -12, 824, 624); g.drawImage(photo, 0, 0, 800, 600); g.restore(); }
    g.fillStyle = '#8a2f22'; g.font = "700 96px 'Manjari', sans-serif"; g.fillText('ഒരു ചായ', 940, 160);
    g.fillStyle = '#2b2118'; g.font = '24px sans-serif'; g.fillText(`DAY ${String(day).padStart(2, '0')}`, 945, 210);
    g.font = '26px "Segoe Print", "Comic Sans MS", cursive';
    items.slice(0, 10).forEach((s, i) => g.fillText('— ' + s.slice(0, 48), 945, 280 + i * 52));
    g.fillStyle = '#8a2f22'; g.font = '700 40px sans-serif'; g.fillText('See you tomorrow.', 945, 900);
  }
  const a = document.createElement('a'); a.download = `oru-chaya-day-${day}.png`; a.href = c.toDataURL('image/png'); a.click();
}
