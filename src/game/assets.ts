import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import { MODEL_PATHS, PALETTE } from './config';
import type { EnemyKind } from './types';

export type AssetKind = 'hero' | EnemyKind | 'obelisk' | 'chest';

export interface AnimActionMap {
  idle?: THREE.AnimationAction;
  walk?: THREE.AnimationAction;
  run?: THREE.AnimationAction;
}

export interface EmissiveBaseline {
  mat: THREE.MeshStandardMaterial;
  color: THREE.Color;
  intensity: number;
}

export interface AssetInstance {
  kind: AssetKind;
  root: THREE.Group;
  visual: THREE.Object3D;
  mixer: THREE.AnimationMixer | null;
  actions: AnimActionMap;
  materials: THREE.MeshStandardMaterial[];
  baseEmissives: EmissiveBaseline[];
  isRealModel: boolean;
  height: number;
  dispose: () => void;
}

interface ModelTemplate {
  scene: THREE.Object3D;
  height: number;
  idleClip: THREE.AnimationClip | null;
  walkClip: THREE.AnimationClip | null;
  runClip: THREE.AnimationClip | null;
  hasSkinnedMesh: boolean;
}

export const TARGET_HEIGHTS: Record<AssetKind, number> = {
  hero: 2.0,
  boss: 4.9,
  golem: 2.3,
  crawler: 0.95,
  sentinel: 1.85,
  hound: 1.4,
  obelisk: 7.2,
  chest: 1.1,
};

const MODEL_EMISSIVE_TINTS: Partial<Record<AssetKind, { color: string; intensity: number }>> = {
  hero: { color: PALETTE.cyan, intensity: 0.14 },
  boss: { color: PALETTE.gold, intensity: 0.22 },
  golem: { color: PALETTE.orange, intensity: 0.28 },
  crawler: { color: PALETTE.crimson, intensity: 0.32 },
  sentinel: { color: PALETTE.purple, intensity: 0.28 },
  hound: { color: PALETTE.magenta, intensity: 0.28 },
  obelisk: { color: PALETTE.cyan, intensity: 0.18 },
  chest: { color: PALETTE.gold, intensity: 0.22 },
};

// Shared procedural material helper
function stdMat(
  color: string | number,
  opts: {
    roughness?: number;
    metalness?: number;
    emissive?: string | number;
    emissiveIntensity?: number;
    transparent?: boolean;
    opacity?: number;
    side?: THREE.Side;
    flatShading?: boolean;
  } = {},
): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color,
    roughness: opts.roughness ?? 0.38,
    metalness: opts.metalness ?? 0.55,
    emissive: opts.emissive !== undefined ? new THREE.Color(opts.emissive) : new THREE.Color(0x000000),
    emissiveIntensity: opts.emissiveIntensity ?? 0,
    transparent: opts.transparent ?? false,
    opacity: opts.opacity ?? 1,
    side: opts.side ?? THREE.FrontSide,
    flatShading: opts.flatShading ?? false,
  });
}

function enableShadows(obj: THREE.Object3D, cast = true, receive = true): void {
  obj.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) {
      const mesh = child as THREE.Mesh;
      mesh.castShadow = cast;
      mesh.receiveShadow = receive;
      if ((mesh as THREE.SkinnedMesh).isSkinnedMesh) {
        mesh.frustumCulled = false;
      }
    }
  });
}

function collectAndCloneMaterials(root: THREE.Object3D): {
  materials: THREE.MeshStandardMaterial[];
  baseEmissives: EmissiveBaseline[];
} {
  const materials: THREE.MeshStandardMaterial[] = [];
  const baseEmissives: EmissiveBaseline[] = [];
  const clonedMap = new Map<THREE.Material, THREE.Material>();

  root.traverse((child) => {
    if (!(child as THREE.Mesh).isMesh) return;
    const mesh = child as THREE.Mesh;
    const cloneSingle = (mat: THREE.Material): THREE.Material => {
      const cached = clonedMap.get(mat);
      if (cached) return cached;
      const cloned = mat.clone();
      clonedMap.set(mat, cloned);
      if ((cloned as THREE.MeshStandardMaterial).isMeshStandardMaterial) {
        const std = cloned as THREE.MeshStandardMaterial;
        materials.push(std);
        baseEmissives.push({
          mat: std,
          color: std.emissive.clone(),
          intensity: std.emissiveIntensity,
        });
      }
      return cloned;
    };

    if (Array.isArray(mesh.material)) {
      mesh.material = mesh.material.map(cloneSingle);
    } else if (mesh.material) {
      mesh.material = cloneSingle(mesh.material);
    }
  });

  return { materials, baseEmissives };
}

