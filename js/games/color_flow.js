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
  let animFrameId = null;
  let lastFrameTime = 0;

  const numColors = cfg.colorsCount || 2;
  const activeColorKeys = COLOR_KEYS.slice(0, numColors);
  const numGates = cfg.gatesCount || 1;
  const isSimultaneous = (cfg.simultaneous || 1) >= 2;

  const gates = [];
  for (let i = 0; i < numGates; i++) {
    gates.push({ id: i, dir: 0 });
  }

  root.innerHTML = '';
  const container = document.createElement('div');
  container.className = 'game-workspace color-flow-game';

  const hudBar = document.createElement('div');
  hudBar.className = 'game-hud-bar';
  hudBar.innerHTML = `
    <div class="game-hud-score">
      <span class="game-hud-score-label">${t('gameplay.score')}</span>
      <span id="cf-hud-score" class="game-hud-score-val">0</span>
    </div>
    <div id="cf-hud-combo" class="game-hud-combo">
      <span aria-hidden="true">🔥</span>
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
      if (multiplier >= 4) comboEl.className = 'game-hud-combo active max-combo';
      else if (multiplier > 1) comboEl.className = 'game-hud-combo active';
      else comboEl.className = 'game-hud-combo';
    }
  }

  const banner = document.createElement('div');
  banner.className = 'game-instruction-banner';
  banner.id = 'cf-banner';
  banner.textContent = t('gameplay.flowPrompt');
  container.appendChild(banner);

  const canvasCard = document.createElement('div');
  canvasCard.className = 'cf-canvas-card card';
  const canvas = document.createElement('canvas');
  const LOGICAL_W = 340;
  const LOGICAL_H = 320;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = LOGICAL_W * dpr;
  canvas.height = LOGICAL_H * dpr;
  canvasCard.appendChild(canvas);
  container.appendChild(canvasCard);
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  const controlsBox = document.createElement('div');
  controlsBox.className = 'cf-controls-box';
  container.appendChild(controlsBox);

  root.appendChild(container);

  let activeDroplets = [];
  let trialActive = false;
  let dropletsResolvedInTrial = 0;
  let dropletsNeededInTrial = 1;

  function renderGateButtons() {
    controlsBox.innerHTML = gates.map((g, idx) => `
      <button class="btn btn-secondary cf-gate-btn" data-gate="${g.id}" type="button">
        <span>${t('color_flow.gateBtn', { n: idx + 1 })}</span>
      </button>
    `).join('');

    controlsBox.querySelectorAll('.cf-gate-btn').forEach(b => {
      b.addEventListener('click', () => toggleGate(parseInt(b.dataset.gate, 10)));
    });
  }
  renderGateButtons();

  function toggleGate(gateId) {
    if (!trialActive || isCancelled) return;
    if (gateId < 0 || gateId >= gates.length) return;
    gates[gateId].dir = gates[gateId].dir === 0 ? 1 : 0;
    playTone(540, 0.05);
    triggerHaptic('light');

    if (cfg.reverseGate && gates.length > 1) {
      const adjacent = (gateId + 1) % gates.length;
      gates[adjacent].dir = gates[adjacent].dir === 0 ? 1 : 0;
    }
  }

  function onKeyDown(e) {
    if (!trialActive || isCancelled || e.repeat) return;
    const idx = parseInt(e.key, 10) - 1;
    if (idx >= 0 && idx < gates.length) {
      e.preventDefault();
      toggleGate(idx);
    }
  }
  window.addEventListener('keydown', onKeyDown);

  function getFlaskX(flaskIdx, totalFlasks) {
    const usableW = LOGICAL_W - 72;
    const step = usableW / (totalFlasks - 1 || 1);
    return 36 + flaskIdx * step;
  }

  function createDroplet() {
    const targetColor = activeColorKeys[Math.floor(Math.random() * activeColorKeys.length)];
    let innerColor = null;
    if (cfg.dualTone) {
      const others = activeColorKeys.filter(c => c !== targetColor);
      innerColor = others[Math.floor(Math.random() * others.length)];
    }
    const baseSpeed = 0.28 + Math.min(0.32, (cfg.speedMult - 1) * 0.14);
    return {
      color: targetColor,
      innerColor,
      x: LOGICAL_W / 2,
      y: 10,
      progress: 0,
      baseSpeed,
      spawnTime: performance.now(),
      resolved: false
    };
  }

  function startTrial() {
    if (isCancelled) return;
    trialActive = true;
    dropletsResolvedInTrial = 0;
    dropletsNeededInTrial = (isSimultaneous && currentTrial < totalTrials - 1) ? 2 : 1;

    if (params.onProgress) {
      params.onProgress(currentTrial + 1, totalTrials);
    }

    activeDroplets = [createDroplet()];
    if (dropletsNeededInTrial === 2) {
      safeTimeout(() => {
        if (trialActive && !isCancelled) {
          activeDroplets.push(createDroplet());
        }
      }, 650);
    }

    lastFrameTime = performance.now();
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
      ctx.moveTo(gx + 6, gy);
      ctx.lineTo(gx - 6, gy);
      ctx.lineTo(gx - 2, gy - 5);
    } else {
      ctx.moveTo(gx - 6, gy);
      ctx.lineTo(gx + 6, gy);
      ctx.lineTo(gx + 2, gy - 5);
    }
    ctx.stroke();
  }

  function updateDropletPosition(d, dtSec, flaskY) {
    const midX = LOGICAL_W / 2;
    const speedMultiplier = cfg.surge && d.progress > 0.35 ? 1.55 : 1.0;
    d.progress += d.baseSpeed * speedMultiplier * dtSec;
    const p = Math.min(1, d.progress);

    if (numGates === 1) {
      const f0X = getFlaskX(0, 2);
      const f1X = getFlaskX(1, 2);
      if (p < 0.25) {
        d.x = midX;
        d.y = 10 + (p / 0.25) * 60;
      } else {
        if (d.lockedG0 === undefined) d.lockedG0 = gates[0].dir;
        const bt = (p - 0.25) / 0.75;
        const targetX = d.lockedG0 === 0 ? f0X : f1X;
        d.x = midX + (targetX - midX) * bt;
        d.y = 70 + (flaskY - 20 - 70) * bt;
      }
      return;
    }

    if (numGates === 2 && numColors === 2) {
      // 2 sequential gates for 2 flasks: Gate 0 picks Left/Right lane, Gate 1 swaps or keeps straight
      const leftX = midX - 55;
      const rightX = midX + 55;
      const f0X = getFlaskX(0, 2);
      const f1X = getFlaskX(1, 2);
      if (p < 0.28) {
        d.x = midX;
        d.y = 10 + (p / 0.28) * 55;
      } else if (p < 0.62) {
        if (d.lockedG0 === undefined) d.lockedG0 = gates[0].dir;
        const mt = (p - 0.28) / 0.34;
        const midDest = d.lockedG0 === 0 ? leftX : rightX;
        d.x = midX + (midDest - midX) * mt;
        d.y = 65 + (155 - 65) * mt;
      } else {
        if (d.lockedG0 === undefined) d.lockedG0 = gates[0].dir;
        if (d.lockedG1 === undefined) d.lockedG1 = gates[1].dir;
        const bt = (p - 0.62) / 0.38;
        const startX = d.lockedG0 === 0 ? leftX : rightX;
        // Gate 1 dir=0 keeps lane, dir=1 crosses to opposite flask
        const finalIdx = d.lockedG1 === 0 ? d.lockedG0 : (1 - d.lockedG0);
        const destX = finalIdx === 0 ? f0X : f1X;
        d.x = startX + (destX - startX) * bt;
        d.y = 155 + (flaskY - 20 - 155) * bt;
      }
      return;
    }

    // 3 Gates supporting 3 or 4 flasks consistently
    const branchLeftX = midX - 65;
    const branchRightX = midX + 65;
    const g0 = gates[0];
    const g1 = gates[1] || { dir: 0 };
    const g2 = gates[2] || { dir: 1 };

    if (p < 0.28) {
      d.x = midX;
      d.y = 10 + (p / 0.28) * 60;
    } else if (p < 0.60) {
      if (d.lockedG0 === undefined) d.lockedG0 = g0.dir;
      const mt = (p - 0.28) / 0.32;
      const midTargetX = d.lockedG0 === 0 ? branchLeftX : branchRightX;
      d.x = midX + (midTargetX - midX) * mt;
      d.y = 70 + (150 - 70) * mt;
    } else {
      if (d.lockedG0 === undefined) d.lockedG0 = g0.dir;
      const chosenSub = d.lockedG0 === 0 ? g1 : g2;
      if (d.lockedSub === undefined) d.lockedSub = chosenSub.dir;
      const bt = (p - 0.60) / 0.40;
      const chosenMid = d.lockedG0 === 0 ? branchLeftX : branchRightX;

      let endFlaskIdx;
      if (numColors === 3) {
        endFlaskIdx = d.lockedG0 === 0
          ? (d.lockedSub === 0 ? 0 : 1)
          : (d.lockedSub === 0 ? 1 : 2);
      } else {
        endFlaskIdx = d.lockedG0 === 0
          ? (d.lockedSub === 0 ? 0 : 1)
          : (d.lockedSub === 0 ? 2 : 3);
      }
      const destX = getFlaskX(endFlaskIdx, numColors);
      d.x = chosenMid + (destX - chosenMid) * bt;
      d.y = 150 + (flaskY - 20 - 150) * bt;
    }
  }

  function runGameLoop(now) {
    if (!trialActive || isCancelled) return;
    const dtSec = Math.min(0.05, Math.max(0.001, (now - lastFrameTime) / 1000));
    lastFrameTime = now;

    ctx.clearRect(0, 0, LOGICAL_W, LOGICAL_H);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);

    const totalFlasks = numColors;
    const flaskY = 280;

    for (let f = 0; f < totalFlasks; f++) {
      const fx = getFlaskX(f, totalFlasks);
      const cKey = activeColorKeys[f];
      const col = FLOW_COLORS[cKey];

      ctx.strokeStyle = col;
      ctx.lineWidth = 3;
      ctx.fillStyle = `${col}33`;

      ctx.beginPath();
      ctx.moveTo(fx - 18, flaskY);
      ctx.lineTo(fx - 14, flaskY - 20);
      ctx.lineTo(fx + 14, flaskY - 20);
      ctx.lineTo(fx + 18, flaskY);
      ctx.closePath();
      ctx.stroke();
      ctx.fill();

      ctx.fillStyle = col;
      ctx.font = 'bold 10px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(t('colors.' + cKey), fx, flaskY + 18);
    }

    const midX = LOGICAL_W / 2;
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 14;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    ctx.beginPath();
    ctx.moveTo(midX, 10);
    ctx.lineTo(midX, 70);
    ctx.stroke();

    if (numGates === 1) {
      const f0X = getFlaskX(0, 2);
      const f1X = getFlaskX(1, 2);
      ctx.beginPath();
      ctx.moveTo(midX, 70);
      ctx.lineTo(f0X, flaskY - 20);
      ctx.moveTo(midX, 70);
      ctx.lineTo(f1X, flaskY - 20);
      ctx.stroke();
      drawGateIndicator(midX, 70, gates[0].dir);
    } else if (numGates === 2 && numColors === 2) {
      const leftX = midX - 55;
      const rightX = midX + 55;
      const f0X = getFlaskX(0, 2);
      const f1X = getFlaskX(1, 2);

      ctx.beginPath();
      ctx.moveTo(midX, 65);
      ctx.lineTo(leftX, 155);
      ctx.moveTo(midX, 65);
      ctx.lineTo(rightX, 155);
      ctx.moveTo(leftX, 155);
      ctx.lineTo(f0X, flaskY - 20);
      ctx.moveTo(leftX, 155);
      ctx.lineTo(f1X, flaskY - 20);
      ctx.moveTo(rightX, 155);
      ctx.lineTo(f0X, flaskY - 20);
      ctx.moveTo(rightX, 155);
      ctx.lineTo(f1X, flaskY - 20);
      ctx.stroke();

      drawGateIndicator(midX, 65, gates[0].dir);
      drawGateIndicator(midX, 155, gates[1].dir);
    } else {
      const branchLeftX = midX - 65;
      const branchRightX = midX + 65;
      ctx.beginPath();
      ctx.moveTo(midX, 70);
      ctx.lineTo(branchLeftX, 150);
      ctx.moveTo(midX, 70);
      ctx.lineTo(branchRightX, 150);
      ctx.stroke();

      if (numColors === 3) {
        const fx0 = getFlaskX(0, 3);
        const fx1 = getFlaskX(1, 3);
        const fx2 = getFlaskX(2, 3);
        ctx.beginPath();
        ctx.moveTo(branchLeftX, 150);
        ctx.lineTo(fx0, flaskY - 20);
        ctx.moveTo(branchLeftX, 150);
        ctx.lineTo(fx1, flaskY - 20);
        ctx.moveTo(branchRightX, 150);
        ctx.lineTo(fx1, flaskY - 20);
        ctx.moveTo(branchRightX, 150);
        ctx.lineTo(fx2, flaskY - 20);
        ctx.stroke();
      } else {
        for (let f = 0; f < totalFlasks; f++) {
          const fx = getFlaskX(f, totalFlasks);
          const sourceX = f < 2 ? branchLeftX : branchRightX;
          ctx.beginPath();
          ctx.moveTo(sourceX, 150);
          ctx.lineTo(fx, flaskY - 20);
          ctx.stroke();
        }
      }

      drawGateIndicator(midX, 70, gates[0].dir);
      drawGateIndicator(branchLeftX, 150, gates[1].dir);
      drawGateIndicator(branchRightX, 150, gates[2].dir);
    }

    let pendingArrival = null;
    for (const d of activeDroplets) {
      if (d.resolved) continue;
      updateDropletPosition(d, dtSec, flaskY);

      ctx.shadowColor = FLOW_COLORS[d.color];
      ctx.shadowBlur = 10;
      ctx.fillStyle = FLOW_COLORS[d.color];
      ctx.beginPath();
      ctx.arc(d.x, d.y, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;

      if (d.innerColor) {
        ctx.fillStyle = FLOW_COLORS[d.innerColor];
        ctx.beginPath();
        ctx.arc(d.x, d.y, 5, 0, Math.PI * 2);
        ctx.fill();
      }

      if (d.progress >= 1.0) {
        d.resolved = true;
        pendingArrival = d;
      }
    }

    if (pendingArrival) {
      resolveDroplet(pendingArrival);
    }

    if (trialActive && !isCancelled) {
      animFrameId = requestAnimationFrame(runGameLoop);
    }
  }

  function resolveDroplet(d) {
    let closestFlask = 0;
    let minD = Infinity;
    for (let f = 0; f < activeColorKeys.length; f++) {
      const fx = getFlaskX(f, activeColorKeys.length);
      const dist = Math.abs(d.x - fx);
      if (dist < minD) {
        minD = dist;
        closestFlask = f;
      }
    }

    const landedColor = activeColorKeys[closestFlask];
    const isCorrect = landedColor === d.color;
    const rt = performance.now() - d.spawnTime;

    if (isCorrect) {
      correctCount++;
      reactionTimes.push(rt);
      const res = tracker.registerHit(rt, 6000);
      playCorrect(res.combo);
      triggerHaptic('success');
      showFloatingScore(canvasCard, `+${res.earned}`, res.multiplier > 1);
      if (res.milestoneReached) {
        playComboMilestone(res.multiplier);
      }
      updateHUD(res.multiplier);
      canvasCard.classList.add('correct-flash');
      safeTimeout(() => canvasCard.classList.remove('correct-flash'), 250);
    } else {
      tracker.registerMiss();
      playWrong();
      triggerHaptic('error');
      triggerScreenShake(canvasCard);
      updateHUD(1);
      canvasCard.classList.add('wrong-flash');
      safeTimeout(() => canvasCard.classList.remove('wrong-flash'), 250);
    }

    dropletsResolvedInTrial++;
    if (dropletsResolvedInTrial >= dropletsNeededInTrial) {
      trialActive = false;
      cancelAnimationFrame(animFrameId);
      currentTrial += dropletsNeededInTrial;
      if (currentTrial < totalTrials) {
        safeTimeout(startTrial, 400);
      } else {
        safeTimeout(finishGame, 450);
      }
    }
  }

  function finishGame() {
    trialActive = false;
    cancelAnimationFrame(animFrameId);
    window.removeEventListener('keydown', onKeyDown);
    playComplete();
    triggerConfetti(root);

    const correctRatio = totalTrials > 0 ? Math.min(1, correctCount / totalTrials) : 0;
    const medianRtMs = calculateMedian(reactionTimes);
    const speedBonus = medianRtMs !== null
      ? Math.max(0, Math.min(20, Math.round((4500 - medianRtMs) / 100)))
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

  canvas.addEventListener('click', (e) => {
    if (!trialActive || isCancelled) return;
    const rect = canvas.getBoundingClientRect();
    const clickY = ((e.clientY - rect.top) / rect.height) * LOGICAL_H;
    const clickX = ((e.clientX - rect.left) / rect.width) * LOGICAL_W;

    if (clickY < 115) {
      toggleGate(0);
    } else if (numGates === 2) {
      toggleGate(1);
    } else if (numGates >= 3) {
      toggleGate(clickX < LOGICAL_W / 2 ? 1 : 2);
    }
  });

  const cancelCountdown = runCountdown(root, () => {
    startTrial();
  }, () => isCancelled);

  return function unmount() {
    isCancelled = true;
    trialActive = false;
    cancelCountdown();
    cancelAnimationFrame(animFrameId);
    clearAllTimeouts();
    window.removeEventListener('keydown', onKeyDown);
    root.innerHTML = '';
  };
}
