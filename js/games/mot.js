// Game: Multi-Track (თვალთვალი — Multiple Object Tracking / MOT)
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

export const id = 'mot';
export const domain = 'mot';

export function defaultParams() {
  return { level: 1, trials: 8 };
}

const LOGICAL_SIZE = 340;
const BALL_RADIUS = 13;

export function mount(root, params, onFinish) {
  const level = clampLevel(params.level);
  const cfg = getLevelConfig(id, level);
  const totalTrials = params.trials || 8;
  const tracker = new ScoreTracker(120);

  let isCancelled = false;
  let activeTimeouts = [];
  let animRafId = null;
  let lastFrameTime = 0;

  function safeTimeout(fn, ms) {
    const tid = setTimeout(() => {
      activeTimeouts = activeTimeouts.filter(x => x !== tid);
      if (!isCancelled) fn();
    }, ms);
    activeTimeouts.push(tid);
    return tid;
  }

  function clearAllTimeouts() {
    activeTimeouts.forEach(clearTimeout);
    activeTimeouts = [];
  }

  root.innerHTML = '';
  const container = document.createElement('div');
  container.className = 'game-workspace mot-container';

  // HUD bar
  const hudBar = document.createElement('div');
  hudBar.className = 'game-hud-bar';
  hudBar.innerHTML = `
    <div class="game-hud-score">
      <span class="game-hud-score-label">${t('gameplay.score')}</span>
      <span id="mot-hud-score" class="game-hud-score-val">0</span>
    </div>
    <div id="mot-hud-combo" class="game-hud-combo">
      <span>🔥</span>
      <span id="mot-hud-combo-val">1x</span>
    </div>
  `;
  container.appendChild(hudBar);

  const scoreValEl = hudBar.querySelector('#mot-hud-score');
  const comboEl = hudBar.querySelector('#mot-hud-combo');
  const comboValEl = hudBar.querySelector('#mot-hud-combo-val');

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

  const promptEl = document.createElement('div');
  promptEl.className = 'mot-prompt-banner';
  promptEl.id = 'mot-prompt';
  promptEl.textContent = t('mot.memorizePrompt');
  container.appendChild(promptEl);

  const canvasCard = document.createElement('div');
  canvasCard.className = 'mot-canvas-card card';
  const canvas = document.createElement('canvas');
  canvas.id = 'mot-canvas';
  canvas.className = 'mot-canvas';
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = LOGICAL_SIZE * dpr;
  canvas.height = LOGICAL_SIZE * dpr;
  canvas.style.width = '100%';
  canvas.style.maxWidth = `${LOGICAL_SIZE}px`;
  canvas.style.aspectRatio = '1 / 1';
  canvasCard.appendChild(canvas);
  container.appendChild(canvasCard);

  const actionBar = document.createElement('div');
  actionBar.className = 'mot-action-bar';
  actionBar.id = 'mot-action-bar';
  container.appendChild(actionBar);

  root.appendChild(container);

  const ctx = canvas.getContext('2d');
  ctx.scale(dpr, dpr);

  let currentTrial = 0;
  let balls = [];
  let selectedIndices = new Set();
  let phase = 'memorize'; // 'memorize' | 'tracking' | 'recall' | 'feedback'
  let trialAccuracySum = 0;
  const reactionTimes = [];
  let recallStartTime = 0;

  function initBalls() {
    const count = cfg.ballsCount || 10;
    const targetCount = cfg.targetsCount || 3;
    const baseSpeedPxPerSec = (cfg.speedMult || 1.2) * 105;

    balls = [];
    for (let i = 0; i < count; i++) {
      let x = BALL_RADIUS + Math.random() * (LOGICAL_SIZE - BALL_RADIUS * 2);
      let y = BALL_RADIUS + Math.random() * (LOGICAL_SIZE - BALL_RADIUS * 2);
      let placed = false;

      for (let attempt = 0; attempt < 300; attempt++) {
        const cx = BALL_RADIUS + 4 + Math.random() * (LOGICAL_SIZE - (BALL_RADIUS + 4) * 2);
        const cy = BALL_RADIUS + 4 + Math.random() * (LOGICAL_SIZE - (BALL_RADIUS + 4) * 2);
        const overlap = balls.some(b => Math.hypot(b.x - cx, b.y - cy) < BALL_RADIUS * 2.5);
        if (!overlap) {
          x = cx;
          y = cy;
          placed = true;
          break;
        }
      }

      if (!placed) {
        // Fallback: spread evenly on coarse grid cells
        const cols = Math.ceil(Math.sqrt(count));
        const cellW = (LOGICAL_SIZE - BALL_RADIUS * 2) / cols;
        const r = Math.floor(i / cols);
        const c = i % cols;
        x = BALL_RADIUS + cellW * (c + 0.5);
        y = BALL_RADIUS + cellW * (r + 0.5);
      }

      const angle = Math.random() * Math.PI * 2;
      balls.push({
        id: i,
        x,
        y,
        vx: Math.cos(angle) * baseSpeedPxPerSec,
        vy: Math.sin(angle) * baseSpeedPxPerSec,
        r: BALL_RADIUS,
        isTarget: i < targetCount
      });
    }

    selectedIndices.clear();
  }

  function updateBalls(dt) {
    const minSpeed = (cfg.speedMult || 1.2) * 75;
    const maxSpeed = (cfg.speedMult || 1.2) * 145;

    for (let i = 0; i < balls.length; i++) {
      const b = balls[i];
      b.x += b.vx * dt;
      b.y += b.vy * dt;

      if (b.x - b.r <= 0) { b.x = b.r; b.vx = Math.abs(b.vx); }
      if (b.x + b.r >= LOGICAL_SIZE) { b.x = LOGICAL_SIZE - b.r; b.vx = -Math.abs(b.vx); }
      if (b.y - b.r <= 0) { b.y = b.r; b.vy = Math.abs(b.vy); }
      if (b.y + b.r >= LOGICAL_SIZE) { b.y = LOGICAL_SIZE - b.r; b.vy = -Math.abs(b.vy); }

      if (cfg.chaos && Math.random() < dt * 1.1) {
        b.vx += (Math.random() - 0.5) * 85;
        b.vy += (Math.random() - 0.5) * 85;
        const mag = Math.hypot(b.vx, b.vy) || 1;
        if (mag > maxSpeed) {
          b.vx = (b.vx / mag) * maxSpeed;
          b.vy = (b.vy / mag) * maxSpeed;
        } else if (mag < minSpeed) {
          b.vx = (b.vx / mag) * minSpeed;
          b.vy = (b.vy / mag) * minSpeed;
        }
      }
    }
  }

  function separateOverlappingBalls() {
    for (let pass = 0; pass < 5; pass++) {
      for (let i = 0; i < balls.length; i++) {
        for (let j = i + 1; j < balls.length; j++) {
          const dx = balls[j].x - balls[i].x;
          const dy = balls[j].y - balls[i].y;
          const dist = Math.hypot(dx, dy) || 0.01;
          const minDist = balls[i].r * 2.2;
          if (dist < minDist) {
            const push = (minDist - dist) / 2;
            const nx = dx / dist;
            const ny = dy / dist;
            balls[i].x = Math.max(balls[i].r, Math.min(LOGICAL_SIZE - balls[i].r, balls[i].x - nx * push));
            balls[i].y = Math.max(balls[i].r, Math.min(LOGICAL_SIZE - balls[i].r, balls[i].y - ny * push));
            balls[j].x = Math.max(balls[j].r, Math.min(LOGICAL_SIZE - balls[j].r, balls[j].x + nx * push));
            balls[j].y = Math.max(balls[j].r, Math.min(LOGICAL_SIZE - balls[j].r, balls[j].y + ny * push));
          }
        }
      }
    }
  }

  function drawScene() {
    ctx.clearRect(0, 0, LOGICAL_SIZE, LOGICAL_SIZE);

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.05)';
    ctx.lineWidth = 1;
    for (let x = 40; x < LOGICAL_SIZE; x += 40) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, LOGICAL_SIZE); ctx.stroke();
    }
    for (let y = 40; y < LOGICAL_SIZE; y += 40) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(LOGICAL_SIZE, y); ctx.stroke();
    }

    balls.forEach((b, idx) => {
      ctx.save();
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);

      if (phase === 'memorize') {
        if (b.isTarget) {
          ctx.fillStyle = '#0ea5e9';
          ctx.shadowColor = '#0ea5e9';
          ctx.shadowBlur = 12;
        } else {
          ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
        }
      } else if (phase === 'tracking') {
        ctx.fillStyle = '#e2e8f0';
      } else if (phase === 'recall') {
        if (selectedIndices.has(idx)) {
          ctx.fillStyle = '#38bdf8';
          ctx.shadowColor = '#38bdf8';
          ctx.shadowBlur = 10;
        } else {
          ctx.fillStyle = '#94a3b8';
        }
      } else if (phase === 'feedback') {
        if (b.isTarget && selectedIndices.has(idx)) {
          ctx.fillStyle = '#22c55e';
        } else if (!b.isTarget && selectedIndices.has(idx)) {
          ctx.fillStyle = '#ef4444';
        } else if (b.isTarget && !selectedIndices.has(idx)) {
          ctx.fillStyle = '#eab308';
        } else {
          ctx.fillStyle = 'rgba(255, 255, 255, 0.15)';
        }
      }

      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.4)';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      if (phase === 'memorize' && b.isTarget) {
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.r + 5, 0, Math.PI * 2);
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 2;
        ctx.stroke();
      }

      ctx.restore();
    });

    if (cfg.occluders && phase === 'tracking') {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
      ctx.fillRect(80, 0, 40, LOGICAL_SIZE);
      ctx.fillRect(220, 0, 40, LOGICAL_SIZE);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.15)';
      ctx.strokeRect(80, 0, 40, LOGICAL_SIZE);
      ctx.strokeRect(220, 0, 40, LOGICAL_SIZE);
    }
  }

  function stopTrackingLoop() {
    if (animRafId !== null) {
      cancelAnimationFrame(animRafId);
      animRafId = null;
    }
  }

  function trackingLoop(now) {
    if (isCancelled || phase !== 'tracking') {
      animRafId = null;
      return;
    }
    const dt = lastFrameTime ? Math.min(0.05, (now - lastFrameTime) / 1000) : 0.016;
    lastFrameTime = now;
    updateBalls(dt);
    drawScene();
    animRafId = requestAnimationFrame(trackingLoop);
  }

  function startTrial() {
    if (isCancelled) return;
    if (params.onProgress) {
      params.onProgress(currentTrial + 1, totalTrials);
    }
    phase = 'memorize';
    stopTrackingLoop();
    initBalls();

    promptEl.textContent = t('mot.memorizePrompt');
    actionBar.innerHTML = '';
    drawScene();

    safeTimeout(() => {
      phase = 'tracking';
      promptEl.textContent = t('mot.trackingPrompt');
      lastFrameTime = performance.now();
      animRafId = requestAnimationFrame(trackingLoop);

      const trackMs = (cfg.trackSec || 7) * 1000;
      safeTimeout(() => {
        phase = 'recall';
        stopTrackingLoop();
        separateOverlappingBalls();
        drawScene();
        recallStartTime = performance.now();
        promptEl.textContent = t('mot.recallPrompt');
        renderSubmitBtn();
      }, trackMs);
    }, 2000);
  }

  function renderSubmitBtn() {
    const canSubmit = selectedIndices.size === cfg.targetsCount;
    actionBar.innerHTML = `
      <button id="btn-mot-submit" class="btn btn-primary btn-large" type="button" ${canSubmit ? '' : 'disabled'}>
        ${t('mot.submitBtn')} (${selectedIndices.size} / ${cfg.targetsCount})
      </button>
    `;
    const btn = actionBar.querySelector('#btn-mot-submit');
    btn.addEventListener('click', submitRecall);
  }

  function updateSubmitLabel() {
    const btn = actionBar.querySelector('#btn-mot-submit');
    if (btn) {
      const canSubmit = selectedIndices.size === cfg.targetsCount;
      btn.textContent = `${t('mot.submitBtn')} (${selectedIndices.size} / ${cfg.targetsCount})`;
      btn.disabled = !canSubmit;
    }
  }

  canvas.addEventListener('click', (e) => {
    if (phase !== 'recall' || isCancelled) return;
    const rect = canvas.getBoundingClientRect();
    const scaleX = LOGICAL_SIZE / rect.width;
    const scaleY = LOGICAL_SIZE / rect.height;
    const x = (e.clientX - rect.left) * scaleX;
    const y = (e.clientY - rect.top) * scaleY;

    // Select closest ball within generous hit radius (avoids array-order target bias)
    let hitIdx = -1;
    let bestDist = Infinity;
    balls.forEach((b, idx) => {
      const dist = Math.hypot(b.x - x, b.y - y);
      if (dist <= b.r * 1.75 && dist < bestDist) {
        bestDist = dist;
        hitIdx = idx;
      }
    });

    if (hitIdx >= 0) {
      if (selectedIndices.has(hitIdx)) {
        selectedIndices.delete(hitIdx);
      } else if (selectedIndices.size < cfg.targetsCount) {
        selectedIndices.add(hitIdx);
      }
      drawScene();
      updateSubmitLabel();
    }
  });

  function onKeyDown(e) {
    if (phase !== 'recall' || isCancelled || e.repeat) return;
    if (e.key === 'Enter' && selectedIndices.size === cfg.targetsCount) {
      e.preventDefault();
      submitRecall();
    }
  }
  window.addEventListener('keydown', onKeyDown);

  function submitRecall() {
    if (phase !== 'recall' || isCancelled) return;
    phase = 'feedback';
    const rt = performance.now() - recallStartTime;
    reactionTimes.push(rt);

    let hits = 0;
    selectedIndices.forEach(idx => {
      if (balls[idx]?.isTarget) hits++;
    });

    const targetCount = cfg.targetsCount || 3;
    const trialAcc = hits / targetCount;
    trialAccuracySum += trialAcc;

    if (trialAcc >= 0.75) {
      const res = tracker.registerHit(rt, 9000);
      playCorrect(res.combo);
      triggerHaptic('success');
      if (res.milestoneReached) {
        playComboMilestone(res.multiplier);
      }
      updateHUD(res.multiplier);
      showFloatingScore(canvasCard, `+${res.earned}`, res.multiplier > 1);
    } else {
      tracker.registerMiss();
      updateHUD(1);
      playWrong();
      triggerScreenShake(canvasCard);
      triggerHaptic('error');
    }

    drawScene();
    currentTrial++;

    if (currentTrial < totalTrials) {
      safeTimeout(startTrial, 1400);
    } else {
      safeTimeout(finishGame, 1500);
    }
  }

  function finishGame() {
    if (isCancelled) return;
    stopTrackingLoop();
    window.removeEventListener('keydown', onKeyDown);
    playComplete();
    triggerConfetti(root);

    const correctRatio = totalTrials > 0 ? (trialAccuracySum / totalTrials) : 0;
    const medianRtMs = calculateMedian(reactionTimes);
    const speedBonus = medianRtMs !== null
      ? Math.max(0, Math.min(20, Math.round((7000 - medianRtMs) / 200)))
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

  const cancelCountdown = runCountdown(root, () => {
    startTrial();
  }, () => isCancelled);

  return function unmount() {
    isCancelled = true;
    cancelCountdown();
    stopTrackingLoop();
    clearAllTimeouts();
    window.removeEventListener('keydown', onKeyDown);
    root.innerHTML = '';
  };
}
