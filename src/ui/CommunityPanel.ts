import type { Game } from '../core/Game';
import { CommunityApi, STICKER_RULES, TEXT_RULES, WallSticker, WallMessage } from '../community/api';
import type { CommunityBoards } from '../community/CommunityBoards';
import { drawSticker, drawStickyNote, NOTE_COLORS, NOTE_SIZE, BOARD_M } from '../community/CommunityBoards';

const SITE = 'the game\'s website';
/** English letters, numbers, everyday punctuation and emoji. */
const isEnglish = (s: string) => /^[\x20-\x7E\u2018\u2019\u201C\u201D\u2026\u2013\u2014\u20B9\p{Extended_Pictographic}\u200D\uFE0F\s]*$/u.test(s);
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
function ago(t: number) {
  const s = Math.max(0, (Date.now() - t) / 1000);
  if (s < 90) return 'just now'; if (s < 3600) return `${Math.round(s / 60)} min ago`;
  if (s < 86400) return `${Math.round(s / 3600)} h ago`; const d = Math.round(s / 86400); return d === 1 ? 'yesterday' : `${d} days ago`;
}

/** The overlay for reading/writing notes and placing stickers. The world pauses while it's open. */
export class CommunityPanel {
  private el: HTMLDivElement;
  private mode: 'notes' | 'stickers' = 'notes';
  private isOpen = false;
  private redraw: (() => void) | null = null;
  private sticker: { file: Blob; img: HTMLImageElement; x: number; y: number; rot: number; size: number } | null = null;

  constructor(private game: Game, private boards: CommunityBoards) {
    this.el = document.createElement('div'); this.el.id = 'community'; this.el.className = 'cw-screen';
    this.el.setAttribute('role', 'dialog'); this.el.setAttribute('aria-modal', 'true');
    document.body.appendChild(this.el);
    // Esc closes the panel (and nothing else); runs before the game's own key handling
    window.addEventListener('keydown', (e) => {
      if (!this.isOpen) return;
      e.stopImmediatePropagation();
      if (e.key === 'Escape') { e.preventDefault(); this.close(); }
    }, true);
    this.el.addEventListener('mousedown', (e) => { if (e.target === this.el) this.close(); });
  }

  open(mode: 'notes' | 'stickers') {
    const g = this.game;
    this.mode = mode; this.isOpen = true; this.sticker = null;
    g.paused = true; g.input.enabled = false; g.input.unlock(); g.input.keys.clear();
    g.renderEnabled = false; // the scene sits blurred behind the panel; no need to keep drawing it
    this.render();
    this.el.classList.add('show');
    void this.boards.refresh().then(() => {
      if (!this.isOpen) return;
      // only refresh what's shown (keeps a half-typed note or a chosen sticker intact)
      if (this.el.querySelector('.cw-off') !== null && CommunityApi.online) { this.render(); return; }
      this.redraw?.();
    });
  }

  close() {
    if (!this.isOpen) return;
    const g = this.game;
    this.isOpen = false; this.el.classList.remove('show');
    g.paused = false; g.renderEnabled = true; g.input.enabled = true; g.input.keys.clear(); g.input.endFrame();
    if (!g.input.isTouch) g.input.lock();
  }

