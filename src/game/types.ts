export type GamePhase =
  | 'title'
  | 'playing'
  | 'levelup'
  | 'chest'
  | 'paused'
  | 'victory'
  | 'gameover';

export type WeaponId =
  | 'pulse_bolts'
  | 'solar_blade'
  | 'arc_lightning'
  | 'nova_mortar'
  | 'cryo_pulse'
  | 'phantom_drones';

export type PassiveId =
  | 'overclock'
  | 'power_core'
  | 'crit_lens'
  | 'thrusters'
  | 'magnet_coil'
  | 'aegis_plate';

export type EnemyKind = 'crawler' | 'golem' | 'sentinel' | 'hound' | 'boss';

export type UpgradeRarity = 'common' | 'rare' | 'epic' | 'evolution';

export interface Vec2 {
  x: number;
  z: number;
}

export interface WeaponDef {
  id: WeaponId;
  name: string;
  evolvedName: string;
  icon: string;
  evolvedIcon: string;
  color: string;
  evolvedColor: string;
  description: string;
  evolvedDescription: string;
  synergyPassive: PassiveId;
  maxLevel: number;
  baseDamage: number;
  baseCooldown: number;
  baseRange: number;
}

export interface PassiveDef {
  id: PassiveId;
  name: string;
  icon: string;
  color: string;
  description: string;
  statLabel: string;
  maxLevel: number;
  perLevel: number;
}

export interface UpgradeChoice {
  id: string;
  kind: 'weapon' | 'passive' | 'evolution' | 'heal';
  refId: WeaponId | PassiveId | 'heal';
  title: string;
  subtitle: string;
  description: string;
  icon: string;
  accentColor: string;
  rarity: UpgradeRarity;
  newLevel: number;
  maxLevel: number;
  synergyHint?: string;
}

export interface PlayerWeaponState {
  id: WeaponId;
  level: number;
  evolved: boolean;
  cooldownTimer: number;
  damageDealt: number;
}

export interface PlayerPassiveState {
  id: PassiveId;
  level: number;
}

export interface PlayerState {
  x: number;
  z: number;
  vx: number;
  vz: number;
  facing: number; // radians, 0 = +Z
  radius: number;
  hp: number;
  maxHp: number;
  shieldFlash: number;
  invulnTimer: number;
  hurtTimer: number;
  dashCooldown: number;
  dashMaxCooldown: number;
  dashActiveTimer: number;
  dashDirX: number;
  dashDirZ: number;
  level: number;
  xp: number;
  xpToNext: number;
  overdrive: number; // 0..100
  overdriveActiveTimer: number;
  speed: number;
  weapons: PlayerWeaponState[];
  passives: PlayerPassiveState[];
  animSpeed: number;
  isMoving: boolean;
  isDashing: boolean;
}

export interface EnemyState {
  id: number;
  kind: EnemyKind;
  x: number;
  z: number;
  vx: number;
  vz: number;
  facing: number;
  radius: number;
  hp: number;
  maxHp: number;
  speed: number;
  damage: number;
  xpValue: number;
  scoreValue: number;
  elite: boolean;
  hitFlash: number;
  slowTimer: number;
  knockVx: number;
  knockVz: number;
  attackTimer: number;
  telegraphTimer: number;
  telegraphX: number;
  telegraphZ: number;
  dashTimer: number;
  phase: number; // boss phases 1, 2, 3
  age: number;
}

export type ProjectileOwner = 'player' | 'enemy';

export interface ProjectileState {
  id: number;
  owner: ProjectileOwner;
  kind: 'bolt' | 'evolved_bolt' | 'drone_laser' | 'enemy_orb' | 'boss_orb';
  x: number;
  y: number;
  z: number;
  vx: number;
  vz: number;
  radius: number;
  damage: number;
  pierce: number;
  life: number;
  maxLife: number;
  color: string;
  hitIds: number[];
}

export interface OrbitalBlade {
  angle: number;
  distance: number;
  radius: number;
  x: number;
  z: number;
  evolved: boolean;
  damage: number;
  hitCooldowns: Map<number, number>;
}

export interface DroneState {
  id: number;
  angleOffset: number;
  x: number;
  y: number;
  z: number;
  fireTimer: number;
  evolved: boolean;
}