function normalizeModel(object: THREE.Object3D, targetHeight: number, kind: AssetKind): THREE.Group {
  const wrapper = new THREE.Group();
  wrapper.add(object);
  wrapper.updateMatrixWorld(true);

  const box = new THREE.Box3().setFromObject(object);
  const size = new THREE.Vector3();
  box.getSize(size);

  const height = size.y > 0.0001 ? size.y : 1;
  const scale = targetHeight / height;
  object.scale.multiplyScalar(scale);
  wrapper.updateMatrixWorld(true);

  const scaledBox = new THREE.Box3().setFromObject(object);
  const center = new THREE.Vector3();
  scaledBox.getCenter(center);

  // Align bottom to y = 0 and center X/Z at origin
  object.position.x -= center.x;
  object.position.z -= center.z;
  object.position.y -= scaledBox.min.y;

  const tint = MODEL_EMISSIVE_TINTS[kind];
  const seenMats = new Set<THREE.Material>();

  object.traverse((child) => {
    if (!(child as THREE.Mesh).isMesh) return;
    const mesh = child as THREE.Mesh;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    if ((mesh as THREE.SkinnedMesh).isSkinnedMesh) {
      mesh.frustumCulled = false;
    }

    const tuneMat = (mat: THREE.Material) => {
      if (seenMats.has(mat)) return;
      seenMats.add(mat);
      if ((mat as THREE.MeshStandardMaterial).isMeshStandardMaterial) {
        const std = mat as THREE.MeshStandardMaterial;
        // Ensure crisp stylized PBR contrast under dramatic arena lighting
        std.roughness = THREE.MathUtils.clamp(std.roughness, 0.22, 0.82);
        std.metalness = THREE.MathUtils.clamp(std.metalness, 0.05, 0.9);
        if (tint && std.emissiveIntensity < tint.intensity * 0.5) {
          // Only nudge materials that don't already have strong authored emissive glow
          const lum = std.emissive.r + std.emissive.g + std.emissive.b;
          if (lum < 0.05) {
            std.emissive.set(tint.color);
            std.emissiveIntensity = tint.intensity;
          }
        }
        std.needsUpdate = true;
      }
    };

    if (Array.isArray(mesh.material)) {
      mesh.material.forEach(tuneMat);
    } else if (mesh.material) {
      tuneMat(mesh.material);
    }
  });

  return wrapper;
}

function hasSkinnedMesh(obj: THREE.Object3D): boolean {
  let found = false;
  obj.traverse((child) => {
    if ((child as THREE.SkinnedMesh).isSkinnedMesh) {
      found = true;
    }
  });
  return found;
}

// =====================================================================
//  PROCEDURAL FALLBACK BUILDERS (Stylized Celestial Sci-Fi Craft)
// =====================================================================

