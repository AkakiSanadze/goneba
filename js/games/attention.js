// Game: Attention (ყურადღება — Stroop Color Word)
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
  let timerRafId = null;
  let currentDisplayOrder = [...COLOR_KEYS];

  root.innerHTML = '';
  const container = document.createElement('div');
  container.className = 'game-workspace attention-game';

  const hudBar = document.createElement('div');
  hudBar.className = 'game-hud-bar';
  hudBar.innerHTML = `
    <div class="game-hud-score">
      <span class="game-hud-score-label">${t('gameplay.score')}</span>
      <span id="att-hud-score" class="game-hud-score-val">0</span>
    </div>
    <div id="att-hud-combo" class="game-hud-combo">
      <span aria-hidden="true">🔥</span>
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

  const promptEl = document.createElement('div');
  promptEl.className = 'game-instruction-banner';
  promptEl.textContent = t('gameplay.stroopPrompt');
  container.appendChild(promptEl);

  const timerTrack = document.createElement('div');
  timerTrack.className = 'game-timer-track';
  const timerFill = document.createElement('div');
  timerFill.className = 'game-timer-fill';
  timerTrack.appendChild(timerFill);
  container.appendChild(timerTrack);

  const cardEl = document.createElement('div');
  cardEl.className = 'stroop-word-card';
  cardEl.setAttribute('aria-live', 'assertive');
  container.appendChild(cardEl);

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
    swatch.setAttribute('aria-hidden', 'true');

    const label = document.createElement('span');
    label.className = 'btn-label';
    label.textContent = t('colors.' + colorKey);

    const keyHint = document.createElement('span');
    keyHint.className = 'key-hint';
    keyHint.setAttribute('aria-hidden', 'true');

    btn.appendChild(swatch);
    btn.appendChild(label);
    btn.appendChild(keyHint);

    btn.addEventListener('click', () => handleChoice(colorKey, btn));
    btnMap.set(colorKey, btn);
    buttonsGrid.appendChild(btn);
  });

  function applyButtonsOrder(order) {
    order.forEach((colorKey, idx) => {
      const btn = btnMap.get(colorKey);
      if (btn) {
        btn.style.order = String(idx);
        const hint = btn.querySelector('.key-hint');
        if (hint) hint.textContent = `${idx + 1}`;
        btn.setAttribute('aria-label', `${t('colors.' + colorKey)} (${idx + 1})`);
      }
    });
  }

  applyButtonsOrder(currentDisplayOrder);
  container.appendChild(buttonsGrid);
  root.appendChild(container);

  function onKeyDown(e) {
    if (!trialActive || isCancelled || e.repeat) return;
    if (e.key >= '1' && e.key <= '4') {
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

  function stopTimer() {
    if (timerRafId) {
      cancelAnimationFrame(timerRafId);
      timerRafId = null;
    }
  }

  function handleChoice(chosenColor, btn) {
    if (!trialActive) return;
    trialActive = false;
    stopTimer();

    const rt = performance.now() - trialStartTime;
    const isCorrect = chosenColor === currentTargetColor;

    if (isCorrect) {
      correctCount++;
      correctReactionTimes.push(rt);

      const res = tracker.registerHit(rt, trialLimitMs);
      updateHUD(res.multiplier);
      playCorrect(res.combo);
      triggerHaptic('light');

      if (res.milestoneReached) {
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
    stopTimer();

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
    stopTimer();
    if (params.onProgress) {
      params.onProgress(currentTrial + 1, totalTrials);
    }

    if (cfg.shuffleButtons) {
      currentDisplayOrder = shuffleArray(COLOR_KEYS);
      applyButtonsOrder(currentDisplayOrder);
    }

    btnMap.forEach(btn => {
      btn.classList.remove('choice-correct', 'choice-wrong', 'choice-hint');
    });

    const isCongruent = Math.random() < (cfg.congruentRatio || 0);
    const inkColor = COLOR_KEYS[Math.floor(Math.random() * COLOR_KEYS.length)];

    let wordColorKey = inkColor;
    if (!isCongruent) {
      const otherColors = COLOR_KEYS.filter(c => c !== inkColor);
      wordColorKey = otherColors[Math.floor(Math.random() * otherColors.length)];
    }

    const isMeaningRule = cfg.meaningRuleRatio > 0 && Math.random() < cfg.meaningRuleRatio;

    if (isMeaningRule) {
      currentTargetColor = wordColorKey;
      cardEl.innerHTML = `<span>${t('colors.' + wordColorKey)}</span><span class="stroop-meaning-badge" aria-hidden="true">↻</span>`;
      promptEl.textContent = t('gameplay.attentionMeaningPrompt');
      promptEl.className = 'game-instruction-banner text-accent';
    } else {
      currentTargetColor = inkColor;
      cardEl.innerHTML = `<span>${t('colors.' + wordColorKey)}</span>`;
      promptEl.textContent = t('gameplay.stroopPrompt');
      promptEl.className = 'game-instruction-banner';
    }

    cardEl.style.color = COLOR_HEX[inkColor];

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

    trialStartTime = performance.now();
    trialActive = true;
    timerFill.style.width = '100%';

    function tickTimer(now) {
      if (!trialActive || isCancelled) return;
      const elapsed = now - trialStartTime;
      const remRatio = Math.max(0, 1 - (elapsed / trialLimitMs));
      timerFill.style.width = `${(remRatio * 100).toFixed(1)}%`;

      if (elapsed >= trialLimitMs) {
        handleTimeout();
        return;
      }
      timerRafId = requestAnimationFrame(tickTimer);
    }
    timerRafId = requestAnimationFrame(tickTimer);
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
    trialActive = false;
    stopTimer();
    window.removeEventListener('keydown', onKeyDown);
    playComplete();
    triggerConfetti(root);

    const correctRatio = totalTrials > 0 ? (correctCount / totalTrials) : 0;
    const medianRtMs = calculateMedian(correctReactionTimes);
    const speedBonus = medianRtMs !== null
      ? Math.max(0, Math.min(20, Math.round((1500 - medianRtMs) / 40)))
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
    startTrial();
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
