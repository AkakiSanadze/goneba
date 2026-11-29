// Game: Cube Net (კუბის შლილი — 3D Spatial Folding & Rolling)
import { t } from '../i18n.js';
import {
  runCountdown,
  playCorrect,
  playWrong,
  playComboMilestone,
  playComplete,
  calculateMedian,
  shuffleArray,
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
  [0, 0, 1],
  [0, 0, -1],
  [1, 0, 0],
  [-1, 0, 0],
  [0, 1, 0],
  [0, -1, 0]
];

const OPPOSITE_PAIRS = {
  0: 1, 1: 0,
  2: 3, 3: 2,
  4: 5, 5: 4
};

const PALETTE = [
  { color: '#ef4444', key: 'red', symbol: '★', arrow: '↑', baseAngle: 0 },
  { color: '#3b82f6', key: 'blue', symbol: '●', arrow: '→', baseAngle: 90 },
  { color: '#10b981', key: 'green', symbol: '■', arrow: '↓', baseAngle: 180 },
  { color: '#f59e0b', key: 'yellow', symbol: '◆', arrow: '←', baseAngle: 270 },
  { color: '#8b5cf6', key: 'purple', symbol: '▲', arrow: '↗', baseAngle: 45 },
  { color: '#ec4899', key: 'pink', symbol: '✖', arrow: '↘', baseAngle: 135 }
];

// All 3 hexomino layouts verified to fold into a valid 6-face closed cube:
const NET_LAYOUTS = [
  // Layout 0: Standard Latin Cross (1-4-1)
  [
    { face: 4, r: 0, c: 1 },
    { face: 3, r: 1, c: 0 },
    { face: 0, r: 1, c: 1 },
    { face: 2, r: 1, c: 2 },
    { face: 1, r: 1, c: 3 },
    { face: 5, r: 2, c: 1 }
  ],
  // Layout 1: Shifted T-Cross (1-4-1)
  [
    { face: 4, r: 0, c: 0 },
    { face: 3, r: 1, c: 0 },
    { face: 0, r: 1, c: 1 },
    { face: 2, r: 1, c: 2 },
    { face: 1, r: 1, c: 3 },
    { face: 5, r: 2, c: 2 }
  ],
  // Layout 2: Stepped Zigzag
  [
    { face: 4, r: 0, c: 1 },
    { face: 3, r: 1, c: 0 },
    { face: 0, r: 1, c: 1 },
    { face: 2, r: 1, c: 2 },
    { face: 5, r: 2, c: 2 },
    { face: 1, r: 2, c: 3 }
  ]
];

let svgUid = 0;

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

function getAllValidViews() {
  const views = [];
  for (let top = 0; top < 6; top++) {
    for (let left = 0; left < 6; left++) {
      if (left === top || left === OPPOSITE_PAIRS[top]) continue;
      const rVec = crossProduct(FACE_VECTORS[top], FACE_VECTORS[left]);
      const right = getFaceIndex(rVec);
      if (right !== -1) {
        views.push({ top, left, right, valid: true });
      }
    }
  }
  return views;
}

function viewKey(v) {
  return `${v.top}-${v.left}-${v.right}`;
}

function getInvalidView(excludeKeys, forceMirrorOf = null) {
  const valid = getAllValidViews();
  for (let attempt = 0; attempt < 60; attempt++) {
    let candidate;
    if (forceMirrorOf && attempt === 0) {
      candidate = { top: forceMirrorOf.top, left: forceMirrorOf.right, right: forceMirrorOf.left, valid: false };
    } else if (Math.random() < 0.5) {
      const top = Math.floor(Math.random() * 6);
      const left = OPPOSITE_PAIRS[top];
      const rem = [0, 1, 2, 3, 4, 5].filter(f => f !== top && f !== left);
      const right = rem[Math.floor(Math.random() * rem.length)];
      candidate = { top, left, right, valid: false };
    } else {
      const v = valid[Math.floor(Math.random() * valid.length)];
      candidate = { top: v.top, left: v.right, right: v.left, valid: false };
    }
    const k = viewKey(candidate);
    if (!excludeKeys.has(k)) {
      excludeKeys.add(k);
      return candidate;
    }
  }
  return { top: 0, left: 1, right: 2, valid: false };
}

