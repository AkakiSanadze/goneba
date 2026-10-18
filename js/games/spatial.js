// Game: Spatial (სივრცითი — Mind Rotation 2D & 3D Isometric)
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

export const id = 'spatial';
export const domain = 'spatial';

export function defaultParams() {
  return { level: 1, trials: 10 };
}

// 2D asymmetric polyominoes by cell count
const POLYOMINOES = [
  // 4 blocks
  { name: 'L4', cells: 4, blocks: [[0, 0], [1, 0], [2, 0], [2, 1]] },
  { name: 'J4', cells: 4, blocks: [[0, 1], [1, 1], [2, 1], [2, 0]] },
  // 5 blocks
  { name: 'F5', cells: 5, blocks: [[1, 0], [2, 0], [0, 1], [1, 1], [1, 2]] },
  { name: 'P5', cells: 5, blocks: [[0, 0], [1, 0], [0, 1], [1, 1], [0, 2]] },
  { name: 'L5', cells: 5, blocks: [[0, 0], [1, 0], [2, 0], [3, 0], [3, 1]] },
  { name: 'Y5', cells: 5, blocks: [[0, 1], [1, 1], [2, 1], [3, 1], [1, 0]] },
  { name: 'N5', cells: 5, blocks: [[0, 0], [1, 0], [1, 1], [2, 1], [3, 1]] },
  { name: 'Z5', cells: 5, blocks: [[0, 0], [1, 0], [1, 1], [1, 2], [2, 2]] },
  // 6 blocks
  { name: 'H6_1', cells: 6, blocks: [[0, 0], [1, 0], [2, 0], [2, 1], [3, 1], [3, 2]] },
  { name: 'H6_2', cells: 6, blocks: [[0, 0], [1, 0], [1, 1], [1, 2], [2, 2], [2, 3]] },
  { name: 'H6_3', cells: 6, blocks: [[0, 0], [0, 1], [1, 1], [2, 1], [2, 2], [2, 3]] },
  { name: 'H6_4', cells: 6, blocks: [[0, 1], [1, 0], [1, 1], [1, 2], [2, 2], [3, 2]] },
  // 7 blocks
  { name: 'H7_1', cells: 7, blocks: [[0, 0], [1, 0], [2, 0], [3, 0], [3, 1], [3, 2], [2, 2]] },
  { name: 'H7_2', cells: 7, blocks: [[0, 0], [1, 0], [2, 0], [2, 1], [2, 2], [1, 2], [0, 2]] },
  { name: 'H7_3', cells: 7, blocks: [[0, 1], [1, 1], [2, 1], [2, 0], [3, 0], [3, 1], [3, 2]] },
  { name: 'H7_4', cells: 7, blocks: [[0, 0], [0, 1], [1, 1], [1, 2], [2, 2], [2, 3], [3, 3]] }
];

