/** Simple XZ axis-aligned box colliders with circle-vs-box resolution. */
export interface Box { minX: number; maxX: number; minZ: number; maxZ: number; maxY?: number; tag?: string }

export class Collision {
  boxes: Box[] = [];
  add(minX: number, minZ: number, maxX: number, maxZ: number, maxY = 3, tag?: string) {
    this.boxes.push({ minX: Math.min(minX, maxX), maxX: Math.max(minX, maxX), minZ: Math.min(minZ, maxZ), maxZ: Math.max(minZ, maxZ), maxY, tag });
  }
  /** Add a box by center + half extents, rotated by 0/90 deg only. */
  addCentered(cx: number, cz: number, hx: number, hz: number, rotY = 0, maxY = 3, tag?: string) {
    const swap = Math.abs(Math.sin(rotY)) > 0.7;
    const ax = swap ? hz : hx, az = swap ? hx : hz;
    this.add(cx - ax, cz - az, cx + ax, cz + az, maxY, tag);
  }
  removeTag(tag: string) { this.boxes = this.boxes.filter((b) => b.tag !== tag); }
  /** Push a circle at (x,z) out of all boxes. Returns corrected position. */
  resolve(x: number, z: number, r: number, feetY = 0): [number, number] {
    for (let iter = 0; iter < 3; iter++) {
      for (const b of this.boxes) {
        if (b.maxY !== undefined && feetY > b.maxY) continue;
        const cx = Math.max(b.minX, Math.min(x, b.maxX));
        const cz = Math.max(b.minZ, Math.min(z, b.maxZ));
        const dx = x - cx, dz = z - cz;
        const d2 = dx * dx + dz * dz;
        if (d2 < r * r) {
          if (d2 > 1e-8) {
            const d = Math.sqrt(d2);
            x = cx + (dx / d) * r;
            z = cz + (dz / d) * r;
          } else {
            // inside: push out along smallest axis
            const pl = x - b.minX, pr = b.maxX - x, pb = z - b.minZ, pf = b.maxZ - z;
            const m = Math.min(pl, pr, pb, pf);
            if (m === pl) x = b.minX - r; else if (m === pr) x = b.maxX + r; else if (m === pb) z = b.minZ - r; else z = b.maxZ + r;
          }
        }
      }
    }
    return [x, z];
  }
}
