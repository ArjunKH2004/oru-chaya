import * as THREE from 'three';
import { clamp, lerp, RNG } from '../core/Random';
import { events } from '../core/Events';
import { Save } from '../core/Save';

export type WeatherState = 'sunny' | 'cloudy' | 'light' | 'heavy';
interface RainWindow { start: number; end: number; peak: number }

/** Monsoon weather: schedule, rain streaks, roof-edge drips, wet surfaces and puddles. */
export class Weather {
  rain = 0;       // current intensity 0..1
  cloud = 0.2;
  wetness = 0;    // surfaces lag behind rain
  state: WeatherState = 'sunny';
  windows: RainWindow[] = [];
  baseCloud = 0.2;
  private rainMesh: THREE.LineSegments;
  private rainMat: THREE.ShaderMaterial;
  private drips: THREE.LineSegments;
  private dripMat: THREE.ShaderMaterial;
  private wetMats: { mat: THREE.MeshStandardMaterial; dry: THREE.Color; dryRough: number; wetFactor: number }[] = [];
  private puddles: THREE.Mesh[] = [];
  private splashes: THREE.Points;
  private splashMat: THREE.ShaderMaterial;
  rainStartedAt: number | null = null;
  forced: 'none' | 'rain' | 'clear' = 'none';
  private lastState: WeatherState = 'sunny';
  private time = 0;

  constructor(scene: THREE.Scene, quality: 'low' | 'medium' | 'high', day: number) {
    const rng = new RNG(day * 7919 + 13);
    this.baseCloud = rng.range(0.1, 0.45);
    // Evening monsoon shower (almost always on day 1, likely otherwise) + occasional morning drizzle
    if (day === 1 || rng.chance(0.75)) {
      const s = rng.range(16.0, 16.9) * 60;
      this.windows.push({ start: s, end: s + rng.range(55, 95), peak: rng.range(0.75, 1) });
    }
    if (rng.chance(0.35)) { const s = rng.range(9.5, 12.5) * 60; this.windows.push({ start: s, end: s + rng.range(15, 30), peak: rng.range(0.25, 0.5) }); }

    // Rain streaks: animated entirely in the vertex shader
    const N = quality === 'low' ? 2500 : quality === 'medium' ? 5000 : 9000;
    const pos = new Float32Array(N * 6); const seed = new Float32Array(N * 2);
    for (let i = 0; i < N; i++) {
      const x = Math.random() * 40 - 20, y = Math.random() * 18, z = Math.random() * 40 - 20;
      pos.set([x, y, z, x, y, z], i * 6);
      seed[i * 2] = 0; seed[i * 2 + 1] = 1; // 0 = head, 1 = tail
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('tail', new THREE.BufferAttribute(seed, 1));
    this.rainMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false,
      uniforms: { time: { value: 0 }, cam: { value: new THREE.Vector3() }, intensity: { value: 0 }, color: { value: new THREE.Color(0xaabbcc) }, roofs: { value: new THREE.Vector4(-5.8, 5.8, -4.3, 5.75) } },
      vertexShader: `uniform float time; uniform vec3 cam; uniform float intensity; uniform vec4 roofs; attribute float tail; varying float vA;
        void main(){ vec3 p = position; float speed = 14.0 + fract(p.x*7.13)*4.0;
          p.y = mod(p.y - time*speed, 18.0);
          vec3 w = vec3(mod(p.x - cam.x + 20.0, 40.0) - 20.0 + cam.x, p.y + cam.y - 6.0, mod(p.z - cam.z + 20.0, 40.0) - 20.0 + cam.z);
          w.x += w.y * 0.06; // slight wind slant
          w.y -= tail * 0.55; w.x -= tail * 0.03;
          float visible = step(fract(position.z*3.17), intensity);
          // no rain under the roof
          if (w.x > roofs.x && w.x < roofs.y && w.z > roofs.z && w.z < roofs.w && w.y < 3.4) visible = 0.0;
          if (w.y < 0.0) visible = 0.0;
          vA = visible * (1.0 - tail*0.7);
          gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0); }`,
      fragmentShader: `uniform vec3 color; varying float vA; void main(){ if (vA < 0.01) discard; gl_FragColor = vec4(color, vA*0.42); }`,
    });
    this.rainMesh = new THREE.LineSegments(g, this.rainMat);
    this.rainMesh.frustumCulled = false;
    scene.add(this.rainMesh);

