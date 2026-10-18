// Game: Cube Net (კუბის შლილი — 3D Spatial Folding & Rolling)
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

export const id = 'cube_net';
export const domain = 'cube_net';

export function defaultParams() {
  return { level: 1, trials: 6 };
}

// 6 Faces definitions:
// 0: Front (+Z), 1: Back (-Z)
// 2: Right (+X), 3: Left (-X)
// 4: Top (+Y),   5: Bottom (-Y)
const FACE_VECTORS = [
  [0, 0, 1],   // 0: Front
  [0, 0, -1],  // 1: Back
  [1, 0, 0],   // 2: Right
  [-1, 0, 0],  // 3: Left
  [0, 1, 0],   // 4: Top
  [0, -1, 0]   // 5: Bottom
];

const OPPOSITE_PAIRS = {
  0: 1, 1: 0,
  2: 3, 3: 2,
  4: 5, 5: 4
};

const PALETTE = [
  { color: '#ef4444', label: 'წითელი', symbol: '★', arrow: '↑' },
  { color: '#3b82f6', label: 'ლურჯი', symbol: '●', arrow: '→' },
  { color: '#10b981', label: 'მწვანე', symbol: '■', arrow: '↓' },
  { color: '#f59e0b', label: 'ყვითელი', symbol: '◆', arrow: '←' },
  { color: '#8b5cf6', label: 'იასამნისფერი', symbol: '▲', arrow: '↗' },
  { color: '#ec4899', label: 'ვარდისფერი', symbol: '✖', arrow: '↘' }
];

// Hexomino layouts (row, col for each face 0..5):
const NET_LAYOUTS = [
  // Layout 0: Standard Latin Cross
  [
    { face: 4, r: 0, c: 1 },
    { face: 3, r: 1, c: 0 },
    { face: 0, r: 1, c: 1 },
    { face: 2, r: 1, c: 2 },
    { face: 1, r: 1, c: 3 },
    { face: 5, r: 2, c: 1 }
  ],
  // Layout 1: T-Cross
  [
    { face: 3, r: 0, c: 0 },
    { face: 4, r: 0, c: 1 },
    { face: 2, r: 0, c: 2 },
    { face: 1, r: 0, c: 3 },
    { face: 0, r: 1, c: 1 },
    { face: 5, r: 2, c: 1 }
  ],
  // Layout 2: Stepped Zigzag
  [
    { face: 4, r: 0, c: 1 },
    { face: 0, r: 1, c: 1 },
    { face: 2, r: 1, c: 2 },
    { face: 5, r: 2, c: 2 },
    { face: 1, r: 2, c: 3 },
    { face: 3, r: 1, c: 0 }
  ]
];

function crossProduct(u, v) {
  return [
    u[1] * v[2] - u[2] * v[1],
    u[2] * v[0] - u[0] * v[2],
    u[0] * v[1] - u[1] * v[0]
  ];
}

function vecEquals(u, v) {
  return u[0] === v[0] && u[1] === v[1] && u[2] === v[2];
}

function getFaceIndex(vec) {
  return FACE_VECTORS.findIndex(fv => vecEquals(fv, vec));
}

// Generate all 24 valid 3D views: (topFace, leftFace, rightFace)
function getAllValidViews() {
  const views = [];
  for (let t = 0; t < 6; t++) {
    for (let l = 0; l < 6; l++) {
      if (l === t || l === OPPOSITE_PAIRS[t]) continue;
      const rVec = crossProduct(FACE_VECTORS[t], FACE_VECTORS[l]);
      const r = getFaceIndex(rVec);
      if (r !== -1) {
        views.push({ top: t, left: l, right: r, valid: true });
      }
    }
  }
  return views;
}

// Generate an invalid view (e.g. mirrored chirality or opposite faces visible)
function getInvalidView() {
  const t = Math.floor(Math.random() * 6);
  if (Math.random() < 0.5) {
    const l = OPPOSITE_PAIRS[t];
    const rem = [0, 1, 2, 3, 4, 5].filter(f => f !== t && f !== l);
    const r = rem[Math.floor(Math.random() * rem.length)];
    return { top: t, left: l, right: r, valid: false };
  } else {
    const valid = getAllValidViews();
    const v = valid[Math.floor(Math.random() * valid.length)];
    return { top: v.top, left: v.right, right: v.left, valid: false };
  }
}

