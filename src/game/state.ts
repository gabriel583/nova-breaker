import {
  ARENA_RADIUS,
  PASSIVES,
  PLAYER_BASE_RADIUS,
  WAVE_STAGES,
} from './config';
import type {
  GameState,
  ObeliskProp,
  PassiveId,
  PlayerState,
} from './types';

export const BEST_SCORE_STORAGE_KEY = 'nova_breaker_best_score';
const MUTED_STORAGE_KEY = 'nova_breaker_muted';

export interface ComputedPlayerStats {
  damageMult: number;
  cooldownMult: number;
  critChance: number;
  critMult: number;
  moveSpeed: number;
  magnetRadius: number;
  xpMult: number;
  maxHp: number;
  hpRegen: number;
  dashCooldown: number;
}

export function loadBestScore(): number {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return 0;
    const raw = window.localStorage.getItem(BEST_SCORE_STORAGE_KEY);
    const parsed = raw ? Number(raw) : 0;
    return Number.isFinite(parsed) && parsed > 0 ? Math.floor(parsed) : 0;
  } catch {
    return 0;
  }
}

export function saveBestScore(score: number): number {
  const cleanScore = Number.isFinite(score) && score > 0 ? Math.floor(score) : 0;
  const current = loadBestScore();
  const best = Math.max(current, cleanScore);
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(BEST_SCORE_STORAGE_KEY, String(best));
    }
  } catch {
    // Ignore storage quota or sandbox restrictions
  }
  return best;
}

function loadMutedPreference(): boolean {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return false;
    return window.localStorage.getItem(MUTED_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

export function createArenaObelisks(): ObeliskProp[] {
  const obelisks: ObeliskProp[] = [];

  // 4 inner landmarks rotated 45° so primary cardinal sightlines stay open
  const innerCount = 4;
  const innerRadius = 18;
  for (let i = 0; i < innerCount; i++) {
    const angle = (i * Math.PI * 2) / innerCount + Math.PI / 4;
    obelisks.push({
      x: Math.cos(angle) * innerRadius,
      z: Math.sin(angle) * innerRadius,
      radius: 1.15,
      scale: 0.92,
      rotY: -angle + Math.PI / 2,
    });
  }

  // 8 outer monoliths forming a dramatic celestial colosseum ring
  const outerCount = 8;
  const outerRadius = 34;
  for (let i = 0; i < outerCount; i++) {
    const angle = (i * Math.PI * 2) / outerCount + Math.PI / 8;
    obelisks.push({
      x: Math.cos(angle) * outerRadius,
      z: Math.sin(angle) * outerRadius,
      radius: 1.4,
      scale: i % 2 === 0 ? 1.25 : 1.05,
      rotY: -angle + Math.PI / 2,
    });
  }

  return obelisks;
}

export function getPassiveLevel(player: PlayerState, id: PassiveId): number {
  const entry = player.passives.find((p) => p.id === id);
  return entry ? entry.level : 0;
}

export function computePlayerStats(state: GameState): ComputedPlayerStats {
  const { player } = state;

  const overclockLvl = getPassiveLevel(player, 'overclock');
  const powerCoreLvl = getPassiveLevel(player, 'power_core');
  const critLensLvl = getPassiveLevel(player, 'crit_lens');
  const thrustersLvl = getPassiveLevel(player, 'thrusters');
  const magnetCoilLvl = getPassiveLevel(player, 'magnet_coil');
  const aegisPlateLvl = getPassiveLevel(player, 'aegis_plate');

  const isOverdrive = player.overdriveActiveTimer > 0;

  let damageMult = 1 + powerCoreLvl * PASSIVES.power_core.perLevel;
  let cooldownMult = Math.max(0.45, 1 - overclockLvl * PASSIVES.overclock.perLevel);
  let critChance = 0.08 + critLensLvl * PASSIVES.crit_lens.perLevel;
  let critMult = 1.85 + critLensLvl * 0.15;
  let moveSpeed = player.speed * (1 + thrustersLvl * PASSIVES.thrusters.perLevel);
  const magnetRadius = 4.2 * (1 + magnetCoilLvl * PASSIVES.magnet_coil.perLevel);
  const xpMult = 1 + magnetCoilLvl * 0.12;
  const maxHp = 120 + aegisPlateLvl * PASSIVES.aegis_plate.perLevel;
  const hpRegen = aegisPlateLvl * 1.4;
  const dashCooldown = Math.max(
    0.85,
    player.dashMaxCooldown * Math.pow(0.88, thrustersLvl),
  );

  if (isOverdrive) {
    moveSpeed *= 1.4;
    cooldownMult /= 1.35;
    damageMult *= 1.15;
    critChance = Math.min(0.95, critChance + 0.15);
  }

  return {
    damageMult,
    cooldownMult,
    critChance: Math.min(0.95, critChance),
    critMult,
    moveSpeed,
    magnetRadius,
    xpMult,
    maxHp,
    hpRegen,
    dashCooldown,
  };
}

export function createInitialState(bestScore?: number): GameState {
  const storedBest =
    typeof bestScore === 'number' && Number.isFinite(bestScore)
      ? Math.max(loadBestScore(), Math.floor(bestScore))
      : loadBestScore();

  const player: PlayerState = {
    x: 0,
    z: 0,
    vx: 0,
    vz: 0,
    facing: 0,
    radius: PLAYER_BASE_RADIUS,
    hp: 120,
    maxHp: 120,
    shieldFlash: 0,
    invulnTimer: 0,
    hurtTimer: 0,
    dashCooldown: 0,
    dashMaxCooldown: 2.2,
    dashActiveTimer: 0,
    dashDirX: 0,
    dashDirZ: 1,
    level: 1,
    xp: 0,
    xpToNext: 10,
    overdrive: 0,
    overdriveActiveTimer: 0,
    speed: 8.6,
    weapons: [
      {
        id: 'pulse_bolts',
        level: 1,
        evolved: false,
        cooldownTimer: 0.15,
        damageDealt: 0,
      },
    ],
    passives: [],
    animSpeed: 0,
    isMoving: false,
    isDashing: false,
  };

  return {
    phase: 'title',
    player,
    enemies: [],
    projectiles: [],
    orbitals: [],
    drones: [],
    hazards: [],
    gems: [],
    chests: [],
    pickups: [],
    obelisks: createArenaObelisks(),
    floatingTexts: [],
    levelUpChoices: [],
    chestReward: null,
    stats: {
      elapsed: 0,
      kills: 0,
      combo: 0,
      comboTimer: 0,
      maxCombo: 0,
      score: 0,
      bestScore: storedBest,
      damageDealt: 0,
      bossDefeated: false,
      endless: false,
      waveIndex: 0,
      waveLabel: WAVE_STAGES[0].label,
      cleanHud: false,
      muted: loadMutedPreference(),
    },
    boss: null,
    hitstopTimer: 0,
    eclipseTimer: 0,
    arenaRadius: ARENA_RADIUS,
    nextEntityId: 1,
    timeScale: 1,
    banner: null,
    lastSpawnedBoss: false,
    cameraZoomOffset: 0,
  };
}
