import * as THREE from 'three';
import { clamp, lerp, smoothstep } from '../core/Random';
import { noiseCloudTexture } from './Textures';

const C = (h: number) => new THREE.Color(h);
/** Sky gradient keyframes by hour: [zenith, horizon, sunLight, ambientSky, ambientGround] */
const KEYS: [number, THREE.Color, THREE.Color, THREE.Color, number, number][] = [
  [5.5, C(0x0b1530), C(0x2a2a48), C(0x000000), 0.0, 0.12],
  [6.5, C(0x4d6f9f), C(0xf2b27a), C(0xffb070), 0.9, 0.45],
  [8, C(0x5d8fc7), C(0xcfe1ee), C(0xfff0d8), 1.7, 0.6],
  [12, C(0x4b86c9), C(0xd8e8f0), C(0xfffaf0), 2.3, 0.75],
  [16, C(0x5a8cc4), C(0xe3e2d6), C(0xffe9c9), 1.9, 0.65],
  [17.8, C(0x56688f), C(0xf5a46a), C(0xff9a55), 1.0, 0.45],
  [18.7, C(0x2b2f55), C(0xc9665a), C(0xff6a40), 0.25, 0.25],
  [19.6, C(0x0d1430), C(0x2b2440), C(0x000000), 0.0, 0.12],
  [24, C(0x060a1a), C(0x141826), C(0x000000), 0.0, 0.1],
];

/** Sky dome, sun, hemisphere light, fog, cloud layer and stars. */
export class Lighting {
  sun: THREE.DirectionalLight;
  hemi: THREE.HemisphereLight;
  sky: THREE.Mesh;
  skyMat: THREE.ShaderMaterial;
  clouds: THREE.Mesh;
  fog: THREE.Fog;
  stars: THREE.Points;
  darkness = 0; // 0 day .. 1 night
  horizon = new THREE.Color();

