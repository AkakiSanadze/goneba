// Game: Working Memory (სამუშაო მეხსიერება — Echo Stream / N-Back & Dual N-Back)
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

export const id = 'nback';
export const domain = 'nback';

export function defaultParams() {
  return { level: 1, trials: 22 };
}

const SYMBOLS = ['★', '▲', '◆', '⬟', '◉', '✿', '✦', '◼'];

export function mount(root, params, onFinish) {
  const level = clampLevel(params.level);
  const cfg = getLevelConfig(id, level);
  const totalStimuli = params.trials || 22;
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

  const nBackStep = cfg.n;
  const showMs = cfg.showMs;
  const pauseMs = 550;
  const responseWindowMs = showMs + pauseMs - 40;
  const isDual = !!cfg.dual;
  const lureRatio = cfg.lureRatio || 0;

  const tracker = new ScoreTracker(130);
  let currentIndex = 0;

  // Single mode stats
  let hits = 0;
  let falseAlarms = 0;
  let totalTargets = 0;
  let itemHandled = false;

  // Dual mode stats
  let posHits = 0;
  let posFAs = 0;
  let totalPosTargets = 0;
  let posHandled = false;

  let symHits = 0;
  let symFAs = 0;
  let totalSymTargets = 0;
  let symHandled = false;

  const reactionTimes = [];
  let itemStartTime = 0;

  // Setup DOM container
  root.innerHTML = '';
  const container = document.createElement('div');
  container.className = `game-workspace nback-game ${isDual ? 'dual-nback-active' : ''}`;

  // HUD bar
  const hudBar = document.createElement('div');
  hudBar.className = 'game-hud-bar';
  hudBar.innerHTML = `
    <div class="game-hud-score">
      <span class="game-hud-score-label">${t('gameplay.score')}</span>
      <span id="nbk-hud-score" class="game-hud-score-val">0</span>
    </div>
    <div id="nbk-hud-combo" class="game-hud-combo">
      <span>🔥</span>
      <span id="nbk-hud-combo-val">1x</span>
    </div>
  `;
  container.appendChild(hudBar);

  const scoreValEl = hudBar.querySelector('#nbk-hud-score');
  const comboEl = hudBar.querySelector('#nbk-hud-combo');
  const comboValEl = hudBar.querySelector('#nbk-hud-combo-val');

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

  // Prompt banner
  const promptEl = document.createElement('div');
  promptEl.className = 'game-instruction-banner';
  promptEl.textContent = isDual
    ? `${nBackStep}-Back: ${t('gameplay.nbackPosBtn')} & ${t('gameplay.nbackSymBtn')}`
    : `${nBackStep}-Back: ${t('gameplay.nbackPrompt')}`;
  container.appendChild(promptEl);

  // Stream Box
  const streamBox = document.createElement('div');
  streamBox.className = 'nback-stream-box';

  let symbolEl = null;
  const dualCells = [];

  if (isDual) {
    const grid = document.createElement('div');
    grid.className = 'nback-dual-grid';
    for (let c = 0; c < 9; c++) {
      const cell = document.createElement('div');
      cell.className = 'nback-dual-cell';
      cell.dataset.cellIndex = c;
      grid.appendChild(cell);
      dualCells.push(cell);
    }
    streamBox.appendChild(grid);
  } else {
    symbolEl = document.createElement('span');
    symbolEl.className = 'nback-symbol-content';
    symbolEl.textContent = '·';
    streamBox.appendChild(symbolEl);
  }
  container.appendChild(streamBox);

  // Buttons
  let matchBtn = null;
  let posBtn = null;
  let symBtn = null;

  if (isDual) {
    const dualActions = document.createElement('div');
    dualActions.className = 'nback-dual-actions';

    posBtn = document.createElement('button');
    posBtn.type = 'button';
    posBtn.className = 'nback-dual-btn';
    posBtn.textContent = `${t('gameplay.nbackPosBtn')} [A]`;
    posBtn.addEventListener('click', handlePosMatch);

    symBtn = document.createElement('button');
    symBtn.type = 'button';
    symBtn.className = 'nback-dual-btn';
    symBtn.textContent = `${t('gameplay.nbackSymBtn')} [L]`;
    symBtn.addEventListener('click', handleSymMatch);

    dualActions.appendChild(posBtn);
    dualActions.appendChild(symBtn);
    container.appendChild(dualActions);
  } else {
    matchBtn = document.createElement('button');
    matchBtn.type = 'button';
    matchBtn.className = 'nback-match-btn';
    matchBtn.innerHTML = `<span>⚡</span> <span>${t('gameplay.nbackMatchBtn')}</span>`;
    matchBtn.addEventListener('click', handleSingleMatch);
    container.appendChild(matchBtn);
  }

  root.appendChild(container);

  function notifyProgress() {
    if (params.onProgress) {
      params.onProgress(currentIndex + 1, totalStimuli);
    }
  }

  // Generate sequences
  const symbolSequence = [];
  const positionSequence = [];

  for (let i = 0; i < totalStimuli; i++) {
    if (i >= nBackStep && Math.random() < 0.32) {
      symbolSequence.push(symbolSequence[i - nBackStep]);
    } else if (i >= nBackStep + 1 && lureRatio > 0 && Math.random() < lureRatio) {
      const lureIdx = Math.random() < 0.5 ? i - (nBackStep - 1) : i - (nBackStep + 1);
      const safeLureIdx = Math.max(0, Math.min(i - 1, lureIdx));
      symbolSequence.push(symbolSequence[safeLureIdx] || SYMBOLS[0]);
    } else {
      const candidates = SYMBOLS.filter(s => i < nBackStep || s !== symbolSequence[i - nBackStep]);
      symbolSequence.push(candidates[Math.floor(Math.random() * candidates.length)]);
    }

    if (isDual) {
      if (i >= nBackStep && Math.random() < 0.32) {
        positionSequence.push(positionSequence[i - nBackStep]);
      } else if (i >= nBackStep + 1 && lureRatio > 0 && Math.random() < lureRatio) {
        const lurePosIdx = Math.max(0, Math.min(i - 1, i - (nBackStep - 1)));
        positionSequence.push(positionSequence[lurePosIdx] ?? Math.floor(Math.random() * 9));
      } else {
        const otherPositions = [0, 1, 2, 3, 4, 5, 6, 7, 8].filter(p => i < nBackStep || p !== positionSequence[i - nBackStep]);
        positionSequence.push(otherPositions[Math.floor(Math.random() * otherPositions.length)]);
      }
    }
  }

  // Ground truth count + safe bounds check if 0 targets generated
  const countMatches = (seq) => {
    let c = 0;
    for (let i = nBackStep; i < totalStimuli; i++) {
      if (seq[i] === seq[i - nBackStep]) c++;
    }
    return c;
  };

  if (countMatches(symbolSequence) === 0 && totalStimuli > nBackStep + 1) {
    const idx1 = Math.min(totalStimuli - 1, nBackStep + 1);
    symbolSequence[idx1] = symbolSequence[idx1 - nBackStep];
  }
  if (isDual && countMatches(positionSequence) === 0 && totalStimuli > nBackStep + 2) {
    const idx2 = Math.min(totalStimuli - 1, nBackStep + 2);
    positionSequence[idx2] = positionSequence[idx2 - nBackStep];
  }

  totalTargets = !isDual ? countMatches(symbolSequence) : 0;
  totalSymTargets = isDual ? countMatches(symbolSequence) : 0;
  totalPosTargets = isDual ? countMatches(positionSequence) : 0;

  let stimulusActive = false;

  function handleSingleMatch() {
    if (!stimulusActive || itemHandled || isCancelled) return;
    itemHandled = true;

    const rt = performance.now() - itemStartTime;
    const isTarget = currentIndex >= nBackStep && symbolSequence[currentIndex] === symbolSequence[currentIndex - nBackStep];

    if (isTarget) {
      hits++;
      reactionTimes.push(rt);

      const res = tracker.registerHit(rt, responseWindowMs);
      updateHUD(res.multiplier);
      playCorrect(res.combo);
      triggerHaptic('light');

      if (res.milestoneReached) {
        playComboMilestone(res.multiplier);
      }

      showFloatingScore(matchBtn, `+${res.earned}${res.multiplier > 1 ? ` (${res.multiplier}x)` : ''}`, res.multiplier > 1);
      streamBox.style.borderColor = 'var(--ok)';
    } else {
      falseAlarms++;
      tracker.registerMiss();
      updateHUD(1);
      playWrong();
      triggerHaptic('error');
      triggerScreenShake(container);
      streamBox.style.borderColor = 'var(--danger)';
    }
  }

  function handlePosMatch() {
    if (!stimulusActive || posHandled || isCancelled) return;
    posHandled = true;

    const rt = performance.now() - itemStartTime;
    const isPosTarget = currentIndex >= nBackStep && positionSequence[currentIndex] === positionSequence[currentIndex - nBackStep];

    if (isPosTarget) {
      posHits++;
      reactionTimes.push(rt);
      const res = tracker.registerHit(rt, responseWindowMs);
      updateHUD(res.multiplier);
      playCorrect(res.combo);
      triggerHaptic('light');
      if (res.milestoneReached) {
        playComboMilestone(res.multiplier);
      }
      if (posBtn) {
        posBtn.classList.add('active-match');
        showFloatingScore(posBtn, `+${res.earned}`, res.multiplier > 1);
      }
    } else {
      posFAs++;
      tracker.registerMiss();
      updateHUD(1);
      playWrong();
      triggerHaptic('error');
      triggerScreenShake(streamBox);
    }
  }

  function handleSymMatch() {
    if (!stimulusActive || symHandled || isCancelled) return;
    symHandled = true;

    const rt = performance.now() - itemStartTime;
    const isSymTarget = currentIndex >= nBackStep && symbolSequence[currentIndex] === symbolSequence[currentIndex - nBackStep];

    if (isSymTarget) {
      symHits++;
      reactionTimes.push(rt);
      const res = tracker.registerHit(rt, responseWindowMs);
      updateHUD(res.multiplier);
      playCorrect(res.combo);
      triggerHaptic('light');
      if (res.milestoneReached) {
        playComboMilestone(res.multiplier);
      }
      if (symBtn) {
        symBtn.classList.add('active-match');
        showFloatingScore(symBtn, `+${res.earned}`, res.multiplier > 1);
      }
    } else {
      symFAs++;
      tracker.registerMiss();
      updateHUD(1);
      playWrong();
      triggerHaptic('error');
      triggerScreenShake(streamBox);
    }
  }

  function onKeyDown(e) {
    if (!stimulusActive || isCancelled || e.repeat) return;
    if (isDual) {
      if (e.key === 'a' || e.key === 'A' || e.key === '1') {
        e.preventDefault();
        handlePosMatch();
      } else if (e.key === 'l' || e.key === 'L' || e.key === '2') {
        e.preventDefault();
        handleSymMatch();
      }
    } else if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault();
      handleSingleMatch();
    }
  }
  window.addEventListener('keydown', onKeyDown);

  function stepStream() {
    if (isCancelled) return;
    if (currentIndex >= totalStimuli) {
      finishGame();
      return;
    }

    notifyProgress();
    itemHandled = false;
    posHandled = false;
    symHandled = false;

    if (posBtn) posBtn.classList.remove('active-match');
    if (symBtn) symBtn.classList.remove('active-match');

    streamBox.style.borderColor = 'var(--accent)';

    const curSym = symbolSequence[currentIndex];

    if (isDual) {
      const curPos = positionSequence[currentIndex];
      dualCells.forEach((cell, idx) => {
        if (idx === curPos) {
          cell.textContent = curSym;
          cell.classList.add('active-pos');
        } else {
          cell.textContent = '';
          cell.classList.remove('active-pos');
        }
      });
    } else {
      symbolEl.textContent = curSym;
      symbolEl.style.animation = 'none';
      void symbolEl.offsetWidth;
      symbolEl.style.animation = 'nback-pop 0.22s cubic-bezier(0.34, 1.56, 0.64, 1)';
    }

    itemStartTime = performance.now();
    stimulusActive = true;

    // Hide stimulus after showMs, keep response window open during pauseMs
    safeTimeout(() => {
      if (isCancelled) return;
      if (isDual) {
        dualCells.forEach(cell => {
          cell.textContent = '';
          cell.classList.remove('active-pos');
        });
      } else {
        symbolEl.textContent = '';
      }
      streamBox.style.borderColor = 'var(--border-color)';
    }, showMs);

    safeTimeout(() => {
      if (isCancelled) return;
      stimulusActive = false;

      if (isDual) {
        const isPosTarget = currentIndex >= nBackStep && positionSequence[currentIndex] === positionSequence[currentIndex - nBackStep];
        if (isPosTarget && !posHandled) {
          tracker.registerMiss();
          updateHUD(1);
        }
        const isSymTarget = currentIndex >= nBackStep && symbolSequence[currentIndex] === symbolSequence[currentIndex - nBackStep];
        if (isSymTarget && !symHandled) {
          tracker.registerMiss();
          updateHUD(1);
        }
      } else {
        const isTarget = currentIndex >= nBackStep && symbolSequence[currentIndex] === symbolSequence[currentIndex - nBackStep];
        if (isTarget && !itemHandled) {
          tracker.registerMiss();
          updateHUD(1);
        }
      }

      currentIndex++;
      stepStream();
    }, showMs + pauseMs);
  }

  function finishGame() {
    if (isCancelled) return;
    stimulusActive = false;
    window.removeEventListener('keydown', onKeyDown);
    playComplete();
    triggerConfetti(root);

    let correctRatio = 0;
    if (isDual) {
      const posNonTargets = Math.max(1, totalStimuli - totalPosTargets);
      const symNonTargets = Math.max(1, totalStimuli - totalSymTargets);
      const posHitRate = totalPosTargets > 0 ? posHits / totalPosTargets : 1;
      const symHitRate = totalSymTargets > 0 ? symHits / totalSymTargets : 1;
      const posAcc = (totalPosTargets > 0 && posHits === 0)
        ? 0
        : Math.max(0, Math.min(1, posHitRate * 0.7 + (1 - posFAs / posNonTargets) * 0.3));
      const symAcc = (totalSymTargets > 0 && symHits === 0)
        ? 0
        : Math.max(0, Math.min(1, symHitRate * 0.7 + (1 - symFAs / symNonTargets) * 0.3));
      correctRatio = (posAcc + symAcc) / 2;
    } else {
      const nonTargets = Math.max(1, totalStimuli - totalTargets);
      if (totalTargets > 0 && hits === 0) {
        correctRatio = 0;
      } else {
        const hitRate = totalTargets > 0 ? hits / totalTargets : 1;
        const faRate = falseAlarms / nonTargets;
        correctRatio = Math.max(0, Math.min(1, hitRate * 0.7 + (1 - faRate) * 0.3));
      }
    }

    const medianRtMs = calculateMedian(reactionTimes);
    const speedBonus = medianRtMs !== null ? Math.max(0, Math.min(20, Math.round((1200 - medianRtMs) / 25))) : 0;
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
    stepStream();
  }, () => isCancelled);

  return function unmount() {
    isCancelled = true;
    cancelCountdown();
    clearAllTimeouts();
    window.removeEventListener('keydown', onKeyDown);
    root.innerHTML = '';
  };
}
