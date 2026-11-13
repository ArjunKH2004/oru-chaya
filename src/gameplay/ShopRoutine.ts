import * as THREE from 'three';
import type { Game } from '../core/Game';
import { Sfx } from '../audio/Synth';
import { SEATS, SHOP, SPOTS, V } from '../world/Layout';
import { STORIES } from '../data/stories';
import { NEWSPAPER } from '../data/newspaper';

/** The ordinary physical routine of the shop. Nothing here is mandatory. */
export class ShopRoutine {
  open = false;
  closing = false;
  closed = false;
  shutterAnim = 0;     // -1 closing, 1 opening
  lightsOn = true;
  fanOn = false;
  fanSpeed = 0;
  stoveOn = false;
  readingPaper = false;
  private paperOpenedAt = 0;
  paperWith: string | null = null; // npc id holding the paper
  stainLevel = 0;
  private stainAcc = 0;
  private paperEl = document.getElementById('caption')!;
  private focusSeat: string | null = null;
  umbrellaObj: THREE.Object3D | null = null;
  endRequested = false;
  /** Shutter pulled down in the middle of the day: no new customers until it goes back up. */
  onBreak = false;

  constructor(private game: Game) {
    const g = game; const shop = g.shop;
    shop.setShutterCollider(true);
    shop.switches.lightLever.position.y = SPOTS.switchboard.y + 0.015;
    // shutter
    g.interact.register({
      id: 'shutter', objects: [shop.shutterHit], range: 3.0,
      prompt: () => {
        if (this.shutterAnim !== 0) return null;
        const late = g.time.hour >= 19.6;
        if (late && (g.helper.phase === 'wage' || g.helper.phase === 'leaving') && g.helper.here) return null; // Appu's being paid / on his way out
        if (!this.open) {
          if (this.onBreak) return late ? 'End the day · കട പൂട്ടാം' : 'Open the shutter again · ഷട്ടർ തുറക്കാം';
          return g.time.hour > 19.3 ? null : 'Open the shutter · ഷട്ടർ തുറക്കാം';
        }
        if (late) return g.npcs.customersInside() ? 'Close the shutter (customers still inside)' : 'Close the shutter · end the day';
        return g.npcs.customersInside() ? 'Pull the shutter down (customers still inside)' : 'Pull the shutter down · take a break';
      },
      interact: () => {
        const late = g.time.hour >= 19.6;
        if (!this.open) {
          if (this.onBreak && late) {
            if (g.helper.wageDue) { g.helper.askWage(() => { this.closed = true; this.endRequested = true; }); return; }
            if (g.helper.here && g.helper.phase !== 'off') return;
            this.closed = true; this.endRequested = true; return;
          }
          this.onBreak = false; this.openShutter(); return;
        }
        if (g.npcs.customersInside()) {
          g.ui.note(late ? 'Let the last customers finish first.' : "There are still people inside — let them finish first.", 'അകത്തുള്ളവർ പോകട്ടെ.');
          return;
        }
        if (late) {
          // Appu asks for his wage and goes home first; then it comes down
          if (g.helper.wageDue) { g.helper.askWage(() => this.closeShutter()); return; }
          if (g.helper.here && g.helper.phase !== 'off') return;
          this.closeShutter(); return;
        }
        this.pullDownForBreak();
      },
    });
    // switches
    g.interact.register({ id: 'sw-light', objects: [shop.switches.light], range: 2.2, prompt: () => (this.lightsOn ? 'Lights off' : 'Lights on · ലൈറ്റ്'), interact: () => this.setLights(!this.lightsOn) });
    g.interact.register({ id: 'sw-fan', objects: [shop.switches.fan], range: 2.2, prompt: () => (this.fanOn ? 'Fan off' : 'Fan on · ഫാൻ'), interact: () => { this.fanOn = !this.fanOn; Sfx.click(SPOTS.switchboard); shop.switches.fanLever.position.y = SPOTS.switchboard.y + (this.fanOn ? 0.015 : -0.015); } });
    // radio
    g.interact.register({
      id: 'radio', objects: [shop.radio.hitbox], range: 2.6,
      prompt: () => (g.radio.on ? `Switch off · ${g.radio.nearestStation.nameMl}` : 'Switch on the radio · റേഡിയോ'),
      interact: () => { g.radio.toggle(); Sfx.click(SPOTS.radio); },
      extras: [{ key: 'Q', label: 'Tune', action: () => g.tuneRadio() }, { key: '[ ]', label: 'Volume', action: () => {} }],
    });
    // counter wiping
    g.interact.register({
      id: 'wipe', objects: [shop.counterTop], range: 2.2,
      prompt: () => (this.stainLevel > 0.5 && g.hands.count === 0 ? 'Wipe the counter · തുടയ്ക്കാം' : null),
      interact: () => {
        Sfx.wipe(g.interact.focusPoint); g.player.frozen = 1.0; this.stainLevel = 0; g.log.wiped++;
        for (const s of shop.stains) (s.material as THREE.MeshStandardMaterial).opacity = 0;
      },
    });
    // newspaper
    g.interact.register({
      id: 'paper', objects: [shop.newspaper.userData.hitbox],
      prompt: () => (this.paperWith ? null : this.readingPaper ? null : 'Read the newspaper · പത്രം'),
      interact: () => this.readPaper(),
    });
    // sitting
    for (const b of shop.benchHit) {
      g.interact.register({
        id: `seat-${b.seats.join('')}`, objects: [b.mesh], range: 2.2,
        prompt: () => {
          if (g.player.sitting) return null;
          const free = b.seats.filter((s) => !g.npcs.seatTaken(s));
          return free.length ? 'Sit down · ഇരിക്കാം' : null;
        },
        hit: (p) => {
          let best: string | null = null; let bd = 9;
          for (const s of b.seats) { if (g.npcs.seatTaken(s)) continue; const sd = SEATS.find((x) => x.id === s)!; const d = sd.pos.distanceTo(V(p.x, 0, p.z)); if (d < bd) { bd = d; best = s; } }
          this.focusSeat = best;
        },
        interact: () => {
          const sd = SEATS.find((x) => x.id === this.focusSeat); if (!sd) return;
          g.player.sit({ pos: V(sd.pos.x, 0, sd.pos.z), rotY: sd.rotY, height: sd.height, id: sd.id }); g.log.satDown++;
        },
      });
    }
    // little stories
    for (const s of shop.story) {
      g.interact.register({
        id: `story-${s.id}`, objects: [s.obj], range: 2.8,
        prompt: () => (s.id === 'clock' ? `Clock · ${g.time.format()}` : 'Look closer'),
        interact: () => { const st = STORIES[s.id]; if (st) g.ui.caption(st.ml, st.en, 6); if (s.id === 'photo') g.save.setFlag('sawPhoto'); },
      });
    }
    // an umbrella someone left on a previous day
    const u = g.save.data.umbrella;
    if (u) this.hangUmbrella(u.owner, false);
  }