  constructor(private scene: THREE.Scene, shadowSize: number) {
    this.hemi = new THREE.HemisphereLight(0xcfe4ff, 0x6b5a3a, 0.6);
    scene.add(this.hemi);
    this.sun = new THREE.DirectionalLight(0xffffff, 2);
    this.sun.castShadow = shadowSize > 0;
    if (shadowSize > 0) {
      this.sun.shadow.mapSize.set(shadowSize, shadowSize);
      const s = this.sun.shadow.camera; s.left = -22; s.right = 22; s.top = 22; s.bottom = -22; s.near = 1; s.far = 120;
      this.sun.shadow.bias = -0.0005; this.sun.shadow.normalBias = 0.03;
    }
    scene.add(this.sun); scene.add(this.sun.target);

    this.skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { top: { value: new THREE.Color() }, bottom: { value: new THREE.Color() }, sunDir: { value: new THREE.Vector3() }, sunCol: { value: new THREE.Color() }, sunVis: { value: 1 } },
      vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
      fragmentShader: `uniform vec3 top; uniform vec3 bottom; uniform vec3 sunDir; uniform vec3 sunCol; uniform float sunVis; varying vec3 vDir;
        void main(){ float h = clamp(vDir.y, -0.1, 1.0); vec3 c = mix(bottom, top, pow(max(h,0.0), 0.55));
          float d = max(dot(normalize(vDir), normalize(sunDir)), 0.0);
          c += sunCol * (pow(d, 600.0) * 2.5 + pow(d, 12.0) * 0.25) * sunVis;
          gl_FragColor = vec4(c, 1.0); }`,
    });
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(400, 24, 16), this.skyMat);
    this.sky.frustumCulled = false; this.sky.renderOrder = -10;
    scene.add(this.sky);

    const ct = noiseCloudTexture(); ct.repeat.set(3, 3);
    this.clouds = new THREE.Mesh(new THREE.PlaneGeometry(700, 700), new THREE.MeshBasicMaterial({ map: ct, transparent: true, opacity: 0.5, depthWrite: false, fog: false, color: 0xffffff }));
    this.clouds.rotation.x = Math.PI / 2; this.clouds.position.y = 90; this.clouds.renderOrder = -9;
    scene.add(this.clouds);

    const sg = new THREE.BufferGeometry(); const sp: number[] = [];
    for (let i = 0; i < 700; i++) {
      const v = new THREE.Vector3().randomDirection(); if (v.y < 0.08) v.y = Math.abs(v.y) + 0.08; v.normalize().multiplyScalar(380); sp.push(v.x, v.y, v.z);
    }
    sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
    this.stars = new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xffffff, size: 1.6, sizeAttenuation: false, transparent: true, opacity: 0, fog: false, depthWrite: false }));
    scene.add(this.stars);

    this.fog = new THREE.Fog(0xcfdce6, 30, 160);
    scene.fog = this.fog;
  }

  update(hour: number, cloud: number, rain: number, camPos: THREE.Vector3, dt: number) {
    // interpolate keys
    let a = KEYS[0], b = KEYS[KEYS.length - 1];
    for (let i = 0; i < KEYS.length - 1; i++) if (hour >= KEYS[i][0] && hour <= KEYS[i + 1][0]) { a = KEYS[i]; b = KEYS[i + 1]; break; }
    const t = clamp((hour - a[0]) / Math.max(0.001, b[0] - a[0]), 0, 1);
    const top = a[1].clone().lerp(b[1], t), bottom = a[2].clone().lerp(b[2], t), sunCol = a[3].clone().lerp(b[3], t);
    let sunI = lerp(a[4], b[4], t), amb = lerp(a[5], b[5], t);
    // overcast desaturates and darkens
    const grey = new THREE.Color(0x8a939c).multiplyScalar(0.25 + amb);
    const oc = clamp(cloud * 0.85 + rain * 0.3, 0, 1);
    top.lerp(grey, oc * 0.8); bottom.lerp(grey.clone().multiplyScalar(1.15), oc * 0.75);
    sunI *= 1 - oc * 0.82; amb *= 1 - rain * 0.25;
    this.skyMat.uniforms.top.value.copy(top);
    this.skyMat.uniforms.bottom.value.copy(bottom);
    this.skyMat.uniforms.sunCol.value.copy(sunCol);
    this.skyMat.uniforms.sunVis.value = 1 - oc;
    // sun path: east (+x) to west (-x), arcing south (+z) so it lights the shop front
    const st = (hour - 6) / 13;
    const ang = st * Math.PI;
    const dir = new THREE.Vector3(Math.cos(ang) * 0.9, Math.sin(ang) * 0.85 + 0.03, 0.45).normalize();
    this.skyMat.uniforms.sunDir.value.copy(dir);
    this.sun.position.copy(camPos).addScaledVector(dir, 60); this.sun.position.y = Math.max(this.sun.position.y, 3);
    this.sun.target.position.copy(camPos);
    this.sun.position.x = Math.round(this.sun.position.x); // reduce shimmer
    this.sun.color.copy(sunCol); this.sun.intensity = sunI;
    this.hemi.intensity = 0.25 + amb * 1.7;
    this.hemi.color.copy(top).lerp(new THREE.Color(0xffffff), 0.45);
    this.hemi.groundColor.set(0x5a4a30).multiplyScalar(0.4 + amb);
    this.sky.position.copy(camPos);
    this.clouds.position.x = camPos.x; this.clouds.position.z = camPos.z;
    const cm = this.clouds.material as THREE.MeshBasicMaterial;
    cm.opacity = 0.25 + cloud * 0.7;
    cm.color.copy(bottom).lerp(new THREE.Color(0xffffff), 0.35 * (1 - oc)).multiplyScalar(0.7 + amb * 0.5);
    (cm.map as THREE.Texture).offset.x += dt * 0.002 * (1 + rain * 2);
    this.darkness = 1 - smoothstep(0.08, 0.6, amb + sunI * 0.15);
    (this.stars.material as THREE.PointsMaterial).opacity = clamp(this.darkness * 1.2 - 0.3, 0, 1) * (1 - oc);
    this.horizon.copy(bottom);
    this.fog.color.copy(bottom).lerp(top, 0.15);
    this.fog.near = lerp(35, 8, rain);
    this.fog.far = lerp(170, 70, Math.max(rain, oc * 0.4));
  }
}
