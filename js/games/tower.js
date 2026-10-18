// Game: Tower Planner (კოშკის გეგმა — Tower of London / Planning)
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

export const id = 'tower';
export const domain = 'tower';

export function defaultParams() {
  return { level: 1, trials: 5 };
}

const BALL_COLORS = ['#ef4444', '#3b82f6', '#10b981', '#f59e0b', '#8b5cf6', '#ec4899'];

// BFS solver to find shortest path between two states
function solveBFS(startState, targetState, pegsCount) {
  const serialize = (s) => s.map(peg => peg.join(',')).join('|');
  const targetKey = serialize(targetState);
  const startKey = serialize(startState);
  if (startKey === targetKey) return 0;

  const queue = [{ state: startState, depth: 0 }];
  const visited = new Set([startKey]);

  while (queue.length > 0) {
    const { state, depth } = queue.shift();
    if (depth >= 12) continue; // cap search

    for (let from = 0; from < pegsCount; from++) {
      if (state[from].length === 0) continue;
      for (let to = 0; to < pegsCount; to++) {
        if (from === to) continue;
        const nextState = state.map(p => [...p]);
        const ball = nextState[from].pop();
        nextState[to].push(ball);
        const key = serialize(nextState);
        if (key === targetKey) return depth + 1;
        if (!visited.has(key)) {
          visited.add(key);
          queue.push({ state: nextState, depth: depth + 1 });
        }
      }
    }
  }
  return -1;
}

// Generate puzzle with exactly targetMinMoves
function generatePuzzle(ballsCount, targetMinMoves, pegsCount = 3) {
  for (let attempt = 0; attempt < 100; attempt++) {
    // Distribute balls randomly into pegs
    const balls = Array.from({ length: ballsCount }, (_, i) => i);
    const start = Array.from({ length: pegsCount }, () => []);
    const shuffled = [...balls].sort(() => Math.random() - 0.5);
    shuffled.forEach(b => {
      const peg = Math.floor(Math.random() * pegsCount);
      start[peg].push(b);
    });

    // Make N random moves from start to get target
    let target = start.map(p => [...p]);
    for (let step = 0; step < targetMinMoves * 3; step++) {
      const nonEmpties = target.map((p, i) => p.length > 0 ? i : -1).filter(i => i >= 0);
      const from = nonEmpties[Math.floor(Math.random() * nonEmpties.length)];
      const toOptions = Array.from({ length: pegsCount }, (_, i) => i).filter(i => i !== from);
      const to = toOptions[Math.floor(Math.random() * toOptions.length)];
      target[to].push(target[from].pop());
    }

    const dist = solveBFS(start, target, pegsCount);
    if (dist === targetMinMoves) {
      return { start, target, minMoves: dist };
    }
  }
  // Fallback: simple shift
  const start = Array.from({ length: pegsCount }, () => []);
  const target = Array.from({ length: pegsCount }, () => []);
  start[0] = Array.from({ length: ballsCount }, (_, i) => i);
  target[Math.min(pegsCount - 1, 1)] = Array.from({ length: ballsCount }, (_, i) => i);
  const dist = solveBFS(start, target, pegsCount);
  return { start, target, minMoves: dist > 0 ? dist : targetMinMoves };
}