function renderCubeSvg(view, facePattern = 'colors', size = 110) {
  const cx = 55;
  const cy = 57;
  const R = 44;
  const dx = 38.1;
  const dy = 22;
  const filterId = `cube-shadow-${++svgUid}`;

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
        <filter id="${filterId}" x="-10%" y="-10%" width="120%" height="120%">
          <feDropShadow dx="0" dy="4" stdDeviation="4" flood-opacity="0.25"/>
        </filter>
      </defs>
      <g filter="url(#${filterId})">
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
        gridCells += `<div class="cubenet-cell empty" style="grid-row: ${r + 1}; grid-column: ${c + 1};"></div>`;
      }
    }
  }

  return `
    <div class="cubenet-grid" style="grid-template-rows: repeat(${rows}, auto); grid-template-columns: repeat(${cols}, auto);">
      ${gridCells}
    </div>
  `;
}

function netSignature(layout) {
  return [...layout]
    .sort((a, b) => (a.r - b.r) || (a.c - b.c))
    .map(c => `${c.r},${c.c}:${c.face}`)
    .join('|');
}

function renderFaceOptionHtml(faceIdx, facePattern) {
  const fd = PALETTE[faceIdx];
  if (facePattern === 'colors') {
    return `<span class="cubenet-color-badge" style="background:${fd.color};"></span> ${t('colors.' + fd.key)}`;
  }
  if (facePattern === 'symbols') {
    return `<span class="cubenet-sym-badge">${fd.symbol}</span>`;
  }
  return `<span class="cubenet-sym-badge">${fd.arrow}</span>`;
}

