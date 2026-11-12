import * as THREE from 'three';
import { Assets } from './Assets';
import { olaThatchTexture, olaWeaveTexture } from './Textures';

/** Shared, cohesive material palette (stylised, slightly weathered). */
export function makeMaterials() {
  const std = (color: number, rough = 0.85, extra: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color, roughness: rough, ...extra });
  const weave = olaWeaveTexture(); weave.repeat.set(2, 1.5);
  const thatch = olaThatchTexture(); thatch.repeat.set(3, 2);
  return {
    asphalt: Assets.mat('asphalt_02', 6, 1, { color: 0x8a8a8a, roughness: 0.92 }),
    laterite: Assets.mat('red_laterite_soil_stones', 1, 1, { color: 0xd0896a }),
    soil: Assets.mat('red_dirt_mud_01', 8, 8, { color: 0xb07a58 }),
    concrete: Assets.mat('concrete_floor_worn_001', 3, 3, { color: 0xb9b2a5 }),
    plaster: Assets.mat('worn_plaster_wall', 2, 1, { color: 0xf0e2b8 }),
    plasterBlue: Assets.mat('worn_plaster_wall', 2, 1, { color: 0x9fc6c8 }),
    plasterGreen: Assets.mat('worn_plaster_wall', 2, 1, { color: 0xb8d0a0 }),
    plasterPink: Assets.mat('worn_plaster_wall', 2, 1, { color: 0xe6b9a8 }),
    plasterWhite: Assets.mat('worn_plaster_wall', 2, 1, { color: 0xeeeeE4 }),
    tin: Assets.mat('rusty_corrugated_iron', 2, 2, { color: 0xc8c4bc, metalness: 0.2, roughness: 0.7 }),
    shutter: Assets.mat('rusty_metal_shutter', 3, 1, { color: 0xb8c0b4, metalness: 0.15, roughness: 0.7 }),
    planks: Assets.mat('weathered_planks', 1, 1, { color: 0xa88a66 }),
    counterWood: Assets.mat('wood_table_worn', 2, 1, { color: 0x9a7552 }),
    bark: Assets.mat('palm_tree_bark', 1, 4, { color: 0x9a8a78 }),
    olaWall: new THREE.MeshStandardMaterial({ map: weave, roughness: 0.95, side: THREE.DoubleSide }),
    olaRoof: new THREE.MeshStandardMaterial({ map: thatch, roughness: 1, side: THREE.DoubleSide }),
    wood: std(0x7a5634, 0.8),
    darkWood: std(0x4a321e, 0.8),
    pole: std(0x5e4630, 0.9),
    roofTile: std(0xa4523a, 0.85),
    roofTileDark: std(0x7e3b2a, 0.85),
    aluminium: std(0xc9ccd0, 0.35, { metalness: 0.85 }),
    steel: std(0xdfe3e6, 0.25, { metalness: 0.95 }),
    brass: std(0xc9a14a, 0.35, { metalness: 0.9 }),
    glass: new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.05, transmission: 0, transparent: true, opacity: 0.18, metalness: 0, depthWrite: false }),
    cabinetGlass: new THREE.MeshStandardMaterial({ color: 0xdff2ff, roughness: 0.05, transparent: true, opacity: 0.12, depthWrite: false }),
    black: std(0x1c1c1c, 0.6),
    red: std(0xb32a22, 0.6),
    cylinderRed: std(0xc0281e, 0.4, { metalness: 0.4 }),
    white: std(0xf2f0ea, 0.7),
    cement: std(0x9c978e, 0.95),
    drainWater: new THREE.MeshStandardMaterial({ color: 0x2c3328, roughness: 0.15, metalness: 0.2 }),
    leaf: std(0x3f7a2c, 0.8, { side: THREE.DoubleSide }),
    leafDark: std(0x2d5a22, 0.85, { side: THREE.DoubleSide }),
    leafLight: std(0x6f9a35, 0.8, { side: THREE.DoubleSide }),
    banana: std(0x5d9a3a, 0.75, { side: THREE.DoubleSide }),
    grass: std(0x4f7a2e, 1),
    wire: new THREE.LineBasicMaterial({ color: 0x151515 }),
    emissiveTube: new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xf4fbff, emissiveIntensity: 0 }),
    emissiveBulb: new THREE.MeshStandardMaterial({ color: 0xfff1c0, emissive: 0xffc870, emissiveIntensity: 0 }),
    flame: new THREE.MeshBasicMaterial({ color: 0x4f8dff, transparent: true, opacity: 0.85 }),
    hill: new THREE.MeshBasicMaterial({ color: 0x3d5a3a, fog: false }),
    hillFar: new THREE.MeshBasicMaterial({ color: 0x5a7466, fog: false }),
  };
}
export type Mats = ReturnType<typeof makeMaterials>;