export interface HazardZone {
  id: number;
  kind: 'mortar_target' | 'boss_meteor' | 'charge_line' | 'cryo_ring' | 'overdrive_nova' | 'lightning_arc';
  x: number;
  z: number;
  endX?: number;
  endZ?: number;
  radius: number;
  timer: number;
  duration: number;
  damage: number;
  color: string;
  triggered: boolean;
}

export interface XpGem {
  id: number;
  x: number;
  z: number;
  value: number;
  tier: 1 | 2 | 3; // blue, cyan, gold
  magnetized: boolean;
  age: number;
}

export interface RelicChest {
  id: number;
  x: number;
  z: number;
  age: number;
  fromBoss: boolean;
}

export interface PickupOrb {
  id: number;
  kind: 'heal' | 'magnet';
  x: number;
  z: number;
  age: number;
}

export interface ObeliskProp {
  x: number;
  z: number;
  radius: number;
  scale: number;
  rotY: number;
}

export interface FloatingText {
  id: number;
  x: number;
  y: number;
  z: number;
  vy: number;
  text: string;
  color: string;
  scale: number;
  life: number;
  maxLife: number;
  isCrit: boolean;
}

export interface ChestRewardState {
  items: UpgradeChoice[];
  isEvolution: boolean;
  revealed: boolean;
}

export interface BannerEvent {
  text: string;
  subtext?: string;
  color: string;
  duration: number;
}

export interface GameStats {
  elapsed: number;
  kills: number;
  combo: number;
  comboTimer: number;
  maxCombo: number;
  score: number;
  bestScore: number;
  damageDealt: number;
  bossDefeated: boolean;
  endless: boolean;
  waveIndex: number;
  waveLabel: string;
  cleanHud: boolean;
  muted: boolean;
}

export interface SimulationEvents {
  onSfx?: (name: SfxName, intensity?: number) => void;
  onHitParticles?: (x: number, y: number, z: number, color: string, count: number, speed?: number) => void;
  onShockwave?: (x: number, z: number, maxRadius: number, color: string, duration?: number) => void;
  onLightning?: (points: Array<{ x: number; y: number; z: number }>, color: string) => void;
  onScreenShake?: (amount: number) => void;
  onFovKick?: (amount: number) => void;
  onBanner?: (banner: BannerEvent) => void;
  onMusicIntensity?: (level: 0 | 1 | 2 | 3) => void;
  onPhaseChange?: (phase: GamePhase) => void;
}

export type SfxName =
  | 'bolt'
  | 'blade_hit'
  | 'lightning'
  | 'mortar_launch'
  | 'mortar_boom'
  | 'cryo'
  | 'drone'
  | 'enemy_hit'
  | 'enemy_die'
  | 'elite_die'
  | 'xp'
  | 'levelup'
  | 'chest_open'
  | 'evolution'
  | 'dash'
  | 'player_hurt'
  | 'overdrive'
  | 'boss_warning'
  | 'boss_slam'
  | 'boss_die'
  | 'heal'
  | 'magnet'
  | 'ui_click'
  | 'ui_hover';

export interface GameState {
  phase: GamePhase;
  player: PlayerState;
  enemies: EnemyState[];
  projectiles: ProjectileState[];
  orbitals: OrbitalBlade[];
  drones: DroneState[];
  hazards: HazardZone[];
  gems: XpGem[];
  chests: RelicChest[];
  pickups: PickupOrb[];
  obelisks: ObeliskProp[];
  floatingTexts: FloatingText[];
  levelUpChoices: UpgradeChoice[];
  chestReward: ChestRewardState | null;
  stats: GameStats;
  boss: EnemyState | null;
  hitstopTimer: number;
  eclipseTimer: number;
  arenaRadius: number;
  nextEntityId: number;
  timeScale: number;
  banner: (BannerEvent & { timer: number }) | null;
  lastSpawnedBoss: boolean;
  cameraZoomOffset: number;
}

export interface InputState {
  up: boolean;
  down: boolean;
  left: boolean;
  right: boolean;
  dashPressed: boolean;
  joyX: number;
  joyZ: number;
  joyActive: boolean;
}

export interface ScreenProjection {
  x: number;
  y: number;
  visible: boolean;
}
