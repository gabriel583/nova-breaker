import { PASSIVES, WEAPON_LIST, WEAPONS } from '../game/config';
import type {
  GamePhase,
  GameState,
  ScreenProjection,
  UpgradeChoice,
} from '../game/types';

export interface HudCallbacks {
  onStart: () => void;
  onSelectUpgrade: (choiceId: string) => void;
  onRevealChest: () => void;
  onClaimChest: () => void;
  onTogglePause: () => void;
  onRestart: () => void;
  onContinueEndless: () => void;
  onToggleMute: () => void;
  onToggleCleanHud: () => void;
  onDash: () => void;
  onJoystick: (x: number, z: number, active: boolean) => void;
}

const DMG_POOL_SIZE = 60;
const MAX_SLOTS = 6;
const CHEST_AUTO_REVEAL_MS = 2800;
const ROULETTE_ICONS = [
  ...WEAPON_LIST.map((id) => WEAPONS[id].icon),
  ...WEAPON_LIST.map((id) => WEAPONS[id].evolvedIcon),
];

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function formatTime(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(s / 60);
  const secs = s % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function formatCompact(n: number): string {
  const v = Math.max(0, Math.round(n));
  if (v >= 1_000_000) return `${(v / 1_000_000).toFixed(2)}M`;
  if (v >= 10_000) return `${(v / 1_000).toFixed(1)}K`;
  return v.toLocaleString('en-US');
}

function formatScore(n: number): string {
  return Math.max(0, Math.round(n)).toLocaleString('en-US');
}

function getKindLabel(choice: UpgradeChoice): string {
  if (choice.kind === 'evolution') return 'EVOLUTION';
  if (choice.kind === 'heal') return 'RECOVERY';
  if (choice.kind === 'weapon') return choice.newLevel === 1 ? 'NEW WEAPON' : 'WEAPON UP';
  return choice.newLevel === 1 ? 'NEW PASSIVE' : 'PASSIVE UP';
}

function getLevelBadge(choice: UpgradeChoice): string {
  if (choice.kind === 'evolution') return 'EVOLVED ★';
  if (choice.kind === 'heal') return 'INSTANT';
  if (choice.newLevel >= choice.maxLevel) return `LV ${choice.newLevel} · MAX`;
  if (choice.newLevel === 1) return `LV 1 / ${choice.maxLevel}`;
  return `LV ${choice.newLevel - 1} → ${choice.newLevel}`;
}

function createEl<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className?: string,
  text?: string,
): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (text !== undefined) el.textContent = text;
  return el;
}

interface SlotRefs {
  root: HTMLDivElement;
  icon: HTMLSpanElement;
  pips: HTMLSpanElement[];
}

export class HudController {
  private readonly root: HTMLElement;
  private readonly cb: HudCallbacks;

  // Overlays
  private loadingEl!: HTMLDivElement;
  private loadingFillEl!: HTMLDivElement;
  private loadingLabelEl!: HTMLSpanElement;
  private loadingPctEl!: HTMLSpanElement;

  private hurtEdgeEl!: HTMLDivElement;
  private odEdgeEl!: HTMLDivElement;

  private titleEl!: HTMLDivElement;
  private titleBestValEl!: HTMLSpanElement;
  private titleMuteBtn!: HTMLButtonElement;

  // In-Game HUD
  private hudLayerEl!: HTMLDivElement;
  private xpFillEl!: HTMLDivElement;
  private xpLevelEl!: HTMLSpanElement;
  private weaponSlots: SlotRefs[] = [];
  private passiveSlots: SlotRefs[] = [];

  private timerEl!: HTMLDivElement;
  private wavePillEl!: HTMLDivElement;
  private bossWrapEl!: HTMLDivElement;
  private bossNameEl!: HTMLSpanElement;
  private bossHpTextEl!: HTMLSpanElement;
  private bossFillEl!: HTMLDivElement;
  private bossTrailEl!: HTMLDivElement;

  private killsValEl!: HTMLSpanElement;
  private scoreValEl!: HTMLSpanElement;
  private muteBtn!: HTMLButtonElement;
  private cleanBtn!: HTMLButtonElement;
  private comboPillEl!: HTMLDivElement;
  private comboMultEl!: HTMLSpanElement;
  private comboCountEl!: HTMLSpanElement;
  private comboTimerFillEl!: HTMLDivElement;

  private hpPanelEl!: HTMLDivElement;
  private hpValEl!: HTMLSpanElement;
  private hpFillEl!: HTMLDivElement;
  private hpTrailEl!: HTMLDivElement;
  private dashCardEl!: HTMLDivElement;
  private dashRingEl!: HTMLDivElement;
  private dashStateEl!: HTMLSpanElement;
  private odCardEl!: HTMLDivElement;
  private odValEl!: HTMLSpanElement;
  private odFillEl!: HTMLDivElement;

  private bannerEl!: HTMLDivElement;
  private bannerTextEl!: HTMLDivElement;
  private bannerSubEl!: HTMLDivElement;

  // Floating damage number pool
  private dmgLayerEl!: HTMLDivElement;
  private dmgPool: HTMLDivElement[] = [];
  private dmgActive: boolean[] = [];

  // Mobile Touch Controls
  private touchControlsEl!: HTMLDivElement;
  private joyBaseEl!: HTMLDivElement;
  private joyKnobEl!: HTMLDivElement;
  private touchDashBtn!: HTMLButtonElement;
  private activeJoyTouchId: number | null = null;
  private joyPointerId: number | null = null;

  // Modals
  private levelUpEl!: HTMLDivElement;
  private levelUpSubEl!: HTMLParagraphElement;
  private upgradeGridEl!: HTMLDivElement;

  private chestEl!: HTMLDivElement;
  private chestTitleEl!: HTMLHeadingElement;
  private chestSubEl!: HTMLParagraphElement;
  private chestRaysEl!: HTMLDivElement;
  private chestStageEl!: HTMLDivElement;
  private chestReelEl!: HTMLDivElement;
  private reelSlots: HTMLDivElement[] = [];
  private chestAutoWrapEl!: HTMLDivElement;
  private chestAutoFillEl!: HTMLDivElement;
  private chestRewardsGridEl!: HTMLDivElement;
  private chestOpenBtn!: HTMLButtonElement;
  private chestClaimBtn!: HTMLButtonElement;

  private pauseEl!: HTMLDivElement;
  private pauseMuteBtn!: HTMLButtonElement;
  private pauseCleanBtn!: HTMLButtonElement;

  private endEl!: HTMLDivElement;
  private endCardEl!: HTMLDivElement;
  private endTitleEl!: HTMLHeadingElement;
  private endSubEl!: HTMLParagraphElement;
  private endNewBestEl!: HTMLDivElement;
  private endStatsGridEl!: HTMLDivElement;
  private endWeaponsGridEl!: HTMLDivElement;
  private endContinueBtn!: HTMLButtonElement;

  // Dirty-check & transition caches
  private lastPhase: GamePhase | null = null;
  private lastLoadoutSig = '';
  private lastLevelUpSig = '';
  private lastChestSig = '';
  private lastEndSig = '';
  private lastWaveLabel = '';
  private lastCombo = 0;
  private lastTimerSec = -1;
  private lastKills = -1;
  private lastScore = -1;
  private lastLevel = -1;
  private lastHpKey = '';
  private lastBossHpKey = '';
  private lastDashReady = true;
  private lastOdPct = -1;
  private lastMuted: boolean | null = null;
  private lastCleanHud: boolean | null = null;
  private lastBannerKey = '';
  private lastBannerTimer = 0;
  private bestScoreBaseline = 0;
  private hasRunBestBaseline = false;

