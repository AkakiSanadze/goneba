// Game 15: Estimation (სწრაფი შეფასება — Number Sense & ANS Subitizing)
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

export function mount(root, params, onFinish) {
  const level = clampLevel(params.level);
  const cfg = getLevelConfig(id, level);
  const totalTrials = params.trials || 15;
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

  // Canvas Stage
  const canvasCard = document.createElement('div');
  canvasCard.className = 'est-canvas-card card';
  const canvas = document.createElement('canvas');
  canvas.width = 340;
  canvas.height = 280;
  canvasCard.appendChild(canvas);
  container.appendChild(canvasCard);
  const ctx = canvas.getContext('2d');

  // Answer Buttons
  const controlsBox = document.createElement('div');
  controlsBox.className = 'est-controls-box';
  container.appendChild(controlsBox);

  root.appendChild(container);

  // Generate non-overlapping dots
  function generateDots(counts, radii) {
    const dots = [];
    const pad = 24;
    const w = canvas.width - pad * 2;
    const h = canvas.height - pad * 2;

    const groupKeys = Object.keys(counts);

    for (const g of groupKeys) {
      const count = counts[g];
      const radius = radii[g] || 6;
      const color = GROUP_COLORS[g];

      let placed = 0;
      let attempts = 0;

      while (placed < count && attempts < 500) {
        attempts++;
        const x = pad + Math.random() * w;
        const y = pad + Math.random() * h;

        // Check distance to existing dots
        let collide = false;
        for (const d of dots) {
          const distSq = (d.x - x) ** 2 + (d.y - y) ** 2;
          const minD = d.r + radius + 3;
          if (distSq < minD * minD) {
            collide = true;
            break;
          }
        }

        if (!collide) {
          dots.push({ x, y, r: radius, color, group: g });
          placed++;
        }
      }
    }

    // Shuffle dots so groups interleave
    for (let i = dots.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [dots[i], dots[j]] = [dots[j], dots[i]];
    }

    return dots;
  }

  function startTrial() {
    trialActive = true;
    if (params.onProgress) {
      params.onProgress(currentTrial + 1, totalTrials);
    }
    const groupCount = cfg.groups || 2;
    const ratio = cfg.ratio || 1.5;

    // Base count for larger group
    const baseCount = Math.floor(Math.random() * 8) + 16;
    const smallerCount = Math.max(8, Math.round(baseCount / ratio));

    const counts = {};
    const radii = {};

    if (groupCount === 3) {
      // 3 groups: e.g. blue, gold, green
      const keys = ['blue', 'gold', 'green'];
      const winIdx = Math.floor(Math.random() * 3);
      winningGroup = keys[winIdx];

      counts[winningGroup] = baseCount;
      const otherKeys = keys.filter(k => k !== winningGroup);
      counts[otherKeys[0]] = smallerCount;
      counts[otherKeys[1]] = Math.max(6, Math.round(smallerCount * 0.85));

      for (const k of keys) {
        radii[k] = 6.5;
      }
    } else {
      // 2 groups: blue vs gold
      const winIsBlue = Math.random() < 0.5;
      winningGroup = winIsBlue ? 'blue' : 'gold';
      const losingGroup = winIsBlue ? 'gold' : 'blue';

      counts[winningGroup] = baseCount;
      counts[losingGroup] = smallerCount;

      if (cfg.sizeConfound) {
        // Inverted surface area: smaller count gets bigger dots
        radii[winningGroup] = 5.5;
        radii[losingGroup] = 8.5;
      } else if (cfg.equalArea) {
        // Total surface area matches
        radii[winningGroup] = 6.0;
        radii[losingGroup] = 6.0 * Math.sqrt(baseCount / smallerCount);
      } else {
        radii[winningGroup] = 6.5;
        radii[losingGroup] = 6.5;
      }
    }

    // Render Choice Buttons
    renderButtons(groupCount);

    // Draw Dots on Canvas
    const dots = generateDots(counts, radii);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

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
      if (trialActive && !isCancelled) {
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
        ctx.font = 'bold 36px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('?', canvas.width / 2, canvas.height / 2);
      }
    }, flashMs);
  }

  function renderButtons(groupCount) {
    controlsBox.innerHTML = '';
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
      playCorrect();
      triggerHaptic('success');
      showFloatingScore(canvasCard, `+${res.earned}`);
      if (res.multiplier > 1 && res.combo % 3 === 0) {
        playComboMilestone(res.multiplier);
      }
      updateHUD(res.multiplier);
      canvasCard.classList.add('correct-flash');
      safeTimeout(() => canvasCard.classList.remove('correct-flash'), 250);
    } else {
      const res = tracker.registerMiss();
      playWrong();
      triggerHaptic('error');
      triggerScreenShake(canvasCard);
      updateHUD(1);
      canvasCard.classList.add('wrong-flash');
      safeTimeout(() => canvasCard.classList.remove('wrong-flash'), 250);
    }

    currentTrial++;
    if (currentTrial < totalTrials) {
      safeTimeout(startTrial, 400);
    } else {
      safeTimeout(finishGame, 450);
    }
  }

  function finishGame() {
    playComplete();
    triggerConfetti(root);

    const correctRatio = totalTrials > 0 ? (correctCount / totalTrials) : 0;
    const medianRtMs = calculateMedian(reactionTimes) || 1200;
    const speedBonus = Math.max(0, Math.min(20, Math.round((1600 - medianRtMs) / 40)));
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
    if (!trialActive) return;
    const groupCount = cfg.groups || 2;
    if (e.key === '1' || e.key === 'ArrowLeft') {
      handleChoice('blue');
    } else if (e.key === '2' || e.key === 'ArrowRight') {
      handleChoice('gold');
    } else if (e.key === '3' && groupCount === 3) {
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
    clearAllTimeouts();
    window.removeEventListener('keydown', onKeyDown);
    root.innerHTML = '';
  };
}
