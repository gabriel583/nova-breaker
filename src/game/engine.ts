import * as THREE from 'three';
import { AssetLibrary, type AssetInstance } from './assets';
import { ARENA_RADIUS, PALETTE } from './config';
import type {
  EnemyState,
  GameState,
  HazardZone,
  ObeliskProp,
  PickupOrb,
  ProjectileState,
  RelicChest,
  ScreenProjection,
} from './types';

// =====================================================================
//  CONSTANTS & SCRATCH MATH
// =====================================================================

const MAX_GEMS_PER_TIER = 350;
const MAX_PARTICLES = 280;
const MAX_SHOCKWAVES = 20;
const MAX_LIGHTNING_BOLTS = 14;
const MAX_AFTERIMAGES = 16;

const _vec3A = new THREE.Vector3();
const _vec3B = new THREE.Vector3();
const _vec3C = new THREE.Vector3();
const _quatA = new THREE.Quaternion();
const _mat4A = new THREE.Matrix4();
const _colorA = new THREE.Color();
const _colorB = new THREE.Color();
const _up = new THREE.Vector3(0, 1, 0);

const WHITE_COLOR = new THREE.Color('#ffffff');
const CRYO_COLOR = new THREE.Color('#5ce1e6');
const WARN_COLOR = new THREE.Color('#ff2e63');
const GOLD_COLOR = new THREE.Color(PALETTE.gold);
const CYAN_COLOR = new THREE.Color(PALETTE.cyan);
const ECLIPSE_FOG = new THREE.Color('#19081c');
const NORMAL_FOG = new THREE.Color(PALETTE.bgDeep);
const NORMAL_RIM = new THREE.Color('#3de8ff');
const ECLIPSE_RIM = new THREE.Color('#ff4d79');
const BOSS_RIM = new THREE.Color('#ffae33');

