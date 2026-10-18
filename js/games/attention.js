// Game: Attention (ყურადღება — Stroop Color Word)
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
  const level = clampLevel(params.level);
  const cfg = getLevelConfig(id, level);
  const totalTrials = params.trials || 20;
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

  const trialLimitMs = cfg.limitMs;
  const tracker = new ScoreTracker(100);
  let currentTrial = 0;
  let correctCount = 0;
  const correctReactionTimes = [];
  let trialStartTime = 0;
  let currentTargetColor = null;
  let trialActive = false;
  let timerInterval = null;
  let currentDisplayOrder = [...COLOR_KEYS];

  // Setup DOM container
  root.innerHTML = '';
  const container = document.createElement('div');
  container.className = 'game-workspace attention-game';

  // In-Game Arcade HUD bar
  const hudBar = document.createElement('div');
  hudBar.className = 'game-hud-bar';
  hudBar.innerHTML = `
    <div class="game-hud-score">
      <span class="game-hud-score-label">${t('gameplay.score')}</span>
      <span id="att-hud-score" class="game-hud-score-val">0</span>
    </div>
    <div id="att-hud-combo" class="game-hud-combo">
      <span>🔥</span>
      <span id="att-hud-combo-val">1x</span>
    </div>
  `;
  container.appendChild(hudBar);

  const scoreValEl = hudBar.querySelector('#att-hud-score');
  const comboEl = hudBar.querySelector('#att-hud-combo');
  const comboValEl = hudBar.querySelector('#att-hud-combo-val');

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
  COLOR_KEYS.forEach((colorKey) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `stroop-btn stroop-btn-${colorKey}`;
    btn.dataset.color = colorKey;

    const swatch = document.createElement('span');
    swatch.className = `color-swatch swatch-${colorKey}`;

    const label = document.createElement('span');
    label.className = 'btn-label';
    label.textContent = t('colors.' + colorKey);

    const keyHint = document.createElement('span');
    keyHint.className = 'key-hint';

    btn.appendChild(swatch);
    btn.appendChild(label);
    btn.appendChild(keyHint);

    btn.addEventListener('click', () => handleChoice(colorKey, btn));
    btnMap.set(colorKey, btn);
  });

  function renderButtonsLayout(order) {
    buttonsGrid.innerHTML = '';
    order.forEach((colorKey, idx) => {
      const btn = btnMap.get(colorKey);
      if (btn) {
        const hint = btn.querySelector('.key-hint');
        if (hint) hint.textContent = `${idx + 1}`;
        btn.setAttribute('aria-label', `${t('colors.' + colorKey)} (${idx + 1})`);
        buttonsGrid.appendChild(btn);
      }
    });
  }

  renderButtonsLayout(currentDisplayOrder);
  container.appendChild(buttonsGrid);
  root.appendChild(container);

  // Global keyboard listener for 1, 2, 3, 4 mapped to current visual order
  function onKeyDown(e) {
    if (!trialActive) return;
    if (['1', '2', '3', '4'].includes(e.key)) {
      e.preventDefault();
      const idx = parseInt(e.key, 10) - 1;
      const chosenColor = currentDisplayOrder[idx];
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

      const res = tracker.registerHit(rt, trialLimitMs);
      updateHUD(res.multiplier);
      playCorrect(res.combo);
      triggerHaptic('light');

      if (res.multiplier > 1 && res.combo % 4 === 0) {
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
      const correctBtn = btnMap.get(currentTargetColor);
      if (correctBtn) correctBtn.classList.add('choice-hint');
    }

    safeTimeout(nextTrial, 300);
  }

  function handleTimeout() {
    if (!trialActive) return;
    trialActive = false;
    clearInterval(timerInterval);

    const res = tracker.registerMiss();
    updateHUD(res.multiplier);
    playWrong();
    triggerHaptic('error');
    triggerScreenShake(container);

    const correctBtn = btnMap.get(currentTargetColor);
    if (correctBtn) correctBtn.classList.add('choice-hint');

    safeTimeout(nextTrial, 400);
  }

  function startTrial() {
    if (isCancelled) return;
    notifyProgress();

    // Shuffle buttons if level specifies
    if (cfg.shuffleButtons) {
      currentDisplayOrder = [...COLOR_KEYS].sort(() => Math.random() - 0.5);
      renderButtonsLayout(currentDisplayOrder);
    }

    // Clear previous button highlight classes
    btnMap.forEach(btn => {
      btn.classList.remove('choice-correct', 'choice-wrong', 'choice-hint');
    });

    // Pick ink color & word
    const isCongruent = Math.random() < (cfg.congruentRatio || 0);
    const inkColor = COLOR_KEYS[Math.floor(Math.random() * COLOR_KEYS.length)];

    let wordColorKey = inkColor;
    if (!isCongruent) {
      const otherColors = COLOR_KEYS.filter(c => c !== inkColor);
      wordColorKey = otherColors[Math.floor(Math.random() * otherColors.length)];
    }

    // Meaning rule twist: card marked with "↻" means answer with meaning of word
    const isMeaningRule = cfg.meaningRuleRatio > 0 && Math.random() < cfg.meaningRuleRatio;

    if (isMeaningRule) {
      currentTargetColor = wordColorKey; // Answer with word meaning!
      cardEl.innerHTML = `<span>${t('colors.' + wordColorKey)}</span><span class="stroop-meaning-badge" title="Meaning rule">↻</span>`;
      promptEl.textContent = '↻ მიუთითე სიტყვის მნიშვნელობა (ტექსტი)!';
      promptEl.className = 'game-instruction-banner text-accent';
    } else {
      currentTargetColor = inkColor; // Standard Stroop: answer with ink color!
      cardEl.innerHTML = `<span>${t('colors.' + wordColorKey)}</span>`;
      promptEl.textContent = t('gameplay.stroopPrompt');
      promptEl.className = 'game-instruction-banner';
    }

    cardEl.style.color = COLOR_HEX[inkColor];

    // Distractor ring twist: frame of different color
    if (cfg.ring) {
      const distractorCandidates = COLOR_KEYS.filter(c => c !== inkColor && c !== wordColorKey);
      const ringColor = distractorCandidates.length > 0
        ? distractorCandidates[Math.floor(Math.random() * distractorCandidates.length)]
        : COLOR_KEYS.find(c => c !== inkColor) || 'yellow';
      cardEl.classList.add('stroop-card-ring');
      cardEl.style.borderColor = COLOR_HEX[ringColor];
    } else {
      cardEl.classList.remove('stroop-card-ring');
      cardEl.style.borderColor = '';
    }

    // Reset and start countdown timer
    trialStartTime = performance.now();
    trialActive = true;
    timerFill.style.width = '100%';

    const startMs = performance.now();
    timerInterval = setInterval(() => {
      if (!trialActive || isCancelled) {
        clearInterval(timerInterval);
        return;
      }
      const elapsed = performance.now() - startMs;
      const remRatio = Math.max(0, 1 - (elapsed / trialLimitMs));
      timerFill.style.width = `${(remRatio * 100).toFixed(1)}%`;

      if (elapsed >= trialLimitMs) {
        handleTimeout();
      }
    }, 25);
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
    clearInterval(timerInterval);
    playComplete();
    triggerConfetti(root);

    const correctRatio = totalTrials > 0 ? (correctCount / totalTrials) : 0;
    const medianRtMs = calculateMedian(correctReactionTimes) || 1200;

    const speedBonus = Math.max(0, Math.min(20, Math.round((1500 - medianRtMs) / 40)));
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
    clearInterval(timerInterval);
    clearAllTimeouts();
    window.removeEventListener('keydown', onKeyDown);
    root.innerHTML = '';
  };
}
