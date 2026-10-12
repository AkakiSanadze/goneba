// Game: Speed (სიჩქარე — Quick Tap Reaction)
import { t } from '../i18n.js';
import { runCountdown, playCorrect, playWrong, playComplete, calculateMedian } from './base.js';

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
    playCorrect();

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

    playWrong();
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
      // Random pause 400 - 900 ms between targets
      const pauseMs = 400 + Math.floor(Math.random() * 500);
      safeTimeout(spawnTarget, pauseMs);
    } else {
      finishGame();
    }
  }

  function finishGame() {
    playComplete();
    const correctRatio = totalTargets > 0 ? (hitCount / totalTargets) : 0;
    const medianRtMs = calculateMedian(reactionTimes) || lifetimeMs;

    // Score favors low median RT
    // 250ms median -> near 100, 1000ms -> lower
    const rtFactor = Math.max(0, Math.min(1, (1200 - medianRtMs) / 950));
    const score = Math.min(100, Math.max(0, Math.round(correctRatio * (50 + rtFactor * 50))));

    if (onFinish) {
      onFinish({
        correctRatio,
        medianRtMs,
        score,
        level
      });
    }
  }

  const cancelCountdown = runCountdown(root, () => {
    scheduleNextTarget();
  }, () => isCancelled);

  return function unmount() {
    isCancelled = true;
    cancelCountdown();
    clearAllTimeouts();
    window.removeEventListener('keydown', onKeyDown);
    root.innerHTML = '';
  };
}
