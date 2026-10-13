// Game: Matrix Mystery (მატრიცის საიდუმლო — Raven Progressive Matrices / Abstract Reasoning)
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

export const id = 'raven';
export const domain = 'raven';

export function defaultParams() {
  return { level: 1, trials: 6 };
}

const SHAPES = ['circle', 'square', 'triangle', 'diamond', 'cross'];
const FILLS = ['solid', 'outline', 'striped'];
const COLORS = ['#3b82f6', '#10b981', '#f59e0b', '#ec4899', '#8b5cf6'];

function renderTileSVG(cell, size = 60) {
  if (!cell || cell.missing) {
    return `
      <svg width="${size}" height="${size}" viewBox="0 0 60 60" class="raven-tile-svg missing">
        <rect width="60" height="60" rx="8" fill="rgba(255,255,255,0.05)" stroke="rgba(255,255,255,0.3)" stroke-dasharray="4,4" />
        <text x="30" y="38" font-size="22" font-weight="900" fill="#ffffff" text-anchor="middle">?</text>
      </svg>
    `;
  }

  const color = COLORS[cell.colorIdx % COLORS.length] || '#3b82f6';
  const rot = cell.rotation || 0;
  const count = cell.count || 1;
  const shape = cell.shape || 'circle';
  const fill = cell.fill || 'solid';

  let fillAttr = color;
  let strokeAttr = color;
  if (fill === 'outline') {
    fillAttr = 'none';
  } else if (fill === 'striped') {
    fillAttr = `url(#stripe-${cell.colorIdx || 0})`;
  }

  // Draw primitive shape centered at (cx, cy)
  function drawShape(cx, cy, r) {
    if (shape === 'circle') {
      return `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${fillAttr}" stroke="${strokeAttr}" stroke-width="2.5" />`;
    } else if (shape === 'square') {
      const s = r * 1.6;
      return `<rect x="${cx - s / 2}" y="${cy - s / 2}" width="${s}" height="${s}" rx="3" fill="${fillAttr}" stroke="${strokeAttr}" stroke-width="2.5" />`;
    } else if (shape === 'triangle') {
      return `<polygon points="${cx},${cy - r * 1.1} ${cx + r * 1.1},${cy + r * 0.9} ${cx - r * 1.1},${cy + r * 0.9}" fill="${fillAttr}" stroke="${strokeAttr}" stroke-width="2.5" />`;
    } else if (shape === 'diamond') {
      return `<polygon points="${cx},${cy - r * 1.2} ${cx + r * 1.2},${cy} ${cx},${cy + r * 1.2} ${cx - r * 1.2},${cy}" fill="${fillAttr}" stroke="${strokeAttr}" stroke-width="2.5" />`;
    } else if (shape === 'cross') {
      return `
        <line x1="${cx - r}" y1="${cy}" x2="${cx + r}" y2="${cy}" stroke="${strokeAttr}" stroke-width="4" stroke-linecap="round" />
        <line x1="${cx}" y1="${cy - r}" x2="${cx}" y2="${cy + r}" stroke="${strokeAttr}" stroke-width="4" stroke-linecap="round" />
      `;
    }
    return '';
  }

  // Arrange multiple shapes if count > 1
  let shapesSvg = '';
  if (count === 1) {
    shapesSvg = drawShape(30, 30, 14);
  } else if (count === 2) {
    shapesSvg = drawShape(20, 30, 10) + drawShape(40, 30, 10);
  } else if (count === 3) {
    shapesSvg = drawShape(16, 30, 8) + drawShape(30, 30, 8) + drawShape(44, 30, 8);
  } else {
    shapesSvg = drawShape(20, 20, 7) + drawShape(40, 20, 7) + drawShape(20, 40, 7) + drawShape(40, 40, 7);
  }

  return `
    <svg width="${size}" height="${size}" viewBox="0 0 60 60" class="raven-tile-svg">
      <defs>
        <pattern id="stripe-${cell.colorIdx || 0}" width="6" height="6" patternTransform="rotate(45 0 0)" patternUnits="userSpaceOnUse">
          <line x1="0" y1="0" x2="0" y2="6" stroke="${color}" stroke-width="2.5" />
        </pattern>
      </defs>
      <rect width="60" height="60" rx="8" fill="rgba(255,255,255,0.06)" stroke="rgba(255,255,255,0.18)" stroke-width="1.5" />
      <g transform="rotate(${rot} 30 30)">
        ${shapesSvg}
      </g>
    </svg>
  `;
}

function generateMatrixProblem(cfg) {
  const ruleTypes = cfg.ruleTypes || ['rotation', 'shape'];
  const baseShapeIdx = Math.floor(Math.random() * SHAPES.length);
  const baseColorIdx = Math.floor(Math.random() * COLORS.length);

  // Generate 3x3 cells
  const grid = [];
  for (let r = 0; r < 3; r++) {
    const row = [];
    for (let c = 0; c < 3; c++) {
      let shapeIdx = baseShapeIdx;
      let rotation = 0;
      let count = 1;
      let fillIdx = 0;
      let colorIdx = baseColorIdx;

      if (ruleTypes.includes('rotation')) {
        // Rotates +90 each column
        rotation = (c * 90) % 360;
      }
      if (ruleTypes.includes('count')) {
        count = c + 1;
      }
      if (ruleTypes.includes('distribution_three')) {
        shapeIdx = (baseShapeIdx + r + c) % SHAPES.length;
      }
      if (ruleTypes.includes('fill')) {
        fillIdx = (r + c) % FILLS.length;
      }
      if (ruleTypes.includes('shape') && !ruleTypes.includes('distribution_three')) {
        shapeIdx = (baseShapeIdx + r) % SHAPES.length;
      }

      row.push({
        shape: SHAPES[shapeIdx],
        rotation,
        count,
        fill: FILLS[fillIdx],
        colorIdx
      });
    }
    grid.push(row);
  }

  // Answer is bottom-right cell
  const correctCell = { ...grid[2][2] };
  grid[2][2] = { missing: true };

  // Generate distractors
  const choicesCount = cfg.choicesCount || 6;
  const options = [{ ...correctCell, isCorrect: true }];

  while (options.length < choicesCount) {
    const d = {
      shape: SHAPES[Math.floor(Math.random() * SHAPES.length)],
      rotation: [0, 90, 180, 270][Math.floor(Math.random() * 4)],
      count: Math.floor(Math.random() * 3) + 1,
      fill: FILLS[Math.floor(Math.random() * FILLS.length)],
      colorIdx: baseColorIdx,
      isCorrect: false
    };

    // Ensure it's not identical to correctCell or existing options
    const isDup = options.some(opt =>
      opt.shape === d.shape &&
      opt.rotation === d.rotation &&
      opt.count === d.count &&
      opt.fill === d.fill
    );
    if (!isDup) {
      options.push(d);
    }
  }

  // Shuffle options
  options.sort(() => Math.random() - 0.5);

  return { grid, options, correctCell };
}

