// Game: Flexibility (მოქნილობა — Mind Shift / Task Switching)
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

export const id = 'flexibility';
export const domain = 'flexibility';

export function defaultParams() {
  return { level: 1, trials: 16 };
}

const SHAPES = ['circle', 'square', 'triangle', 'star'];
const COLORS = ['red', 'blue', 'green', 'yellow'];

const COLOR_HEX = {
  red: '#ff3b30',
  blue: '#0a84ff',
  green: '#34c759',
  yellow: '#ffd60a'
};

function getShapeSVG(shape, color, size = 80) {
  const hex = COLOR_HEX[color] || '#0a84ff';
  let inner = '';
  if (shape === 'circle') {
    inner = `<circle cx="40" cy="40" r="32" fill="${hex}" />`;
  } else if (shape === 'square') {
    inner = `<rect x="12" y="12" width="56" height="56" rx="8" fill="${hex}" />`;
  } else if (shape === 'triangle') {
    inner = `<polygon points="40,12 70,68 10,68" fill="${hex}" />`;
  } else if (shape === 'star') {
    inner = `<polygon points="40,8 49,29 72,30 53,44 60,67 40,53 20,67 27,44 8,30 31,29" fill="${hex}" />`;
  }

  return `
    <svg class="stimulus-shape-svg" viewBox="0 0 80 80" width="${size}" height="${size}" aria-hidden="true">
      ${inner}
    </svg>
  `;
}

