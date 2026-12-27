import type { EnemyKind, PassiveDef, PassiveId, WeaponDef, WeaponId } from './types';

export const ARENA_RADIUS = 38;
export const PLAYER_BASE_RADIUS = 0.65;
export const BOSS_SPAWN_TIME = 155; // ~2:35 — snappy YouTube pacing!
export const ECLIPSE_START_TIME = 105; // ~1:45 mini-wave event

export const PALETTE = {
  bgDeep: '#090b18',
  arenaSlate: '#171c33',
  arenaAccent: '#253059',
  cyan: '#22f2ff',
  cyanSoft: '#7df9ff',
  gold: '#ffca3a',
  orange: '#ff6b2b',
  crimson: '#ff2e63',
  magenta: '#ff3dc7',
  purple: '#9d4edd',
  emerald: '#20e3a2',
  white: '#f4f8ff',
} as const;

export const WEAPONS: Record<WeaponId, WeaponDef> = {
  pulse_bolts: {
    id: 'pulse_bolts',
    name: 'Pulse Bolts',
    evolvedName: 'Plasma Storm',
    icon: '⚡',
    evolvedIcon: '☄️',
    color: '#22f2ff',
    evolvedColor: '#7df9ff',
    description: 'Rapid auto-aiming twin plasma bolts with pierce.',
    evolvedDescription: 'Relentless spiralling plasma volley that shreds hordes.',
    synergyPassive: 'overclock',
    maxLevel: 5,
    baseDamage: 18,
    baseCooldown: 0.48,
    baseRange: 20,
  },
  solar_blade: {
    id: 'solar_blade',
    name: 'Solar Blades',
    evolvedName: 'Supernova Ring',
    icon: '🌀',
    evolvedIcon: '☀️',
    color: '#ffca3a',
    evolvedColor: '#ff7b00',
    description: 'Spinning golden blades orbiting around you.',
    evolvedDescription: 'Blazing eternal star-ring slicing and burning everything close.',
    synergyPassive: 'power_core',
    maxLevel: 5,
    baseDamage: 24,
    baseCooldown: 0.25,
    baseRange: 3.6,
  },
  arc_lightning: {
    id: 'arc_lightning',
    name: 'Arc Lightning',
    evolvedName: 'Tempest Core',
    icon: '🌩️',
    evolvedIcon: '🔱',
    color: '#c77dff',
    evolvedColor: '#f72585',
    description: 'Chain bolts jump between nearby enemies.',
    evolvedDescription: 'Massive thunder arcs striking waves simultaneously.',
    synergyPassive: 'crit_lens',
    maxLevel: 5,
    baseDamage: 38,
    baseCooldown: 1.15,
    baseRange: 14,
  },
  nova_mortar: {
    id: 'nova_mortar',
    name: 'Nova Mortar',
    evolvedName: 'Astral Barrage',
    icon: '💥',
    evolvedIcon: '🌋',
    color: '#ff6b2b',
    evolvedColor: '#ffca3a',
    description: 'Hurls explosive meteors into dense enemy clusters.',
    evolvedDescription: 'Orbital meteor shower blasting huge AoE shockwaves.',
    synergyPassive: 'aegis_plate',
    maxLevel: 5,
    baseDamage: 62,
    baseCooldown: 2.1,
    baseRange: 18,
  },
  cryo_pulse: {
    id: 'cryo_pulse',
    name: 'Cryo Pulse',
    evolvedName: 'Absolute Zero',
    icon: '❄️',
    evolvedIcon: '💠',
    color: '#5ce1e6',
    evolvedColor: '#a8f9ff',
    description: 'Expanding frost wave that damages and slows foes.',
    evolvedDescription: 'Perpetual hyper-frost bursts that freeze and shatter crowds.',
    synergyPassive: 'magnet_coil',
    maxLevel: 5,
    baseDamage: 20,
    baseCooldown: 2.6,
    baseRange: 7.5,
  },
  phantom_drones: {
    id: 'phantom_drones',
    name: 'Phantom Drones',
    evolvedName: 'Omega Wing',
    icon: '🛰️',
    evolvedIcon: '👑',
    color: '#20e3a2',
    evolvedColor: '#ffca3a',
    description: 'Autonomous wingmen firing piercing emerald lasers.',
    evolvedDescription: 'Hyper-charged orbital squadron obliterating priority threats.',
    synergyPassive: 'thrusters',
    maxLevel: 5,
    baseDamage: 28,
    baseCooldown: 0.72,
    baseRange: 19,
  },
};

export const WEAPON_LIST: WeaponId[] = [
  'pulse_bolts',
  'solar_blade',
  'arc_lightning',
  'nova_mortar',
  'cryo_pulse',
  'phantom_drones',
];