  // Chest suspense animation
  private chestOpenedAt = 0;
  private chestAutoTriggered = false;
  private lastReelStep = -1;

  // Stored viewport size (kept cheap)
  private loadingHidden = false;
  private readonly handleTouchReveal = () => {
    this.root.classList.add('touch-active');
  };

  constructor(root: HTMLElement, callbacks: HudCallbacks) {
    this.root = root;
    this.cb = callbacks;
    this.root.innerHTML = '';

    this.buildEdgeEffects();
    this.buildDmgPool();
    this.buildInGameHud();
    this.buildTouchControls();
    this.buildBanner();
    this.buildTitleScreen();
    this.buildLevelUpModal();
    this.buildChestModal();
    this.buildPauseModal();
    this.buildEndModal();
    this.buildLoadingOverlay();

    window.addEventListener('touchstart', this.handleTouchReveal, { passive: true, once: true });
  }

  public setLoadingProgress(progress: number, label = 'LOADING 3D ARENA...'): void {
    const pct = Math.max(0, Math.min(100, Math.round(progress * 100)));
    this.loadingFillEl.style.width = `${Math.max(4, pct)}%`;
    this.loadingPctEl.textContent = `${pct}%`;
    this.loadingLabelEl.textContent = label.toUpperCase();
  }

  public hideLoading(): void {
    if (this.loadingHidden) return;
    this.loadingHidden = true;
    this.loadingFillEl.style.width = '100%';
    this.loadingPctEl.textContent = '100%';
    this.loadingEl.classList.add('hidden');
  }

  public update(
    state: GameState,
    projectFn: (x: number, y: number, z: number) => ScreenProjection,
  ): void {
    const { phase, player, stats } = state;

    // Capture best score before a run modifies it
    if (phase === 'title') {
      this.bestScoreBaseline = stats.bestScore;
      this.hasRunBestBaseline = true;
    } else if (!this.hasRunBestBaseline && phase === 'playing') {
      this.bestScoreBaseline = stats.bestScore;
      this.hasRunBestBaseline = true;
    }

    // Global audio & clean HUD button sync
    if (this.lastMuted !== stats.muted) {
      this.lastMuted = stats.muted;
      this.syncMuteButtons(stats.muted);
    }
    if (this.lastCleanHud !== stats.cleanHud) {
      this.lastCleanHud = stats.cleanHud;
      this.root.classList.toggle('hud-clean', stats.cleanHud);
      this.cleanBtn.classList.toggle('active', stats.cleanHud);
      this.pauseCleanBtn.textContent = stats.cleanHud ? 'CLEAN HUD: ON' : 'CLEAN HUD: OFF';
      this.pauseCleanBtn.classList.toggle('active', stats.cleanHud);
    }

    // Phase visibility transitions
    if (this.lastPhase !== phase) {
      this.onPhaseChanged(phase, state);
      this.lastPhase = phase;
    }

    // Title screen best score
    if (phase === 'title') {
      this.titleBestValEl.textContent = formatScore(stats.bestScore);
      this.hideAllFloatingTexts();
      return;
    }

    // Edge effects (hurt / low HP / overdrive)
    const hpRatio = player.maxHp > 0 ? Math.max(0, Math.min(1, player.hp / player.maxHp)) : 0;
    const isLowHp = hpRatio < 0.3 && phase === 'playing';
    this.hurtEdgeEl.classList.toggle('low-hp', isLowHp);
    if (!isLowHp) {
      const hurtAlpha = Math.min(0.9, Math.max(0, player.hurtTimer * 2.4));
      this.hurtEdgeEl.style.opacity = hurtAlpha > 0.02 ? hurtAlpha.toFixed(2) : '0';
    } else {
      this.hurtEdgeEl.style.opacity = '';
    }
    this.odEdgeEl.classList.toggle('active', player.overdriveActiveTimer > 0 && phase === 'playing');

    // XP Bar & Level
    const xpPct = player.xpToNext > 0 ? Math.min(100, (player.xp / player.xpToNext) * 100) : 0;
    this.xpFillEl.style.width = `${xpPct.toFixed(1)}%`;
    if (this.lastLevel !== player.level) {
      this.lastLevel = player.level;
      this.xpLevelEl.textContent = `LV ${player.level}`;
    }

    // Loadout slots (dirty-checked)
    this.updateLoadout(state);

    // Timer & Wave Pill
    const sec = Math.floor(stats.elapsed);
    if (this.lastTimerSec !== sec) {
      this.lastTimerSec = sec;
      this.timerEl.textContent = formatTime(sec);
    }
    if (this.lastWaveLabel !== stats.waveLabel) {
      this.lastWaveLabel = stats.waveLabel;
      this.wavePillEl.textContent = stats.waveLabel;
      const upper = stats.waveLabel.toUpperCase();
      this.wavePillEl.classList.toggle('surge', upper.includes('ECLIPSE') || upper.includes('SURGE'));
      this.wavePillEl.classList.toggle('boss', upper.includes('OVERLORD') || upper.includes('BOSS'));
    }

    // Boss Health Bar
    this.updateBossBar(state);

    // Kills & Score
    if (this.lastKills !== stats.kills) {
      this.lastKills = stats.kills;
      this.killsValEl.textContent = formatCompact(stats.kills);
    }
    if (this.lastScore !== stats.score) {
      this.lastScore = stats.score;
      this.scoreValEl.textContent = formatScore(stats.score);
    }

    // Combo Multiplier
    this.updateCombo(state);

    // HP, Dash & Overdrive
    this.updatePlayerMeters(state, hpRatio);

    // Dynamic Banner
    this.updateBanner(state);

    // Floating Damage Numbers (visible during active play)
    if (phase === 'playing' || phase === 'levelup' || phase === 'chest' || phase === 'paused') {
      this.updateFloatingTexts(state, projectFn);
    } else {
      this.hideAllFloatingTexts();
    }

    // Modal contents
    if (phase === 'levelup') {
      this.updateLevelUpModal(state);
    } else if (phase === 'chest') {
      this.updateChestModal(state);
    } else if (phase === 'victory' || phase === 'gameover') {
      this.updateEndModal(state);
    }
  }

  public dispose(): void {
    window.removeEventListener('touchstart', this.handleTouchReveal);
  }

  // ── Phase Visibility Switching ──────────────────────────────────────────