export function createProceduralHero(): THREE.Group {
  const g = new THREE.Group();

  const armorDark = stdMat('#19243d', { roughness: 0.32, metalness: 0.72 });
  const armorMid = stdMat('#273a61', { roughness: 0.28, metalness: 0.65 });
  const armorLight = stdMat('#8fb8e6', { roughness: 0.25, metalness: 0.78 });
  const cyanGlow = stdMat(PALETTE.cyan, {
    roughness: 0.15,
    metalness: 0.2,
    emissive: PALETTE.cyan,
    emissiveIntensity: 2.2,
  });
  const goldTrim = stdMat(PALETTE.gold, {
    roughness: 0.22,
    metalness: 0.88,
    emissive: PALETTE.gold,
    emissiveIntensity: 0.22,
  });

  // Boots & Legs
  for (const side of [-1, 1]) {
    const leg = new THREE.Group();
    leg.position.set(side * 0.2, 0.0, 0);

    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.22, 0.34), armorDark);
    boot.position.set(0, 0.11, 0.05);
    leg.add(boot);

    const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.42, 8), armorMid);
    shin.position.set(0, 0.4, 0);
    leg.add(shin);

    const kneeVent = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.08, 0.08), cyanGlow);
    kneeVent.position.set(0, 0.52, 0.11);
    leg.add(kneeVent);

    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.11, 0.36, 8), armorDark);
    thigh.position.set(0, 0.72, 0);
    leg.add(thigh);

    g.add(leg);
  }

  // Pelvis / Belt
  const pelvis = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.23, 0.22, 8), armorDark);
  pelvis.position.set(0, 0.92, 0);
  g.add(pelvis);

  const beltCore = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.09, 0.12), goldTrim);
  beltCore.position.set(0, 0.93, 0.21);
  g.add(beltCore);

  // Sculpted Torso
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.37, 0.26, 0.58, 8), armorMid);
  torso.position.set(0, 1.28, 0);
  torso.scale.set(1.05, 1, 0.72);
  g.add(torso);

  const chestPlate = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.32, 0.24), armorLight);
  chestPlate.position.set(0, 1.36, 0.15);
  g.add(chestPlate);

  // Glowing Chest Reactor Core
  const reactorRing = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.025, 8, 16), goldTrim);
  reactorRing.position.set(0, 1.36, 0.28);
  g.add(reactorRing);

  const reactor = new THREE.Mesh(new THREE.OctahedronGeometry(0.085, 0), cyanGlow);
  reactor.position.set(0, 1.36, 0.29);
  reactor.scale.set(1, 1, 0.6);
  g.add(reactor);

  // Layered Pauldrons & Arms with Twin Plasma Blasters
  for (const side of [-1, 1]) {
    const pauldron = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.2, 0.34), armorLight);
    pauldron.position.set(side * 0.45, 1.47, 0);
    pauldron.rotation.z = side * -0.28;
    g.add(pauldron);

    const trim = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.045, 0.36), cyanGlow);
    trim.position.set(side * 0.46, 1.38, 0);
    trim.rotation.z = side * -0.28;
    g.add(trim);

    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.085, 0.46, 8), armorDark);
    arm.position.set(side * 0.48, 1.15, 0.06);
    arm.rotation.x = -0.35;
    g.add(arm);

    // Forearm blaster angled forward (+Z)
    const gauntlet = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 0.42), armorMid);
    gauntlet.position.set(side * 0.48, 0.99, 0.28);
    g.add(gauntlet);

    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.055, 0.22, 8), cyanGlow);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(side * 0.48, 0.99, 0.54);
    g.add(barrel);
  }

  // Helmet & Glowing Visor
  const head = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.18, 0.3, 8), armorLight);
  head.position.set(0, 1.74, 0.02);
  head.scale.set(0.95, 1, 1.08);
  g.add(head);

  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), armorDark);
  dome.position.set(0, 1.83, 0.01);
  dome.scale.set(0.98, 0.85, 1.08);
  g.add(dome);

  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.08, 0.12), cyanGlow);
  visor.position.set(0, 1.75, 0.17);
  g.add(visor);

  // Swept crest
  const crest = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.18, 0.32), goldTrim);
  crest.position.set(0, 1.94, -0.04);
  crest.rotation.x = -0.35;
  g.add(crest);

  // Jetpack & Twin Swept Thruster Fins
  const pack = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.44, 0.22), armorDark);
  pack.position.set(0, 1.32, -0.26);
  g.add(pack);

  for (const side of [-1, 1]) {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.46, 0.28), armorLight);
    fin.position.set(side * 0.28, 1.38, -0.36);
    fin.rotation.y = side * 0.28;
    fin.rotation.z = side * -0.32;
    g.add(fin);

    const thruster = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.08, 0.16, 8), cyanGlow);
    thruster.position.set(side * 0.13, 1.07, -0.29);
    g.add(thruster);
  }

  // Energy scarf/cape ribbon
  const cape = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.72, 0.04), stdMat('#113a5e', {
    roughness: 0.45,
    metalness: 0.2,
    emissive: PALETTE.cyan,
    emissiveIntensity: 0.45,
    transparent: true,
    opacity: 0.85,
  }));
  cape.position.set(0, 0.9, -0.38);
  cape.rotation.x = 0.22;
  g.add(cape);

  enableShadows(g);
  return g;
}