  openShutter() {
    this.shutterAnim = 1; Sfx.shutterRecorded(SPOTS.shutterHandle, 'open');
    this.game.player.frozen = 1.2;
  }
  closeShutter() {
    this.shutterAnim = -1; Sfx.shutterRecorded(SPOTS.shutterHandle, 'close');
    this.closing = true; this.game.shop.setShutterCollider(true);
    this.game.player.frozen = 3.6;
  }
  /** Mid-day: down it comes, but the day goes on. Nobody new comes in till it's up again. */
  pullDownForBreak() {
    const g = this.game;
    this.open = false; this.onBreak = true; this.shutterAnim = -1;
    Sfx.shutterRecorded(SPOTS.shutterHandle, 'close');
    g.shop.setShutterCollider(true); g.interact.refresh();
    g.player.frozen = 3.6;
    g.log.breaks++;
  }
  setLights(on: boolean) {
    this.lightsOn = on; Sfx.click(SPOTS.switchboard);
    this.game.shop.switches.lightLever.position.y = SPOTS.switchboard.y + (on ? 0.015 : -0.015);
    this.flicker = on ? 0.6 : 0;
  }
  private flicker = 0;

  readPaper() {
    const g = this.game; if (this.paperWith) return;
    this.readingPaper = true; this.paperOpenedAt = performance.now(); g.log.paperRead = true; g.today.set('readPaper', true);
    Sfx.paper(g.player.pos);
    const day = g.save.day; const p = NEWSPAPER[(day - 1) % NEWSPAPER.length];
    const el = document.getElementById('paper')!;
    el.innerHTML = `<div class="np"><div class="mast">നാട്ടുവാർത്ത <small>· ${p.date}</small></div><h3>${p.head.ml}</h3><p class="en">${p.head.en}</p>${p.items.map((i) => `<h4>${i.ml}</h4><p class="en">${i.en}</p>`).join('')}<p class="foot">[E] put it down</p></div>`;
    el.classList.add('show');
    g.input.keys.clear();
  }
  closePaper() {
    if (!this.readingPaper) return;
    this.readingPaper = false; document.getElementById('paper')!.classList.remove('show'); Sfx.paper(this.game.player.pos);
  }