  private render(keepForm = false) {
    const name = (this.el.querySelector('#cwName') as HTMLInputElement | null)?.value;
    const msg = (this.el.querySelector('#cwMsg') as HTMLInputElement | null)?.value;
    const offline = CommunityApi.online === false;
    const tabs = `<div class="cw-tabs" role="tablist">
      <button role="tab" class="${this.mode === 'notes' ? 'on' : ''}" data-tab="notes">ചുമരെഴുത്ത് · Messages</button>
      <button role="tab" class="${this.mode === 'stickers' ? 'on' : ''}" data-tab="stickers">സ്റ്റിക്കർ · Stickers</button>
      ${offline ? '' : `<button class="cw-admin ${CommunityApi.isAdmin ? 'on' : ''}" id="cwAdmin">${CommunityApi.isAdmin ? '🛠 Admin on · exit' : '🛠 Admin access'}</button>`}</div>
      ${CommunityApi.isAdmin && !offline ? `<div class="cw-adminbar">🛠 Admin: drag any ${this.mode === 'notes' ? 'note' : 'sticker'} to move it. Tap one to select it, then <button id="cwRemove" disabled>Remove selected</button></div>` : ''}`;
    let body = '';
    if (this.mode === 'notes') {
      body = offline
        ? `<p class="cw-off">The message wall only works on ${SITE}, where other players' notes are stored. This copy can't reach it.</p>`
        : `<div class="cw-wall"><canvas id="cwNotes" aria-label="Message wall preview"></canvas></div>
        <p class="cw-read" id="cwRead" aria-live="polite"></p>
        <form class="cw-form cw-noteform" id="cwNoteForm">
          <input id="cwMsg" maxlength="${TEXT_RULES.message}" placeholder="Your note (in English, up to ${TEXT_RULES.message} characters)" autocomplete="off">
          <div class="cw-row cw-pick">
            <input id="cwName" maxlength="${TEXT_RULES.name}" placeholder="Name (optional)" autocomplete="nickname">
            <span class="cw-swatches" role="radiogroup" aria-label="Note colour">${NOTE_COLORS.map((c, i) => `<button type="button" role="radio" aria-label="Colour ${i + 1}" data-color="${i}" style="background:${c}"></button>`).join('')}</span>
            <span id="cwCount" class="cw-muted">0 / ${TEXT_RULES.message}</span>
          </div>
          <div class="cw-row"><span id="cwStatus" class="cw-status" role="status">Write your note, drag it where you like on the board, then Stick it.</span>
          <button class="cw-primary" id="cwSend">Stick it · ഒട്ടിക്കാം</button></div>
          <p class="cw-muted">English only. Be kind, no links or phone numbers. Notes are public. Tap a note to read it.</p>
        </form>`;
    } else {
      body = offline
        ? `<p class="cw-off">The sticker wall only works on ${SITE}, where the stickers are stored. This copy can't reach it.</p>`
        : `<div class="cw-wall"><canvas id="cwWall" aria-label="Sticker wall preview"></canvas><span class="cw-tag" id="cwTag" role="tooltip"></span></div>
        <div class="cw-row cw-pick">
          <input id="cwSName" class="cw-sname" maxlength="${TEXT_RULES.name}" placeholder="Your name" autocomplete="nickname" aria-label="Your name (shown when someone hovers over your sticker)">
          <label class="cw-file">Choose sticker (PNG)…<input type="file" id="cwFile" accept="image/png"></label>
          <label class="cw-muted">Size <select id="cwSize"><option value="0.135">13.5 cm</option><option value="0.18" selected>18 cm</option></select></label>
          <label class="cw-muted">Tilt <input type="range" id="cwRot" min="-0.5" max="0.5" step="0.02" value="0"></label>
        </div>
        <div class="cw-row"><span id="cwStatus" class="cw-status" role="status">Choose a PNG (big ones are shrunk automatically). It shows 13.5–18 cm tall on the wall. Then tap the wall to place it.</span>
        <button class="cw-primary" id="cwStick" disabled>Stick it · ഒട്ടിക്കാം</button></div>
        <p class="cw-muted">Stickers go up for everyone to see. Your name only shows when someone hovers over your sticker.</p>`;
    }
    this.el.innerHTML = `<div class="cw-card"><button class="cw-x" aria-label="Close">✕</button>${tabs}${body}<p class="cw-muted cw-esc">Esc to close</p></div>`;
    this.el.querySelector('.cw-x')!.addEventListener('click', () => this.close());
    this.el.querySelector('#cwAdmin')?.addEventListener('click', () => {
      if (CommunityApi.isAdmin) { CommunityApi.dropAdmin(); this.render(); return; }
      this.askAdmin();
    });
    this.selected = null;
    this.el.querySelectorAll<HTMLButtonElement>('[data-tab]').forEach((b) => b.addEventListener('click', () => { this.mode = b.dataset.tab as 'notes' | 'stickers'; this.sticker = null; this.render(); }));
    this.redraw = null;
    if (this.mode === 'notes' && !offline) this.wireNotes(keepForm ? name : undefined, keepForm ? msg : undefined);
    if (this.mode === 'stickers' && !offline) this.wireStickers();
  }

