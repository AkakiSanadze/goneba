// Game 18: Rhythm Tempo (რიტმის პულსი — Auditory-Motor Rhythm & Sync)
import { t } from '../i18n.js';
import {
  runCountdown,
  playTone,
  playComboMilestone,
  playComplete,
  calculateMedian,
  ScoreTracker,
  showFloatingScore,
  triggerScreenShake,
  triggerHaptic,
  triggerConfetti
} from './base.js';
import { clampLevel, getLevelConfig, computeScore } from '../levels.js';

export const id = 'rhythm_tempo';
export const domain = 'rhythm_tempo';

export function defaultParams() {
  return { level: 1, trials: 16 };
}

export function mount(root, params, onFinish) {
  const level = clampLevel(params.level);
  const cfg = getLevelConfig(id, level);
  // On 3-bar mute gap levels (12 muted beats), extend default trials to 20 so audio returns for final bar
  const totalBeats = params.trials || (cfg.muteGapBars >= 3 ? 20 : 16);
  let isCancelled = false;
  let activeTimeouts = [];

  function safeTimeout(fn, ms) {
    const tid = setTimeout(() => {
      activeTimeouts = activeTimeouts.filter(item => item !== tid);
      if (!isCancelled) fn();
    }, ms);
    activeTimeouts.push(tid);
    return tid;
  }

  function clearAllTimeouts() {
    activeTimeouts.forEach(clearTimeout);
    activeTimeouts = [];
  }

  const tracker = new ScoreTracker(100);
  const meter = cfg.meter || '4/4';
  const bpmStart = cfg.bpmStart || cfg.bpm || 90;
  const bpmEnd = cfg.bpmEnd || bpmStart;
  let bpm = bpmStart;
  const windowMs = cfg.windowMs || 80;

  let countInBeat = 0;
  let currentBeatIndex = 0; // 1..totalBeats during scored phase
  let correctHits = 0;
  const tapLatencies = [];
  let lastBeatTimestamp = 0;
  let nextBeatTime = 0;
  let expectedBeatAt = 0;
  let beatTimer = null;
  let gameActive = false;
  let scoredPhaseStarted = false;
  let lastScoredBeat = -1;

  root.innerHTML = '';
  const container = document.createElement('div');
  container.className = 'game-workspace rhythm-tempo-game';

  // HUD bar
  const hudBar = document.createElement('div');
  hudBar.className = 'game-hud-bar';
  hudBar.innerHTML = `
    <div class="game-hud-score">
      <span class="game-hud-score-label">${t('gameplay.score')}</span>
      <span id="rt-hud-score" class="game-hud-score-val">0</span>
    </div>
    <div id="rt-hud-bpm" class="game-hud-combo">
      <span>🎵</span>
      <span id="rt-hud-bpm-val">${bpm} BPM</span>
    </div>
    <div id="rt-hud-combo" class="game-hud-combo">
      <span>🔥</span>
      <span id="rt-hud-combo-val">1x</span>
    </div>
  `;
  container.appendChild(hudBar);

  const scoreValEl = hudBar.querySelector('#rt-hud-score');
  const bpmValEl = hudBar.querySelector('#rt-hud-bpm-val');
  const comboEl = hudBar.querySelector('#rt-hud-combo');
  const comboValEl = hudBar.querySelector('#rt-hud-combo-val');

  function updateHUD(multiplier) {
    if (scoreValEl) scoreValEl.textContent = tracker.score;
    if (comboValEl) comboValEl.textContent = `${multiplier}x`;
    if (bpmValEl) bpmValEl.textContent = `${Math.round(bpm)} BPM`;
    if (comboEl) {
      if (multiplier >= 4) {
        comboEl.className = 'game-hud-combo active max-combo';
      } else if (multiplier > 1) {
        comboEl.className = 'game-hud-combo active';
      } else {
        comboEl.className = 'game-hud-combo';
      }
    }
  }

  // Instruction banner
  const banner = document.createElement('div');
  banner.className = 'game-instruction-banner';
  banner.id = 'rt-banner';
  banner.textContent = t('gameplay.rhythmPrompt');
  container.appendChild(banner);

  // Ripple Visualizer Stage
  const rippleCard = document.createElement('div');
  rippleCard.className = 'rt-ripple-card card';
  rippleCard.innerHTML = `
    <div class="rt-ripple-wrap" id="rt-ripple-wrap">
      <div class="rt-ring ring-3"></div>
      <div class="rt-ring ring-2"></div>
      <div class="rt-ring ring-1"></div>
      <div class="rt-center-node" id="rt-center-node">
        <span class="rt-pulse-icon">🥁</span>
      </div>
    </div>
  `;
  container.appendChild(rippleCard);

  // Big Tap Button
  const tapBtnWrap = document.createElement('div');
  tapBtnWrap.className = 'rt-tap-wrap';
  const tapBtn = document.createElement('button');
  tapBtn.className = 'btn btn-primary btn-large rt-tap-btn';
  tapBtn.id = 'rt-tap-btn';
  tapBtn.type = 'button';
  tapBtn.innerHTML = `<span>${t('gameplay.rhythmPrompt')}</span>`;
  tapBtnWrap.appendChild(tapBtn);
  container.appendChild(tapBtnWrap);

  root.appendChild(container);

  const centerNode = rippleCard.querySelector('#rt-center-node');
  const rings = rippleCard.querySelectorAll('.rt-ring');

  function triggerBeatAnimation() {
    if (centerNode) {
      centerNode.classList.remove('beat-pop');
      void centerNode.offsetWidth;
      centerNode.classList.add('beat-pop');
    }
    rings.forEach(ring => {
      ring.classList.remove('ripple-pulse');
      void ring.offsetWidth;
      ring.classList.add('ripple-pulse');
    });
  }

  function getBeatIntervalMs(beatOneBased) {
    const baseMs = (60 / bpm) * 1000;
    if (meter === 'swing') {
      // Alternating swung eighth-feel pairs (~1.25x, 0.75x preserving bar duration)
      return beatOneBased % 2 === 1 ? baseMs * 1.25 : baseMs * 0.75;
    }
    if (meter === 'syncopation') {
      // Every 4th beat lands half-beat earlier, followed by 1.5x recovery to preserve bar alignment
      const pos = ((beatOneBased - 1) % 4) + 1;
      if (pos === 3) return baseMs * 0.65;
      if (pos === 4) return baseMs * 1.35;
      return baseMs;
    }
    if (meter === '7/8') {
      // 2 + 2 + 3 asymmetric Balkan grouping (scaled to baseMs)
      const step = (beatOneBased - 1) % 3;
      return step < 2 ? baseMs * 0.86 : baseMs * 1.28;
    }
    if (meter === 'polyrhythm_3_2') {
      // 3 against 2 groove: subtly weighted ternary pulse
      const step = (beatOneBased - 1) % 3;
      return step === 0 ? baseMs * 1.15 : baseMs * 0.925;
    }
    return baseMs;
  }

  function scheduleCountInBeat() {
    if (!gameActive || isCancelled) return;
    countInBeat++;
    const stepMs = (60 / bpm) * 1000;
    if (countInBeat <= 4) {
      playTone(countInBeat === 1 ? 660 : 480, 'sine', 0.05);
      triggerBeatAnimation();
      banner.textContent = `${countInBeat}…`;
      expectedBeatAt += stepMs;
      const delay = Math.max(20, expectedBeatAt - performance.now());
      beatTimer = setTimeout(scheduleCountInBeat, delay);
    } else {
      scoredPhaseStarted = true;
      banner.textContent = t('gameplay.rhythmPrompt');
      scheduleNextBeat();
    }
  }

  function scheduleNextBeat() {
    if (!gameActive || isCancelled) return;

    if (currentBeatIndex >= totalBeats) {
      // Wait half a beat window for late final-beat taps before finishing
      gameActive = false;
      safeTimeout(finishGame, windowMs + 220);
      return;
    }

    currentBeatIndex++;
    if (params.onProgress) {
      params.onProgress(Math.min(currentBeatIndex, totalBeats), totalBeats);
    }

    if (meter === 'accelerando') {
      const progress = Math.min(1, (currentBeatIndex - 1) / Math.max(1, totalBeats - 1));
      bpm = bpmStart + (bpmEnd - bpmStart) * progress;
      updateHUD(tracker.getMultiplier());
    }

    const thisInterval = getBeatIntervalMs(currentBeatIndex);
    lastBeatTimestamp = expectedBeatAt || performance.now();
    nextBeatTime = lastBeatTimestamp + thisInterval;

    // Mute Gap twist: exact bar count (e.g. 2 bars = beats 5..12, 3 bars = beats 5..16)
    const isMuted = Boolean(cfg.muteGapBars && currentBeatIndex >= 5 && currentBeatIndex < 5 + cfg.muteGapBars * 4);

    if (!isMuted) {
      const isDownbeat = (currentBeatIndex - 1) % 4 === 0;
      playTone(isDownbeat ? 580 : 440, 'sine', 0.06);
      triggerBeatAnimation();

      if (meter === '4/4_subdiv' && currentBeatIndex < totalBeats) {
        safeTimeout(() => {
          if (gameActive && !isCancelled) playTone(320, 'sine', 0.03, 0.04);
        }, thisInterval * 0.5);
      }
    }

    expectedBeatAt = nextBeatTime;
    const delay = Math.max(20, expectedBeatAt - performance.now());
    beatTimer = setTimeout(scheduleNextBeat, delay);
  }

  function handleTap() {
    if (!gameActive || !scoredPhaseStarted || isCancelled) return;
    const now = performance.now();

    const timeSinceLast = Math.max(0, now - lastBeatTimestamp);
    const timeToNext = Math.max(0, nextBeatTime - now);
    const targetBeat = timeSinceLast <= timeToNext ? currentBeatIndex : currentBeatIndex + 1;
    if (targetBeat > totalBeats || targetBeat === lastScoredBeat) return;
    lastScoredBeat = targetBeat;

    const diff = Math.min(timeSinceLast, timeToNext);
    const isHit = diff <= windowMs;

    if (isHit) {
      correctHits++;
      tapLatencies.push(diff);
      const res = tracker.registerHit(diff, windowMs);
      playTone(720, 'sine', 0.06);
      triggerHaptic('success');
      showFloatingScore(rippleCard, `+${res.earned} (${Math.round(diff)}ms)`);
      if (res.milestoneReached) {
        playComboMilestone(res.multiplier);
      }
      updateHUD(res.multiplier);
      rippleCard.classList.add('correct-flash');
      safeTimeout(() => rippleCard.classList.remove('correct-flash'), 180);
    } else {
      tracker.registerMiss();
      playTone(220, 'sine', 0.08);
      triggerHaptic('error');
      triggerScreenShake(rippleCard);
      updateHUD(1);
      rippleCard.classList.add('wrong-flash');
      safeTimeout(() => rippleCard.classList.remove('wrong-flash'), 200);
    }
  }

  function startGame() {
    if (isCancelled) return;
    gameActive = true;
    scoredPhaseStarted = false;
    countInBeat = 0;
    currentBeatIndex = 0;
    expectedBeatAt = performance.now();
    scheduleCountInBeat();
  }

  function finishGame() {
    if (isCancelled) return;
    gameActive = false;
    clearTimeout(beatTimer);
    window.removeEventListener('keydown', onKeyDown);
    playComplete();
    triggerConfetti(root);

    const correctRatio = totalBeats > 0 ? Math.min(1, correctHits / totalBeats) : 0;
    const medianRtMs = calculateMedian(tapLatencies);
    const speedBonus = medianRtMs !== null
      ? Math.max(0, Math.min(20, Math.round((100 - medianRtMs) / 2.5)))
      : 0;
    const score = computeScore(correctRatio, level, speedBonus);

    if (onFinish) {
      onFinish({
        correctRatio,
        medianRtMs,
        score,
        level,
        arcadeScore: tracker.score,
        maxCombo: tracker.maxCombo
      });
    }
  }

  function onPointerTap(e) {
    if (!gameActive || !scoredPhaseStarted || isCancelled) return;
    e.preventDefault();
    handleTap();
  }

  function onKeyDown(e) {
    if (!gameActive || !scoredPhaseStarted || isCancelled || e.repeat) return;
    if (e.code === 'Space' || e.key === ' ') {
      e.preventDefault();
      handleTap();
    }
  }

  tapBtn.addEventListener('pointerdown', onPointerTap);
  rippleCard.addEventListener('pointerdown', onPointerTap);
  window.addEventListener('keydown', onKeyDown);

  const cancelCountdown = runCountdown(root, () => {
    startGame();
  }, () => isCancelled);

  return function unmount() {
    isCancelled = true;
    gameActive = false;
    cancelCountdown();
    clearTimeout(beatTimer);
    clearAllTimeouts();
    tapBtn.removeEventListener('pointerdown', onPointerTap);
    rippleCard.removeEventListener('pointerdown', onPointerTap);
    window.removeEventListener('keydown', onKeyDown);
    root.innerHTML = '';
  };
}
