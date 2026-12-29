// A procedural banana (replaces the Kenney Food Kit model that used to be baked in here).
// It keeps that model's frame so the bunch code is unchanged: lies along the z axis, 0.63 long,
// stem end at z = −0.315, curving up in +y at both ends (y 0 … ~0.2), about 0.14 across.
// Five-sided like a real finger: the cross-section has five soft ridges.
// Vertex colours: the skin is a neutral shade (each instance's colour tints it); the stalk and the
// blossom tip are brown and keep their colour.
import * as THREE from 'three';

let geo: THREE.BufferGeometry | null = null;

export function bananaGeometry() {
  if (geo) return geo;
  const L = 0.63, SEG = 28, RAD = 20;
  const pos: number[] = [], nor: number[] = [], col: number[] = [], idx: number[] = [];
  // the centre line: an arc, lowest in the middle
  const centre = (t: number) => { const z = (t - 0.5) * L; return new THREE.Vector3(0, 0.03 + 1.5 * z * z, z); };
  // radius along the length: thin stalk, fat middle, blunt tip
  const radius = (t: number) => {
    if (t < 0.1) return 0.011 + t * 0.06;                                      // stalk
    if (t > 0.96) return 0.012 + (1 - t) * 0.3;                                // blossom end
    const s = (t - 0.1) / 0.86;
    return 0.017 + 0.036 * Math.pow(Math.sin(Math.PI * Math.min(1, s * 1.08)), 0.7);
  };
  const skin = (t: number, ang: number) => {
    const ridge = 0.93 + 0.07 * Math.cos(ang * 5);                             // five soft faces
    let c = 0.82 + 0.18 * ridge;
    if (t < 0.1) return [0.36, 0.27, 0.15];                                    // brown stalk
    if (t > 0.965) return [0.25, 0.2, 0.12];                                   // dark tip
    if (t < 0.16) c *= 0.75 + (t - 0.1) * 4;                                   // shading into the stalk
    return [c, c, c];
  };
  const up = new THREE.Vector3(0, 1, 0), tan = new THREE.Vector3(), side = new THREE.Vector3(), nrm = new THREE.Vector3(), p = new THREE.Vector3();
  for (let i = 0; i <= SEG; i++) {
    const t = i / SEG;
    const c = centre(t);
    tan.copy(centre(Math.min(1, t + 0.01))).sub(centre(Math.max(0, t - 0.01))).normalize();
    side.crossVectors(up, tan).normalize();
    nrm.crossVectors(tan, side).normalize();
    const r = radius(t);
    for (let j = 0; j <= RAD; j++) {
      const a = (j / RAD) * Math.PI * 2;
      const rr = r * (0.93 + 0.07 * Math.cos(a * 5));
      const ca = Math.cos(a), sa = Math.sin(a);
      p.copy(c).addScaledVector(side, ca * rr * 1.08).addScaledVector(nrm, sa * rr);
      pos.push(p.x, p.y, p.z);
      const n = side.clone().multiplyScalar(ca).addScaledVector(nrm, sa).normalize();
      nor.push(n.x, n.y, n.z);
      const k = skin(t, a); col.push(k[0], k[1], k[2]);
    }
  }
  for (let i = 0; i < SEG; i++) for (let j = 0; j < RAD; j++) {
    const a = i * (RAD + 1) + j, b = a + RAD + 1;
    idx.push(a, a + 1, b, b, a + 1, b + 1);
  }
  // cap both ends
  for (const [ring, flip] of [[0, true], [SEG, false]] as const) {
    const c = centre(ring / SEG), base = ring * (RAD + 1), ci = pos.length / 3;
    const n = centre(ring ? 1 : 0).sub(centre(ring ? 0.98 : 0.02)).normalize();
    pos.push(c.x, c.y, c.z); nor.push(n.x, n.y, n.z);
    const k = skin(ring / SEG, 0); col.push(k[0], k[1], k[2]);
    for (let j = 0; j < RAD; j++) flip ? idx.push(ci, base + j + 1, base + j) : idx.push(ci, base + j, base + j + 1);
  }
  geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.setIndex(idx);
  return geo;
}