  private onPhaseChanged(phase: GamePhase, state: GameState): void {
    this.titleEl.classList.toggle('visible', phase === 'title');
    this.hudLayerEl.classList.toggle('visible', phase !== 'title');
    this.touchControlsEl.classList.toggle('in-game', phase === 'playing');
    this.levelUpEl.classList.toggle('visible', phase === 'levelup');
    this.chestEl.classList.toggle('visible', phase === 'chest');
    this.pauseEl.classList.toggle('visible', phase === 'paused');
    this.endEl.classList.toggle('visible', phase === 'victory' || phase === 'gameover');

    if (phase !== 'playing') {
      this.resetJoystick();
    }

    if (phase === 'levelup') {
      this.lastLevelUpSig = '';
      this.updateLevelUpModal(state);
    } else if (phase === 'chest') {
      this.lastChestSig = '';
      this.chestOpenedAt = performance.now();
      this.chestAutoTriggered = false;
      this.lastReelStep = -1;
      this.updateChestModal(state);
    } else if (phase === 'victory' || phase === 'gameover') {
      this.lastEndSig = '';
      this.updateEndModal(state);
    }

    // Reset baseline when leaving end screen back to playing
    if (phase === 'playing' && (this.lastPhase === 'title' || this.lastPhase === 'victory' || this.lastPhase === 'gameover')) {
      if (this.lastPhase !== 'victory') {
        this.bestScoreBaseline = state.stats.bestScore;
      }
      this.hasRunBestBaseline = true;
    }
  }

  // ── Updaters ────────────────────────────────────────────────────────────

  private syncMuteButtons(muted: boolean): void {
    const glyph = muted ? '🔇' : '🔊';
    this.titleMuteBtn.querySelector('.btn-glyph')!.textContent = glyph;
    this.titleMuteBtn.classList.toggle('active', muted);
    this.muteBtn.querySelector('.btn-glyph')!.textContent = glyph;
    this.muteBtn.classList.toggle('active', muted);
    this.pauseMuteBtn.textContent = muted ? '🔇 AUDIO: OFF' : '🔊 AUDIO: ON';
    this.pauseMuteBtn.classList.toggle('active', muted);
  }

  private updateLoadout(state: GameState): void {
    const { weapons, passives } = state.player;
    let sig = '';
    for (let i = 0; i < weapons.length; i++) {
      sig += `${weapons[i].id}:${weapons[i].level}:${weapons[i].evolved ? 1 : 0}|`;
    }
    sig += '#';
    for (let i = 0; i < passives.length; i++) {
      sig += `${passives[i].id}:${passives[i].level}|`;
    }
    if (sig === this.lastLoadoutSig) return;
    this.lastLoadoutSig = sig;

    for (let i = 0; i < MAX_SLOTS; i++) {
      const slot = this.weaponSlots[i];
      const w = weapons[i];
      if (!w) {
        slot.root.className = 'inv-slot nb-chamfer-sm empty';
        slot.icon.textContent = '';
        slot.root.style.removeProperty('--slot-color');
        slot.root.title = '';
        for (const p of slot.pips) p.classList.remove('on');
        continue;
      }
      const def = WEAPONS[w.id];
      const color = w.evolved ? def.evolvedColor : def.color;
      slot.root.className = `inv-slot nb-chamfer-sm filled${w.evolved ? ' evolved' : ''}`;
      slot.root.style.setProperty('--slot-color', color);
      slot.icon.textContent = w.evolved ? def.evolvedIcon : def.icon;
      slot.root.title = `${w.evolved ? def.evolvedName : def.name} (LV ${w.level}${w.evolved ? ' ★ EVOLVED' : ''})`;
      for (let p = 0; p < slot.pips.length; p++) {
        slot.pips[p].classList.toggle('on', w.evolved || p < w.level);
      }
    }

    for (let i = 0; i < MAX_SLOTS; i++) {
      const slot = this.passiveSlots[i];
      const pas = passives[i];
      if (!pas) {
        slot.root.className = 'inv-slot passive nb-chamfer-sm empty';
        slot.icon.textContent = '';
        slot.root.style.removeProperty('--slot-color');
        slot.root.title = '';
        for (const p of slot.pips) p.classList.remove('on');
        continue;
      }
      const def = PASSIVES[pas.id];
      slot.root.className = 'inv-slot passive nb-chamfer-sm filled';
      slot.root.style.setProperty('--slot-color', def.color);
      slot.icon.textContent = def.icon;
      slot.root.title = `${def.name} (LV ${pas.level}/${def.maxLevel})`;
      for (let p = 0; p < slot.pips.length; p++) {
        slot.pips[p].classList.toggle('on', p < pas.level);
      }
    }
  }

  private updateBossBar(state: GameState): void {
    const boss = state.boss;
    if (!boss || boss.hp <= 0) {
      if (this.bossWrapEl.classList.contains('active')) {
        this.bossWrapEl.classList.remove('active');
        this.lastBossHpKey = '';
      }
      return;
    }
    this.bossWrapEl.classList.add('active');
    const hp = Math.max(0, Math.round(boss.hp));
    const maxHp = Math.max(1, Math.round(boss.maxHp));
    const key = `${hp}/${maxHp}/${boss.phase}`;
    if (key === this.lastBossHpKey) return;
    this.lastBossHpKey = key;

    const pct = Math.max(0, Math.min(100, (hp / maxHp) * 100));
    this.bossNameEl.textContent = boss.phase > 1 ? `CHRONO OVERLORD · PHASE ${boss.phase}` : 'CHRONO OVERLORD';
    this.bossHpTextEl.textContent = `${formatCompact(hp)} / ${formatCompact(maxHp)}`;
    this.bossFillEl.style.width = `${pct.toFixed(1)}%`;
    this.bossTrailEl.style.width = `${pct.toFixed(1)}%`;
  }

  private updateCombo(state: GameState): void {
    const { combo, comboTimer } = state.stats;
    if (combo < 5 || comboTimer <= 0) {
      if (this.comboPillEl.classList.contains('active')) {
        this.comboPillEl.classList.remove('active', 'hot', 'inferno', 'bump');
      }
      this.lastCombo = combo;
      return;
    }

    const mult = Math.min(10, 1 + Math.floor(combo / 15));
    this.comboPillEl.classList.add('active');
    this.comboPillEl.classList.toggle('hot', mult >= 3 && mult < 5);
    this.comboPillEl.classList.toggle('inferno', mult >= 5);
    this.comboMultEl.textContent = `x${mult}`;
    this.comboCountEl.textContent = `${combo} HIT`;

    // Combo timer is typically ~3.5s max; normalize nicely
    const barPct = Math.max(0, Math.min(100, (comboTimer / 3.5) * 100));
    this.comboTimerFillEl.style.width = `${barPct.toFixed(0)}%`;

    if (combo > this.lastCombo) {
      this.comboPillEl.classList.remove('bump');
      void this.comboPillEl.offsetWidth;
      this.comboPillEl.classList.add('bump');
    }
    this.lastCombo = combo;
  }

