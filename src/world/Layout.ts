import * as THREE from 'three';

/**
 * World layout (metres). The road runs along X; the shop faces +Z towards it.
 * Kerala drives on the left: traffic heading +X uses the near lane (z≈8.6).
 */
export const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

export const SHOP = {
  minX: -5.5, maxX: 5.5, backZ: -4, frontZ: 3.5, verandahZ: 5.6, floorY: 0.15,
  counterZ: -1.2, counterMinX: -5.5, counterMaxX: 2.6, counterTop: 1.0, counterDepth: 0.7,
  backBenchZ: -3.55, backBenchTop: 0.92,
};
export const ROAD = { nearEdge: 7.0, farEdge: 13.0, laneNear: 8.6, laneFar: 11.4, drainNear: 6.5, walkNear: 7.35 };
export const JUNCTION_X = -24;
export const BUS_STOP = V(14, 0, 5.4);
/** Things people look at: the ad inside the bus shelter, the Anjooran poster inside the shop. */
export const BUS_AD = V(BUS_STOP.x, 1.42, BUS_STOP.z - 0.76);

export const SPOTS = {
  playerStart: V(0.5, 0, -2.4),
  // on the back platform
  crate: V(-4.4, SHOP.backBenchTop, -3.55),
  tins: V(-3.0, SHOP.backBenchTop, -3.6),
  stove: V(-1.3, SHOP.backBenchTop, -3.55),
  kettle: V(-1.65, SHOP.backBenchTop + 0.12, -3.55),
  milkPan: V(-0.9, SHOP.backBenchTop + 0.12, -3.55),
  pour: V(0.15, SHOP.backBenchTop, -3.45),
  waterJug: V(1.1, SHOP.backBenchTop, -3.6),
  radio: V(2.3, 1.62, -3.78),
  basin: V(4.7, 0.85, -3.3),
  switchboard: V(3.4, 1.45, -3.97),
  // on the front counter
  cabinet: V(-3.3, SHOP.counterTop, -1.2),
  jars: V(-1.2, SHOP.counterTop, -1.15),
  glassTray: V(0.2, SHOP.counterTop, -1.35),
  cashTin: V(1.6, SHOP.counterTop, -1.35),
  scale: V(2.2, SHOP.counterTop, -1.3),
  newspaper: V(-0.45, SHOP.counterTop, -1.0),
  fan: V(0, 2.95, 0.8),
  tube: V(0, 2.75, -3.9),
  clock: V(-5.45, 2.1, -2.2),
  shutterHandle: V(0, 1.1, 3.4),
};

/** Where customers stand to order / pay (in front of the counter). */
export const ORDER_SPOTS = [V(0.9, 0, -0.45), V(-0.2, 0, -0.45), V(1.9, 0, -0.35)];
export const PAY_POINTS = ORDER_SPOTS.map((p) => V(p.x, SHOP.counterTop + 0.01, -0.95));

export interface SeatDef { id: string; pos: THREE.Vector3; rotY: number; height: number; node: string; tablePos?: THREE.Vector3; kind: 'bench' | 'chair'; outdoor?: boolean }
/** rotY: direction the seated person faces (0 = facing +Z). */
export const SEATS: SeatDef[] = [
  // left table (long axis Z) – benches either side
  { id: 'L1', pos: V(-4.85, 0, 0.6), rotY: Math.PI / 2, height: 0.47, node: 'leftA', tablePos: V(-4.15, 0.78, 0.6), kind: 'bench' },
  { id: 'L2', pos: V(-4.85, 0, 1.7), rotY: Math.PI / 2, height: 0.47, node: 'leftA', tablePos: V(-4.15, 0.78, 1.7), kind: 'bench' },
  { id: 'L3', pos: V(-3.35, 0, 0.6), rotY: -Math.PI / 2, height: 0.47, node: 'leftB', tablePos: V(-3.95, 0.78, 0.7), kind: 'bench' },
  { id: 'L4', pos: V(-3.35, 0, 1.7), rotY: -Math.PI / 2, height: 0.47, node: 'leftB', tablePos: V(-3.95, 0.78, 1.6), kind: 'bench' },
  // middle table (long axis X)
  { id: 'M1', pos: V(-1.3, 0, 0.75), rotY: 0, height: 0.47, node: 'midA', tablePos: V(-1.3, 0.78, 1.3), kind: 'bench' },
  { id: 'M2', pos: V(-0.2, 0, 0.75), rotY: 0, height: 0.47, node: 'midA', tablePos: V(-0.2, 0.78, 1.3), kind: 'bench' },
  { id: 'M3', pos: V(-1.3, 0, 2.25), rotY: Math.PI, height: 0.47, node: 'midB', tablePos: V(-1.3, 0.78, 1.7), kind: 'bench' },
  { id: 'M4', pos: V(-0.2, 0, 2.25), rotY: Math.PI, height: 0.47, node: 'midB', tablePos: V(-0.2, 0.78, 1.7), kind: 'bench' },
  // right wall bench (quiet corner)
  { id: 'R1', pos: V(4.95, 0, 1.1), rotY: -Math.PI / 2, height: 0.47, node: 'right', tablePos: V(4.2, 0.62, 1.55), kind: 'bench' },
  { id: 'R2', pos: V(4.95, 0, 2.1), rotY: -Math.PI / 2, height: 0.47, node: 'right', tablePos: V(4.2, 0.62, 1.95), kind: 'bench' },
  // verandah plastic chairs
  { id: 'V1', pos: V(-3.6, 0, 4.6), rotY: Math.PI * 0.85, height: 0.45, node: 'verL', kind: 'chair', outdoor: true },
  { id: 'V2', pos: V(-2.5, 0, 4.7), rotY: Math.PI * 1.1, height: 0.45, node: 'verL', kind: 'chair', outdoor: true },
  { id: 'V3', pos: V(3.0, 0, 4.6), rotY: Math.PI * 0.9, height: 0.45, node: 'verR', kind: 'chair', outdoor: true },
  { id: 'V4', pos: V(4.1, 0, 4.7), rotY: Math.PI * 1.15, height: 0.45, node: 'verR', kind: 'chair', outdoor: true },
];

