// Game 15: Estimation (სწრაფი შეფასება — Number Sense & ANS Subitizing)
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
  triggerConfetti,
  shuffleArray
} from './base.js';
import { clampLevel, getLevelConfig, computeScore } from '../levels.js';

export const id = 'estimation';
export const domain = 'estimation';

export function defaultParams() {
  return { level: 1, trials: 15 };
}

const GROUP_COLORS = {
  blue: '#0a84ff',
  gold: '#f59e0b',
  green: '#22c55e'
};

const CANVAS_W = 340;
const CANVAS_H = 280;

export function mount(root, params, onFinish) {
  const level = clampLevel(params.level);
  const cfg = getLevelConfig(id, level);
  const totalTrials = params.trials || 15;
  const groupCount = cfg.groups || 2;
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
  let currentTrial = 0;
  let correctCount = 0;
  const reactionTimes = [];
  let trialStartTime = 0;
  let trialActive = false;
  let winningGroup = null;
  let flashTimer = null;

  root.innerHTML = '';
  const container = document.createElement('div');
  container.className = 'game-workspace estimation-game';

  // HUD bar
  const hudBar = document.createElement('div');
  hudBar.className = 'game-hud-bar';
  hudBar.innerHTML = `
    <div class="game-hud-score">
      <span class="game-hud-score-label">${t('gameplay.score')}</span>
      <span id="est-hud-score" class="game-hud-score-val">0</span>
    </div>
    <div id="est-hud-combo" class="game-hud-combo">
      <span>🔥</span>
      <span id="est-hud-combo-val">1x</span>
    </div>
  `;
  container.appendChild(hudBar);

  const scoreValEl = hudBar.querySelector('#est-hud-score');
  const comboEl = hudBar.querySelector('#est-hud-combo');
  const comboValEl = hudBar.querySelector('#est-hud-combo-val');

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

  // Instruction banner
  const banner = document.createElement('div');
  banner.className = 'game-instruction-banner';
  banner.id = 'est-banner';
  banner.textContent = t('gameplay.estimationPrompt');
  container.appendChild(banner);

  // Canvas Stage (HiDPI scaled)
  const canvasCard = document.createElement('div');
  canvasCard.className = 'est-canvas-card card';
  const canvas = document.createElement('canvas');
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = CANVAS_W * dpr;
  canvas.height = CANVAS_H * dpr;
  canvas.style.width = '100%';
  canvas.style.maxWidth = `${CANVAS_W}px`;
  canvas.style.aspectRatio = `${CANVAS_W} / ${CANVAS_H}`;
  canvasCard.appendChild(canvas);
  container.appendChild(canvasCard);
  const ctx = canvas.getContext('2d');
  ctx.scale(dpr, dpr);

  // Answer Buttons (rendered once)
  const controlsBox = document.createElement('div');
  controlsBox.className = 'est-controls-box';
  container.appendChild(controlsBox);

  const activeKeys = groupCount === 3 ? ['blue', 'gold', 'green'] : ['blue', 'gold'];
  const labels = {
    blue: t('gameplay.estimationBlue') || 'Blue',
    gold: t('gameplay.estimationGold') || 'Gold',
    green: t('gameplay.estimationGreen') || 'Green'
  };

  activeKeys.forEach((k, idx) => {
    const btn = document.createElement('button');
    btn.className = `btn est-choice-btn est-btn-${k}`;
    btn.dataset.group = k;
    btn.type = 'button';
    btn.innerHTML = `
      <span class="est-dot-indicator" style="background: ${GROUP_COLORS[k]}"></span>
      <span>${labels[k]} [${idx + 1}]</span>
    `;
    btn.addEventListener('click', () => handleChoice(k));
    controlsBox.appendChild(btn);
  });

  root.appendChild(container);

  function collides(dots, x, y, radius, gap) {
    for (const d of dots) {
      const dx = d.x - x;
      const dy = d.y - y;
      const minD = d.r + radius + gap;
      if (dx * dx + dy * dy < minD * minD) return true;
    }
    return false;
  }

  // Generate guaranteed-count dots with clustered/tight variants
  function generateDots(counts, radii) {
    const dots = [];
    const pad = cfg.tight ? 44 : 24;
    const w = CANVAS_W - pad * 2;
    const h = CANVAS_H - pad * 2;
    const minGap = cfg.tight ? 1.2 : 3;

    // Optional spatial clusters per group
    const groupClusters = {};
    if (cfg.clustered) {
      for (const g of Object.keys(counts)) {
        const numClusters = 2 + Math.floor(Math.random() * 2);
        const centers = [];
        for (let c = 0; c < numClusters; c++) {
          centers.push({
            x: pad + 32 + Math.random() * (w - 64),
            y: pad + 32 + Math.random() * (h - 64)
          });
        }
        groupClusters[g] = centers;
      }
    }

    // Build interleaved placement queue so no group gets placement priority
    const queue = [];
    for (const g of Object.keys(counts)) {
      for (let i = 0; i < counts[g]; i++) {
        queue.push(g);
      }
    }
    const shuffledQueue = shuffleArray(queue);

    for (const g of shuffledQueue) {
      const radius = radii[g] || 6;
      const color = GROUP_COLORS[g];
      let placed = false;

      const samplePos = (tightCluster) => {
        if (cfg.clustered && tightCluster) {
          const centers = groupClusters[g];
          const center = centers[Math.floor(Math.random() * centers.length)];
          const angle = Math.random() * Math.PI * 2;
          const dist = Math.random() * 44;
          return {
            x: Math.max(pad, Math.min(CANVAS_W - pad, center.x + Math.cos(angle) * dist)),
            y: Math.max(pad, Math.min(CANVAS_H - pad, center.y + Math.sin(angle) * dist))
          };
        }
        return {
          x: pad + Math.random() * w,
          y: pad + Math.random() * h
        };
      };

      // Pass 1: normal gap
      for (let attempt = 0; attempt < 350 && !placed; attempt++) {
        const { x, y } = samplePos(true);
        if (!collides(dots, x, y, radius, minGap)) {
          dots.push({ x, y, r: radius, color, group: g });
          placed = true;
        }
      }

      // Pass 2: relaxed uniform gap
      for (let attempt = 0; attempt < 250 && !placed; attempt++) {
        const { x, y } = samplePos(false);
        if (!collides(dots, x, y, radius, 0.5)) {
          dots.push({ x, y, r: radius, color, group: g });
          placed = true;
        }
      }

      // Pass 3: guaranteed placement (minimal center overlap <= 1.2*r)
      if (!placed) {
        let bestX = pad + w / 2;
        let bestY = pad + h / 2;
        let bestMinDist = -1;
        for (let attempt = 0; attempt < 60; attempt++) {
          const { x, y } = samplePos(false);
          let minDist = Infinity;
          for (const d of dots) {
            const dist = Math.hypot(d.x - x, d.y - y) - (d.r + radius);
            if (dist < minDist) minDist = dist;
          }
          if (minDist > bestMinDist) {
            bestMinDist = minDist;
            bestX = x;
            bestY = y;
          }
        }
        dots.push({ x: bestX, y: bestY, r: radius, color, group: g });
      }
    }

    return shuffleArray(dots);
  }

  function startTrial() {
    if (isCancelled) return;
    trialActive = true;
    if (params.onProgress) {
      params.onProgress(currentTrial + 1, totalTrials);
    }
    const ratio = cfg.ratio || 1.5;

    // Base count for larger group (slightly denser on tight/low ratios so winner differs by >= 2 dots)
    const minBase = ratio <= 1.15 ? 20 : 16;
    const baseCount = Math.floor(Math.random() * 8) + minBase;
    const smallerCount = Math.min(baseCount - 2, Math.max(8, Math.round(baseCount / ratio)));

    const counts = {};
    const radii = {};

    if (groupCount === 3) {
      const keys = ['blue', 'gold', 'green'];
      const winIdx = Math.floor(Math.random() * 3);
      winningGroup = keys[winIdx];

      counts[winningGroup] = baseCount;
      const otherKeys = keys.filter(k => k !== winningGroup);
      counts[otherKeys[0]] = smallerCount;
      counts[otherKeys[1]] = Math.max(6, Math.round(smallerCount * 0.85));

      if (cfg.sizeConfound) {
        radii[winningGroup] = 5.2;
        radii[otherKeys[0]] = 8.2;
        radii[otherKeys[1]] = 8.6;
      } else {
        for (const k of keys) {
          radii[k] = 6.2;
        }
      }
    } else {
      const winIsBlue = Math.random() < 0.5;
      winningGroup = winIsBlue ? 'blue' : 'gold';
      const losingGroup = winIsBlue ? 'gold' : 'blue';

      counts[winningGroup] = baseCount;
      counts[losingGroup] = smallerCount;

      if (cfg.sizeConfound) {
        radii[winningGroup] = 5.2;
        radii[losingGroup] = 8.5;
      } else if (cfg.equalArea) {
        radii[winningGroup] = 6.0;
        radii[losingGroup] = 6.0 * Math.sqrt(baseCount / smallerCount);
      } else {
        radii[winningGroup] = cfg.tight ? 5.6 : 6.5;
        radii[losingGroup] = cfg.tight ? 5.6 : 6.5;
      }
    }

    // Draw Dots on Canvas
    const dots = generateDots(counts, radii);
    ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

    for (const d of dots) {
      ctx.beginPath();
      ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
      ctx.fillStyle = d.color;
      ctx.fill();
    }

    trialStartTime = performance.now();

    // Flash timer: clear dots after flashMs
    const flashMs = cfg.flashMs || 600;
    if (flashTimer) clearTimeout(flashTimer);
    flashTimer = safeTimeout(() => {
      flashTimer = null;
      if (trialActive && !isCancelled) {
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
        ctx.font = 'bold 36px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('?', CANVAS_W / 2, CANVAS_H / 2);
      }
    }, flashMs);
  }

  function handleChoice(chosenGroup) {
    if (!trialActive || isCancelled) return;
    trialActive = false;
    if (flashTimer) {
      clearTimeout(flashTimer);
      flashTimer = null;
    }

    const rt = performance.now() - trialStartTime;
    const isCorrect = chosenGroup === winningGroup;

    if (isCorrect) {
      correctCount++;
      reactionTimes.push(rt);
      const res = tracker.registerHit(rt, 3000);
      playCorrect(res.combo);
      triggerHaptic('success');
      showFloatingScore(canvasCard, `+${res.earned}`);
      if (res.milestoneReached) {
        playComboMilestone(res.multiplier);
      }
      updateHUD(res.multiplier);
      canvasCard.classList.add('correct-flash');
      safeTimeout(() => canvasCard.classList.remove('correct-flash'), 240);
    } else {
      tracker.registerMiss();
      playWrong();
      triggerHaptic('error');
      triggerScreenShake(canvasCard);
      updateHUD(1);
      canvasCard.classList.add('wrong-flash');
      safeTimeout(() => canvasCard.classList.remove('wrong-flash'), 240);
    }

    currentTrial++;
    const nextDelay = cfg.rapid ? 200 : 400;
    if (currentTrial < totalTrials) {
      safeTimeout(startTrial, nextDelay);
    } else {
      safeTimeout(finishGame, 420);
    }
  }

  function finishGame() {
    if (isCancelled) return;
    trialActive = false;
    window.removeEventListener('keydown', onKeyDown);
    playComplete();
    triggerConfetti(root);

    const correctRatio = totalTrials > 0 ? (correctCount / totalTrials) : 0;
    const medianRtMs = calculateMedian(reactionTimes);
    const speedBonus = medianRtMs !== null ? Math.max(0, Math.min(20, Math.round((1600 - medianRtMs) / 40))) : 0;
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
    if (!trialActive || isCancelled || e.repeat) return;
    if (e.key === '1' || e.key === 'ArrowLeft') {
      e.preventDefault();
      handleChoice('blue');
    } else if (e.key === '2' || (groupCount === 2 && e.key === 'ArrowRight') || (groupCount === 3 && e.key === 'ArrowDown')) {
      e.preventDefault();
      handleChoice('gold');
    } else if (groupCount === 3 && (e.key === '3' || e.key === 'ArrowRight')) {
      e.preventDefault();
      handleChoice('green');
    }
  }

  window.addEventListener('keydown', onKeyDown);

  const cancelCountdown = runCountdown(root, () => {
    startTrial();
  }, () => isCancelled);

  return function unmount() {
    isCancelled = true;
    cancelCountdown();
    if (flashTimer) {
      clearTimeout(flashTimer);
      flashTimer = null;
    }
    clearAllTimeouts();
    window.removeEventListener('keydown', onKeyDown);
    root.innerHTML = '';
  };
}