// Render 3D Isometric Cube SVG
function renderCubeSvg(view, facePattern = 'colors', size = 110) {
  const cx = 55;
  const cy = 57;
  const R = 44;
  const dx = 38.1;
  const dy = 22;

  const topFaceData = PALETTE[view.top];
  const leftFaceData = PALETTE[view.left];
  const rightFaceData = PALETTE[view.right];

  const getFaceContent = (faceData) => {
    if (facePattern === 'colors') {
      return { fill: faceData.color, text: '' };
    } else if (facePattern === 'symbols') {
      return { fill: '#1e293b', text: faceData.symbol, textColor: '#f8fafc' };
    } else {
      return { fill: '#334155', text: faceData.arrow, textColor: '#38bdf8' };
    }
  };

  const topC = getFaceContent(topFaceData);
  const leftC = getFaceContent(leftFaceData);
  const rightC = getFaceContent(rightFaceData);

  return `
    <svg class="cube-iso-svg" viewBox="0 0 110 110" width="${size}" height="${size}" aria-hidden="true">
      <defs>
        <filter id="cube-shadow" x="-10%" y="-10%" width="120%" height="120%">
          <feDropShadow dx="0" dy="4" stdDeviation="4" flood-opacity="0.25"/>
        </filter>
      </defs>
      <g filter="url(#cube-shadow)">
        <polygon points="${cx},${cy - R} ${cx + dx},${cy - dy} ${cx},${cy} ${cx - dx},${cy - dy}"
                 fill="${topC.fill}" stroke="#0f172a" stroke-width="2" />
        ${topC.text ? `<text x="${cx}" y="${cy - dy + 2}" font-size="20" font-weight="bold" fill="${topC.textColor}" text-anchor="middle" dominant-baseline="middle">${topC.text}</text>` : ''}

        <polygon points="${cx},${cy} ${cx - dx},${cy - dy} ${cx - dx},${cy + dy} ${cx},${cy + R}"
                 fill="${leftC.fill}" stroke="#0f172a" stroke-width="2" opacity="0.9" />
        ${leftC.text ? `<text x="${cx - dx / 2}" y="${cy + dy / 2}" font-size="20" font-weight="bold" fill="${leftC.textColor}" text-anchor="middle" dominant-baseline="middle">${leftC.text}</text>` : ''}

        <polygon points="${cx},${cy} ${cx + dx},${cy - dy} ${cx + dx},${cy + dy} ${cx},${cy + R}"
                 fill="${rightC.fill}" stroke="#0f172a" stroke-width="2" opacity="0.8" />
        ${rightC.text ? `<text x="${cx + dx / 2}" y="${cy + dy / 2}" font-size="20" font-weight="bold" fill="${rightC.textColor}" text-anchor="middle" dominant-baseline="middle">${rightC.text}</text>` : ''}
      </g>
    </svg>
  `;
}

// Render 2D Net HTML
function renderNetHtml(layout, facePattern = 'colors', highlightedFace = null) {
  let maxR = 0, maxC = 0;
  layout.forEach(cell => {
    if (cell.r > maxR) maxR = cell.r;
    if (cell.c > maxC) maxC = cell.c;
  });

  const rows = maxR + 1;
  const cols = maxC + 1;

  let gridCells = '';
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const match = layout.find(item => item.r === r && item.c === c);
      if (match) {
        const faceData = PALETTE[match.face];
        const isHighlight = highlightedFace === match.face;
        let content = '';
        let bg = faceData.color;
        let textClr = '#fff';

        if (facePattern === 'symbols') {
          bg = '#1e293b';
          content = faceData.symbol;
        } else if (facePattern === 'arrows') {
          bg = '#334155';
          content = faceData.arrow;
          textClr = '#38bdf8';
        }

        if (isHighlight) {
          content = '?';
          textClr = '#fbbf24';
        }

        gridCells += `
          <div class="cubenet-cell active ${isHighlight ? 'cubenet-cell-highlight' : ''}" 
               style="grid-row: ${r + 1}; grid-column: ${c + 1}; background: ${bg}; color: ${textClr};">
            <span>${content}</span>
          </div>
        `;
      } else {
        gridCells += `
          <div class="cubenet-cell empty" style="grid-row: ${r + 1}; grid-column: ${c + 1};"></div>
        `;
      }
    }
  }

  return `
    <div class="cubenet-grid" style="grid-template-rows: repeat(${rows}, 36px); grid-template-columns: repeat(${cols}, 36px);">
      ${gridCells}
    </div>
  `;
}

