// Game: Tower Planner (კოშკის გეგმა — Tower of London / Planning)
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

export const id = 'tower';
export const domain = 'tower';

export function defaultParams() {
  return { level: 1, trials: 5 };
}

const BALL_COLORS = ['#ef4444', '#3b82f6', '#10b981', '#f59e0b', '#8b5cf6', '#ec4899'];

const serializeState = (s) => s.map(peg => peg.join(',')).join('|');

// Bidirectional BFS shortest distance (<100ms even at 6 balls / 4 pegs / 9 moves)
function bidirBFS(startState, targetState, pegsCount, maxDepth = 12) {
  const startKey = serializeState(startState);
  const targetKey = serializeState(targetState);
  if (startKey === targetKey) return 0;

  const fMap = new Map([[startKey, 0]]);
  const bMap = new Map([[targetKey, 0]]);
  let fq = [startState];
  let bq = [targetState];
  let fd = 0;
  let bd = 0;

  while (fq.length > 0 && bq.length > 0 && fd + bd < maxDepth) {
    if (fq.length <= bq.length) {
      fd++;
      const next = [];
      for (const state of fq) {
        for (let from = 0; from < pegsCount; from++) {
          if (state[from].length === 0) continue;
          for (let to = 0; to < pegsCount; to++) {
            if (from === to) continue;
            const ns = state.map(p => [...p]);
            ns[to].push(ns[from].pop());
            const k = serializeState(ns);
            if (bMap.has(k)) return fd + bMap.get(k);
            if (!fMap.has(k)) {
              fMap.set(k, fd);
              next.push(ns);
            }
          }
        }
      }
      fq = next;
    } else {
      bd++;
      const next = [];
      for (const state of bq) {
        for (let from = 0; from < pegsCount; from++) {
          if (state[from].length === 0) continue;
          for (let to = 0; to < pegsCount; to++) {
            if (from === to) continue;
            const ns = state.map(p => [...p]);
            ns[to].push(ns[from].pop());
            const k = serializeState(ns);
            if (fMap.has(k)) return fMap.get(k) + bd;
            if (!bMap.has(k)) {
              bMap.set(k, bd);
              next.push(ns);
            }
          }
        }
      }
      bq = next;
    }
  }
  return -1;
}

function generatePuzzle(ballsCount, targetMinMoves, pegsCount = 3) {
  let bestFallback = null;
  let bestDiff = Infinity;

  for (let attempt = 0; attempt < 90; attempt++) {
    const start = Array.from({ length: pegsCount }, () => []);
    const balls = shuffleArray(Array.from({ length: ballsCount }, (_, i) => i));
    balls.forEach(b => {
      start[Math.floor(Math.random() * pegsCount)].push(b);
    });

    const target = start.map(p => [...p]);
    let prevFrom = -1;
    let prevTo = -1;
    const walkSteps = Math.max(targetMinMoves, Math.round(targetMinMoves * 1.4) + 2);
    for (let step = 0; step < walkSteps; step++) {
      const nonEmpties = target.map((p, i) => (p.length > 0 ? i : -1)).filter(i => i >= 0);
      if (nonEmpties.length === 0) break;
      const from = nonEmpties[Math.floor(Math.random() * nonEmpties.length)];
      const toOptions = Array.from({ length: pegsCount }, (_, i) => i)
        .filter(i => i !== from && !(from === prevTo && i === prevFrom));
      const to = (toOptions.length > 0 ? toOptions : Array.from({ length: pegsCount }, (_, i) => i).filter(i => i !== from))[
        Math.floor(Math.random() * (toOptions.length || (pegsCount - 1)))
      ];
      target[to].push(target[from].pop());
      prevFrom = from;
      prevTo = to;
    }

    const dist = bidirBFS(start, target, pegsCount, targetMinMoves + 2);
    if (dist === targetMinMoves) {
      return { start, target, minMoves: dist };
    }
    if (dist > 0) {
      const diff = Math.abs(dist - targetMinMoves);
      if (diff < bestDiff) {
        bestDiff = diff;
        bestFallback = { start, target, minMoves: dist };
      }
    }
  }

  if (bestFallback) return bestFallback;

  const start = Array.from({ length: pegsCount }, () => []);
  const target = Array.from({ length: pegsCount }, () => []);
  start[0] = Array.from({ length: ballsCount }, (_, i) => i);
  target[Math.min(pegsCount - 1, 1)] = Array.from({ length: ballsCount }, (_, i) => i);
  const dist = bidirBFS(start, target, pegsCount, 12);
  return { start, target, minMoves: dist > 0 ? dist : targetMinMoves };
}