/** Standing shelter spots under the awning, used by passers-by in rain. */
/** Where customers stand when they must wait (shutter down, rain, counter full). One person per spot. */
export const WAIT_SPOTS = [V(-4.8, 0, 5.25), V(-1.5, 0, 5.3), V(-0.5, 0, 5.3), V(0.5, 0, 5.3), V(1.5, 0, 5.3), V(2.3, 0, 5.35), V(4.9, 0, 5.2),
  V(-5.0, 0, 3.9), V(5.0, 0, 3.9), V(-1.1, 0, 4.35), V(1.2, 0, 4.3), V(-4.4, 0, 4.4)];
/** A short line inside, by the aisle, for when all three counter spots are taken. */
export const QUEUE_SPOTS = [V(2.2, 0, 0.6), V(2.2, 0, 1.4), V(2.2, 0, 2.2), V(1.4, 0, 2.8), V(2.5, 0, 3.0)];
export const SHELTER_SPOTS = [V(-4.6, 0, 5.1), V(-1.0, 0, 5.2), V(1.0, 0, 5.15), V(2.2, 0, 5.3), V(4.9, 0, 5.1), V(-5.0, 0, 3.9)];

/** Ground height lookup (shop floor & verandah are a raised slab). */
export function groundHeight(x: number, z: number): number {
  if (x > SHOP.minX - 0.15 && x < SHOP.maxX + 0.15 && z > SHOP.backZ - 0.1 && z < SHOP.verandahZ) return SHOP.floorY;
  if (x > -6.2 && x < 6.2 && z >= SHOP.verandahZ && z < ROAD.nearEdge - 0.1) return 0.06;
  return 0;
}

/** Waypoint graph for NPC navigation. */
export const NAV_NODES: Record<string, THREE.Vector3> = {
  eastFar: V(48, 0, ROAD.walkNear), east: V(9, 0, ROAD.walkNear), frontE: V(3.2, 0, 6.3), front: V(0.6, 0, 6.3), frontW: V(-3.4, 0, 6.3),
  west: V(-9, 0, ROAD.walkNear), junction: V(JUNCTION_X + 1.5, 0, ROAD.walkNear), westFar: V(-48, 0, ROAD.walkNear),
  north: V(JUNCTION_X + 1.5, 0, 45), busStop: V(BUS_STOP.x, 0, 6.6),
  verL: V(-3.0, 0, 5.15), verC: V(0.6, 0, 4.9), verR: V(3.5, 0, 5.1),
  entry: V(1.9, 0, 3.0), aisle: V(1.9, 0, 1.5), aisleBack: V(1.8, 0, 0.0),
  counter: V(0.9, 0, -0.45), counterW: V(-0.6, 0, -0.35),
  midA: V(-0.75, 0, 0.1), midB: V(-0.75, 0, 2.95), leftA: V(-4.85, 0, -0.2), leftB: V(-2.6, 0, 1.15),
  right: V(4.75, 0, 2.55),
};
export const NAV_EDGES: [string, string][] = [
  ['eastFar', 'busStop'], ['busStop', 'east'], ['eastFar', 'east'], ['east', 'frontE'], ['frontE', 'front'], ['front', 'frontW'], ['frontW', 'west'],
  ['west', 'junction'], ['junction', 'westFar'], ['junction', 'north'],
  ['frontE', 'verR'], ['front', 'verC'], ['frontW', 'verL'], ['verL', 'verC'], ['verC', 'verR'],
  ['verC', 'entry'], ['verR', 'entry'], ['entry', 'aisle'], ['aisle', 'aisleBack'], ['aisleBack', 'counter'], ['counter', 'counterW'],
  ['aisleBack', 'midA'], ['counterW', 'midA'], ['midA', 'leftB'], ['counterW', 'leftA'], ['leftA', 'leftB'],
  ['verC', 'midB'], ['midB', 'leftB'], ['aisle', 'right'], ['verR', 'right'], ['entry', 'midB'],
];

export const SHOP_POSTER = V(SHOP.maxX, 1.75, 2.85);
/** The two framed photos on the back wall: the owner's photo (the muthalali; the player is his shopkeeper), and the Bengaluru group photo beside it. */
export const SHOP_PHOTO = V(4.1, 2.0, SHOP.backZ);
export const SHOP_GROUP_PHOTO = V(4.78, 2.0, SHOP.backZ);
