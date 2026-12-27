import {
  BOSS_SPAWN_TIME,
  ECLIPSE_START_TIME,
  ENEMY_ARCHETYPES,
  PALETTE,
  PASSIVES,
  PASSIVE_LIST,
  WEAPONS,
  WEAPON_LIST,
  WAVE_STAGES,
} from './config';
import {
  computePlayerStats,
  createInitialState,
  getPassiveLevel,
  saveBestScore,
} from './state';
import type {
  BannerEvent,
  EnemyKind,
  EnemyState,
  GamePhase,
  GameState,
  HazardZone,
  InputState,
  PassiveId,
  PlayerWeaponState,
  SimulationEvents,
  UpgradeChoice,
  UpgradeRarity,
  WeaponId,
} from './types';

const MAX_FLOATING_TEXTS = 68;
const MAX_GEMS = 220;
const MAX_ACTIVE_CHESTS = 3;
const COMBO_DURATION = 3.2;

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

function distSq(ax: number, az: number, bx: number, bz: number): number {
  const dx = bx - ax;
  const dz = bz - az;
  return dx * dx + dz * dz;
}

function normalizeAngle(a: number): number {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

function isEvolutionReady(state: GameState, weapon: PlayerWeaponState): boolean {
  if (weapon.evolved) return false;
  const def = WEAPONS[weapon.id];
  if (weapon.level < def.maxLevel) return false;
  return getPassiveLevel(state.player, def.synergyPassive) >= 1;
}

function makeWeaponChoice(
  state: GameState,
  id: WeaponId,
  isNew: boolean,
): UpgradeChoice {
  const def = WEAPONS[id];
  const existing = state.player.weapons.find((w) => w.id === id);
  const nextLevel = existing ? existing.level + 1 : 1;
  const synergy = PASSIVES[def.synergyPassive];

  const rarity: UpgradeRarity = isNew
    ? 'rare'
    : nextLevel >= def.maxLevel
      ? 'epic'
      : nextLevel >= 3
        ? 'rare'
        : 'common';

  const upgradeDescriptions = [
    def.description,
    'Increased damage, faster cycle, and stronger coverage.',
    'Adds extra projectiles / strikes and wider reach.',
    'Heavy damage surge and tighter cooldown cadence.',
    'MAX LEVEL — ready to evolve with its synergy relic!',
  ];

  return {
    id: `weapon:${id}:${nextLevel}`,
    kind: 'weapon',
    refId: id,
    title: isNew ? def.name : `${def.name} +`,
    subtitle: isNew ? 'NEW WEAPON' : `LV ${existing?.level ?? 0} → LV ${nextLevel}`,
    description: isNew
      ? def.description
      : upgradeDescriptions[clamp(nextLevel - 1, 0, upgradeDescriptions.length - 1)],
    icon: def.icon,
    accentColor: def.color,
    rarity,
    newLevel: nextLevel,
    maxLevel: def.maxLevel,
    synergyHint: `Evolves with ${synergy.icon} ${synergy.name}`,
  };
}

function makeEvolutionChoice(weaponId: WeaponId): UpgradeChoice {
  const def = WEAPONS[weaponId];
  return {
    id: `evolution:${weaponId}`,
    kind: 'evolution',
    refId: weaponId,
    title: def.evolvedName,
    subtitle: 'EVOLUTION',
    description: def.evolvedDescription,
    icon: def.evolvedIcon,
    accentColor: def.evolvedColor,
    rarity: 'evolution',
    newLevel: def.maxLevel,
    maxLevel: def.maxLevel,
    synergyHint: `Fused from ${def.name} + ${PASSIVES[def.synergyPassive].name}`,
  };
}

function makePassiveChoice(
  state: GameState,
  id: PassiveId,
  isNew: boolean,
): UpgradeChoice {
  const def = PASSIVES[id];
  const existing = state.player.passives.find((p) => p.id === id);
  const nextLevel = existing ? existing.level + 1 : 1;

  const matchingWeapon = WEAPON_LIST.find((wid) => WEAPONS[wid].synergyPassive === id);
  const synergyHint = matchingWeapon
    ? `Synergy: ${WEAPONS[matchingWeapon].icon} ${WEAPONS[matchingWeapon].name}`
    : undefined;

  const rarity: UpgradeRarity =
    nextLevel >= def.maxLevel ? 'epic' : nextLevel >= 3 || isNew ? 'rare' : 'common';

  return {
    id: `passive:${id}:${nextLevel}`,
    kind: 'passive',
    refId: id,
    title: isNew ? def.name : `${def.name} +`,
    subtitle: isNew ? 'NEW MODULE' : `LV ${existing?.level ?? 0} → LV ${nextLevel}`,
    description: `${def.statLabel} · ${def.description}`,
    icon: def.icon,
    accentColor: def.color,
    rarity,
    newLevel: nextLevel,
    maxLevel: def.maxLevel,
    synergyHint,
  };
}

function makeHealChoice(): UpgradeChoice {
  return {
    id: 'heal:emergency',
    kind: 'heal',
    refId: 'heal',
    title: 'Solar Repair',
    subtitle: 'INSTANT RESTORE',
    description: 'Restore 50% Max HP and trigger a burst of Overdrive charge (+25%).',
    icon: '💚',
    accentColor: PALETTE.emerald,
    rarity: 'common',
    newLevel: 1,
    maxLevel: 1,
  };
}

function shuffle<T>(items: T[]): T[] {
  const out = items.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = out[i];
    out[i] = out[j];
    out[j] = tmp;
  }
  return out;
}

export function buildLevelUpChoices(state: GameState): UpgradeChoice[] {
  const choices: UpgradeChoice[] = [];
  const usedIds = new Set<string>();

  const pushUnique = (choice: UpgradeChoice) => {
    if (choices.length >= 3 || usedIds.has(choice.id)) return;
    usedIds.add(choice.id);
    choices.push(choice);
  };

  // 1. Always prioritize ready evolutions first
  for (const w of state.player.weapons) {
    if (isEvolutionReady(state, w)) {
      pushUnique(makeEvolutionChoice(w.id));
    }
  }

  // 2. Build pools of owned upgrades vs new unlocks
  const ownedWeaponUpgrades: UpgradeChoice[] = [];
  for (const w of state.player.weapons) {
    if (!w.evolved && w.level < WEAPONS[w.id].maxLevel) {
      ownedWeaponUpgrades.push(makeWeaponChoice(state, w.id, false));
    }
  }

  const ownedPassiveUpgrades: UpgradeChoice[] = [];
  for (const p of state.player.passives) {
    if (p.level < PASSIVES[p.id].maxLevel) {
      ownedPassiveUpgrades.push(makePassiveChoice(state, p.id, false));
    }
  }

  const newWeapons: UpgradeChoice[] = [];
  if (state.player.weapons.length < 6) {
    for (const wid of WEAPON_LIST) {
      if (!state.player.weapons.some((w) => w.id === wid)) {
        newWeapons.push(makeWeaponChoice(state, wid, true));
      }
    }
  }

  const newPassives: UpgradeChoice[] = [];
  if (state.player.passives.length < 6) {
    for (const pid of PASSIVE_LIST) {
      if (!state.player.passives.some((p) => p.id === pid)) {
        newPassives.push(makePassiveChoice(state, pid, true));
      }
    }
  }

  const ownedPool = shuffle([...ownedWeaponUpgrades, ...ownedPassiveUpgrades]);
  const newPool = shuffle([...newWeapons, ...newPassives]);

  // Smart variety: try to offer a mix of owned upgrades and new weapons/passives
  if (choices.length < 3 && newWeapons.length > 0 && state.player.weapons.length < 3) {
    pushUnique(shuffle(newWeapons)[0]);
  }

  // Prefer at least one upgrade to an owned item if available
  for (const c of ownedPool) {
    if (choices.length >= 2 && newPool.length > 0) break;
    pushUnique(c);
  }

  for (const c of newPool) {
    pushUnique(c);
  }

  for (const c of ownedPool) {
    pushUnique(c);
  }

  if (choices.length < 3) {
    pushUnique(makeHealChoice());
  }

  return choices;
}

export class GameSimulation {
  readonly state: GameState;
  private events: SimulationEvents;
  private spawnTimer = 0.25;
  private spiralAngle = 0;
  private bladeAngle = 0;
  private eclipseTriggered = false;
  private milestoneChestTimers = [42, 124];
  private hazardHits = new Map<number, Set<number>>();
  private previewSeeded = false;
  private enemyHitSfxThrottle = 0;
  private xpSfxThrottle = 0;
  private bossSpiralAngle = 0;
  private bossSlamTimer = 5.5;
  private bossMeteorTimer = 4.2;
  private bossChargeTimer = 6.2;
  private bossSummonTimer = 9.0;
  private floatDamageAccum = new Map<number, { value: number; isCrit: boolean; time: number }>();

  constructor(state: GameState, events: SimulationEvents = {}) {
    this.state = state;
    this.events = events;
    if (this.state.phase === 'title') {
      this.seedTitleShowcase();
    }
  }

  startRun(): void {
    const keepBest = Math.max(this.state.stats.bestScore, saveBestScore(this.state.stats.bestScore));
    const keepMuted = this.state.stats.muted;
    const keepCleanHud = this.state.stats.cleanHud;

    const fresh = createInitialState(keepBest);
    Object.assign(this.state, fresh);
    this.state.stats.muted = keepMuted;
    this.state.stats.cleanHud = keepCleanHud;

    this.spawnTimer = 0.5;
    this.spiralAngle = 0;
    this.bladeAngle = 0;
    this.eclipseTriggered = false;
    this.milestoneChestTimers = [42, 124];
    this.hazardHits.clear();
    this.floatDamageAccum.clear();
    this.previewSeeded = false;
    this.bossSpiralAngle = 0;
    this.bossSlamTimer = 5.0;
    this.bossMeteorTimer = 4.0;
    this.bossChargeTimer = 6.0;
    this.bossSummonTimer = 8.5;

    this.setPhase('playing');
    this.events.onMusicIntensity?.(1);
    this.showBanner({
      text: 'SECTOR I — BREACH',
      subtext: 'SURVIVE · EVOLVE · BREAK THE OVERLORD',
      color: PALETTE.cyan,
      duration: 2.8,
    });

    // Instant opening pack so frame 1 is alive and tense!
    const openingCount = 12;
    for (let i = 0; i < openingCount; i++) {
      const a = (i / openingCount) * Math.PI * 2 + 0.35;
      const dist = 9.5 + (i % 2) * 2.2;
      this.spawnEnemyAt('crawler', Math.cos(a) * dist, Math.sin(a) * dist, i === 0);
    }

    // Immediate opening aura ring
    this.events.onShockwave?.(0, 0, 7.5, PALETTE.cyan, 0.55);
  }