  hangUmbrella(owner: string, fresh: boolean) {
    const g = this.game;
    if (this.umbrellaObj) return;
    const grp = new THREE.Group();
    const m = new THREE.MeshStandardMaterial({ color: 0x141414, roughness: 0.6 });
    const body = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.7, 8), m); body.rotation.x = Math.PI; body.position.y = -0.1; grp.add(body);
    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.04, 0.008, 4, 10, Math.PI), new THREE.MeshStandardMaterial({ color: 0x5a3a1a })); handle.position.y = 0.3; handle.rotation.z = Math.PI; grp.add(handle);
    grp.position.copy(g.shop.umbrellaHook).add(V(0, 0.4, 0));
    g.scene.add(grp); this.umbrellaObj = grp;
    g.shop.story.push({ id: 'umbrella', obj: body });
    g.interact.register({ id: 'story-umbrella', objects: [body], range: 2.6, prompt: () => 'Someone\'s umbrella', interact: () => g.ui.caption(STORIES.umbrella.ml, STORIES.umbrella.en, 5) });
    if (fresh) { g.save.data.umbrella = { owner, day: g.save.day }; g.save.setFlag('umbrella_day', g.save.day); }
  }
  returnUmbrella() {
    const g = this.game;
    if (this.umbrellaObj) { this.umbrellaObj.parent?.remove(this.umbrellaObj); this.umbrellaObj = null; }
    g.interact.unregister('story-umbrella');
    g.save.data.umbrella = null;
  }

  update(dt: number) {
    const g = this.game; const shop = g.shop;
    // shutter animation
    if (this.shutterAnim !== 0) {
      shop.shutterOpen = Math.max(0, Math.min(1, shop.shutterOpen + this.shutterAnim * dt / 3.6));
      if (this.shutterAnim > 0 && shop.shutterOpen >= 1) {
        this.shutterAnim = 0; this.open = true; shop.setShutterCollider(false); g.interact.refresh();
        if (!g.log.moments.includes('opened')) { g.log.moment('opened'); g.today.set('openedAt', g.time.format()); }
      }
      if (this.shutterAnim < 0 && shop.shutterOpen <= 0) {
        this.shutterAnim = 0;
        if (this.onBreak && !this.closing) g.interact.refresh(); // just a break: the day carries on
        else { this.closed = true; this.endRequested = true; }
      }
    }
    for (const s of shop.shutters) { s.scale.y = Math.max(0.02, 1 - shop.shutterOpen); }
    // the stove is lit while the shop is open
    this.stoveOn = this.open && !this.closed;
    for (const f of shop.flames) { f.visible = this.stoveOn; f.scale.setScalar(0.9 + Math.random() * 0.2); }
    // fan inertia
    this.fanSpeed += ((this.fanOn ? 1 : 0) - this.fanSpeed) * Math.min(1, dt * (this.fanOn ? 0.5 : 0.25));
    shop.fanBlades.rotation.y += this.fanSpeed * dt * 14;
    // lights (tube flickers on, like they do)
    let li = this.lightsOn ? 1 : 0;
    if (this.flicker > 0) { this.flicker -= dt; li = Math.random() < 0.5 ? 0.2 : 1; }
    const night = g.lighting.darkness;
    const intensity = li * (3.2 + night * 5);
    shop.tubeLights.forEach((l) => (l.intensity = intensity));
    shop.tubeMat.emissiveIntensity = li * 2.2;
    shop.bulbLight.intensity = li * night * 9;
    shop.bulbMat.emissiveIntensity = li * (0.5 + night * 3);
    // stains accumulate with customers at the counter
    this.stainAcc += dt * g.npcs.atCounterCount() * 0.01;
    if (this.stainAcc > 1) { this.stainAcc = 0; this.stainLevel = Math.min(shop.stains.length, this.stainLevel + 1); }
    shop.stains.forEach((s, i) => { (s.material as THREE.MeshStandardMaterial).opacity = i < this.stainLevel ? 0.55 : 0; });
    // reading the paper: put down with E / movement
    if (this.readingPaper && performance.now() - this.paperOpenedAt > 300 && (g.input.hit('KeyE') || g.input.hit('Escape') || g.input.down('KeyW') || g.input.down('KeyS'))) this.closePaper();
    // newspaper object follows whoever has it
    if (!this.paperWith && !this.readingPaper && shop.newspaper.parent !== g.shop.dyn) {
      g.shop.dyn.add(shop.newspaper); shop.newspaper.position.set(SPOTS.newspaper.x, SHOP.counterTop + 0.005, SPOTS.newspaper.z); shop.newspaper.rotation.set(0, 0.25, 0); shop.newspaper.scale.setScalar(1);
    }
  }
}