  private updatePlayerMeters(state: GameState, hpRatio: number): void {
    const { player } = state;
    const hp = Math.max(0, Math.ceil(player.hp));
    const maxHp = Math.max(1, Math.ceil(player.maxHp));
    const hpKey = `${hp}/${maxHp}`;
    if (hpKey !== this.lastHpKey) {
      this.lastHpKey = hpKey;
      const pct = (hpRatio * 100).toFixed(1);
      this.hpValEl.textContent = `${hp} / ${maxHp}`;
      this.hpFillEl.style.width = `${pct}%`;
      this.hpTrailEl.style.width = `${pct}%`;
      this.hpPanelEl.classList.toggle('mid', hpRatio <= 0.6 && hpRatio > 0.3);
      this.hpPanelEl.classList.toggle('low', hpRatio <= 0.3);
    }

    // Dash readiness
    const maxCd = Math.max(0.01, player.dashMaxCooldown);
    const dashPct = Math.max(0, Math.min(1, 1 - player.dashCooldown / maxCd));
    const dashReady = player.dashCooldown <= 0.01;
    this.dashRingEl.style.setProperty('--dash-pct', dashPct.toFixed(3));
    this.touchDashBtn.style.setProperty('--dash-pct', dashPct.toFixed(3));
    if (dashReady !== this.lastDashReady) {
      this.lastDashReady = dashReady;
      this.dashCardEl.classList.toggle('ready', dashReady);
      this.touchDashBtn.classList.toggle('ready', dashReady);
    }
    this.dashStateEl.textContent = dashReady ? 'READY' : `${player.dashCooldown.toFixed(1)}s`;

    // Overdrive meter
    const odActive = player.overdriveActiveTimer > 0;
    const odPct = odActive
      ? Math.max(0, Math.min(100, Math.round((player.overdriveActiveTimer / 4.5) * 100)))
      : Math.max(0, Math.min(100, Math.round(player.overdrive)));
    if (odPct !== this.lastOdPct || odActive) {
      this.lastOdPct = odPct;
      this.odFillEl.style.width = `${odPct}%`;
      this.odValEl.textContent = odActive ? 'ACTIVE!' : `${odPct}%`;
      this.odCardEl.classList.toggle('ready', !odActive && odPct >= 85);
      this.odCardEl.classList.toggle('active', odActive);
    }
  }

  private updateBanner(state: GameState): void {
    const b = state.banner;
    if (!b || b.timer <= 0) {
      if (this.lastBannerKey !== '') {
        this.lastBannerKey = '';
        this.bannerEl.classList.remove('playing');
      }
      return;
    }

    const key = `${b.text}|${b.subtext ?? ''}`;
    const isFresh = key !== this.lastBannerKey || b.timer > this.lastBannerTimer + 0.1;
    this.lastBannerTimer = b.timer;

    if (isFresh) {
      this.lastBannerKey = key;
      this.bannerTextEl.textContent = b.text;
      this.bannerSubEl.textContent = b.subtext ?? '';
      this.bannerSubEl.style.display = b.subtext ? 'block' : 'none';
      this.bannerEl.style.setProperty('--banner-color', b.color || '#ffca3a');
      this.bannerEl.style.setProperty('--banner-dur', `${Math.max(1.2, b.duration)}s`);
      this.bannerEl.classList.remove('playing');
      void this.bannerEl.offsetWidth;
      this.bannerEl.classList.add('playing');
    }
  }

  private updateFloatingTexts(
    state: GameState,
    projectFn: (x: number, y: number, z: number) => ScreenProjection,
  ): void {
    const list = state.floatingTexts;
    const count = Math.min(DMG_POOL_SIZE, list.length);

    for (let i = 0; i < count; i++) {
      const ft = list[i];
      const el = this.dmgPool[i];
      const proj = projectFn(ft.x, ft.y, ft.z);
      if (!proj.visible || ft.life <= 0) {
        if (this.dmgActive[i]) {
          el.style.display = 'none';
          this.dmgActive[i] = false;
        }
        continue;
      }

      if (!this.dmgActive[i]) {
        el.style.display = 'block';
        this.dmgActive[i] = true;
      }

      if (el.textContent !== ft.text) el.textContent = ft.text;
      el.classList.toggle('crit', ft.isCrit);
      el.style.color = ft.isCrit ? '#ffda5c' : ft.color;

      const t = Math.max(0, Math.min(1, ft.life / Math.max(0.01, ft.maxLife)));
      const age = 1 - t;
      // Snappy pop-in overshoot then crisp hold & fade
      const pop = age < 0.16 ? 0.72 + (age / 0.16) * 0.56 : 1.08 - Math.min(0.14, (age - 0.16) * 0.2);
      const scale = ft.scale * pop * (ft.isCrit ? 1.18 : 1);
      const topSafeY = state.boss ? 168 : 112;
      const topFade = proj.y < topSafeY ? Math.max(0, (proj.y - (topSafeY - 38)) / 38) : 1;
      const opacity = (t < 0.3 ? t / 0.3 : 1) * topFade;

      el.style.opacity = opacity.toFixed(2);
      el.style.transform = `translate3d(${proj.x.toFixed(1)}px, ${proj.y.toFixed(1)}px, 0) translate(-50%, -50%) scale(${scale.toFixed(2)})`;
    }

    for (let i = count; i < DMG_POOL_SIZE; i++) {
      if (this.dmgActive[i]) {
        this.dmgPool[i].style.display = 'none';
        this.dmgActive[i] = false;
      }
    }
  }

  private hideAllFloatingTexts(): void {
    for (let i = 0; i < DMG_POOL_SIZE; i++) {
      if (this.dmgActive[i]) {
        this.dmgPool[i].style.display = 'none';
        this.dmgActive[i] = false;
      }
    }
  }

  private updateLevelUpModal(state: GameState): void {
    const choices = state.levelUpChoices;
    const sig = `${state.player.level}|${choices.map((c) => c.id).join(',')}`;
    if (sig === this.lastLevelUpSig) return;
    this.lastLevelUpSig = sig;

    this.levelUpSubEl.textContent = `LEVEL ${state.player.level} · CHOOSE AN UPGRADE`;
    this.upgradeGridEl.innerHTML = '';

    choices.slice(0, 3).forEach((choice, idx) => {
      const btn = createEl('button', `upgrade-card nb-chamfer-md rarity-${choice.rarity}`);
      btn.type = 'button';
      btn.style.setProperty('--accent', choice.accentColor);
      btn.innerHTML = `
        <div class="card-rarity-bar">
          <span>${choice.rarity.toUpperCase()}</span>
          <span class="keycap${choice.rarity === 'evolution' ? ' gold' : ''}">${idx + 1}</span>
        </div>
        <div class="card-body">
          <div class="card-icon-ring">${escapeHtml(choice.icon)}</div>
          <div class="card-kind-tag">${getKindLabel(choice)}</div>
          <h3 class="card-title">${escapeHtml(choice.title)}</h3>
          <span class="card-level-badge">${getLevelBadge(choice)}</span>
          <p class="card-desc">${escapeHtml(choice.description)}</p>
          ${choice.synergyHint ? `<div class="card-synergy">✦ ${escapeHtml(choice.synergyHint)}</div>` : ''}
        </div>
      `;
      btn.addEventListener('click', () => this.cb.onSelectUpgrade(choice.id));
      this.upgradeGridEl.appendChild(btn);
    });
  }

