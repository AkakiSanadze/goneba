// Game 18: Rhythm Tempo (რიტმის პულსი — Auditory-Motor Rhythm & Sync)
import { t } from '../i18n.js';
import {
  runCountdown,
  playTone,
  playCorrect,
  playWrong,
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
  const totalBeats = params.trials || 16;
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
  let bpm = cfg.bpm || 90;
  let intervalMs = (60 / bpm) * 1000;
  const windowMs = cfg.windowMs || 80;

  let currentBeatIndex = 0;
  let correctHits = 0;
  const tapLatencies = [];
  let nextBeatTime = 0;
  let beatTimer = null;
  let gameActive = false;
  let lastBeatTimestamp = 0;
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

  function scheduleNextBeat() {
    if (!gameActive || isCancelled) return;

    currentBeatIndex++;
    if (params.onProgress) {
      params.onProgress(currentBeatIndex, totalBeats);
    }
    if (currentBeatIndex > totalBeats) {
      safeTimeout(finishGame, 400);
      return;
    }

    lastBeatTimestamp = performance.now();
    nextBeatTime = lastBeatTimestamp + intervalMs;

    // Check Mute Gap twist
    const isMuted = cfg.muteGapBars && (currentBeatIndex >= 5 && currentBeatIndex <= 5 + cfg.muteGapBars * 4);

    if (!isMuted) {
      playTone(440, 0.06); // Crisp metronome click
      triggerBeatAnimation();
    }

    // Accelerando twist
    if (cfg.meter === 'accelerando' && bpm < (cfg.bpmEnd || 150)) {
      bpm += 2.5;
      intervalMs = (60 / bpm) * 1000;
      updateHUD(tracker.getMultiplier());
    }

    beatTimer = setTimeout(scheduleNextBeat, intervalMs);
  }

  function handleTap() {
    if (!gameActive || isCancelled) return;
    const now = performance.now();

    // Distance to nearest beat (either the one that just passed or the upcoming one)
    const timeSinceLast = now - lastBeatTimestamp;
    const timeToNext = nextBeatTime - now;
    const targetBeat = timeSinceLast < timeToNext ? currentBeatIndex : currentBeatIndex + 1;
    if (targetBeat === lastScoredBeat) return;
    lastScoredBeat = targetBeat;

    const diff = Math.min(timeSinceLast, timeToNext);

    const isHit = diff <= windowMs;

    if (isHit) {
      correctHits++;
      tapLatencies.push(diff);
      const res = tracker.registerHit(diff, windowMs);
      playTone(720, 0.06);
      triggerHaptic('success');
      showFloatingScore(rippleCard, `+${res.earned} (${Math.round(diff)}ms)`);
      if (res.multiplier > 1 && res.combo % 3 === 0) {
        playComboMilestone(res.multiplier);
      }
      updateHUD(res.multiplier);
      rippleCard.classList.add('correct-flash');
      safeTimeout(() => rippleCard.classList.remove('correct-flash'), 180);
    } else {
      const res = tracker.registerMiss();
      playTone(220, 0.08);
      triggerHaptic('error');
      triggerScreenShake(rippleCard);
      updateHUD(1);
      rippleCard.classList.add('wrong-flash');
      safeTimeout(() => rippleCard.classList.remove('wrong-flash'), 200);
    }
  }

  function startGame() {
    gameActive = true;
    currentBeatIndex = 0;
    scheduleNextBeat();
  }

  function finishGame() {
    gameActive = false;
    clearTimeout(beatTimer);
    playComplete();
    triggerConfetti(root);

    const correctRatio = totalBeats > 0 ? (correctHits / totalBeats) : 0;
    const medianRtMs = calculateMedian(tapLatencies) || 60;
    const speedBonus = Math.max(0, Math.min(20, Math.round((100 - medianRtMs) / 2.5)));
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

  function onKeyDown(e) {
    if (e.code === 'Space' || e.key === ' ') {
      e.preventDefault();
      handleTap();
    }
  }

  tapBtn.addEventListener('click', handleTap);
  rippleCard.addEventListener('click', handleTap);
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
    tapBtn.removeEventListener('click', handleTap);
    rippleCard.removeEventListener('click', handleTap);
    window.removeEventListener('keydown', onKeyDown);
    root.innerHTML = '';
  };
}