export function createProceduralBoss(): THREE.Group {
  const g = new THREE.Group();

  const obsidian = stdMat('#141121', { roughness: 0.34, metalness: 0.72 });
  const plate = stdMat('#2b2042', { roughness: 0.28, metalness: 0.68 });
  const gold = stdMat(PALETTE.gold, {
    roughness: 0.2,
    metalness: 0.92,
    emissive: PALETTE.gold,
    emissiveIntensity: 0.45,
  });
  const magma = stdMat(PALETTE.crimson, {
    roughness: 0.18,
    metalness: 0.15,
    emissive: PALETTE.crimson,
    emissiveIntensity: 2.3,
  });
  const solar = stdMat('#ff9e00', {
    roughness: 0.15,
    metalness: 0.2,
    emissive: '#ff7b00',
    emissiveIntensity: 2.0,
  });

  // Heavy Armored Legs
  for (const side of [-1, 1]) {
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.42, 0.95), obsidian);
    foot.position.set(side * 0.65, 0.21, 0.12);
    g.add(foot);

    const greave = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.44, 1.05, 8), plate);
    greave.position.set(side * 0.65, 0.88, 0);
    g.add(greave);

    const knee = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), gold);
    knee.position.set(side * 0.65, 1.25, 0.36);
    g.add(knee);

    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.34, 0.9, 8), obsidian);
    thigh.position.set(side * 0.6, 1.72, 0);
    g.add(thigh);
  }

  // Waist & Armored Tassets
  const waist = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.62, 0.55, 8), obsidian);
  waist.position.set(0, 2.2, 0);
  g.add(waist);

  const belt = new THREE.Mesh(new THREE.TorusGeometry(0.72, 0.1, 8, 12), gold);
  belt.rotation.x = Math.PI / 2;
  belt.position.set(0, 2.35, 0);
  g.add(belt);

  // Colossal Chest & Burning Core Furnace
  const chest = new THREE.Mesh(new THREE.CylinderGeometry(1.22, 0.78, 1.45, 8), plate);
  chest.position.set(0, 3.12, 0);
  chest.scale.set(1.08, 1, 0.76);
  g.add(chest);

  const rib = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.24, 1.05), gold);
  rib.position.set(0, 3.55, 0.08);
  g.add(rib);

  const coreFrame = new THREE.Mesh(new THREE.OctahedronGeometry(0.45, 0), gold);
  coreFrame.position.set(0, 3.15, 0.72);
  coreFrame.scale.set(1, 1.25, 0.55);
  g.add(coreFrame);

  const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), magma);
  core.position.set(0, 3.15, 0.8);
  core.scale.set(1, 1.3, 0.6);
  g.add(core);

  // Spiked Pauldrons & Massive Gauntlets
  for (const side of [-1, 1]) {
    const pauldron = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.65, 1.05), obsidian);
    pauldron.position.set(side * 1.45, 3.65, 0);
    pauldron.rotation.z = side * -0.32;
    g.add(pauldron);

    const spike = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.9, 6), gold);
    spike.position.set(side * 1.72, 4.22, 0);
    spike.rotation.z = side * -0.45;
    g.add(spike);

    const upperArm = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.25, 1.0, 8), plate);
    upperArm.position.set(side * 1.52, 2.85, 0.12);
    g.add(upperArm);

    const forearm = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.95, 0.58), obsidian);
    forearm.position.set(side * 1.55, 2.02, 0.35);
    forearm.rotation.x = -0.32;
    g.add(forearm);

    const knuckle = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.18, 0.16), solar);
    knuckle.position.set(side * 1.55, 1.72, 0.66);
    g.add(knuckle);
  }

  // Massive Energy Halberd / Chrono Blade in right hand
  const staff = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 4.2, 8), gold);
  staff.position.set(1.62, 2.5, 0.95);
  staff.rotation.x = 0.28;
  g.add(staff);

  const blade = new THREE.Mesh(new THREE.ConeGeometry(0.42, 1.85, 4), magma);
  blade.position.set(1.62, 4.15, 1.5);
  blade.rotation.x = 0.28;
  blade.scale.set(0.32, 1, 1.25);
  g.add(blade);

  // Crowned Horned Helmet
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.48, 0.35, 8), obsidian);
  neck.position.set(0, 3.92, 0.04);
  g.add(neck);

  const head = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.72, 0.72), plate);
  head.position.set(0, 4.25, 0.08);
  g.add(head);

  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.1, 0.12), solar);
    eye.position.set(side * 0.16, 4.26, 0.44);
    g.add(eye);

    const horn = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.85, 6), gold);
    horn.position.set(side * 0.42, 4.65, 0.02);
    horn.rotation.z = side * -0.5;
    horn.rotation.x = 0.15;
    g.add(horn);
  }

  // Towering Halo Chrono-Gear Ring behind shoulders
  const halo = new THREE.Mesh(new THREE.TorusGeometry(1.45, 0.11, 10, 24), gold);
  halo.position.set(0, 3.95, -0.78);
  g.add(halo);

  const haloInner = new THREE.Mesh(new THREE.TorusGeometry(1.05, 0.06, 8, 16), magma);
  haloInner.position.set(0, 3.95, -0.78);
  g.add(haloInner);

  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const tick = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.35, 0.1), gold);
    tick.position.set(Math.cos(a) * 1.45, 3.95 + Math.sin(a) * 1.45, -0.78);
    tick.rotation.z = a + Math.PI / 2;
    g.add(tick);
  }

  enableShadows(g);
  return g;
}

