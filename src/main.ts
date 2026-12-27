import { AssetLibrary } from './game/assets';
import { AudioSystem } from './game/audio';
import { GameEngine } from './game/engine';
import { GameSimulation } from './game/simulation';
import { createInitialState } from './game/state';
import type { GamePhase, InputState } from './game/types';
import { HudController } from './ui/hud';

function bootstrap(): void {
  const canvas = document.getElementById('game-canvas') as HTMLCanvasElement | null;
  const hudRoot = document.getElementById('hud-root') as HTMLElement | null;

  if (!canvas || !hudRoot) {
    throw new Error('Missing #game-canvas or #hud-root in index.html');
  }

  const assets = new AssetLibrary();
  const engine = new GameEngine(canvas, assets);
  const audio = new AudioSystem();
  const state = createInitialState();
  state.stats.muted = audio.isMuted();

  const input: InputState = {
    up: false,
    down: false,
    left: false,
    right: false,
    dashPressed: false,
    joyX: 0,
    joyZ: 0,
    joyActive: false,
  };

  let hud: HudController;

  const sim = new GameSimulation(state, {
    onSfx: (name, intensity) => {
      audio.playSfx(name, intensity);
    },
    onHitParticles: (x, y, z, color, count, speed) => {
      engine.spawnParticles(x, y, z, color, count, speed);
    },
    onShockwave: (x, z, maxRadius, color, duration) => {
      engine.spawnShockwave(x, z, maxRadius, color, duration);
    },
    onLightning: (points, color) => {
      engine.spawnLightning(points, color);
    },
    onScreenShake: (amount) => {
      engine.addScreenShake(amount);
    },
    onFovKick: (amount) => {
      engine.addFovKick(amount);
    },
    onBanner: (banner) => {
      state.banner = { ...banner, timer: banner.duration };
    },
    onMusicIntensity: (level) => {
      audio.setMusicIntensity(level);
    },
    onPhaseChange: (phase: GamePhase) => {
      if (phase === 'title' || phase === 'paused') {
        audio.setMusicIntensity(0);
      } else if (phase === 'playing') {
        if (state.boss) {
          audio.setMusicIntensity(3);
        } else if (state.eclipseTimer > 0) {
          audio.setMusicIntensity(2);
        } else {
          audio.setMusicIntensity(1);
        }
      } else if (phase === 'gameover') {
        audio.setMusicIntensity(0);
      }
    },
  });

  const handleStart = (): void => {
    audio.unlock();
    audio.startMusic();
    audio.playSfx('ui_click');
    engine.resetFx();
    sim.startRun();
    audio.setMusicIntensity(1);
  };

  const handleRestart = (): void => {
    audio.unlock();
    audio.startMusic();
    audio.playSfx('ui_click');
    engine.resetFx();
    sim.startRun();
    audio.setMusicIntensity(1);
  };

  const handleToggleMute = (): void => {
    audio.unlock();
    const next = !audio.isMuted();
    audio.setMuted(next);
    state.stats.muted = next;
    if (!next) {
      audio.startMusic();
      audio.playSfx('ui_click');
    }
  };

  const handleToggleCleanHud = (): void => {
    audio.unlock();
    state.stats.cleanHud = !state.stats.cleanHud;
    audio.playSfx('ui_click', 0.8);
  };

  const handleTogglePause = (): void => {
    audio.unlock();
    if (state.phase === 'playing' || state.phase === 'paused') {
      sim.togglePause();
      audio.playSfx('ui_click', 0.9);
    }
  };

  hud = new HudController(hudRoot, {
    onStart: handleStart,
    onSelectUpgrade: (choiceId) => {
      audio.unlock();
      audio.playSfx('ui_click');
      sim.selectUpgrade(choiceId);
    },
    onRevealChest: () => {
      audio.unlock();
      sim.revealChest();
    },
    onClaimChest: () => {
      audio.unlock();
      audio.playSfx('ui_click');
      sim.claimChestReward();
    },
    onTogglePause: handleTogglePause,
    onRestart: handleRestart,
    onContinueEndless: () => {
      audio.unlock();
      audio.playSfx('ui_click');
      sim.continueEndless();
      audio.setMusicIntensity(2);
    },
    onToggleMute: handleToggleMute,
    onToggleCleanHud: handleToggleCleanHud,
    onDash: () => {
      audio.unlock();
      if (state.phase === 'playing') {
        sim.triggerDash();
      }
    },
    onJoystick: (x, z, active) => {
      input.joyX = x;
      input.joyZ = z;
      input.joyActive = active;
    },
  });

  // Start loading Meshy 3D GLB assets asynchronously while the title screen renders live
  hud.setLoadingProgress(0.05, 'LOADING 3D ARENA...');
  assets.onProgress = (loaded, total, label) => {
    const ratio = total > 0 ? loaded / total : 1;
    hud.setLoadingProgress(Math.max(0.05, ratio), `LOADING ${label.toUpperCase()}...`);
  };
  assets
    .loadAll()
    .then(() => {
      engine.refreshModels();
      hud.setLoadingProgress(1, 'ARENA READY');
      window.setTimeout(() => hud.hideLoading(), 280);
    })
    .catch((err) => {
      console.warn('Asset preload fallback active:', err);
      hud.hideLoading();
    });

  // Keyboard handling
  const isControlKey = (code: string): boolean =>
    code === 'ArrowUp' ||
    code === 'ArrowDown' ||
    code === 'ArrowLeft' ||
    code === 'ArrowRight' ||
    code === 'Space';

  const onKeyDown = (e: KeyboardEvent): void => {
    if (isControlKey(e.code)) {
      e.preventDefault();
    }

    audio.unlock();

    if (e.repeat) {
      return;
    }

    const code = e.code || '';
    const key = (e.key || '').toLowerCase();

    if (code === 'KeyW' || code === 'ArrowUp' || key === 'w' || key === 'arrowup') {
      input.up = true;
    } else if (code === 'KeyS' || code === 'ArrowDown' || key === 's' || key === 'arrowdown') {
      input.down = true;
    } else if (code === 'KeyA' || code === 'ArrowLeft' || key === 'a' || key === 'arrowleft') {
      input.left = true;
    } else if (code === 'KeyD' || code === 'ArrowRight' || key === 'd' || key === 'arrowright') {
      input.right = true;
    } else if (
      code === 'Space' ||
      code === 'ShiftLeft' ||
      code === 'ShiftRight' ||
      key === ' ' ||
      key === 'shift'
    ) {
      if (state.phase === 'playing') {
        input.dashPressed = true;
        sim.triggerDash();
      } else if (state.phase === 'title' && (code === 'Space' || key === ' ')) {
        handleStart();
      } else if (state.phase === 'chest' && (code === 'Space' || key === ' ')) {
        if (state.chestReward?.revealed) {
          sim.claimChestReward();
        } else {
          sim.revealChest();
        }
      }
    } else if (code === 'Enter' || key === 'enter') {
      if (state.phase === 'title') {
        handleStart();
      } else if (state.phase === 'chest') {
        if (state.chestReward?.revealed) {
          sim.claimChestReward();
        } else {
          sim.revealChest();
        }
      } else if (state.phase === 'gameover') {
        handleRestart();
      }
    } else if (code === 'Digit1' || code === 'Numpad1' || key === '1') {
      if (state.phase === 'levelup' && state.levelUpChoices[0]) {
        audio.playSfx('ui_click');
        sim.selectUpgrade(state.levelUpChoices[0].id);
      }
    } else if (code === 'Digit2' || code === 'Numpad2' || key === '2') {
      if (state.phase === 'levelup' && state.levelUpChoices[1]) {
        audio.playSfx('ui_click');
        sim.selectUpgrade(state.levelUpChoices[1].id);
      }
    } else if (code === 'Digit3' || code === 'Numpad3' || key === '3') {
      if (state.phase === 'levelup' && state.levelUpChoices[2]) {
        audio.playSfx('ui_click');
        sim.selectUpgrade(state.levelUpChoices[2].id);
      }
    } else if (code === 'Escape' || code === 'KeyP' || key === 'escape' || key === 'p') {
      handleTogglePause();
    } else if (code === 'KeyR' || key === 'r') {
      if (state.phase === 'gameover' || state.phase === 'victory' || state.phase === 'paused') {
        handleRestart();
      }
    } else if (code === 'KeyM' || key === 'm') {
      handleToggleMute();
    } else if (code === 'KeyH' || key === 'h') {
      handleToggleCleanHud();
    }
  };

  const onKeyUp = (e: KeyboardEvent): void => {
    const code = e.code || '';
    const key = (e.key || '').toLowerCase();
    if (code === 'KeyW' || code === 'ArrowUp' || key === 'w' || key === 'arrowup') {
      input.up = false;
    } else if (code === 'KeyS' || code === 'ArrowDown' || key === 's' || key === 'arrowdown') {
      input.down = false;
    } else if (code === 'KeyA' || code === 'ArrowLeft' || key === 'a' || key === 'arrowleft') {
      input.left = false;
    } else if (code === 'KeyD' || code === 'ArrowRight' || key === 'd' || key === 'arrowright') {
      input.right = false;
    }
  };

  const onBlur = (): void => {
    input.up = false;
    input.down = false;
    input.left = false;
    input.right = false;
    input.dashPressed = false;
    input.joyActive = false;
    input.joyX = 0;
    input.joyZ = 0;
  };

  const onResize = (): void => {
    engine.resize(window.innerWidth, window.innerHeight);
  };

  window.addEventListener('keydown', onKeyDown, { passive: false, capture: true });
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  window.addEventListener('resize', onResize);

  // Initial resize & first paint
  onResize();
  const projectFn = (x: number, y: number, z: number) => engine.projectToScreen(x, y, z);

  let rafId = 0;
  let lastTime = performance.now();

  const frame = (now: number): void => {
    rafId = window.requestAnimationFrame(frame);
    const rawDt = (now - lastTime) / 1000;
    lastTime = now;
    const dt = Math.min(Math.max(rawDt, 0.001), 0.05);

    sim.step(dt, input);
    input.dashPressed = false;

    engine.render(state, dt);
    hud.update(state, projectFn);
  };

  rafId = window.requestAnimationFrame(frame);

  // Cleanup on hot-reload / unload
  window.addEventListener('beforeunload', () => {
    window.cancelAnimationFrame(rafId);
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
    window.removeEventListener('blur', onBlur);
    window.removeEventListener('resize', onResize);
    audio.stopMusic();
    hud.dispose();
    engine.dispose();
  });
}

bootstrap();
