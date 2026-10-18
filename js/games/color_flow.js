// Game 17: Color Flow (ფერების ნაკადი — Pipeline Sorter)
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

export const id = 'color_flow';
export const domain = 'color_flow';

export function defaultParams() {
  return { level: 1, trials: 10 };
}

const FLOW_COLORS = {
  red: '#ef4444',
  blue: '#3b82f6',
  green: '#22c55e',
  yellow: '#eab308'
};

const COLOR_KEYS = ['red', 'blue', 'green', 'yellow'];

export function mount(root, params, onFinish) {
  const level = clampLevel(params.level);
  const cfg = getLevelConfig(id, level);
  const totalTrials = params.trials || 10;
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
  let animFrameId = null;

  const numColors = cfg.colorsCount || 2;
  const activeColorKeys = COLOR_KEYS.slice(0, numColors);

  // Gates configuration
  const numGates = cfg.gatesCount || 1;
  const gates = [];
  for (let i = 0; i < numGates; i++) {
    gates.push({ id: i, dir: 0 }); // 0: left, 1: right
  }

  root.innerHTML = '';
  const container = document.createElement('div');
  container.className = 'game-workspace color-flow-game';

  // HUD bar
  const hudBar = document.createElement('div');
  hudBar.className = 'game-hud-bar';
  hudBar.innerHTML = `
    <div class="game-hud-score">
      <span class="game-hud-score-label">${t('gameplay.score')}</span>
      <span id="cf-hud-score" class="game-hud-score-val">0</span>
    </div>
    <div id="cf-hud-combo" class="game-hud-combo">
      <span>🔥</span>
      <span id="cf-hud-combo-val">1x</span>
    </div>
  `;
  container.appendChild(hudBar);

  const scoreValEl = hudBar.querySelector('#cf-hud-score');
  const comboEl = hudBar.querySelector('#cf-hud-combo');
  const comboValEl = hudBar.querySelector('#cf-hud-combo-val');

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
  banner.id = 'cf-banner';
  banner.textContent = t('gameplay.flowPrompt');
  container.appendChild(banner);

  // Canvas Stage
  const canvasCard = document.createElement('div');
  canvasCard.className = 'cf-canvas-card card';
  const canvas = document.createElement('canvas');
  canvas.width = 340;
  canvas.height = 320;
  canvasCard.appendChild(canvas);
  container.appendChild(canvasCard);
  const ctx = canvas.getContext('2d');

  // Interactive Gate Switch Buttons
  const controlsBox = document.createElement('div');
  controlsBox.className = 'cf-controls-box';
  container.appendChild(controlsBox);

  root.appendChild(container);

  // Active rolling droplet
  let droplet = null;
  let trialActive = false;

  function renderGateButtons() {
    controlsBox.innerHTML = gates.map((g, idx) => `
      <button class="btn btn-secondary cf-gate-btn" data-gate="${g.id}" type="button">
        <span>🔄 ისარი ${idx + 1}</span>
      </button>
    `).join('');

    const btns = controlsBox.querySelectorAll('.cf-gate-btn');
    btns.forEach(b => {
      b.addEventListener('click', () => toggleGate(parseInt(b.dataset.gate, 10)));
    });
  }

  function toggleGate(gateId) {
    if (gateId < 0 || gateId >= gates.length) return;
    gates[gateId].dir = gates[gateId].dir === 0 ? 1 : 0;
    playTone(540, 0.05);
    triggerHaptic('success');

    // Twist: Coupled reverse gate in L15
    if (cfg.reverseGate && gates.length > 1) {
      const adjacent = (gateId + 1) % gates.length;
      gates[adjacent].dir = gates[adjacent].dir === 0 ? 1 : 0;
    }
  }

  function getFlaskX(flaskIdx, totalFlasks) {
    const usableW = canvas.width - 60;
    const step = usableW / (totalFlasks - 1 || 1);
    return 30 + flaskIdx * step;
  }

  function startTrial() {
    trialActive = true;
    if (params.onProgress) {
      params.onProgress(currentTrial + 1, totalTrials);
    }
    const targetColor = activeColorKeys[Math.floor(Math.random() * activeColorKeys.length)];

    droplet = {
      color: targetColor,
      y: 20,
      x: canvas.width / 2,
      progress: 0,
      speed: (cfg.speedMult || 1.0) * (cfg.surge ? 1.8 : 1.0)
    };

    renderGateButtons();
    trialStartTime = performance.now();
    runGameLoop();
  }

  function runGameLoop() {
    if (!trialActive || isCancelled) return;

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    const totalFlasks = numColors;
    const flaskY = 280;

    // Draw Flasks at bottom
    for (let f = 0; f < totalFlasks; f++) {
      const fx = getFlaskX(f, totalFlasks);
      const cKey = activeColorKeys[f];
      const col = FLOW_COLORS[cKey];

      ctx.strokeStyle = col;
      ctx.lineWidth = 3;
      ctx.fillStyle = `${col}33`;

      // Flask beaker shape
      ctx.beginPath();
      ctx.moveTo(fx - 18, flaskY);
      ctx.lineTo(fx - 14, flaskY - 20);
      ctx.lineTo(fx + 14, flaskY - 20);
      ctx.lineTo(fx + 18, flaskY);
      ctx.closePath();
      ctx.stroke();
      ctx.fill();

      // Color label
      ctx.fillStyle = col;
      ctx.font = 'bold 10px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(cKey.toUpperCase(), fx, flaskY + 18);
    }

    // Draw Pipes and Gate Flippers
    const midX = canvas.width / 2;
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 14;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // Main top pipe
    ctx.beginPath();
    ctx.moveTo(midX, 10);
    ctx.lineTo(midX, 60);
    ctx.stroke();

    if (numGates === 1) {
      // 1 Gate at (midX, 70) splitting to 2 flasks
      const g0 = gates[0];
      const f0X = getFlaskX(0, 2);
      const f1X = getFlaskX(1, 2);

      // Pipe branches
      ctx.beginPath();
      ctx.moveTo(midX, 70);
      ctx.lineTo(f0X, flaskY - 20);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(midX, 70);
      ctx.lineTo(f1X, flaskY - 20);
      ctx.stroke();

      // Gate switch indicator
      drawGateIndicator(midX, 70, g0.dir);

      // Update droplet path
      droplet.progress += 0.007 * droplet.speed;
      const t = droplet.progress;

      if (t < 0.25) {
        droplet.x = midX;
        droplet.y = 10 + (t / 0.25) * 60;
      } else {
        if (droplet.lockedG0 === undefined) droplet.lockedG0 = g0.dir;
        const branchT = (t - 0.25) / 0.75;
        const targetX = droplet.lockedG0 === 0 ? f0X : f1X;
        droplet.x = midX + (targetX - midX) * branchT;
        droplet.y = 70 + (flaskY - 20 - 70) * branchT;
      }
    } else {
      // Multi-gate branching
      const g0 = gates[0];
      const g1 = gates[1] || { dir: 0 };
      const g2 = gates[2] || { dir: 1 };

      const branchLeftX = midX - 60;
      const branchRightX = midX + 60;

      ctx.beginPath();
      ctx.moveTo(midX, 70);
      ctx.lineTo(branchLeftX, 150);
      ctx.moveTo(midX, 70);
      ctx.lineTo(branchRightX, 150);
      ctx.stroke();

      for (let f = 0; f < totalFlasks; f++) {
        const fx = getFlaskX(f, totalFlasks);
        const sourceX = f < totalFlasks / 2 ? branchLeftX : branchRightX;
        ctx.beginPath();
        ctx.moveTo(sourceX, 150);
        ctx.lineTo(fx, flaskY - 20);
        ctx.stroke();
      }

      drawGateIndicator(midX, 70, g0.dir);
      drawGateIndicator(branchLeftX, 150, g1.dir);
      drawGateIndicator(branchRightX, 150, g2.dir);

      // Droplet route logic
      droplet.progress += 0.007 * droplet.speed;
      const t = droplet.progress;

      if (t < 0.3) {
        droplet.x = midX;
        droplet.y = 10 + (t / 0.3) * 60;
      } else if (t < 0.6) {
        if (droplet.lockedG0 === undefined) droplet.lockedG0 = g0.dir;
        const midT = (t - 0.3) / 0.3;
        const midTargetX = droplet.lockedG0 === 0 ? branchLeftX : branchRightX;
        droplet.x = midX + (midTargetX - midX) * midT;
        droplet.y = 70 + (150 - 70) * midT;
      } else {
        if (droplet.lockedG0 === undefined) droplet.lockedG0 = g0.dir;
        const chosenSub = droplet.lockedG0 === 0 ? g1 : g2;
        if (droplet.lockedSub === undefined) droplet.lockedSub = chosenSub.dir;
        const bottomT = (t - 0.6) / 0.4;
        const chosenMid = droplet.lockedG0 === 0 ? branchLeftX : branchRightX;
        const endFlaskIdx = droplet.lockedG0 === 0
          ? (droplet.lockedSub === 0 ? 0 : 1)
          : (droplet.lockedSub === 0 ? Math.min(2, totalFlasks - 2) : totalFlasks - 1);
        const destX = getFlaskX(endFlaskIdx, totalFlasks);

        droplet.x = chosenMid + (destX - chosenMid) * bottomT;
        droplet.y = 150 + (flaskY - 20 - 150) * bottomT;
      }
    }

    // Draw Rolling Droplet
    ctx.shadowColor = FLOW_COLORS[droplet.color];
    ctx.shadowBlur = 10;
    ctx.fillStyle = FLOW_COLORS[droplet.color];
    ctx.beginPath();
    ctx.arc(droplet.x, droplet.y, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;

    // Check arrival at bottom
    if (droplet.progress >= 1.0) {
      checkDropletArrival();
      return;
    }

    animFrameId = requestAnimationFrame(runGameLoop);
  }

  function drawGateIndicator(gx, gy, dir) {
    ctx.fillStyle = '#0a84ff';
    ctx.beginPath();
    ctx.arc(gx, gy, 12, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3;
    ctx.beginPath();
    if (dir === 0) {
      // Pointing Left
      ctx.moveTo(gx + 6, gy);
      ctx.lineTo(gx - 6, gy);
      ctx.lineTo(gx - 2, gy - 5);
    } else {
      // Pointing Right
      ctx.moveTo(gx - 6, gy);
      ctx.lineTo(gx + 6, gy);
      ctx.lineTo(gx + 2, gy - 5);
    }
    ctx.stroke();
  }

  function checkDropletArrival() {
    trialActive = false;
    cancelAnimationFrame(animFrameId);

    // Determine which flask droplet landed in
    let closestFlask = 0;
    let minD = Infinity;
    for (let f = 0; f < activeColorKeys.length; f++) {
      const fx = getFlaskX(f, activeColorKeys.length);
      const d = Math.abs(droplet.x - fx);
      if (d < minD) {
        minD = d;
        closestFlask = f;
      }
    }

    const landedColor = activeColorKeys[closestFlask];
    const isCorrect = landedColor === droplet.color;
    const rt = performance.now() - trialStartTime;

    if (isCorrect) {
      correctCount++;
      reactionTimes.push(rt);
      const res = tracker.registerHit(rt, 6000);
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
    cancelAnimationFrame(animFrameId);
    playComplete();
    triggerConfetti(root);

    const correctRatio = totalTrials > 0 ? (correctCount / totalTrials) : 0;
    const medianRtMs = calculateMedian(reactionTimes) || 3000;
    const speedBonus = Math.max(0, Math.min(20, Math.round((4500 - medianRtMs) / 100)));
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

  canvas.addEventListener('click', (e) => {
    const rect = canvas.getBoundingClientRect();
    const clickY = ((e.clientY - rect.top) / rect.height) * canvas.height;
    if (clickY < 120) {
      toggleGate(0);
    } else {
      const clickX = ((e.clientX - rect.left) / rect.width) * canvas.width;
      if (clickX < canvas.width / 2) {
        toggleGate(1);
      } else {
        toggleGate(2);
      }
    }
  });

  const cancelCountdown = runCountdown(root, () => {
    startTrial();
  }, () => isCancelled);

  return function unmount() {
    isCancelled = true;
    cancelCountdown();
    cancelAnimationFrame(animFrameId);
    clearAllTimeouts();
    root.innerHTML = '';
  };
}