export function createProceduralGolem(): THREE.Group {
  const g = new THREE.Group();

  const basalt = stdMat('#261e29', { roughness: 0.72, metalness: 0.25, flatShading: true });
  const rockLight = stdMat('#3d2f42', { roughness: 0.65, metalness: 0.3, flatShading: true });
  const magma = stdMat(PALETTE.orange, {
    roughness: 0.25,
    metalness: 0.1,
    emissive: PALETTE.orange,
    emissiveIntensity: 2.1,
  });

  // Heavy Stump Legs
  for (const side of [-1, 1]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.72, 0.46), basalt);
    leg.position.set(side * 0.4, 0.36, 0);
    g.add(leg);

    const crack = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.45, 0.48), magma);
    crack.position.set(side * 0.4, 0.38, 0);
    g.add(crack);
  }

  // Broad Chunky Torso
  const torso = new THREE.Mesh(new THREE.DodecahedronGeometry(0.76, 0), basalt);
  torso.position.set(0, 1.32, 0);
  torso.scale.set(1.22, 0.96, 0.9);
  g.add(torso);

  const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), magma);
  core.position.set(0, 1.32, 0.56);
  g.add(core);

  // Craggy Shoulder Plates & Boulder Fists
  for (const side of [-1, 1]) {
    const shoulder = new THREE.Mesh(new THREE.DodecahedronGeometry(0.42, 0), rockLight);
    shoulder.position.set(side * 0.88, 1.66, 0);
    g.add(shoulder);

    const fist = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.78, 0.54), basalt);
    fist.position.set(side * 0.98, 0.92, 0.18);
    fist.rotation.z = side * 0.12;
    fist.rotation.x = -0.18;
    g.add(fist);

    const glowBand = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.12, 0.56), magma);
    glowBand.position.set(side * 0.98, 0.95, 0.18);
    glowBand.rotation.z = side * 0.12;
    g.add(glowBand);
  }

  // Head & Molten Horns
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.48, 0.52), rockLight);
  head.position.set(0, 1.98, 0.16);
  g.add(head);

  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.12, 0.12), magma);
  visor.position.set(0, 2.0, 0.4);
  g.add(visor);

  for (const side of [-1, 1]) {
    const horn = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.34, 5), magma);
    horn.position.set(side * 0.25, 2.24, 0.1);
    horn.rotation.z = side * -0.35;
    g.add(horn);
  }

  enableShadows(g);
  return g;
}

export function createProceduralCrawler(): THREE.Group {
  const g = new THREE.Group();

  const shell = stdMat('#1c1428', { roughness: 0.3, metalness: 0.65, flatShading: true });
  const rim = stdMat('#3c1a42', { roughness: 0.35, metalness: 0.6 });
  const glow = stdMat(PALETTE.crimson, {
    roughness: 0.15,
    metalness: 0.1,
    emissive: PALETTE.crimson,
    emissiveIntensity: 2.3,
  });

  // Low armored scarab carapace
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.42, 8, 6), shell);
  body.position.set(0, 0.38, -0.04);
  body.scale.set(1.05, 0.62, 1.35);
  g.add(body);

  const spine = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 0.85), glow);
  spine.position.set(0, 0.6, -0.05);
  g.add(spine);

  const plate = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.16, 0.56), rim);
  plate.position.set(0, 0.48, 0.08);
  g.add(plate);

  // Glowing multi-eye cluster facing +Z
  for (const ox of [-0.14, 0, 0.14]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(ox === 0 ? 0.075 : 0.055, 6, 6), glow);
    eye.position.set(ox, 0.42, 0.48);
    g.add(eye);
  }

  // Forward mandibles
  for (const side of [-1, 1]) {
    const fang = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.28, 5), rim);
    fang.position.set(side * 0.2, 0.32, 0.56);
    fang.rotation.x = Math.PI / 2 + 0.15;
    fang.rotation.z = side * 0.28;
    g.add(fang);
  }

  // 6 spiky arachnid scythe legs
  for (const side of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const zOff = (i - 1) * 0.28;
      const legUpper = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.08, 0.09), rim);
      legUpper.position.set(side * 0.46, 0.38, zOff);
      legUpper.rotation.z = side * -0.45;
      legUpper.rotation.y = side * (i - 1) * -0.25;
      g.add(legUpper);

      const legTip = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.42, 5), shell);
      legTip.position.set(side * 0.65, 0.19, zOff);
      legTip.rotation.z = side * 0.22;
      g.add(legTip);
    }
  }

  // Small tail stinger
  const stinger = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.42, 5), glow);
  stinger.position.set(0, 0.66, -0.58);
  stinger.rotation.x = -0.8;
  g.add(stinger);

  enableShadows(g);
  return g;
}

export function createProceduralSentinel(): THREE.Group {
  const g = new THREE.Group();

  const casing = stdMat('#251b47', { roughness: 0.26, metalness: 0.78 });
  const gold = stdMat(PALETTE.gold, { roughness: 0.22, metalness: 0.88 });
  const coreGlow = stdMat(PALETTE.magenta, {
    roughness: 0.12,
    metalness: 0.1,
    emissive: PALETTE.magenta,
    emissiveIntensity: 2.3,
  });
  const purpleGlow = stdMat(PALETTE.purple, {
    roughness: 0.2,
    metalness: 0.2,
    emissive: PALETTE.purple,
    emissiveIntensity: 1.5,
  });

  // Hovering lower tail crystal
  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.62, 6), purpleGlow);
  tail.position.set(0, 0.42, 0);
  tail.rotation.x = Math.PI;
  g.add(tail);

  // Faceted armored crystal core
  const body = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), casing);
  body.position.set(0, 1.15, 0);
  body.scale.set(0.95, 1.25, 0.95);
  g.add(body);

  // Blazing forward-facing eye (+Z)
  const eye = new THREE.Mesh(new THREE.SphereGeometry(0.19, 10, 8), coreGlow);
  eye.position.set(0, 1.16, 0.34);
  g.add(eye);

  // Twin tilted concentric gyro rings
  const ring1 = new THREE.Mesh(new THREE.TorusGeometry(0.68, 0.045, 8, 20), gold);
  ring1.position.set(0, 1.15, 0);
  ring1.rotation.x = 0.65;
  ring1.rotation.y = 0.4;
  g.add(ring1);

  const ring2 = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.035, 8, 20), purpleGlow);
  ring2.position.set(0, 1.15, 0);
  ring2.rotation.x = -0.8;
  ring2.rotation.z = 0.55;
  g.add(ring2);

  // 3 floating armored shield petals
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + Math.PI / 6;
    const petal = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.58, 0.08), casing);
    petal.position.set(Math.cos(a) * 0.58, 1.25, Math.sin(a) * 0.58);
    petal.rotation.y = -a + Math.PI / 2;
    g.add(petal);
  }

  // Crown spire
  const top = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.36, 4), gold);
  top.position.set(0, 1.72, 0);
  g.add(top);

  enableShadows(g);
  return g;
}

