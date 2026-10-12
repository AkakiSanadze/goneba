// Game: Spatial (სივრცითი — Mind Rotation)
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

export const id = 'spatial';
export const domain = 'spatial';

export function defaultParams() {
  return { level: 1, trials: 10 };
}

// 12 verified asymmetric polyominoes (4 to 6 blocks)
const POLYOMINOES = [
  // L-tetromino
  { name: 'L4', blocks: [[0, 0], [1, 0], [2, 0], [2, 1]] },
  // J-tetromino
  { name: 'J4', blocks: [[0, 1], [1, 1], [2, 1], [2, 0]] },
  // F-pentomino
  { name: 'F5', blocks: [[1, 0], [2, 0], [0, 1], [1, 1], [1, 2]] },
  // P-pentomino
  { name: 'P5', blocks: [[0, 0], [1, 0], [0, 1], [1, 1], [0, 2]] },
  // L-pentomino
  { name: 'L5', blocks: [[0, 0], [1, 0], [2, 0], [3, 0], [3, 1]] },
  // Y-pentomino
  { name: 'Y5', blocks: [[0, 1], [1, 1], [2, 1], [3, 1], [1, 0]] },
  // N-pentomino
  { name: 'N5', blocks: [[0, 0], [1, 0], [1, 1], [2, 1], [3, 1]] },
  // Z-pentomino
  { name: 'Z5', blocks: [[0, 0], [1, 0], [1, 1], [1, 2], [2, 2]] },
  // Hexomino 1
  { name: 'H6_1', blocks: [[0, 0], [1, 0], [2, 0], [2, 1], [3, 1], [3, 2]] },
  // Hexomino 2
  { name: 'H6_2', blocks: [[0, 0], [1, 0], [1, 1], [1, 2], [2, 2], [2, 3]] },
  // Hexomino 3
  { name: 'H6_3', blocks: [[0, 0], [0, 1], [1, 1], [2, 1], [2, 2], [2, 3]] },
  // Hexomino 4
  { name: 'H6_4', blocks: [[0, 1], [1, 0], [1, 1], [1, 2], [2, 2], [3, 2]] }
];

