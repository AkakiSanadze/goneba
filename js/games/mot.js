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

export function mount(root, params, onFinish) {
  const level = clampLevel(params.level);
  const cfg = getLevelConfig(id, level);
  const totalTrials = params.trials || 8;
  const tracker = new ScoreTracker(120);

  let isCancelled = false;
  let activeTimeouts = [];
  let animRafId = null;

  function safeTimeout(fn, ms) {
    const tid = setTimeout(() => {
      activeTimeouts = activeTimeouts.filter(x => x !== tid);
      if (!isCancelled) fn();
    }, ms);
    activeTimeouts.push(tid);
    return tid;
  }

  root.innerHTML = `
    <div class="mot-container">
      <div class="mot-prompt-banner" id="mot-prompt">${t('mot.memorizePrompt')}</div>
      <div class="mot-canvas-card card">
        <canvas id="mot-canvas" class="mot-canvas" width="340" height="340"></canvas>
      </div>
      <div class="mot-action-bar" id="mot-action-bar"></div>
    </div>
  `;

  const canvas = root.querySelector('#mot-canvas');
  const ctx = canvas.getContext('2d');
  const width = canvas.width;
  const height = canvas.height;

  let currentTrial = 0;
  let balls = [];
  let targets = [];
  let selectedIndices = new Set();
  let phase = 'memorize'; // 'memorize' | 'tracking' | 'recall' | 'feedback'
  let trialAccuracySum = 0;
  let reactionTimes = [];
  let recallStartTime = 0;

  function initBalls() {
    const count = cfg.ballsCount || 10;
    const targetCount = cfg.targetsCount || 3;
    const speed = (cfg.speedMult || 1.2) * 1.8;
    const radius = 13;

    balls = [];
    for (let i = 0; i < count; i++) {
      let x, y, overlap;
      do {
        x = radius + Math.random() * (width - radius * 2);
        y = radius + Math.random() * (height - radius * 2);
        overlap = balls.some(b => Math.hypot(b.x - x, b.y - y) < radius * 2.5);
      } while (overlap);

      const angle = Math.random() * Math.PI * 2;
      balls.push({
        id: i,
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        r: radius,
        isTarget: i < targetCount
      });
    }

    targets = balls.filter(b => b.isTarget);
    selectedIndices.clear();
  }

  function updateBalls() {
    const radius = 13;
    for (let i = 0; i < balls.length; i++) {
      const b = balls[i];
      b.x += b.vx;
      b.y += b.vy;

      // Bounce off walls
      if (b.x - radius <= 0) { b.x = radius; b.vx *= -1; }
      if (b.x + radius >= width) { b.x = width - radius; b.vx *= -1; }
      if (b.y - radius <= 0) { b.y = radius; b.vy *= -1; }
      if (b.y + radius >= height) { b.y = height - radius; b.vy *= -1; }

      // Random impulse if chaos enabled
      if (cfg.chaos && Math.random() < 0.015) {
        b.vx += (Math.random() - 0.5) * 1.5;
        b.vy += (Math.random() - 0.5) * 1.5;
      }
    }
  }

  function drawScene() {
    ctx.clearRect(0, 0, width, height);

    // Background grid lines
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.05)';
    ctx.lineWidth = 1;
    for (let x = 40; x < width; x += 40) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, height); ctx.stroke();
    }
    for (let y = 40; y < height; y += 40) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(width, y); ctx.stroke();
    }

    // Draw balls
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
        // Uniform appearance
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
          // Correct Hit
          ctx.fillStyle = '#22c55e';
        } else if (!b.isTarget && selectedIndices.has(idx)) {
          // False Alarm
          ctx.fillStyle = '#ef4444';
        } else if (b.isTarget && !selectedIndices.has(idx)) {
          // Missed Target
          ctx.fillStyle = '#eab308';
        } else {
          ctx.fillStyle = 'rgba(255, 255, 255, 0.15)';
        }
      }

      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.4)';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // Highlight rings
      if (phase === 'memorize' && b.isTarget) {
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.r + 5, 0, Math.PI * 2);
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 2;
        ctx.stroke();
      }

      ctx.restore();
    });

    // Occluders (bars) on high levels
    if (cfg.occluders && phase === 'tracking') {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
      ctx.fillRect(80, 0, 40, height);
      ctx.fillRect(220, 0, 40, height);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.15)';
      ctx.strokeRect(80, 0, 40, height);
      ctx.strokeRect(220, 0, 40, height);
    }
  }

  function loop() {
    if (isCancelled) return;
    if (phase === 'tracking') {
      updateBalls();
    }
    drawScene();
    animRafId = requestAnimationFrame(loop);
  }

  function startTrial() {
    if (isCancelled) return;
    phase = 'memorize';
    initBalls();

    const promptEl = root.querySelector('#mot-prompt');
    if (promptEl) promptEl.textContent = t('mot.memorizePrompt');
    const actionBar = root.querySelector('#mot-action-bar');
    if (actionBar) actionBar.innerHTML = '';

    drawScene();

    // After 2.0s, start tracking
    safeTimeout(() => {
      phase = 'tracking';
      if (promptEl) promptEl.textContent = t('mot.trackingPrompt');

      // Track for trackSec
      const trackMs = (cfg.trackSec || 7) * 1000;
      safeTimeout(() => {
        phase = 'recall';
        recallStartTime = Date.now();
        // Separate overlapping balls
        for (let i = 0; i < balls.length; i++) {
          for (let j = i + 1; j < balls.length; j++) {
            const dist = Math.hypot(balls[i].x - balls[j].x, balls[i].y - balls[j].y);
            if (dist < balls[i].r * 2.2) {
              const angle = Math.atan2(balls[j].y - balls[i].y, balls[j].x - balls[i].x) || (Math.PI / 4);
              balls[j].x = Math.max(balls[j].r, Math.min(width - balls[j].r, balls[j].x + Math.cos(angle) * 14));
              balls[j].y = Math.max(balls[j].r, Math.min(height - balls[j].r, balls[j].y + Math.sin(angle) * 14));
            }
          }
        }
        if (promptEl) promptEl.textContent = t('mot.recallPrompt');
        renderSubmitBtn();
      }, trackMs);
    }, 2000);
  }

  function renderSubmitBtn() {
    const actionBar = root.querySelector('#mot-action-bar');
    if (!actionBar) return;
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
    const btn = root.querySelector('#btn-mot-submit');
    if (btn) {
      const canSubmit = selectedIndices.size === cfg.targetsCount;
      btn.textContent = `${t('mot.submitBtn')} (${selectedIndices.size} / ${cfg.targetsCount})`;
      btn.disabled = !canSubmit;
    }
  }

  canvas.addEventListener('click', (e) => {
    if (phase !== 'recall') return;
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    const x = (e.clientX - rect.left) * scaleX;
    const y = (e.clientY - rect.top) * scaleY;

    // Find clicked ball
    const hitIdx = balls.findIndex(b => Math.hypot(b.x - x, b.y - y) <= b.r * 1.6);
    if (hitIdx >= 0) {
      if (selectedIndices.has(hitIdx)) {
        selectedIndices.delete(hitIdx);
      } else {
        if (selectedIndices.size < cfg.targetsCount) {
          selectedIndices.add(hitIdx);
        }
      }
      drawScene();
      updateSubmitLabel();
    }
  });

  function submitRecall() {
    if (phase !== 'recall') return;
    phase = 'feedback';
    const rt = Date.now() - recallStartTime;
    reactionTimes.push(rt);

    let hits = 0;
    selectedIndices.forEach(idx => {
      if (balls[idx].isTarget) hits++;
    });

    const targetCount = cfg.targetsCount || 3;
    const trialAcc = hits / targetCount;
    trialAccuracySum += trialAcc;

    if (trialAcc >= 0.75) {
      playCorrect();
      tracker.add(1, rt);
      showFloatingScore(root, `+${Math.round(trialAcc * 100)}`, true);
    } else {
      playWrong();
      tracker.add(0, rt);
      triggerScreenShake(root);
      triggerHaptic('error');
    }

    drawScene();
    currentTrial++;
    if (params.onProgress) params.onProgress(currentTrial, totalTrials);

    if (currentTrial < totalTrials) {
      safeTimeout(startTrial, 1400);
    } else {
      safeTimeout(finishGame, 1500);
    }
  }

  function finishGame() {
    cancelAnimationFrame(animRafId);
    playComplete();
    triggerConfetti(root);

    const correctRatio = totalTrials > 0 ? (trialAccuracySum / totalTrials) : 0;
    const medianRtMs = calculateMedian(reactionTimes) || 2500;
    const score = computeScore(correctRatio, level, 12);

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
    loop();
    startTrial();
  }, () => isCancelled);

  return function unmount() {
    isCancelled = true;
    cancelCountdown();
    cancelAnimationFrame(animRafId);
    activeTimeouts.forEach(clearTimeout);
    root.innerHTML = '';
  };
}