  continueEndless(): void {
    if (this.state.phase !== 'victory') return;
    this.state.stats.endless = true;
    this.state.cameraZoomOffset = 0;
    this.state.player.invulnTimer = 1.6;
    this.setPhase('playing');
    this.events.onMusicIntensity?.(2);
    this.showBanner({
      text: 'ENDLESS PROTOCOL',
      subtext: 'HOW LONG CAN YOU SURVIVE?',
      color: PALETTE.magenta,
      duration: 3.0,
    });
  }

  togglePause(): void {
    if (this.state.phase === 'playing') {
      this.setPhase('paused');
      this.events.onSfx?.('ui_click', 0.8);
    } else if (this.state.phase === 'paused') {
      this.setPhase('playing');
      this.events.onSfx?.('ui_click', 0.8);
    }
  }

  triggerDash(): void {
    if (this.state.phase !== 'playing') return;
    const { player } = this.state;
    if (player.dashCooldown > 0 || player.dashActiveTimer > 0) return;

    const stats = computePlayerStats(this.state);
    let dx = player.isMoving ? player.vx : Math.sin(player.facing);
    let dz = player.isMoving ? player.vz : Math.cos(player.facing);
    const len = Math.hypot(dx, dz);
    if (len > 0.001) {
      dx /= len;
      dz /= len;
    } else {
      dx = 0;
      dz = 1;
    }

    player.dashDirX = dx;
    player.dashDirZ = dz;
    player.dashActiveTimer = 0.19;
    player.dashCooldown = stats.dashCooldown;
    player.invulnTimer = Math.max(player.invulnTimer, 0.28);
    player.isDashing = true;
    player.facing = Math.atan2(dx, dz);

    this.events.onSfx?.('dash', 1);
    this.events.onFovKick?.(4.5);
    this.events.onHitParticles?.(player.x, 1.0, player.z, PALETTE.cyan, 14, 7.5);
    this.events.onShockwave?.(player.x, player.z, 2.8, PALETTE.cyanSoft, 0.28);
  }

  selectUpgrade(choiceId: string): void {
    if (this.state.phase !== 'levelup') return;
    const choice = this.state.levelUpChoices.find((c) => c.id === choiceId);
    if (!choice) return;

    this.applyUpgradeChoice(choice);
    this.state.levelUpChoices = [];
    this.state.player.invulnTimer = Math.max(this.state.player.invulnTimer, 0.9);
    this.setPhase('playing');
    this.events.onSfx?.(choice.kind === 'evolution' ? 'evolution' : 'ui_click', 1);
  }

  revealChest(): void {
    if (this.state.phase !== 'chest' || !this.state.chestReward) return;
    if (this.state.chestReward.revealed) return;
    this.state.chestReward.revealed = true;
    this.events.onSfx?.(
      this.state.chestReward.isEvolution ? 'evolution' : 'chest_open',
      1,
    );
  }

  claimChestReward(): void {
    if (this.state.phase !== 'chest' || !this.state.chestReward) return;
    if (!this.state.chestReward.revealed) {
      this.revealChest();
      return;
    }

    for (const item of this.state.chestReward.items) {
      this.applyUpgradeChoice(item);
    }

    const hadEvo = this.state.chestReward.isEvolution;
    this.state.chestReward = null;
    this.state.player.invulnTimer = Math.max(this.state.player.invulnTimer, 1.0);
    this.setPhase('playing');
    this.events.onSfx?.(hadEvo ? 'overdrive' : 'ui_click', 1);
  }

  step(rawDt: number, input: InputState): void {
    const dt = clamp(rawDt, 0, 0.05);
    if (dt <= 0) return;

    // Decay transient visual timers even during pause/title
    if (this.state.banner) {
      this.state.banner.timer -= dt;
      if (this.state.banner.timer <= 0) {
        this.state.banner = null;
      }
    }

    if (this.state.phase === 'title') {
      this.stepTitleShowcase(dt);
      return;
    }

    if (this.state.phase !== 'playing') {
      return;
    }

    // Hitstop micro-freeze for juicy impacts
    if (this.state.hitstopTimer > 0) {
      this.state.hitstopTimer -= dt;
      this.updateFloatingTexts(dt * 0.45);
      return;
    }

    const scaledDt = dt * this.state.timeScale;
    this.state.stats.elapsed += scaledDt;
    this.enemyHitSfxThrottle = Math.max(0, this.enemyHitSfxThrottle - scaledDt);
    this.xpSfxThrottle = Math.max(0, this.xpSfxThrottle - scaledDt);

    // Combo decay
    if (this.state.stats.combo > 0) {
      this.state.stats.comboTimer -= scaledDt;
      if (this.state.stats.comboTimer <= 0) {
        this.state.stats.combo = 0;
        this.state.stats.comboTimer = 0;
      }
    }

    // Eclipse glow ramp timer
    if (this.eclipseTriggered && !this.state.stats.bossDefeated) {
      this.state.eclipseTimer = Math.min(1, this.state.eclipseTimer + scaledDt * 0.4);
    } else if (this.state.stats.bossDefeated) {
      this.state.eclipseTimer = Math.max(0, this.state.eclipseTimer - scaledDt * 0.5);
    }

    this.updatePlayer(scaledDt, input);
    this.updateWaveDirector(scaledDt);
    this.updateWeapons(scaledDt);
    this.updateOrbitals(scaledDt);
    this.updateDrones(scaledDt);
    this.updateProjectiles(scaledDt);
    this.updateHazards(scaledDt);
    this.updateEnemies(scaledDt);
    this.updatePickupsAndGems(scaledDt);
    this.updateFloatingTexts(scaledDt);
  }

  private setPhase(phase: GamePhase): void {
    if (this.state.phase === phase) return;
    this.state.phase = phase;
    this.events.onPhaseChange?.(phase);
  }

  private showBanner(banner: BannerEvent): void {
    this.state.banner = { ...banner, timer: banner.duration };
    this.events.onBanner?.(banner);
  }

  private seedTitleShowcase(): void {
    if (this.previewSeeded) return;
    this.previewSeeded = true;
    this.state.enemies = [];

    const ringKinds: EnemyKind[] = [
      'crawler',
      'sentinel',
      'crawler',
      'golem',
      'hound',
      'crawler',
      'sentinel',
      'crawler',
    ];
    for (let i = 0; i < ringKinds.length; i++) {
      const angle = (i / ringKinds.length) * Math.PI * 2;
      const dist = i % 2 === 0 ? 13.5 : 17.5;
      const e = this.createEnemyEntity(
        ringKinds[i],
        Math.cos(angle) * dist,
        Math.sin(angle) * dist,
        false,
        1,
      );
      e.facing = Math.atan2(-e.x, -e.z);
      this.state.enemies.push(e);
    }
  }

  private stepTitleShowcase(dt: number): void {
    this.state.player.facing += dt * 0.25;
    this.state.player.animSpeed = 0.2;

    for (let i = 0; i < this.state.enemies.length; i++) {
      const e = this.state.enemies[i];
      e.age += dt;
      const r = Math.hypot(e.x, e.z) || 14;
      const a = Math.atan2(e.z, e.x) + dt * (i % 2 === 0 ? 0.16 : -0.13);
      e.x = Math.cos(a) * r;
      e.z = Math.sin(a) * r;
      e.facing = a + (i % 2 === 0 ? Math.PI : 0);
    }
  }

  private updatePlayer(dt: number, input: InputState): void {
    const { player } = this.state;
    const stats = computePlayerStats(this.state);

    // Sync maxHp smoothly if passive changed
    player.maxHp = stats.maxHp;
    if (stats.hpRegen > 0 && player.hp < player.maxHp) {
      player.hp = Math.min(player.maxHp, player.hp + stats.hpRegen * dt);
    }

    // Cooldowns & flashes
    player.invulnTimer = Math.max(0, player.invulnTimer - dt);
    player.hurtTimer = Math.max(0, player.hurtTimer - dt);
    player.shieldFlash = Math.max(0, player.shieldFlash - dt * 3.0);
    player.dashCooldown = Math.max(0, player.dashCooldown - dt);
    player.overdriveActiveTimer = Math.max(0, player.overdriveActiveTimer - dt);

    // Compute input vector
    let ix = 0;
    let iz = 0;
    if (input.joyActive) {
      ix = input.joyX;
      iz = input.joyZ;
    } else {
      if (input.left) ix -= 1;
      if (input.right) ix += 1;
      if (input.up) iz -= 1;
      if (input.down) iz += 1;
    }
    const inputLen = Math.hypot(ix, iz);
    if (inputLen > 1) {
      ix /= inputLen;
      iz /= inputLen;
    }

    // Trigger dash on press
    if (input.dashPressed) {
      this.triggerDash();
    }

    if (player.dashActiveTimer > 0) {
      player.dashActiveTimer -= dt;
      player.isDashing = true;
      player.vx = player.dashDirX * stats.moveSpeed * 3.2;
      player.vz = player.dashDirZ * stats.moveSpeed * 3.2;
      player.isMoving = true;
      player.animSpeed = 1.9;
      if (Math.random() < 0.75) {
        this.events.onHitParticles?.(player.x, 0.85, player.z, PALETTE.cyan, 1, 2.2);
      }
      if (player.dashActiveTimer <= 0) {
        player.isDashing = false;
      }
    } else {
      const targetVx = ix * stats.moveSpeed;
      const targetVz = iz * stats.moveSpeed;
      const accel = inputLen > 0.05 ? 16 : 14;
      const blend = Math.min(1, accel * dt);
      player.vx += (targetVx - player.vx) * blend;
      player.vz += (targetVz - player.vz) * blend;

      const speed = Math.hypot(player.vx, player.vz);
      player.isMoving = speed > 0.4;
      player.animSpeed = clamp(speed / 7.5, 0, 1.8);
      if (speed > 0.65) {
        const targetFacing = Math.atan2(player.vx, player.vz);
        const diff = normalizeAngle(targetFacing - player.facing);
        player.facing += diff * Math.min(1, dt * 14);
      }
    }

    player.x += player.vx * dt;
    player.z += player.vz * dt;

    // Sliding collision against obelisks (never snag!)
    for (const ob of this.state.obelisks) {
      const dx = player.x - ob.x;
      const dz = player.z - ob.z;
      const minDist = player.radius + ob.radius;
      const d2 = dx * dx + dz * dz;
      if (d2 < minDist * minDist) {
        const d = Math.sqrt(d2) || 0.001;
        const nx = dx / d;
        const nz = dz / d;
        player.x = ob.x + nx * minDist;
        player.z = ob.z + nz * minDist;
      }
    }

    // Arena circular boundary clamp
    const maxR = this.state.arenaRadius - player.radius - 0.5;
    const distFromCenter = Math.hypot(player.x, player.z);
    if (distFromCenter > maxR) {
      const s = maxR / distFromCenter;
      player.x *= s;
      player.z *= s;
    }

    // Overdrive aura trail
    if (player.overdriveActiveTimer > 0 && Math.random() < 0.35) {
      this.events.onHitParticles?.(
        player.x + (Math.random() - 0.5) * 1.1,
        0.5 + Math.random() * 1.3,
        player.z + (Math.random() - 0.5) * 1.1,
        Math.random() < 0.5 ? PALETTE.gold : PALETTE.cyan,
        1,
        2.6,
      );
    }
  }

