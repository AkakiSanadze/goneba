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
import { clampLevel, getLevelConfig, computeScore } from '../levels.js';

export const id = 'speed';
export const domain = 'speed';

export function defaultParams() {
  return { level: 1, trials: 12 };
}

export function mount(root, params, onFinish) {
  const level = clampLevel(params.level);
  const cfg = getLevelConfig(id, level);
  const totalTargets = params.trials || 12;
  let isCancelled = false;
  let activeTimeouts = [];
  let moveRafId = null;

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

  const radiusPx = cfg.radiusPx;
  const diameterPx = radiusPx * 2;
  const lifetimeMs = cfg.lifetimeMs;
  const moveSpeed = cfg.moveSpeed || 0;

  const tracker = new ScoreTracker(110);
  let currentTargetIndex = 0;
  let hitCount = 0;
  const reactionTimes = [];
  let targetSpawnTime = 0;
  let targetActive = false;
  let activeTargetEl = null;
  let isCurrentDecoy = false;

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

  function onKeyDown(e) {
    if ((e.key === ' ' || e.key === 'Enter') && targetActive) {
      e.preventDefault();
      if (isCurrentDecoy) {
        handleDecoyTap();
      } else {
        handleHit();
      }
    }
  }
  window.addEventListener('keydown', onKeyDown);

  function stopMovement() {
    if (moveRafId) {
      cancelAnimationFrame(moveRafId);
      moveRafId = null;
    }
  }

  function handleHit() {
    if (!targetActive || !activeTargetEl) return;
    targetActive = false;
    stopMovement();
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
    stopMovement();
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

  function handleDecoyTap() {
    if (!targetActive || !activeTargetEl) return;
    targetActive = false;
    stopMovement();
    clearAllTimeouts();

    // Tapping a decoy is an error!
    const res = tracker.registerMiss();
    updateHUD(res.multiplier);
    playWrong();
    triggerHaptic('error');
    triggerScreenShake(container);

    activeTargetEl.classList.add('target-wrong');
    promptEl.textContent = '✕';

    safeTimeout(() => {
      removeTarget();
      scheduleNextTarget();
    }, 280);
  }

  function handleDecoyPassed() {
    if (!targetActive || !activeTargetEl) return;
    targetActive = false;
    stopMovement();
    clearAllTimeouts();

    // Successfully ignored the decoy!
    hitCount++;
    const res = tracker.registerHit(lifetimeMs, lifetimeMs);
    updateHUD(res.multiplier);
    playCorrect(res.combo);
    triggerHaptic('light');

    showFloatingScore(activeTargetEl, `+${res.earned}`, false);
    promptEl.textContent = '✓';

    safeTimeout(() => {
      removeTarget();
      scheduleNextTarget();
    }, 180);
  }

  function removeTarget() {
    stopMovement();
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

    let left = pad + Math.floor(Math.random() * maxLeft);
    let top = pad + Math.floor(Math.random() * maxTop);

    isCurrentDecoy = cfg.decoyRatio > 0 && Math.random() < cfg.decoyRatio;

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `speed-target-circle ${isCurrentDecoy ? 'speed-decoy decoy' : ''}`;
    btn.style.width = `${diameterPx}px`;
    btn.style.height = `${diameterPx}px`;
    btn.style.left = `${left}px`;
    btn.style.top = `${top}px`;
    btn.style.animationDuration = `${lifetimeMs}ms`;
    btn.setAttribute('aria-label', isCurrentDecoy ? 'Decoy' : t('gameplay.speedPrompt'));

    if (isCurrentDecoy) {
      const icon = document.createElement('span');
      icon.className = 'decoy-icon';
      icon.textContent = '✕';
      btn.appendChild(icon);

      btn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        handleDecoyTap();
      });
    } else {
      const ring = document.createElement('span');
      ring.className = 'target-pulse-ring';
      btn.appendChild(ring);

      btn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        handleHit();
      });
    }

    arenaEl.appendChild(btn);
    activeTargetEl = btn;
    targetActive = true;
    targetSpawnTime = performance.now();

    // Moving target mechanics (twist: speed.moving)
    if (moveSpeed > 0) {
      const angle = Math.random() * Math.PI * 2;
      let vx = Math.cos(angle) * moveSpeed;
      let vy = Math.sin(angle) * moveSpeed;
      let curX = left;
      let curY = top;
      let lastTime = performance.now();

      function updateMotion(now) {
        if (!targetActive || isCancelled || !activeTargetEl) return;
        const dt = (now - lastTime) / 1000;
        lastTime = now;

        curX += vx * dt;
        curY += vy * dt;

        // Bounce off arena walls
        if (curX <= pad) {
          curX = pad;
          vx = Math.abs(vx);
        } else if (curX >= maxLeft + pad) {
          curX = maxLeft + pad;
          vx = -Math.abs(vx);
        }

        if (curY <= pad) {
          curY = pad;
          vy = Math.abs(vy);
        } else if (curY >= maxTop + pad) {
          curY = maxTop + pad;
          vy = -Math.abs(vy);
        }

        btn.style.left = `${curX}px`;
        btn.style.top = `${curY}px`;

        moveRafId = requestAnimationFrame(updateMotion);
      }

      moveRafId = requestAnimationFrame(updateMotion);
    }

    // Expiry timeout
    if (isCurrentDecoy) {
      safeTimeout(handleDecoyPassed, lifetimeMs);
    } else {
      safeTimeout(handleMiss, lifetimeMs);
    }
  }

  function scheduleNextTarget() {
    currentTargetIndex++;
    if (currentTargetIndex < totalTargets) {
      promptEl.textContent = t('gameplay.speedPrompt');
      const pauseMs = cfg.jitter
        ? (300 + Math.floor(Math.random() * 900))
        : (350 + Math.floor(Math.random() * 450));
      safeTimeout(spawnTarget, pauseMs);
    } else {
      finishGame();
    }
  }

  function finishGame() {
    stopMovement();
    playComplete();
    triggerConfetti(root);

    const correctRatio = totalTargets > 0 ? (hitCount / totalTargets) : 0;
    const medianRtMs = calculateMedian(reactionTimes) || 800;

    const speedBonus = Math.max(0, Math.min(20, Math.round((1000 - medianRtMs) / 25)));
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

  const cancelCountdown = runCountdown(root, () => {
    spawnTarget();
  }, () => isCancelled);

  return function unmount() {
    isCancelled = true;
    cancelCountdown();
    stopMovement();
    clearAllTimeouts();
    removeTarget();
    window.removeEventListener('keydown', onKeyDown);
    root.innerHTML = '';
  };
}