export function mount(root, params, onFinish) {
  const level = clampLevel(params.level);
  const cfg = getLevelConfig(id, level);
  const totalTrials = params.trials || 6;
  const tracker = new ScoreTracker(130);
  const limitMs = cfg.limitMs || 25000;

  let isCancelled = false;
  let timerRafId = null;
  let activeTimeouts = [];
  let trialActive = false;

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
    if (timerRafId) {
      cancelAnimationFrame(timerRafId);
      timerRafId = null;
    }
  }

  root.innerHTML = `
    <div class="game-workspace cubenet-container">
      <div class="game-hud-bar">
        <div class="game-hud-score">
          <span class="game-hud-score-label">${t('gameplay.score')}</span>
          <span id="cn-hud-score" class="game-hud-score-val">0</span>
        </div>
        <div id="cn-hud-combo" class="game-hud-combo">
          <span aria-hidden="true">🔥</span>
          <span id="cn-hud-combo-val">1x</span>
        </div>
      </div>
      <div class="game-timer-track"><div class="game-timer-fill" id="cn-timer-fill"></div></div>
      <div class="cubenet-prompt game-instruction-banner" id="cubenet-prompt"></div>
      <div class="cubenet-stage card" id="cubenet-stage"></div>
      <div class="cubenet-options-grid" id="cubenet-options"></div>
    </div>
  `;

  const scoreValEl = root.querySelector('#cn-hud-score');
  const comboEl = root.querySelector('#cn-hud-combo');
  const comboValEl = root.querySelector('#cn-hud-combo-val');
  const timerFill = root.querySelector('#cn-timer-fill');

  function updateHUD(multiplier) {
    if (scoreValEl) scoreValEl.textContent = tracker.score;
    if (comboValEl) comboValEl.textContent = `${multiplier}x`;
    if (comboEl) {
      if (multiplier >= 4) comboEl.className = 'game-hud-combo active max-combo';
      else if (multiplier > 1) comboEl.className = 'game-hud-combo active';
      else comboEl.className = 'game-hud-combo';
    }
  }

  let currentTrial = 0;
  let correctCount = 0;
  let trialStartTime = 0;
  let reactionTimes = [];
  let currentCorrectIndex = -1;

  function loadTrial() {
    if (isCancelled) return;
    stopTimer();
    if (params.onProgress) {
      params.onProgress(currentTrial + 1, totalTrials);
    }

    const promptEl = root.querySelector('#cubenet-prompt');
    const stageEl = root.querySelector('#cubenet-stage');
    const optionsEl = root.querySelector('#cubenet-options');

    if (!stageEl || !optionsEl) return;
    optionsEl.innerHTML = '';

    let trialType = cfg.type || 'net_to_cube';
    if (trialType === 'mixed_net') {
      const mixedPool = ['net_to_cube', 'cube_to_net', 'opposite_face'];
      trialType = mixedPool[currentTrial % mixedPool.length];
    }

    const facePattern = cfg.facePattern || 'colors';
    const choicesCount = cfg.choicesCount || 4;
    const layout = NET_LAYOUTS[Math.floor(Math.random() * NET_LAYOUTS.length)];

    if (trialType === 'opposite_face') {
      const targetFace = Math.floor(Math.random() * 6);
      const oppFace = OPPOSITE_PAIRS[targetFace];
      promptEl.textContent = t('cube_net.prompt_opposite');
      stageEl.innerHTML = renderNetHtml(layout, facePattern, targetFace);

      const others = shuffleArray([0, 1, 2, 3, 4, 5].filter(f => f !== targetFace && f !== oppFace));
      const choices = shuffleArray([oppFace, ...others.slice(0, choicesCount - 1)]);
      currentCorrectIndex = choices.indexOf(oppFace);

      choices.forEach((face, idx) => {
        const fd = PALETTE[face];
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'btn btn-secondary cubenet-opt-btn';
        btn.setAttribute('aria-label', `${t('colors.' + fd.key)} (${idx + 1})`);
        btn.innerHTML = renderFaceOptionHtml(face, facePattern);
        btn.addEventListener('click', () => handleChoice(idx));
        optionsEl.appendChild(btn);
      });
    } else if (trialType === 'cube_rolling') {
      const stepsCount = cfg.rollSteps || 3;
      const dirs = ['RIGHT', 'UP', 'LEFT', 'DOWN'];
      const dirLabels = {
        RIGHT: t('cube_net.rollRight'),
        LEFT: t('cube_net.rollLeft'),
        UP: t('cube_net.rollUp'),
        DOWN: t('cube_net.rollDown')
      };

      // state = [Top, Bottom, Front, Back, Right, Left]
      let state = [4, 5, 0, 1, 2, 3];
      const rollSequence = [];

      for (let s = 0; s < stepsCount; s++) {
        const d = dirs[Math.floor(Math.random() * dirs.length)];
        rollSequence.push(d);
        const [T, B, F, K, R, L] = state;
        if (d === 'RIGHT') state = [L, R, F, K, T, B];
        else if (d === 'LEFT') state = [R, L, F, K, B, T];
        else if (d === 'UP') state = [F, K, B, T, R, L];
        else state = [K, F, T, B, R, L];
      }

      const finalTopFace = state[0];
      promptEl.textContent = t('cube_net.prompt_rolling');

      stageEl.innerHTML = `
        <div class="cubenet-roll-stage">
          <div class="cubenet-net-preview">${renderNetHtml(layout, facePattern)}</div>
          <div class="cubenet-roll-info">
            <div class="cubenet-initial-label">${t('cube_net.initial_top')}</div>
            <div class="cubenet-initial-box">${renderFaceOptionHtml(4, facePattern)}</div>
            <div class="cubenet-roll-steps">
              ${rollSequence.map(d => `<span class="cubenet-step-pill">${dirLabels[d]}</span>`).join(' ')}
            </div>
          </div>
        </div>
      `;

      const wrong = shuffleArray([0, 1, 2, 3, 4, 5].filter(f => f !== finalTopFace)).slice(0, choicesCount - 1);
      const choices = shuffleArray([finalTopFace, ...wrong]);
      currentCorrectIndex = choices.indexOf(finalTopFace);

      choices.forEach((face, idx) => {
        const fd = PALETTE[face];
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'btn btn-secondary cubenet-opt-btn';
        btn.setAttribute('aria-label', `${t('colors.' + fd.key)} (${idx + 1})`);
        btn.innerHTML = renderFaceOptionHtml(face, facePattern);
        btn.addEventListener('click', () => handleChoice(idx));
        optionsEl.appendChild(btn);
      });
    } else if (trialType === 'invalid_cube') {
      promptEl.textContent = t('cube_net.prompt_invalid');
      stageEl.innerHTML = renderNetHtml(layout, facePattern);

      const validCubes = shuffleArray(getAllValidViews()).slice(0, choicesCount - 1);
      const usedKeys = new Set(validCubes.map(viewKey));
      const invalidCube = getInvalidView(usedKeys);

      const cubes = shuffleArray([...validCubes, invalidCube]);
      currentCorrectIndex = cubes.indexOf(invalidCube);

      cubes.forEach((cb, idx) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'btn btn-secondary cubenet-cube-btn';
        btn.setAttribute('aria-label', `${idx + 1}`);
        btn.innerHTML = renderCubeSvg(cb, facePattern, 90);
        btn.addEventListener('click', () => handleChoice(idx));
        optionsEl.appendChild(btn);
      });
    } else if (trialType === 'cube_to_net') {
      promptEl.textContent = t('cube_net.prompt_cube_to_net');
      const allValid = getAllValidViews();
      const correctView = allValid[Math.floor(Math.random() * allValid.length)];
      stageEl.innerHTML = renderCubeSvg(correctView, facePattern, 120);

      const choices = [layout];
      const seenSigs = new Set([netSignature(layout)]);
      const allSwapPairs = [];
      for (let a = 0; a < 6; a++) {
        for (let b = a + 1; b < 6; b++) {
          allSwapPairs.push([a, b]);
        }
      }

      for (const [swapA, swapB] of shuffleArray(allSwapPairs)) {
        if (choices.length >= choicesCount) break;
        const perturbed = layout.map(cell => {
          if (cell.face === swapA) return { ...cell, face: swapB };
          if (cell.face === swapB) return { ...cell, face: swapA };
          return { ...cell };
        });
        const sig = netSignature(perturbed);
        if (!seenSigs.has(sig)) {
          seenSigs.add(sig);
          choices.push(perturbed);
        }
      }

      const indexed = shuffleArray(choices.map((c, i) => ({ layout: c, isCorrect: i === 0 })));
      currentCorrectIndex = indexed.findIndex(item => item.isCorrect);

      indexed.forEach((item, idx) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'btn btn-secondary cubenet-net-choice-btn';
        btn.setAttribute('aria-label', `${idx + 1}`);
        btn.innerHTML = renderNetHtml(item.layout, facePattern);
        btn.addEventListener('click', () => handleChoice(idx));
        optionsEl.appendChild(btn);
      });
    } else {
      promptEl.textContent = t('cube_net.prompt_net_to_cube');
      stageEl.innerHTML = renderNetHtml(layout, facePattern);

      const allValid = getAllValidViews();
      const correctView = allValid[Math.floor(Math.random() * allValid.length)];
      const usedKeys = new Set([viewKey(correctView)]);

      const choices = [correctView];
      for (let i = 1; i < choicesCount; i++) {
        const mirrorSource = (cfg.mirrorDistractor && i === 1) ? correctView : null;
        choices.push(getInvalidView(usedKeys, mirrorSource));
      }

      const indexed = shuffleArray(choices.map((c, i) => ({ cube: c, isCorrect: i === 0 })));
      currentCorrectIndex = indexed.findIndex(item => item.isCorrect);

      indexed.forEach((item, idx) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'btn btn-secondary cubenet-cube-btn';
        btn.setAttribute('aria-label', `${idx + 1}`);
        btn.innerHTML = renderCubeSvg(item.cube, facePattern, 90);
        btn.addEventListener('click', () => handleChoice(idx));
        optionsEl.appendChild(btn);
      });
    }

    trialActive = true;
    trialStartTime = performance.now();
    if (timerFill) timerFill.style.width = '100%';

    function tickTimer(now) {
      if (!trialActive || isCancelled) return;
      const elapsed = now - trialStartTime;
      const rem = Math.max(0, 1 - elapsed / limitMs);
      if (timerFill) timerFill.style.width = `${(rem * 100).toFixed(1)}%`;
      if (elapsed >= limitMs) {
        handleChoice(-1);
        return;
      }
      timerRafId = requestAnimationFrame(tickTimer);
    }
    timerRafId = requestAnimationFrame(tickTimer);
  }

  function handleChoice(chosenIndex) {
    if (!trialActive || isCancelled) return;
    trialActive = false;
    stopTimer();

    const rt = performance.now() - trialStartTime;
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
      reactionTimes.push(rt);
      const res = tracker.registerHit(rt, limitMs);
      updateHUD(res.multiplier);
      playCorrect(res.combo);
      if (res.milestoneReached) playComboMilestone(res.multiplier);
      triggerHaptic('success');
      showFloatingScore(root, `+${res.earned}`, res.multiplier > 1);
    } else {
      tracker.registerMiss();
      updateHUD(1);
      playWrong();
      triggerScreenShake(root);
      triggerHaptic('error');
    }

    currentTrial++;
    safeTimeout(() => {
      if (currentTrial < totalTrials) {
        loadTrial();
      } else {
        finishGame();
      }
    }, 1100);
  }

  function onKeyDown(e) {
    if (!trialActive || isCancelled || e.repeat) return;
    const idx = parseInt(e.key, 10) - 1;
    const buttons = root.querySelectorAll('#cubenet-options button');
    if (idx >= 0 && idx < buttons.length) {
      e.preventDefault();
      handleChoice(idx);
    }
  }
  window.addEventListener('keydown', onKeyDown);

  function finishGame() {
    trialActive = false;
    stopTimer();
    window.removeEventListener('keydown', onKeyDown);
    playComplete();
    triggerConfetti(root);

    const correctRatio = totalTrials > 0 ? (correctCount / totalTrials) : 0;
    const medianRtMs = calculateMedian(reactionTimes);
    const speedBonus = medianRtMs !== null
      ? Math.max(0, Math.min(20, Math.round((limitMs - medianRtMs) / 1000)))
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
    loadTrial();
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