export function mount(root, params, onFinish) {
  const level = clampLevel(params.level);
  const cfg = getLevelConfig(id, level);
  const totalTrials = params.trials || 5;
  const tracker = new ScoreTracker(150);

  let isCancelled = false;
  let isTransitioning = false;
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
    <div class="tower-game-container">
      <div class="tower-header">
        <div class="tower-target-card" id="tower-target-box">
          <span class="tower-sublabel">${t('tower.targetTitle')}</span>
          <div class="tower-pegs-row" id="tower-target-pegs"></div>
        </div>
        <div class="tower-stats-panel">
          <div class="tower-stat-item">
            <span class="stat-lbl">${t('tower.moves')}</span>
            <span class="stat-num" id="tower-moves-count">0</span>
          </div>
          <div class="tower-stat-item">
            <span class="stat-lbl">${t('tower.minMoves')}</span>
            <span class="stat-num text-ok" id="tower-min-moves">${cfg.minMoves}</span>
          </div>
        </div>
      </div>
      <div class="tower-prompt" id="tower-prompt">${t('tower.prompt')}</div>
      <div class="tower-current-board">
        <div class="tower-pegs-row" id="tower-current-pegs"></div>
      </div>
      <div class="tower-controls" id="tower-controls"></div>
    </div>
  `;

  let currentTrial = 0;
  let currentMoves = 0;
  let selectedPeg = null;
  let stateCurrent = [];
  let stateHistory = [];
  let puzzle = null;
  let trialRts = [];
  let trialScores = [];
  let trialStartTime = 0;

  function renderPegs(container, state, isInteractive = false) {
    container.innerHTML = '';
    state.forEach((pegBalls, pegIdx) => {
      const pegEl = document.createElement('div');
      pegEl.className = `tower-peg-col ${isInteractive ? 'interactive' : ''} ${selectedPeg === pegIdx ? 'selected' : ''}`;
      pegEl.dataset.peg = pegIdx;

      const pole = document.createElement('div');
      pole.className = 'tower-pole';
      pegEl.appendChild(pole);

      const stack = document.createElement('div');
      stack.className = 'tower-ball-stack';
      pegBalls.forEach(ballId => {
        const ball = document.createElement('div');
        ball.className = 'tower-ball';
        ball.style.backgroundColor = BALL_COLORS[ballId % BALL_COLORS.length];
        ball.textContent = ballId + 1;
        stack.appendChild(ball);
      });
      pegEl.appendChild(stack);

      const base = document.createElement('div');
      base.className = 'tower-base';
      pegEl.appendChild(base);

      if (isInteractive) {
        pegEl.addEventListener('click', () => onPegClick(pegIdx));
      }

      container.appendChild(pegEl);
    });
  }

  function onPegClick(pegIdx) {
    if (isCancelled || !puzzle || isTransitioning) return;

    if (selectedPeg === null) {
      if (stateCurrent[pegIdx].length > 0) {
        selectedPeg = pegIdx;
        renderCurrent();
      }
    } else if (selectedPeg === pegIdx) {
      selectedPeg = null;
      renderCurrent();
    } else {
      // Move top ball from selectedPeg to pegIdx
      stateHistory.push(stateCurrent.map(p => [...p]));
      const ball = stateCurrent[selectedPeg].pop();
      stateCurrent[pegIdx].push(ball);
      currentMoves++;
      selectedPeg = null;

      const movesCountEl = root.querySelector('#tower-moves-count');
      if (movesCountEl) movesCountEl.textContent = currentMoves;

      renderCurrent();
      checkWin();
    }
  }

  function renderCurrent() {
    const curContainer = root.querySelector('#tower-current-pegs');
    if (curContainer) renderPegs(curContainer, stateCurrent, true);
  }

  function checkWin() {
    const serialize = (s) => s.map(p => p.join(',')).join('|');
    if (serialize(stateCurrent) === serialize(puzzle.target)) {
      // Solved!
      isTransitioning = true;
      const rt = Date.now() - trialStartTime;
      trialRts.push(rt);

      const optimal = puzzle.minMoves;
      const efficiency = Math.max(0.2, Math.min(1.0, optimal / Math.max(optimal, currentMoves)));
      trialScores.push(efficiency);

      playCorrect();
      tracker.add(efficiency >= 0.9 ? 1 : 0, rt);
      showFloatingScore(root, `+${Math.round(efficiency * 100)}`, true);

      currentTrial++;
      if (params.onProgress) params.onProgress(currentTrial, totalTrials);

      if (currentTrial < totalTrials) {
        safeTimeout(loadTrial, 700);
      } else {
        safeTimeout(finishGame, 800);
      }
    }
  }

  function loadTrial() {
    if (isCancelled) return;
    isTransitioning = false;
    puzzle = generatePuzzle(cfg.ballsCount, cfg.minMoves, cfg.pegsCount || 3);
    stateCurrent = puzzle.start.map(p => [...p]);
    stateHistory = [];
    currentMoves = 0;
    selectedPeg = null;
    trialStartTime = Date.now();

    const movesCountEl = root.querySelector('#tower-moves-count');
    if (movesCountEl) movesCountEl.textContent = '0';
    const minMovesEl = root.querySelector('#tower-min-moves');
    if (minMovesEl) minMovesEl.textContent = puzzle.minMoves;

    const targetContainer = root.querySelector('#tower-target-pegs');
    if (targetContainer) renderPegs(targetContainer, puzzle.target, false);

    const targetBox = root.querySelector('#tower-target-box');
    if (targetBox) {
      targetBox.classList.remove('blind-hidden');
      if (cfg.blind) {
        safeTimeout(() => {
          if (targetBox) targetBox.classList.add('blind-hidden');
        }, cfg.previewMs || 4000);
      }
    }

    renderCurrent();
    renderControls();
  }

  function renderControls() {
    const ctrl = root.querySelector('#tower-controls');
    if (!ctrl) return;
    ctrl.innerHTML = '';

    if (cfg.allowUndo) {
      const undoBtn = document.createElement('button');
      undoBtn.type = 'button';
      undoBtn.className = 'btn btn-secondary';
      undoBtn.textContent = `↩ ${t('tower.undo')}`;
      undoBtn.addEventListener('click', () => {
        if (stateHistory.length > 0) {
          stateCurrent = stateHistory.pop();
          currentMoves = Math.max(0, currentMoves - 1);
          selectedPeg = null;
          const movesCountEl = root.querySelector('#tower-moves-count');
          if (movesCountEl) movesCountEl.textContent = currentMoves;
          renderCurrent();
        }
      });
      ctrl.appendChild(undoBtn);
    }

    const resetBtn = document.createElement('button');
    resetBtn.type = 'button';
    resetBtn.className = 'btn btn-secondary';
    resetBtn.textContent = `↺ ${t('tower.reset')}`;
    resetBtn.addEventListener('click', () => {
      stateCurrent = puzzle.start.map(p => [...p]);
      stateHistory = [];
      selectedPeg = null;
      currentMoves = 0;
      const movesCountEl = root.querySelector('#tower-moves-count');
      if (movesCountEl) movesCountEl.textContent = '0';
      renderCurrent();
    });
    ctrl.appendChild(resetBtn);
  }

  function finishGame() {
    playComplete();
    triggerConfetti(root);

    const correctRatio = trialScores.length > 0
      ? (trialScores.reduce((a, b) => a + b, 0) / totalTrials)
      : 0;
    const medianRtMs = calculateMedian(trialRts) || 4000;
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
    loadTrial();
  }, () => isCancelled);

  return function unmount() {
    isCancelled = true;
    cancelCountdown();
    activeTimeouts.forEach(clearTimeout);
    root.innerHTML = '';
  };
}