  /** The admin code prompt. */
  private askAdmin() {
    this.el.querySelector('.cw-confirm')?.remove();
    const box = document.createElement('div'); box.className = 'cw-confirm'; box.setAttribute('role', 'dialog');
    box.innerHTML = `<form class="cw-confirm-card"><div class="cw-confirm-icon" aria-hidden="true">🛠</div><h3>Admin access</h3>
      <p>Enter the admin code to move or remove any note or sticker.</p>
      <input type="password" id="cwCode" class="cw-sname" style="width:100%;box-sizing:border-box" placeholder="Admin code" autocomplete="current-password">
      <p class="cw-status" id="cwCodeMsg" style="min-height:1.2em;margin:6px 0"></p>
      <div class="cw-row" style="justify-content:center"><button type="button" id="cwCodeCancel">Cancel</button><button class="cw-primary">Unlock</button></div></form>`;
    this.el.appendChild(box);
    const input = box.querySelector('#cwCode') as HTMLInputElement; input.focus();
    box.querySelector('#cwCodeCancel')!.addEventListener('click', () => box.remove());
    box.querySelector('form')!.addEventListener('submit', async (e) => {
      e.preventDefault();
      const msg = box.querySelector('#cwCodeMsg')!; msg.textContent = 'Checking…';
      if (await CommunityApi.unlockAdmin(input.value.trim())) { box.remove(); this.render(); }
      else { msg.textContent = 'That code is not right.'; input.select(); }
    });
  }

  /** Admin: the note or sticker picked for removal. */
  private selected: { kind: 'message' | 'sticker'; id: string | number } | null = null;
  private select(kind: 'message' | 'sticker', id: string | number) {
    if (!CommunityApi.isAdmin) return;
    this.selected = { kind, id };
    const b = this.el.querySelector('#cwRemove') as HTMLButtonElement | null; if (!b) return;
    b.disabled = false;
    b.onclick = async () => {
      const sel = this.selected; if (!sel) return;
      b.disabled = true;
      const r = await CommunityApi.remove(sel.kind, sel.id);
      const st = this.el.querySelector('#cwStatus');
      if (!r.ok) { if (st) st.textContent = r.error; b.disabled = false; return; }
      if (sel.kind === 'message') { this.boards.messages = this.boards.messages.filter((m) => m.id !== sel.id); this.boards.drawNotes(); }
      else { this.boards.stickers = this.boards.stickers.filter((x) => x.id !== sel.id); void this.boards.drawStickers(); }
      this.selected = null; this.redraw?.();
      if (st) st.textContent = 'Removed. (You can bring it back from admin.html.)';
    };
  }

  /** A small "it's posted" card over the panel; OK or a few seconds closes it. */
  private confirm(icon: string, title: string, body: string) {
    this.el.querySelector('.cw-confirm')?.remove();
    const box = document.createElement('div'); box.className = 'cw-confirm'; box.setAttribute('role', 'alertdialog'); box.setAttribute('aria-live', 'assertive');
    box.innerHTML = `<div class="cw-confirm-card"><div class="cw-confirm-icon" aria-hidden="true">${icon}</div><h3>${esc(title)}</h3><p>${esc(body)}</p><button class="cw-primary">OK</button></div>`;
    const close = () => { box.classList.add('out'); setTimeout(() => box.remove(), 200); };
    box.querySelector('button')!.addEventListener('click', close);
    box.addEventListener('mousedown', (e) => { if (e.target === box) close(); });
    this.el.appendChild(box); // over the whole screen, so it's centred even if the panel is scrolled
    (box.querySelector('button') as HTMLButtonElement).focus();
    setTimeout(close, 4500);
  }