export function createProceduralHound(): THREE.Group {
  const g = new THREE.Group();

  const bodyMat = stdMat('#1c1830', { roughness: 0.32, metalness: 0.72, flatShading: true });
  const trimMat = stdMat('#3c2659', { roughness: 0.28, metalness: 0.75 });
  const neon = stdMat(PALETTE.magenta, {
    roughness: 0.15,
    metalness: 0.15,
    emissive: PALETTE.magenta,
    emissiveIntensity: 2.3,
  });

  // Sleek predator chassis facing +Z
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.42, 1.15), bodyMat);
  torso.position.set(0, 0.72, -0.02);
  g.add(torso);

  const chest = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.48, 0.52), trimMat);
  chest.position.set(0, 0.78, 0.32);
  g.add(chest);

  // Dorsal glowing energy spine fins
  for (let i = 0; i < 3; i++) {
    const fin = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.34 - i * 0.05, 4), neon);
    fin.position.set(0, 1.06 - i * 0.04, 0.25 - i * 0.3);
    fin.rotation.x = -0.55;
    g.add(fin);
  }

  // Angular lupine head & glowing jaw/visor
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.3, 0.48), bodyMat);
  head.position.set(0, 0.94, 0.68);
  head.rotation.x = 0.18;
  g.add(head);

  const snout = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.38, 4), trimMat);
  snout.position.set(0, 0.88, 0.96);
  snout.rotation.x = Math.PI / 2 + 0.15;
  snout.rotation.y = Math.PI / 4;
  g.add(snout);

  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.08, 0.14), neon);
  visor.position.set(0, 0.98, 0.82);
  g.add(visor);

  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.28, 4), neon);
    ear.position.set(side * 0.16, 1.18, 0.58);
    ear.rotation.x = -0.35;
    g.add(ear);
  }

  // 4 agile angular legs
  for (const side of [-1, 1]) {
    const fLeg = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.62, 0.16), trimMat);
    fLeg.position.set(side * 0.26, 0.34, 0.42);
    fLeg.rotation.x = -0.18;
    g.add(fLeg);

    const rLeg = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.62, 0.2), bodyMat);
    rLeg.position.set(side * 0.25, 0.34, -0.44);
    rLeg.rotation.x = 0.25;
    g.add(rLeg);

    const fPaw = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.1, 0.22), neon);
    fPaw.position.set(side * 0.26, 0.05, 0.5);
    g.add(fPaw);

    const rPaw = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.1, 0.22), neon);
    rPaw.position.set(side * 0.25, 0.05, -0.36);
    g.add(rPaw);
  }

  // Razor whip tail
  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.72, 4), neon);
  tail.position.set(0, 0.86, -0.85);
  tail.rotation.x = -1.1;
  g.add(tail);

  enableShadows(g);
  return g;
}