    // Drips along the roof edges (front awning & sides)
    const D = 160; const dp = new Float32Array(D * 6); const dt = new Float32Array(D * 2);
    for (let i = 0; i < D; i++) {
      let x: number, z: number;
      if (i < 110) { x = -5.9 + Math.random() * 11.8; z = 5.7 + Math.random() * 0.05; } else { x = (i % 2 ? 5.95 : -5.95); z = -4 + Math.random() * 9.5; }
      const y = Math.random();
      dp.set([x, y, z, x, y, z], i * 6); dt[i * 2] = 0; dt[i * 2 + 1] = 1;
    }
    const dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.BufferAttribute(dp, 3)); dg.setAttribute('tail', new THREE.BufferAttribute(dt, 1));
    this.dripMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false,
      uniforms: { time: { value: 0 }, intensity: { value: 0 } },
      vertexShader: `uniform float time; uniform float intensity; attribute float tail; varying float vA;
        void main(){ vec3 p = position; float ph = fract(p.y + time * (0.8 + fract(p.x*3.7)*0.6));
          p.y = 2.75 - ph*2.7 - tail*0.25; vA = step(fract(p.x*13.1+p.z*7.7), intensity) * (1.0 - tail*0.6);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p,1.0); }`,
      fragmentShader: `varying float vA; void main(){ if(vA<0.01) discard; gl_FragColor = vec4(0.75,0.82,0.9, vA*0.6); }`,
    });
    this.drips = new THREE.LineSegments(dg, this.dripMat); this.drips.frustumCulled = false;
    scene.add(this.drips);

    // Splash rings on the road
    const S = quality === 'low' ? 300 : 900; const sp = new Float32Array(S * 3);
    for (let i = 0; i < S; i++) { sp[i * 3] = Math.random() * 60 - 30; sp[i * 3 + 1] = Math.random(); sp[i * 3 + 2] = 5.8 + Math.random() * 14; }
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(sp, 3));
    this.splashMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false,
      uniforms: { time: { value: 0 }, intensity: { value: 0 } },
      vertexShader: `uniform float time; uniform float intensity; varying float vA;
        void main(){ vec3 p = position; float ph = fract(p.y + time*2.3); vA = (1.0-ph) * step(fract(p.x*5.3), intensity);
          p.y = 0.04; vec4 mv = modelViewMatrix * vec4(p,1.0); gl_PointSize = (2.0 + ph*10.0) * (12.0 / -mv.z); gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `varying float vA; void main(){ vec2 c = gl_PointCoord - 0.5; float d = length(c); float ring = smoothstep(0.5,0.38,d) * smoothstep(0.25,0.4,d);
        if (vA*ring < 0.01) discard; gl_FragColor = vec4(0.85,0.9,0.95, ring*vA*0.5); }`,
    });
    this.splashes = new THREE.Points(sg, this.splashMat); this.splashes.frustumCulled = false;
    scene.add(this.splashes);
  }

  registerWet(mat: THREE.MeshStandardMaterial, wetFactor = 1) {
    this.wetMats.push({ mat, dry: mat.color.clone(), dryRough: mat.roughness, wetFactor });
  }
  registerPuddle(m: THREE.Mesh) { this.puddles.push(m); }

  targetRain(minutes: number): number {
    const mode = Save.settings.weather;
    if (this.forced === 'rain' || mode === 'monsoon') return 0.85;
    if (this.forced === 'clear' || mode === 'clear') return 0;
    let r = 0;
    for (const w of this.windows) {
      if (minutes < w.start || minutes > w.end) continue;
      const t = (minutes - w.start) / (w.end - w.start);
      // ramp up fast, linger, taper
      const shape = t < 0.15 ? t / 0.15 : t > 0.7 ? 1 - (t - 0.7) / 0.3 : 1;
      r = Math.max(r, w.peak * shape * (0.85 + 0.15 * Math.sin(minutes * 0.7)));
    }
    return r;
  }
  targetCloud(minutes: number): number {
    let c = this.baseCloud;
    for (const w of this.windows) {
      const lead = 45;
      if (minutes > w.start - lead && minutes < w.end + 30) {
        const t = minutes < w.start ? (minutes - (w.start - lead)) / lead : minutes > w.end ? 1 - (minutes - w.end) / 30 : 1;
        c = Math.max(c, lerp(this.baseCloud, 0.95, clamp(t, 0, 1)));
      }
    }
    if (Save.settings.weather === 'monsoon' || this.forced === 'rain') c = 0.95;
    if (Save.settings.weather === 'clear' || this.forced === 'clear') c = Math.min(c, 0.15);
    return c;
  }

  update(dt: number, gameMinutes: number, camPos: THREE.Vector3, timeFormatted: () => string) {
    this.time += dt;
    const tr = this.targetRain(gameMinutes);
    this.rain += clamp(tr - this.rain, -dt * 0.05, dt * 0.06);
    this.cloud += (this.targetCloud(gameMinutes) - this.cloud) * Math.min(1, dt * 0.08);
    this.wetness += clamp((this.rain > 0.05 ? 1 : 0) - this.wetness, -dt * 0.006, dt * 0.05);
    const st: WeatherState = this.rain > 0.55 ? 'heavy' : this.rain > 0.08 ? 'light' : this.cloud > 0.55 ? 'cloudy' : 'sunny';
    if (st !== this.lastState) {
      const wasRaining = this.lastState === 'light' || this.lastState === 'heavy';
      const isRaining = st === 'light' || st === 'heavy';
      if (isRaining && !wasRaining) { if (this.rainStartedAt === null) this.rainStartedAt = gameMinutes; events.emit('weather:rainStart', { time: timeFormatted() }); }
      if (!isRaining && wasRaining) events.emit('weather:rainStop');
      events.emit('weather:change', { from: this.lastState, to: st });
      this.lastState = st;
    }
    this.state = st;
    this.rainMat.uniforms.time.value = this.time;
    this.rainMat.uniforms.cam.value.copy(camPos);
    this.rainMat.uniforms.intensity.value = this.rain;
    this.rainMesh.visible = this.rain > 0.01;
    this.dripMat.uniforms.time.value = this.time;
    this.dripMat.uniforms.intensity.value = clamp(this.rain * 1.4 + this.wetness * 0.15, 0, 1);
    this.drips.visible = this.wetness > 0.05;
    this.splashMat.uniforms.time.value = this.time;
    this.splashMat.uniforms.intensity.value = this.rain;
    this.splashes.visible = this.rain > 0.02;
    for (const w of this.wetMats) {
      const k = this.wetness * w.wetFactor;
      w.mat.color.copy(w.dry).multiplyScalar(1 - 0.38 * k);
      w.mat.roughness = lerp(w.dryRough, 0.18, k);
      w.mat.envMapIntensity = 0.3 + k * 1.4;
    }
    for (const p of this.puddles) {
      const m = p.material as THREE.MeshStandardMaterial;
      m.opacity = clamp(this.wetness * 1.2 - 0.15, 0, 0.85);
      p.visible = m.opacity > 0.02;
      const s = 0.6 + this.wetness * 0.5; p.scale.set(s, s, 1);
    }
  }
}