  private wireNotes(name?: string, msg?: string) {
    const cv = this.el.querySelector('#cwNotes') as HTMLCanvasElement;
    const src = this.boards.noteCanvas;
    cv.width = 1024; cv.height = Math.round((1024 * src.height) / src.width);
    const $n = this.el.querySelector('#cwName') as HTMLInputElement, $m = this.el.querySelector('#cwMsg') as HTMLInputElement;
    const $c = this.el.querySelector('#cwCount')!, $s = this.el.querySelector('#cwStatus')!, $b = this.el.querySelector('#cwSend') as HTMLButtonElement;
    const $read = this.el.querySelector('#cwRead') as HTMLElement;
    try { $n.value = name ?? localStorage.getItem('oruchaya.wallName') ?? ''; } catch { $n.value = name ?? ''; }
    $m.value = msg ?? '';
    // the draft note: a random free-ish spot, colour remembered
    let color = 0; try { color = Number(localStorage.getItem('oruchaya.noteColor') ?? Math.floor(Math.random() * NOTE_COLORS.length)) % NOTE_COLORS.length; } catch { /* */ }
    const draft = { x: 0.15 + Math.random() * 0.7, y: 0.3 + Math.random() * 0.55, rot: (Math.random() - 0.5) * 0.24 };
    let reading = -1;
    const draw = () => {
      const g = cv.getContext('2d')!;
      this.boards.paintNoteWall(g, cv.width, cv.height, this.boards.messages, reading);
      g.save(); g.globalAlpha = $m.value.trim() ? 1 : 0.55;
      drawStickyNote(g, { body: $m.value.trim() || 'Your note…', name: $n.value.trim(), x: draft.x, y: draft.y, rot: draft.rot, color }, cv.width, cv.height, true);
      g.restore();
    };
    this.redraw = draw;
    const swatches = [...this.el.querySelectorAll<HTMLButtonElement>('.cw-swatches button')];
    const pickColor = (i: number) => { color = i; swatches.forEach((b, j) => { b.setAttribute('aria-checked', String(j === i)); b.classList.toggle('on', j === i); }); try { localStorage.setItem('oruchaya.noteColor', String(i)); } catch { /* */ } draw(); };
    swatches.forEach((b, i) => b.addEventListener('click', () => pickColor(i)));
    pickColor(color);
    const count = () => { $c.textContent = `${$m.value.length} / ${TEXT_RULES.message}`; draw(); };
    $m.addEventListener('input', count); $n.addEventListener('input', draw); count();
    if (!this.game.input.isTouch) $m.focus(); // on phones, don't throw the keyboard up straight away
    // drag the draft; tap someone's note to read it
    const at = (ev: PointerEvent) => { const r = cv.getBoundingClientRect(); return { x: (ev.clientX - r.left) / r.width, y: (ev.clientY - r.top) / r.height }; };
    const aspect = cv.height / cv.width, half = NOTE_SIZE / 2;
    const onNote = (p: { x: number; y: number }, n: { x: number; y: number }) => Math.abs(p.x - n.x) < half && Math.abs((p.y - n.y) * aspect) < half;
    let grab: { dx: number; dy: number } | null = null;
    // admin: drag anyone's note (a tap still reads it)
    let moving: { note: WallMessage; dx: number; dy: number; x0: number; y0: number; moved: boolean } | null = null;
    cv.addEventListener('pointerdown', (e) => {
      const p = at(e);
      if (onNote(p, draft)) { grab = { dx: p.x - draft.x, dy: p.y - draft.y }; cv.setPointerCapture(e.pointerId); return; }
      const hit = [...this.boards.messages].reverse().find((n) => onNote(p, n));
      if (hit && CommunityApi.isAdmin) { moving = { note: hit, dx: p.x - hit.x, dy: p.y - hit.y, x0: hit.x, y0: hit.y, moved: false }; cv.setPointerCapture(e.pointerId); }
      if (hit) this.select('message', hit.id);
      if (hit) { reading = hit.id; $read.textContent = `“${hit.body}” — ${hit.name}`; $read.classList.add('show'); draw(); return; }
      // tapping empty cork moves the draft there
      draft.x = Math.min(0.94, Math.max(0.06, p.x)); draft.y = Math.min(0.92, Math.max(0.16, p.y));
      grab = { dx: 0, dy: 0 }; cv.setPointerCapture(e.pointerId); reading = -1; $read.classList.remove('show'); draw();
    });
    cv.addEventListener('pointermove', (e) => {
      if (moving && cv.hasPointerCapture(e.pointerId)) {
        const p = at(e); const n = moving.note;
        n.x = Math.min(0.94, Math.max(0.06, p.x - moving.dx)); n.y = Math.min(0.92, Math.max(0.16, p.y - moving.dy));
        if (Math.hypot(n.x - moving.x0, n.y - moving.y0) > 0.005) moving.moved = true;
        draw(); return;
      }
      if (!grab || !cv.hasPointerCapture(e.pointerId)) return;
      const p = at(e);
      draft.x = Math.min(0.94, Math.max(0.06, p.x - grab.dx)); draft.y = Math.min(0.92, Math.max(0.16, p.y - grab.dy)); draw();
    });
    const release = async () => {
      grab = null;
      const m = moving; moving = null;
      if (!m || !m.moved) return;
      $s.textContent = 'Moving…';
      const r = await CommunityApi.moveNote(m.note.id, m.note.x, m.note.y, m.note.rot);
      if (!r.ok) { m.note.x = m.x0; m.note.y = m.y0; draw(); $s.textContent = r.error.includes('admin') ? `${r.error} The admin code may have changed: tap Admin on · exit, then Admin access again.` : r.error; return; }
      $s.textContent = 'Moved!'; this.boards.drawNotes();
    };
    cv.addEventListener('pointerup', () => { void release(); }); cv.addEventListener('pointercancel', () => { void release(); });
    (this.el.querySelector('#cwNoteForm') as HTMLFormElement).addEventListener('submit', async (e) => {
      e.preventDefault();
      if ($m.value.trim().length < 2) { $s.textContent = 'Write a little something first.'; return; }
      if (!isEnglish($m.value) || !isEnglish($n.value)) { $s.textContent = 'Notes are in English only, please.'; return; }
      $b.disabled = true; $s.textContent = 'Sticking…';
      try { localStorage.setItem('oruchaya.wallName', $n.value.trim()); } catch { /* */ }
      const r = await CommunityApi.postMessage($n.value.trim(), $m.value.trim(), draft.x, draft.y, draft.rot, color);
      $b.disabled = false;
      if (!r.ok) { $s.textContent = r.error; return; }
      this.boards.messages.push(r.data.message as WallMessage);
      $m.value = ''; draft.x = 0.15 + Math.random() * 0.7; draft.y = 0.3 + Math.random() * 0.55; draft.rot = (Math.random() - 0.5) * 0.24;
      count();
      this.boards.drawNotes();
      $s.textContent = 'Stuck! Thanks for stopping by.';
      this.confirm('📌', 'Your sticky note is on the wall!', 'Everyone who visits the chaayakada can read it now.');
    });
  }