function lerpAngle(current: number, target: number, t: number): number {
  let diff = ((target - current + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return current + diff * t;
}

// Deterministic hash for procedural floor grit
function hash2(x: number, y: number): number {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

// =====================================================================
//  PROCEDURAL CANVAS TEXTURES
// =====================================================================

function createGlowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const half = size / 2;
  const grad = ctx.createRadialGradient(half, half, 0, half, half, half);
  grad.addColorStop(0.0, 'rgba(255,255,255,1.0)');
  grad.addColorStop(0.18, 'rgba(255,255,255,0.88)');
  grad.addColorStop(0.45, 'rgba(255,255,255,0.28)');
  grad.addColorStop(0.75, 'rgba(255,255,255,0.06)');
  grad.addColorStop(1.0, 'rgba(255,255,255,0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

function createHardRingTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const half = size / 2;
  const grad = ctx.createRadialGradient(half, half, half * 0.56, half, half, half);
  grad.addColorStop(0.0, 'rgba(255,255,255,0.0)');
  grad.addColorStop(0.32, 'rgba(255,255,255,0.05)');
  grad.addColorStop(0.68, 'rgba(255,255,255,0.95)');
  grad.addColorStop(0.8, 'rgba(255,255,255,1.0)');
  grad.addColorStop(0.92, 'rgba(255,255,255,0.28)');
  grad.addColorStop(1.0, 'rgba(255,255,255,0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

function createSoftDiscTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const half = size / 2;
  const grad = ctx.createRadialGradient(half, half, 0, half, half, half);
  grad.addColorStop(0.0, 'rgba(255,255,255,0.92)');
  grad.addColorStop(0.75, 'rgba(255,255,255,0.45)');
  grad.addColorStop(0.92, 'rgba(255,255,255,0.88)');
  grad.addColorStop(1.0, 'rgba(255,255,255,0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

function createBarrierTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 0, 128);
  grad.addColorStop(0.0, 'rgba(255,255,255,0.0)');
  grad.addColorStop(0.35, 'rgba(255,255,255,0.12)');
  grad.addColorStop(0.82, 'rgba(255,255,255,0.52)');
  grad.addColorStop(0.95, 'rgba(255,255,255,0.95)');
  grad.addColorStop(1.0, 'rgba(255,255,255,0.2)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 128);

  // Subtle vertical energy grid lines
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 2;
  for (let x = 0; x < 256; x += 32) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 128);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.18)';
  for (let y = 32; y < 128; y += 32) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(256, y);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.repeat.set(14, 1);
  tex.needsUpdate = true;
  return tex;
}

function createBeaconTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 256, 0, 0);
  grad.addColorStop(0.0, 'rgba(255,255,255,0.92)');
  grad.addColorStop(0.25, 'rgba(255,255,255,0.48)');
  grad.addColorStop(0.65, 'rgba(255,255,255,0.14)');
  grad.addColorStop(1.0, 'rgba(255,255,255,0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 256);
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

function createCrossTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);
  const grad = ctx.createRadialGradient(64, 64, 8, 64, 64, 62);
  grad.addColorStop(0, 'rgba(120,255,210,0.65)');
  grad.addColorStop(1, 'rgba(32,227,162,0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  ctx.fillStyle = '#e8fff7';
  ctx.shadowColor = '#20e3a2';
  ctx.shadowBlur = 16;
  ctx.fillRect(50, 24, 28, 80);
  ctx.fillRect(24, 50, 80, 28);
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

function createArenaFloorTextures(): {
  map: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  emissiveMap: THREE.CanvasTexture;
} {
  const size = 1024;
  const half = size / 2;

  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = size;
  albedoCanvas.height = size;
  const aCtx = albedoCanvas.getContext('2d')!;

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d')!;

  const emCanvas = document.createElement('canvas');
  emCanvas.width = size;
  emCanvas.height = size;
  const eCtx = emCanvas.getContext('2d')!;

  // Base indigo-obsidian radial gradient
  const baseGrad = aCtx.createRadialGradient(half, half, 20, half, half, half);
  baseGrad.addColorStop(0.0, '#1f284b');
  baseGrad.addColorStop(0.32, '#18203d');
  baseGrad.addColorStop(0.75, '#121830');
  baseGrad.addColorStop(1.0, '#0d1022');
  aCtx.fillStyle = baseGrad;
  aCtx.fillRect(0, 0, size, size);

  // Roughness base (mid-high matte stone)
  rCtx.fillStyle = '#a8a8a8';
  rCtx.fillRect(0, 0, size, size);

  // Emissive base (pure black)
  eCtx.fillStyle = '#000000';
  eCtx.fillRect(0, 0, size, size);

  // Subtle tile/hex-ish stone blocks & grit variation
  const ringRadii = [0.16, 0.28, 0.42, 0.56, 0.70, 0.84, 0.94];
  for (let ri = 0; ri < ringRadii.length; ri++) {
    const innerR = ri === 0 ? 0 : ringRadii[ri - 1] * half;
    const outerR = ringRadii[ri] * half;
    const segs = Math.max(8, (ri + 1) * 8);
    const offset = (ri % 2) * (Math.PI / segs);
    for (let si = 0; si < segs; si++) {
      const a0 = offset + (si / segs) * Math.PI * 2;
      const a1 = offset + ((si + 1) / segs) * Math.PI * 2;
      const shade = (hash2(ri * 3.1, si * 7.7) - 0.5) * 18;
      const vR = Math.round(24 + shade * 0.6);
      const vG = Math.round(31 + shade * 0.7);
      const vB = Math.round(58 + shade * 1.1);
      aCtx.beginPath();
      aCtx.arc(half, half, outerR, a0, a1);
      aCtx.arc(half, half, innerR, a1, a0, true);
      aCtx.closePath();
      aCtx.fillStyle = `rgba(${vR},${vG},${vB},0.55)`;
      aCtx.fill();
      aCtx.strokeStyle = 'rgba(7,10,22,0.75)';
      aCtx.lineWidth = 3;
      aCtx.stroke();

      // Slight roughness variation per tile
      const rv = Math.round(135 + (hash2(ri * 9.3, si * 4.2) - 0.5) * 70);
      rCtx.beginPath();
      rCtx.arc(half, half, outerR, a0, a1);
      rCtx.arc(half, half, innerR, a1, a0, true);
      rCtx.closePath();
      rCtx.fillStyle = `rgb(${rv},${rv},${rv})`;
      rCtx.fill();
      rCtx.strokeStyle = '#d4d4d4';
      rCtx.lineWidth = 3;
      rCtx.stroke();
    }
  }

  // Subtle square micro-grid overlay for futuristic tactical scale
  aCtx.strokeStyle = 'rgba(65,120,190,0.08)';
  aCtx.lineWidth = 1;
  for (let i = 0; i <= size; i += 32) {
    aCtx.beginPath();
    aCtx.moveTo(i, 0);
    aCtx.lineTo(i, size);
    aCtx.stroke();
    aCtx.beginPath();
    aCtx.moveTo(0, i);
    aCtx.lineTo(size, i);
    aCtx.stroke();
  }

  // Surface stone micro-grit speckles
  for (let i = 0; i < 2400; i++) {
    const x = hash2(i, 1.3) * size;
    const y = hash2(i, 5.7) * size;
    const bright = hash2(i, 9.1) > 0.5;
    aCtx.fillStyle = bright ? 'rgba(130,170,255,0.07)' : 'rgba(5,6,14,0.16)';
    const s = 1 + hash2(i, 2.9) * 2.4;
    aCtx.fillRect(x, y, s, s);
  }

  // Metallic concentric inlaid rings + emissive runic glows
  const glowRings: Array<{ r: number; width: number; color: string; glow: string; smooth?: boolean }> = [
    { r: 0.14, width: 5, color: '#d8ab3a', glow: '#ffca3a', smooth: true },
    { r: 0.175, width: 2.5, color: '#22f2ff', glow: '#14b9cc' },
    { r: 0.42, width: 4, color: '#2e5c94', glow: '#1c96b8', smooth: true },
    { r: 0.70, width: 5, color: '#a88435', glow: '#c98b24', smooth: true },
    { r: 0.90, width: 6, color: '#22f2ff', glow: '#22f2ff', smooth: true },
    { r: 0.96, width: 9, color: '#ffca3a', glow: '#ffae2b', smooth: true },
  ];

  for (const ring of glowRings) {
    aCtx.beginPath();
    aCtx.arc(half, half, ring.r * half, 0, Math.PI * 2);
    aCtx.strokeStyle = ring.color;
    aCtx.lineWidth = ring.width;
    aCtx.stroke();

    eCtx.beginPath();
    eCtx.arc(half, half, ring.r * half, 0, Math.PI * 2);
    eCtx.strokeStyle = ring.glow;
    eCtx.lineWidth = ring.width;
    eCtx.stroke();

    if (ring.smooth) {
      rCtx.beginPath();
      rCtx.arc(half, half, ring.r * half, 0, Math.PI * 2);
      rCtx.strokeStyle = '#383838';
      rCtx.lineWidth = ring.width + 4;
      rCtx.stroke();
    }
  }

  // 12 radial spokes & subtle runic tick marks
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const isCardinal = i % 3 === 0;
    const r0 = 0.14 * half;
    const r1 = 0.9 * half;
    aCtx.beginPath();
    aCtx.moveTo(half + Math.cos(a) * r0, half + Math.sin(a) * r0);
    aCtx.lineTo(half + Math.cos(a) * r1, half + Math.sin(a) * r1);
    aCtx.strokeStyle = isCardinal ? 'rgba(255,202,58,0.5)' : 'rgba(34,242,255,0.22)';
    aCtx.lineWidth = isCardinal ? 4 : 2;
    aCtx.stroke();

    eCtx.beginPath();
    eCtx.moveTo(half + Math.cos(a) * r0, half + Math.sin(a) * r0);
    eCtx.lineTo(half + Math.cos(a) * r1, half + Math.sin(a) * r1);
    eCtx.strokeStyle = isCardinal ? 'rgba(255,190,60,0.45)' : 'rgba(28,195,220,0.24)';
    eCtx.lineWidth = isCardinal ? 3 : 1.5;
    eCtx.stroke();
  }

  // Outer runic compass ticks
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * Math.PI * 2;
    const r0 = (i % 4 === 0 ? 0.855 : 0.872) * half;
    const r1 = 0.892 * half;
    eCtx.beginPath();
    eCtx.moveTo(half + Math.cos(a) * r0, half + Math.sin(a) * r0);
    eCtx.lineTo(half + Math.cos(a) * r1, half + Math.sin(a) * r1);
    eCtx.strokeStyle = i % 4 === 0 ? '#ffca3a' : '#22f2ff';
    eCtx.lineWidth = i % 4 === 0 ? 4 : 2;
    eCtx.stroke();
  }

  // Central 8-point Nova Star Medallion
  aCtx.save();
  eCtx.save();
  aCtx.translate(half, half);
  eCtx.translate(half, half);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const isMajor = i % 2 === 0;
    const len = (isMajor ? 0.125 : 0.088) * half;
    const wid = (isMajor ? 0.022 : 0.015) * half;

    aCtx.save();
    aCtx.rotate(a);
    aCtx.beginPath();
    aCtx.moveTo(0, -wid);
    aCtx.lineTo(len, 0);
    aCtx.lineTo(0, wid);
    aCtx.closePath();
    aCtx.fillStyle = isMajor ? '#ffca3a' : '#22f2ff';
    aCtx.fill();
    aCtx.restore();

    eCtx.save();
    eCtx.rotate(a);
    eCtx.beginPath();
    eCtx.moveTo(0, -wid * 0.7);
    eCtx.lineTo(len * 0.92, 0);
    eCtx.lineTo(0, wid * 0.7);
    eCtx.closePath();
    eCtx.fillStyle = isMajor ? 'rgba(255,198,60,0.85)' : 'rgba(34,242,255,0.85)';
    eCtx.fill();
    eCtx.restore();
  }
  aCtx.restore();
  eCtx.restore();

  const map = new THREE.CanvasTexture(albedoCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.anisotropy = 4;

  const emissiveMap = new THREE.CanvasTexture(emCanvas);
  emissiveMap.colorSpace = THREE.SRGBColorSpace;
  emissiveMap.anisotropy = 4;

  return { map, roughnessMap, emissiveMap };
}

function createSkyTexture(): THREE.CanvasTexture {
  const width = 1024;
  const height = 512;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, height);
  grad.addColorStop(0.0, '#040611');
  grad.addColorStop(0.28, '#0b1029');
  grad.addColorStop(0.5, '#17153a');
  grad.addColorStop(0.68, '#10142e');
  grad.addColorStop(1.0, '#05060f');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  // Soft nebula clouds
  const clouds: Array<{ x: number; y: number; r: number; c: string }> = [
    { x: 220, y: 170, r: 210, c: 'rgba(34,242,255,0.12)' },
    { x: 680, y: 190, r: 250, c: 'rgba(157,78,221,0.15)' },
    { x: 860, y: 230, r: 180, c: 'rgba(255,46,99,0.11)' },
    { x: 460, y: 250, r: 220, c: 'rgba(255,180,60,0.08)' },
  ];
  for (const cl of clouds) {
    const cg = ctx.createRadialGradient(cl.x, cl.y, 10, cl.x, cl.y, cl.r);
    cg.addColorStop(0, cl.c);
    cg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = cg;
    ctx.fillRect(0, 0, width, height);
  }

  // Crisp starfield
  for (let i = 0; i < 420; i++) {
    const x = hash2(i, 12.7) * width;
    const y = hash2(i, 4.9) * height;
    const rad = 0.6 + hash2(i, 8.3) * 1.9;
    const alpha = 0.35 + hash2(i, 3.1) * 0.65;
    const tint = i % 7 === 0 ? '140,240,255' : i % 11 === 0 ? '255,215,150' : '245,248,255';
    ctx.fillStyle = `rgba(${tint},${alpha.toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(x, y, rad, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

// Curved energy blade geometry for Solar Blades / Supernova Ring
function createCrescentBladeGeometry(): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(0, -0.58);
  shape.quadraticCurveTo(0.42, -0.08, 0.08, 0.72);
  shape.quadraticCurveTo(-0.08, 0.16, -0.22, -0.35);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.08,
    bevelEnabled: true,
    bevelThickness: 0.025,
    bevelSize: 0.02,
    bevelSegments: 2,
  });
  geo.rotateX(Math.PI / 2);
  geo.center();
  return geo;
}

// =====================================================================
//  VISUAL WRAPPER TYPES
// =====================================================================

interface EnemyVisual {
  id: number;
  kind: EnemyState['kind'];
  instance: AssetInstance;
  root: THREE.Group;
  eliteCrown?: THREE.Mesh;
  eliteRing?: THREE.Mesh;
  bossAuraRing?: THREE.Mesh;
  bossPhaseRing?: THREE.Mesh;
  bossGlowSprite?: THREE.Sprite;
  activeFlashState: 'normal' | 'hit' | 'slow' | 'warn';
  currentAction: 'idle' | 'walk' | 'run' | null;
  bobPhase: number;
}

interface ProjectileVisual {
  id: number;
  kind: ProjectileState['kind'];
  root: THREE.Group;
  core: THREE.Mesh;
  halo: THREE.Sprite;
}

interface OrbitalVisual {
  root: THREE.Group;
  blade: THREE.Mesh;
  halo: THREE.Sprite;
  mat: THREE.MeshStandardMaterial;
  evolved: boolean;
}

interface DroneVisual {
  id: number;
  root: THREE.Group;
  hull: THREE.Mesh;
  wing: THREE.Mesh;
  glow: THREE.Sprite;
  hullMat: THREE.MeshStandardMaterial;
  evolved: boolean;
}

interface HazardVisual {
  id: number;
  kind: HazardZone['kind'];
  root: THREE.Group;
  ring?: THREE.Mesh;
  fill?: THREE.Mesh;
  meteor?: THREE.Mesh;
  meteorGlow?: THREE.Sprite;
  lineMesh?: THREE.Mesh;
}

interface ChestVisual {
  id: number;
  instance: AssetInstance;
  root: THREE.Group;
  beacon: THREE.Mesh;
  baseRing: THREE.Mesh;
  baseGlow: THREE.Sprite;
}

interface PickupVisual {
  id: number;
  kind: PickupOrb['kind'];
  root: THREE.Group;
  core: THREE.Mesh;
  ring: THREE.Mesh;
  ring2?: THREE.Mesh;
  sprite?: THREE.Sprite;
}

interface Particle {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  age: number;
  life: number;
  scale: number;
  color: THREE.Color;
}

interface ShockwaveFX {
  active: boolean;
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  maxRadius: number;
  age: number;
  duration: number;
}

interface LightningFX {
  active: boolean;
  group: THREE.Group;
  coreMats: THREE.MeshBasicMaterial[];
  haloMats: THREE.MeshBasicMaterial[];
  age: number;
  duration: number;
}

interface AfterimageFX {
  active: boolean;
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  age: number;
  duration: number;
}

interface FlashLight {
  light: THREE.PointLight;
  age: number;
  duration: number;
  peakIntensity: number;
}

// =====================================================================
//  GAME ENGINE
// =====================================================================

export class GameEngine {
  public readonly assets: AssetLibrary;
  public readonly renderer: THREE.WebGLRenderer;
  public readonly scene: THREE.Scene;
  public readonly camera: THREE.PerspectiveCamera;

  private container: HTMLElement;
  private ownsCanvas = false;
  private width = 1280;
  private height = 720;
  private elapsedClock = 0;
  private lastAssetsVersion = -1;

  // Shared Textures
  private glowTex: THREE.CanvasTexture;
  private ringTex: THREE.CanvasTexture;
  private softDiscTex: THREE.CanvasTexture;
  private barrierTex: THREE.CanvasTexture;
  private beaconTex: THREE.CanvasTexture;
  private crossTex: THREE.CanvasTexture;
  private skyTex: THREE.CanvasTexture;
  private floorTextures: {
    map: THREE.CanvasTexture;
    roughnessMap: THREE.CanvasTexture;
    emissiveMap: THREE.CanvasTexture;
  };

  // Shared Geometries
  private quadGeo = new THREE.PlaneGeometry(1, 1);
  private unitBoxGeo = new THREE.BoxGeometry(1, 1, 1);
  private unitOctaGeo = new THREE.OctahedronGeometry(0.27, 0);
  private boltGeo = new THREE.CapsuleGeometry(0.11, 0.72, 4, 8);
  private orbGeo = new THREE.SphereGeometry(0.32, 10, 8);
  private crescentGeo: THREE.ExtrudeGeometry;
  private beaconGeo = new THREE.CylinderGeometry(0.55, 0.92, 16, 16, 1, true);
  private crownGeo = new THREE.TorusGeometry(0.45, 0.06, 6, 16);
  private unitRingGeo = new THREE.RingGeometry(0.78, 1.0, 32);

  // Lights
  private hemiLight: THREE.HemisphereLight;
  private keyLight: THREE.DirectionalLight;
  private rimLight: THREE.DirectionalLight;
  private fillLight: THREE.DirectionalLight;
  private playerLight: THREE.PointLight;
  private flashLights: FlashLight[] = [];

  // Environment
  private barrierMat!: THREE.MeshBasicMaterial;
  private barrierInnerRingMat!: THREE.MeshBasicMaterial;
  private floatingIslands: Array<{ group: THREE.Group; baseY: number; phase: number; speed: number }> = [];
  private distantPlanet!: THREE.Group;
  private embers!: THREE.Points;
  private emberMat!: THREE.PointsMaterial;
  private emberPhases!: Float32Array;
  private obeliskVisuals: Array<{ prop: ObeliskProp; instance: AssetInstance; ring: THREE.Mesh }> = [];
  private obeliskSignature = '';

  // Player Visuals
  private playerRoot = new THREE.Group();
  private playerInstance: AssetInstance | null = null;
  private playerCurrentAction: 'idle' | 'walk' | 'run' | null = null;
  private playerAuraRing!: THREE.Mesh;
  private playerAuraGlow!: THREE.Mesh;
  private playerOverdriveGroup = new THREE.Group();
  private playerOverdrivePillar!: THREE.Mesh;
  private playerOverdriveRing1!: THREE.Mesh;
  private playerOverdriveRing2!: THREE.Mesh;
  private playerShieldRing!: THREE.Mesh;
  private afterimageSpawnTimer = 0;

  // Entity Pools
  private enemyVisuals = new Map<number, EnemyVisual>();
  private projectileVisuals = new Map<number, ProjectileVisual>();
  private orbitalVisuals: OrbitalVisual[] = [];
  private droneVisuals = new Map<number, DroneVisual>();
  private hazardVisuals = new Map<number, HazardVisual>();
  private chestVisuals = new Map<number, ChestVisual>();
  private pickupVisuals = new Map<number, PickupVisual>();

  // XP Gem InstancedMeshes (1 draw call per tier!)
  private gemMeshes: THREE.InstancedMesh[] = [];

  // FX Pools
  private particleMesh!: THREE.InstancedMesh;
  private particles: Particle[] = [];
  private particleCursor = 0;
  private shockwaves: ShockwaveFX[] = [];
  private lightningPool: LightningFX[] = [];
  private afterimages: AfterimageFX[] = [];

  // Camera state
  private cameraTarget = new THREE.Vector3(0, 0.8, 0);
  private cameraPos = new THREE.Vector3(0, 22, 18);
  private shakeIntensity = 0;
  private fovKick = 0;
  private baseFov = 46;
  private titleOrbitAngle = 0.4;

  // Atmosphere lerp state
  private atmosphereEclipse = 0;
  private atmosphereBoss = 0;

  private disposed = false;

  constructor(containerOrCanvas: HTMLElement | HTMLCanvasElement, assets?: AssetLibrary) {
    this.container = containerOrCanvas;
    this.assets = assets ?? new AssetLibrary();

    const isCanvas = containerOrCanvas instanceof HTMLCanvasElement;
    this.ownsCanvas = !isCanvas;

    this.width = Math.max(containerOrCanvas.clientWidth || window.innerWidth, 1);
    this.height = Math.max(containerOrCanvas.clientHeight || window.innerHeight, 1);

    // Renderer
    this.renderer = new THREE.WebGLRenderer({
      canvas: isCanvas ? containerOrCanvas : undefined,
      antialias: true,
      powerPreference: 'high-performance',
      alpha: false,
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(this.width, this.height, false);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.18;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    if (!isCanvas) {
      containerOrCanvas.appendChild(this.renderer.domElement);
    }

    // Scene & Fog
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(PALETTE.bgDeep);
    this.scene.fog = new THREE.FogExp2(PALETTE.bgDeep, 0.0085);

    // Camera
    this.camera = new THREE.PerspectiveCamera(this.baseFov, this.width / this.height, 0.5, 320);
    this.camera.position.copy(this.cameraPos);

    // Pre-orient shared geometries
    this.boltGeo.rotateX(Math.PI / 2);
    this.unitRingGeo.rotateX(-Math.PI / 2);
    this.crescentGeo = createCrescentBladeGeometry();

    // Shared procedural textures
    this.glowTex = createGlowTexture();
    this.ringTex = createHardRingTexture();
    this.softDiscTex = createSoftDiscTexture();
    this.barrierTex = createBarrierTexture();
    this.beaconTex = createBeaconTexture();
    this.crossTex = createCrossTexture();
    this.skyTex = createSkyTexture();
    this.floorTextures = createArenaFloorTextures();

    // 3-point stylized lighting
    this.hemiLight = new THREE.HemisphereLight('#6f9fff', '#1d1238', 0.92);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight('#ffd599', 2.3);
    this.keyLight.position.set(22, 34, 20);
    this.keyLight.castShadow = true;
    this.keyLight.shadow.mapSize.set(2048, 2048);
    this.keyLight.shadow.camera.near = 6;
    this.keyLight.shadow.camera.far = 96;
    const shadowBound = 28;
    this.keyLight.shadow.camera.left = -shadowBound;
    this.keyLight.shadow.camera.right = shadowBound;
    this.keyLight.shadow.camera.top = shadowBound;
    this.keyLight.shadow.camera.bottom = -shadowBound;
    this.keyLight.shadow.bias = -0.0006;
    this.keyLight.shadow.normalBias = 0.025;
    this.scene.add(this.keyLight);
    this.scene.add(this.keyLight.target);

    this.rimLight = new THREE.DirectionalLight('#3de8ff', 1.55);
    this.rimLight.position.set(-24, 18, -26);
    this.scene.add(this.rimLight);

    this.fillLight = new THREE.DirectionalLight('#a855f7', 0.48);
    this.fillLight.position.set(26, 12, -22);
    this.scene.add(this.fillLight);

    this.playerLight = new THREE.PointLight(PALETTE.cyan, 5.2, 16, 1.3);
    this.playerLight.position.set(0, 2.2, 0);
    this.scene.add(this.playerLight);

    for (let i = 0; i < 2; i++) {
      const l = new THREE.PointLight('#ffffff', 0, 24, 1.4);
      l.position.set(0, -100, 0);
      this.scene.add(l);
      this.flashLights.push({ light: l, age: 1, duration: 0.25, peakIntensity: 18 });
    }

    // Build environment, player shell, gem instancers, and FX pools
    this.buildArena();
    this.buildSkyAndIslands();
    this.buildEmbers();
    this.buildPlayerRig();
    this.buildGemInstancers();
    this.buildFxPools();
  }

  // =====================================================================
  //  ENVIRONMENT CONSTRUCTION
  // =====================================================================

  private buildArena(): void {
    // Main obsidian arena disc
    const floorGeo = new THREE.CircleGeometry(ARENA_RADIUS, 72);
    floorGeo.rotateX(-Math.PI / 2);
    const floorMat = new THREE.MeshStandardMaterial({
      map: this.floorTextures.map,
      roughnessMap: this.floorTextures.roughnessMap,
      emissive: new THREE.Color('#ffffff'),
      emissiveMap: this.floorTextures.emissiveMap,
      emissiveIntensity: 0.85,
      roughness: 0.72,
      metalness: 0.35,
    });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.receiveShadow = true;
    this.scene.add(floor);

    // Thick floating citadel bevel pedestal skirt underneath
    const rimGeo = new THREE.CylinderGeometry(ARENA_RADIUS + 0.35, ARENA_RADIUS - 3.6, 5.5, 48, 1);
    const rimMat = new THREE.MeshStandardMaterial({
      color: '#11152b',
      roughness: 0.65,
      metalness: 0.55,
      flatShading: true,
    });
    const rim = new THREE.Mesh(rimGeo, rimMat);
    rim.position.y = -2.76;
    this.scene.add(rim);

    // Outer solid gold-obsidian trim collar
    const collarGeo = new THREE.TorusGeometry(ARENA_RADIUS + 0.15, 0.32, 10, 72);
    collarGeo.rotateX(Math.PI / 2);
    const collarMat = new THREE.MeshStandardMaterial({
      color: PALETTE.gold,
      roughness: 0.28,
      metalness: 0.85,
      emissive: PALETTE.gold,
      emissiveIntensity: 0.22,
    });
    const collar = new THREE.Mesh(collarGeo, collarMat);
    collar.position.y = 0.08;
    this.scene.add(collar);

    // Glowing perimeter energy barrier wall
    const barrierGeo = new THREE.CylinderGeometry(ARENA_RADIUS, ARENA_RADIUS, 3.1, 72, 1, true);
    this.barrierMat = new THREE.MeshBasicMaterial({
      map: this.barrierTex,
      color: new THREE.Color(PALETTE.cyan),
      transparent: true,
      opacity: 0.42,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const barrier = new THREE.Mesh(barrierGeo, this.barrierMat);
    barrier.position.y = 1.55;
    this.scene.add(barrier);

    const innerRingGeo = new THREE.TorusGeometry(ARENA_RADIUS - 0.15, 0.12, 8, 72);
    innerRingGeo.rotateX(Math.PI / 2);
    this.barrierInnerRingMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(PALETTE.cyanSoft),
      transparent: true,
      opacity: 0.88,
      blending: THREE.AdditiveBlending,
    });
    const innerRing = new THREE.Mesh(innerRingGeo, this.barrierInnerRingMat);
    innerRing.position.y = 0.16;
    this.scene.add(innerRing);
  }

  private buildSkyAndIslands(): void {
    // Nebula starfield sky dome
    const skyGeo = new THREE.SphereGeometry(190, 32, 20);
    const skyMat = new THREE.MeshBasicMaterial({
      map: this.skyTex,
      side: THREE.BackSide,
      fog: false,
      depthWrite: false,
    });
    const sky = new THREE.Mesh(skyGeo, skyMat);
    this.scene.add(sky);

    // Distant colossal ringed horizon planet
    this.distantPlanet = new THREE.Group();
    this.distantPlanet.position.set(-48, 22, -118);

    const planetGeo = new THREE.SphereGeometry(22, 32, 24);
    const planetMat = new THREE.MeshStandardMaterial({
      color: '#251e4f',
      roughness: 0.85,
      metalness: 0.08,
      emissive: '#3f2278',
      emissiveIntensity: 0.32,
      fog: false,
    });
    const planet = new THREE.Mesh(planetGeo, planetMat);
    this.distantPlanet.add(planet);

    const pRingGeo = new THREE.RingGeometry(27, 44, 64);
    pRingGeo.rotateX(Math.PI / 2);
    const pRingMat = new THREE.MeshBasicMaterial({
      color: '#4de8ff',
      transparent: true,
      opacity: 0.24,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    });
    const pRing = new THREE.Mesh(pRingGeo, pRingMat);
    pRing.rotation.z = 0.28;
    pRing.rotation.x = 0.22;
    this.distantPlanet.add(pRing);

    const pGlow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.glowTex,
        color: '#6b4cff',
        transparent: true,
        opacity: 0.42,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        fog: false,
      }),
    );
    pGlow.scale.set(95, 95, 1);
    this.distantPlanet.add(pGlow);
    this.scene.add(this.distantPlanet);

    // Floating jagged obsidian rock islands orbiting outside the arena
    const islandRockMat = new THREE.MeshStandardMaterial({
      color: '#14172b',
      roughness: 0.8,
      metalness: 0.25,
      flatShading: true,
    });
    const islandTopMat = new THREE.MeshStandardMaterial({
      color: '#1e2747',
      roughness: 0.65,
      metalness: 0.3,
      flatShading: true,
    });
    const crystalCyanMat = new THREE.MeshStandardMaterial({
      color: PALETTE.cyan,
      emissive: PALETTE.cyan,
      emissiveIntensity: 1.8,
      roughness: 0.15,
    });
    const crystalGoldMat = new THREE.MeshStandardMaterial({
      color: PALETTE.gold,
      emissive: PALETTE.gold,
      emissiveIntensity: 1.6,
      roughness: 0.18,
    });

    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2 + (hash2(i, 1.1) - 0.5) * 0.25;
      const dist = ARENA_RADIUS + 12 + hash2(i, 2.3) * 26;
      const baseY = -14 + hash2(i, 4.7) * 18;
      const scale = 1.6 + hash2(i, 6.2) * 2.8;

      const ig = new THREE.Group();
      ig.position.set(Math.cos(a) * dist, baseY, Math.sin(a) * dist);
      ig.rotation.y = hash2(i, 8.9) * Math.PI * 2;

      const rock = new THREE.Mesh(new THREE.ConeGeometry(scale * 1.1, scale * 2.8, 6), islandRockMat);
      rock.rotation.x = Math.PI;
      rock.position.y = -scale * 1.2;
      ig.add(rock);

      const cap = new THREE.Mesh(new THREE.CylinderGeometry(scale * 1.15, scale * 0.98, scale * 0.55, 6), islandTopMat);
      cap.position.y = scale * 0.22;
      ig.add(cap);

      if (i % 2 === 0) {
        const cMat = i % 4 === 0 ? crystalCyanMat : crystalGoldMat;
        const spire = new THREE.Mesh(new THREE.OctahedronGeometry(scale * 0.34, 0), cMat);
        spire.position.set(0, scale * 1.2, 0);
        spire.scale.set(0.65, 2.2, 0.65);
        ig.add(spire);

        const cg = new THREE.Sprite(
          new THREE.SpriteMaterial({
            map: this.glowTex,
            color: i % 4 === 0 ? PALETTE.cyan : PALETTE.gold,
            transparent: true,
            opacity: 0.45,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
          }),
        );
        cg.position.set(0, scale * 1.25, 0);
        cg.scale.set(scale * 2.4, scale * 2.4, 1);
        ig.add(cg);
      }

      this.scene.add(ig);
      this.floatingIslands.push({
        group: ig,
        baseY,
        phase: hash2(i, 3.3) * Math.PI * 2,
        speed: 0.35 + hash2(i, 5.5) * 0.35,
      });
    }
  }

  private buildEmbers(): void {
    const count = 200;
    const positions = new Float32Array(count * 3);
    this.emberPhases = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const a = hash2(i, 2.1) * Math.PI * 2;
      const r = Math.sqrt(hash2(i, 3.9)) * (ARENA_RADIUS + 14);
      positions[i * 3] = Math.cos(a) * r;
      positions[i * 3 + 1] = hash2(i, 7.1) * 18;
      positions[i * 3 + 2] = Math.sin(a) * r;
      this.emberPhases[i] = hash2(i, 9.4) * Math.PI * 2;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    this.emberMat = new THREE.PointsMaterial({
      map: this.glowTex,
      color: new THREE.Color(PALETTE.cyanSoft),
      size: 0.65,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      sizeAttenuation: true,
    });
    this.embers = new THREE.Points(geo, this.emberMat);
    this.scene.add(this.embers);
  }

  // =====================================================================
  //  PLAYER RIG
  // =====================================================================

  private buildPlayerRig(): void {
    this.scene.add(this.playerRoot);

    // Crisp ground aura ring under player
    const auraRingMat = new THREE.MeshBasicMaterial({
      map: this.ringTex,
      color: new THREE.Color(PALETTE.cyan),
      transparent: true,
      opacity: 0.78,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const auraGeo = new THREE.PlaneGeometry(2.5, 2.5);
    auraGeo.rotateX(-Math.PI / 2);
    this.playerAuraRing = new THREE.Mesh(auraGeo, auraRingMat);
    this.playerAuraRing.position.y = 0.04;
    this.playerRoot.add(this.playerAuraRing);

    const auraGlowMat = new THREE.MeshBasicMaterial({
      map: this.glowTex,
      color: new THREE.Color(PALETTE.cyan),
      transparent: true,
      opacity: 0.25,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const auraGlowGeo = new THREE.PlaneGeometry(3.2, 3.2);
    auraGlowGeo.rotateX(-Math.PI / 2);
    this.playerAuraGlow = new THREE.Mesh(auraGlowGeo, auraGlowMat);
    this.playerAuraGlow.position.y = 0.03;
    this.playerRoot.add(this.playerAuraGlow);

    // Shield / hit protection ring
    const shieldMat = new THREE.MeshBasicMaterial({
      map: this.ringTex,
      color: new THREE.Color('#ffffff'),
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const shieldGeo = new THREE.PlaneGeometry(3.2, 3.2);
    shieldGeo.rotateX(-Math.PI / 2);
    this.playerShieldRing = new THREE.Mesh(shieldGeo, shieldMat);
    this.playerShieldRing.position.y = 0.06;
    this.playerRoot.add(this.playerShieldRing);

    // Overdrive golden-cyan plasma pillar aura
    this.playerOverdriveGroup.visible = false;
    const pillarGeo = new THREE.CylinderGeometry(1.15, 1.55, 6.5, 20, 1, true);
    const pillarMat = new THREE.MeshBasicMaterial({
      map: this.beaconTex,
      color: new THREE.Color(PALETTE.gold),
      transparent: true,
      opacity: 0.55,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.playerOverdrivePillar = new THREE.Mesh(pillarGeo, pillarMat);
    this.playerOverdrivePillar.position.y = 3.2;
    this.playerOverdriveGroup.add(this.playerOverdrivePillar);

    const oRingMat1 = new THREE.MeshBasicMaterial({
      color: new THREE.Color(PALETTE.gold),
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.playerOverdriveRing1 = new THREE.Mesh(new THREE.TorusGeometry(1.35, 0.07, 8, 28), oRingMat1);
    this.playerOverdriveRing1.position.y = 1.1;
    this.playerOverdriveGroup.add(this.playerOverdriveRing1);

    const oRingMat2 = new THREE.MeshBasicMaterial({
      color: new THREE.Color(PALETTE.cyan),
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.playerOverdriveRing2 = new THREE.Mesh(new THREE.TorusGeometry(1.58, 0.055, 8, 28), oRingMat2);
    this.playerOverdriveRing2.position.y = 1.15;
    this.playerOverdriveGroup.add(this.playerOverdriveRing2);

    this.playerRoot.add(this.playerOverdriveGroup);

    this.rebuildPlayerInstance();
  }

  private rebuildPlayerInstance(): void {
    if (this.playerInstance) {
      this.playerRoot.remove(this.playerInstance.root);
      this.playerInstance.dispose();
      this.playerInstance = null;
    }
    this.playerInstance = this.assets.createEntityInstance('hero');
    this.playerCurrentAction = this.playerInstance.actions.idle ? 'idle' : this.playerInstance.actions.walk ? 'walk' : null;
    this.playerRoot.add(this.playerInstance.root);
  }

  // =====================================================================
  //  GEM INSTANCERS & FX POOLS
  // =====================================================================

  private buildGemInstancers(): void {
    const tierDefs: Array<{ color: string; emissive: string; intensity: number }> = [
      { color: '#60a5fa', emissive: '#38bdf8', intensity: 2.25 }, // Tier 1 bright sky blue
      { color: '#5ef2ff', emissive: '#00f5ff', intensity: 2.5 }, // Tier 2 electric cyan
      { color: '#ffe066', emissive: '#ffb703', intensity: 2.75 }, // Tier 3 molten gold
    ];

    for (const td of tierDefs) {
      const mat = new THREE.MeshStandardMaterial({
        color: td.color,
        emissive: td.emissive,
        emissiveIntensity: td.intensity,
        roughness: 0.14,
        metalness: 0.35,
        flatShading: true,
      });
      const inst = new THREE.InstancedMesh(this.unitOctaGeo, mat, MAX_GEMS_PER_TIER);
      inst.count = 0;
      inst.frustumCulled = false;
      this.scene.add(inst);
      this.gemMeshes.push(inst);
    }
  }

  private buildFxPools(): void {
    // Pooled GPU-instanced spark particles (1 draw call!)
    const pMat = new THREE.MeshBasicMaterial({
      color: '#ffffff',
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.particleMesh = new THREE.InstancedMesh(this.unitOctaGeo, pMat, MAX_PARTICLES);
    this.particleMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.particleMesh.count = MAX_PARTICLES;
    this.particleMesh.frustumCulled = false;
    const zeroScale = new THREE.Matrix4().makeScale(0, 0, 0);
    for (let i = 0; i < MAX_PARTICLES; i++) {
      this.particles.push({
        active: false,
        x: 0,
        y: -100,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        age: 0,
        life: 0.5,
        scale: 0,
        color: new THREE.Color('#ffffff'),
      });
      this.particleMesh.setMatrixAt(i, zeroScale);
      this.particleMesh.setColorAt(i, WHITE_COLOR);
    }
    this.particleMesh.instanceMatrix.needsUpdate = true;
    if (this.particleMesh.instanceColor) this.particleMesh.instanceColor.needsUpdate = true;
    this.scene.add(this.particleMesh);

    // Expanding shockwave floor rings
    for (let i = 0; i < MAX_SHOCKWAVES; i++) {
      const geo = new THREE.PlaneGeometry(2, 2);
      geo.rotateX(-Math.PI / 2);
      const mat = new THREE.MeshBasicMaterial({
        map: this.ringTex,
        color: '#22f2ff',
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.visible = false;
      mesh.position.y = 0.08;
      this.scene.add(mesh);
      this.shockwaves.push({
        active: false,
        mesh,
        mat,
        maxRadius: 5,
        age: 0,
        duration: 0.4,
      });
    }

    // Thick glowing quad-ribbon lightning bolts (works at true width on all WebGL drivers!)
    for (let i = 0; i < MAX_LIGHTNING_BOLTS; i++) {
      const group = new THREE.Group();
      group.visible = false;
      this.scene.add(group);
      this.lightningPool.push({
        active: false,
        group,
        coreMats: [],
        haloMats: [],
        age: 0,
        duration: 0.22,
      });
    }

    // Dash afterimage translucent ghosts
    const afterGeo = new THREE.CapsuleGeometry(0.36, 1.05, 4, 8);
    for (let i = 0; i < MAX_AFTERIMAGES; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: new THREE.Color(PALETTE.cyan),
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(afterGeo, mat);
      mesh.visible = false;
      this.scene.add(mesh);
      this.afterimages.push({ active: false, mesh, mat, age: 0, duration: 0.28 });
    }
  }

  // =====================================================================
  //  PUBLIC FX & UTILITY HOOKS (matching SimulationEvents)
  // =====================================================================

  public refreshModels(): void {
    this.rebuildPlayerInstance();
    for (const ev of this.enemyVisuals.values()) {
      ev.root.remove(ev.instance.root);
      ev.instance.dispose();
      ev.instance = this.assets.createEntityInstance(ev.kind);
      ev.currentAction = ev.instance.actions.idle ? 'idle' : ev.instance.actions.walk ? 'walk' : null;
      ev.root.add(ev.instance.root);
    }
    for (const cv of this.chestVisuals.values()) {
      cv.root.remove(cv.instance.root);
      cv.instance.dispose();
      cv.instance = this.assets.createChest();
      cv.root.add(cv.instance.root);
    }
    this.obeliskSignature = '';
  }

  public spawnParticles(
    x: number,
    y: number,
    z: number,
    color: string,
    count: number,
    speed = 7.5,
  ): void {
    const safeCount = Math.min(Math.max(1, Math.round(count)), 40);
    _colorA.set(color);

    for (let i = 0; i < safeCount; i++) {
      const p = this.particles[this.particleCursor];
      this.particleCursor = (this.particleCursor + 1) % MAX_PARTICLES;

      const theta = Math.random() * Math.PI * 2;
      const elev = (Math.random() - 0.15) * Math.PI * 0.65;
      const spd = speed * (0.45 + Math.random() * 0.85);

      p.active = true;
      p.x = x + (Math.random() - 0.5) * 0.25;
      p.y = y + (Math.random() - 0.5) * 0.25;
      p.z = z + (Math.random() - 0.5) * 0.25;
      p.vx = Math.cos(theta) * Math.cos(elev) * spd;
      p.vy = Math.abs(Math.sin(elev) * spd) + 1.8 + Math.random() * 2.5;
      p.vz = Math.sin(theta) * Math.cos(elev) * spd;
      p.age = 0;
      p.life = 0.28 + Math.random() * 0.34;
      p.scale = 0.55 + Math.random() * 0.9;
      p.color.copy(_colorA);
      if (Math.random() < 0.28) {
        p.color.lerp(WHITE_COLOR, 0.55);
      }
    }

    if (safeCount >= 10 && speed >= 8) {
      this.triggerFlashLight(x, y + 0.8, z, color, 14, 0.2);
    }
  }

  public spawnShockwave(
    x: number,
    z: number,
    maxRadius: number,
    color: string,
    duration = 0.42,
  ): void {
    const slot = this.shockwaves.find((s) => !s.active) ?? this.shockwaves[0];
    slot.active = true;
    slot.age = 0;
    slot.duration = Math.max(0.12, duration);
    slot.maxRadius = Math.max(0.5, maxRadius);
    slot.mat.color.set(color);
    slot.mat.opacity = 0.95;
    slot.mesh.position.set(x, 0.1, z);
    slot.mesh.scale.set(0.2, 1, 0.2);
    slot.mesh.visible = true;

    if (maxRadius >= 5) {
      this.triggerFlashLight(x, 1.5, z, color, 18, 0.25);
    }
  }

  public spawnLightning(points: Array<{ x: number; y: number; z: number }>, color: string): void {
    if (points.length < 2) return;
    const slot = this.lightningPool.find((l) => !l.active) ?? this.lightningPool[0];

    // Clear previous segment meshes cleanly
    while (slot.group.children.length > 0) {
      const child = slot.group.children.pop()!;
      if ((child as THREE.Mesh).isMesh) {
        (child as THREE.Mesh).geometry.dispose();
      }
    }
    for (const m of slot.coreMats) m.dispose();
    for (const m of slot.haloMats) m.dispose();
    slot.coreMats.length = 0;
    slot.haloMats.length = 0;

    // Build subdivided jagged path
    const jagged: THREE.Vector3[] = [];
    for (let i = 0; i < points.length - 1; i++) {
      const a = points[i];
      const b = points[i + 1];
      const steps = 4;
      for (let s = 0; s < steps; s++) {
        const t = s / steps;
        const j = s === 0 ? 0 : 0.42;
        jagged.push(
          new THREE.Vector3(
            THREE.MathUtils.lerp(a.x, b.x, t) + (Math.random() - 0.5) * j,
            THREE.MathUtils.lerp(a.y, b.y, t) + (Math.random() - 0.5) * j * 0.65,
            THREE.MathUtils.lerp(a.z, b.z, t) + (Math.random() - 0.5) * j,
          ),
        );
      }
    }
    const last = points[points.length - 1];
    jagged.push(new THREE.Vector3(last.x, last.y, last.z));

    const coreMat = new THREE.MeshBasicMaterial({
      color: '#ffffff',
      transparent: true,
      opacity: 1,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const haloMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(color),
      transparent: true,
      opacity: 0.78,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    slot.coreMats.push(coreMat);
    slot.haloMats.push(haloMat);

    for (let i = 0; i < jagged.length - 1; i++) {
      const p0 = jagged[i];
      const p1 = jagged[i + 1];
      const dist = p0.distanceTo(p1);
      if (dist < 0.02) continue;
      _vec3A.subVectors(p1, p0).normalize();
      _quatA.setFromUnitVectors(_up, _vec3A);

      const coreGeo = new THREE.CylinderGeometry(0.055, 0.055, dist + 0.04, 5, 1, true);
      const coreMesh = new THREE.Mesh(coreGeo, coreMat);
      coreMesh.position.lerpVectors(p0, p1, 0.5);
      coreMesh.quaternion.copy(_quatA);
      slot.group.add(coreMesh);

      const haloGeo = new THREE.CylinderGeometry(0.19, 0.19, dist + 0.06, 5, 1, true);
      const haloMesh = new THREE.Mesh(haloGeo, haloMat);
      haloMesh.position.copy(coreMesh.position);
      haloMesh.quaternion.copy(_quatA);
      slot.group.add(haloMesh);
    }

    slot.active = true;
    slot.age = 0;
    slot.duration = 0.22;
    slot.group.visible = true;

    const mid = points[Math.floor(points.length / 2)];
    this.triggerFlashLight(mid.x, mid.y + 0.5, mid.z, color, 16, 0.18);
  }

  private triggerFlashLight(
    x: number,
    y: number,
    z: number,
    color: string,
    intensity: number,
    duration: number,
  ): void {
    const slot = this.flashLights.find((f) => f.age >= f.duration) ?? this.flashLights[0];
    slot.light.color.set(color);
    slot.light.position.set(x, y, z);
    slot.light.intensity = intensity;
    slot.peakIntensity = intensity;
    slot.age = 0;
    slot.duration = duration;
  }

  public addScreenShake(amount: number): void {
    this.shakeIntensity = Math.min(1.6, this.shakeIntensity + amount);
  }

  public addFovKick(amount: number): void {
    this.fovKick = Math.min(8.5, this.fovKick + amount);
  }

  public resetFx(): void {
    this.shakeIntensity = 0;
    this.fovKick = 0;
    const zeroScale = new THREE.Matrix4().makeScale(0, 0, 0);
    for (let i = 0; i < MAX_PARTICLES; i++) {
      this.particles[i].active = false;
      this.particleMesh.setMatrixAt(i, zeroScale);
    }
    this.particleMesh.instanceMatrix.needsUpdate = true;
    for (const s of this.shockwaves) {
      s.active = false;
      s.mesh.visible = false;
    }
    for (const a of this.afterimages) {
      a.active = false;
      a.mesh.visible = false;
    }
  }

  public projectToScreen(x: number, y: number, z: number): ScreenProjection {
    _vec3A.set(x, y, z).project(this.camera);
    const visible = _vec3A.z >= -1 && _vec3A.z <= 1 && Math.abs(_vec3A.x) <= 1.15 && Math.abs(_vec3A.y) <= 1.15;
    return {
      x: (_vec3A.x * 0.5 + 0.5) * this.width,
      y: (-_vec3A.y * 0.5 + 0.5) * this.height,
      visible,
    };
  }

  public resize(width: number, height: number): void {
    this.width = Math.max(width, 1);
    this.height = Math.max(height, 1);
    this.camera.aspect = this.width / this.height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(this.width, this.height, false);
  }

  // =====================================================================
  //  ANIMATION HELPER
  // =====================================================================

  private setAnimAction(
    inst: AssetInstance,
    current: 'idle' | 'walk' | 'run' | null,
    target: 'idle' | 'walk' | 'run',
    timeScale = 1,
  ): 'idle' | 'walk' | 'run' | null {
    if (!inst.mixer) return null;
    const resolved = inst.actions[target]
      ? target
      : target === 'run' && inst.actions.walk
        ? 'walk'
        : target === 'walk' && inst.actions.run
          ? 'run'
          : inst.actions.idle
            ? 'idle'
            : null;
    if (!resolved) return null;

    const nextAction = inst.actions[resolved]!;
    nextAction.timeScale = timeScale;

    if (current !== resolved) {
      const prevAction = current ? inst.actions[current] : undefined;
      nextAction.reset().setEffectiveWeight(1).play();
      if (prevAction && prevAction !== nextAction) {
        prevAction.crossFadeTo(nextAction, 0.16, false);
      }
    }
    return resolved;
  }

  private applyEmissiveState(
    inst: AssetInstance,
    mode: 'normal' | 'hit' | 'slow' | 'warn',
  ): void {
    for (const base of inst.baseEmissives) {
      if (mode === 'hit') {
        base.mat.emissive.copy(WHITE_COLOR);
        base.mat.emissiveIntensity = Math.max(base.intensity, 1.35);
      } else if (mode === 'slow') {
        base.mat.emissive.copy(CRYO_COLOR);
        base.mat.emissiveIntensity = Math.max(base.intensity, 0.85);
      } else if (mode === 'warn') {
        base.mat.emissive.copy(WARN_COLOR);
        base.mat.emissiveIntensity = Math.max(base.intensity, 0.95);
      } else {
        base.mat.emissive.copy(base.color);
        base.mat.emissiveIntensity = base.intensity;
      }
    }
  }

  // =====================================================================
  //  FRAME RENDER LOOP
  // =====================================================================

  public render(state: GameState, dt: number): void {
    if (this.disposed) return;
    const safeDt = Math.min(Math.max(dt, 0), 0.05);
    this.elapsedClock += safeDt;

    // Auto-swap models cleanly once real GLBs finish loading asynchronously
    if (this.assets.version !== this.lastAssetsVersion) {
      this.lastAssetsVersion = this.assets.version;
      if (this.lastAssetsVersion > 0) {
        this.refreshModels();
      }
    }

    this.updateAtmosphere(state, safeDt);
    this.updateEnvironment(safeDt);
    this.syncObelisks(state.obelisks);
    this.syncPlayer(state, safeDt);
    this.syncEnemies(state.enemies, safeDt);
    this.syncProjectiles(state.projectiles);
    this.syncOrbitals(state);
    this.syncDrones(state, safeDt);
    this.syncHazards(state.hazards);
    this.syncGems(state);
    this.syncChests(state.chests);
    this.syncPickups(state.pickups);
    this.updateFx(safeDt);
    this.updateCamera(state, safeDt);

    // Follow player gently with key shadow camera for razor-sharp shadows
    this.keyLight.position.set(state.player.x + 22, 34, state.player.z + 20);
    this.keyLight.target.position.set(state.player.x, 0, state.player.z);
    this.keyLight.target.updateMatrixWorld();

    this.renderer.render(this.scene, this.camera);
  }

  private updateAtmosphere(state: GameState, dt: number): void {
    const targetEclipse = state.eclipseTimer > 0 ? 1 : 0;
    const targetBoss = state.boss ? 1 : 0;
    this.atmosphereEclipse = THREE.MathUtils.lerp(this.atmosphereEclipse, targetEclipse, dt * 1.4);
    this.atmosphereBoss = THREE.MathUtils.lerp(this.atmosphereBoss, targetBoss, dt * 1.2);

    const fog = this.scene.fog as THREE.FogExp2;
    _colorA.copy(NORMAL_FOG).lerp(ECLIPSE_FOG, Math.max(this.atmosphereEclipse * 0.85, this.atmosphereBoss * 0.55));
    fog.color.copy(_colorA);
    fog.density = 0.0085 + this.atmosphereEclipse * 0.0018;
    if (this.scene.background instanceof THREE.Color) {
      this.scene.background.copy(_colorA);
    }

    _colorB.copy(NORMAL_RIM)
      .lerp(ECLIPSE_RIM, this.atmosphereEclipse * 0.8)
      .lerp(BOSS_RIM, this.atmosphereBoss * 0.45);
    this.rimLight.color.copy(_colorB);

    const barrierPulse = 0.36 + Math.sin(this.elapsedClock * 2.5) * 0.07;
    this.barrierMat.color.copy(CYAN_COLOR).lerp(WARN_COLOR, Math.max(this.atmosphereEclipse * 0.75, this.atmosphereBoss * 0.6));
    this.barrierMat.opacity = barrierPulse;
    this.barrierInnerRingMat.color.copy(this.barrierMat.color);
    this.emberMat.color.copy(_colorB);
  }

  private updateEnvironment(dt: number): void {
    this.barrierTex.offset.x += dt * 0.08;
    this.distantPlanet.rotation.y += dt * 0.015;

    for (const isl of this.floatingIslands) {
      isl.group.position.y = isl.baseY + Math.sin(this.elapsedClock * isl.speed + isl.phase) * 0.9;
    }

    const posAttr = this.embers.geometry.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < posAttr.count; i++) {
      let y = posAttr.getY(i) + dt * (0.65 + (i % 5) * 0.14);
      let x = posAttr.getX(i) + Math.sin(this.elapsedClock * 0.55 + this.emberPhases[i]) * dt * 0.45;
      let z = posAttr.getZ(i) + Math.cos(this.elapsedClock * 0.42 + this.emberPhases[i]) * dt * 0.45;
      if (y > 19) {
        y = 0.5;
        const a = hash2(i, this.elapsedClock) * Math.PI * 2;
        const r = Math.sqrt(hash2(i + 17, 3.1)) * (ARENA_RADIUS + 12);
        x = Math.cos(a) * r;
        z = Math.sin(a) * r;
      }
      posAttr.setXYZ(i, x, y, z);
    }
    posAttr.needsUpdate = true;
  }

  private syncObelisks(obelisks: ObeliskProp[]): void {
    const sig = obelisks.map((o) => `${o.x.toFixed(1)},${o.z.toFixed(1)},${o.scale.toFixed(2)}`).join('|');
    if (sig !== this.obeliskSignature) {
      for (const ov of this.obeliskVisuals) {
        this.scene.remove(ov.instance.root);
        this.scene.remove(ov.ring);
        ov.instance.dispose();
        (ov.ring.material as THREE.Material).dispose();
        ov.ring.geometry.dispose();
      }
      this.obeliskVisuals = [];
      this.obeliskSignature = sig;

      for (const prop of obelisks) {
        const inst = this.assets.createObelisk();
        inst.root.position.set(prop.x, 0, prop.z);
        inst.root.rotation.y = prop.rotY;
        inst.root.scale.setScalar(prop.scale);
        this.scene.add(inst.root);

        const rGeo = new THREE.PlaneGeometry(prop.radius * 3.1, prop.radius * 3.1);
        rGeo.rotateX(-Math.PI / 2);
        const rMat = new THREE.MeshBasicMaterial({
          map: this.ringTex,
          color: PALETTE.cyan,
          transparent: true,
          opacity: 0.42,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        });
        const ring = new THREE.Mesh(rGeo, rMat);
        ring.position.set(prop.x, 0.04, prop.z);
        this.scene.add(ring);

        this.obeliskVisuals.push({ prop, instance: inst, ring });
      }
    }

    const pulse = 0.34 + Math.sin(this.elapsedClock * 2.1) * 0.1;
    for (const ov of this.obeliskVisuals) {
      (ov.ring.material as THREE.MeshBasicMaterial).opacity = pulse;
    }
  }

  private syncPlayer(state: GameState, dt: number): void {
    const p = state.player;
    this.playerRoot.position.set(p.x, 0, p.z);
    this.playerRoot.rotation.y = lerpAngle(this.playerRoot.rotation.y, p.facing, Math.min(1, dt * 16));

    // Animation crossfade or snappy procedural stride
    if (this.playerInstance) {
      if (this.playerInstance.mixer) {
        const target = p.isDashing || p.animSpeed > 1.15 ? 'run' : p.isMoving ? 'walk' : 'idle';
        const speedScale = target === 'idle' ? 1 : Math.max(0.75, p.animSpeed);
        this.playerCurrentAction = this.setAnimAction(
          this.playerInstance,
          this.playerCurrentAction,
          target,
          speedScale,
        );
        this.playerInstance.mixer.update(dt);
        this.playerInstance.visual.position.y = 0;
        this.playerInstance.visual.rotation.x = p.isDashing ? 0.24 : 0;
      } else {
        const bob = p.isMoving ? Math.abs(Math.sin(this.elapsedClock * 13 * Math.max(0.8, p.animSpeed))) * 0.14 : Math.sin(this.elapsedClock * 2.8) * 0.04;
        this.playerInstance.visual.position.y = bob;
        this.playerInstance.visual.rotation.x = p.isDashing ? 0.34 : p.isMoving ? 0.12 : 0;
        this.playerInstance.visual.rotation.z = p.isMoving ? Math.sin(this.elapsedClock * 6.5) * 0.05 : 0;
      }

      // Hurt flash / white overdrive pulse
      if (p.hurtTimer > 0.08) {
        this.applyEmissiveState(this.playerInstance, 'warn');
      } else if (p.shieldFlash > 0.05) {
        this.applyEmissiveState(this.playerInstance, 'hit');
      } else {
        this.applyEmissiveState(this.playerInstance, 'normal');
      }
    }

    // Ground aura ring pulse
    const overdriveOn = p.overdriveActiveTimer > 0;
    const auraColor = overdriveOn ? GOLD_COLOR : CYAN_COLOR;
    const ringMat = this.playerAuraRing.material as THREE.MeshBasicMaterial;
    const glowMat = this.playerAuraGlow.material as THREE.MeshBasicMaterial;
    ringMat.color.copy(auraColor);
    glowMat.color.copy(auraColor);
    const s = (overdriveOn ? 1.38 : 1.0) + Math.sin(this.elapsedClock * (overdriveOn ? 10 : 3.2)) * 0.07;
    this.playerAuraRing.scale.set(s, 1, s);
    this.playerAuraRing.rotation.y += dt * (overdriveOn ? 3.5 : 0.65);

    // Shield flash ring
    const shieldMat = this.playerShieldRing.material as THREE.MeshBasicMaterial;
    shieldMat.opacity = THREE.MathUtils.clamp(p.shieldFlash * 1.8, 0, 0.9);
    const shScale = 1.0 + (1 - Math.min(1, p.shieldFlash)) * 0.5;
    this.playerShieldRing.scale.set(shScale, 1, shScale);

    // Overdrive golden-cyan plasma pillar aura
    this.playerOverdriveGroup.visible = overdriveOn;
    if (overdriveOn) {
      this.playerOverdrivePillar.rotation.y += dt * 4.5;
      const pOp = 0.42 + Math.sin(this.elapsedClock * 16) * 0.14;
      (this.playerOverdrivePillar.material as THREE.MeshBasicMaterial).opacity = pOp;
      this.playerOverdriveRing1.rotation.x += dt * 4.2;
      this.playerOverdriveRing1.rotation.y += dt * 3.1;
      this.playerOverdriveRing2.rotation.x -= dt * 3.6;
      this.playerOverdriveRing2.rotation.z += dt * 4.5;
    }

    // Dynamic player follow light
    this.playerLight.position.set(p.x, overdriveOn ? 3.1 : 2.2, p.z);
    this.playerLight.color.copy(overdriveOn ? GOLD_COLOR : CYAN_COLOR);
    this.playerLight.intensity = overdriveOn ? 11.5 + Math.sin(this.elapsedClock * 14) * 2.5 : 5.4;

    // Dash afterimage ghosts
    if (p.isDashing) {
      this.afterimageSpawnTimer -= dt;
      if (this.afterimageSpawnTimer <= 0) {
        this.afterimageSpawnTimer = 0.04;
        const slot = this.afterimages.find((a) => !a.active) ?? this.afterimages[0];
        slot.active = true;
        slot.age = 0;
        slot.duration = 0.28;
        slot.mat.color.copy(overdriveOn ? GOLD_COLOR : CYAN_COLOR);
        slot.mat.opacity = 0.52;
        slot.mesh.position.set(p.x, 0.95, p.z);
        slot.mesh.rotation.y = p.facing;
        slot.mesh.scale.set(1, 1, 1);
        slot.mesh.visible = true;
      }
    } else {
      this.afterimageSpawnTimer = 0;
    }
  }

  private syncEnemies(enemies: EnemyState[], dt: number): void {
    const aliveIds = new Set<number>();

    for (const e of enemies) {
      aliveIds.add(e.id);
      let ev = this.enemyVisuals.get(e.id);

      if (!ev) {
        const inst = this.assets.createEntityInstance(e.kind);
        const root = new THREE.Group();
        root.add(inst.root);
        root.position.set(e.x, 0, e.z);
        root.rotation.y = e.facing;

        ev = {
          id: e.id,
          kind: e.kind,
          instance: inst,
          root,
          activeFlashState: 'normal',
          currentAction: inst.actions.idle ? 'idle' : inst.actions.walk ? 'walk' : null,
          bobPhase: Math.random() * Math.PI * 2,
        };

        if (e.elite && e.kind !== 'boss') {
          const crownMat = new THREE.MeshBasicMaterial({
            color: PALETTE.gold,
            transparent: true,
            opacity: 0.95,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
          });
          const crown = new THREE.Mesh(this.crownGeo, crownMat);
          crown.rotation.x = Math.PI / 2;
          crown.position.y = inst.height + 0.38;
          root.add(crown);
          ev.eliteCrown = crown;

          const erGeo = new THREE.PlaneGeometry(e.radius * 3.1, e.radius * 3.1);
          erGeo.rotateX(-Math.PI / 2);
          const erMat = new THREE.MeshBasicMaterial({
            map: this.ringTex,
            color: PALETTE.gold,
            transparent: true,
            opacity: 0.72,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
          });
          const er = new THREE.Mesh(erGeo, erMat);
          er.position.y = 0.05;
          root.add(er);
          ev.eliteRing = er;
        }

        if (e.kind === 'boss') {
          const baGeo = new THREE.PlaneGeometry(7.6, 7.6);
          baGeo.rotateX(-Math.PI / 2);
          const baMat = new THREE.MeshBasicMaterial({
            map: this.ringTex,
            color: PALETTE.crimson,
            transparent: true,
            opacity: 0.85,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
          });
          const ba = new THREE.Mesh(baGeo, baMat);
          ba.position.y = 0.06;
          root.add(ba);
          ev.bossAuraRing = ba;

          const bpMat = new THREE.MeshBasicMaterial({
            color: PALETTE.gold,
            transparent: true,
            opacity: 0.85,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
          });
          const bp = new THREE.Mesh(new THREE.TorusGeometry(2.9, 0.11, 8, 32), bpMat);
          bp.rotation.x = Math.PI / 2;
          bp.position.y = 1.6;
          bp.visible = false;
          root.add(bp);
          ev.bossPhaseRing = bp;

          const bGlow = new THREE.Sprite(
            new THREE.SpriteMaterial({
              map: this.glowTex,
              color: PALETTE.crimson,
              transparent: true,
              opacity: 0.48,
              blending: THREE.AdditiveBlending,
              depthWrite: false,
            }),
          );
          bGlow.position.set(0, 2.8, 0);
          bGlow.scale.set(7.5, 7.5, 1);
          root.add(bGlow);
          ev.bossGlowSprite = bGlow;
        }

        this.scene.add(root);
        this.enemyVisuals.set(e.id, ev);
      }

      // Position & smooth orientation
      ev.root.position.set(e.x, 0, e.z);
      ev.root.rotation.y = lerpAngle(ev.root.rotation.y, e.facing, Math.min(1, dt * 12));

      const baseScale = e.elite && e.kind !== 'boss' ? 1.28 : 1.0;
      ev.instance.root.scale.setScalar(baseScale);

      // Update animation or procedural species motion
      if (ev.instance.mixer) {
        const isFast = e.kind === 'boss' && (e.phase >= 2 || e.dashTimer > 0);
        ev.currentAction = this.setAnimAction(
          ev.instance,
          ev.currentAction,
          isFast ? 'run' : 'walk',
          e.slowTimer > 0 ? 0.55 : isFast ? 1.25 : 1.0,
        );
        ev.instance.mixer.update(dt);
      } else {
        const t = e.age + ev.bobPhase;
        if (e.kind === 'sentinel') {
          ev.instance.visual.position.y = 0.25 + Math.sin(t * 3.4) * 0.22;
          ev.instance.visual.rotation.z = Math.sin(t * 2.2) * 0.14;
          ev.instance.visual.rotation.y = Math.sin(t * 1.4) * 0.18;
        } else if (e.kind === 'crawler') {
          ev.instance.visual.position.y = Math.abs(Math.sin(t * 14)) * 0.08;
          ev.instance.visual.rotation.z = Math.sin(t * 16) * 0.1;
          ev.instance.visual.rotation.x = 0.1;
        } else if (e.kind === 'hound') {
          ev.instance.visual.position.y = Math.abs(Math.sin(t * 11)) * 0.14;
          ev.instance.visual.rotation.x = e.dashTimer > 0 ? 0.36 : 0.12;
        } else if (e.kind === 'golem') {
          ev.instance.visual.position.y = Math.abs(Math.sin(t * 5.2)) * 0.12;
          ev.instance.visual.rotation.z = Math.sin(t * 2.6) * 0.07;
        } else if (e.kind === 'boss') {
          ev.instance.visual.position.y = Math.abs(Math.sin(t * 3.6)) * 0.18;
          ev.instance.visual.rotation.x = e.dashTimer > 0 ? 0.28 : 0;
        }
      }

      // Elite crown spin
      if (ev.eliteCrown) {
        ev.eliteCrown.rotation.z += dt * 2.8;
        ev.eliteCrown.position.y = ev.instance.height * baseScale + 0.38 + Math.sin(this.elapsedClock * 4 + ev.bobPhase) * 0.1;
      }

      // Boss phase aura escalation
      if (ev.bossAuraRing) {
        ev.bossAuraRing.rotation.y -= dt * (0.9 + (e.phase - 1) * 0.6);
        const bs = 1.0 + Math.sin(this.elapsedClock * 4.5) * 0.06 + (e.phase - 1) * 0.12;
        ev.bossAuraRing.scale.set(bs, 1, bs);
        const mat = ev.bossAuraRing.material as THREE.MeshBasicMaterial;
        mat.color.set(e.phase >= 3 ? '#ffca3a' : e.phase >= 2 ? '#ff6b2b' : PALETTE.crimson);
      }
      if (ev.bossPhaseRing) {
        ev.bossPhaseRing.visible = e.phase >= 2;
        if (e.phase >= 2) {
          ev.bossPhaseRing.rotation.x = Math.PI / 2 + Math.sin(this.elapsedClock * 2.2) * 0.35;
          ev.bossPhaseRing.rotation.z += dt * (e.phase >= 3 ? 4.2 : 2.1);
          ev.bossPhaseRing.position.y = 1.9 + Math.sin(this.elapsedClock * 3.0) * 0.6;
        }
      }
      if (ev.bossGlowSprite) {
        ev.bossGlowSprite.material.color.set(e.phase >= 3 ? '#ffca3a' : PALETTE.crimson);
        ev.bossGlowSprite.material.opacity = 0.36 + (e.phase - 1) * 0.14 + Math.sin(this.elapsedClock * 6) * 0.06;
      }

      // Emissive state: hit flash > telegraph warn > cryo slow > normal
      const nextFlash: EnemyVisual['activeFlashState'] =
        e.hitFlash > 0
          ? 'hit'
          : e.telegraphTimer > 0
            ? 'warn'
            : e.slowTimer > 0
              ? 'slow'
              : 'normal';
      if (nextFlash !== ev.activeFlashState) {
        ev.activeFlashState = nextFlash;
        this.applyEmissiveState(ev.instance, nextFlash);
      }
    }

    // Cleanup removed enemies
    for (const [id, ev] of this.enemyVisuals) {
      if (!aliveIds.has(id)) {
        this.scene.remove(ev.root);
        ev.instance.dispose();
        if (ev.eliteCrown) (ev.eliteCrown.material as THREE.Material).dispose();
        if (ev.eliteRing) {
          ev.eliteRing.geometry.dispose();
          (ev.eliteRing.material as THREE.Material).dispose();
        }
        if (ev.bossAuraRing) {
          ev.bossAuraRing.geometry.dispose();
          (ev.bossAuraRing.material as THREE.Material).dispose();
        }
        if (ev.bossPhaseRing) {
          ev.bossPhaseRing.geometry.dispose();
          (ev.bossPhaseRing.material as THREE.Material).dispose();
        }
        if (ev.bossGlowSprite) ev.bossGlowSprite.material.dispose();
        this.enemyVisuals.delete(id);
      }
    }
  }

  private syncProjectiles(projectiles: ProjectileState[]): void {
    const alive = new Set<number>();

    for (const pr of projectiles) {
      alive.add(pr.id);
      let pv = this.projectileVisuals.get(pr.id);

      if (!pv) {
        const root = new THREE.Group();
        const isOrb = pr.kind === 'enemy_orb' || pr.kind === 'boss_orb';
        const coreMat = new THREE.MeshBasicMaterial({
          color: pr.kind === 'bolt' || pr.kind === 'evolved_bolt' || pr.kind === 'drone_laser' ? '#e8ffff' : pr.color,
        });
        const core = new THREE.Mesh(isOrb ? this.orbGeo : this.boltGeo, coreMat);
        root.add(core);

        const halo = new THREE.Sprite(
          new THREE.SpriteMaterial({
            map: this.glowTex,
            color: new THREE.Color(pr.color),
            transparent: true,
            opacity: pr.kind === 'boss_orb' ? 0.92 : 0.8,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
          }),
        );
        const haloSize =
          pr.kind === 'boss_orb'
            ? 2.8
            : pr.kind === 'evolved_bolt'
              ? 1.9
              : pr.kind === 'enemy_orb'
                ? 1.45
                : pr.kind === 'drone_laser'
                  ? 1.5
                  : 1.35;
        halo.scale.set(haloSize, haloSize, 1);
        root.add(halo);

        this.scene.add(root);
        pv = { id: pr.id, kind: pr.kind, root, core, halo };
        this.projectileVisuals.set(pr.id, pv);
      }

      pv.root.position.set(pr.x, pr.y, pr.z);
      if (pr.kind === 'bolt' || pr.kind === 'evolved_bolt' || pr.kind === 'drone_laser') {
        pv.root.rotation.y = Math.atan2(pr.vx, pr.vz);
        const len = pr.kind === 'drone_laser' ? 1.5 : pr.kind === 'evolved_bolt' ? 1.35 : 1.0;
        pv.core.scale.set(pr.kind === 'evolved_bolt' ? 1.25 : 0.85, 0.85, len);
      } else {
        const s = pr.kind === 'boss_orb' ? 2.1 : 1.0;
        const pulse = 1 + Math.sin(this.elapsedClock * 18 + pr.id) * 0.1;
        pv.core.scale.setScalar(s * pulse);
      }
    }

    for (const [id, pv] of this.projectileVisuals) {
      if (!alive.has(id)) {
        this.scene.remove(pv.root);
        (pv.core.material as THREE.Material).dispose();
        pv.halo.material.dispose();
        this.projectileVisuals.delete(id);
      }
    }
  }

  private syncOrbitals(state: GameState): void {
    const needed = state.orbitals.length;

    while (this.orbitalVisuals.length < needed) {
      const root = new THREE.Group();
      const mat = new THREE.MeshStandardMaterial({
        color: PALETTE.gold,
        emissive: PALETTE.gold,
        emissiveIntensity: 2.0,
        roughness: 0.15,
        metalness: 0.4,
      });
      const blade = new THREE.Mesh(this.crescentGeo, mat);
      root.add(blade);

      const halo = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: this.glowTex,
          color: new THREE.Color(PALETTE.gold),
          transparent: true,
          opacity: 0.78,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      );
      halo.scale.set(2.3, 2.3, 1);
      root.add(halo);

      this.scene.add(root);
      this.orbitalVisuals.push({ root, blade, halo, mat, evolved: false });
    }

    for (let i = 0; i < this.orbitalVisuals.length; i++) {
      const ov = this.orbitalVisuals[i];
      if (i >= needed) {
        ov.root.visible = false;
        continue;
      }
      const ob = state.orbitals[i];
      ov.root.visible = true;
      ov.root.position.set(ob.x, 1.12, ob.z);
      ov.root.rotation.y = ob.angle + Math.PI / 2;
      ov.blade.rotation.y = this.elapsedClock * (ob.evolved ? 12 : 7);

      if (ov.evolved !== ob.evolved) {
        ov.evolved = ob.evolved;
        const col = ob.evolved ? '#ff7b00' : PALETTE.gold;
        ov.mat.color.set(ob.evolved ? '#ffe28a' : PALETTE.gold);
        ov.mat.emissive.set(col);
        ov.mat.emissiveIntensity = ob.evolved ? 2.6 : 2.0;
        ov.halo.material.color.set(col);
        const s = ob.evolved ? 1.38 : 1.0;
        ov.blade.scale.setScalar(s);
        ov.halo.scale.set(ob.evolved ? 3.2 : 2.3, ob.evolved ? 3.2 : 2.3, 1);
      }
    }
  }

  private syncDrones(state: GameState, dt: number): void {
    const alive = new Set<number>();

    for (const d of state.drones) {
      alive.add(d.id);
      let dv = this.droneVisuals.get(d.id);
      if (!dv) {
        const root = new THREE.Group();
        const hullMat = new THREE.MeshStandardMaterial({
          color: PALETTE.emerald,
          emissive: PALETTE.emerald,
          emissiveIntensity: 1.5,
          roughness: 0.22,
          metalness: 0.72,
        });
        const hull = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.72, 3), hullMat);
        hull.rotation.x = Math.PI / 2;
        root.add(hull);

        const wing = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.08, 0.28), hullMat);
        wing.position.z = -0.14;
        root.add(wing);

        const glow = new THREE.Sprite(
          new THREE.SpriteMaterial({
            map: this.glowTex,
            color: new THREE.Color(PALETTE.emerald),
            transparent: true,
            opacity: 0.75,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
          }),
        );
        glow.scale.set(1.5, 1.5, 1);
        root.add(glow);

        this.scene.add(root);
        dv = { id: d.id, root, hull, wing, glow, hullMat, evolved: false };
        this.droneVisuals.set(d.id, dv);
      }

      const hoverY = d.y + Math.sin(this.elapsedClock * 5 + d.id) * 0.14;
      dv.root.position.set(d.x, hoverY, d.z);
      const tangentAngle = Math.atan2(state.player.x - d.x, state.player.z - d.z) + Math.PI / 2;
      dv.root.rotation.y = lerpAngle(dv.root.rotation.y, tangentAngle, Math.min(1, dt * 10));
      dv.root.rotation.z = Math.sin(this.elapsedClock * 4 + d.id) * 0.2;

      if (dv.evolved !== d.evolved) {
        dv.evolved = d.evolved;
        const c = d.evolved ? PALETTE.gold : PALETTE.emerald;
        dv.hullMat.color.set(c);
        dv.hullMat.emissive.set(c);
        dv.glow.material.color.set(c);
        dv.root.scale.setScalar(d.evolved ? 1.25 : 1.0);
      }
    }

    for (const [id, dv] of this.droneVisuals) {
      if (!alive.has(id)) {
        this.scene.remove(dv.root);
        dv.hull.geometry.dispose();
        dv.wing.geometry.dispose();
        dv.hullMat.dispose();
        dv.glow.material.dispose();
        this.droneVisuals.delete(id);
      }
    }
  }

  private syncHazards(hazards: HazardZone[]): void {
    const alive = new Set<number>();

    for (const h of hazards) {
      alive.add(h.id);
      let hv = this.hazardVisuals.get(h.id);
      const progress = THREE.MathUtils.clamp(h.timer / Math.max(0.01, h.duration), 0, 1);

      if (!hv) {
        const root = new THREE.Group();
        hv = { id: h.id, kind: h.kind, root };

        if (h.kind === 'charge_line') {
          const ex = h.endX ?? h.x;
          const ez = h.endZ ?? h.z;
          const dx = ex - h.x;
          const dz = ez - h.z;
          const len = Math.max(0.5, Math.hypot(dx, dz));
          const lGeo = new THREE.PlaneGeometry(h.radius * 2, len);
          lGeo.rotateX(-Math.PI / 2);
          const lMat = new THREE.MeshBasicMaterial({
            color: new THREE.Color(h.color || PALETTE.crimson),
            transparent: true,
            opacity: 0.45,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            side: THREE.DoubleSide,
          });
          const lineMesh = new THREE.Mesh(lGeo, lMat);
          lineMesh.position.set((h.x + ex) * 0.5, 0.08, (h.z + ez) * 0.5);
          lineMesh.rotation.y = Math.atan2(dx, dz);
          root.add(lineMesh);
          hv.lineMesh = lineMesh;
        } else {
          const rGeo = new THREE.PlaneGeometry(2, 2);
          rGeo.rotateX(-Math.PI / 2);
          const rMat = new THREE.MeshBasicMaterial({
            map: this.ringTex,
            color: new THREE.Color(h.color),
            transparent: true,
            opacity: 0.9,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
          });
          const ring = new THREE.Mesh(rGeo, rMat);
          ring.position.y = 0.07;
          root.add(ring);
          hv.ring = ring;

          const fGeo = new THREE.PlaneGeometry(2, 2);
          fGeo.rotateX(-Math.PI / 2);
          const fMat = new THREE.MeshBasicMaterial({
            map: this.softDiscTex,
            color: new THREE.Color(h.color),
            transparent: true,
            opacity: 0.28,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
          });
          const fill = new THREE.Mesh(fGeo, fMat);
          fill.position.y = 0.05;
          root.add(fill);
          hv.fill = fill;

          if (h.kind === 'mortar_target' || h.kind === 'boss_meteor') {
            const mMat = new THREE.MeshBasicMaterial({ color: h.kind === 'boss_meteor' ? '#ff9e00' : '#ffd166' });
            const meteor = new THREE.Mesh(this.orbGeo, mMat);
            meteor.scale.setScalar(h.kind === 'boss_meteor' ? 2.4 : 1.7);
            meteor.visible = false;
            root.add(meteor);
            hv.meteor = meteor;

            const mg = new THREE.Sprite(
              new THREE.SpriteMaterial({
                map: this.glowTex,
                color: new THREE.Color(h.color),
                transparent: true,
                opacity: 0.92,
                blending: THREE.AdditiveBlending,
                depthWrite: false,
              }),
            );
            mg.scale.set(4.5, 4.5, 1);
            mg.visible = false;
            root.add(mg);
            hv.meteorGlow = mg;
          }
        }

        this.scene.add(root);
        this.hazardVisuals.set(h.id, hv);
      }

      if (h.kind === 'charge_line' && hv.lineMesh) {
        const flash = 0.35 + Math.abs(Math.sin(progress * Math.PI * 8)) * 0.45;
        (hv.lineMesh.material as THREE.MeshBasicMaterial).opacity = flash * (1 - progress * 0.15);
      } else if (hv.ring && hv.fill) {
        hv.root.position.set(h.x, 0, h.z);
        if (h.kind === 'cryo_ring' || h.kind === 'overdrive_nova') {
          const curR = h.radius * Math.max(0.15, progress);
          hv.ring.scale.set(curR, 1, curR);
          hv.fill.scale.set(curR, 1, curR);
          (hv.ring.material as THREE.MeshBasicMaterial).opacity = (1 - progress) * 0.95;
          (hv.fill.material as THREE.MeshBasicMaterial).opacity = (1 - progress) * 0.34;
        } else {
          // Ground telegraph filling inward-out toward impact
          hv.ring.scale.set(h.radius, 1, h.radius);
          hv.fill.scale.set(h.radius * progress, 1, h.radius * progress);
          const pulse = 0.7 + Math.sin(this.elapsedClock * 20) * 0.25;
          (hv.ring.material as THREE.MeshBasicMaterial).opacity = pulse;
          (hv.fill.material as THREE.MeshBasicMaterial).opacity = 0.22 + progress * 0.42;

          // Falling meteor descending sharply right before detonation
          if (hv.meteor && hv.meteorGlow) {
            if (progress > 0.35 && !h.triggered) {
              const dropT = (progress - 0.35) / 0.65;
              const y = (1 - dropT * dropT) * 20;
              hv.meteor.visible = true;
              hv.meteorGlow.visible = true;
              hv.meteor.position.set(0, y, 0);
              hv.meteorGlow.position.set(0, y, 0);
            } else {
              hv.meteor.visible = false;
              hv.meteorGlow.visible = false;
            }
          }
        }
      }
    }

    for (const [id, hv] of this.hazardVisuals) {
      if (!alive.has(id)) {
        this.scene.remove(hv.root);
        hv.ring?.geometry.dispose();
        (hv.ring?.material as THREE.Material | undefined)?.dispose();
        hv.fill?.geometry.dispose();
        (hv.fill?.material as THREE.Material | undefined)?.dispose();
        (hv.meteor?.material as THREE.Material | undefined)?.dispose();
        hv.meteorGlow?.material.dispose();
        hv.lineMesh?.geometry.dispose();
        (hv.lineMesh?.material as THREE.Material | undefined)?.dispose();
        this.hazardVisuals.delete(id);
      }
    }
  }

  private syncGems(state: GameState): void {
    const counts = [0, 0, 0];

    for (const g of state.gems) {
      const ti = g.tier - 1;
      const idx = counts[ti];
      if (idx >= MAX_GEMS_PER_TIER) continue;
      counts[ti]++;

      const bob = Math.sin(this.elapsedClock * 4.5 + g.id * 0.7) * 0.1;
      const scale = g.tier === 3 ? 1.55 : g.tier === 2 ? 1.22 : 0.95;
      _vec3A.set(g.x, 0.48 + bob, g.z);
      _quatA.setFromEuler(
        new THREE.Euler(0.35, this.elapsedClock * 2.8 + g.id, 0.25),
      );
      _vec3B.set(scale, scale * 1.35, scale);
      _mat4A.compose(_vec3A, _quatA, _vec3B);
      this.gemMeshes[ti].setMatrixAt(idx, _mat4A);
    }

    for (let i = 0; i < 3; i++) {
      this.gemMeshes[i].count = counts[i];
      this.gemMeshes[i].instanceMatrix.needsUpdate = true;
    }
  }

  private syncChests(chests: RelicChest[]): void {
    const alive = new Set<number>();

    for (const c of chests) {
      alive.add(c.id);
      let cv = this.chestVisuals.get(c.id);
      if (!cv) {
        const root = new THREE.Group();
        const instance = this.assets.createChest();
        root.add(instance.root);

        const beaconMat = new THREE.MeshBasicMaterial({
          map: this.beaconTex,
          color: new THREE.Color(PALETTE.gold),
          transparent: true,
          opacity: 0.46,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        });
        const beacon = new THREE.Mesh(this.beaconGeo, beaconMat);
        beacon.position.y = 8;
        root.add(beacon);

        const brGeo = new THREE.PlaneGeometry(3.6, 3.6);
        brGeo.rotateX(-Math.PI / 2);
        const brMat = new THREE.MeshBasicMaterial({
          map: this.ringTex,
          color: new THREE.Color(PALETTE.gold),
          transparent: true,
          opacity: 0.85,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        });
        const baseRing = new THREE.Mesh(brGeo, brMat);
        baseRing.position.y = 0.06;
        root.add(baseRing);

        const baseGlow = new THREE.Sprite(
          new THREE.SpriteMaterial({
            map: this.glowTex,
            color: new THREE.Color(PALETTE.gold),
            transparent: true,
            opacity: 0.65,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
          }),
        );
        baseGlow.position.y = 0.9;
        baseGlow.scale.set(3.5, 3.5, 1);
        root.add(baseGlow);

        this.scene.add(root);
        cv = { id: c.id, instance, root, beacon, baseRing, baseGlow };
        this.chestVisuals.set(c.id, cv);
      }

      cv.root.position.set(c.x, 0, c.z);
      cv.instance.root.position.y = 0.1 + Math.sin(this.elapsedClock * 3.2 + c.id) * 0.12;
      cv.instance.root.rotation.y += 0.012;
      cv.baseRing.rotation.y += 0.025;
      const pulse = 0.95 + Math.sin(this.elapsedClock * 5) * 0.12;
      cv.baseRing.scale.set(pulse, 1, pulse);
      (cv.beacon.material as THREE.MeshBasicMaterial).opacity = 0.36 + Math.sin(this.elapsedClock * 4) * 0.12;
    }

    for (const [id, cv] of this.chestVisuals) {
      if (!alive.has(id)) {
        this.scene.remove(cv.root);
        cv.instance.dispose();
        (cv.beacon.material as THREE.Material).dispose();
        cv.baseRing.geometry.dispose();
        (cv.baseRing.material as THREE.Material).dispose();
        cv.baseGlow.material.dispose();
        this.chestVisuals.delete(id);
      }
    }
  }

  private syncPickups(pickups: PickupOrb[]): void {
    const alive = new Set<number>();

    for (const pk of pickups) {
      alive.add(pk.id);
      let pv = this.pickupVisuals.get(pk.id);

      if (!pv) {
        const root = new THREE.Group();
        const isHeal = pk.kind === 'heal';
        const color = isHeal ? PALETTE.emerald : PALETTE.purple;

        const coreMat = new THREE.MeshStandardMaterial({
          color,
          emissive: color,
          emissiveIntensity: 2.0,
          roughness: 0.15,
        });
        const core = new THREE.Mesh(this.orbGeo, coreMat);
        core.scale.setScalar(0.92);
        core.position.y = 0.85;
        root.add(core);

        const rGeo = new THREE.PlaneGeometry(2.1, 2.1);
        rGeo.rotateX(-Math.PI / 2);
        const rMat = new THREE.MeshBasicMaterial({
          map: this.ringTex,
          color: new THREE.Color(color),
          transparent: true,
          opacity: 0.75,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        });
        const ring = new THREE.Mesh(rGeo, rMat);
        ring.position.y = 0.05;
        root.add(ring);

        let ring2: THREE.Mesh | undefined;
        let sprite: THREE.Sprite | undefined;
        if (isHeal) {
          sprite = new THREE.Sprite(
            new THREE.SpriteMaterial({
              map: this.crossTex,
              transparent: true,
              opacity: 0.95,
              blending: THREE.AdditiveBlending,
              depthWrite: false,
            }),
          );
          sprite.position.y = 0.9;
          sprite.scale.set(1.5, 1.5, 1);
          root.add(sprite);
        } else {
          const r2Mat = new THREE.MeshBasicMaterial({
            color: '#c77dff',
            transparent: true,
            opacity: 0.9,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
          });
          ring2 = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.055, 8, 20), r2Mat);
          ring2.position.y = 0.85;
          root.add(ring2);
        }

        this.scene.add(root);
        pv = { id: pk.id, kind: pk.kind, root, core, ring, ring2, sprite };
        this.pickupVisuals.set(pk.id, pv);
      }

      const bob = Math.sin(this.elapsedClock * 3.8 + pk.id) * 0.14;
      pv.root.position.set(pk.x, 0, pk.z);
      pv.core.position.y = 0.85 + bob;
      if (pv.sprite) pv.sprite.position.y = 0.9 + bob;
      if (pv.ring2) {
        pv.ring2.position.y = 0.85 + bob;
        pv.ring2.rotation.x += 0.05;
        pv.ring2.rotation.y += 0.04;
      }
      const pScale = 0.92 + Math.sin(this.elapsedClock * 4.5 + pk.id) * 0.14;
      pv.ring.scale.set(pScale, 1, pScale);
    }

    for (const [id, pv] of this.pickupVisuals) {
      if (!alive.has(id)) {
        this.scene.remove(pv.root);
        (pv.core.material as THREE.Material).dispose();
        pv.ring.geometry.dispose();
        (pv.ring.material as THREE.Material).dispose();
        if (pv.ring2) {
          pv.ring2.geometry.dispose();
          (pv.ring2.material as THREE.Material).dispose();
        }
        pv.sprite?.material.dispose();
        this.pickupVisuals.delete(id);
      }
    }
  }

  // =====================================================================
  //  FX UPDATE
  // =====================================================================

  private updateFx(dt: number): void {
    // Instanced spark particles
    let anyParticleUpdated = false;
    const zeroScale = _vec3C.set(0, 0, 0);
    for (let i = 0; i < MAX_PARTICLES; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      anyParticleUpdated = true;
      p.age += dt;
      if (p.age >= p.life) {
        p.active = false;
        _mat4A.makeScale(0, 0, 0);
        this.particleMesh.setMatrixAt(i, _mat4A);
        continue;
      }
      const t = p.age / p.life;
      p.vy -= 14.5 * dt;
      p.vx *= Math.max(0, 1 - 2.6 * dt);
      p.vz *= Math.max(0, 1 - 2.6 * dt);
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      if (p.y < 0.06) {
        p.y = 0.06;
        p.vy *= -0.35;
      }
      const s = p.scale * (1 - t * t);
      _vec3A.set(p.x, p.y, p.z);
      _quatA.setFromEuler(new THREE.Euler(p.age * 8, p.age * 10, 0));
      _vec3B.set(s, s, s);
      _mat4A.compose(_vec3A, _quatA, _vec3B);
      this.particleMesh.setMatrixAt(i, _mat4A);
      this.particleMesh.setColorAt(i, p.color);
    }
    void zeroScale;
    if (anyParticleUpdated) {
      this.particleMesh.instanceMatrix.needsUpdate = true;
      if (this.particleMesh.instanceColor) this.particleMesh.instanceColor.needsUpdate = true;
    }

    // Expanding shockwaves
    for (const sw of this.shockwaves) {
      if (!sw.active) continue;
      sw.age += dt;
      if (sw.age >= sw.duration) {
        sw.active = false;
        sw.mesh.visible = false;
        continue;
      }
      const t = sw.age / sw.duration;
      const eased = 1 - Math.pow(1 - t, 3);
      const r = Math.max(0.2, sw.maxRadius * eased);
      sw.mesh.scale.set(r, 1, r);
      sw.mat.opacity = (1 - t) * 0.95;
    }

    // Lightning bolts
    for (const l of this.lightningPool) {
      if (!l.active) continue;
      l.age += dt;
      if (l.age >= l.duration) {
        l.active = false;
        l.group.visible = false;
        continue;
      }
      const fade = 1 - l.age / l.duration;
      const flicker = fade * (0.75 + Math.random() * 0.35);
      for (const m of l.coreMats) m.opacity = flicker;
      for (const m of l.haloMats) m.opacity = flicker * 0.72;
    }

    // Dash afterimages
    for (const ai of this.afterimages) {
      if (!ai.active) continue;
      ai.age += dt;
      if (ai.age >= ai.duration) {
        ai.active = false;
        ai.mesh.visible = false;
        continue;
      }
      const t = ai.age / ai.duration;
      ai.mat.opacity = (1 - t) * 0.45;
      ai.mesh.scale.setScalar(1 + t * 0.2);
    }

    // Transient flash point lights
    for (const fl of this.flashLights) {
      if (fl.age < fl.duration) {
        fl.age += dt;
        const t = Math.min(1, fl.age / fl.duration);
        fl.light.intensity = fl.peakIntensity * (1 - t) * (1 - t);
      } else {
        fl.light.intensity = 0;
      }
    }
  }

  // =====================================================================
  //  CAMERA
  // =====================================================================

  private updateCamera(state: GameState, dt: number): void {
    const smooth = Math.min(1, dt * 6.5);

    if (state.phase === 'title') {
      this.titleOrbitAngle += dt * 0.2;
      const orbitDist = 20.5;
      _vec3A.set(
        Math.sin(this.titleOrbitAngle) * orbitDist,
        13.2 + Math.sin(this.titleOrbitAngle * 0.7) * 1.4,
        Math.cos(this.titleOrbitAngle) * orbitDist,
      );
      _vec3B.set(state.player.x, 1.5, state.player.z);
      this.cameraPos.lerp(_vec3A, Math.min(1, dt * 3.5));
      this.cameraTarget.lerp(_vec3B, Math.min(1, dt * 3.5));
    } else {
      const p = state.player;
      const leadX = THREE.MathUtils.clamp(p.vx * 0.26, -3.2, 3.2);
      const leadZ = THREE.MathUtils.clamp(p.vz * 0.26, -3.2, 3.2);
      const zoom = state.cameraZoomOffset || 0;

      // Angled action isometric (~50° tilt: atan2(21.5, 18.0) ≈ 50.1°)
      _vec3B.set(p.x + leadX, 0.9, p.z + leadZ);
      _vec3A.set(
        _vec3B.x,
        21.5 + zoom * 0.78,
        _vec3B.z + 18.0 + zoom * 0.65,
      );

      this.cameraTarget.lerp(_vec3B, smooth);
      this.cameraPos.lerp(_vec3A, smooth);
    }

    // Decay screen shake & FOV kick
    this.shakeIntensity = Math.max(0, this.shakeIntensity - dt * 3.8);
    this.fovKick = Math.max(0, this.fovKick - dt * 16.0);

    const shakeMag = this.shakeIntensity * this.shakeIntensity * 1.35;
    const sx = (Math.random() - 0.5) * shakeMag;
    const sy = (Math.random() - 0.5) * shakeMag * 0.65;
    const sz = (Math.random() - 0.5) * shakeMag;

    this.camera.position.set(this.cameraPos.x + sx, this.cameraPos.y + sy, this.cameraPos.z + sz);
    this.camera.lookAt(this.cameraTarget.x + sx * 0.35, this.cameraTarget.y, this.cameraTarget.z + sz * 0.35);

    const nextFov = this.baseFov + this.fovKick;
    if (Math.abs(this.camera.fov - nextFov) > 0.02) {
      this.camera.fov = nextFov;
      this.camera.updateProjectionMatrix();
    }
  }

  // =====================================================================
  //  CLEANUP
  // =====================================================================

  public dispose(): void {
    this.disposed = true;

    this.playerInstance?.dispose();
    for (const ev of this.enemyVisuals.values()) ev.instance.dispose();
    for (const ov of this.obeliskVisuals) ov.instance.dispose();
    for (const cv of this.chestVisuals.values()) cv.instance.dispose();

    this.scene.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh || (obj as THREE.Points).isPoints) {
        const mesh = obj as THREE.Mesh;
        mesh.geometry?.dispose();
        if (Array.isArray(mesh.material)) {
          mesh.material.forEach((m) => m.dispose());
        } else {
          mesh.material?.dispose();
        }
      }
    });

    this.glowTex.dispose();
    this.ringTex.dispose();
    this.softDiscTex.dispose();
    this.barrierTex.dispose();
    this.beaconTex.dispose();
    this.crossTex.dispose();
    this.skyTex.dispose();
    this.floorTextures.map.dispose();
    this.floorTextures.roughnessMap.dispose();
    this.floorTextures.emissiveMap.dispose();

    this.renderer.dispose();
    if (this.ownsCanvas && this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