// 3D asymmetric polycubes (Shepard-Metzler arms in 3D grid [x, y, z])
const POLYCUBES_3D = [
  // 4 cubes
  { name: 'Cube4_1', cells: 4, cubes: [[0, 0, 0], [1, 0, 0], [1, 1, 0], [1, 1, 1]] },
  { name: 'Cube4_2', cells: 4, cubes: [[0, 0, 0], [0, 1, 0], [1, 1, 0], [1, 1, 1]] },
  // 5 cubes
  { name: 'Cube5_1', cells: 5, cubes: [[0, 0, 0], [1, 0, 0], [2, 0, 0], [2, 1, 0], [2, 1, 1]] },
  { name: 'Cube5_2', cells: 5, cubes: [[0, 0, 0], [1, 0, 0], [1, 1, 0], [1, 2, 0], [1, 2, 1]] },
  { name: 'Cube5_3', cells: 5, cubes: [[0, 0, 0], [0, 1, 0], [1, 1, 0], [1, 1, 1], [1, 1, 2]] },
  // 6 cubes
  { name: 'Cube6_1', cells: 6, cubes: [[0, 0, 0], [1, 0, 0], [2, 0, 0], [2, 1, 0], [2, 1, 1], [2, 1, 2]] },
  { name: 'Cube6_2', cells: 6, cubes: [[0, 0, 0], [1, 0, 0], [1, 1, 0], [1, 1, 1], [2, 1, 1], [2, 2, 1]] },
  { name: 'Cube6_3', cells: 6, cubes: [[0, 0, 0], [0, 1, 0], [0, 2, 0], [1, 2, 0], [1, 2, 1], [1, 2, 2]] }
];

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
  container.className = `game-workspace spatial-game ${cfg.iso3d ? 'spatial-3d-active' : ''}`;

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

  // Options grid (3 or 4 choices)
  const optionsGrid = document.createElement('div');
  optionsGrid.className = `spatial-options-grid choices-${cfg.choices}`;
  container.appendChild(optionsGrid);

  root.appendChild(container);

  function notifyProgress() {
    if (params.onProgress) {
      params.onProgress(currentTrialIndex + 1, totalTrials);
    }
  }

  // 2D SVG renderer for flat polyominoes
  function renderShapeSVG(blocks, rotationAngle = 0, isMirrored = false, size = 110) {
    const transformed = blocks.map(([x, y]) => [isMirrored ? -x : x, y]);

    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    transformed.forEach(([x, y]) => {
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    });

    const blockSize = Math.min(20, Math.floor((size - 24) / Math.max(maxX - minX + 1, maxY - minY + 1)));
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
      return `<rect x="${rx + padding}" y="${ry + padding}" width="${blockSize - padding * 2}" height="${blockSize - padding * 2}" rx="4" ry="4" class="poly-square" />`;
    }).join('');

    return `
      <svg class="spatial-svg" viewBox="0 0 ${size} ${size}" width="${size}" height="${size}" aria-hidden="true">
        <g transform="rotate(${rotationAngle}, ${cx}, ${cy})">
          ${rects}
        </g>
      </svg>
    `;
  }

  // 3D Isometric SVG renderer for Shepard-Metzler cubes (3 face shades per cube, sorted by depth)
  function renderIso3dSVG(cubes, yRotDeg = 0, isMirrored = false, size = 110) {
    // 1. Transform: rotate around Y axis and optionally reflect
    const rad = (yRotDeg * Math.PI) / 180;
    const cosR = Math.cos(rad);
    const sinR = Math.sin(rad);

    const transformed = cubes.map(([x, y, z]) => {
      const rx = isMirrored ? -x : x;
      const rotX = Math.round(rx * cosR + z * sinR);
      const rotZ = Math.round(-rx * sinR + z * cosR);
      return [rotX, y, rotZ];
    });

    // 2. Sort cubes back-to-front (depth = x + z ascending, then y ascending)
    const sorted = [...transformed].sort((a, b) => {
      const depthA = (a[0] + a[2]) * 100 + a[1];
      const depthB = (b[0] + b[2]) * 100 + b[1];
      return depthA - depthB;
    });

    // 3. Compute 2D isometric projected coordinates
    const cubeSize = Math.max(12, Math.floor(size / 6));
    const cos30 = 0.866025;
    const sin30 = 0.5;

    function project(x, y, z) {
      return [
        (x - z) * cos30 * cubeSize,
        (x + z) * sin30 * cubeSize - y * cubeSize
      ];
    }

    // Find bounding box to center in SVG viewbox
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    sorted.forEach(([x, y, z]) => {
      // Check vertices of the cube
      const corners = [
        project(x, y, z),
        project(x + 1, y, z),
        project(x, y + 1, z),
        project(x + 1, y + 1, z + 1)
      ];
      corners.forEach(([px, py]) => {
        if (px < minX) minX = px;
        if (px > maxX) maxX = px;
        if (py < minY) minY = py;
        if (py > maxY) maxY = py;
      });
    });

    const cx = size / 2;
    const cy = size / 2;
    const offsetX = cx - (minX + maxX) / 2;
    const offsetY = cy - (minY + maxY) / 2;

    // 4. Render 3 faces for each cube in painter's order
    const facePolys = sorted.map(([x, y, z]) => {
      // Vertices in 2D
      const pTop0 = project(x, y + 1, z);
      const pTop1 = project(x + 1, y + 1, z);
      const pTop2 = project(x + 1, y + 1, z + 1);
      const pTop3 = project(x, y + 1, z + 1);

      const pLeft0 = project(x, y, z + 1);
      const pLeft1 = project(x, y + 1, z + 1);
      const pLeft2 = project(x + 1, y + 1, z + 1);
      const pLeft3 = project(x + 1, y, z + 1);

      const pRight0 = project(x + 1, y, z + 1);
      const pRight1 = project(x + 1, y + 1, z + 1);
      const pRight2 = project(x + 1, y + 1, z);
      const pRight3 = project(x + 1, y, z);

      function fmtPts(pts) {
        return pts.map(([px, py]) => `${(px + offsetX).toFixed(1)},${(py + offsetY).toFixed(1)}`).join(' ');
      }

      // Top face: light blue (#93c5fd)
      // Left face: medium blue (#3b82f6)
      // Right face: dark blue (#1d4ed8)
      return `
        <polygon points="${fmtPts([pTop0, pTop1, pTop2, pTop3])}" fill="#93c5fd" stroke="#ffffff" stroke-width="1.2" stroke-linejoin="round" />
        <polygon points="${fmtPts([pLeft0, pLeft1, pLeft2, pLeft3])}" fill="#3b82f6" stroke="#ffffff" stroke-width="1.2" stroke-linejoin="round" />
        <polygon points="${fmtPts([pRight0, pRight1, pRight2, pRight3])}" fill="#1d4ed8" stroke="#ffffff" stroke-width="1.2" stroke-linejoin="round" />
      `;
    }).join('');

    return `
      <svg class="spatial-svg iso3d" viewBox="0 0 ${size} ${size}" width="${size}" height="${size}" aria-hidden="true">
        ${facePolys}
      </svg>
    `;
  }

  function pickAngle(angles) {
    return angles[Math.floor(Math.random() * angles.length)];
  }

  function generateTrial() {
    if (cfg.iso3d) {
      // 3D Isometric Trial
      const targetCells = cfg.cells || 4;
      const candidates = POLYCUBES_3D.filter(p => p.cells <= targetCells);
      const pool = candidates.length > 0 ? candidates : POLYCUBES_3D;
      const baseObj = pool[Math.floor(Math.random() * pool.length)];

      const angles = cfg.angles || [90, 180, 270];
      const correctAngle = pickAngle(angles);

      const options = [];
      // 1 Correct option (rotated copy, no mirror)
      options.push({
        isCorrect: true,
        render: (sz) => renderIso3dSVG(baseObj.cubes, correctAngle, false, sz)
      });

      // Mirror distractors
      const numMirrors = cfg.mirrorDistractors || 2;
      const used3dAngles = new Set();
      const mirrorPool = [0, ...angles];
      for (let m = 0; m < numMirrors; m++) {
        const available = mirrorPool.filter(a => !used3dAngles.has(a));
        const mirrorAngle = available.length > 0 ? pickAngle(available) : pickAngle(mirrorPool);
        used3dAngles.add(mirrorAngle);
        options.push({
          isCorrect: false,
          render: (sz) => renderIso3dSVG(baseObj.cubes, mirrorAngle, true, sz)
        });
      }

      // Additional distractor (from other shape or different mirror angle)
      while (options.length < cfg.choices) {
        const otherPool = POLYCUBES_3D.filter(p => p.name !== baseObj.name);
        const otherObj = otherPool.length > 0 ? otherPool[Math.floor(Math.random() * otherPool.length)] : baseObj;
        const randAngle = pickAngle(angles);
        options.push({
          isCorrect: false,
          render: (sz) => renderIso3dSVG(otherObj.cubes, randAngle, true, sz)
        });
      }

      options.sort(() => Math.random() - 0.5);

      return {
        isIso3d: true,
        refRender: (sz) => renderIso3dSVG(baseObj.cubes, 0, false, sz),
        options
      };

    } else {
      // 2D Polyomino Trial
      const targetCells = cfg.cells || 4;
      const candidates = POLYOMINOES.filter(p => Math.abs(p.cells - targetCells) <= 1);
      const pool = candidates.length > 0 ? candidates : POLYOMINOES;
      const baseObj = pool[Math.floor(Math.random() * pool.length)];

      const angles = cfg.angles || [90, 180, 270];
      const correctAngle = pickAngle(angles);

      const options = [];
      // 1 Correct option (rotated copy, no mirror)
      options.push({
        isCorrect: true,
        render: (sz) => renderShapeSVG(baseObj.blocks, correctAngle, false, sz)
      });

      // Mirror distractors
      const numMirrors = cfg.mirrorDistractors || 1;
      const used2dAngles = new Set();
      for (let m = 0; m < numMirrors; m++) {
        const available = angles.filter(a => !used2dAngles.has(a));
        const mirrorAngle = available.length > 0 ? pickAngle(available) : pickAngle(angles);
        used2dAngles.add(mirrorAngle);
        options.push({
          isCorrect: false,
          render: (sz) => renderShapeSVG(baseObj.blocks, mirrorAngle, true, sz)
        });
      }

      // Other shape distractor
      while (options.length < cfg.choices) {
        const otherPool = POLYOMINOES.filter(p => p.name !== baseObj.name);
        const otherObj = otherPool[Math.floor(Math.random() * otherPool.length)];
        const otherAngle = pickAngle(angles);
        options.push({
          isCorrect: false,
          render: (sz) => renderShapeSVG(otherObj.blocks, otherAngle, Math.random() < 0.5, sz)
        });
      }

      options.sort(() => Math.random() - 0.5);

      return {
        isIso3d: false,
        refRender: (sz) => renderShapeSVG(baseObj.blocks, 0, false, sz),
        options
      };
    }
  }

  function renderTrial(trial) {
    currentOptionButtons = [];

    // Reference shape
    refCardEl.innerHTML = `
      <span class="ref-label">${t('spatial.refLabel')}</span>
      ${trial.refRender(120)}
    `;

    // Options grid
    optionsGrid.innerHTML = '';
    const optionSize = cfg.choices === 3 ? 84 : 96;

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
        ${opt.render(optionSize)}
      `;

      btn.addEventListener('click', () => handleChoice(opt.isCorrect, btn));
      optionsGrid.appendChild(btn);
      currentOptionButtons.push(btn);
    });

    trialStartTime = performance.now();
    trialActive = true;
  }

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
    const medianRtMs = calculateMedian(reactionTimes) || 1600;

    const speedBonus = Math.max(0, Math.min(20, Math.round((2500 - medianRtMs) / 50)));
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
    clearAllTimeouts();
    window.removeEventListener('keydown', onKeyDown);
    root.innerHTML = '';
  };
}
