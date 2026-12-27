import type { SfxName } from './types';

const STORAGE_KEY_MUTE = 'nova_breaker_muted';

// D minor / Dorian friendly frequencies (Hz)
const NOTE = {
  D1: 36.71,
  F1: 43.65,
  G1: 49.0,
  A1: 55.0,
  Bb1: 58.27,
  C2: 65.41,
  D2: 73.42,
  E2: 82.41,
  F2: 87.31,
  G2: 98.0,
  A2: 110.0,
  Bb2: 116.54,
  C3: 130.81,
  D3: 146.83,
  E3: 164.81,
  F3: 174.61,
  G3: 196.0,
  A3: 220.0,
  Bb3: 233.08,
  C4: 261.63,
  Cs4: 277.18,
  D4: 293.66,
  E4: 329.63,
  F4: 349.23,
  G4: 392.0,
  A4: 440.0,
  Bb4: 466.16,
  C5: 523.25,
  Cs5: 554.37,
  D5: 587.33,
  E5: 659.25,
  F5: 698.46,
  G5: 783.99,
  A5: 880.0,
  Bb5: 932.33,
  C6: 1046.5,
  D6: 1174.66,
  E6: 1318.51,
  F6: 1396.91,
  G6: 1567.98,
  A6: 1760.0,
} as const;

// Ascending pentatonic crystalline chimes for XP cascades (D minor/major shimmer)
const XP_SCALE = [
  NOTE.D5,
  NOTE.F5,
  NOTE.G5,
  NOTE.A5,
  NOTE.C6,
  NOTE.D6,
  NOTE.E6,
  NOTE.F6,
  NOTE.G6,
  NOTE.A6,
];

// Chord progressions across 4 bars (1 bar = 16 sixteenth steps)
interface BarHarmony {
  bass: number;
  pad: number[];
  arp: number[];
  stab: number[];
}

const HARMONY_CALM: BarHarmony[] = [
  { bass: NOTE.D2, pad: [NOTE.D3, NOTE.F3, NOTE.A3, NOTE.E4], arp: [NOTE.D4, NOTE.A4, NOTE.F4, NOTE.E5], stab: [NOTE.D3, NOTE.F3, NOTE.A3] },
  { bass: NOTE.Bb1, pad: [NOTE.Bb2, NOTE.D3, NOTE.F3, NOTE.A3], arp: [NOTE.Bb3, NOTE.F4, NOTE.D4, NOTE.A4], stab: [NOTE.Bb2, NOTE.D3, NOTE.F3] },
  { bass: NOTE.G1, pad: [NOTE.G2, NOTE.Bb2, NOTE.D3, NOTE.A3], arp: [NOTE.G3, NOTE.D4, NOTE.Bb3, NOTE.F4], stab: [NOTE.G2, NOTE.Bb2, NOTE.D3] },
  { bass: NOTE.A1, pad: [NOTE.A2, NOTE.D3, NOTE.E3, NOTE.A3], arp: [NOTE.A3, NOTE.E4, NOTE.D4, NOTE.C5], stab: [NOTE.A2, NOTE.Cs4, NOTE.E4] },
];

const HARMONY_ACTION: BarHarmony[] = [
  { bass: NOTE.D2, pad: [NOTE.D3, NOTE.F3, NOTE.A3, NOTE.C4], arp: [NOTE.D4, NOTE.F4, NOTE.A4, NOTE.D5], stab: [NOTE.D3, NOTE.A3, NOTE.D4, NOTE.F4] },
  { bass: NOTE.Bb1, pad: [NOTE.Bb2, NOTE.D3, NOTE.F3, NOTE.C4], arp: [NOTE.Bb3, NOTE.D4, NOTE.F4, NOTE.Bb4], stab: [NOTE.Bb2, NOTE.F3, NOTE.Bb3, NOTE.D4] },
  { bass: NOTE.C2, pad: [NOTE.C3, NOTE.E3, NOTE.G3, NOTE.C4], arp: [NOTE.C4, NOTE.E4, NOTE.G4, NOTE.C5], stab: [NOTE.C3, NOTE.G3, NOTE.C4, NOTE.E4] },
  { bass: NOTE.A1, pad: [NOTE.A2, NOTE.C3, NOTE.E3, NOTE.A3], arp: [NOTE.A3, NOTE.C4, NOTE.E4, NOTE.A4], stab: [NOTE.A2, NOTE.E3, NOTE.A3, NOTE.Cs4] },
];

const HARMONY_BOSS: BarHarmony[] = [
  { bass: NOTE.D2, pad: [NOTE.D3, NOTE.F3, NOTE.A3], arp: [NOTE.D5, NOTE.A4, NOTE.F4, NOTE.D4], stab: [NOTE.D3, NOTE.F3, NOTE.A3, NOTE.D4] },
  { bass: NOTE.Bb1, pad: [NOTE.Bb2, NOTE.D3, NOTE.F3], arp: [NOTE.Bb4, NOTE.F4, NOTE.D4, NOTE.A4], stab: [NOTE.Bb2, NOTE.D3, NOTE.F3, NOTE.Bb3] },
  { bass: NOTE.G1, pad: [NOTE.G2, NOTE.Bb2, NOTE.D3], arp: [NOTE.D5, NOTE.Bb4, NOTE.G4, NOTE.F4], stab: [NOTE.G2, NOTE.Bb2, NOTE.D3, NOTE.G3] },
  { bass: NOTE.A1, pad: [NOTE.A2, NOTE.Cs4, NOTE.E4], arp: [NOTE.E5, NOTE.Cs5, NOTE.A4, NOTE.G4], stab: [NOTE.A2, NOTE.Cs4, NOTE.E4, NOTE.G4] },
];

// Surge lead motif (16 steps per bar across 4 bars; null = rest)
const SURGE_LEAD: Array<Array<number | null>> = [
  [NOTE.A5, null, null, NOTE.G5, NOTE.F5, null, NOTE.D5, null, NOTE.F5, null, NOTE.G5, null, NOTE.A5, null, null, null],
  [NOTE.Bb5, null, null, NOTE.A5, NOTE.G5, null, NOTE.F5, null, NOTE.D5, null, NOTE.F5, null, NOTE.G5, null, null, null],
  [NOTE.C6, null, null, NOTE.A5, NOTE.G5, null, NOTE.E5, null, NOTE.G5, null, NOTE.A5, null, NOTE.C6, null, null, null],
  [NOTE.D6, null, NOTE.C6, null, NOTE.A5, null, null, null, NOTE.G5, null, NOTE.F5, null, NOTE.E5, null, null, null],
];

// Per-SFX minimum cooldowns (ms) to keep dense Bullet Heaven action crisp and musical
const SFX_COOLDOWNS_MS: Record<SfxName, number> = {
  bolt: 52,
  blade_hit: 55,
  lightning: 80,
  mortar_launch: 90,
  mortar_boom: 85,
  cryo: 140,
  drone: 62,
  enemy_hit: 36,
  enemy_die: 44,
  elite_die: 120,
  xp: 36,
  levelup: 260,
  chest_open: 220,
  evolution: 500,
  dash: 110,
  player_hurt: 160,
  overdrive: 320,
  boss_warning: 600,
  boss_slam: 180,
  boss_die: 700,
  heal: 160,
  magnet: 240,
  ui_click: 35,
  ui_hover: 48,
};