export function createProceduralObelisk(): THREE.Group {
  const g = new THREE.Group();

  const stone = stdMat('#151a2e', { roughness: 0.6, metalness: 0.35, flatShading: true });
  const stoneTrim = stdMat('#253154', { roughness: 0.45, metalness: 0.55 });
  const cyan = stdMat(PALETTE.cyan, {
    roughness: 0.15,
    metalness: 0.15,
    emissive: PALETTE.cyan,
    emissiveIntensity: 1.9,
  });

  // Stepped obsidian plinth
  const base1 = new THREE.Mesh(new THREE.CylinderGeometry(1.55, 1.85, 0.45, 6), stone);
  base1.position.y = 0.225;
  g.add(base1);

  const base2 = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.38, 0.42, 6), stoneTrim);
  base2.position.y = 0.66;
  g.add(base2);

  // Tapered monolith shaft
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.82, 4.9, 6), stone);
  shaft.position.y = 3.25;
  g.add(shaft);

  // Inlaid glowing cyan rune strips along 3 faces
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.11, 3.8, 0.08), cyan);
    strip.position.set(Math.sin(a) * 0.64, 3.1, Math.cos(a) * 0.64);
    strip.rotation.y = a;
    strip.rotation.x = -0.075;
    g.add(strip);

    const band = new THREE.Mesh(new THREE.TorusGeometry(0.72 - i * 0.11, 0.045, 6, 6), cyan);
    band.rotation.x = Math.PI / 2;
    band.position.y = 1.9 + i * 1.45;
    g.add(band);
  }

  // Angled halo frame near apex
  const halo = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.06, 8, 24), stoneTrim);
  halo.position.y = 6.2;
  halo.rotation.x = 0.55;
  halo.rotation.z = 0.3;
  g.add(halo);

  // Levitating glowing crystal capstone
  const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.48, 0), cyan);
  crystal.position.y = 6.42;
  crystal.scale.set(0.75, 1.45, 0.75);
  g.add(crystal);

  enableShadows(g);
  return g;
}

export function createProceduralChest(): THREE.Group {
  const g = new THREE.Group();

  const bodyMat = stdMat('#19244a', { roughness: 0.3, metalness: 0.65 });
  const gold = stdMat(PALETTE.gold, {
    roughness: 0.2,
    metalness: 0.92,
    emissive: PALETTE.gold,
    emissiveIntensity: 0.38,
  });
  const seal = stdMat(PALETTE.cyan, {
    roughness: 0.1,
    metalness: 0.2,
    emissive: PALETTE.cyan,
    emissiveIntensity: 2.2,
  });

  // Coffer base
  const base = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.52, 0.78), bodyMat);
  base.position.y = 0.26;
  g.add(base);

  // Gold edge trim brackets
  for (const sx of [-0.55, 0, 0.55]) {
    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.56, 0.84), gold);
    strap.position.set(sx, 0.28, 0);
    g.add(strap);
  }

  // Arched lid
  const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 1.18, 10, 1, false, 0, Math.PI), bodyMat);
  lid.rotation.z = Math.PI / 2;
  lid.position.y = 0.52;
  g.add(lid);

  const lidTrim = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.08, 0.84), gold);
  lidTrim.position.y = 0.52;
  g.add(lidTrim);

  // Glowing lock emblem
  const lock = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0), seal);
  lock.position.set(0, 0.46, 0.43);
  lock.scale.set(0.9, 1.2, 0.5);
  g.add(lock);

  // Floating golden gem crown above chest
  const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 0), gold);
  gem.position.set(0, 1.05, 0);
  g.add(gem);

  enableShadows(g);
  return g;
}

const PROCEDURAL_BUILDERS: Record<AssetKind, () => THREE.Group> = {
  hero: createProceduralHero,
  boss: createProceduralBoss,
  golem: createProceduralGolem,
  crawler: createProceduralCrawler,
  sentinel: createProceduralSentinel,
  hound: createProceduralHound,
  obelisk: createProceduralObelisk,
  chest: createProceduralChest,
};

// =====================================================================
//  ASSET LIBRARY
// =====================================================================

export class AssetLibrary {
  public onProgress?: (loaded: number, total: number, label: string) => void;
  public version = 0; // increments whenever real GLB templates finish loading

  private templates = new Map<AssetKind, ModelTemplate>();
  private proceduralTemplates = new Map<AssetKind, THREE.Group>();
  private loader = new GLTFLoader();
  private loadPromise: Promise<void> | null = null;