export function mount(root, params, onFinish) {
  const level = clampLevel(params.level);
  const cfg = getLevelConfig(id, level);
  const totalTrials = params.trials || 6;
  const tracker = new ScoreTracker(130);

  let isCancelled = false;
  let timerInterval = null;
  let activeTimeouts = [];

  function safeTimeout(fn, ms) {
    const tid = setTimeout(() => {
      activeTimeouts = activeTimeouts.filter(x => x !== tid);
      if (!isCancelled) fn();
    }, ms);
    activeTimeouts.push(tid);
    return tid;
  }

  root.innerHTML = `
    <div class="cubenet-container">
      <div class="cubenet-prompt" id="cubenet-prompt"></div>
      <div class="cubenet-stage card" id="cubenet-stage"></div>
      <div class="cubenet-options-grid" id="cubenet-options"></div>
      <div class="cubenet-status-row" id="cubenet-status"></div>
    </div>
  `;

  let currentTrial = 0;
  let correctCount = 0;
  let trialStartTime = 0;
  let reactionTimes = [];
  let currentCorrectIndex = -1;

  function loadTrial() {
    if (isCancelled) return;
    const promptEl = root.querySelector('#cubenet-prompt');
    const stageEl = root.querySelector('#cubenet-stage');
    const optionsEl = root.querySelector('#cubenet-options');
    const statusEl = root.querySelector('#cubenet-status');

    if (!stageEl || !optionsEl) return;
    optionsEl.innerHTML = '';
    statusEl.textContent = t('common.round', { current: currentTrial + 1, total: totalTrials });

    const trialType = cfg.type || 'net_to_cube';
    const facePattern = cfg.facePattern || 'colors';
    const choicesCount = cfg.choicesCount || 4;
    const layoutIdx = Math.floor(Math.random() * NET_LAYOUTS.length);
    const layout = NET_LAYOUTS[layoutIdx];

    if (trialType === 'opposite_face') {
      const targetFace = Math.floor(Math.random() * 6);
      const oppFace = OPPOSITE_PAIRS[targetFace];
      promptEl.textContent = t('cube_net.prompt_opposite') || 'რომელი წახნაგი იქნება მონიშნულის მოპირდაპირე?';
      stageEl.innerHTML = renderNetHtml(layout, facePattern, targetFace);

      const choices = [0, 1, 2, 3, 4, 5].filter(f => f !== targetFace);
      choices.sort(() => Math.random() - 0.5);
      currentCorrectIndex = choices.indexOf(oppFace);

      choices.forEach((face, idx) => {
        const fd = PALETTE[face];
        const btn = document.createElement('button');
        btn.className = 'btn btn-secondary cubenet-opt-btn';
        if (facePattern === 'colors') {
          btn.innerHTML = `<span class="cubenet-color-badge" style="background:${fd.color};"></span> ${fd.label}`;
        } else if (facePattern === 'symbols') {
          btn.innerHTML = `<span class="cubenet-sym-badge">${fd.symbol}</span>`;
        } else {
          btn.innerHTML = `<span class="cubenet-sym-badge">${fd.arrow}</span>`;
        }
        btn.addEventListener('click', () => handleChoice(idx));
        optionsEl.appendChild(btn);
      });

    } else if (trialType === 'cube_rolling') {
      const stepsCount = cfg.rollSteps || 3;
      const dirs = ['RIGHT', 'UP', 'LEFT', 'DOWN'];
      const dirLabels = {
        RIGHT: 'მარჯვნივ →',
        LEFT: '← მარცხნივ',
        UP: 'ზემოთ ↑',
        DOWN: '↓ ქვემოთ'
      };

      let state = [4, 5, 0, 1, 2, 3];
      const rollSequence = [];

      for (let s = 0; s < stepsCount; s++) {
        const d = dirs[Math.floor(Math.random() * dirs.length)];
        rollSequence.push(d);
        const [T, B, F, K, R, L] = state;
        if (d === 'RIGHT') {
          state = [L, R, F, K, T, B];
        } else if (d === 'LEFT') {
          state = [R, L, F, K, B, T];
        } else if (d === 'UP') {
          state = [F, K, B, T, R, L];
        } else if (d === 'DOWN') {
          state = [K, F, T, B, R, L];
        }
      }

      const finalTopFace = state[0];
      promptEl.textContent = t('cube_net.prompt_rolling') || 'რა წახნაგი აღმოჩნდება ზემოთ გაგორების შემდეგ?';

      stageEl.innerHTML = `
        <div class="cubenet-roll-stage">
          <div class="cubenet-net-preview">${renderNetHtml(layout, facePattern)}</div>
          <div class="cubenet-roll-info">
            <div class="cubenet-initial-label">${t('cube_net.initial_top') || 'საწყისი ზედა წახნაგი:'}</div>
            <div class="cubenet-initial-box">
              ${facePattern === 'colors' 
                ? `<span class="cubenet-color-badge" style="background:${PALETTE[4].color};"></span> ${PALETTE[4].label}`
                : `<span class="cubenet-sym-badge">${PALETTE[4].symbol}</span>`}
            </div>
            <div class="cubenet-roll-steps">
              ${rollSequence.map(d => `<span class="cubenet-step-pill">${dirLabels[d]}</span>`).join(' ')}
            </div>
          </div>
        </div>
      `;

      const allFaces = [0, 1, 2, 3, 4, 5];
      const wrong = allFaces.filter(f => f !== finalTopFace).sort(() => Math.random() - 0.5).slice(0, choicesCount - 1);
      const choices = [finalTopFace, ...wrong].sort(() => Math.random() - 0.5);
      currentCorrectIndex = choices.indexOf(finalTopFace);

      choices.forEach((face, idx) => {
        const fd = PALETTE[face];
        const btn = document.createElement('button');
        btn.className = 'btn btn-secondary cubenet-opt-btn';
        if (facePattern === 'colors') {
          btn.innerHTML = `<span class="cubenet-color-badge" style="background:${fd.color};"></span> ${fd.label}`;
        } else {
          btn.innerHTML = `<span class="cubenet-sym-badge">${fd.symbol}</span>`;
        }
        btn.addEventListener('click', () => handleChoice(idx));
        optionsEl.appendChild(btn);
      });

    } else if (trialType === 'invalid_cube') {
      promptEl.textContent = t('cube_net.prompt_invalid') || 'იპოვე შეუძლებელი კუბი!';
      stageEl.innerHTML = renderNetHtml(layout, facePattern);

      const allValid = getAllValidViews();
      const validCubes = allValid.sort(() => Math.random() - 0.5).slice(0, choicesCount - 1);
      const invalidCube = getInvalidView();

      const cubes = [...validCubes, invalidCube].sort(() => Math.random() - 0.5);
      currentCorrectIndex = cubes.indexOf(invalidCube);

      cubes.forEach((cb, idx) => {
        const btn = document.createElement('button');
        btn.className = 'btn btn-secondary cubenet-cube-btn';
        btn.innerHTML = renderCubeSvg(cb, facePattern, 90);
        btn.addEventListener('click', () => handleChoice(idx));
        optionsEl.appendChild(btn);
      });

    } else if (trialType === 'cube_to_net') {
      promptEl.textContent = t('cube_net.prompt_cube_to_net') || 'რომელი შლილი შეესაბამება მოცემულ კუბს?';
      const allValid = getAllValidViews();
      const correctView = allValid[Math.floor(Math.random() * allValid.length)];
      stageEl.innerHTML = renderCubeSvg(correctView, facePattern, 120);

      const correctLayout = layout;
      const choices = [correctLayout];

      for (let i = 1; i < choicesCount; i++) {
        const perturbed = layout.map(cell => ({ ...cell }));
        const swapA = Math.floor(Math.random() * 6);
        const swapB = OPPOSITE_PAIRS[swapA];
        perturbed.forEach(c => {
          if (c.face === swapA) c.face = swapB;
          else if (c.face === swapB) c.face = swapA;
        });
        choices.push(perturbed);
      }

      const indexed = choices.map((c, i) => ({ layout: c, isCorrect: i === 0 })).sort(() => Math.random() - 0.5);
      currentCorrectIndex = indexed.findIndex(item => item.isCorrect);

      indexed.forEach((item, idx) => {
        const btn = document.createElement('button');
        btn.className = 'btn btn-secondary cubenet-net-choice-btn';
        btn.innerHTML = renderNetHtml(item.layout, facePattern);
        btn.addEventListener('click', () => handleChoice(idx));
        optionsEl.appendChild(btn);
      });

    } else {
      promptEl.textContent = t('cube_net.prompt_net_to_cube') || 'რომელი კუბი მიიღება ამ შლილის აწყობით?';
      stageEl.innerHTML = renderNetHtml(layout, facePattern);

      const allValid = getAllValidViews();
      const correctView = allValid[Math.floor(Math.random() * allValid.length)];
      
      const choices = [correctView];
      for (let i = 1; i < choicesCount; i++) {
        choices.push(getInvalidView());
      }

      const indexed = choices.map((c, i) => ({ cube: c, isCorrect: i === 0 })).sort(() => Math.random() - 0.5);
      currentCorrectIndex = indexed.findIndex(item => item.isCorrect);

      indexed.forEach((item, idx) => {
        const btn = document.createElement('button');
        btn.className = 'btn btn-secondary cubenet-cube-btn';
        btn.innerHTML = renderCubeSvg(item.cube, facePattern, 90);
        btn.addEventListener('click', () => handleChoice(idx));
        optionsEl.appendChild(btn);
      });
    }

    trialStartTime = Date.now();
    if (timerInterval) clearTimeout(timerInterval);
    const limit = cfg.limitMs || 25000;
    timerInterval = safeTimeout(() => {
      handleChoice(-1);
    }, limit);
  }

  function handleChoice(chosenIndex) {
    if (timerInterval) clearTimeout(timerInterval);
    const rt = Date.now() - trialStartTime;
    reactionTimes.push(rt);

    const isCorrect = (chosenIndex === currentCorrectIndex);
    const buttons = root.querySelectorAll('#cubenet-options button');

    buttons.forEach((btn, idx) => {
      btn.disabled = true;
      if (idx === currentCorrectIndex) {
        btn.classList.add('correct');
      } else if (idx === chosenIndex) {
        btn.classList.add('wrong');
      }
    });

    if (isCorrect) {
      correctCount++;
      const pts = tracker.addSuccess(rt);
      playCorrect(tracker.combo);
      if (tracker.combo % 3 === 0) playComboMilestone(tracker.combo);
      triggerHaptic('success');
      showFloatingScore(root, `+${pts}`, true);
    } else {
      tracker.addFailure();
      playWrong();
      triggerScreenShake(root);
      triggerHaptic('error');
    }

    currentTrial++;
    if (params.onProgress) params.onProgress(currentTrial, totalTrials);

    safeTimeout(() => {
      if (currentTrial < totalTrials) {
        loadTrial();
      } else {
        finishGame();
      }
    }, 1200);
  }

  function finishGame() {
    playComplete();
    triggerConfetti(root);

    const correctRatio = totalTrials > 0 ? (correctCount / totalTrials) : 0;
    const medianRtMs = calculateMedian(reactionTimes) || 8000;
    const speedBonus = Math.max(0, Math.min(20, Math.round((20000 - medianRtMs) / 1000)));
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
    loadTrial();
  }, () => isCancelled);

  return function unmount() {
    isCancelled = true;
    cancelCountdown();
    if (timerInterval) clearTimeout(timerInterval);
    activeTimeouts.forEach(clearTimeout);
    root.innerHTML = '';
  };
}