const BPM_BY_INTENSITY: Record<0 | 1 | 2 | 3, number> = {
  0: 96,
  1: 122,
  2: 130,
  3: 142,
};

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

function loadMutedPreference(): boolean {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return false;
    return window.localStorage.getItem(STORAGE_KEY_MUTE) === '1';
  } catch {
    return false;
  }
}

function saveMutedPreference(muted: boolean): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(STORAGE_KEY_MUTE, muted ? '1' : '0');
  } catch {
    // Ignore storage errors (private mode, sandboxed iframes)
  }
}

export class AudioSystem {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private reverbSend: GainNode | null = null;
  private reverbNode: ConvolverNode | null = null;
  private bgmGain: GainNode | null = null;
  private bgmFilter: BiquadFilterNode | null = null;
  private preComp: DynamicsCompressorNode | null = null;
  private limiter: DynamicsCompressorNode | null = null;

  private whiteNoiseBuffer: AudioBuffer | null = null;
  private pinkNoiseBuffer: AudioBuffer | null = null;

  private muted: boolean = loadMutedPreference();
  private musicIntensity: 0 | 1 | 2 | 3 = 0;
  private musicRunning = false;
  private musicWanted = false;
  private schedulerTimer: number | null = null;
  private nextStepTime = 0;
  private stepIndex = 0;
  private barIndex = 0;
  private duckUntil = 0;

  private lastSfxTime: Map<SfxName, number> = new Map();
  private xpStep = 0;
  private lastXpAt = 0;
  private dieStreak = 0;
  private lastDieAt = 0;
  private activeSfxVoices = 0;
  private readonly maxSfxVoices = 36;

  private readonly masterTargetGain = 0.84;
  private readonly bgmTargetGains: Record<0 | 1 | 2 | 3, number> = {
    0: 0.34,
    1: 0.42,
    2: 0.48,
    3: 0.54,
  };