export function mount(root, params, onFinish) {
  const level = clampLevel(params.level);
  const cfg = getLevelConfig(id, level);
  const totalTrials = params.trials || 6;
  const tracker = new ScoreTracker(130);

  let isCancelled = false;
  let activeTimeouts = [];
  let timerInterval = null;

  function safeTimeout(fn, ms) {
    const tid = setTimeout(() => {
      activeTimeouts = activeTimeouts.filter(x => x !== tid);
      if (!isCancelled) fn();
    }, ms);
    activeTimeouts.push(tid);
    return tid;
  }

  root.innerHTML = `
    <div class="raven-container">
      <div class="raven-timer-bar">
        <div class="raven-timer-fill" id="raven-timer-fill"></div>
      </div>
      <div class="raven-matrix-card card" id="raven-matrix-board"></div>
      <div class="raven-instruction">${t('raven.prompt')}</div>
      <div class="raven-options-grid" id="raven-options-board"></div>
    </div>
  `;

  let currentTrial = 0;
  let correctCount = 0;
  let trialStartTime = 0;
  let reactionTimes = [];
  let problem = null;

  function renderProblem() {
    if (isCancelled) return;
    problem = generateMatrixProblem(cfg);
    trialStartTime = Date.now();

    const matrixBoard = root.querySelector('#raven-matrix-board');
    if (matrixBoard) {
      matrixBoard.innerHTML = '';
      const gridEl = document.createElement('div');
      gridEl.className = 'raven-3x3-grid';
      for (let r = 0; r < 3; r++) {
        for (let c = 0; c < 3; c++) {
          const cellEl = document.createElement('div');
          cellEl.className = 'raven-matrix-cell';
          cellEl.innerHTML = renderTileSVG(problem.grid[r][c], 70);
          gridEl.appendChild(cellEl);
        }
      }
      matrixBoard.appendChild(gridEl);
    }

    const optionsBoard = root.querySelector('#raven-options-board');
    if (optionsBoard) {
      optionsBoard.innerHTML = '';
      problem.options.forEach((opt, idx) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'raven-option-btn';
        btn.innerHTML = renderTileSVG(opt, 56);
        btn.addEventListener('click', () => onOptionSelect(opt, btn));
        optionsBoard.appendChild(btn);
      });
    }

    // Start timer bar
    const timerFill = root.querySelector('#raven-timer-fill');
    if (timerFill) {
      timerFill.style.transition = 'none';
      timerFill.style.width = '100%';
      setTimeout(() => {
        if (timerFill && !isCancelled) {
          timerFill.style.transition = `width ${cfg.limitMs || 35000}ms linear`;
          timerFill.style.width = '0%';
        }
      }, 50);
    }

    if (timerInterval) clearInterval(timerInterval);
    const limit = cfg.limitMs || 35000;
    timerInterval = safeTimeout(() => {
      // Timeout = wrong
      onOptionSelect(null, null);
    }, limit);
  }

  function onOptionSelect(selectedOpt, btnEl) {
    if (isCancelled) return;
    if (timerInterval) clearTimeout(timerInterval);

    const rt = Date.now() - trialStartTime;
    reactionTimes.push(rt);

    const isCorrect = selectedOpt && selectedOpt.isCorrect;
    if (isCorrect) {
      correctCount++;
      playCorrect();
      tracker.add(1, rt);
      if (btnEl) btnEl.classList.add('correct');
      showFloatingScore(root, '+100', true);
    } else {
      playWrong();
      tracker.add(0, rt);
      triggerScreenShake(root);
      triggerHaptic('error');
      if (btnEl) btnEl.classList.add('wrong');
    }

    // Disable all options
    const allBtns = root.querySelectorAll('.raven-option-btn');
    allBtns.forEach(b => b.disabled = true);

    currentTrial++;
    if (params.onProgress) params.onProgress(currentTrial, totalTrials);

    if (currentTrial < totalTrials) {
      safeTimeout(renderProblem, 800);
    } else {
      safeTimeout(finishGame, 900);
    }
  }

  function finishGame() {
    playComplete();
    triggerConfetti(root);

    const correctRatio = totalTrials > 0 ? (correctCount / totalTrials) : 0;
    const medianRtMs = calculateMedian(reactionTimes) || 6000;
    const score = computeScore(correctRatio, level, 10);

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
    renderProblem();
  }, () => isCancelled);

  return function unmount() {
    isCancelled = true;
    cancelCountdown();
    activeTimeouts.forEach(clearTimeout);
    root.innerHTML = '';
  };
}