  private updateChestModal(state: GameState): void {
    const chest = state.chestReward;
    if (!chest) return;

    const sig = `${chest.revealed ? 1 : 0}|${chest.isEvolution ? 1 : 0}|${chest.items.map((i) => i.id).join(',')}`;
    if (sig !== this.lastChestSig) {
      this.lastChestSig = sig;

      if (!chest.revealed) {
        this.chestTitleEl.textContent = 'SOLAR RELIC';
        this.chestTitleEl.classList.remove('evolution');
        this.chestSubEl.textContent = 'ANCIENT ARSENAL CACHE DETECTED';
        this.chestRaysEl.classList.remove('evo');
        this.chestStageEl.style.display = 'flex';
        this.chestReelEl.style.display = 'flex';
        this.chestAutoWrapEl.style.display = 'block';
        this.chestOpenBtn.style.display = 'inline-flex';
        this.chestRewardsGridEl.style.display = 'none';
        this.chestClaimBtn.style.display = 'none';
      } else {
        this.chestTitleEl.textContent = chest.isEvolution ? 'EVOLUTION UNLOCKED!' : 'RELIC UNLOCKED!';
        this.chestTitleEl.classList.toggle('evolution', chest.isEvolution);
        this.chestSubEl.textContent = chest.isEvolution
          ? 'CELESTIAL WEAPON ASCENSION ACHIEVED'
          : 'ALL UPGRADES INSTALLED';
        this.chestRaysEl.classList.toggle('evo', chest.isEvolution);
        this.chestStageEl.style.display = 'none';
        this.chestReelEl.style.display = 'none';
        this.chestAutoWrapEl.style.display = 'none';
        this.chestOpenBtn.style.display = 'none';
        this.chestRewardsGridEl.style.display = 'flex';
        this.chestClaimBtn.style.display = 'inline-flex';

        this.chestRewardsGridEl.innerHTML = '';
        for (const item of chest.items) {
          const card = createEl(
            'div',
            `chest-reward-card nb-chamfer-sm${item.kind === 'evolution' ? ' evolution' : ''}`,
          );
          card.style.setProperty('--accent', item.accentColor);
          card.innerHTML = `
            <div class="card-kind-tag">${getKindLabel(item)}</div>
            <div class="chest-reward-icon">${escapeHtml(item.icon)}</div>
            <div class="chest-reward-name">${escapeHtml(item.title)}</div>
            <span class="card-level-badge">${getLevelBadge(item)}</span>
            <div class="chest-reward-desc">${escapeHtml(item.description)}</div>
          `;
          this.chestRewardsGridEl.appendChild(card);
        }
      }
    }

    // Live roulette spin & short suspense auto-reveal
    if (!chest.revealed) {
      const elapsedMs = performance.now() - this.chestOpenedAt;
      const pct = Math.min(100, (elapsedMs / CHEST_AUTO_REVEAL_MS) * 100);
      this.chestAutoFillEl.style.width = `${pct.toFixed(1)}%`;

      const step = Math.floor(elapsedMs / 95);
      if (step !== this.lastReelStep) {
        this.lastReelStep = step;
        for (let i = 0; i < this.reelSlots.length; i++) {
          this.reelSlots[i].textContent = ROULETTE_ICONS[(step + i) % ROULETTE_ICONS.length];
        }
      }

      if (elapsedMs >= CHEST_AUTO_REVEAL_MS && !this.chestAutoTriggered) {
        this.chestAutoTriggered = true;
        this.cb.onRevealChest();
      }
    }
  }

  private updateEndModal(state: GameState): void {
    const isVictory = state.phase === 'victory';
    const { stats, player } = state;
    const isNewBest = stats.score > 0 && stats.score >= Math.max(stats.bestScore, this.bestScoreBaseline + 1);
    const sig = `${state.phase}|${stats.score}|${stats.kills}|${Math.floor(stats.elapsed)}|${player.level}|${stats.maxCombo}|${player.weapons.length}`;
    if (sig === this.lastEndSig) return;
    this.lastEndSig = sig;

    this.endCardEl.className = `end-card nb-glass nb-chamfer-lg ${isVictory ? 'victory' : 'gameover'}`;
    this.endTitleEl.className = `modal-title end-title ${isVictory ? 'victory' : 'gameover'}`;
    this.endTitleEl.textContent = isVictory ? 'VICTORY' : 'SYSTEM OVERRUN';
    this.endSubEl.textContent = isVictory
      ? 'CHRONO OVERLORD VANQUISHED'
      : stats.waveLabel || 'ARENA COLLAPSED';
    this.endNewBestEl.style.display = isNewBest ? 'inline-flex' : 'none';
    this.endContinueBtn.style.display = isVictory ? 'inline-flex' : 'none';

    this.endStatsGridEl.innerHTML = `
      <div class="end-stat nb-chamfer-sm"><span class="end-stat-label">TIME</span><span class="end-stat-value">${formatTime(stats.elapsed)}</span></div>
      <div class="end-stat nb-chamfer-sm"><span class="end-stat-label">KILLS</span><span class="end-stat-value">${formatCompact(stats.kills)}</span></div>
      <div class="end-stat nb-chamfer-sm"><span class="end-stat-label">LEVEL</span><span class="end-stat-value">${player.level}</span></div>
      <div class="end-stat nb-chamfer-sm"><span class="end-stat-label">MAX COMBO</span><span class="end-stat-value">${stats.maxCombo}</span></div>
      <div class="end-stat nb-chamfer-sm"><span class="end-stat-label">DAMAGE DEALT</span><span class="end-stat-value">${formatCompact(stats.damageDealt)}</span></div>
      <div class="end-stat nb-chamfer-sm highlight"><span class="end-stat-label">SCORE</span><span class="end-stat-value">${formatScore(stats.score)}</span></div>
    `;

    // Weapons Built strip sorted by damage share
    const sorted = [...player.weapons].sort((a, b) => b.damageDealt - a.damageDealt);
    const maxDmg = Math.max(1, sorted[0]?.damageDealt ?? 1);
    const totalDmg = Math.max(1, sorted.reduce((acc, w) => acc + w.damageDealt, 0));

    this.endWeaponsGridEl.innerHTML = '';
    for (const w of sorted) {
      const def = WEAPONS[w.id];
      const name = w.evolved ? def.evolvedName : def.name;
      const color = w.evolved ? def.evolvedColor : def.color;
      const share = Math.round((w.damageDealt / totalDmg) * 100);
      const barPct = Math.max(4, Math.round((w.damageDealt / maxDmg) * 100));

      const row = createEl('div', `built-row nb-chamfer-sm${w.evolved ? ' evolved' : ''}`);
      row.style.setProperty('--accent', color);
      row.innerHTML = `
        <span class="built-icon">${escapeHtml(w.evolved ? def.evolvedIcon : def.icon)}</span>
        <div class="built-info">
          <div class="built-top">
            <span class="built-name">${w.evolved ? '★ ' : ''}${escapeHtml(name)} <small>LV ${w.level}</small></span>
            <span class="built-dmg">${formatCompact(w.damageDealt)} (${share}%)</span>
          </div>
          <div class="built-bar-track">
            <div class="built-bar-fill" style="width:${barPct}%"></div>
          </div>
        </div>
      `;
      this.endWeaponsGridEl.appendChild(row);
    }
  }

  // ── DOM Builders (Run Once) ─────────────────────────────────────────────

  private buildEdgeEffects(): void {
    this.hurtEdgeEl = createEl('div', 'edge-fx edge-fx-hurt');
    this.odEdgeEl = createEl('div', 'edge-fx edge-fx-overdrive');
    this.root.append(this.hurtEdgeEl, this.odEdgeEl);
  }

  private buildDmgPool(): void {
    this.dmgLayerEl = createEl('div', 'dmg-layer');
    for (let i = 0; i < DMG_POOL_SIZE; i++) {
      const el = createEl('div', 'dmg-float');
      this.dmgLayerEl.appendChild(el);
      this.dmgPool.push(el);
      this.dmgActive.push(false);
    }
    this.root.appendChild(this.dmgLayerEl);
  }