  private wireStickers() {
    const cv = this.el.querySelector('#cwWall') as HTMLCanvasElement;
    const src = this.boards.stickerCanvas;
    cv.width = 1024; cv.height = Math.round((1024 * src.height) / src.width);
    const $s = this.el.querySelector('#cwStatus')!, $b = this.el.querySelector('#cwStick') as HTMLButtonElement;
    const $size = this.el.querySelector('#cwSize') as HTMLSelectElement, $rot = this.el.querySelector('#cwRot') as HTMLInputElement;
    const $name = this.el.querySelector('#cwSName') as HTMLInputElement, $tag = this.el.querySelector('#cwTag') as HTMLElement;
    try { $name.value = localStorage.getItem('oruchaya.wallName') ?? ''; } catch { /* */ }
    // hovering a sticker shows whose it is (a tap does the same on phones)
    const showTag = (ev: PointerEvent) => {
      const p = at(ev); const st = this.sticker ? null : this.boards.stickerAt(p.x, p.y);
      if (!st) { $tag.classList.remove('show'); return; }
      $tag.textContent = `by ${st.name || 'a visitor'}`;
      const r = cv.getBoundingClientRect(), wr = cv.parentElement!.getBoundingClientRect();
      $tag.style.left = `${ev.clientX - wr.left}px`; $tag.style.top = `${ev.clientY - wr.top}px`; $tag.classList.add('show');
    };
    cv.addEventListener('pointerleave', () => $tag.classList.remove('show'));
    let drag: { id: string; dx: number; dy: number; x: number; y: number } | null = null;
    const listNow = () => this.boards.stickers.map((st) => (drag && st.id === drag.id ? { ...st, x: drag.x, y: drag.y } : st));
    const draw = () => {
      const g = cv.getContext('2d')!;
      this.boards.paintStickerWall(g, cv.width, cv.height, listNow(), (id) => CommunityApi.canMove(id));
      const st = this.sticker;
      if (st) {
        drawSticker(g, st.img, st, cv.width, cv.height);
        g.save(); g.strokeStyle = 'rgba(255,255,255,.9)'; g.setLineDash([8, 6]); g.lineWidth = 2;
        const r = (st.size / BOARD_M.h) * cv.height * 0.75 + 6; g.strokeRect(st.x * cv.width - r, st.y * cv.height - r, r * 2, r * 2); g.restore();
      }
    };
    draw(); this.redraw = draw;
    const mineCount = this.boards.stickers.filter((x) => CommunityApi.canMove(x.id)).length;
    if (mineCount) $s.textContent = `Drag ${CommunityApi.anyoneCanMove ? 'any sticker' : mineCount > 1 ? 'your stickers (dotted rings)' : 'your sticker (dotted ring)'} to move it, or choose a new one.`;
    const at = (ev: PointerEvent) => { const r = cv.getBoundingClientRect(); return { x: (ev.clientX - r.left) / r.width, y: (ev.clientY - r.top) / r.height }; };
    const clampX = (v: number) => Math.min(0.93, Math.max(0.07, v)), clampY = (v: number) => Math.min(0.9, Math.max(0.12, v));
    const place = (ev: PointerEvent) => {
      const p = at(ev);
      if (this.sticker) { this.sticker.x = clampX(p.x); this.sticker.y = clampY(p.y); draw(); return; }
      if (drag) { drag.x = clampX(p.x - drag.dx); drag.y = clampY(p.y - drag.dy); draw(); }
    };
    cv.addEventListener('pointerdown', (e) => {
      const p = at(e);
      if (!this.sticker) {
        // grab the topmost movable sticker under the pointer
        const aspect = cv.height / cv.width;
        // stickers are small: be generous with the grab area (at least ~3% of the board)
        const hit = [...this.boards.stickers].reverse().find((st) => CommunityApi.canMove(st.id) && Math.hypot(p.x - st.x, (p.y - st.y) * aspect) < Math.max(0.03, ((st.size / BOARD_M.h) * aspect) * 0.7));
        if (!hit) { showTag(e); if (this.boards.stickerAt(p.x, p.y)) return; $s.textContent = CommunityApi.anyoneCanMove ? 'Grab a sticker to move it, or choose a new one.' : 'You can move your own stickers (dotted rings), or choose a new one.'; return; }
        drag = { id: hit.id, dx: p.x - hit.x, dy: p.y - hit.y, x: hit.x, y: hit.y };
        this.select('sticker', hit.id);
        // the Tilt slider now tilts this sticker
        tilting = hit.id; $rot.value = String(hit.rot);
        $size.value = hit.size >= 0.16 ? '0.18' : '0.135';
        $s.textContent = 'Drag to move it, or change its Size or Tilt.';
      }
      cv.setPointerCapture(e.pointerId); place(e);
    });
    cv.addEventListener('pointermove', (e) => { if (cv.hasPointerCapture(e.pointerId)) { place(e); $tag.classList.remove('show'); } else showTag(e); });
    const drop = async () => {
      if (!drag) return;
      const d = drag; drag = null;
      const st = this.boards.stickers.find((x) => x.id === d.id); if (!st) return;
      if (Math.abs(st.x - d.x) < 0.002 && Math.abs(st.y - d.y) < 0.002) { draw(); return; }
      const old = { x: st.x, y: st.y };
      st.x = d.x; st.y = d.y; draw(); $s.textContent = 'Moving…';
      const r = await CommunityApi.moveSticker(st.id, st.x, st.y, st.rot);
      if (!r.ok) { st.x = old.x; st.y = old.y; draw(); $s.textContent = r.error; return; }
      $s.textContent = 'Moved!';
      void this.boards.drawStickers();
    };
    cv.addEventListener('pointerup', () => { void drop(); });
    cv.addEventListener('pointercancel', () => { void drop(); });
    let tilting: string | null = null; let tiltT = 0;
    // Size: a new sticker before it's stuck, or the sticker you picked (yours, or any as admin)
    $size.addEventListener('change', async () => {
      if (this.sticker) { this.sticker.size = Number($size.value); draw(); return; }
      const st = tilting ? this.boards.stickers.find((x) => x.id === tilting) : null;
      if (!st || !CommunityApi.canMove(st.id)) { $s.textContent = 'Tap a sticker you can move first, then pick a size.'; return; }
      const old = st.size; st.size = Number($size.value); draw(); $s.textContent = 'Saving…';
      const r = await CommunityApi.moveSticker(st.id, st.x, st.y, st.rot, st.size);
      if (!r.ok) { st.size = old; draw(); $s.textContent = r.error; return; }
      $s.textContent = 'Resized!'; void this.boards.drawStickers();
    });
    // Tilt: a new sticker before it's stuck, or (yours / any, as admin) the sticker you last picked
    $rot.addEventListener('input', () => {
      if (this.sticker) { this.sticker.rot = Number($rot.value); draw(); return; }
      const st = tilting ? this.boards.stickers.find((x) => x.id === tilting) : null;
      if (!st || !CommunityApi.canMove(st.id)) { $s.textContent = 'Tap a sticker you can move first, then use Tilt.'; return; }
      st.rot = Number($rot.value); draw();
      clearTimeout(tiltT);
      tiltT = window.setTimeout(async () => { // save once the slider settles
        $s.textContent = 'Saving…';
        const r = await CommunityApi.moveSticker(st.id, st.x, st.y, st.rot);
        $s.textContent = r.ok ? 'Tilted!' : r.error;
        if (r.ok) void this.boards.drawStickers();
      }, 400);
    });
    (this.el.querySelector('#cwFile') as HTMLInputElement).addEventListener('change', async (e) => {
      const f = (e.target as HTMLInputElement).files?.[0]; if (!f) return;
      $b.disabled = true;
      if (!STICKER_RULES.types.includes(f.type)) { $s.textContent = 'Stickers must be PNG images.'; return; }
      const url = URL.createObjectURL(f);
      let img = await new Promise<HTMLImageElement | null>((res) => { const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); im.src = url; });
      if (!img) { $s.textContent = "Couldn't read that image."; return; }
      if (img.width < 16 || img.height < 16) { $s.textContent = 'That image is too small.'; return; }
      // too big? shrink it to fit 512 px (and under 256 KB) right here, before it's uploaded
      let file: Blob = f;
      if (img.width > STICKER_RULES.px || img.height > STICKER_RULES.px || f.size > STICKER_RULES.bytes) {
        $s.textContent = 'Shrinking it to sticker size…';
        let side = STICKER_RULES.px; let out: Blob | null = null;
        while (side >= 128) {
          const k = Math.min(1, side / Math.max(img.width, img.height));
          const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(img.width * k)); c.height = Math.max(1, Math.round(img.height * k));
          const cg = c.getContext('2d')!; cg.imageSmoothingQuality = 'high'; cg.drawImage(img, 0, 0, c.width, c.height);
          out = await new Promise<Blob | null>((res) => c.toBlob(res, 'image/png'));
          if (out && out.size <= STICKER_RULES.bytes) break;
          side = Math.round(side * 0.8);
        }
        if (!out || out.size > STICKER_RULES.bytes) { $s.textContent = "That image is too detailed to fit in 256 KB. Try a simpler PNG."; return; }
        file = out;
        const u2 = URL.createObjectURL(out);
        img = await new Promise<HTMLImageElement | null>((res) => { const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); im.src = u2; });
        if (!img) { $s.textContent = "Couldn't read that image."; return; }
      }
      this.sticker = { file, img, x: 0.35 + Math.random() * 0.3, y: 0.45 + Math.random() * 0.2, rot: Number($rot.value), size: Number($size.value) };
      $s.textContent = 'Tap or drag on the wall to place it, then Stick it.'; $b.disabled = false; draw();
    });
    $b.addEventListener('click', async () => {
      const st = this.sticker; if (!st) return;
      const who = $name.value.trim();
      if (!who) { $s.textContent = 'Add your name first. It only shows when someone hovers over your sticker.'; $name.focus(); return; }
      if (!isEnglish(who)) { $s.textContent = 'Please write your name in English letters.'; return; }
      try { localStorage.setItem('oruchaya.wallName', who); } catch { /* */ }
      $b.disabled = true; $s.textContent = 'Sticking…';
      const r = await CommunityApi.postSticker(st.file, who, st.x, st.y, st.rot, st.size);
      if (!r.ok) { $s.textContent = r.error; $b.disabled = false; return; }
      // show it straight away; the wall texture catches up in the background
      const made = r.data.sticker as WallSticker;
      this.boards.loaded.set(made.id, st.img);
      this.boards.stickers.push(made);
      this.sticker = null; (this.el.querySelector('#cwFile') as HTMLInputElement).value = '';
      draw();
      $s.textContent = 'Stuck! You can still drag it to move it.';
      this.confirm('✨', 'Your sticker is on the wall!', 'Drag it any time to move it. People see your name when they point at it.');
      void this.boards.drawStickers();
    });
  }
}