export const PASSIVES: Record<PassiveId, PassiveDef> = {
  overclock: {
    id: 'overclock',
    name: 'Overclock',
    icon: '⏱️',
    color: '#22f2ff',
    description: 'Faster fire rate for all weapons.',
    statLabel: '-10% Cooldown',
    maxLevel: 5,
    perLevel: 0.1,
  },
  power_core: {
    id: 'power_core',
    name: 'Power Core',
    icon: '🔥',
    color: '#ff6b2b',
    description: 'Boosts damage dealt by every weapon.',
    statLabel: '+18% Damage',
    maxLevel: 5,
    perLevel: 0.18,
  },
  crit_lens: {
    id: 'crit_lens',
    name: 'Crit Lens',
    icon: '🎯',
    color: '#ffca3a',
    description: 'Higher critical hit chance and bonus damage.',
    statLabel: '+10% Crit',
    maxLevel: 5,
    perLevel: 0.1,
  },
  thrusters: {
    id: 'thrusters',
    name: 'Thrusters',
    icon: '💨',
    color: '#20e3a2',
    description: 'Faster movement and shorter Dash cooldown.',
    statLabel: '+10% Speed',
    maxLevel: 5,
    perLevel: 0.1,
  },
  magnet_coil: {
    id: 'magnet_coil',
    name: 'Magnet Coil',
    icon: '🧲',
    color: '#9d4edd',
    description: 'Wider XP gem pickup radius and bonus XP.',
    statLabel: '+35% Magnet',
    maxLevel: 5,
    perLevel: 0.35,
  },
  aegis_plate: {
    id: 'aegis_plate',
    name: 'Aegis Plate',
    icon: '🛡️',
    color: '#ff4d6d',
    description: 'Raises max HP, heals now, and adds regen.',
    statLabel: '+30 Max HP',
    maxLevel: 5,
    perLevel: 30,
  },
};

export const PASSIVE_LIST: PassiveId[] = [
  'overclock',
  'power_core',
  'crit_lens',
  'thrusters',
  'magnet_coil',
  'aegis_plate',
];

export interface EnemyArchetype {
  kind: EnemyKind;
  name: string;
  radius: number;
  baseHp: number;
  speed: number;
  damage: number;
  xpValue: number;
  scoreValue: number;
  height: number;
  color: string;
}

export const ENEMY_ARCHETYPES: Record<EnemyKind, EnemyArchetype> = {
  crawler: {
    kind: 'crawler',
    name: 'Void Crawler',
    radius: 0.55,
    baseHp: 38,
    speed: 5.5,
    damage: 14,
    xpValue: 1,
    scoreValue: 18,
    height: 0.95,
    color: '#ff2e63',
  },
  golem: {
    kind: 'golem',
    name: 'Magma Golem',
    radius: 1.05,
    baseHp: 210,
    speed: 3.35,
    damage: 26,
    xpValue: 4,
    scoreValue: 90,
    height: 2.3,
    color: '#ff6b2b',
  },
  sentinel: {
    kind: 'sentinel',
    name: 'Astral Sentinel',
    radius: 0.72,
    baseHp: 92,
    speed: 4.1,
    damage: 18,
    xpValue: 3,
    scoreValue: 70,
    height: 1.85,
    color: '#9d4edd',
  },
  hound: {
    kind: 'hound',
    name: 'Razor Hound',
    radius: 0.7,
    baseHp: 115,
    speed: 6.4,
    damage: 24,
    xpValue: 3,
    scoreValue: 85,
    height: 1.4,
    color: '#ff3dc7',
  },
  boss: {
    kind: 'boss',
    name: 'CHRONO OVERLORD',
    radius: 2.1,
    baseHp: 7200,
    speed: 4.2,
    damage: 34,
    xpValue: 45,
    scoreValue: 3500,
    height: 4.9,
    color: '#ffca3a',
  },
};

export interface WaveStage {
  atTime: number;
  label: string;
  spawnInterval: number;
  maxEnemies: number;
  weights: Partial<Record<EnemyKind, number>>;
  eliteChance: number;
}

export const WAVE_STAGES: WaveStage[] = [
  {
    atTime: 0,
    label: 'SECTOR I — BREACH',
    spawnInterval: 0.42,
    maxEnemies: 40,
    weights: { crawler: 10 },
    eliteChance: 0.05,
  },
  {
    atTime: 22,
    label: 'SECTOR II — IGNITION',
    spawnInterval: 0.33,
    maxEnemies: 58,
    weights: { crawler: 7.5, golem: 2.8 },
    eliteChance: 0.08,
  },
  {
    atTime: 50,
    label: 'SECTOR III — CROSSFIRE',
    spawnInterval: 0.26,
    maxEnemies: 78,
    weights: { crawler: 6.5, golem: 2.8, sentinel: 3.4, hound: 1.5 },
    eliteChance: 0.1,
  },
  {
    atTime: 80,
    label: 'SECTOR IV — STAMPEDE',
    spawnInterval: 0.21,
    maxEnemies: 98,
    weights: { crawler: 5.5, golem: 2.8, sentinel: 3.0, hound: 3.2 },
    eliteChance: 0.12,
  },
  {
    atTime: 105,
    label: 'ECLIPSE SURGE',
    spawnInterval: 0.16,
    maxEnemies: 130,
    weights: { crawler: 6.5, golem: 3.4, sentinel: 3.0, hound: 3.8 },
    eliteChance: 0.15,
  },
  {
    atTime: 155,
    label: 'CHRONO OVERLORD',
    spawnInterval: 0.3,
    maxEnemies: 95,
    weights: { crawler: 5.5, golem: 2.2, sentinel: 2.6, hound: 2.4 },
    eliteChance: 0.12,
  },
];

export const MODEL_PATHS = {
  hero: './assets/models/hero.glb',
  heroWalk: './assets/models/hero_walk.glb',
  heroRun: './assets/models/hero_run.glb',
  boss: './assets/models/boss.glb',
  bossWalk: './assets/models/boss_walk.glb',
  bossRun: './assets/models/boss_run.glb',
  golem: './assets/models/golem.glb',
  golemWalk: './assets/models/golem_walk.glb',
  crawler: './assets/models/crawler.glb',
  sentinel: './assets/models/sentinel.glb',
  hound: './assets/models/hound.glb',
  obelisk: './assets/models/obelisk.glb',
  chest: './assets/models/chest.glb',
} as const;