  private addOverdrive(amount: number): void {
    const { player } = this.state;
    if (player.overdriveActiveTimer > 0) return;
    player.overdrive = Math.min(100, player.overdrive + amount);
    if (player.overdrive >= 100) {
      this.triggerOverdriveNova();
    }
  }

  private triggerOverdriveNova(): void {
    const { player } = this.state;
    player.overdrive = 0;
    player.overdriveActiveTimer = 3.6;
    player.invulnTimer = Math.max(player.invulnTimer, 0.65);
    this.state.hitstopTimer = 0.065;

    this.events.onSfx?.('overdrive', 1);
    this.events.onScreenShake?.(0.95);
    this.events.onFovKick?.(6.5);
    this.events.onShockwave?.(player.x, player.z, 22, PALETTE.gold, 0.72);
    this.events.onShockwave?.(player.x, player.z, 15, PALETTE.cyan, 0.5);
    this.events.onHitParticles?.(player.x, 1.2, player.z, PALETTE.gold, 36, 15);
    this.events.onHitParticles?.(player.x, 1.2, player.z, PALETTE.cyan, 28, 12);

    this.showBanner({
      text: 'OVERDRIVE!',
      subtext: '+40% SPEED · +35% FIRE RATE',
      color: PALETTE.gold,
      duration: 2.2,
    });

    // Expanding visual hazard ring
    this.spawnHazard({
      kind: 'overdrive_nova',
      x: player.x,
      z: player.z,
      radius: 22,
      duration: 0.58,
      damage: 0,
      color: PALETTE.gold,
    });

    // Clear enemy projectiles into sparkling particles
    const kept = [];
    for (const p of this.state.projectiles) {
      if (p.owner === 'enemy') {
        this.events.onHitParticles?.(p.x, p.y, p.z, PALETTE.cyanSoft, 3, 4);
      } else {
        kept.push(p);
      }
    }
    this.state.projectiles = kept;

    // Damage & blast back nearby enemies
    const stats = computePlayerStats(this.state);
    const novaDamage = Math.round(95 * stats.damageMult + player.level * 14);
    for (const e of this.state.enemies.slice()) {
      const dx = e.x - player.x;
      const dz = e.z - player.z;
      const d = Math.hypot(dx, dz);
      if (d <= 22) {
        this.damageEnemy(e, novaDamage, PALETTE.gold, true, 16, player.x, player.z);
      }
    }
  }