export function mount(root, params, onFinish) {
  const level = Math.min(10, Math.max(1, params.level || 1));
  const totalTrials = params.trials || 10;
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

  const tracker = new ScoreTracker(130);
  let currentTrialIndex = 0;
  let correctCount = 0;
  const reactionTimes = [];
  let trialStartTime = 0;
  let trialActive = false;
  let currentCorrectId = -1;
  let currentOptionButtons = [];

  // Setup DOM container
  root.innerHTML = '';
  const container = document.createElement('div');
  container.className = 'game-workspace spatial-game';

  // In-Game Arcade HUD bar
  const hudBar = document.createElement('div');
  hudBar.className = 'game-hud-bar';
  hudBar.innerHTML = `
    <div class="game-hud-score">
      <span class="game-hud-score-label">${t('gameplay.score')}</span>
      <span id="spa-hud-score" class="game-hud-score-val">0</span>
    </div>
    <div id="spa-hud-combo" class="game-hud-combo">
      <span>🔥</span>
      <span id="spa-hud-combo-val">1x</span>
    </div>
  `;
  container.appendChild(hudBar);

  const scoreValEl = hudBar.querySelector('#spa-hud-score');
  const comboEl = hudBar.querySelector('#spa-hud-combo');
  const comboValEl = hudBar.querySelector('#spa-hud-combo-val');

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
  promptEl.textContent = t('gameplay.spatialPrompt');
  container.appendChild(promptEl);

  // Reference shape card
  const refCardEl = document.createElement('div');
  refCardEl.className = 'spatial-ref-card';
  container.appendChild(refCardEl);

  // 4 Options grid
  const optionsGrid = document.createElement('div');
  optionsGrid.className = 'spatial-options-grid';
  container.appendChild(optionsGrid);

  root.appendChild(container);

  function notifyProgress() {
    if (params.onProgress) {
      params.onProgress(currentTrialIndex + 1, totalTrials);
    }
  }

  // Generate SVG string for polyomino
  function renderShapeSVG(blocks, rotationAngle = 0, isMirrored = false, size = 120) {
    let transformed = blocks.map(([x, y]) => [isMirrored ? -x : x, y]);

    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    transformed.forEach(([x, y]) => {
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    });

    const blockSize = 20;
    const padding = 2;
    const shapeW = (maxX - minX + 1) * blockSize;
    const shapeH = (maxY - minY + 1) * blockSize;

    const cx = size / 2;
    const cy = size / 2;
    const offX = cx - shapeW / 2;
    const offY = cy - shapeH / 2;

    const rects = transformed.map(([x, y]) => {
      const rx = offX + (x - minX) * blockSize;
      const ry = offY + (y - minY) * blockSize;
      return `<rect x="${rx + padding}" y="${ry + padding}" width="${blockSize - padding * 2}" height="${blockSize - padding * 2}" rx="5" ry="5" class="poly-square" />`;
    }).join('');

    return `
      <svg class="spatial-svg" viewBox="0 0 ${size} ${size}" width="${size}" height="${size}" aria-hidden="true">
        <g transform="rotate(${rotationAngle}, ${cx}, ${cy})">
          ${rects}
        </g>
      </svg>
    `;
  }

  function pickRotationAngle() {
    if (level <= 3) {
      const angles = [90, 180, 270];
      return angles[Math.floor(Math.random() * angles.length)];
    } else {
      const angles = [30, 60, 120, 150, 210, 240, 300, 330];
      return angles[Math.floor(Math.random() * angles.length)];
    }
  }

  function generateTrial() {
    const baseIdx = Math.floor(Math.random() * POLYOMINOES.length);
    const basePoly = POLYOMINOES[baseIdx];

    const targetAngle = pickRotationAngle();
    const distractorAngle1 = pickRotationAngle();
    let distractorAngle2 = pickRotationAngle();
    if (distractorAngle2 === distractorAngle1) {
      distractorAngle2 = (distractorAngle1 + 90) % 360;
    }

    const otherCandidates = POLYOMINOES.filter((_, idx) => idx !== baseIdx);
    const otherPoly = otherCandidates[Math.floor(Math.random() * otherCandidates.length)];
    const distractorAngle3 = pickRotationAngle();

    const options = [
      { id: 'correct', blocks: basePoly.blocks, angle: targetAngle, mirrored: false, isCorrect: true },
      { id: 'mirror1', blocks: basePoly.blocks, angle: distractorAngle1, mirrored: true, isCorrect: false },
      { id: 'mirror2', blocks: basePoly.blocks, angle: distractorAngle2, mirrored: true, isCorrect: false },
      { id: 'other', blocks: otherPoly.blocks, angle: distractorAngle3, mirrored: false, isCorrect: false }
    ];

    options.sort(() => Math.random() - 0.5);

    return { basePoly, options };
  }

  function renderTrial(trial) {
    currentOptionButtons = [];

    // Render reference shape
    refCardEl.innerHTML = `
      <span class="ref-label">${t('spatial.refLabel')}</span>
      ${renderShapeSVG(trial.basePoly.blocks, 0, false, 120)}
    `;

    // Render options
    optionsGrid.innerHTML = '';
    trial.options.forEach((opt, idx) => {
      if (opt.isCorrect) {
        currentCorrectId = idx;
      }

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'spatial-option-btn';
      btn.dataset.index = idx;
      btn.dataset.correct = opt.isCorrect ? 'true' : 'false';
      btn.setAttribute('aria-label', `${idx + 1}`);

      btn.innerHTML = `
        <span class="key-hint">${idx + 1}</span>
        ${renderShapeSVG(opt.blocks, opt.angle, opt.mirrored, 96)}
      `;

      btn.addEventListener('click', () => handleChoice(opt.isCorrect, btn));
      optionsGrid.appendChild(btn);
      currentOptionButtons.push(btn);
    });

    trialStartTime = performance.now();
    trialActive = true;
  }

  // Keyboard shortcut listener: 1, 2, 3, 4
  function onKeyDown(e) {
    if (!trialActive) return;
    if (['1', '2', '3', '4'].includes(e.key)) {
      e.preventDefault();
      const idx = parseInt(e.key, 10) - 1;
      const btn = currentOptionButtons[idx];
      if (btn) {
        const isCorrect = btn.dataset.correct === 'true';
        handleChoice(isCorrect, btn);
      }
    }
  }
  window.addEventListener('keydown', onKeyDown);

  function handleChoice(isCorrect, btn) {
    if (!trialActive) return;
    trialActive = false;

    const rt = performance.now() - trialStartTime;

    if (isCorrect) {
      correctCount++;
      reactionTimes.push(rt);

      const res = tracker.registerHit(rt, 5000);
      updateHUD(res.multiplier);
      playCorrect(res.combo);
      triggerHaptic('light');

      if (res.multiplier > 1 && res.combo % 3 === 0) {
        playComboMilestone(res.multiplier);
      }

      if (btn) {
        btn.classList.add('choice-correct');
        showFloatingScore(btn, `+${res.earned}${res.multiplier > 1 ? ` (${res.multiplier}x)` : ''}`, res.multiplier > 1);
      }
    } else {
      const res = tracker.registerMiss();
      updateHUD(res.multiplier);
      playWrong();
      triggerHaptic('error');
      triggerScreenShake(container);

      if (btn) btn.classList.add('choice-wrong');
      // Highlight the correct option
      const correctBtn = currentOptionButtons[currentCorrectId];
      if (correctBtn) correctBtn.classList.add('choice-hint');
    }

    safeTimeout(nextTrial, 500);
  }

  function startTrial() {
    if (isCancelled) return;
    notifyProgress();
    const trial = generateTrial();
    renderTrial(trial);
  }

  function nextTrial() {
    currentTrialIndex++;
    if (currentTrialIndex < totalTrials) {
      startTrial();
    } else {
      finishGame();
    }
  }

  function finishGame() {
    playComplete();
    triggerConfetti(root);

    const correctRatio = totalTrials > 0 ? (correctCount / totalTrials) : 0;
    const medianRtMs = calculateMedian(reactionTimes) || 2500;

    const speedBonus = Math.max(0, Math.min(25, Math.round((3500 - medianRtMs) / 60)));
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

  // Run initial countdown then start first trial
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
