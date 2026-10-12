// Game: Attention (ყურადღება — Stroop Color Word)
import { t } from '../i18n.js';
import { runCountdown, playCorrect, playWrong, playComplete, calculateMedian } from './base.js';

export const id = 'attention';
export const domain = 'attention';

export function defaultParams() {
  return { level: 1, trials: 20 };
}

const COLOR_KEYS = ['red', 'blue', 'green', 'yellow'];

const COLOR_HEX = {
  red: 'var(--stroop-red, #e02424)',
  blue: 'var(--stroop-blue, #0066cc)',
  green: 'var(--stroop-green, #16a34a)',
  yellow: 'var(--stroop-yellow, #ca8a04)'
};

export function mount(root, params, onFinish) {
  const level = Math.min(10, Math.max(1, params.level || 1));
  const totalTrials = params.trials || 20;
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

  // Per-trial limit: 3000 - level * 150 ms
  const trialLimitMs = Math.max(1200, 3000 - level * 150);

  let currentTrial = 0;
  let correctCount = 0;
  const correctReactionTimes = [];
  let trialStartTime = 0;
  let currentTargetColor = null;
  let trialActive = false;
  let timerInterval = null;

  // Setup DOM container
  root.innerHTML = '';
  const container = document.createElement('div');
  container.className = 'game-workspace attention-game';

  // Instruction prompt
  const promptEl = document.createElement('div');
  promptEl.className = 'game-instruction-banner';
  promptEl.textContent = t('gameplay.stroopPrompt');
  container.appendChild(promptEl);

  // Timer bar
  const timerTrack = document.createElement('div');
  timerTrack.className = 'game-timer-track';
  const timerFill = document.createElement('div');
  timerFill.className = 'game-timer-fill';
  timerTrack.appendChild(timerFill);
  container.appendChild(timerTrack);

  // Stroop word card
  const cardEl = document.createElement('div');
  cardEl.className = 'stroop-word-card';
  cardEl.setAttribute('aria-live', 'assertive');
  container.appendChild(cardEl);

  // Response buttons (4 colors)
  const buttonsGrid = document.createElement('div');
  buttonsGrid.className = 'stroop-buttons-grid';

  const btnMap = new Map();
  COLOR_KEYS.forEach((colorKey, idx) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `stroop-btn stroop-btn-${colorKey}`;
    btn.dataset.color = colorKey;
    btn.setAttribute('aria-label', `${t('colors.' + colorKey)} (${idx + 1})`);

    const swatch = document.createElement('span');
    swatch.className = `color-swatch swatch-${colorKey}`;

    const label = document.createElement('span');
    label.className = 'btn-label';
    label.textContent = t('colors.' + colorKey);

    const keyHint = document.createElement('span');
    keyHint.className = 'key-hint';
    keyHint.textContent = `${idx + 1}`;

    btn.appendChild(swatch);
    btn.appendChild(label);
    btn.appendChild(keyHint);

    btn.addEventListener('click', () => handleChoice(colorKey, btn));
    buttonsGrid.appendChild(btn);
    btnMap.set(colorKey, btn);
  });

  container.appendChild(buttonsGrid);
  root.appendChild(container);

  // Global keyboard listener for 1, 2, 3, 4
  function onKeyDown(e) {
    if (!trialActive) return;
    if (['1', '2', '3', '4'].includes(e.key)) {
      e.preventDefault();
      const idx = parseInt(e.key, 10) - 1;
      const chosenColor = COLOR_KEYS[idx];
      const btn = btnMap.get(chosenColor);
      if (chosenColor && btn) {
        handleChoice(chosenColor, btn);
      }
    }
  }
  window.addEventListener('keydown', onKeyDown);

  function notifyProgress() {
    if (params.onProgress) {
      params.onProgress(currentTrial + 1, totalTrials);
    }
  }

  function handleChoice(chosenColor, btn) {
    if (!trialActive) return;
    trialActive = false;
    clearInterval(timerInterval);

    const rt = performance.now() - trialStartTime;
    const isCorrect = chosenColor === currentTargetColor;

    if (isCorrect) {
      correctCount++;
      correctReactionTimes.push(rt);
      playCorrect();
      if (btn) btn.classList.add('choice-correct');
    } else {
      playWrong();
      if (btn) btn.classList.add('choice-wrong');
      // Highlight correct button
      const correctBtn = btnMap.get(currentTargetColor);
      if (correctBtn) correctBtn.classList.add('choice-hint');
    }

    safeTimeout(nextTrial, 300);
  }

  function handleTimeout() {
    if (!trialActive) return;
    trialActive = false;
    clearInterval(timerInterval);
    playWrong();

    const correctBtn = btnMap.get(currentTargetColor);
    if (correctBtn) correctBtn.classList.add('choice-hint');

    safeTimeout(nextTrial, 400);
  }

  function startTrial() {
    if (isCancelled) return;
    notifyProgress();

    // Clear previous button highlight classes
    btnMap.forEach(btn => {
      btn.classList.remove('choice-correct', 'choice-wrong', 'choice-hint');
    });

    // Pick ink color & word
    // level >= 4: sometimes congruent (25% chance)
    const isCongruent = level >= 4 && Math.random() < 0.25;

    const inkIndex = Math.floor(Math.random() * COLOR_KEYS.length);
    const inkColor = COLOR_KEYS[inkIndex];
    currentTargetColor = inkColor;

    let wordColor;
    if (isCongruent) {
      wordColor = inkColor;
    } else {
      const candidates = COLOR_KEYS.filter(c => c !== inkColor);
      wordColor = candidates[Math.floor(Math.random() * candidates.length)];
    }

    // Render word with ink color
    cardEl.textContent = t('colors.' + wordColor);
    cardEl.style.color = COLOR_HEX[inkColor];
    cardEl.dataset.ink = inkColor;

    // Reset and start timer
    trialActive = true;
    trialStartTime = performance.now();
    timerFill.style.width = '100%';

    const timerStart = trialStartTime;
    clearInterval(timerInterval);
    timerInterval = setInterval(() => {
      if (!trialActive || isCancelled) {
        clearInterval(timerInterval);
        return;
      }
      const elapsed = performance.now() - timerStart;
      const remainingRatio = Math.max(0, 1 - (elapsed / trialLimitMs));
      timerFill.style.width = `${(remainingRatio * 100).toFixed(1)}%`;

      if (elapsed >= trialLimitMs) {
        clearInterval(timerInterval);
        handleTimeout();
      }
    }, 16);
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
    const correctRatio = totalTrials > 0 ? (correctCount / totalTrials) : 0;
    const medianRtMs = calculateMedian(correctReactionTimes) || trialLimitMs;

    // Score combines accuracy and fast median RT
    const speedRatio = Math.max(0, Math.min(1, (trialLimitMs - medianRtMs) / trialLimitMs));
    const score = Math.min(100, Math.max(0, Math.round(correctRatio * (60 + speedRatio * 40))));

    if (onFinish) {
      onFinish({
        correctRatio,
        medianRtMs,
        score,
        level
      });
    }
  }

  const cancelCountdown = runCountdown(root, () => {
    startTrial();
  }, () => isCancelled);

  return function unmount() {
    isCancelled = true;
    cancelCountdown();
    clearInterval(timerInterval);
    clearAllTimeouts();
    window.removeEventListener('keydown', onKeyDown);
    root.innerHTML = '';
  };
}