export function mount(root, params, onFinish) {
  const level = Math.min(10, Math.max(1, params.level || 1));
  const totalTrials = params.trials || 16;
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
  const trialLimitMs = Math.max(1400, 3500 - level * 180);

  const tracker = new ScoreTracker(110);
  let currentTrial = 0;
  let correctCount = 0;
  const reactionTimes = [];
  let trialStartTime = 0;
  let trialActive = false;
  let timerInterval = null;

  // Active rule: 'color' or 'shape'
  let currentRule = 'color';
  let ruleStreak = 0;
  let currentCorrectIndex = -1;
  let currentButtons = [];

  // Setup DOM
  root.innerHTML = '';
  const container = document.createElement('div');
  container.className = 'game-workspace flexibility-game';

  // HUD bar
  const hudBar = document.createElement('div');
  hudBar.className = 'game-hud-bar';
  hudBar.innerHTML = `
    <div class="game-hud-score">
      <span class="game-hud-score-label">${t('gameplay.score')}</span>
      <span id="flx-hud-score" class="game-hud-score-val">0</span>
    </div>
    <div id="flx-hud-combo" class="game-hud-combo">
      <span>🔥</span>
      <span id="flx-hud-combo-val">1x</span>
    </div>
  `;
  container.appendChild(hudBar);

  const scoreValEl = hudBar.querySelector('#flx-hud-score');
  const comboEl = hudBar.querySelector('#flx-hud-combo');
  const comboValEl = hudBar.querySelector('#flx-hud-combo-val');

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

  // Rule Banner
  const ruleBanner = document.createElement('div');
  ruleBanner.className = 'rule-banner rule-color';
  container.appendChild(ruleBanner);

  // Stimulus Card
  const stimulusCard = document.createElement('div');
  stimulusCard.className = 'stimulus-card-box';
  container.appendChild(stimulusCard);

  // Choice Options Grid
  const choiceGrid = document.createElement('div');
  choiceGrid.className = 'flex-choice-grid';
  container.appendChild(choiceGrid);

  root.appendChild(container);

  function notifyProgress() {
    if (params.onProgress) {
      params.onProgress(currentTrial + 1, totalTrials);
    }
  }

  function generateTrial() {
    // Switch rule every 2 to 4 trials
    ruleStreak++;
    if (ruleStreak >= (2 + Math.floor(Math.random() * 3))) {
      currentRule = currentRule === 'color' ? 'shape' : 'color';
      ruleStreak = 0;
    }

    // Pick target shape and color
    const targetShape = SHAPES[Math.floor(Math.random() * SHAPES.length)];
    const targetColor = COLORS[Math.floor(Math.random() * COLORS.length)];

    // Number of options: 2 at low levels, 4 at level >= 4
    const numChoices = level <= 3 ? 2 : 4;
    const choices = [];

    // Correct choice: matches currentRule attribute, but differs on the other
    const correctChoice = {
      shape: currentRule === 'shape' ? targetShape : SHAPES.find(s => s !== targetShape) || targetShape,
      color: currentRule === 'color' ? targetColor : COLORS.find(c => c !== targetColor) || targetColor,
      isCorrect: true
    };
    choices.push(correctChoice);

    // Distractor choices
    const otherShapes = SHAPES.filter(s => s !== correctChoice.shape);
    const otherColors = COLORS.filter(c => c !== correctChoice.color);

    while (choices.length < numChoices) {
      const s = otherShapes[Math.floor(Math.random() * otherShapes.length)] || targetShape;
      const c = otherColors[Math.floor(Math.random() * otherColors.length)] || targetColor;
      
      // Ensure distractor doesn't accidentally match the target rule
      const matchesRule = currentRule === 'color' ? (c === targetColor) : (s === targetShape);
      if (!matchesRule && !choices.some(ch => ch.shape === s && ch.color === c)) {
        choices.push({ shape: s, color: c, isCorrect: false });
      }
      if (choices.length >= numChoices) break;
    }

    choices.sort(() => Math.random() - 0.5);

    return {
      rule: currentRule,
      stimulus: { shape: targetShape, color: targetColor },
      choices
    };
  }

  function renderTrial(trialData) {
    currentButtons = [];

    // Render rule banner
    ruleBanner.className = `rule-banner rule-${trialData.rule}`;
    ruleBanner.innerHTML = `
      <span>${trialData.rule === 'color' ? '🎨' : '🔷'}</span>
      <span>${trialData.rule === 'color' ? t('gameplay.flexRuleColor') : t('gameplay.flexRuleShape')}</span>
    `;

    // Render stimulus
    stimulusCard.innerHTML = getShapeSVG(trialData.stimulus.shape, trialData.stimulus.color, 110);

    // Render choices
    choiceGrid.innerHTML = '';
    trialData.choices.forEach((choice, idx) => {
      if (choice.isCorrect) currentCorrectIndex = idx;

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'flex-choice-btn';
      btn.dataset.index = idx;
      btn.dataset.correct = choice.isCorrect ? 'true' : 'false';

      btn.innerHTML = `
        <span class="key-hint">${idx + 1}</span>
        ${getShapeSVG(choice.shape, choice.color, 60)}
      `;

      btn.addEventListener('click', () => handleChoice(choice.isCorrect, btn));
      choiceGrid.appendChild(btn);
      currentButtons.push(btn);
    });

    trialStartTime = performance.now();
    trialActive = true;
  }

  function handleChoice(isCorrect, btn) {
    if (!trialActive) return;
    trialActive = false;

    const rt = performance.now() - trialStartTime;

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
      const correctBtn = currentButtons[currentCorrectIndex];
      if (correctBtn) correctBtn.classList.add('choice-hint');
    }

    safeTimeout(nextTrial, 360);
  }

  // Keyboard shortcut listener: 1, 2, 3, 4
  function onKeyDown(e) {
    if (!trialActive) return;
    if (['1', '2', '3', '4'].includes(e.key)) {
      e.preventDefault();
      const idx = parseInt(e.key, 10) - 1;
      const btn = currentButtons[idx];
      if (btn) {
        const isCorrect = btn.dataset.correct === 'true';
        handleChoice(isCorrect, btn);
      }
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
    const medianRtMs = calculateMedian(reactionTimes) || 1200;

    const speedBonus = Math.max(0, Math.min(25, Math.round((2000 - medianRtMs) / 40)));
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
