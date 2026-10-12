// Game: Spatial (სივრცითი — Mind Rotation)
import { t } from '../i18n.js';
import { runCountdown, playCorrect, playWrong, playComplete, calculateMedian } from './base.js';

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
    // Transform blocks: mirror horizontally if needed
    let transformed = blocks.map(([x, y]) => [isMirrored ? -x : x, y]);

    // Find bounding box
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

  // Get rotation angle set based on level
  function pickRotationAngle() {
    if (level <= 3) {
      // Orthogonal rotations
      const angles = [90, 180, 270];
      return angles[Math.floor(Math.random() * angles.length)];
    } else {
      // Free rotations
      const angles = [30, 60, 120, 150, 210, 240, 300, 330];
      return angles[Math.floor(Math.random() * angles.length)];
    }
  }

  function generateTrial() {
    // Pick base polyomino
    const baseIdx = Math.floor(Math.random() * POLYOMINOES.length);
    const basePoly = POLYOMINOES[baseIdx];

    // Reference angle is 0
    const refAngle = 0;

    // Correct option: same shape rotated by target angle
    const targetAngle = pickRotationAngle();

    // Distractor 1: Mirrored shape rotated by angle A
    const distractorAngle1 = pickRotationAngle();

    // Distractor 2: Mirrored shape rotated by different angle B
    let distractorAngle2 = pickRotationAngle();
    if (distractorAngle2 === distractorAngle1) {
      distractorAngle2 = (distractorAngle1 + 90) % 360;
    }

    // Distractor 3: A different polyomino rotated by angle C
    const otherCandidates = POLYOMINOES.filter((_, idx) => idx !== baseIdx);
    const otherPoly = otherCandidates[Math.floor(Math.random() * otherCandidates.length)];
    const distractorAngle3 = pickRotationAngle();

    const options = [
      { id: 'correct', blocks: basePoly.blocks, angle: targetAngle, mirrored: false, isCorrect: true },
      { id: 'mirror1', blocks: basePoly.blocks, angle: distractorAngle1, mirrored: true, isCorrect: false },
      { id: 'mirror2', blocks: basePoly.blocks, angle: distractorAngle2, mirrored: true, isCorrect: false },
      { id: 'other', blocks: otherPoly.blocks, angle: distractorAngle3, mirrored: false, isCorrect: false }
    ];

    // Shuffle options
    options.sort(() => Math.random() - 0.5);

    return {
      basePoly,
      refAngle,
      options
    };
  }

  function renderTrial(trial) {
    currentOptionButtons = [];

    // Reference shape
    refCardEl.innerHTML = `
      <div class="ref-label">${t('gameplay.spatialPrompt')}</div>
      <div class="ref-svg-container">${renderShapeSVG(trial.basePoly.blocks, trial.refAngle, false, 130)}</div>
    `;

    // Options
    optionsGrid.innerHTML = '';
    trial.options.forEach((opt, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'spatial-option-btn';
      btn.setAttribute('aria-label', `${idx + 1}`);

      const svgContainer = document.createElement('div');
      svgContainer.className = 'option-svg-box';
      svgContainer.innerHTML = renderShapeSVG(opt.blocks, opt.angle, opt.mirrored, 100);

      const hint = document.createElement('span');
      hint.className = 'key-hint';
      hint.textContent = `${idx + 1}`;

      btn.appendChild(svgContainer);
      btn.appendChild(hint);

      btn.addEventListener('click', () => handleChoice(opt, btn));
      optionsGrid.appendChild(btn);

      currentOptionButtons.push({ opt, btn });
      if (opt.isCorrect) {
        currentCorrectId = idx;
      }
    });

    trialActive = true;
    trialStartTime = performance.now();
  }

  function handleChoice(opt, btn) {
    if (!trialActive) return;
    trialActive = false;

    const rt = performance.now() - trialStartTime;
    reactionTimes.push(rt);

    if (opt.isCorrect) {
      correctCount++;
      playCorrect();
      btn.classList.add('choice-correct');
    } else {
      playWrong();
      btn.classList.add('choice-wrong');
      // Highlight correct option
      const correctItem = currentOptionButtons.find(b => b.opt.isCorrect);
      if (correctItem) correctItem.btn.classList.add('choice-hint');
    }

    safeTimeout(nextTrial, 450);
  }

  function onKeyDown(e) {
    if (!trialActive) return;
    if (['1', '2', '3', '4'].includes(e.key)) {
      e.preventDefault();
      const idx = parseInt(e.key, 10) - 1;
      if (currentOptionButtons[idx]) {
        handleChoice(currentOptionButtons[idx].opt, currentOptionButtons[idx].btn);
      }
    }
  }
  window.addEventListener('keydown', onKeyDown);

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
    const correctRatio = totalTrials > 0 ? (correctCount / totalTrials) : 0;
    const medianRtMs = calculateMedian(reactionTimes) || 4500;

    // Score combines accuracy and reaction time
    const speedBonus = Math.max(0, Math.min(25, Math.round((6000 - medianRtMs) / 200)));
    const score = Math.min(100, Math.max(0, Math.round(correctRatio * (75 + speedBonus))));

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