  /**
   * Safely creates or resumes the AudioContext on a user gesture.
   * Also starts queued music if startMusic() was called before unlock.
   */
  public unlock(): void {
    try {
      if (!this.ctx) {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) return;

        this.ctx = new AudioCtx({ latencyHint: 'interactive' });
        this.buildAudioGraph(this.ctx);
        this.buildNoiseBuffers(this.ctx);
        this.buildReverbImpulse(this.ctx);
      }

      if (this.ctx.state === 'suspended') {
        void this.ctx.resume().catch(() => {
          // Will retry on next gesture
        });
      }

      if (this.musicWanted && !this.musicRunning) {
        this.startScheduler();
      }
    } catch {
      // Gracefully remain silent if Web Audio is unavailable
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    saveMutedPreference(muted);
    if (this.ctx && this.masterGain) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setTargetAtTime(muted ? 0 : this.masterTargetGain, now, 0.025);
    }
  }

  public setMusicIntensity(level: 0 | 1 | 2 | 3): void {
    if (this.musicIntensity === level) return;
    this.musicIntensity = level;
    if (!this.ctx || !this.bgmFilter || !this.bgmGain) return;

    const now = this.ctx.currentTime;
    const cutoff = level === 0 ? 1150 : level === 1 ? 8500 : level === 2 ? 12500 : 15500;
    this.bgmFilter.frequency.cancelScheduledValues(now);
    this.bgmFilter.frequency.setTargetAtTime(cutoff, now, 0.25);

    const fullGain = this.bgmTargetGains[level];
    this.bgmGain.gain.cancelScheduledValues(now);
    if (now < this.duckUntil) {
      this.bgmGain.gain.setTargetAtTime(fullGain * 0.45, now, 0.12);
      this.bgmGain.gain.setTargetAtTime(fullGain, this.duckUntil, 0.24);
    } else {
      this.bgmGain.gain.setTargetAtTime(fullGain, now, 0.18);
    }
  }

  public startMusic(): void {
    this.musicWanted = true;
    if (!this.ctx) return;
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    if (!this.musicRunning) {
      this.startScheduler();
    }
  }

  public stopMusic(): void {
    this.musicWanted = false;
    this.musicRunning = false;
    if (this.schedulerTimer !== null) {
      window.clearInterval(this.schedulerTimer);
      this.schedulerTimer = null;
    }
    if (this.ctx && this.bgmGain) {
      const now = this.ctx.currentTime;
      this.bgmGain.gain.cancelScheduledValues(now);
      this.bgmGain.gain.setTargetAtTime(0.0001, now, 0.08);
    }
  }

  public playSfx(name: SfxName, intensity = 1): void {
    if (this.muted || !this.ctx || !this.sfxGain) return;
    if (this.ctx.state !== 'running') return;

    const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const minGap = SFX_COOLDOWNS_MS[name] ?? 40;
    const prevMs = this.lastSfxTime.get(name) ?? 0;
    if (nowMs - prevMs < minGap) return;

    // Protect mix from runaway voice pile-ups during mega waves while keeping hero events intact
    const isPriority =
      name === 'levelup' ||
      name === 'evolution' ||
      name === 'chest_open' ||
      name === 'overdrive' ||
      name === 'boss_warning' ||
      name === 'boss_die' ||
      name === 'player_hurt' ||
      name === 'ui_click';

    if (!isPriority && this.activeSfxVoices >= this.maxSfxVoices) {
      return;
    }

    this.lastSfxTime.set(name, nowMs);
    const vol = clamp(intensity, 0.25, 1.8);
    const t = this.ctx.currentTime;

    switch (name) {
      case 'bolt':
        this.sfxBolt(t, vol);
        break;
      case 'blade_hit':
        this.sfxBladeHit(t, vol);
        break;
      case 'lightning':
        this.sfxLightning(t, vol);
        break;
      case 'mortar_launch':
        this.sfxMortarLaunch(t, vol);
        break;
      case 'mortar_boom':
        this.sfxMortarBoom(t, vol);
        break;
      case 'cryo':
        this.sfxCryo(t, vol);
        break;
      case 'drone':
        this.sfxDrone(t, vol);
        break;
      case 'enemy_hit':
        this.sfxEnemyHit(t, vol);
        break;
      case 'enemy_die':
        this.sfxEnemyDie(t, vol, nowMs);
        break;
      case 'elite_die':
        this.sfxEliteDie(t, vol);
        break;
      case 'xp':
        this.sfxXp(t, vol, nowMs);
        break;
      case 'levelup':
        this.duckMusic(t, 0.85, 0.42);
        this.sfxLevelUp(t, vol);
        break;
      case 'chest_open':
        this.duckMusic(t, 0.65, 0.48);
        this.sfxChestOpen(t, vol);
        break;
      case 'evolution':
        this.duckMusic(t, 1.5, 0.3);
        this.sfxEvolution(t, vol);
        break;
      case 'dash':
        this.sfxDash(t, vol);
        break;
      case 'player_hurt':
        this.sfxPlayerHurt(t, vol);
        break;
      case 'overdrive':
        this.duckMusic(t, 0.55, 0.55);
        this.sfxOverdrive(t, vol);
        break;
      case 'boss_warning':
        this.duckMusic(t, 1.35, 0.35);
        this.sfxBossWarning(t, vol);
        break;
      case 'boss_slam':
        this.sfxBossSlam(t, vol);
        break;
      case 'boss_die':
        this.duckMusic(t, 2.0, 0.25);
        this.sfxBossDie(t, vol);
        break;
      case 'heal':
        this.sfxHeal(t, vol);
        break;
      case 'magnet':
        this.sfxMagnet(t, vol);
        break;
      case 'ui_click':
        this.sfxUiClick(t, vol);
        break;
      case 'ui_hover':
        this.sfxUiHover(t, vol);
        break;
    }
  }

  // ---------------------------------------------------------------------------
  // Audio Graph Construction
  // ---------------------------------------------------------------------------

  private buildAudioGraph(ctx: AudioContext): void {
    // Stage 1: warm glue compressor to smooth massive cascades
    this.preComp = ctx.createDynamicsCompressor();
    this.preComp.threshold.value = -16;
    this.preComp.knee.value = 18;
    this.preComp.ratio.value = 4;
    this.preComp.attack.value = 0.008;
    this.preComp.release.value = 0.14;

    // Master gain (handles mute cleanly)
    this.masterGain = ctx.createGain();
    this.masterGain.gain.value = this.muted ? 0 : this.masterTargetGain;

    // Stage 2: brickwall soft limiter so output never clips
    this.limiter = ctx.createDynamicsCompressor();
    this.limiter.threshold.value = -3.5;
    this.limiter.knee.value = 4;
    this.limiter.ratio.value = 16;
    this.limiter.attack.value = 0.002;
    this.limiter.release.value = 0.08;

    // SFX Bus
    this.sfxGain = ctx.createGain();
    this.sfxGain.gain.value = 0.78;

    // Algorithmic plate reverb send for space on bells, fanfares, and explosions
    this.reverbSend = ctx.createGain();
    this.reverbSend.gain.value = 0.24;
    this.reverbNode = ctx.createConvolver();

    // BGM Bus with dynamic lowpass filter
    this.bgmGain = ctx.createGain();
    this.bgmGain.gain.value = this.bgmTargetGains[this.musicIntensity];
    this.bgmFilter = ctx.createBiquadFilter();
    this.bgmFilter.type = 'lowpass';
    this.bgmFilter.frequency.value = this.musicIntensity === 0 ? 1150 : 8500;
    this.bgmFilter.Q.value = 0.85;

    // Wiring
    this.sfxGain.connect(this.preComp);
    this.reverbSend.connect(this.reverbNode);
    this.reverbNode.connect(this.preComp);

    this.bgmGain.connect(this.bgmFilter);
    this.bgmFilter.connect(this.preComp);

    this.preComp.connect(this.masterGain);
    this.masterGain.connect(this.limiter);
    this.limiter.connect(ctx.destination);
  }

  private buildNoiseBuffers(ctx: AudioContext): void {
    const sampleRate = ctx.sampleRate;
    const len = sampleRate * 2;

    // White noise
    const white = ctx.createBuffer(1, len, sampleRate);
    const wData = white.getChannelData(0);
    for (let i = 0; i < len; i++) {
      wData[i] = Math.random() * 2 - 1;
    }
    this.whiteNoiseBuffer = white;

    // Pink-ish noise (Paul Kellet's filter) for warmer blasts/whooshes
    const pink = ctx.createBuffer(1, len, sampleRate);
    const pData = pink.getChannelData(0);
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    let b3 = 0;
    let b4 = 0;
    let b5 = 0;
    let b6 = 0;
    for (let i = 0; i < len; i++) {
      const wn = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + wn * 0.0555179;
      b1 = 0.99332 * b1 + wn * 0.0750759;
      b2 = 0.96900 * b2 + wn * 0.1538520;
      b3 = 0.86650 * b3 + wn * 0.3104856;
      b4 = 0.55000 * b4 + wn * 0.5329522;
      b5 = -0.7616 * b5 - wn * 0.0168980;
      pData[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + wn * 0.5362) * 0.055;
      b6 = wn * 0.115926;
    }
    this.pinkNoiseBuffer = pink;
  }

  private buildReverbImpulse(ctx: AudioContext): void {
    if (!this.reverbNode) return;
    const sampleRate = ctx.sampleRate;
    const length = Math.floor(sampleRate * 1.15);
    const impulse = ctx.createBuffer(2, length, sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = impulse.getChannelData(ch);
      for (let i = 0; i < length; i++) {
        const progress = i / length;
        const env = Math.pow(1 - progress, 2.8);
        data[i] = (Math.random() * 2 - 1) * env * 0.45;
      }
    }
    this.reverbNode.buffer = impulse;
  }

  private trackVoice(node: AudioScheduledSourceNode): void {
    this.activeSfxVoices++;
    node.onended = () => {
      if (this.activeSfxVoices > 0) this.activeSfxVoices--;
      try {
        node.disconnect();
      } catch {
        // Already disconnected
      }
    };
  }

  private duckMusic(t: number, duration: number, factor: number): void {
    if (!this.ctx || !this.bgmGain) return;
    const base = this.bgmTargetGains[this.musicIntensity];
    this.duckUntil = Math.max(this.duckUntil, t + duration);
    this.bgmGain.gain.cancelScheduledValues(t);
    this.bgmGain.gain.setTargetAtTime(base * factor, t, 0.04);
    this.bgmGain.gain.setTargetAtTime(base, t + duration * 0.72, 0.24);
  }

  // ---------------------------------------------------------------------------
  // Lookahead Synthwave Music Sequencer (Zero Drift)
  // ---------------------------------------------------------------------------

  private startScheduler(): void {
    if (!this.ctx || !this.bgmGain) return;
    this.musicRunning = true;
    const now = this.ctx.currentTime;
    this.nextStepTime = now + 0.05;
    this.bgmGain.gain.cancelScheduledValues(now);
    this.bgmGain.gain.setTargetAtTime(this.bgmTargetGains[this.musicIntensity], now, 0.25);

    if (this.schedulerTimer !== null) {
      window.clearInterval(this.schedulerTimer);
    }

    const lookaheadSec = 0.12;
    this.schedulerTimer = window.setInterval(() => {
      if (!this.ctx || !this.musicRunning) return;
      if (this.ctx.state !== 'running') {
        this.nextStepTime = this.ctx.currentTime + 0.05;
        return;
      }

      // Recover cleanly if tab was backgrounded
      if (this.nextStepTime < this.ctx.currentTime - 0.15) {
        this.nextStepTime = this.ctx.currentTime + 0.03;
      }

      while (this.nextStepTime < this.ctx.currentTime + lookaheadSec) {
        this.scheduleStep(this.stepIndex, this.barIndex, this.nextStepTime);
        const bpm = BPM_BY_INTENSITY[this.musicIntensity];
        const sixteenth = 60 / bpm / 4;
        this.nextStepTime += sixteenth;
        this.stepIndex++;
        if (this.stepIndex >= 16) {
          this.stepIndex = 0;
          this.barIndex = (this.barIndex + 1) % 4;
        }
      }
    }, 25);
  }

  private scheduleStep(step: number, bar: number, t: number): void {
    const level = this.musicIntensity;
    const bpm = BPM_BY_INTENSITY[level];
    const sixteenth = 60 / bpm / 4;

    if (level === 0) {
      this.scheduleCalmStep(step, bar, t, sixteenth);
    } else if (level === 1) {
      this.scheduleActionStep(step, bar, t, sixteenth, false);
    } else if (level === 2) {
      this.scheduleActionStep(step, bar, t, sixteenth, true);
    } else {
      this.scheduleBossStep(step, bar, t, sixteenth);
    }
  }

  private scheduleCalmStep(step: number, bar: number, t: number, sixteenth: number): void {
    const h = HARMONY_CALM[bar];

    // Warm wide dark-synth pad on beat 1 of each bar
    if (step === 0) {
      const dur = sixteenth * 16 * 1.02;
      for (let i = 0; i < h.pad.length; i++) {
        this.bgmPadTone(h.pad[i], t, dur, 0.075, i % 2 === 0 ? -7 : 7);
      }
    }

    // Soft hypnotic sub pulse
    if (step === 0 || step === 8) {
      this.bgmSubPulse(h.bass, t, sixteenth * 5.5, step === 0 ? 0.24 : 0.16);
    }

    // Sparse crystalline arpeggio
    if (step === 0 || step === 3 || step === 6 || step === 10 || step === 12) {
      const arpIdx = (step + bar) % h.arp.length;
      this.bgmArpTone(h.arp[arpIdx], t, sixteenth * 3.2, 0.065, 'triangle', 2200);
    }
  }

  private scheduleActionStep(
    step: number,
    bar: number,
    t: number,
    sixteenth: number,
    isSurge: boolean
  ): void {
    const h = HARMONY_ACTION[bar];

    // 4-on-the-floor punchy kick
    if (step % 4 === 0) {
      this.bgmKick(t, isSurge ? 0.48 : 0.42, isSurge ? 168 : 150);
    } else if (isSurge && step === 14) {
      this.bgmKick(t, 0.26, 140);
    }

    // Snare / clap on 5 and 13 (+ energetic ghost hit in Surge)
    if (step === 4 || step === 12) {
      this.bgmSnare(t, isSurge ? 0.26 : 0.2, isSurge);
    } else if (isSurge && step === 15) {
      this.bgmSnare(t, 0.1, false);
    }

    // Crisp offbeat hi-hats
    if (step % 2 === 0) {
      this.bgmHat(t, step % 4 === 2 ? (isSurge ? 0.13 : 0.1) : 0.045, step % 4 === 2 ? 0.09 : 0.032);
    } else if (isSurge) {
      this.bgmHat(t, 0.042, 0.025);
    }

    // Rolling synthwave bassline (ducked off the kick slightly)
    const isKickStep = step % 4 === 0;
    const oct = isSurge && (step % 2 === 1) ? 2 : 1;
    const bassFreq = h.bass * oct;
    const bassGain = isKickStep ? 0.13 : isSurge ? 0.22 : 0.19;
    this.bgmBass(bassFreq, t, sixteenth * 0.88, bassGain, isSurge ? 1450 : 950);

    // Sparkling arpeggio
    if (step % 2 === 0 || isSurge) {
      const idx = (step + bar) % h.arp.length;
      const mult = isSurge && step % 4 === 3 ? 2 : 1;
      this.bgmArpTone(
        h.arp[idx] * mult,
        t,
        sixteenth * (isSurge ? 0.95 : 1.35),
        isSurge ? 0.068 : 0.055,
        isSurge ? 'sawtooth' : 'triangle',
        isSurge ? 4400 : 2800
      );
    }

    // Light pad glue in Action, soaring lead motif in Eclipse Surge
    if (step === 0 && !isSurge) {
      const dur = sixteenth * 16;
      for (let i = 0; i < 3; i++) {
        this.bgmPadTone(h.pad[i], t, dur, 0.045, i === 1 ? 6 : -6);
      }
    }

    if (isSurge) {
      const leadNote = SURGE_LEAD[bar][step];
      if (leadNote !== null) {
        this.bgmLead(leadNote, t, sixteenth * 2.2, 0.088);
      }
    }
  }

  private scheduleBossStep(step: number, bar: number, t: number, sixteenth: number): void {
    const h = HARMONY_BOSS[bar];

    // Aggressive double-kick groove
    const kickHeavy = step === 0 || step === 4 || step === 8 || step === 12;
    const kickDouble = step === 2 || step === 6 || step === 10 || step === 14 || step === 15;
    if (kickHeavy) {
      this.bgmKick(t, 0.52, 180);
    } else if (kickDouble) {
      this.bgmKick(t, step === 15 ? 0.34 : 0.28, 155);
    }

    // Thunderous snare on 4/12
    if (step === 4 || step === 12) {
      this.bgmSnare(t, 0.3, true);
    }

    // Urgent 16th hi-hats
    this.bgmHat(t, step % 4 === 2 ? 0.14 : step % 2 === 0 ? 0.065 : 0.04, step % 4 === 2 ? 0.075 : 0.025);

    // Ominous pulsing octave bass
    const bassFreq = step % 2 === 0 ? h.bass : h.bass * 2;
    this.bgmBass(bassFreq, t, sixteenth * 0.82, 0.22, 1750);

    // Dramatic minor-key brassy synth stabs
    if (step === 0 || step === 6 || step === 12) {
      const stabDur = step === 0 ? sixteenth * 4.2 : sixteenth * 2.4;
      this.bgmBrassStab(h.stab, t, stabDur, step === 0 ? 0.105 : 0.078);
    }

    // Urgent high arpeggio
    const arpNote = h.arp[step % h.arp.length] * (step >= 8 ? 2 : 1);
    this.bgmArpTone(arpNote, t, sixteenth * 0.72, 0.056, 'sawtooth', 5200);
  }

  // --- BGM Synth Voices ---

  private bgmKick(t: number, gainPeak: number, startFreq: number): void {
    if (!this.ctx || !this.bgmGain) return;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(startFreq, t);
    osc.frequency.exponentialRampToValueAtTime(42, t + 0.12);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gainPeak, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
    osc.connect(g);
    g.connect(this.bgmGain);
    osc.start(t);
    osc.stop(t + 0.24);
  }

  private bgmSnare(t: number, gainPeak: number, layered: boolean): void {
    if (!this.ctx || !this.bgmGain || !this.whiteNoiseBuffer) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.whiteNoiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = layered ? 1900 : 1600;
    filter.Q.value = 1.1;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(gainPeak, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + (layered ? 0.16 : 0.12));
    src.connect(filter);
    filter.connect(g);
    g.connect(this.bgmGain);
    src.start(t);
    src.stop(t + 0.18);

    // Body snap
    const osc = this.ctx.createOscillator();
    const og = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(210, t);
    osc.frequency.exponentialRampToValueAtTime(88, t + 0.08);
    og.gain.setValueAtTime(gainPeak * 0.65, t);
    og.gain.exponentialRampToValueAtTime(0.0001, t + 0.09);
    osc.connect(og);
    og.connect(this.bgmGain);
    osc.start(t);
    osc.stop(t + 0.1);
  }

  private bgmHat(t: number, gainPeak: number, dur: number): void {
    if (!this.ctx || !this.bgmGain || !this.whiteNoiseBuffer) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.whiteNoiseBuffer;
    const hp = this.ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 7400;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(gainPeak, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(hp);
    hp.connect(g);
    g.connect(this.bgmGain);
    src.start(t);
    src.stop(t + dur + 0.02);
  }

  private bgmBass(freq: number, t: number, dur: number, gainPeak: number, cutoff: number): void {
    if (!this.ctx || !this.bgmGain) return;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const g = this.ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(freq, t);

    filter.type = 'lowpass';
    filter.Q.value = 3.2;
    filter.frequency.setValueAtTime(cutoff, t);
    filter.frequency.exponentialRampToValueAtTime(Math.max(160, freq * 2.5), t + dur);

    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gainPeak, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);

    osc.connect(filter);
    filter.connect(g);
    g.connect(this.bgmGain);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  private bgmSubPulse(freq: number, t: number, dur: number, gainPeak: number): void {
    if (!this.ctx || !this.bgmGain) return;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gainPeak, t + 0.05);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g);
    g.connect(this.bgmGain);
    osc.start(t);
    osc.stop(t + dur + 0.03);
  }

  private bgmPadTone(freq: number, t: number, dur: number, gainPeak: number, detuneCents: number): void {
    if (!this.ctx || !this.bgmGain) return;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(freq, t);
    osc.detune.value = detuneCents;

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(900, t);
    filter.frequency.linearRampToValueAtTime(1450, t + dur * 0.5);
    filter.frequency.linearRampToValueAtTime(780, t + dur);

    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gainPeak, t + dur * 0.22);
    g.gain.linearRampToValueAtTime(gainPeak * 0.72, t + dur * 0.78);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);

    osc.connect(filter);
    filter.connect(g);
    g.connect(this.bgmGain);
    osc.start(t);
    osc.stop(t + dur + 0.04);
  }

  private bgmArpTone(
    freq: number,
    t: number,
    dur: number,
    gainPeak: number,
    type: OscillatorType,
    cutoff: number
  ): void {
    if (!this.ctx || !this.bgmGain) return;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const g = this.ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(cutoff, t);
    filter.frequency.exponentialRampToValueAtTime(600, t + dur);

    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gainPeak, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);

    osc.connect(filter);
    filter.connect(g);
    g.connect(this.bgmGain);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  private bgmLead(freq: number, t: number, dur: number, gainPeak: number): void {
    if (!this.ctx || !this.bgmGain) return;
    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const g = this.ctx.createGain();

    osc1.type = 'sawtooth';
    osc2.type = 'square';
    osc1.frequency.setValueAtTime(freq, t);
    osc2.frequency.setValueAtTime(freq, t);
    osc2.detune.value = 8;

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(4800, t);
    filter.frequency.exponentialRampToValueAtTime(1600, t + dur);
    filter.Q.value = 1.6;

    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gainPeak, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);

    osc1.connect(filter);
    osc2.connect(filter);
    filter.connect(g);
    g.connect(this.bgmGain);
    osc1.start(t);
    osc2.start(t);
    osc1.stop(t + dur + 0.03);
    osc2.stop(t + dur + 0.03);
  }

  private bgmBrassStab(notes: number[], t: number, dur: number, gainPerNote: number): void {
    if (!this.ctx || !this.bgmGain) return;
    const filter = this.ctx.createBiquadFilter();
    const g = this.ctx.createGain();

    filter.type = 'lowpass';
    filter.Q.value = 2.1;
    filter.frequency.setValueAtTime(340, t);
    filter.frequency.exponentialRampToValueAtTime(3600, t + 0.04);
    filter.frequency.exponentialRampToValueAtTime(620, t + dur);

    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gainPerNote, t + 0.016);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);

    filter.connect(g);
    g.connect(this.bgmGain);

    for (let i = 0; i < notes.length; i++) {
      const osc = this.ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(notes[i], t);
      osc.detune.value = (i - 1) * 9;
      osc.connect(filter);
      osc.start(t);
      osc.stop(t + dur + 0.03);
    }
  }

  // ---------------------------------------------------------------------------
  // Procedural SFX Library (All 24 SfxName entries)
  // ---------------------------------------------------------------------------

  private sfxBolt(t: number, vol: number): void {
    if (!this.ctx || !this.sfxGain) return;
    const jitter = 0.94 + Math.random() * 0.12;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(980 * jitter, t);
    osc.frequency.exponentialRampToValueAtTime(220 * jitter, t + 0.085);

    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.15 * vol, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.095);

    osc.connect(g);
    g.connect(this.sfxGain);
    this.trackVoice(osc);
    osc.start(t);
    osc.stop(t + 0.11);

    // Subtle crisp harmonic transient
    const hi = this.ctx.createOscillator();
    const hg = this.ctx.createGain();
    hi.type = 'sine';
    hi.frequency.setValueAtTime(1960 * jitter, t);
    hi.frequency.exponentialRampToValueAtTime(640 * jitter, t + 0.04);
    hg.gain.setValueAtTime(0.06 * vol, t);
    hg.gain.exponentialRampToValueAtTime(0.0001, t + 0.045);
    hi.connect(hg);
    hg.connect(this.sfxGain);
    this.trackVoice(hi);
    hi.start(t);
    hi.stop(t + 0.055);
  }

  private sfxBladeHit(t: number, vol: number): void {
    if (!this.ctx || !this.sfxGain) return;
    const jitter = 0.93 + Math.random() * 0.14;

    // Metallic energetic ring
    const osc = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const bp = this.ctx.createBiquadFilter();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc2.type = 'square';
    osc.frequency.setValueAtTime(720 * jitter, t);
    osc.frequency.exponentialRampToValueAtTime(340 * jitter, t + 0.11);
    osc2.frequency.setValueAtTime(1480 * jitter, t);
    osc2.frequency.exponentialRampToValueAtTime(520 * jitter, t + 0.09);

    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(2200 * jitter, t);
    bp.Q.value = 2.4;

    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.16 * vol, t + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);

    osc.connect(bp);
    osc2.connect(bp);
    bp.connect(g);
    g.connect(this.sfxGain);
    this.trackVoice(osc);
    this.trackVoice(osc2);
    osc.start(t);
    osc2.start(t);
    osc.stop(t + 0.13);
    osc2.stop(t + 0.13);
  }

  private sfxLightning(t: number, vol: number): void {
    if (!this.ctx || !this.sfxGain) return;
    // Filtered crackle noise
    if (this.whiteNoiseBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.whiteNoiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(3800, t);
      bp.frequency.exponentialRampToValueAtTime(900, t + 0.14);
      bp.Q.value = 1.6;
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.24 * vol, t);
      ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.15);
      src.connect(bp);
      bp.connect(ng);
      ng.connect(this.sfxGain);
      if (this.reverbSend) ng.connect(this.reverbSend);
      this.trackVoice(src);
      src.start(t);
      src.stop(t + 0.16);
    }

    // High electric chirp
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(2800 + Math.random() * 600, t);
    osc.frequency.exponentialRampToValueAtTime(420, t + 0.08);
    g.gain.setValueAtTime(0.11 * vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.09);
    osc.connect(g);
    g.connect(this.sfxGain);
    this.trackVoice(osc);
    osc.start(t);
    osc.stop(t + 0.1);
  }

  private sfxMortarLaunch(t: number, vol: number): void {
    if (!this.ctx || !this.sfxGain) return;
    // Low ascending thump
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(88, t);
    osc.frequency.exponentialRampToValueAtTime(240, t + 0.12);
    osc.frequency.exponentialRampToValueAtTime(110, t + 0.24);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.24 * vol, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.26);
    osc.connect(g);
    g.connect(this.sfxGain);
    this.trackVoice(osc);
    osc.start(t);
    osc.stop(t + 0.28);

    // Ascending air whoosh
    if (this.pinkNoiseBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.pinkNoiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(280, t);
      bp.frequency.exponentialRampToValueAtTime(1200, t + 0.18);
      bp.Q.value = 1.4;
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.0001, t);
      ng.gain.linearRampToValueAtTime(0.22 * vol, t + 0.04);
      ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.24);
      src.connect(bp);
      bp.connect(ng);
      ng.connect(this.sfxGain);
      this.trackVoice(src);
      src.start(t);
      src.stop(t + 0.26);
    }
  }

  private sfxMortarBoom(t: number, vol: number): void {
    if (!this.ctx || !this.sfxGain) return;
    // Deep sub-bass punch
    const sub = this.ctx.createOscillator();
    const sg = this.ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(145, t);
    sub.frequency.exponentialRampToValueAtTime(34, t + 0.34);
    sg.gain.setValueAtTime(0.0001, t);
    sg.gain.linearRampToValueAtTime(0.42 * vol, t + 0.008);
    sg.gain.exponentialRampToValueAtTime(0.0001, t + 0.42);
    sub.connect(sg);
    sg.connect(this.sfxGain);
    this.trackVoice(sub);
    sub.start(t);
    sub.stop(t + 0.44);

    // Lowpass explosion noise
    if (this.pinkNoiseBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.pinkNoiseBuffer;
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(1900, t);
      lp.frequency.exponentialRampToValueAtTime(160, t + 0.45);
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.44 * vol, t);
      ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.48);
      src.connect(lp);
      lp.connect(ng);
      ng.connect(this.sfxGain);
      if (this.reverbSend) ng.connect(this.reverbSend);
      this.trackVoice(src);
      src.start(t);
      src.stop(t + 0.5);
    }
  }

  private sfxCryo(t: number, vol: number): void {
    if (!this.ctx || !this.sfxGain) return;
    // Shimmering glassy bell chord
    const freqs = [NOTE.G5, NOTE.D6, NOTE.A6];
    for (let i = 0; i < freqs.length; i++) {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freqs[i] * (0.98 + Math.random() * 0.04), t + i * 0.015);
      g.gain.setValueAtTime(0.0001, t + i * 0.015);
      g.gain.linearRampToValueAtTime((0.1 - i * 0.022) * vol, t + i * 0.015 + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.36 + i * 0.05);
      osc.connect(g);
      g.connect(this.sfxGain);
      if (this.reverbSend) g.connect(this.reverbSend);
      this.trackVoice(osc);
      osc.start(t + i * 0.015);
      osc.stop(t + 0.44 + i * 0.05);
    }

    // Sweeping icy shimmer filter
    if (this.whiteNoiseBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.whiteNoiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1800, t);
      bp.frequency.exponentialRampToValueAtTime(7500, t + 0.25);
      bp.Q.value = 3.2;
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.11 * vol, t);
      ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.28);
      src.connect(bp);
      bp.connect(ng);
      ng.connect(this.sfxGain);
      this.trackVoice(src);
      src.start(t);
      src.stop(t + 0.3);
    }
  }

  private sfxDrone(t: number, vol: number): void {
    if (!this.ctx || !this.sfxGain) return;
    const jitter = 0.95 + Math.random() * 0.1;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(1650 * jitter, t);
    osc.frequency.exponentialRampToValueAtTime(680 * jitter, t + 0.048);

    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 3600;

    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.075 * vol, t + 0.003);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.052);

    osc.connect(lp);
    lp.connect(g);
    g.connect(this.sfxGain);
    this.trackVoice(osc);
    osc.start(t);
    osc.stop(t + 0.06);
  }

  private sfxEnemyHit(t: number, vol: number): void {
    if (!this.ctx || !this.sfxGain) return;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    const base = 180 + Math.random() * 55;
    osc.frequency.setValueAtTime(base, t);
    osc.frequency.exponentialRampToValueAtTime(75, t + 0.045);
    g.gain.setValueAtTime(0.11 * vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
    osc.connect(g);
    g.connect(this.sfxGain);
    this.trackVoice(osc);
    osc.start(t);
    osc.stop(t + 0.06);
  }

  private sfxEnemyDie(t: number, vol: number, nowMs: number): void {
    if (!this.ctx || !this.sfxGain) return;
    if (nowMs - this.lastDieAt < 380) {
      this.dieStreak = Math.min(this.dieStreak + 1, 14);
    } else {
      this.dieStreak = 0;
    }
    this.lastDieAt = nowMs;

    const pitchMult = Math.pow(1.045, this.dieStreak);

    // Satisfying pop/crunch
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(240 * pitchMult, t);
    osc.frequency.exponentialRampToValueAtTime(72 * pitchMult, t + 0.09);

    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(1400 * pitchMult, t);
    lp.frequency.exponentialRampToValueAtTime(280, t + 0.095);

    g.gain.setValueAtTime(0.15 * vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.11);
    osc.connect(lp);
    lp.connect(g);
    g.connect(this.sfxGain);
    this.trackVoice(osc);
    osc.start(t);
    osc.stop(t + 0.12);

    // Micro burst noise
    if (this.whiteNoiseBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.whiteNoiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 1200 * Math.min(pitchMult, 1.8);
      bp.Q.value = 1.4;
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.08 * vol, t);
      ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.065);
      src.connect(bp);
      bp.connect(ng);
      ng.connect(this.sfxGain);
      this.trackVoice(src);
      src.start(t);
      src.stop(t + 0.075);
    }
  }

  private sfxEliteDie(t: number, vol: number): void {
    if (!this.ctx || !this.sfxGain) return;
    // Layered burst + sub punch
    this.sfxMortarBoom(t, vol * 0.72);

    // Victorious bright crystalline chime
    const notes = [NOTE.D5, NOTE.A5, NOTE.D6];
    for (let i = 0; i < notes.length; i++) {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      const st = t + 0.03 + i * 0.045;
      osc.frequency.setValueAtTime(notes[i], st);
      g.gain.setValueAtTime(0.0001, st);
      g.gain.linearRampToValueAtTime(0.15 * vol, st + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, st + 0.36);
      osc.connect(g);
      g.connect(this.sfxGain);
      if (this.reverbSend) g.connect(this.reverbSend);
      this.trackVoice(osc);
      osc.start(st);
      osc.stop(st + 0.38);
    }
  }

  private sfxXp(t: number, vol: number, nowMs: number): void {
    if (!this.ctx || !this.sfxGain) return;
    if (nowMs - this.lastXpAt > 850) {
      this.xpStep = 0;
    } else {
      this.xpStep = (this.xpStep + 1) % XP_SCALE.length;
    }
    this.lastXpAt = nowMs;

    const freq = XP_SCALE[this.xpStep];
    const osc = this.ctx.createOscillator();
    const shimmer = this.ctx.createOscillator();
    const g = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, t);
    shimmer.type = 'triangle';
    shimmer.frequency.setValueAtTime(freq * 2, t);

    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.125 * vol, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);

    const sg = this.ctx.createGain();
    sg.gain.value = 0.24;

    osc.connect(g);
    shimmer.connect(sg);
    sg.connect(g);
    g.connect(this.sfxGain);
    if (this.reverbSend) g.connect(this.reverbSend);

    this.trackVoice(osc);
    this.trackVoice(shimmer);
    osc.start(t);
    shimmer.start(t);
    osc.stop(t + 0.24);
    shimmer.stop(t + 0.24);
  }

  private sfxLevelUp(t: number, vol: number): void {
    if (!this.ctx || !this.sfxGain) return;
    // Uplifting sci-fi D major-9th arpeggiated fanfare: D4 F#4 A4 C#5 E5
    const chord = [293.66, 369.99, 440.0, 554.37, 659.25, 880.0];
    for (let i = 0; i < chord.length; i++) {
      const st = t + i * 0.048;
      const osc = this.ctx.createOscillator();
      const osc2 = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      const lp = this.ctx.createBiquadFilter();

      osc.type = 'triangle';
      osc2.type = 'sawtooth';
      osc.frequency.setValueAtTime(chord[i], st);
      osc2.frequency.setValueAtTime(chord[i], st);
      osc2.detune.value = 6;

      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(3400, st);
      lp.frequency.exponentialRampToValueAtTime(1200, st + 0.65);

      g.gain.setValueAtTime(0.0001, st);
      g.gain.linearRampToValueAtTime(0.145 * vol, st + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, st + 0.72);

      osc.connect(lp);
      osc2.connect(lp);
      lp.connect(g);
      g.connect(this.sfxGain);
      if (this.reverbSend) g.connect(this.reverbSend);

      this.trackVoice(osc);
      this.trackVoice(osc2);
      osc.start(st);
      osc2.start(st);
      osc.stop(st + 0.76);
      osc2.stop(st + 0.76);
    }
  }

  private sfxChestOpen(t: number, vol: number): void {
    if (!this.ctx || !this.sfxGain) return;
    // Sparkling roulette chime cascade
    const notes = [NOTE.D5, NOTE.F5, NOTE.A5, NOTE.C6, NOTE.D6, NOTE.F6, NOTE.A6];
    for (let i = 0; i < notes.length; i++) {
      const st = t + i * 0.055;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = i % 2 === 0 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(notes[i], st);
      g.gain.setValueAtTime(0.0001, st);
      g.gain.linearRampToValueAtTime(0.14 * vol, st + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, st + 0.42);
      osc.connect(g);
      g.connect(this.sfxGain);
      if (this.reverbSend) g.connect(this.reverbSend);
      this.trackVoice(osc);
      osc.start(st);
      osc.stop(st + 0.45);
    }
  }

  private sfxEvolution(t: number, vol: number): void {
    if (!this.ctx || !this.sfxGain) return;
    // Massive dramatic rising synth swell
    const swellOsc = this.ctx.createOscillator();
    const swellOsc2 = this.ctx.createOscillator();
    const swellFilter = this.ctx.createBiquadFilter();
    const sg = this.ctx.createGain();

    swellOsc.type = 'sawtooth';
    swellOsc2.type = 'sawtooth';
    swellOsc.frequency.setValueAtTime(NOTE.D2, t);
    swellOsc.frequency.exponentialRampToValueAtTime(NOTE.D4, t + 0.55);
    swellOsc2.frequency.setValueAtTime(NOTE.A2, t);
    swellOsc2.frequency.exponentialRampToValueAtTime(NOTE.A4, t + 0.55);
    swellOsc2.detune.value = 10;

    swellFilter.type = 'lowpass';
    swellFilter.frequency.setValueAtTime(300, t);
    swellFilter.frequency.exponentialRampToValueAtTime(6500, t + 0.55);

    sg.gain.setValueAtTime(0.0001, t);
    sg.gain.linearRampToValueAtTime(0.24 * vol, t + 0.5);
    sg.gain.exponentialRampToValueAtTime(0.0001, t + 0.65);

    swellOsc.connect(swellFilter);
    swellOsc2.connect(swellFilter);
    swellFilter.connect(sg);
    sg.connect(this.sfxGain);
    this.trackVoice(swellOsc);
    this.trackVoice(swellOsc2);
    swellOsc.start(t);
    swellOsc2.start(t);
    swellOsc.stop(t + 0.68);
    swellOsc2.stop(t + 0.68);

    // Sub impact + victorious radiant chord hit at peak
    const hitT = t + 0.52;
    const sub = this.ctx.createOscillator();
    const subG = this.ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(140, hitT);
    sub.frequency.exponentialRampToValueAtTime(36, hitT + 0.6);
    subG.gain.setValueAtTime(0.42 * vol, hitT);
    subG.gain.exponentialRampToValueAtTime(0.0001, hitT + 0.7);
    sub.connect(subG);
    subG.connect(this.sfxGain);
    this.trackVoice(sub);
    sub.start(hitT);
    sub.stop(hitT + 0.72);

    const chord = [NOTE.D4, 369.99, NOTE.A4, NOTE.D5, 739.99, NOTE.A5]; // Radiant D major
    for (let i = 0; i < chord.length; i++) {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = i < 3 ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime(chord[i], hitT);
      osc.detune.value = (i - 2.5) * 4;
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(4800, hitT);
      lp.frequency.exponentialRampToValueAtTime(1100, hitT + 1.1);

      g.gain.setValueAtTime(0.0001, hitT);
      g.gain.linearRampToValueAtTime(0.11 * vol, hitT + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, hitT + 1.25);

      osc.connect(lp);
      lp.connect(g);
      g.connect(this.sfxGain);
      if (this.reverbSend) g.connect(this.reverbSend);
      this.trackVoice(osc);
      osc.start(hitT);
      osc.stop(hitT + 1.3);
    }
  }

  private sfxDash(t: number, vol: number): void {
    if (!this.ctx || !this.sfxGain || !this.pinkNoiseBuffer) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.pinkNoiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(2800, t);
    bp.frequency.exponentialRampToValueAtTime(480, t + 0.16);
    bp.Q.value = 1.8;

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.32 * vol, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);

    src.connect(bp);
    bp.connect(g);
    g.connect(this.sfxGain);
    this.trackVoice(src);
    src.start(t);
    src.stop(t + 0.2);
  }

  private sfxPlayerHurt(t: number, vol: number): void {
    if (!this.ctx || !this.sfxGain) return;
    // Crunchy low alert thud
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(160, t);
    osc.frequency.exponentialRampToValueAtTime(46, t + 0.2);

    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(620, t);
    lp.frequency.exponentialRampToValueAtTime(140, t + 0.22);

    g.gain.setValueAtTime(0.34 * vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.24);
    osc.connect(lp);
    lp.connect(g);
    g.connect(this.sfxGain);
    this.trackVoice(osc);
    osc.start(t);
    osc.stop(t + 0.26);

    if (this.whiteNoiseBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.whiteNoiseBuffer;
      const nlp = this.ctx.createBiquadFilter();
      nlp.type = 'lowpass';
      nlp.frequency.value = 1100;
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.2 * vol, t);
      ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.11);
      src.connect(nlp);
      nlp.connect(ng);
      ng.connect(this.sfxGain);
      this.trackVoice(src);
      src.start(t);
      src.stop(t + 0.13);
    }
  }

  private sfxOverdrive(t: number, vol: number): void {
    if (!this.ctx || !this.sfxGain) return;
    // Sub drop
    const sub = this.ctx.createOscillator();
    const sg = this.ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(190, t);
    sub.frequency.exponentialRampToValueAtTime(36, t + 0.52);
    sg.gain.setValueAtTime(0.42 * vol, t);
    sg.gain.exponentialRampToValueAtTime(0.0001, t + 0.58);
    sub.connect(sg);
    sg.connect(this.sfxGain);
    this.trackVoice(sub);
    sub.start(t);
    sub.stop(t + 0.6);

    // Blazing power-up chord
    const chord = [NOTE.D4, NOTE.A4, NOTE.D5, NOTE.F5, NOTE.A5];
    for (let i = 0; i < chord.length; i++) {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(chord[i] * 0.98, t);
      osc.frequency.linearRampToValueAtTime(chord[i], t + 0.08);
      osc.detune.value = (i - 2) * 7;

      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(900, t);
      lp.frequency.exponentialRampToValueAtTime(5200, t + 0.09);
      lp.frequency.exponentialRampToValueAtTime(950, t + 0.65);

      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.11 * vol, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.72);

      osc.connect(lp);
      lp.connect(g);
      g.connect(this.sfxGain);
      if (this.reverbSend) g.connect(this.reverbSend);
      this.trackVoice(osc);
      osc.start(t);
      osc.stop(t + 0.75);
    }
  }

  private sfxBossWarning(t: number, vol: number): void {
    if (!this.ctx || !this.sfxGain) return;
    // Iconic cinematic twin-pulse sci-fi horn/siren
    for (let p = 0; p < 2; p++) {
      const st = t + p * 0.56;
      const freqs = [NOTE.D2, NOTE.A2, NOTE.D3, NOTE.F3];
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.Q.value = 2.6;
      lp.frequency.setValueAtTime(280, st);
      lp.frequency.exponentialRampToValueAtTime(2400, st + 0.14);
      lp.frequency.exponentialRampToValueAtTime(460, st + 0.5);

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, st);
      g.gain.linearRampToValueAtTime(0.14 * vol, st + 0.06);
      g.gain.setValueAtTime(0.12 * vol, st + 0.34);
      g.gain.exponentialRampToValueAtTime(0.0001, st + 0.54);

      lp.connect(g);
      g.connect(this.sfxGain);
      if (this.reverbSend) g.connect(this.reverbSend);

      for (let i = 0; i < freqs.length; i++) {
        const osc = this.ctx.createOscillator();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(freqs[i], st);
        osc.detune.value = (i - 1.5) * 9;
        osc.connect(lp);
        this.trackVoice(osc);
        osc.start(st);
        osc.stop(st + 0.56);
      }
    }
  }

  private sfxBossSlam(t: number, vol: number): void {
    if (!this.ctx || !this.sfxGain) return;
    // Colossal bass impact
    const sub = this.ctx.createOscillator();
    const sg = this.ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(125, t);
    sub.frequency.exponentialRampToValueAtTime(26, t + 0.55);
    sg.gain.setValueAtTime(0.5 * vol, t);
    sg.gain.exponentialRampToValueAtTime(0.0001, t + 0.65);
    sub.connect(sg);
    sg.connect(this.sfxGain);
    this.trackVoice(sub);
    sub.start(t);
    sub.stop(t + 0.68);

    if (this.pinkNoiseBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.pinkNoiseBuffer;
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(1400, t);
      lp.frequency.exponentialRampToValueAtTime(95, t + 0.65);
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.46 * vol, t);
      ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.72);
      src.connect(lp);
      lp.connect(ng);
      ng.connect(this.sfxGain);
      if (this.reverbSend) ng.connect(this.reverbSend);
      this.trackVoice(src);
      src.start(t);
      src.stop(t + 0.75);
    }
  }

  private sfxBossDie(t: number, vol: number): void {
    if (!this.ctx || !this.sfxGain) return;
    // Multi-stage thunderous explosions
    this.sfxBossSlam(t, vol * 0.9);
    this.sfxMortarBoom(t + 0.24, vol * 0.85);
    this.sfxBossSlam(t + 0.5, vol * 1.0);

    // Victory brass hit
    const vT = t + 0.54;
    const chord = [NOTE.D3, NOTE.A3, NOTE.D4, 369.99, NOTE.A4, NOTE.D5];
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(600, vT);
    lp.frequency.exponentialRampToValueAtTime(4800, vT + 0.12);
    lp.frequency.exponentialRampToValueAtTime(1400, vT + 1.5);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, vT);
    g.gain.linearRampToValueAtTime(0.11 * vol, vT + 0.05);
    g.gain.exponentialRampToValueAtTime(0.0001, vT + 1.75);

    lp.connect(g);
    g.connect(this.sfxGain);
    if (this.reverbSend) g.connect(this.reverbSend);

    for (let i = 0; i < chord.length; i++) {
      const osc = this.ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(chord[i], vT);
      osc.detune.value = (i - 2.5) * 6;
      osc.connect(lp);
      this.trackVoice(osc);
      osc.start(vT);
      osc.stop(vT + 1.8);
    }
  }

  private sfxHeal(t: number, vol: number): void {
    if (!this.ctx || !this.sfxGain) return;
    const notes = [NOTE.F4, NOTE.A4, NOTE.C5, NOTE.F5];
    for (let i = 0; i < notes.length; i++) {
      const st = t + i * 0.055;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(notes[i], st);
      g.gain.setValueAtTime(0.0001, st);
      g.gain.linearRampToValueAtTime(0.13 * vol, st + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, st + 0.34);
      osc.connect(g);
      g.connect(this.sfxGain);
      if (this.reverbSend) g.connect(this.reverbSend);
      this.trackVoice(osc);
      osc.start(st);
      osc.stop(st + 0.36);
    }
  }

  private sfxMagnet(t: number, vol: number): void {
    if (!this.ctx || !this.sfxGain) return;
    // Sweeping shimmering suction chord
    const notes = [NOTE.D4, NOTE.A4, NOTE.D5, NOTE.G5];
    for (let i = 0; i < notes.length; i++) {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(notes[i] * 0.65, t);
      osc.frequency.exponentialRampToValueAtTime(notes[i] * 1.4, t + 0.42);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.085 * vol, t + 0.14);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.48);
      osc.connect(g);
      g.connect(this.sfxGain);
      if (this.reverbSend) g.connect(this.reverbSend);
      this.trackVoice(osc);
      osc.start(t);
      osc.stop(t + 0.5);
    }
  }

  private sfxUiClick(t: number, vol: number): void {
    if (!this.ctx || !this.sfxGain) return;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1120, t);
    osc.frequency.exponentialRampToValueAtTime(480, t + 0.04);
    g.gain.setValueAtTime(0.14 * vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
    osc.connect(g);
    g.connect(this.sfxGain);
    this.trackVoice(osc);
    osc.start(t);
    osc.stop(t + 0.06);
  }

  private sfxUiHover(t: number, vol: number): void {
    if (!this.ctx || !this.sfxGain) return;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(840, t);
    osc.frequency.exponentialRampToValueAtTime(1040, t + 0.025);
    g.gain.setValueAtTime(0.055 * vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.032);
    osc.connect(g);
    g.connect(this.sfxGain);
    this.trackVoice(osc);
    osc.start(t);
    osc.stop(t + 0.04);
  }
}