  private buildInGameHud(): void {
    this.hudLayerEl = createEl('div', 'hud-layer');

    // Top XP Bar + Level Pill
    const xpWrap = createEl('div', 'xp-bar-wrap');
    this.xpFillEl = createEl('div', 'xp-bar-fill');
    xpWrap.appendChild(this.xpFillEl);
    this.xpLevelEl = createEl('span', 'xp-level-pill nb-chamfer-sm', 'LV 1');

    // Top-Left Loadout
    const loadout = createEl('div', 'hud-loadout');
    const weaponRow = createEl('div', 'slot-row');
    const passiveRow = createEl('div', 'slot-row');
    for (let i = 0; i < MAX_SLOTS; i++) {
      const ws = this.createSlotEl(false);
      this.weaponSlots.push(ws);
      weaponRow.appendChild(ws.root);

      const ps = this.createSlotEl(true);
      this.passiveSlots.push(ps);
      passiveRow.appendChild(ps.root);
    }
    loadout.append(weaponRow, passiveRow);

    // Top-Center Timer, Wave, Boss Bar
    const topCenter = createEl('div', 'hud-top-center');
    this.timerEl = createEl('div', 'run-timer', '00:00');
    this.wavePillEl = createEl('div', 'wave-pill nb-chamfer-sm', 'SECTOR I — BREACH');

    this.bossWrapEl = createEl('div', 'boss-bar-wrap nb-chamfer-md');
    const bossHeader = createEl('div', 'boss-header');
    this.bossNameEl = createEl('span', 'boss-name', 'CHRONO OVERLORD');
    this.bossHpTextEl = createEl('span', 'boss-hp-text', '4.2K / 4.2K');
    bossHeader.append(this.bossNameEl, this.bossHpTextEl);

    const bossTrack = createEl('div', 'boss-track');
    this.bossTrailEl = createEl('div', 'boss-fill-trail');
    this.bossFillEl = createEl('div', 'boss-fill');
    const ticks = createEl('div', 'boss-phase-ticks');
    ticks.append(createEl('span'), createEl('span'));
    bossTrack.append(this.bossTrailEl, this.bossFillEl, ticks);
    this.bossWrapEl.append(bossHeader, bossTrack);

    topCenter.append(this.timerEl, this.wavePillEl, this.bossWrapEl);

    // Top-Right Stats, Buttons & Combo Pill
    const topRight = createEl('div', 'hud-top-right');
    const statsRow = createEl('div', 'hud-stats-row');

    const killsChip = createEl('div', 'stat-chip kills nb-glass nb-chamfer-sm');
    killsChip.append(createEl('span', 'stat-chip-label', 'KILLS'));
    this.killsValEl = createEl('span', 'stat-chip-value', '0');
    killsChip.appendChild(this.killsValEl);

    const scoreChip = createEl('div', 'stat-chip nb-glass nb-chamfer-sm');
    scoreChip.append(createEl('span', 'stat-chip-label', 'SCORE'));
    this.scoreValEl = createEl('span', 'stat-chip-value', '0');
    scoreChip.appendChild(this.scoreValEl);

    statsRow.append(killsChip, scoreChip);

    const btnRow = createEl('div', 'hud-btn-row');
    this.muteBtn = this.createIconBtn('🔊', 'M', 'Mute Audio (M)', () => this.cb.onToggleMute());
    this.cleanBtn = this.createIconBtn('👁', 'H', 'Clean HUD Mode (H)', () => this.cb.onToggleCleanHud());
    const pauseBtn = this.createIconBtn('⏸', 'ESC', 'Pause (Esc)', () => this.cb.onTogglePause());
    btnRow.append(this.muteBtn, this.cleanBtn, pauseBtn);

    this.comboPillEl = createEl('div', 'combo-pill nb-chamfer-sm');
    this.comboMultEl = createEl('span', 'combo-mult', 'x2');
    const comboDetail = createEl('div', 'combo-detail');
    this.comboCountEl = createEl('span', 'combo-count', '10 HIT');
    const comboTrack = createEl('div', 'combo-timer-track');
    this.comboTimerFillEl = createEl('div', 'combo-timer-fill');
    comboTrack.appendChild(this.comboTimerFillEl);
    comboDetail.append(this.comboCountEl, comboTrack);
    this.comboPillEl.append(this.comboMultEl, comboDetail);

    topRight.append(statsRow, btnRow, this.comboPillEl);

    // Bottom-Left HP, Dash, Overdrive
    const bottomLeft = createEl('div', 'hud-bottom-left');

    this.hpPanelEl = createEl('div', 'hp-panel nb-glass nb-chamfer-md');
    const hpHeader = createEl('div', 'meter-header');
    hpHeader.append(createEl('span', 'meter-label', 'HULL INTEGRITY'));
    this.hpValEl = createEl('span', 'meter-value', '100 / 100');
    hpHeader.appendChild(this.hpValEl);
    const hpTrack = createEl('div', 'hp-track');
    this.hpTrailEl = createEl('div', 'hp-fill-trail');
    this.hpFillEl = createEl('div', 'hp-fill');
    hpTrack.append(this.hpTrailEl, this.hpFillEl, createEl('div', 'hp-segments'));
    this.hpPanelEl.append(hpHeader, hpTrack);

    const subRow = createEl('div', 'sub-meters-row');

    this.dashCardEl = createEl('div', 'dash-card nb-glass nb-chamfer-sm ready');
    this.dashRingEl = createEl('div', 'dash-ring');
    this.dashRingEl.appendChild(createEl('span', 'dash-ring-glyph', '»'));
    const dashMeta = createEl('div', 'dash-meta');
    dashMeta.append(createEl('span', 'dash-label', 'DASH'));
    this.dashStateEl = createEl('span', 'dash-state', 'READY');
    dashMeta.appendChild(this.dashStateEl);
    this.dashCardEl.append(this.dashRingEl, dashMeta);

    this.odCardEl = createEl('div', 'od-card nb-glass nb-chamfer-sm');
    const odHeader = createEl('div', 'meter-header');
    odHeader.append(createEl('span', 'meter-label', 'OVERDRIVE'));
    this.odValEl = createEl('span', 'meter-value', '0%');
    this.odValEl.style.fontSize = '11px';
    odHeader.appendChild(this.odValEl);
    const odTrack = createEl('div', 'od-track');
    this.odFillEl = createEl('div', 'od-fill');
    odTrack.appendChild(this.odFillEl);
    this.odCardEl.append(odHeader, odTrack);

    subRow.append(this.dashCardEl, this.odCardEl);
    bottomLeft.append(this.hpPanelEl, subRow);

    this.hudLayerEl.append(xpWrap, this.xpLevelEl, loadout, topCenter, topRight, bottomLeft);
    this.root.appendChild(this.hudLayerEl);
  }

  private createSlotEl(isPassive: boolean): SlotRefs {
    const root = createEl('div', `inv-slot nb-chamfer-sm empty${isPassive ? ' passive' : ''}`);
    const icon = createEl('span', 'inv-slot-icon');
    const star = createEl('span', 'inv-slot-star', '★');
    const pipsWrap = createEl('div', 'inv-pips');
    const pips: HTMLSpanElement[] = [];
    for (let i = 0; i < 5; i++) {
      const pip = createEl('span', 'inv-pip');
      pips.push(pip);
      pipsWrap.appendChild(pip);
    }
    root.append(icon, star, pipsWrap);
    return { root, icon, pips };
  }

