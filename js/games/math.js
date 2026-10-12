// Game: Math (მათემატიკა — Chalkboard Duel / Mental Math Comparison)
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

export const id = 'math';
export const domain = 'math';

export function defaultParams() {
  return { level: 1, trials: 14 };
}

export function mount(root, params, onFinish) {
  const level = Math.min(10, Math.max(1, params.level || 1));
  const totalTrials = params.trials || 14;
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

  // Per-trial time limit
  const trialLimitMs = Math.max(1800, 4500 - level * 250);

  const tracker = new ScoreTracker(120);
  let currentTrial = 0;
  let correctCount = 0;
  const reactionTimes = [];
  let trialStartTime = 0;
  let trialActive = false;

  let currentComparison = null; // 'left', 'equal', 'right'

  // Setup DOM container
  root.innerHTML = '';
  const container = document.createElement('div');
  container.className = 'game-workspace chalkboard-game';

  // HUD bar
  const hudBar = document.createElement('div');
  hudBar.className = 'game-hud-bar';
  hudBar.innerHTML = `
    <div class="game-hud-score">
      <span class="game-hud-score-label">${t('gameplay.score')}</span>
      <span id="mat-hud-score" class="game-hud-score-val">0</span>
    </div>
    <div id="mat-hud-combo" class="game-hud-combo">
      <span>🔥</span>
      <span id="mat-hud-combo-val">1x</span>
    </div>
  `;
  container.appendChild(hudBar);

  const scoreValEl = hudBar.querySelector('#mat-hud-score');
  const comboEl = hudBar.querySelector('#mat-hud-combo');
  const comboValEl = hudBar.querySelector('#mat-hud-combo-val');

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

  // Instruction banner
  const promptEl = document.createElement('div');
  promptEl.className = 'game-instruction-banner';
  promptEl.textContent = t('gameplay.mathPrompt');
  container.appendChild(promptEl);

  // Chalkboard Arena
  const arenaEl = document.createElement('div');
  arenaEl.className = 'chalkboard-arena';

  const cardsRow = document.createElement('div');
  cardsRow.className = 'chalkboard-cards-row';

  const leftPanel = document.createElement('div');
  leftPanel.className = 'chalkboard-panel';
  const leftExprEl = document.createElement('span');
  leftExprEl.className = 'chalkboard-expr';
  leftPanel.appendChild(leftExprEl);

  const vsEl = document.createElement('div');
  vsEl.className = 'chalkboard-vs';
  vsEl.textContent = 'VS';

  const rightPanel = document.createElement('div');
  rightPanel.className = 'chalkboard-panel';
  const rightExprEl = document.createElement('span');
  rightExprEl.className = 'chalkboard-expr';
  rightPanel.appendChild(rightExprEl);

  cardsRow.appendChild(leftPanel);
  cardsRow.appendChild(vsEl);
  cardsRow.appendChild(rightPanel);
  arenaEl.appendChild(cardsRow);
  container.appendChild(arenaEl);

  // 3 Action Buttons: Left >, Equal =, < Right
  const actionsGrid = document.createElement('div');
  actionsGrid.className = 'chalkboard-actions';

  const btnLeft = document.createElement('button');
  btnLeft.type = 'button';
  btnLeft.className = 'chalkboard-btn';
  btnLeft.dataset.choice = 'left';
  btnLeft.innerHTML = `<span>${t('gameplay.leftGreater')}</span><span class="btn-shortcut">[1 / ‹]</span>`;

  const btnEqual = document.createElement('button');
  btnEqual.type = 'button';
  btnEqual.className = 'chalkboard-btn';
  btnEqual.dataset.choice = 'equal';
  btnEqual.innerHTML = `<span>${t('gameplay.equal')}</span><span class="btn-shortcut">[2 / Space]</span>`;

  const btnRight = document.createElement('button');
  btnRight.type = 'button';
  btnRight.className = 'chalkboard-btn';
  btnRight.dataset.choice = 'right';
  btnRight.innerHTML = `<span>${t('gameplay.rightGreater')}</span><span class="btn-shortcut">[3 / ›]</span>`;

  actionsGrid.appendChild(btnLeft);
  actionsGrid.appendChild(btnEqual);
  actionsGrid.appendChild(btnRight);
  container.appendChild(actionsGrid);

  root.appendChild(container);

  btnLeft.addEventListener('click', () => handleChoice('left', btnLeft));
  btnEqual.addEventListener('click', () => handleChoice('equal', btnEqual));
  btnRight.addEventListener('click', () => handleChoice('right', btnRight));

  function notifyProgress() {
    if (params.onProgress) {
      params.onProgress(currentTrial + 1, totalTrials);
    }
  }

  // Generate an expression string and value
  function generateExpression() {
    if (level <= 2) {
      // Simple addition / subtraction
      const op = Math.random() < 0.5 ? '+' : '-';
      if (op === '+') {
        const a = Math.floor(Math.random() * 18) + 4;
        const b = Math.floor(Math.random() * 15) + 3;
        return { text: `${a} + ${b}`, val: a + b };
      } else {
        const a = Math.floor(Math.random() * 25) + 12;
        const b = Math.floor(Math.random() * (a - 3)) + 2;
        return { text: `${a} - ${b}`, val: a - b };
      }
    } else if (level <= 5) {
      // Multiplication or mixed
      const useMult = Math.random() < 0.65;
      if (useMult) {
        const a = Math.floor(Math.random() * 8) + 3;
        const b = Math.floor(Math.random() * 8) + 3;
        return { text: `${a} × ${b}`, val: a * b };
      } else {
        const a = Math.floor(Math.random() * 45) + 15;
        const b = Math.floor(Math.random() * 35) + 10;
        return { text: `${a} + ${b}`, val: a + b };
      }
    } else if (level <= 7) {
      // Division or mult with addition
      const useDiv = Math.random() < 0.45;
      if (useDiv) {
        const b = Math.floor(Math.random() * 7) + 3;
        const val = Math.floor(Math.random() * 9) + 4;
        const a = b * val;
        return { text: `${a} ÷ ${b}`, val };
      } else {
        const a = Math.floor(Math.random() * 9) + 4;
        const b = Math.floor(Math.random() * 7) + 3;
        const c = Math.floor(Math.random() * 12) + 2;
        return { text: `${a} × ${b} + ${c}`, val: a * b + c };
      }
    } else {
      // Multi-step with parentheses
      const a = Math.floor(Math.random() * 6) + 3;
      const b = Math.floor(Math.random() * 8) + 4;
      const c = Math.floor(Math.random() * 4) + 2;
      const op = Math.random() < 0.5 ? '+' : '-';
      if (op === '+') {
        return { text: `${a} × (${b} + ${c})`, val: a * (b + c) };
      } else {
        return { text: `${a} × (${b + c} - ${c})`, val: a * b };
      }
    }
  }

  function generateTrial() {
    let left = generateExpression();
    let right = generateExpression();

    // 25% chance to force equal
    const forceEqual = Math.random() < 0.25;
    if (forceEqual) {
      // Adjust right expression to equal left
      if (Math.random() < 0.5) {
        right = { text: `${left.val}`, val: left.val };
      } else {
        const part = Math.floor(Math.random() * (left.val - 2)) + 1;
        right = { text: `${part} + ${left.val - part}`, val: left.val };
      }
    }

    let answer = 'equal';
    if (left.val > right.val) answer = 'left';
    else if (left.val < right.val) answer = 'right';

    return { left, right, answer };
  }

  function renderTrial(trialData) {
    btnLeft.className = 'chalkboard-btn';
    btnEqual.className = 'chalkboard-btn';
    btnRight.className = 'chalkboard-btn';

    leftExprEl.textContent = trialData.left.text;
    rightExprEl.textContent = trialData.right.text;
    currentComparison = trialData.answer;

    trialStartTime = performance.now();
    trialActive = true;
  }

  function handleChoice(chosen, btn) {
    if (!trialActive) return;
    trialActive = false;

    const rt = performance.now() - trialStartTime;
    const isCorrect = chosen === currentComparison;

    if (isCorrect) {
      correctCount++;
      reactionTimes.push(rt);

      const res = tracker.registerHit(rt, trialLimitMs);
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
      // Highlight the correct button
      if (currentComparison === 'left') btnLeft.classList.add('choice-hint');
      if (currentComparison === 'equal') btnEqual.classList.add('choice-hint');
      if (currentComparison === 'right') btnRight.classList.add('choice-hint');
    }

    safeTimeout(nextTrial, 380);
  }

  // Keyboard shortcut listener: 1/Left, 2/Equal/Space, 3/Right
  function onKeyDown(e) {
    if (!trialActive) return;
    if (e.key === '1' || e.key === 'ArrowLeft') {
      e.preventDefault();
      handleChoice('left', btnLeft);
    } else if (e.key === '2' || e.key === ' ' || e.key === 'Enter' || e.key === 'ArrowDown') {
      e.preventDefault();
      handleChoice('equal', btnEqual);
    } else if (e.key === '3' || e.key === 'ArrowRight') {
      e.preventDefault();
      handleChoice('right', btnRight);
    }
  }
  window.addEventListener('keydown', onKeyDown);

  function startTrial() {
    if (isCancelled) return;
    notifyProgress();
    const trialData = generateTrial();
    renderTrial(trialData);
  }

  function nextTrial() {
    currentTrial++;
    if (currentTrial < totalTrials) {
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

    const speedBonus = Math.max(0, Math.min(25, Math.round((2400 - medianRtMs) / 45)));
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