  public async loadAll(): Promise<void> {
    if (this.loadPromise) return this.loadPromise;

    this.loadPromise = (async () => {
      const entries: Array<{ key: keyof typeof MODEL_PATHS; label: string }> = [
        { key: 'hero', label: 'Hero' },
        { key: 'heroWalk', label: 'Hero Walk' },
        { key: 'heroRun', label: 'Hero Run' },
        { key: 'boss', label: 'Boss' },
        { key: 'bossWalk', label: 'Boss Walk' },
        { key: 'bossRun', label: 'Boss Run' },
        { key: 'golem', label: 'Golem' },
        { key: 'golemWalk', label: 'Golem Walk' },
        { key: 'crawler', label: 'Crawler' },
        { key: 'sentinel', label: 'Sentinel' },
        { key: 'hound', label: 'Hound' },
        { key: 'obelisk', label: 'Obelisk' },
        { key: 'chest', label: 'Chest' },
      ];

      let completed = 0;
      const total = entries.length;
      const results = new Map<keyof typeof MODEL_PATHS, { scene: THREE.Object3D; animations: THREE.AnimationClip[] } | null>();

      await Promise.all(
        entries.map(async (entry) => {
          const url = MODEL_PATHS[entry.key];
          const gltf = await this.safeLoadGlb(url);
          results.set(entry.key, gltf);
          completed++;
          this.onProgress?.(completed, total, entry.label);
        }),
      );

      const register = (
        kind: AssetKind,
        baseKey: keyof typeof MODEL_PATHS,
        walkKey?: keyof typeof MODEL_PATHS,
        runKey?: keyof typeof MODEL_PATHS,
      ) => {
        const base = results.get(baseKey);
        if (!base) return;

        const targetHeight = TARGET_HEIGHTS[kind];
        const normalized = normalizeModel(base.scene, targetHeight, kind);
        const idleClip = base.animations[0] ?? null;
        const walkClip = walkKey ? (results.get(walkKey)?.animations[0] ?? null) : null;
        const runClip = runKey ? (results.get(runKey)?.animations[0] ?? null) : null;

        this.templates.set(kind, {
          scene: normalized,
          height: targetHeight,
          idleClip,
          walkClip,
          runClip,
          hasSkinnedMesh: hasSkinnedMesh(normalized),
        });
      };

      register('hero', 'hero', 'heroWalk', 'heroRun');
      register('boss', 'boss', 'bossWalk', 'bossRun');
      register('golem', 'golem', 'golemWalk');
      register('crawler', 'crawler');
      register('sentinel', 'sentinel');
      register('hound', 'hound');
      register('obelisk', 'obelisk');
      register('chest', 'chest');

      if (this.templates.size > 0) {
        this.version++;
      }
    })();

    return this.loadPromise;
  }

  private async safeLoadGlb(
    url: string,
  ): Promise<{ scene: THREE.Object3D; animations: THREE.AnimationClip[] } | null> {
    try {
      const res = await fetch(url);
      if (!res.ok) return null;

      const buffer = await res.arrayBuffer();
      if (buffer.byteLength < 12) return null;

      // Verify GLB binary magic 'glTF' (0x46546C67) so SPA HTML fallbacks never crash GLTFLoader
      const magic = new DataView(buffer).getUint32(0, true);
      if (magic !== 0x46546c67) return null;

      return await new Promise((resolve) => {
        this.loader.parse(
          buffer,
          url.substring(0, url.lastIndexOf('/') + 1),
          (gltf) => {
            resolve({ scene: gltf.scene, animations: gltf.animations ?? [] });
          },
          () => resolve(null),
        );
      });
    } catch {
      return null;
    }
  }

  public hasRealModel(kind: AssetKind): boolean {
    return this.templates.has(kind);
  }

  public createEntityInstance(kind: 'hero' | EnemyKind): AssetInstance {
    return this.buildInstance(kind);
  }

  public createObelisk(): AssetInstance {
    return this.buildInstance('obelisk');
  }

  public createChest(): AssetInstance {
    return this.buildInstance('chest');
  }

  private buildInstance(kind: AssetKind): AssetInstance {
    const template = this.templates.get(kind);
    const root = new THREE.Group();
    const targetHeight = TARGET_HEIGHTS[kind];

    if (template) {
      const visual = template.hasSkinnedMesh
        ? SkeletonUtils.clone(template.scene)
        : template.scene.clone(true);

      const { materials, baseEmissives } = collectAndCloneMaterials(visual);
      root.add(visual);

      let mixer: THREE.AnimationMixer | null = null;
      const actions: AnimActionMap = {};

      if (template.idleClip || template.walkClip || template.runClip) {
        mixer = new THREE.AnimationMixer(visual);
        if (template.idleClip) {
          actions.idle = mixer.clipAction(template.idleClip);
          actions.idle.play();
        }
        if (template.walkClip) {
          actions.walk = mixer.clipAction(template.walkClip);
          if (!actions.idle) {
            actions.walk.play();
          }
        }
        if (template.runClip) {
          actions.run = mixer.clipAction(template.runClip);
        }
      }

      return {
        kind,
        root,
        visual,
        mixer,
        actions,
        materials,
        baseEmissives,
        isRealModel: true,
        height: targetHeight,
        dispose: () => {
          if (mixer) {
            mixer.stopAllAction();
            mixer.uncacheRoot(visual);
          }
          for (const mat of materials) mat.dispose();
        },
      };
    }

    // High-craft stylized procedural fallback (cached template shares geometries across instances)
    let procTemplate = this.proceduralTemplates.get(kind);
    if (!procTemplate) {
      procTemplate = PROCEDURAL_BUILDERS[kind]();
      this.proceduralTemplates.set(kind, procTemplate);
    }
    const procedural = procTemplate.clone(true);
    const { materials, baseEmissives } = collectAndCloneMaterials(procedural);
    root.add(procedural);

    return {
      kind,
      root,
      visual: procedural,
      mixer: null,
      actions: {},
      materials,
      baseEmissives,
      isRealModel: false,
      height: targetHeight,
      dispose: () => {
        for (const mat of materials) mat.dispose();
      },
    };
  }
}