  private createIconBtn(
    glyph: string,
    kbd: string,
    title: string,
    onClick: () => void,
  ): HTMLButtonElement {
    const btn = createEl('button', 'icon-btn nb-chamfer-sm');
    btn.type = 'button';
    btn.title = title;
    btn.innerHTML = `<span class="btn-glyph">${glyph}</span><span class="btn-kbd">${kbd}</span>`;
    btn.addEventListener('click', onClick);
    return btn;
  }

  private buildTouchControls(): void {
    this.touchControlsEl = createEl('div', 'touch-controls');
    this.joyBaseEl = createEl('div', 'joy-base');
    this.joyKnobEl = createEl('div', 'joy-knob');
    this.joyBaseEl.appendChild(this.joyKnobEl);

    this.touchDashBtn = createEl('button', 'touch-dash-btn ready', 'DASH');
    this.touchDashBtn.type = 'button';
    this.touchDashBtn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      this.cb.onDash();
    });

    this.bindJoystickEvents();
    this.touchControlsEl.append(this.joyBaseEl, this.touchDashBtn);
    this.root.appendChild(this.touchControlsEl);
  }

  private bindJoystickEvents(): void {
    const maxRadius = 38;

    const updateFromClientPos = (clientX: number, clientY: number) => {
      const rect = this.joyBaseEl.getBoundingClientRect();
      const cx = rect.left + rect.width * 0.5;
      const cy = rect.top + rect.height * 0.5;
      let dx = clientX - cx;
      let dy = clientY - cy;
      const dist = Math.hypot(dx, dy);
      if (dist > maxRadius) {
        dx = (dx / dist) * maxRadius;
        dy = (dy / dist) * maxRadius;
      }
      this.joyKnobEl.style.transform = `translate(calc(-50% + ${dx.toFixed(1)}px), calc(-50% + ${dy.toFixed(1)}px))`;
      const nx = dx / maxRadius;
      const nz = dy / maxRadius;
      const dead = Math.hypot(nx, nz) < 0.08;
      this.cb.onJoystick(dead ? 0 : nx, dead ? 0 : nz, true);
    };

    this.joyBaseEl.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      this.joyPointerId = e.pointerId;
      this.joyBaseEl.setPointerCapture?.(e.pointerId);
      updateFromClientPos(e.clientX, e.clientY);
    });
    this.joyBaseEl.addEventListener('pointermove', (e) => {
      if (this.joyPointerId !== e.pointerId) return;
      e.preventDefault();
      updateFromClientPos(e.clientX, e.clientY);
    });
    const endPointer = (e: PointerEvent) => {
      if (this.joyPointerId !== e.pointerId) return;
      this.joyPointerId = null;
      this.resetJoystick();
    };
    this.joyBaseEl.addEventListener('pointerup', endPointer);
    this.joyBaseEl.addEventListener('pointercancel', endPointer);

    // Fallback touch listeners for Safari/older mobile WebViews
    this.joyBaseEl.addEventListener('touchstart', (e) => {
      if (this.joyPointerId !== null) return;
      const t = e.changedTouches[0];
      if (!t) return;
      this.activeJoyTouchId = t.identifier;
      updateFromClientPos(t.clientX, t.clientY);
    }, { passive: true });
    this.joyBaseEl.addEventListener('touchmove', (e) => {
      if (this.activeJoyTouchId === null) return;
      for (let i = 0; i < e.changedTouches.length; i++) {
        const t = e.changedTouches[i];
        if (t.identifier === this.activeJoyTouchId) {
          updateFromClientPos(t.clientX, t.clientY);
          break;
        }
      }
    }, { passive: true });
    const endTouch = (e: TouchEvent) => {
      for (let i = 0; i < e.changedTouches.length; i++) {
        if (e.changedTouches[i].identifier === this.activeJoyTouchId) {
          this.activeJoyTouchId = null;
          this.resetJoystick();
          break;
        }
      }
    };
    this.joyBaseEl.addEventListener('touchend', endTouch, { passive: true });
    this.joyBaseEl.addEventListener('touchcancel', endTouch, { passive: true });
  }

  private resetJoystick(): void {
    this.joyKnobEl.style.transform = 'translate(-50%, -50%)';
    this.cb.onJoystick(0, 0, false);
  }

  private buildBanner(): void {
    this.bannerEl = createEl('div', 'dynamic-banner');
    this.bannerTextEl = createEl('div', 'banner-text');
    this.bannerSubEl = createEl('div', 'banner-subtext');
    this.bannerEl.append(
      createEl('div', 'banner-line'),
      this.bannerTextEl,
      this.bannerSubEl,
      createEl('div', 'banner-line'),
    );
    this.root.appendChild(this.bannerEl);
  }

  private buildTitleScreen(): void {
    this.titleEl = createEl('div', 'title-screen');

    const topBar = createEl('div', 'title-topbar');
    const bestBadge = createEl('div', 'best-badge nb-glass nb-chamfer-sm');
    bestBadge.append(createEl('span', 'best-badge-label', 'BEST'));
    this.titleBestValEl = createEl('span', 'best-badge-value', '0');
    bestBadge.appendChild(this.titleBestValEl);

    this.titleMuteBtn = this.createIconBtn('🔊', 'M', 'Toggle Audio (M)', () => this.cb.onToggleMute());
    topBar.append(bestBadge, this.titleMuteBtn);

    const center = createEl('div', 'title-center');
    center.append(createEl('div', 'title-eyebrow', 'CELESTIAL ARENA'));

    const logo = createEl('h1', 'title-logo');
    logo.innerHTML = `<span class="title-logo-top">NOVA</span><span class="title-logo-bottom">BREAKER</span>`;
    center.appendChild(logo);

    center.append(createEl('div', 'title-tagline', '3D ROGUELITE SURVIVOR'));

    const playBtn = createEl('button', 'play-btn nb-chamfer-md');
    playBtn.type = 'button';
    playBtn.innerHTML = `<span class="play-icon">▶</span><span>PLAY</span>`;
    playBtn.addEventListener('click', () => this.cb.onStart());
    center.appendChild(playBtn);

    const footer = createEl('div', 'title-footer');
    const strip = createEl('div', 'controls-strip nb-chamfer-sm');
    strip.innerHTML = `
      <span class="ctrl-item"><span class="keycap">WASD</span> Move</span>
      <span class="ctrl-dot">·</span>
      <span class="ctrl-item"><span class="keycap gold">SPACE</span> Dash</span>
      <span class="ctrl-dot">·</span>
      <span class="ctrl-item"><span class="keycap">AUTO-FIRE</span> Enabled</span>
    `;
    const hint = createEl('div', 'clean-hint');
    hint.innerHTML = `Press <span class="keycap">H</span> for Clean HUD capture mode`;
    footer.append(strip, hint);

    this.titleEl.append(topBar, center, footer);
    this.root.appendChild(this.titleEl);
  }

  private buildLevelUpModal(): void {
    this.levelUpEl = createEl('div', 'modal-overlay');
    const title = createEl('h2', 'modal-title levelup-title', 'LEVEL UP!');
    this.levelUpSubEl = createEl('p', 'modal-subtitle', 'CHOOSE AN UPGRADE');
    this.upgradeGridEl = createEl('div', 'upgrade-grid');
    this.levelUpEl.append(title, this.levelUpSubEl, this.upgradeGridEl);
    this.root.appendChild(this.levelUpEl);
  }

  private buildChestModal(): void {
    this.chestEl = createEl('div', 'modal-overlay');
    const inner = createEl('div', 'chest-modal-inner');

    this.chestTitleEl = createEl('h2', 'modal-title chest-title', 'SOLAR RELIC');
    this.chestSubEl = createEl('p', 'modal-subtitle', 'ANCIENT ARSENAL CACHE DETECTED');

    this.chestStageEl = createEl('div', 'chest-stage');
    this.chestRaysEl = createEl('div', 'chest-rays');
    const orb = createEl('div', 'chest-orb', '🎁');
    this.chestStageEl.append(this.chestRaysEl, orb);

    this.chestReelEl = createEl('div', 'chest-reel nb-glass nb-chamfer-sm');
    for (let i = 0; i < 5; i++) {
      const slot = createEl('div', `reel-slot nb-chamfer-sm${i === 2 ? ' center' : ''}`, ROULETTE_ICONS[i % ROULETTE_ICONS.length]);
      this.reelSlots.push(slot);
      this.chestReelEl.appendChild(slot);
    }

    this.chestAutoWrapEl = createEl('div', 'chest-auto-track');
    this.chestAutoFillEl = createEl('div', 'chest-auto-fill');
    this.chestAutoWrapEl.appendChild(this.chestAutoFillEl);

    this.chestRewardsGridEl = createEl('div', 'chest-rewards-grid');

    this.chestOpenBtn = createEl('button', 'nb-btn gold nb-chamfer-md');
    this.chestOpenBtn.type = 'button';
    this.chestOpenBtn.innerHTML = `OPEN RELIC <span class="keycap gold">SPACE</span>`;
    this.chestOpenBtn.addEventListener('click', () => {
      this.chestAutoTriggered = true;
      this.cb.onRevealChest();
    });

    this.chestClaimBtn = createEl('button', 'nb-btn gold nb-chamfer-md');
    this.chestClaimBtn.type = 'button';
    this.chestClaimBtn.innerHTML = `CLAIM <span class="keycap gold">ENTER</span>`;
    this.chestClaimBtn.addEventListener('click', () => this.cb.onClaimChest());

    inner.append(
      this.chestTitleEl,
      this.chestSubEl,
      this.chestStageEl,
      this.chestReelEl,
      this.chestAutoWrapEl,
      this.chestRewardsGridEl,
      this.chestOpenBtn,
      this.chestClaimBtn,
    );
    this.chestEl.appendChild(inner);
    this.root.appendChild(this.chestEl);
  }

  private buildPauseModal(): void {
    this.pauseEl = createEl('div', 'modal-overlay');
    const card = createEl('div', 'pause-card nb-glass nb-chamfer-lg');
    const title = createEl('h2', 'modal-title pause-title', 'PAUSED');

    const actions = createEl('div', 'pause-actions');
    const resumeBtn = createEl('button', 'nb-btn primary nb-chamfer-sm', '▶ RESUME');
    resumeBtn.type = 'button';
    resumeBtn.addEventListener('click', () => this.cb.onTogglePause());

    const restartBtn = createEl('button', 'nb-btn danger nb-chamfer-sm', '↻ RESTART RUN');
    restartBtn.type = 'button';
    restartBtn.addEventListener('click', () => this.cb.onRestart());
    actions.append(resumeBtn, restartBtn);

    const toggles = createEl('div', 'pause-toggles');
    this.pauseMuteBtn = createEl('button', 'nb-btn nb-chamfer-sm', '🔊 AUDIO: ON');
    this.pauseMuteBtn.type = 'button';
    this.pauseMuteBtn.addEventListener('click', () => this.cb.onToggleMute());

    this.pauseCleanBtn = createEl('button', 'nb-btn nb-chamfer-sm', 'CLEAN HUD: OFF');
    this.pauseCleanBtn.type = 'button';
    this.pauseCleanBtn.addEventListener('click', () => this.cb.onToggleCleanHud());
    toggles.append(this.pauseMuteBtn, this.pauseCleanBtn);

    const legend = createEl('div', 'pause-legend');
    legend.innerHTML = `
      <div class="legend-item"><span class="keycap">WASD</span> Move</div>
      <div class="legend-item"><span class="keycap gold">SPACE</span> Dash</div>
      <div class="legend-item"><span class="keycap">H</span> Clean HUD</div>
      <div class="legend-item"><span class="keycap">M</span> Mute Audio</div>
      <div class="legend-item"><span class="keycap">ESC</span> Pause</div>
      <div class="legend-item"><span class="keycap">AUTO</span> Weapons Fire</div>
    `;

    card.append(title, actions, toggles, legend);
    this.pauseEl.appendChild(card);
    this.root.appendChild(this.pauseEl);
  }

  private buildEndModal(): void {
    this.endEl = createEl('div', 'modal-overlay');
    this.endCardEl = createEl('div', 'end-card nb-glass nb-chamfer-lg gameover');

    this.endTitleEl = createEl('h2', 'modal-title end-title gameover', 'SYSTEM OVERRUN');
    this.endSubEl = createEl('p', 'modal-subtitle', '');
    this.endNewBestEl = createEl('div', 'new-best-badge nb-chamfer-sm', '★ NEW BEST SCORE ★');
    this.endStatsGridEl = createEl('div', 'end-stats-grid');

    const builtWrap = createEl('div', 'weapons-built');
    builtWrap.appendChild(createEl('div', 'weapons-built-header', 'WEAPONS BUILT'));
    this.endWeaponsGridEl = createEl('div', 'weapons-built-grid');
    builtWrap.appendChild(this.endWeaponsGridEl);

    const actions = createEl('div', 'end-actions');
    this.endContinueBtn = createEl('button', 'nb-btn gold nb-chamfer-md', '∞ CONTINUE ENDLESS');
    this.endContinueBtn.type = 'button';
    this.endContinueBtn.addEventListener('click', () => this.cb.onContinueEndless());

    const replayBtn = createEl('button', 'nb-btn primary nb-chamfer-md', '▶ PLAY AGAIN');
    replayBtn.type = 'button';
    replayBtn.addEventListener('click', () => this.cb.onRestart());
    actions.append(this.endContinueBtn, replayBtn);

    this.endCardEl.append(
      this.endTitleEl,
      this.endSubEl,
      this.endNewBestEl,
      this.endStatsGridEl,
      builtWrap,
      actions,
    );
    this.endEl.appendChild(this.endCardEl);
    this.root.appendChild(this.endEl);
  }

  private buildLoadingOverlay(): void {
    this.loadingEl = createEl('div', 'loading-overlay');

    const emblem = createEl('div', 'loading-emblem');
    emblem.append(
      createEl('div', 'loading-ring'),
      createEl('div', 'loading-logo', 'NOVA BREAKER'),
    );

    const barWrap = createEl('div', 'loading-bar-wrap');
    const meta = createEl('div', 'loading-meta');
    this.loadingLabelEl = createEl('span', '', 'LOADING 3D ARENA...');
    this.loadingPctEl = createEl('span', '', '0%');
    meta.append(this.loadingLabelEl, this.loadingPctEl);

    const track = createEl('div', 'loading-track');
    this.loadingFillEl = createEl('div', 'loading-fill');
    track.appendChild(this.loadingFillEl);

    barWrap.append(meta, track);
    this.loadingEl.append(emblem, barWrap);
    this.root.appendChild(this.loadingEl);
  }
}