  private updateWaveDirector(dt: number): void {
    const elapsed = this.state.stats.elapsed;

    // Determine active wave stage
    let stageIdx = 0;
    for (let i = WAVE_STAGES.length - 1; i >= 0; i--) {
      if (elapsed >= WAVE_STAGES[i].atTime) {
        stageIdx = i;
        break;
      }
    }
    const stage = WAVE_STAGES[stageIdx];

    if (stageIdx !== this.state.stats.waveIndex) {
      this.state.stats.waveIndex = stageIdx;
      this.state.stats.waveLabel = stage.label;
      if (stageIdx > 0 && stageIdx < WAVE_STAGES.length - 1) {
        this.showBanner({
          text: stage.label,
          subtext: 'THREAT LEVEL ESCALATING',
          color: stage.atTime >= ECLIPSE_START_TIME ? PALETTE.magenta : PALETTE.cyan,
          duration: 2.6,
        });
      }
    }

    // Eclipse Surge radial surround event!
    if (!this.eclipseTriggered && elapsed >= ECLIPSE_START_TIME) {
      this.eclipseTriggered = true;
      this.events.onMusicIntensity?.(2);
      this.events.onScreenShake?.(0.55);
      this.events.onFovKick?.(4.0);
      this.showBanner({
        text: 'ECLIPSE SURGE',
        subtext: 'SWARM INCOMING FROM ALL SIDES!',
        color: PALETTE.magenta,
        duration: 3.2,
      });

      const ringCount = 20;
      for (let i = 0; i < ringCount; i++) {
        const a = (i / ringCount) * Math.PI * 2;
        const r = Math.min(this.state.arenaRadius - 3, 21 + (i % 2) * 3.5);
        const px = this.state.player.x + Math.cos(a) * r;
        const pz = this.state.player.z + Math.sin(a) * r;
        const clamped = this.clampToArena(px, pz, 1.8);
        const kind: EnemyKind = i % 5 === 0 ? 'hound' : 'crawler';
        this.spawnEnemyAt(kind, clamped.x, clamped.z, i === 0 || i === 10);
      }
    }

    // Milestone Relic Chests so YouTube runs always hit awesome chest/evolution reveals
    if (
      this.milestoneChestTimers.length > 0 &&
      elapsed >= this.milestoneChestTimers[0] &&
      this.state.chests.length < MAX_ACTIVE_CHESTS
    ) {
      this.milestoneChestTimers.shift();
      const angle = Math.random() * Math.PI * 2;
      const dist = 7 + Math.random() * 5;
      const pos = this.clampToArena(
        this.state.player.x + Math.cos(angle) * dist,
        this.state.player.z + Math.sin(angle) * dist,
        4.0,
      );
      this.spawnChest(pos.x, pos.z, false);
      this.showBanner({
        text: 'SOLAR RELIC DROPPED',
        subtext: 'COLLECT THE GOLDEN BEACON',
        color: PALETTE.gold,
        duration: 2.4,
      });
    }

    // Spawn CHRONO OVERLORD Boss
    if (!this.state.lastSpawnedBoss && elapsed >= BOSS_SPAWN_TIME) {
      this.state.lastSpawnedBoss = true;
      this.state.cameraZoomOffset = 6.0;
      this.events.onMusicIntensity?.(3);
      this.events.onSfx?.('boss_warning', 1);
      this.events.onScreenShake?.(0.85);
      this.events.onFovKick?.(5.5);
      this.showBanner({
        text: 'CHRONO OVERLORD',
        subtext: 'BOSS INCOMING — BREAK THE TITAN!',
        color: PALETTE.gold,
        duration: 3.6,
      });

      const a = Math.random() * Math.PI * 2;
      const bx = Math.cos(a) * 18;
      const bz = Math.sin(a) * 18;
      const boss = this.spawnEnemyAt('boss', bx, bz, false);
      this.state.boss = boss;
      this.events.onShockwave?.(bx, bz, 14, PALETTE.crimson, 0.75);
      this.events.onHitParticles?.(bx, 2.0, bz, PALETTE.gold, 34, 12);
    }

    // Continuous enemy spawning
    const endlessFactor = this.state.stats.endless ? 1.35 : 1;
    const maxEnemies = Math.round(stage.maxEnemies * endlessFactor);
    const spawnInterval = Math.max(0.14, stage.spawnInterval / endlessFactor);

    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0 && this.state.enemies.length < maxEnemies) {
      this.spawnTimer = spawnInterval * (0.82 + Math.random() * 0.36);

      const batchSize =
        stageIdx >= 4 ? (Math.random() < 0.45 ? 3 : 2) : stageIdx >= 2 ? (Math.random() < 0.35 ? 2 : 1) : 1;

      for (let i = 0; i < batchSize; i++) {
        if (this.state.enemies.length >= maxEnemies) break;
        const kind = this.pickWeightedEnemy(stage.weights);
        const elite = Math.random() < stage.eliteChance;
        const pos = this.findSpawnPosition();
        this.spawnEnemyAt(kind, pos.x, pos.z, elite);
      }
    }
  }

  private pickWeightedEnemy(weights: Partial<Record<EnemyKind, number>>): EnemyKind {
    const entries = Object.entries(weights) as Array<[EnemyKind, number]>;
    let total = 0;
    for (const [, w] of entries) total += w;
    let roll = Math.random() * total;
    for (const [kind, w] of entries) {
      roll -= w;
      if (roll <= 0) return kind;
    }
    return 'crawler';
  }

  private findSpawnPosition(): { x: number; z: number } {
    const { player, arenaRadius } = this.state;
    const angle = Math.random() * Math.PI * 2;
    const dist = 16 + Math.random() * 11;
    const rawX = player.x + Math.cos(angle) * dist;
    const rawZ = player.z + Math.sin(angle) * dist;
    return this.clampToArena(rawX, rawZ, 2.2);
  }

  private clampToArena(x: number, z: number, margin: number): { x: number; z: number } {
    const maxR = this.state.arenaRadius - margin;
    const d = Math.hypot(x, z);
    if (d > maxR) {
      const s = maxR / d;
      return { x: x * s, z: z * s };
    }
    return { x, z };
  }

  private createEnemyEntity(
    kind: EnemyKind,
    x: number,
    z: number,
    elite: boolean,
    hpScale: number,
  ): EnemyState {
    const arch = ENEMY_ARCHETYPES[kind];
    const eliteMult = elite ? 2.6 : 1;
    const maxHp = Math.round(arch.baseHp * hpScale * eliteMult);
    return {
      id: this.state.nextEntityId++,
      kind,
      x,
      z,
      vx: 0,
      vz: 0,
      facing: 0,
      radius: arch.radius * (elite ? 1.28 : 1),
      hp: maxHp,
      maxHp,
      speed: arch.speed * (elite ? 1.12 : 1),
      damage: Math.round(arch.damage * (elite ? 1.35 : 1) * (1 + Math.min(0.85, this.state.stats.elapsed / 240))),
      xpValue: Math.round(arch.xpValue * (elite ? 3 : 1)),
      scoreValue: Math.round(arch.scoreValue * (elite ? 3.5 : 1)),
      elite,
      hitFlash: 0,
      slowTimer: 0,
      knockVx: 0,
      knockVz: 0,
      attackTimer: kind === 'sentinel' ? 1.2 + Math.random() * 1.1 : 1.7 + Math.random() * 1.1,
      telegraphTimer: 0,
      telegraphX: x,
      telegraphZ: z,
      dashTimer: 0,
      phase: 1,
      age: 0,
    };
  }

  private spawnEnemyAt(kind: EnemyKind, x: number, z: number, elite: boolean): EnemyState {
    const elapsed = this.state.stats.elapsed;
    const hpScale =
      kind === 'boss'
        ? 1 + (this.state.stats.endless ? 0.65 : 0)
        : 1 + (elapsed / 72) * 0.95 + Math.max(0, elapsed - 140) * 0.012;

    const enemy = this.createEnemyEntity(kind, x, z, elite, hpScale);
    this.state.enemies.push(enemy);
    return enemy;
  }

  private updateWeapons(dt: number): void {
    const { player } = this.state;
    const stats = computePlayerStats(this.state);

    for (const weapon of player.weapons) {
      if (weapon.id === 'solar_blade' || weapon.id === 'phantom_drones') {
        // Maintained continuously in updateOrbitals / updateDrones
        continue;
      }

      weapon.cooldownTimer -= dt;
      if (weapon.cooldownTimer > 0) continue;

      const def = WEAPONS[weapon.id];
      const baseCd = def.baseCooldown * Math.pow(0.93, weapon.level - 1);
      const evolvedCdMult = weapon.evolved ? 0.66 : 1;
      weapon.cooldownTimer = Math.max(0.11, baseCd * evolvedCdMult * stats.cooldownMult);

      switch (weapon.id) {
        case 'pulse_bolts':
          this.firePulseBolts(weapon, stats.damageMult);
          break;
        case 'arc_lightning':
          this.fireArcLightning(weapon, stats.damageMult);
          break;
        case 'nova_mortar':
          this.fireNovaMortar(weapon, stats.damageMult);
          break;
        case 'cryo_pulse':
          this.fireCryoPulse(weapon, stats.damageMult);
          break;
      }
    }
  }

  private getNearestEnemies(x: number, z: number, maxRange: number, limit: number): EnemyState[] {
    const r2 = maxRange * maxRange;
    const candidates: Array<{ e: EnemyState; d2: number }> = [];
    for (const e of this.state.enemies) {
      const d2 = distSq(x, z, e.x, e.z);
      if (d2 <= r2) candidates.push({ e, d2 });
    }
    candidates.sort((a, b) => a.d2 - b.d2);
    return candidates.slice(0, limit).map((c) => c.e);
  }

  private firePulseBolts(weapon: PlayerWeaponState, damageMult: number): void {
    const { player } = this.state;
    const def = WEAPONS.pulse_bolts;
    const dmg = def.baseDamage * (1 + (weapon.level - 1) * 0.24) * (weapon.evolved ? 1.55 : 1) * damageMult;

    if (weapon.evolved) {
      // Plasma Storm: triple spiralling super-bolts aimed + radial sweep!
      const nearest = this.getNearestEnemies(player.x, player.z, 24, 1)[0];
      const baseAim = nearest
        ? Math.atan2(nearest.x - player.x, nearest.z - player.z)
        : player.facing;

      this.spiralAngle += 0.42;
      const count = 6;
      for (let i = 0; i < count; i++) {
        const angle =
          i < 3
            ? baseAim + (i - 1) * 0.14
            : this.spiralAngle + ((i - 3) * Math.PI * 2) / 3;
        this.spawnProjectile({
          owner: 'player',
          kind: 'evolved_bolt',
          x: player.x + Math.sin(angle) * 0.9,
          y: 1.05,
          z: player.z + Math.cos(angle) * 0.9,
          vx: Math.sin(angle) * 29,
          vz: Math.cos(angle) * 29,
          radius: 0.46,
          damage: dmg,
          pierce: 4,
          life: 1.15,
          color: def.evolvedColor,
        });
      }
      this.events.onSfx?.('bolt', 1.1);
      return;
    }

    const targets = this.getNearestEnemies(player.x, player.z, def.baseRange + weapon.level * 1.2, 4);
    const volleyCount = weapon.level >= 4 ? 4 : weapon.level >= 3 ? 3 : 2;
    const pierce = weapon.level >= 5 ? 3 : weapon.level >= 2 ? 2 : 1;

    const primaryAngle =
      targets.length > 0
        ? Math.atan2(targets[0].x - player.x, targets[0].z - player.z)
        : player.facing;

    for (let i = 0; i < volleyCount; i++) {
      let angle = primaryAngle;
      if (targets[i]) {
        angle = Math.atan2(targets[i].x - player.x, targets[i].z - player.z);
      } else {
        angle = primaryAngle + (i - (volleyCount - 1) / 2) * 0.13;
      }

      this.spawnProjectile({
        owner: 'player',
        kind: 'bolt',
        x: player.x + Math.sin(angle) * 0.85,
        y: 1.05,
        z: player.z + Math.cos(angle) * 0.85,
        vx: Math.sin(angle) * 24,
        vz: Math.cos(angle) * 24,
        radius: 0.34,
        damage: dmg,
        pierce,
        life: 1.05,
        color: def.color,
      });
    }
    this.events.onSfx?.('bolt', 0.85);
  }

  private fireArcLightning(weapon: PlayerWeaponState, damageMult: number): void {
    const { player } = this.state;
    const def = WEAPONS.arc_lightning;
    const range = def.baseRange + (weapon.level - 1) * 1.4 + (weapon.evolved ? 4 : 0);
    const first = this.getNearestEnemies(player.x, player.z, range, weapon.evolved ? 2 : 1);
    if (first.length === 0) return;

    const dmg = def.baseDamage * (1 + (weapon.level - 1) * 0.25) * (weapon.evolved ? 1.65 : 1) * damageMult;
    const maxJumps = weapon.evolved ? 9 : 2 + weapon.level;
    const jumpRadius = weapon.evolved ? 12 : 9.2;
    const color = weapon.evolved ? def.evolvedColor : def.color;

    let hitAny = false;
    for (const seed of first) {
      const hitIds = new Set<number>();
      let currX = player.x;
      let currY = 1.4;
      let currZ = player.z;
      let target: EnemyState | null = seed;

      for (let j = 0; j < maxJumps && target; j++) {
        hitIds.add(target.id);
        hitAny = true;

        const targetY = target.kind === 'boss' ? 2.4 : 1.1;
        this.emitJaggedLightning(currX, currY, currZ, target.x, targetY, target.z, color);
        this.damageEnemy(
          target,
          dmg * Math.pow(0.94, j),
          color,
          false,
          2.2,
          currX,
          currZ,
          'arc_lightning',
        );
        this.events.onHitParticles?.(target.x, targetY, target.z, color, weapon.evolved ? 8 : 5, 6);

        currX = target.x;
        currY = targetY;
        currZ = target.z;

        // Pick next unhit closest enemy
        let bestNext: EnemyState | null = null;
        let bestD2 = jumpRadius * jumpRadius;
        for (const e of this.state.enemies) {
          if (hitIds.has(e.id) || e.hp <= 0) continue;
          const d2 = distSq(currX, currZ, e.x, e.z);
          if (d2 < bestD2) {
            bestD2 = d2;
            bestNext = e;
          }
        }
        target = bestNext;
      }
    }

    if (hitAny) {
      this.events.onSfx?.('lightning', weapon.evolved ? 1.15 : 0.9);
      if (weapon.evolved) this.events.onScreenShake?.(0.18);
    }
  }

  private emitJaggedLightning(
    ax: number,
    ay: number,
    az: number,
    bx: number,
    by: number,
    bz: number,
    color: string,
  ): void {
    const segments = 5;
    const points: Array<{ x: number; y: number; z: number }> = [];
    const dx = bx - ax;
    const dz = bz - az;
    const len = Math.hypot(dx, dz) || 1;
    const px = -dz / len;
    const pz = dx / len;

    for (let i = 0; i <= segments; i++) {
      const t = i / segments;
      const jitter = i === 0 || i === segments ? 0 : (Math.random() - 0.5) * 1.15;
      points.push({
        x: ax + dx * t + px * jitter,
        y: ay + (by - ay) * t + (i === 0 || i === segments ? 0 : (Math.random() - 0.5) * 0.5),
        z: az + dz * t + pz * jitter,
      });
    }
    this.events.onLightning?.(points, color);
  }

  private fireNovaMortar(weapon: PlayerWeaponState, damageMult: number): void {
    const { player } = this.state;
    const def = WEAPONS.nova_mortar;
    const strikes = weapon.evolved ? 4 : weapon.level >= 5 ? 3 : weapon.level >= 3 ? 2 : 1;
    const blastRadius = weapon.evolved ? 5.2 : 3.6 + (weapon.level - 1) * 0.36;
    const dmg = def.baseDamage * (1 + (weapon.level - 1) * 0.28) * (weapon.evolved ? 1.6 : 1) * damageMult;
    const duration = weapon.evolved ? 0.56 : 0.78;
    const color = weapon.evolved ? def.evolvedColor : def.color;

    const clusterCenters = this.pickClusterTargets(def.baseRange + 4, strikes);
    if (clusterCenters.length === 0) return;

    for (let i = 0; i < strikes; i++) {
      const center = clusterCenters[i % clusterCenters.length];
      const scatter = i === 0 ? 0 : 1.5 + Math.random() * 2.2;
      const sa = Math.random() * Math.PI * 2;
      const tx = center.x + Math.cos(sa) * scatter;
      const tz = center.z + Math.sin(sa) * scatter;
      const clamped = this.clampToArena(tx, tz, 1.5);

      this.spawnHazard({
        kind: 'mortar_target',
        x: clamped.x,
        z: clamped.z,
        radius: blastRadius,
        duration: duration + i * 0.08,
        damage: dmg,
        color,
      });
    }

    this.events.onSfx?.('mortar_launch', 0.9);
    // Keep player visual feel lively
    this.events.onHitParticles?.(player.x, 1.8, player.z, color, 4, 3);
  }

  private pickClusterTargets(range: number, count: number): Array<{ x: number; z: number }> {
    const candidates = this.getNearestEnemies(this.state.player.x, this.state.player.z, range, 24);
    if (candidates.length === 0) return [];

    const scored = candidates.map((e) => {
      let neighbors = 0;
      for (const other of this.state.enemies) {
        if (distSq(e.x, e.z, other.x, other.z) < 20) neighbors++;
      }
      return { x: e.x, z: e.z, score: neighbors + (e.kind === 'boss' ? 8 : e.elite ? 3 : 0) };
    });

    scored.sort((a, b) => b.score - a.score);
    return scored.slice(0, Math.max(1, count));
  }

  private fireCryoPulse(weapon: PlayerWeaponState, damageMult: number): void {
    const { player } = this.state;
    const def = WEAPONS.cryo_pulse;
    const maxRadius = weapon.evolved ? 14.5 : def.baseRange + (weapon.level - 1) * 1.4;
    const dmg = def.baseDamage * (1 + (weapon.level - 1) * 0.28) * (weapon.evolved ? 1.65 : 1) * damageMult;
    const color = weapon.evolved ? def.evolvedColor : def.color;

    const h = this.spawnHazard({
      kind: 'cryo_ring',
      x: player.x,
      z: player.z,
      radius: maxRadius,
      duration: weapon.evolved ? 0.62 : 0.7,
      damage: dmg,
      color,
    });
    this.hazardHits.set(h.id, new Set<number>());

    this.events.onSfx?.('cryo', weapon.evolved ? 1.1 : 0.9);
    this.events.onShockwave?.(player.x, player.z, maxRadius, color, 0.58);
    this.events.onHitParticles?.(player.x, 0.7, player.z, color, weapon.evolved ? 20 : 12, 8);
  }

  private updateOrbitals(dt: number): void {
    const weapon = this.state.player.weapons.find((w) => w.id === 'solar_blade');
    if (!weapon) {
      this.state.orbitals = [];
      return;
    }

    const stats = computePlayerStats(this.state);
    const def = WEAPONS.solar_blade;
    const desiredCount = weapon.evolved ? 6 : Math.min(5, weapon.level + 1);
    const distance = weapon.evolved ? 5.5 : 3.6 + (weapon.level - 1) * 0.32;
    const spinSpeed = weapon.evolved ? 5.4 : 3.0 + (weapon.level - 1) * 0.35;
    const bladeRadius = weapon.evolved ? 1.15 : 0.72 + (weapon.level - 1) * 0.06;
    const dmg =
      def.baseDamage *
      (1 + (weapon.level - 1) * 0.26) *
      (weapon.evolved ? 1.7 : 1) *
      stats.damageMult;
    const hitCd = weapon.evolved ? 0.22 : 0.34;

    // Resize orbital array cleanly while preserving hit cooldowns
    while (this.state.orbitals.length < desiredCount) {
      this.state.orbitals.push({
        angle: 0,
        distance,
        radius: bladeRadius,
        x: this.state.player.x,
        z: this.state.player.z,
        evolved: weapon.evolved,
        damage: dmg,
        hitCooldowns: new Map(),
      });
    }
    if (this.state.orbitals.length > desiredCount) {
      this.state.orbitals.length = desiredCount;
    }

    this.bladeAngle += spinSpeed * dt;
    const { player } = this.state;

    for (let i = 0; i < this.state.orbitals.length; i++) {
      const orb = this.state.orbitals[i];
      orb.angle = this.bladeAngle + (i * Math.PI * 2) / desiredCount;
      orb.distance = distance;
      orb.radius = bladeRadius;
      orb.evolved = weapon.evolved;
      orb.damage = dmg;
      orb.x = player.x + Math.cos(orb.angle) * distance;
      orb.z = player.z + Math.sin(orb.angle) * distance;

      // Decay per-enemy hit cooldowns
      for (const [eid, rem] of orb.hitCooldowns) {
        if (rem - dt <= 0) {
          orb.hitCooldowns.delete(eid);
        } else {
          orb.hitCooldowns.set(eid, rem - dt);
        }
      }

      // Check blade collisions
      for (const e of this.state.enemies.slice()) {
        if (e.hp <= 0 || orb.hitCooldowns.has(e.id)) continue;
        const r = orb.radius + e.radius;
        if (distSq(orb.x, orb.z, e.x, e.z) <= r * r) {
          orb.hitCooldowns.set(e.id, hitCd);
          const color = weapon.evolved ? def.evolvedColor : def.color;
          this.damageEnemy(e, dmg, color, false, 6.2, player.x, player.z, 'solar_blade');
          this.events.onSfx?.('blade_hit', 0.65);
          this.events.onHitParticles?.(e.x, 1.1, e.z, color, 5, 5.5);
        }
      }
    }
  }

  private updateDrones(dt: number): void {
    const weapon = this.state.player.weapons.find((w) => w.id === 'phantom_drones');
    if (!weapon) {
      this.state.drones = [];
      return;
    }

    const stats = computePlayerStats(this.state);
    const def = WEAPONS.phantom_drones;
    const desiredCount = weapon.evolved ? 5 : weapon.level >= 5 ? 4 : weapon.level >= 4 ? 3 : weapon.level >= 2 ? 2 : 1;
    const orbitR = weapon.evolved ? 3.5 : 2.9;
    const fireInterval = Math.max(
      0.18,
      def.baseCooldown *
        Math.pow(0.9, weapon.level - 1) *
        (weapon.evolved ? 0.56 : 1) *
        stats.cooldownMult,
    );
    const dmg =
      def.baseDamage *
      (1 + (weapon.level - 1) * 0.25) *
      (weapon.evolved ? 1.55 : 1) *
      stats.damageMult;

    while (this.state.drones.length < desiredCount) {
      this.state.drones.push({
        id: this.state.nextEntityId++,
        angleOffset: 0,
        x: this.state.player.x,
        y: 2.1,
        z: this.state.player.z,
        fireTimer: 0.2 + Math.random() * 0.25,
        evolved: weapon.evolved,
      });
    }
    if (this.state.drones.length > desiredCount) {
      this.state.drones.length = desiredCount;
    }

    const t = this.state.stats.elapsed;
    const { player } = this.state;

    for (let i = 0; i < this.state.drones.length; i++) {
      const d = this.state.drones[i];
      d.evolved = weapon.evolved;
      d.angleOffset = t * (weapon.evolved ? 1.75 : 1.15) + (i * Math.PI * 2) / desiredCount;
      const targetX = player.x + Math.cos(d.angleOffset) * orbitR;
      const targetZ = player.z + Math.sin(d.angleOffset) * orbitR;
      const targetY = 2.0 + Math.sin(t * 3.4 + i) * 0.25;
      const lerp = Math.min(1, dt * 8.5);
      d.x += (targetX - d.x) * lerp;
      d.y += (targetY - d.y) * lerp;
      d.z += (targetZ - d.z) * lerp;

      d.fireTimer -= dt;
      if (d.fireTimer <= 0) {
        const nearest = this.getNearestEnemies(d.x, d.z, def.baseRange + 3, 1)[0];
        if (nearest) {
          d.fireTimer = fireInterval;
          const angle = Math.atan2(nearest.x - d.x, nearest.z - d.z);
          this.spawnProjectile({
            owner: 'player',
            kind: 'drone_laser',
            x: d.x,
            y: d.y - 0.35,
            z: d.z,
            vx: Math.sin(angle) * 31,
            vz: Math.cos(angle) * 31,
            radius: weapon.evolved ? 0.42 : 0.3,
            damage: dmg,
            pierce: weapon.evolved ? 3 : 2,
            life: 0.9,
            color: weapon.evolved ? def.evolvedColor : def.color,
          });
          this.events.onSfx?.('drone', 0.65);
        } else {
          d.fireTimer = 0.12;
        }
      }
    }
  }

  private spawnProjectile(spec: {
    owner: 'player' | 'enemy';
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
    color: string;
  }): void {
    this.state.projectiles.push({
      id: this.state.nextEntityId++,
      owner: spec.owner,
      kind: spec.kind,
      x: spec.x,
      y: spec.y,
      z: spec.z,
      vx: spec.vx,
      vz: spec.vz,
      radius: spec.radius,
      damage: spec.damage,
      pierce: spec.pierce,
      life: spec.life,
      maxLife: spec.life,
      color: spec.color,
      hitIds: [],
    });
  }

  private updateProjectiles(dt: number): void {
    const { player, arenaRadius } = this.state;
    const alive = [];

    for (const p of this.state.projectiles) {
      p.life -= dt;
      if (p.life <= 0) continue;

      p.x += p.vx * dt;
      p.z += p.vz * dt;

      if (Math.hypot(p.x, p.z) > arenaRadius + 1.5) continue;

      // Obelisks block enemy orbs (great tactical kiting!)
      if (p.owner === 'enemy') {
        let blocked = false;
        for (const ob of this.state.obelisks) {
          const r = ob.radius + p.radius * 0.7;
          if (distSq(p.x, p.z, ob.x, ob.z) < r * r) {
            this.events.onHitParticles?.(p.x, p.y, p.z, p.color, 3, 3.5);
            blocked = true;
            break;
          }
        }
        if (blocked) continue;

        const pr = player.radius + p.radius;
        if (distSq(p.x, p.z, player.x, player.z) <= pr * pr) {
          this.damagePlayer(p.damage);
          this.events.onHitParticles?.(p.x, p.y, p.z, p.color, 6, 4.5);
          continue;
        }
        alive.push(p);
        continue;
      }

      // Player projectiles vs enemies
      let consumed = false;
      for (const e of this.state.enemies.slice()) {
        if (e.hp <= 0 || p.hitIds.includes(e.id)) continue;
        const r = e.radius + p.radius;
        if (distSq(p.x, p.z, e.x, e.z) <= r * r) {
          p.hitIds.push(e.id);
          const weaponKey: WeaponId =
            p.kind === 'drone_laser' ? 'phantom_drones' : 'pulse_bolts';
          this.damageEnemy(
            e,
            p.damage,
            p.color,
            false,
            p.kind === 'evolved_bolt' ? 4.8 : 3.2,
            p.x,
            p.z,
            weaponKey,
          );
          this.events.onHitParticles?.(p.x, p.y, p.z, p.color, 4, 4.5);

          p.pierce -= 1;
          if (p.pierce <= 0) {
            consumed = true;
            break;
          }
        }
      }

      if (!consumed) alive.push(p);
    }

    this.state.projectiles = alive;
  }

  private spawnHazard(spec: {
    kind: HazardZone['kind'];
    x: number;
    z: number;
    endX?: number;
    endZ?: number;
    radius: number;
    duration: number;
    damage: number;
    color: string;
  }): HazardZone {
    const h: HazardZone = {
      id: this.state.nextEntityId++,
      kind: spec.kind,
      x: spec.x,
      z: spec.z,
      endX: spec.endX,
      endZ: spec.endZ,
      radius: spec.radius,
      timer: spec.duration,
      duration: spec.duration,
      damage: spec.damage,
      color: spec.color,
      triggered: false,
    };
    this.state.hazards.push(h);
    return h;
  }

  private updateHazards(dt: number): void {
    const { player } = this.state;
    const kept: HazardZone[] = [];

    for (const h of this.state.hazards) {
      h.timer -= dt;
      const progress = clamp(1 - h.timer / Math.max(0.001, h.duration), 0, 1);

      if (h.kind === 'cryo_ring') {
        const hitSet = this.hazardHits.get(h.id);
        const currentR = h.radius * progress;
        const slowDuration =
          this.state.player.weapons.find((w) => w.id === 'cryo_pulse')?.evolved ? 4.0 : 2.6;

        for (const e of this.state.enemies.slice()) {
          if (e.hp <= 0 || hitSet?.has(e.id)) continue;
          const d = Math.hypot(e.x - h.x, e.z - h.z);
          if (d <= currentR + e.radius) {
            hitSet?.add(e.id);
            e.slowTimer = Math.max(e.slowTimer, slowDuration);
            this.damageEnemy(e, h.damage, h.color, false, 4.5, h.x, h.z, 'cryo_pulse');
            this.events.onHitParticles?.(e.x, 1.0, e.z, PALETTE.cyanSoft, 4, 4.0);
          }
        }
      }

      if (h.timer <= 0 && !h.triggered) {
        h.triggered = true;

        if (h.kind === 'mortar_target') {
          this.events.onSfx?.('mortar_boom', 1);
          this.events.onScreenShake?.(0.32);
          this.events.onShockwave?.(h.x, h.z, h.radius * 1.15, h.color, 0.45);
          this.events.onHitParticles?.(h.x, 0.6, h.z, h.color, 18, 10);
          this.events.onHitParticles?.(h.x, 0.8, h.z, PALETTE.gold, 10, 7);

          for (const e of this.state.enemies.slice()) {
            const r = h.radius + e.radius;
            if (distSq(h.x, h.z, e.x, e.z) <= r * r) {
              this.damageEnemy(e, h.damage, h.color, false, 9.5, h.x, h.z, 'nova_mortar');
            }
          }
        } else if (h.kind === 'boss_meteor') {
          this.events.onSfx?.('boss_slam', 0.85);
          this.events.onScreenShake?.(0.5);
          this.events.onShockwave?.(h.x, h.z, h.radius * 1.2, h.color, 0.5);
          this.events.onHitParticles?.(h.x, 0.8, h.z, PALETTE.crimson, 20, 10);
          this.events.onHitParticles?.(h.x, 0.9, h.z, PALETTE.gold, 12, 8);

          const pr = h.radius + player.radius * 0.8;
          if (distSq(h.x, h.z, player.x, player.z) <= pr * pr) {
            this.damagePlayer(h.damage);
          }
        }
      }

      if (h.timer > 0) {
        kept.push(h);
      } else {
        this.hazardHits.delete(h.id);
      }
    }

    this.state.hazards = kept;
  }

  private updateEnemies(dt: number): void {
    const { player, enemies, arenaRadius } = this.state;

    for (let i = 0; i < enemies.length; i++) {
      const e = enemies[i];
      if (e.hp <= 0) continue;

      e.age += dt;
      e.hitFlash = Math.max(0, e.hitFlash - dt * 5.2);
      e.slowTimer = Math.max(0, e.slowTimer - dt);

      // Decay knockback
      const kbDrag = Math.exp(-9 * dt);
      e.knockVx *= kbDrag;
      e.knockVz *= kbDrag;

      const slowMult = e.slowTimer > 0 ? 0.44 : 1;

      if (e.kind === 'boss') {
        this.updateBossBehavior(e, dt, slowMult);
      } else {
        this.updateRegularEnemyBehavior(e, dt, slowMult);
      }

      // Soft separation from neighbors (keeps swarms visually wide and readable)
      let sepX = 0;
      let sepZ = 0;
      if (e.kind !== 'boss') {
        const start = Math.max(0, i - 14);
        const end = Math.min(enemies.length, i + 14);
        for (let j = start; j < end; j++) {
          if (i === j) continue;
          const other = enemies[j];
          const dx = e.x - other.x;
          const dz = e.z - other.z;
          const minD = e.radius + other.radius;
          const d2 = dx * dx + dz * dz;
          if (d2 > 0.0001 && d2 < minD * minD) {
            const d = Math.sqrt(d2);
            const push = (minD - d) * 3.8;
            sepX += (dx / d) * push;
            sepZ += (dz / d) * push;
          }
        }
      }

      e.x += (e.vx + e.knockVx + sepX) * dt;
      e.z += (e.vz + e.knockVz + sepZ) * dt;

      // Obelisk sliding collision
      for (const ob of this.state.obelisks) {
        const dx = e.x - ob.x;
        const dz = e.z - ob.z;
        const minD = e.radius + ob.radius;
        const d2 = dx * dx + dz * dz;
        if (d2 < minD * minD) {
          const d = Math.sqrt(d2) || 0.001;
          e.x = ob.x + (dx / d) * minD;
          e.z = ob.z + (dz / d) * minD;
        }
      }

      // Arena containment
      const maxR = arenaRadius - e.radius - 0.5;
      const distC = Math.hypot(e.x, e.z);
      if (distC > maxR) {
        const s = maxR / distC;
        e.x *= s;
        e.z *= s;
      }

      // Contact damage to player
      const hitR = player.radius + e.radius * 0.9;
      if (distSq(e.x, e.z, player.x, player.z) <= hitR * hitR) {
        this.damagePlayer(e.damage);
      }
    }

    // Prune dead enemies
    this.state.enemies = enemies.filter((e) => e.hp > 0);
  }

  private updateRegularEnemyBehavior(e: EnemyState, dt: number, slowMult: number): void {
    const { player } = this.state;
    const dx = player.x - e.x;
    const dz = player.z - e.z;
    const dist = Math.hypot(dx, dz) || 0.001;
    const nx = dx / dist;
    const nz = dz / dist;

    e.facing = Math.atan2(nx, nz);

    if (e.kind === 'sentinel') {
      // Hover & strafe at medium range, fire plasma orbs
      const idealMin = 8.5;
      const idealMax = 13.5;
      let moveR = 0;
      if (dist > idealMax) moveR = 1;
      else if (dist < idealMin) moveR = -0.6;
      const strafeDir = e.id % 2 === 0 ? 1 : -1;
      e.vx = (nx * moveR - nz * 0.72 * strafeDir) * e.speed * slowMult;
      e.vz = (nz * moveR + nx * 0.72 * strafeDir) * e.speed * slowMult;

      e.attackTimer -= dt * slowMult;
      if (e.attackTimer <= 0 && dist < 24) {
        e.attackTimer = e.elite ? 1.45 : 2.05;
        const speed = e.elite ? 12.8 : 10.6;
        const baseAngle = Math.atan2(nz, nx);
        const spreads = e.elite ? [-0.24, 0, 0.24] : [0];
        for (const offset of spreads) {
          const a = baseAngle + offset;
          this.spawnProjectile({
            owner: 'enemy',
            kind: 'enemy_orb',
            x: e.x,
            y: 1.25,
            z: e.z,
            vx: Math.cos(a) * speed,
            vz: Math.sin(a) * speed,
            radius: 0.38,
            damage: e.damage,
            pierce: 1,
            life: 3.1,
            color: PALETTE.magenta,
          });
        }
      }
      return;
    }

    if (e.kind === 'hound') {
      if (e.dashTimer > 0) {
        e.dashTimer -= dt;
        e.vx = Math.sin(e.facing) * e.speed * 2.65 * slowMult;
        e.vz = Math.cos(e.facing) * e.speed * 2.65 * slowMult;
        return;
      }
      e.attackTimer -= dt * slowMult;
      if (e.attackTimer <= 0 && dist < 13 && dist > 2.8) {
        e.attackTimer = e.elite ? 1.65 : 2.15;
        e.dashTimer = 0.42;
        this.events.onHitParticles?.(e.x, 0.8, e.z, PALETTE.magenta, 6, 4.5);
      }
    }

    e.vx = nx * e.speed * slowMult;
    e.vz = nz * e.speed * slowMult;
  }

  private updateBossBehavior(boss: EnemyState, dt: number, slowMult: number): void {
    const { player } = this.state;
    const hpRatio = boss.hp / Math.max(1, boss.maxHp);
    const targetPhase = hpRatio <= 0.33 ? 3 : hpRatio <= 0.66 ? 2 : 1;

    if (targetPhase > boss.phase) {
      boss.phase = targetPhase;
      this.state.hitstopTimer = 0.08;
      this.events.onScreenShake?.(0.9);
      this.events.onSfx?.('boss_warning', 1);
      this.events.onShockwave?.(boss.x, boss.z, 18, PALETTE.gold, 0.65);
      this.events.onHitParticles?.(boss.x, 2.5, boss.z, PALETTE.gold, 34, 13);

      this.showBanner({
        text: boss.phase === 2 ? 'OVERLORD — PHASE II' : 'OVERLORD — FINAL PHASE',
        subtext:
          boss.phase === 2
            ? 'METEOR BARRAGE ENGAGED'
            : 'TEMPORAL RAGE UNLEASHED!',
        color: boss.phase === 2 ? PALETTE.orange : PALETTE.crimson,
        duration: 2.6,
      });

      // Clear player distance safely with knockback burst if right inside
      this.bossChargeTimer = 3.0;
    }

    const dx = player.x - boss.x;
    const dz = player.z - boss.z;
    const dist = Math.hypot(dx, dz) || 0.001;
    const nx = dx / dist;
    const nz = dz / dist;

    // Phase 3 Dash Charge telegraph + execution
    if (boss.telegraphTimer > 0) {
      boss.telegraphTimer -= dt;
      boss.vx *= 0.85;
      boss.vz *= 0.85;
      boss.facing = Math.atan2(boss.telegraphX - boss.x, boss.telegraphZ - boss.z);
      if (boss.telegraphTimer <= 0) {
        const cx = boss.telegraphX - boss.x;
        const cz = boss.telegraphZ - boss.z;
        const cl = Math.hypot(cx, cz) || 1;
        boss.vx = (cx / cl) * 20;
        boss.vz = (cz / cl) * 20;
        boss.dashTimer = 0.45;
        this.events.onSfx?.('boss_slam', 0.9);
        this.events.onShockwave?.(boss.x, boss.z, 7.5, PALETTE.crimson, 0.4);
      }
      return;
    }

    if (boss.dashTimer > 0) {
      boss.dashTimer -= dt;
      if (Math.random() < 0.7) {
        this.events.onHitParticles?.(boss.x, 1.5, boss.z, PALETTE.crimson, 2, 5);
      }
      return;
    }

    // Standard chase velocity
    boss.facing = Math.atan2(nx, nz);
    const phaseSpeed = boss.phase === 3 ? 1.38 : boss.phase === 2 ? 1.18 : 1.0;
    boss.vx = nx * boss.speed * phaseSpeed * slowMult;
    boss.vz = nz * boss.speed * phaseSpeed * slowMult;

    // Spiral orb barrage (all phases, faster in phase 2 & 3)
    boss.attackTimer -= dt;
    if (boss.attackTimer <= 0) {
      boss.attackTimer = boss.phase === 3 ? 1.18 : boss.phase === 2 ? 1.62 : 2.05;
      const orbCount = boss.phase === 3 ? 18 : boss.phase === 2 ? 12 : 10;
      this.bossSpiralAngle += 0.52;
      for (let i = 0; i < orbCount; i++) {
        const a = this.bossSpiralAngle + (i / orbCount) * Math.PI * 2;
        const speed = boss.phase === 3 ? 12.6 : boss.phase === 2 ? 11.2 : 10.2;
        this.spawnProjectile({
          owner: 'enemy',
          kind: 'boss_orb',
          x: boss.x + Math.cos(a) * 1.6,
          y: 1.6,
          z: boss.z + Math.sin(a) * 1.6,
          vx: Math.cos(a) * speed,
          vz: Math.sin(a) * speed,
          radius: 0.48,
          damage: boss.phase === 3 ? 28 : 24,
          pierce: 1,
          life: 4.0,
          color: boss.phase === 3 ? PALETTE.crimson : PALETTE.gold,
        });
      }
    }

    // Periodic heavy slam meteor under boss or near player
    this.bossSlamTimer -= dt;
    if (this.bossSlamTimer <= 0) {
      this.bossSlamTimer = boss.phase === 3 ? 3.6 : 4.8;
      this.spawnHazard({
        kind: 'boss_meteor',
        x: boss.x,
        z: boss.z,
        radius: 6.8,
        duration: 0.95,
        damage: 34,
        color: PALETTE.crimson,
      });
    }

    // Phase 2+: targeted meteors + void crawler summons
    if (boss.phase >= 2) {
      this.bossMeteorTimer -= dt;
      if (this.bossMeteorTimer <= 0) {
        this.bossMeteorTimer = boss.phase === 3 ? 2.5 : 3.5;
        const count = boss.phase === 3 ? 4 : 3;
        for (let i = 0; i < count; i++) {
          const lead = i === 0 ? 0.58 : 0.0;
          const scatter = i === 0 ? 0 : 4.0 + Math.random() * 2.8;
          const sa = Math.random() * Math.PI * 2;
          const pos = this.clampToArena(
            player.x + player.vx * lead + Math.cos(sa) * scatter,
            player.z + player.vz * lead + Math.sin(sa) * scatter,
            2.5,
          );
          this.spawnHazard({
            kind: 'boss_meteor',
            x: pos.x,
            z: pos.z,
            radius: 4.0,
            duration: 1.05,
            damage: 28,
            color: PALETTE.crimson,
          });
        }
      }

      this.bossSummonTimer -= dt;
      if (this.bossSummonTimer <= 0 && this.state.enemies.length < 88) {
        this.bossSummonTimer = 7.5;
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * Math.PI * 2;
          const pos = this.clampToArena(boss.x + Math.cos(a) * 5, boss.z + Math.sin(a) * 5, 1.8);
          this.spawnEnemyAt('crawler', pos.x, pos.z, i === 0);
        }
      }
    }

    // Phase 3: dramatic telegraphed charge dash
    if (boss.phase === 3) {
      this.bossChargeTimer -= dt;
      if (this.bossChargeTimer <= 0) {
        this.bossChargeTimer = 4.2;
        const endX = boss.x + nx * 19;
        const endZ = boss.z + nz * 19;
        const clamped = this.clampToArena(endX, endZ, 2.5);
        boss.telegraphTimer = 0.72;
        boss.telegraphX = clamped.x;
        boss.telegraphZ = clamped.z;
        this.spawnHazard({
          kind: 'charge_line',
          x: boss.x,
          z: boss.z,
          endX: clamped.x,
          endZ: clamped.z,
          radius: 2.2,
          duration: 0.85,
          damage: 0,
          color: PALETTE.crimson,
        });
      }
    }
  }

  private damageEnemy(
    e: EnemyState,
    rawDamage: number,
    color: string,
    forceCrit: boolean,
    knockback: number,
    srcX: number,
    srcZ: number,
    weaponId?: WeaponId,
  ): void {
    if (e.hp <= 0) return;

    const stats = computePlayerStats(this.state);
    const isCrit = forceCrit || Math.random() < stats.critChance;
    const damage = Math.max(1, Math.round(rawDamage * (isCrit ? stats.critMult : 1)));

    e.hp -= damage;
    e.hitFlash = 1.0;
    this.state.stats.damageDealt += damage;

    if (weaponId) {
      const ws = this.state.player.weapons.find((w) => w.id === weaponId);
      if (ws) ws.damageDealt += damage;
    }

    // Knockback scaled down for heavy golems & boss
    const kbResist = e.kind === 'boss' ? 0.04 : e.kind === 'golem' ? 0.25 : e.elite ? 0.45 : 1.0;
    const dx = e.x - srcX;
    const dz = e.z - srcZ;
    const d = Math.hypot(dx, dz) || 1;
    e.knockVx += (dx / d) * knockback * kbResist;
    e.knockVz += (dz / d) * knockback * kbResist;

    // Floating damage text (crit pops huge gold!)
    this.spawnFloatingDamage(e, damage, isCrit, isCrit ? PALETTE.gold : color);

    if (this.enemyHitSfxThrottle <= 0) {
      this.enemyHitSfxThrottle = 0.055;
      this.events.onSfx?.('enemy_hit', isCrit ? 0.9 : 0.45);
    }

    if (e.hp <= 0) {
      this.handleEnemyDeath(e, isCrit);
    }
  }

  private handleEnemyDeath(e: EnemyState, wasCrit: boolean): void {
    this.state.stats.kills += 1;
    this.state.stats.combo += 1;
    this.state.stats.comboTimer = COMBO_DURATION;
    if (this.state.stats.combo > this.state.stats.maxCombo) {
      this.state.stats.maxCombo = this.state.stats.combo;
    }

    const comboMult = 1 + Math.min(4, Math.floor(this.state.stats.combo / 12));
    this.state.stats.score += e.scoreValue * comboMult;
    if (this.state.stats.score > this.state.stats.bestScore) {
      this.state.stats.bestScore = this.state.stats.score;
    }

    if (e.kind === 'boss') {
      this.state.boss = null;
      this.state.stats.bossDefeated = true;
      this.state.stats.score += 5000;
      this.state.stats.bestScore = saveBestScore(this.state.stats.score);
      this.state.hitstopTimer = 0.14;
      this.events.onSfx?.('boss_die', 1);
      this.events.onScreenShake?.(1.3);
      this.events.onFovKick?.(8);
      this.events.onShockwave?.(e.x, e.z, 26, PALETTE.gold, 0.95);
      this.events.onShockwave?.(e.x, e.z, 18, PALETTE.cyan, 0.7);
      this.events.onHitParticles?.(e.x, 2.2, e.z, PALETTE.gold, 55, 16);
      this.events.onHitParticles?.(e.x, 2.2, e.z, PALETTE.crimson, 36, 13);
      this.spawnChest(e.x, e.z, true);
      this.spawnXpGem(e.x, e.z, e.xpValue);

      this.showBanner({
        text: 'OVERLORD DEFEATED!',
        subtext: 'VICTORY ACHIEVED',
        color: PALETTE.gold,
        duration: 3.5,
      });
      this.setPhase('victory');
      return;
    }

    this.addOverdrive(e.elite ? 3.2 : 1.0 + Math.min(0.6, this.state.stats.combo * 0.01));

    if (e.elite) {
      this.state.hitstopTimer = Math.max(this.state.hitstopTimer, 0.032);
      this.events.onSfx?.('elite_die', 1);
      this.events.onScreenShake?.(0.32);
      this.events.onShockwave?.(e.x, e.z, 5.2, PALETTE.gold, 0.42);
      this.events.onHitParticles?.(e.x, 1.2, e.z, PALETTE.gold, 20, 9);
      this.spawnXpGem(e.x, e.z, e.xpValue);

      if (Math.random() < 0.42 && this.state.chests.length < MAX_ACTIVE_CHESTS) {
        this.spawnChest(e.x, e.z, false);
      } else if (Math.random() < 0.25) {
        this.spawnPickup(e.x, e.z, Math.random() < 0.5 ? 'magnet' : 'heal');
      }
      return;
    }

    if (wasCrit) {
      this.state.hitstopTimer = Math.max(this.state.hitstopTimer, 0.016);
    }
    this.events.onSfx?.('enemy_die', 0.6);
    this.events.onHitParticles?.(e.x, 0.9, e.z, ENEMY_ARCHETYPES[e.kind].color, 10, 7.5);
    this.spawnXpGem(e.x, e.z, e.xpValue);

    // Small chance for golems/sentinels to drop heal or magnet orbs
    if ((e.kind === 'golem' || e.kind === 'sentinel') && Math.random() < 0.025) {
      this.spawnPickup(e.x, e.z, Math.random() < 0.5 ? 'heal' : 'magnet');
    }
  }

  private damagePlayer(amount: number): void {
    const { player } = this.state;
    if (player.invulnTimer > 0 || this.state.phase !== 'playing') return;

    player.hp = Math.max(0, player.hp - amount);
    player.invulnTimer = 0.45;
    player.hurtTimer = 0.35;
    player.shieldFlash = 1.0;

    this.events.onSfx?.('player_hurt', 1);
    this.events.onScreenShake?.(0.55);
    this.events.onHitParticles?.(player.x, 1.0, player.z, PALETTE.crimson, 14, 7);

    this.spawnFloatingText(
      player.x,
      2.3,
      player.z,
      `-${Math.round(amount)}`,
      PALETTE.crimson,
      1.25,
      false,
    );

    if (player.hp <= 0) {
      this.state.stats.bestScore = saveBestScore(this.state.stats.score);
      this.events.onScreenShake?.(1.0);
      this.events.onShockwave?.(player.x, player.z, 14, PALETTE.crimson, 0.7);
      this.events.onHitParticles?.(player.x, 1.2, player.z, PALETTE.crimson, 40, 12);
      this.setPhase('gameover');
    }
  }

  private spawnXpGem(x: number, z: number, value: number): void {
    const tier: 1 | 2 | 3 = value >= 10 ? 3 : value >= 3 ? 2 : 1;

    // Merge into nearest gem when approaching cap so late game stays buttery smooth
    if (this.state.gems.length >= MAX_GEMS) {
      let best = this.state.gems[0];
      let bestD2 = Infinity;
      for (let i = 0; i < Math.min(40, this.state.gems.length); i++) {
        const g = this.state.gems[i];
        const d2 = distSq(x, z, g.x, g.z);
        if (d2 < bestD2) {
          bestD2 = d2;
          best = g;
        }
      }
      best.value += value;
      best.tier = best.value >= 10 ? 3 : best.value >= 3 ? 2 : 1;
      return;
    }

    const jitterA = Math.random() * Math.PI * 2;
    const jitterR = Math.random() * 0.45;
    this.state.gems.push({
      id: this.state.nextEntityId++,
      x: x + Math.cos(jitterA) * jitterR,
      z: z + Math.sin(jitterA) * jitterR,
      value,
      tier,
      magnetized: false,
      age: 0,
    });
  }

  private spawnChest(x: number, z: number, fromBoss: boolean): void {
    const clamped = this.clampToArena(x, z, 2.5);
    this.state.chests.push({
      id: this.state.nextEntityId++,
      x: clamped.x,
      z: clamped.z,
      age: 0,
      fromBoss,
    });
    this.events.onShockwave?.(clamped.x, clamped.z, 5.5, PALETTE.gold, 0.55);
  }

  private spawnPickup(x: number, z: number, kind: 'heal' | 'magnet'): void {
    const clamped = this.clampToArena(x, z, 2.0);
    this.state.pickups.push({
      id: this.state.nextEntityId++,
      kind,
      x: clamped.x,
      z: clamped.z,
      age: 0,
    });
  }

  private updatePickupsAndGems(dt: number): void {
    const { player } = this.state;
    const stats = computePlayerStats(this.state);
    const magnetR2 = stats.magnetRadius * stats.magnetRadius;

    // Drain queued level-ups from massive magnet cascades cleanly
    if (player.xp >= player.xpToNext && this.state.phase === 'playing') {
      this.grantXp(0);
      return;
    }

    // XP Gems
    const keptGems = [];
    for (const g of this.state.gems) {
      g.age += dt;
      const dx = player.x - g.x;
      const dz = player.z - g.z;
      const d2 = dx * dx + dz * dz;

      if (d2 <= magnetR2) g.magnetized = true;

      if (g.magnetized) {
        const d = Math.sqrt(d2) || 0.001;
        const pullSpeed = Math.min(28, 12.5 + g.age * 1.6);
        g.x += (dx / d) * pullSpeed * dt;
        g.z += (dz / d) * pullSpeed * dt;
      }

      if (d2 <= 1.05) {
        this.grantXp(g.value * stats.xpMult);
        if (this.xpSfxThrottle <= 0) {
          this.xpSfxThrottle = 0.045;
          this.events.onSfx?.('xp', g.tier === 3 ? 1 : 0.7);
        }
        continue;
      }

      keptGems.push(g);
    }
    this.state.gems = keptGems;

    // Healing / Magnet orbs
    const keptPickups = [];
    for (const p of this.state.pickups) {
      p.age += dt;
      const d2 = distSq(player.x, player.z, p.x, p.z);
      if (d2 <= 1.8 * 1.8) {
        if (p.kind === 'heal') {
          const healAmt = Math.round(player.maxHp * 0.35);
          player.hp = Math.min(player.maxHp, player.hp + healAmt);
          this.events.onSfx?.('heal', 1);
          this.events.onHitParticles?.(player.x, 1.0, player.z, PALETTE.emerald, 16, 7);
          this.spawnFloatingText(player.x, 2.4, player.z, `+${healAmt} HP`, PALETTE.emerald, 1.35, false);
        } else {
          for (const g of this.state.gems) g.magnetized = true;
          this.events.onSfx?.('magnet', 1);
          this.events.onShockwave?.(player.x, player.z, 26, PALETTE.purple, 0.7);
          this.showBanner({
            text: 'MAGNET CASCADE!',
            subtext: 'ALL XP ORBS INCOMING',
            color: PALETTE.purple,
            duration: 1.8,
          });
        }
        continue;
      }
      keptPickups.push(p);
    }
    this.state.pickups = keptPickups;

    // Relic Chests
    for (let i = 0; i < this.state.chests.length; i++) {
      const c = this.state.chests[i];
      c.age += dt;
      if (distSq(player.x, player.z, c.x, c.z) <= 1.9 * 1.9) {
        this.state.chests.splice(i, 1);
        this.openChest(c.fromBoss);
        break;
      }
    }
  }

  private grantXp(amount: number): void {
    const { player } = this.state;
    player.xp += amount;

    if (player.xp >= player.xpToNext && this.state.phase === 'playing') {
      player.xp -= player.xpToNext;
      player.level += 1;
      player.xpToNext = Math.round(10 + player.level * 5.8 + Math.pow(player.level, 1.28) * 1.6);

      this.state.levelUpChoices = buildLevelUpChoices(this.state);
      this.events.onSfx?.('levelup', 1);
      this.events.onShockwave?.(player.x, player.z, 9.5, PALETTE.cyan, 0.55);
      this.events.onHitParticles?.(player.x, 1.2, player.z, PALETTE.gold, 18, 9);
      this.setPhase('levelup');
    }
  }

  private openChest(fromBoss: boolean): void {
    // 1. Prioritize any ready EVOLUTION!
    const readyEvo = this.state.player.weapons.find((w) => isEvolutionReady(this.state, w));
    if (readyEvo) {
      this.state.chestReward = {
        items: [makeEvolutionChoice(readyEvo.id)],
        isEvolution: true,
        revealed: false,
      };
      this.events.onSfx?.('chest_open', 1);
      this.setPhase('chest');
      return;
    }

    // 2. Otherwise roll 1, 2, or 3 juicy upgrades
    const roll = Math.random();
    const count = fromBoss ? 3 : roll < 0.24 ? 3 : roll < 0.58 ? 2 : 1;
    const pool = buildLevelUpChoices(this.state);
    const items = pool.slice(0, Math.max(1, Math.min(count, pool.length)));

    this.state.chestReward = {
      items,
      isEvolution: false,
      revealed: false,
    };
    this.events.onSfx?.('chest_open', 1);
    this.setPhase('chest');
  }

  private applyUpgradeChoice(choice: UpgradeChoice): void {
    const { player } = this.state;

    if (choice.kind === 'heal') {
      const healAmt = Math.round(player.maxHp * 0.5);
      player.hp = Math.min(player.maxHp, player.hp + healAmt);
      this.addOverdrive(25);
      this.events.onSfx?.('heal', 1);
      this.spawnFloatingText(player.x, 2.5, player.z, `+${healAmt} HP`, PALETTE.emerald, 1.4, false);
      return;
    }

    if (choice.kind === 'evolution') {
      const wid = choice.refId as WeaponId;
      const w = player.weapons.find((entry) => entry.id === wid);
      if (w) {
        w.evolved = true;
        w.level = WEAPONS[wid].maxLevel;
        this.events.onShockwave?.(player.x, player.z, 18, PALETTE.gold, 0.72);
        this.events.onHitParticles?.(player.x, 1.6, player.z, PALETTE.gold, 34, 13);
        this.events.onScreenShake?.(0.75);
        this.showBanner({
          text: 'WEAPON EVOLVED!',
          subtext: WEAPONS[wid].evolvedName.toUpperCase(),
          color: PALETTE.gold,
          duration: 3.0,
        });
      }
      return;
    }

    if (choice.kind === 'weapon') {
      const wid = choice.refId as WeaponId;
      const existing = player.weapons.find((w) => w.id === wid);
      if (existing) {
        existing.level = Math.min(WEAPONS[wid].maxLevel, existing.level + 1);
      } else {
        player.weapons.push({
          id: wid,
          level: 1,
          evolved: false,
          cooldownTimer: 0.25,
          damageDealt: 0,
        });
      }
      return;
    }

    if (choice.kind === 'passive') {
      const pid = choice.refId as PassiveId;
      const existing = player.passives.find((p) => p.id === pid);
      if (existing) {
        existing.level = Math.min(PASSIVES[pid].maxLevel, existing.level + 1);
      } else {
        player.passives.push({ id: pid, level: 1 });
      }
      if (pid === 'aegis_plate') {
        const stats = computePlayerStats(this.state);
        player.maxHp = stats.maxHp;
        player.hp = Math.min(player.maxHp, player.hp + PASSIVES.aegis_plate.perLevel);
      }
    }
  }

  private spawnFloatingDamage(
    e: EnemyState,
    amount: number,
    isCrit: boolean,
    color: string,
  ): void {
    const now = this.state.stats.elapsed;
    const prev = this.floatDamageAccum.get(e.id);
    // Throttle dense non-crit spam on the same enemy while always showing crits
    if (!isCrit && prev && now - prev.time < 0.14 && e.kind !== 'boss') {
      prev.value += amount;
      return;
    }

    this.floatDamageAccum.set(e.id, { value: amount, isCrit, time: now });
    const y = e.kind === 'boss' ? 4.3 : e.kind === 'golem' ? 2.6 : 1.75;
    const text = isCrit ? `${amount}!` : `${amount}`;
    this.spawnFloatingText(
      e.x + (Math.random() - 0.5) * 0.7,
      y,
      e.z + (Math.random() - 0.5) * 0.7,
      text,
      color,
      isCrit ? 1.48 : 0.96,
      isCrit,
    );
  }

  private spawnFloatingText(
    x: number,
    y: number,
    z: number,
    text: string,
    color: string,
    scale: number,
    isCrit: boolean,
  ): void {
    const list = this.state.floatingTexts;
    if (list.length >= MAX_FLOATING_TEXTS) {
      const idx = list.findIndex((ft) => !ft.isCrit);
      list.splice(idx >= 0 ? idx : 0, 1);
    }

    list.push({
      id: this.state.nextEntityId++,
      x,
      y,
      z,
      vy: isCrit ? 4.2 : 2.9,
      text,
      color,
      scale,
      life: isCrit ? 0.85 : 0.62,
      maxLife: isCrit ? 0.85 : 0.62,
      isCrit,
    });
  }

  private updateFloatingTexts(dt: number): void {
    const kept = [];
    for (const ft of this.state.floatingTexts) {
      ft.life -= dt;
      if (ft.life <= 0) continue;
      ft.y += ft.vy * dt;
      ft.vy *= Math.exp(-3.2 * dt);
      kept.push(ft);
    }
    this.state.floatingTexts = kept;

    // Periodically clean stale damage accumulator entries
    if (this.floatDamageAccum.size > 160) {
      const now = this.state.stats.elapsed;
      for (const [id, rec] of this.floatDamageAccum) {
        if (now - rec.time > 0.5) this.floatDamageAccum.delete(id);
      }
    }
  }
}
