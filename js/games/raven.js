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
  triggerConfetti,
  shuffleArray
} from './base.js';
import { clampLevel, getLevelConfig, computeScore } from '../levels.js';

export const id = 'raven';
export const domain = 'raven';

export function defaultParams() {
  return { level: 1, trials: 6 };
}

const SYM_SHAPES = ['circle', 'square', 'triangle', 'diamond', 'cross'];
const ASYM_SHAPES = ['arrow', 'triangle', 'lshape', 'semicircle'];
const FILLS = ['solid', 'outline', 'striped'];
const COLORS = ['#3b82f6', '#10b981', '#f59e0b', '#ec4899', '#8b5cf6'];

let stripeUid = 0;

function cellKey(cell) {
  if (cell.xorMask !== undefined) {
    return `xor:${cell.xorMask}:${cell.rotation || 0}:${cell.colorIdx || 0}`;
  }
  return `${cell.shape}:${cell.rotation || 0}:${cell.count || 1}:${cell.fill || 'solid'}:${cell.colorIdx || 0}`;
}

function renderTileSVG(cell, size = 60) {
  if (!cell || cell.missing) {
    const label = cell?.stepLabel || '?';
    return `
      <svg width="${size}" height="${size}" viewBox="0 0 60 60" class="raven-tile-svg missing" aria-hidden="true">
        <rect width="60" height="60" rx="8" fill="rgba(255,255,255,0.05)" stroke="rgba(255,255,255,0.35)" stroke-dasharray="4,4" />
        <text x="30" y="38" font-size="20" font-weight="900" fill="#ffffff" text-anchor="middle">${label}</text>
      </svg>
    `;
  }

  const color = COLORS[(cell.colorIdx || 0) % COLORS.length] || '#3b82f6';
  const rot = cell.rotation || 0;

  // XOR bitmask overlay tile (4 distinct geometric segments: TL bar, TR dot, BL triangle, BR ring)
  if (cell.xorMask !== undefined) {
    const m = cell.xorMask;
    let segs = '';
    if (m & 1) segs += `<rect x="12" y="12" width="14" height="14" rx="3" fill="${color}" />`;
    if (m & 2) segs += `<circle cx="41" cy="19" r="7" fill="${color}" />`;
    if (m & 4) segs += `<polygon points="19,33 27,48 11,48" fill="${color}" />`;
    if (m & 8) segs += `<circle cx="41" cy="41" r="7" fill="none" stroke="${color}" stroke-width="3.5" />`;
    if (m & 16) segs += `<line x1="12" y1="30" x2="48" y2="30" stroke="${color}" stroke-width="3" stroke-linecap="round" />`;
    if (m & 32) segs += `<line x1="30" y1="12" x2="30" y2="48" stroke="${color}" stroke-width="3" stroke-linecap="round" />`;
    return `
      <svg width="${size}" height="${size}" viewBox="0 0 60 60" class="raven-tile-svg" aria-hidden="true">
        <rect width="60" height="60" rx="8" fill="rgba(255,255,255,0.06)" stroke="rgba(255,255,255,0.18)" stroke-width="1.5" />
        <g transform="rotate(${rot} 30 30)">${segs}</g>
      </svg>
    `;
  }

  const count = cell.count || 1;
  const shape = cell.shape || 'circle';
  const fill = cell.fill || 'solid';
  const patId = `stripe-${++stripeUid}`;

  let fillAttr = color;
  if (fill === 'outline') {
    fillAttr = 'none';
  } else if (fill === 'striped') {
    fillAttr = `url(#${patId})`;
  }

  function drawShape(cx, cy, r) {
    if (shape === 'circle') {
      return `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${fillAttr}" stroke="${color}" stroke-width="2.5" />`;
    } else if (shape === 'square') {
      const s = r * 1.6;
      return `<rect x="${cx - s / 2}" y="${cy - s / 2}" width="${s}" height="${s}" rx="3" fill="${fillAttr}" stroke="${color}" stroke-width="2.5" />`;
    } else if (shape === 'triangle') {
      return `<polygon points="${cx},${cy - r * 1.1} ${cx + r * 1.05},${cy + r * 0.9} ${cx - r * 1.05},${cy + r * 0.9}" fill="${fillAttr}" stroke="${color}" stroke-width="2.5" />`;
    } else if (shape === 'diamond') {
      return `<polygon points="${cx},${cy - r * 1.2} ${cx + r * 1.2},${cy} ${cx},${cy + r * 1.2} ${cx - r * 1.2},${cy}" fill="${fillAttr}" stroke="${color}" stroke-width="2.5" />`;
    } else if (shape === 'cross') {
      const t = r * 0.34;
      return `<path d="M${cx - t},${cy - r} H${cx + t} V${cy - t} H${cx + r} V${cy + t} H${cx + t} V${cy + r} H${cx - t} V${cy + t} H${cx - r} V${cy - t} H${cx - t} Z" fill="${fillAttr}" stroke="${color}" stroke-width="2" stroke-linejoin="round" />`;
    } else if (shape === 'arrow') {
      return `<polygon points="${cx},${cy - r * 1.15} ${cx + r},${cy + r * 0.25} ${cx + r * 0.38},${cy + r * 0.25} ${cx + r * 0.38},${cy + r} ${cx - r * 0.38},${cy + r} ${cx - r * 0.38},${cy + r * 0.25} ${cx - r},${cy + r * 0.25}" fill="${fillAttr}" stroke="${color}" stroke-width="2" stroke-linejoin="round" />`;
    } else if (shape === 'lshape') {
      return `<polygon points="${cx - r * 0.8},${cy - r} ${cx - r * 0.1},${cy - r} ${cx - r * 0.1},${cy + r * 0.35} ${cx + r * 0.9},${cy + r * 0.35} ${cx + r * 0.9},${cy + r} ${cx - r * 0.8},${cy + r}" fill="${fillAttr}" stroke="${color}" stroke-width="2" stroke-linejoin="round" />`;
    } else if (shape === 'semicircle') {
      return `<path d="M${cx - r},${cy + r * 0.35} A${r},${r} 0 0,1 ${cx + r},${cy + r * 0.35} Z" fill="${fillAttr}" stroke="${color}" stroke-width="2.5" stroke-linejoin="round" />`;
    }
    return '';
  }

  let shapesSvg = '';
  if (count === 1) {
    shapesSvg = drawShape(30, 30, 14);
  } else if (count === 2) {
    shapesSvg = drawShape(19, 30, 9.5) + drawShape(41, 30, 9.5);
  } else {
    shapesSvg = drawShape(15, 30, 7.5) + drawShape(30, 30, 7.5) + drawShape(45, 30, 7.5);
  }

  return `
    <svg width="${size}" height="${size}" viewBox="0 0 60 60" class="raven-tile-svg" aria-hidden="true">
      <defs>
        <pattern id="${patId}" width="6" height="6" patternTransform="rotate(45 0 0)" patternUnits="userSpaceOnUse">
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

function buildOptionsForCell(correctCell, cfg, shapePool, isXor) {
  const choicesCount = cfg.choicesCount || 6;
  const options = [{ ...correctCell, isCorrect: true }];
  const seenKeys = new Set([cellKey(correctCell)]);

  if (isXor) {
    const candidateMasks = [1, 2, 4, 8, 16, 32, 3, 5, 6, 9, 10, 12, 17, 18, 20, 24, 7, 11, 13, 14, 15, 21, 22, 26];
    for (let attempt = 0; attempt < 80 && options.length < choicesCount; attempt++) {
      // Flip 1 or 2 bits of correctCell.xorMask for realistic XOR distractors
      let mask = correctCell.xorMask;
      const bitA = 1 << Math.floor(Math.random() * 5);
      mask ^= bitA;
      if (Math.random() < 0.45) {
        const bitB = 1 << Math.floor(Math.random() * 5);
        mask ^= bitB;
      }
      if (mask === 0) mask = candidateMasks[attempt % candidateMasks.length];
      const cand = {
        xorMask: mask,
        rotation: (cfg.ruleTypes || []).includes('rotation')
          ? [0, 90, 180, 270][Math.floor(Math.random() * 4)]
          : correctCell.rotation || 0,
        colorIdx: correctCell.colorIdx,
        isCorrect: false
      };
      const k = cellKey(cand);
      if (!seenKeys.has(k)) {
        seenKeys.add(k);
        options.push(cand);
      }
    }
    return shuffleArray(options);
  }

  let attempts = 0;
  while (options.length < choicesCount && attempts < 140) {
    attempts++;
    let cand;
    if (cfg.smartDistractors && attempts < 50) {
      // Perturb 1 attribute from correctCell so options look very close
      cand = { ...correctCell, isCorrect: false };
      const pick = Math.floor(Math.random() * 3);
      if (pick === 0) {
        cand.shape = shapePool[Math.floor(Math.random() * shapePool.length)];
      } else if (pick === 1 && (cfg.ruleTypes || []).includes('rotation')) {
        cand.rotation = [0, 90, 180, 270][Math.floor(Math.random() * 4)];
      } else {
        cand.count = Math.floor(Math.random() * 3) + 1;
      }
    } else {
      cand = {
        shape: shapePool[Math.floor(Math.random() * shapePool.length)],
        rotation: (cfg.ruleTypes || []).includes('rotation')
          ? [0, 90, 180, 270][Math.floor(Math.random() * 4)]
          : correctCell.rotation,
        count: (cfg.ruleTypes || []).includes('count') || Math.random() < 0.4
          ? Math.floor(Math.random() * 3) + 1
          : correctCell.count,
        fill: (cfg.ruleTypes || []).includes('fill')
          ? FILLS[Math.floor(Math.random() * FILLS.length)]
          : correctCell.fill,
        colorIdx: correctCell.colorIdx,
        isCorrect: false
      };
    }

    const k = cellKey(cand);
    if (!seenKeys.has(k)) {
      seenKeys.add(k);
      options.push(cand);
    }
  }

  return shuffleArray(options);
}

function generateMatrixProblem(cfg) {
  const ruleTypes = cfg.ruleTypes || ['rotation', 'shape'];
  const usesRotation = ruleTypes.includes('rotation');
  const isXor = ruleTypes.includes('xor_overlay');
  const shapePool = usesRotation ? ASYM_SHAPES : SYM_SHAPES;
  const baseShapeIdx = Math.floor(Math.random() * shapePool.length);
  const baseColorIdx = Math.floor(Math.random() * COLORS.length);

  const grid = [];

  if (isXor) {
    for (let r = 0; r < 3; r++) {
      let m0 = 0;
      let m1 = 0;
      let m2 = 0;
      do {
        m0 = (1 << Math.floor(Math.random() * 5)) | (1 << Math.floor(Math.random() * 5)) | (Math.random() < 0.5 ? 16 : 0);
        m1 = (1 << Math.floor(Math.random() * 5)) | (1 << Math.floor(Math.random() * 5)) | (Math.random() < 0.5 ? 32 : 0);
        m2 = m0 ^ m1;
      } while (m0 === m1 || m2 === 0);

      const rotStep = usesRotation ? r * 90 : 0;
      grid.push([
        { xorMask: m0, rotation: rotStep % 360, colorIdx: baseColorIdx },
        { xorMask: m1, rotation: (rotStep + (usesRotation ? 90 : 0)) % 360, colorIdx: baseColorIdx },
        { xorMask: m2, rotation: (rotStep + (usesRotation ? 180 : 0)) % 360, colorIdx: baseColorIdx }
      ]);
    }
  } else if (ruleTypes.includes('constant_row')) {
    const startFill = Math.floor(Math.random() * FILLS.length);
    for (let r = 0; r < 3; r++) {
      const row = [];
      const rowShape = shapePool[(baseShapeIdx + r) % shapePool.length];
      const rowFill = FILLS[(startFill + r) % FILLS.length];
      for (let c = 0; c < 3; c++) {
        row.push({
          shape: rowShape,
          rotation: 0,
          count: 1,
          fill: rowFill,
          colorIdx: baseColorIdx
        });
      }
      grid.push(row);
    }
  } else {
    for (let r = 0; r < 3; r++) {
      const row = [];
      for (let c = 0; c < 3; c++) {
        let shapeIdx = baseShapeIdx;
        let rotation = 0;
        let count = 1;
        let fillIdx = 0;

        if (usesRotation) {
          rotation = ((r + c) * 90) % 360;
        }
        if (ruleTypes.includes('count')) {
          count = c + 1;
        }
        if (ruleTypes.includes('distribution_three')) {
          shapeIdx = (baseShapeIdx + r + c) % shapePool.length;
        } else if (ruleTypes.includes('shape')) {
          shapeIdx = (baseShapeIdx + r) % shapePool.length;
        }
        if (ruleTypes.includes('fill')) {
          fillIdx = (r + c) % FILLS.length;
        }

        row.push({
          shape: shapePool[shapeIdx],
          rotation,
          count,
          fill: FILLS[fillIdx],
          colorIdx: baseColorIdx
        });
      }
      grid.push(row);
    }
  }

  const steps = [];
  if (cfg.missingCells === 2) {
    const cellA = { ...grid[2][1] };
    const cellB = { ...grid[2][2] };
    grid[2][1] = { missing: true, stepLabel: '?₁' };
    grid[2][2] = { missing: true, stepLabel: '?₂' };
    steps.push({ row: 2, col: 1, correctCell: cellA, options: buildOptionsForCell(cellA, cfg, shapePool, isXor) });
    steps.push({ row: 2, col: 2, correctCell: cellB, options: buildOptionsForCell(cellB, cfg, shapePool, isXor) });
  } else {
    const cellB = { ...grid[2][2] };
    grid[2][2] = { missing: true, stepLabel: '?' };
    steps.push({ row: 2, col: 2, correctCell: cellB, options: buildOptionsForCell(cellB, cfg, shapePool, isXor) });
  }

  return { grid, steps };
}

export function mount(root, params, onFinish) {
  const level = clampLevel(params.level);
  const cfg = getLevelConfig(id, level);
  const totalTrials = params.trials || 6;
  const tracker = new ScoreTracker(130);

  let isCancelled = false;
  let activeTimeouts = [];
  let rafId = null;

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

  function stopTimer() {
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
  }

  root.innerHTML = '';
  const container = document.createElement('div');
  container.className = 'game-workspace raven-container';

  // HUD bar
  const hudBar = document.createElement('div');
  hudBar.className = 'game-hud-bar';
  hudBar.innerHTML = `
    <div class="game-hud-score">
      <span class="game-hud-score-label">${t('gameplay.score')}</span>
      <span id="rav-hud-score" class="game-hud-score-val">0</span>
    </div>
    <div id="rav-hud-combo" class="game-hud-combo">
      <span>🔥</span>
      <span id="rav-hud-combo-val">1x</span>
    </div>
  `;
  container.appendChild(hudBar);

  const colsClass = cfg.choicesCount === 4 ? 'cols-2' : (cfg.choicesCount === 6 ? 'cols-3' : '');
  const stageWrap = document.createElement('div');
  stageWrap.className = 'raven-container';
  stageWrap.innerHTML = `
    <div class="raven-timer-bar">
      <div class="raven-timer-fill" id="raven-timer-fill"></div>
    </div>
    <div class="raven-matrix-card card" id="raven-matrix-board"></div>
    <div class="raven-instruction" id="raven-instruction">${t('raven.prompt')}</div>
    <div class="raven-options-grid ${colsClass}" id="raven-options-board"></div>
  `;
  container.appendChild(stageWrap);
  root.appendChild(container);

  const scoreValEl = hudBar.querySelector('#rav-hud-score');
  const comboEl = hudBar.querySelector('#rav-hud-combo');
  const comboValEl = hudBar.querySelector('#rav-hud-combo-val');
  const timerFill = stageWrap.querySelector('#raven-timer-fill');
  const matrixBoard = stageWrap.querySelector('#raven-matrix-board');
  const optionsBoard = stageWrap.querySelector('#raven-options-board');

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

  let currentTrial = 0;
  let correctCount = 0;
  let trialStartTime = 0;
  let trialActive = false;
  const reactionTimes = [];
  let problem = null;
  let stepIndex = 0;
  let currentStepFailed = false;
  let optionButtons = [];

  function drawGrid() {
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

  function renderStepOptions() {
    const step = problem.steps[stepIndex];
    optionsBoard.innerHTML = '';
    optionButtons = [];
    step.options.forEach((opt, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'raven-option-btn';
      btn.setAttribute('aria-label', `${idx + 1}`);
      btn.innerHTML = renderTileSVG(opt, 56);
      btn.addEventListener('click', () => onOptionSelect(opt, btn));
      optionsBoard.appendChild(btn);
      optionButtons.push({ btn, opt });
    });
  }

  function renderProblem() {
    if (isCancelled) return;
    if (params.onProgress) params.onProgress(currentTrial + 1, totalTrials);

    problem = generateMatrixProblem(cfg);
    stepIndex = 0;
    currentStepFailed = false;
    trialStartTime = performance.now();
    trialActive = true;

    drawGrid();
    renderStepOptions();

    const limit = cfg.limitMs || 35000;
    stopTimer();
    if (timerFill) timerFill.style.width = '100%';
    const tick = () => {
      if (!trialActive || isCancelled) return;
      const elapsed = performance.now() - trialStartTime;
      const rem = Math.max(0, 1 - (elapsed / limit));
      if (timerFill) timerFill.style.width = `${(rem * 100).toFixed(1)}%`;
      if (elapsed >= limit) {
        onOptionSelect(null, null);
      } else {
        rafId = requestAnimationFrame(tick);
      }
    };
    rafId = requestAnimationFrame(tick);
  }

  function onOptionSelect(selectedOpt, btnEl) {
    if (!trialActive || isCancelled) return;
    const step = problem.steps[stepIndex];
    const isCorrect = Boolean(selectedOpt && selectedOpt.isCorrect);

    if (isCorrect && stepIndex < problem.steps.length - 1) {
      // Fill first missing cell cleanly and advance to second missing cell
      problem.grid[step.row][step.col] = step.correctCell;
      stepIndex++;
      playCorrect(tracker.combo + 1);
      drawGrid();
      renderStepOptions();
      return;
    }

    trialActive = false;
    stopTimer();

    const limit = cfg.limitMs || 35000;
    const rt = performance.now() - trialStartTime;

    if (isCorrect && !currentStepFailed) {
      correctCount++;
      reactionTimes.push(rt);
      const res = tracker.registerHit(rt, limit);
      updateHUD(res.multiplier);
      playCorrect(res.combo);
      triggerHaptic('success');
      if (res.milestoneReached) playComboMilestone(res.multiplier);
      if (btnEl) btnEl.classList.add('correct');
      showFloatingScore(stageWrap, `+${res.earned}`, res.multiplier > 1);
    } else {
      tracker.registerMiss();
      updateHUD(1);
      playWrong();
      triggerScreenShake(stageWrap);
      triggerHaptic('error');
      if (btnEl) btnEl.classList.add('wrong');
      const correctEntry = optionButtons.find(o => o.opt.isCorrect);
      if (correctEntry) correctEntry.btn.classList.add('correct');
    }

    optionButtons.forEach(o => { o.btn.disabled = true; });
    currentTrial++;

    if (currentTrial < totalTrials) {
      safeTimeout(renderProblem, 800);
    } else {
      safeTimeout(finishGame, 850);
    }
  }

  function onKeyDown(e) {
    if (!trialActive || isCancelled || e.repeat) return;
    const keyNum = parseInt(e.key, 10);
    if (keyNum >= 1 && keyNum <= optionButtons.length) {
      e.preventDefault();
      const entry = optionButtons[keyNum - 1];
      if (entry && !entry.btn.disabled) {
        onOptionSelect(entry.opt, entry.btn);
      }
    }
  }
  window.addEventListener('keydown', onKeyDown);

  function finishGame() {
    if (isCancelled) return;
    trialActive = false;
    stopTimer();
    window.removeEventListener('keydown', onKeyDown);
    playComplete();
    triggerConfetti(root);

    const correctRatio = totalTrials > 0 ? (correctCount / totalTrials) : 0;
    const medianRtMs = calculateMedian(reactionTimes);
    const limit = cfg.limitMs || 35000;
    const speedBonus = medianRtMs !== null
      ? Math.max(0, Math.min(20, Math.round(((limit - medianRtMs) / limit) * 20)))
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
    renderProblem();
  }, () => isCancelled);

  return function unmount() {
    isCancelled = true;
    trialActive = false;
    cancelCountdown();
    stopTimer();
    clearAllTimeouts();
    window.removeEventListener('keydown', onKeyDown);
    root.innerHTML = '';
  };
}
