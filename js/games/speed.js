// Game: Speed (სიჩქარე — Quick Tap Reaction)
import { t } from '../i18n.js';
import {
  runCountdown,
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

export const id = 'speed';
export const domain = 'speed';

export function defaultParams() {
  return { level: 1, trials: 12 };
}

export function mount(root, params, onFinish) {
  const level = Math.min(10, Math.max(1, params.level || 1));
  const totalTargets = params.trials || 12;
  let isCancelled = false;
  let activeTimeouts = [];

  function safeTimeout(fn, ms) {
    const tid = setTimeout(() => {
      activeTimeouts = activeTimeouts.filter(id => id !== tid);
      if (!isCancelled) fn();
    }, ms);
    activeTimeouts.push(tid);
    return tid;
  }

  function clearAllTimeouts() {
    activeTimeouts.forEach(clearTimeout);
    activeTimeouts = [];
  }

  // Target radius: 56 - level * 2 px
  const radiusPx = Math.max(34, 56 - level * 2);
  const diameterPx = radiusPx * 2;

  // Target lifetime: 2200 - level * 150 ms
  const lifetimeMs = Math.max(650, 2200 - level * 150);

  const tracker = new ScoreTracker(110);
  let currentTargetIndex = 0;
  let hitCount = 0;
  const reactionTimes = [];
  let targetSpawnTime = 0;
  let targetActive = false;
  let activeTargetEl = null;

  // Setup DOM container
  root.innerHTML = '';
  const container = document.createElement('div');
  container.className = 'game-workspace speed-game';

  // In-Game Arcade HUD bar
  const hudBar = document.createElement('div');
  hudBar.className = 'game-hud-bar';
  hudBar.innerHTML = `
    <div class="game-hud-score">
      <span class="game-hud-score-label">${t('gameplay.score')}</span>
      <span id="spd-hud-score" class="game-hud-score-val">0</span>
    </div>
    <div id="spd-hud-combo" class="game-hud-combo">
      <span>🔥</span>
      <span id="spd-hud-combo-val">1x</span>
    </div>
  `;
  container.appendChild(hudBar);

  const scoreValEl = hudBar.querySelector('#spd-hud-score');
  const comboEl = hudBar.querySelector('#spd-hud-combo');
  const comboValEl = hudBar.querySelector('#spd-hud-combo-val');

  function updateHUD(multiplier) {
    if (scoreValEl) scoreValEl.textContent = tracker.score;
    if (comboValEl) comboValEl.textContent = `${multiplier}x`;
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

  // Instructions
  const promptEl = document.createElement('div');
  promptEl.className = 'game-instruction-banner';
  promptEl.textContent = t('gameplay.speedPrompt');
  container.appendChild(promptEl);

  // Play area
  const arenaEl = document.createElement('div');
  arenaEl.className = 'speed-arena';
  arenaEl.setAttribute('role', 'region');
  arenaEl.setAttribute('aria-label', t('games.names.speed'));
  container.appendChild(arenaEl);

  root.appendChild(container);

  function notifyProgress() {
    if (params.onProgress) {
      params.onProgress(currentTargetIndex + 1, totalTargets);
    }
  }

  // Keyboard accessibility: Space or Enter to tap target
  function onKeyDown(e) {
    if ((e.key === ' ' || e.key === 'Enter') && targetActive) {
      e.preventDefault();
      handleHit();
    }
  }
  window.addEventListener('keydown', onKeyDown);

  function handleHit() {
    if (!targetActive || !activeTargetEl) return;
    targetActive = false;
    clearAllTimeouts();

    const rt = performance.now() - targetSpawnTime;
    reactionTimes.push(rt);
    hitCount++;

    const res = tracker.registerHit(rt, lifetimeMs);
    updateHUD(res.multiplier);
    playCorrect(res.combo);
    triggerHaptic('light');

    if (res.multiplier > 1 && res.combo % 3 === 0) {
      playComboMilestone(res.multiplier);
    }

    showFloatingScore(activeTargetEl, `+${res.earned}${res.multiplier > 1 ? ` (${res.multiplier}x)` : ''}`, res.multiplier > 1);

    activeTargetEl.classList.add('target-hit');
    promptEl.textContent = `${Math.round(rt)} ${t('misc.ms')}`;

    safeTimeout(() => {
      removeTarget();
      scheduleNextTarget();
    }, 180);
  }

  function handleMiss() {
    if (!targetActive || !activeTargetEl) return;
    targetActive = false;
    clearAllTimeouts();

    const res = tracker.registerMiss();
    updateHUD(res.multiplier);
    playWrong();
    triggerHaptic('error');
    triggerScreenShake(container);

    activeTargetEl.classList.add('target-missed');
    promptEl.textContent = '✕';

    safeTimeout(() => {
      removeTarget();
      scheduleNextTarget();
    }, 280);
  }

  function removeTarget() {
    if (activeTargetEl) {
      activeTargetEl.remove();
      activeTargetEl = null;
    }
  }

  function spawnTarget() {
    if (isCancelled) return;
    notifyProgress();
    removeTarget();

    const rect = arenaEl.getBoundingClientRect();
    const arenaW = rect.width || 340;
    const arenaH = rect.height || 340;

    const pad = 12;
    const maxLeft = Math.max(0, arenaW - diameterPx - pad * 2);
    const maxTop = Math.max(0, arenaH - diameterPx - pad * 2);

    const left = pad + Math.floor(Math.random() * maxLeft);
    const top = pad + Math.floor(Math.random() * maxTop);

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'speed-target-circle';
    btn.style.width = `${diameterPx}px`;
    btn.style.height = `${diameterPx}px`;
    btn.style.left = `${left}px`;
    btn.style.top = `${top}px`;
    btn.style.animationDuration = `${lifetimeMs}ms`;
    btn.setAttribute('aria-label', t('gameplay.speedPrompt'));

    // Inner spark ring
    const ring = document.createElement('span');
    ring.className = 'target-pulse-ring';
    btn.appendChild(ring);

    btn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      handleHit();
    });

    arenaEl.appendChild(btn);
    activeTargetEl = btn;
    targetActive = true;
    targetSpawnTime = performance.now();

    // Lifetime timeout
    safeTimeout(handleMiss, lifetimeMs);
  }

  function scheduleNextTarget() {
    currentTargetIndex++;
    if (currentTargetIndex < totalTargets) {
      promptEl.textContent = t('gameplay.speedPrompt');
      const pauseMs = 350 + Math.floor(Math.random() * 450);
      safeTimeout(spawnTarget, pauseMs);
    } else {
      finishGame();
    }
  }

  function finishGame() {
    playComplete();
    triggerConfetti(root);

    const correctRatio = totalTargets > 0 ? (hitCount / totalTargets) : 0;
    const medianRtMs = calculateMedian(reactionTimes) || 800;

    const speedBonus = Math.max(0, Math.min(30, Math.round((1000 - medianRtMs) / 25)));
    const baseScore = 30 + level * 5;
    const score = Math.min(100, Math.max(0, Math.round(correctRatio * (baseScore + speedBonus))));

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

  // Run initial countdown then start first target
  const cancelCountdown = runCountdown(root, () => {
    spawnTarget();
  }, () => isCancelled);

  return function unmount() {
    isCancelled = true;
    cancelCountdown();
    clearAllTimeouts();
    removeTarget();
    window.removeEventListener('keydown', onKeyDown);
    root.innerHTML = '';
  };
}