export function mount(root, params, onFinish) {
  const level = clampLevel(params.level);
  const cfg = getLevelConfig(id, level);
  const totalTrials = params.trials || 5;
  const pegsCount = cfg.pegsCount || 3;
  const tracker = new ScoreTracker(150);

  let isCancelled = false;
  let isTransitioning = false;
  let isPreplanning = false;
  let activeTimeouts = [];
  let blindTimer = null;
  let preplanInterval = null;
  let limitRafId = null;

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

  function clearTrialTimers() {
    if (blindTimer) {
      clearTimeout(blindTimer);
      blindTimer = null;
    }
    if (preplanInterval) {
      clearInterval(preplanInterval);
      preplanInterval = null;
    }
    if (limitRafId !== null) {
      cancelAnimationFrame(limitRafId);
      limitRafId = null;
    }
  }

  root.innerHTML = '';
  const container = document.createElement('div');
  container.className = 'game-workspace tower-game-container';

  // HUD bar
  const hudBar = document.createElement('div');
  hudBar.className = 'game-hud-bar';
  hudBar.innerHTML = `
    <div class="game-hud-score">
      <span class="game-hud-score-label">${t('gameplay.score')}</span>
      <span id="tow-hud-score" class="game-hud-score-val">0</span>
    </div>
    <div id="tow-hud-combo" class="game-hud-combo">
      <span>🔥</span>
      <span id="tow-hud-combo-val">1x</span>
    </div>
  `;
  container.appendChild(hudBar);

  const stageWrap = document.createElement('div');
  stageWrap.className = 'tower-game-container';
  stageWrap.innerHTML = `
    <div class="tower-header">
      <div class="tower-target-card" id="tower-target-box">
        <span class="tower-sublabel">${t('tower.targetTitle')}</span>
        <div class="tower-pegs-row mini" id="tower-target-pegs"></div>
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
    <div class="game-timer-track" id="tower-timer-track" style="${cfg.limitMs ? '' : 'display:none'}">
      <div class="game-timer-fill" id="tower-timer-fill"></div>
    </div>
    <div class="tower-prompt" id="tower-prompt">${t('tower.prompt')}</div>
    <div class="tower-current-board">
      <div class="tower-pegs-row" id="tower-current-pegs"></div>
    </div>
    <div class="tower-controls" id="tower-controls"></div>
  `;
  container.appendChild(stageWrap);
  root.appendChild(container);

  const scoreValEl = hudBar.querySelector('#tow-hud-score');
  const comboEl = hudBar.querySelector('#tow-hud-combo');
  const comboValEl = hudBar.querySelector('#tow-hud-combo-val');
  const promptEl = stageWrap.querySelector('#tower-prompt');
  const timerFill = stageWrap.querySelector('#tower-timer-fill');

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
  let currentMoves = 0;
  let selectedPeg = null;
  let stateCurrent = [];
  let stateHistory = [];
  let puzzle = null;
  const trialRts = [];
  const trialScores = [];
  let trialStartTime = 0;

  function renderPegs(targetContainer, state, isInteractive = false) {
    targetContainer.innerHTML = '';
    state.forEach((pegBalls, pegIdx) => {
      const pegEl = document.createElement(isInteractive ? 'button' : 'div');
      if (isInteractive) {
        pegEl.type = 'button';
        pegEl.disabled = isPreplanning || isTransitioning;
        pegEl.setAttribute('aria-label', `${pegIdx + 1}`);
      }
      pegEl.className = `tower-peg-col ${isInteractive ? 'interactive' : 'mini'} ${selectedPeg === pegIdx ? 'selected' : ''}`;
      pegEl.dataset.peg = pegIdx;

      const pole = document.createElement('div');
      pole.className = 'tower-rod-stem';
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

      targetContainer.appendChild(pegEl);
    });
  }

  function onPegClick(pegIdx) {
    if (isCancelled || !puzzle || isTransitioning || isPreplanning) return;

    if (selectedPeg === null) {
      if (stateCurrent[pegIdx].length > 0) {
        selectedPeg = pegIdx;
        renderCurrent();
      }
    } else if (selectedPeg === pegIdx) {
      selectedPeg = null;
      renderCurrent();
    } else {
      stateHistory.push(stateCurrent.map(p => [...p]));
      const ball = stateCurrent[selectedPeg].pop();
      stateCurrent[pegIdx].push(ball);
      currentMoves++;
      selectedPeg = null;

      const movesCountEl = stageWrap.querySelector('#tower-moves-count');
      if (movesCountEl) movesCountEl.textContent = currentMoves;

      renderCurrent();
      checkWin();
    }
  }

  function renderCurrent() {
    const curContainer = stageWrap.querySelector('#tower-current-pegs');
    if (curContainer) renderPegs(curContainer, stateCurrent, true);
  }

  function failTrialTimeout() {
    if (isCancelled || isTransitioning) return;
    isTransitioning = true;
    isPreplanning = false;
    clearTrialTimers();
    trialScores.push(0);
    tracker.registerMiss();
    updateHUD(1);
    playWrong();
    triggerHaptic('error');
    triggerScreenShake(stageWrap);
    renderCurrent();

    currentTrial++;
    if (currentTrial < totalTrials) {
      safeTimeout(loadTrial, 750);
    } else {
      safeTimeout(finishGame, 800);
    }
  }

  function checkWin() {
    if (serializeState(stateCurrent) === serializeState(puzzle.target)) {
      isTransitioning = true;
      clearTrialTimers();
      const rt = performance.now() - trialStartTime;
      trialRts.push(rt);

      const optimal = puzzle.minMoves;
      const efficiency = Math.max(0.2, Math.min(1.0, optimal / Math.max(optimal, currentMoves)));
      trialScores.push(efficiency);

      if (efficiency >= 0.75) {
        const res = tracker.registerHit(rt, Math.max(6000, optimal * 1500));
        updateHUD(res.multiplier);
        playCorrect(res.combo);
        if (res.milestoneReached) playComboMilestone(res.multiplier);
        triggerHaptic('success');
        showFloatingScore(stageWrap, `+${res.earned}`, res.multiplier > 1);
      } else {
        tracker.score += Math.round(efficiency * 80);
        updateHUD(tracker.getMultiplier());
        playCorrect(1);
        triggerHaptic('light');
        showFloatingScore(stageWrap, `+${Math.round(efficiency * 80)}`);
      }

      currentTrial++;
      if (currentTrial < totalTrials) {
        safeTimeout(loadTrial, 700);
      } else {
        safeTimeout(finishGame, 800);
      }
    }
  }

  function startTrialTimerIfNeeded() {
    if (!cfg.limitMs) return;
    const limitMs = cfg.limitMs;
    const startMs = performance.now();
    if (timerFill) timerFill.style.width = '100%';
    const tick = () => {
      if (isCancelled || isTransitioning) return;
      const elapsed = performance.now() - startMs;
      const rem = Math.max(0, 1 - (elapsed / limitMs));
      if (timerFill) timerFill.style.width = `${(rem * 100).toFixed(1)}%`;
      if (elapsed >= limitMs) {
        failTrialTimeout();
      } else {
        limitRafId = requestAnimationFrame(tick);
      }
    };
    limitRafId = requestAnimationFrame(tick);
  }

  function loadTrial() {
    if (isCancelled) return;
    clearTrialTimers();
    isTransitioning = false;
    isPreplanning = false;

    if (params.onProgress) params.onProgress(currentTrial + 1, totalTrials);

    puzzle = generatePuzzle(cfg.ballsCount, cfg.minMoves, pegsCount);
    stateCurrent = puzzle.start.map(p => [...p]);
    stateHistory = [];
    currentMoves = 0;
    selectedPeg = null;

    const movesCountEl = stageWrap.querySelector('#tower-moves-count');
    if (movesCountEl) movesCountEl.textContent = '0';
    const minMovesEl = stageWrap.querySelector('#tower-min-moves');
    if (minMovesEl) minMovesEl.textContent = puzzle.minMoves;

    const targetContainer = stageWrap.querySelector('#tower-target-pegs');
    if (targetContainer) renderPegs(targetContainer, puzzle.target, false);

    const targetBox = stageWrap.querySelector('#tower-target-box');
    if (targetBox) {
      targetBox.classList.remove('blind-hidden');
      if (cfg.blind) {
        blindTimer = safeTimeout(() => {
          blindTimer = null;
          if (!isCancelled && !isTransitioning && targetBox) {
            targetBox.classList.add('blind-hidden');
          }
        }, cfg.previewMs || 4000);
      }
    }

    if (cfg.preplan) {
      isPreplanning = true;
      let secLeft = 5;
      promptEl.textContent = t('tower.preplanWait', { sec: secLeft });
      preplanInterval = setInterval(() => {
        if (isCancelled || isTransitioning) {
          clearInterval(preplanInterval);
          preplanInterval = null;
          return;
        }
        secLeft--;
        if (secLeft > 0) {
          promptEl.textContent = t('tower.preplanWait', { sec: secLeft });
        } else {
          clearInterval(preplanInterval);
          preplanInterval = null;
          isPreplanning = false;
          promptEl.textContent = t('tower.prompt');
          trialStartTime = performance.now();
          renderCurrent();
          startTrialTimerIfNeeded();
        }
      }, 1000);
    } else {
      promptEl.textContent = t('tower.prompt');
      trialStartTime = performance.now();
      startTrialTimerIfNeeded();
    }

    renderCurrent();
    renderControls();
  }

  function renderControls() {
    const ctrl = stageWrap.querySelector('#tower-controls');
    if (!ctrl) return;
    ctrl.innerHTML = '';

    if (cfg.allowUndo) {
      const undoBtn = document.createElement('button');
      undoBtn.type = 'button';
      undoBtn.className = 'btn btn-secondary';
      undoBtn.textContent = `↩ ${t('tower.undo')}`;
      undoBtn.addEventListener('click', () => {
        if (isCancelled || isTransitioning || isPreplanning || stateHistory.length === 0) return;
        stateCurrent = stateHistory.pop();
        currentMoves = Math.max(0, currentMoves - 1);
        selectedPeg = null;
        const movesCountEl = stageWrap.querySelector('#tower-moves-count');
        if (movesCountEl) movesCountEl.textContent = currentMoves;
        renderCurrent();
      });
      ctrl.appendChild(undoBtn);

      const resetBtn = document.createElement('button');
      resetBtn.type = 'button';
      resetBtn.className = 'btn btn-secondary';
      resetBtn.textContent = `↺ ${t('tower.reset')}`;
      resetBtn.addEventListener('click', () => {
        if (isCancelled || isTransitioning || isPreplanning) return;
        stateCurrent = puzzle.start.map(p => [...p]);
        stateHistory = [];
        selectedPeg = null;
        currentMoves = 0;
        const movesCountEl = stageWrap.querySelector('#tower-moves-count');
        if (movesCountEl) movesCountEl.textContent = '0';
        renderCurrent();
      });
      ctrl.appendChild(resetBtn);
    }
  }

  function onKeyDown(e) {
    if (isCancelled || isTransitioning || isPreplanning || e.repeat) return;
    const pegIdx = parseInt(e.key, 10) - 1;
    if (pegIdx >= 0 && pegIdx < pegsCount) {
      e.preventDefault();
      onPegClick(pegIdx);
    }
  }
  window.addEventListener('keydown', onKeyDown);

  function finishGame() {
    if (isCancelled) return;
    isTransitioning = true;
    clearTrialTimers();
    window.removeEventListener('keydown', onKeyDown);
    playComplete();
    triggerConfetti(root);

    const correctRatio = totalTrials > 0
      ? Math.min(1, trialScores.reduce((a, b) => a + b, 0) / totalTrials)
      : 0;
    const medianRtMs = calculateMedian(trialRts);
    const speedBonus = medianRtMs !== null
      ? Math.max(0, Math.min(20, Math.round((8000 - medianRtMs) / 250)))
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
    isTransitioning = true;
    cancelCountdown();
    clearTrialTimers();
    clearAllTimeouts();
    window.removeEventListener('keydown', onKeyDown);
    root.innerHTML = '';
  };
}
