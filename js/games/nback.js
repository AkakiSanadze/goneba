// Game: Working Memory (სამუშაო მეხსიერება — Echo Stream / N-Back)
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

export const id = 'nback';
export const domain = 'nback';

export function defaultParams() {
  return { level: 1, trials: 22 };
}

const SYMBOLS = ['★', '▲', '◆', '⬟', '◉', '✿', '✦', '◼'];

export function mount(root, params, onFinish) {
  const level = Math.min(10, Math.max(1, params.level || 1));
  const totalStimuli = params.trials || 22;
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

  // N-Back step size based on level
  // level 1-3: 1-Back; 4-7: 2-Back; 8-10: 3-Back
  const nBackStep = level <= 3 ? 1 : (level <= 7 ? 2 : 3);

  // Timing
  const showMs = Math.max(900, 1400 - level * 40);
  const pauseMs = 550;

  const tracker = new ScoreTracker(130);
  let currentIndex = 0;
  const history = []; // array of symbol strings
  let hits = 0;
  let misses = 0;
  let falseAlarms = 0;
  let correctRejections = 0;
  let totalTargets = 0;
  const reactionTimes = [];
  let itemStartTime = 0;
  let itemHandled = false;

  // Setup DOM container
  root.innerHTML = '';
  const container = document.createElement('div');
  container.className = 'game-workspace nback-game';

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
  promptEl.textContent = `${nBackStep}-Back: ${t('gameplay.nbackPrompt')}`;
  container.appendChild(promptEl);

  // Stream symbol box
  const streamBox = document.createElement('div');
  streamBox.className = 'nback-stream-box';
  const symbolEl = document.createElement('span');
  symbolEl.className = 'nback-symbol-content';
  symbolEl.textContent = '·';
  streamBox.appendChild(symbolEl);
  container.appendChild(streamBox);

  // Match Button
  const matchBtn = document.createElement('button');
  matchBtn.type = 'button';
  matchBtn.className = 'nback-match-btn';
  matchBtn.innerHTML = `<span>⚡</span> <span>${t('gameplay.nbackMatchBtn')}</span>`;
  container.appendChild(matchBtn);

  root.appendChild(container);

  function notifyProgress() {
    if (params.onProgress) {
      params.onProgress(currentIndex + 1, totalStimuli);
    }
  }

  function handleMatchAction() {
    if (itemHandled || isCancelled || history.length === 0) return;
    itemHandled = true;

    const rt = performance.now() - itemStartTime;
    const isTarget = history.length > nBackStep && history[history.length - 1] === history[history.length - 1 - nBackStep];

    if (isTarget) {
      hits++;
      reactionTimes.push(rt);

      const res = tracker.registerHit(rt, showMs);
      updateHUD(res.multiplier);
      playCorrect(res.combo);
      triggerHaptic('light');

      if (res.multiplier > 1 && res.combo % 3 === 0) {
        playComboMilestone(res.multiplier);
      }

      showFloatingScore(matchBtn, `+${res.earned}${res.multiplier > 1 ? ` (${res.multiplier}x)` : ''}`, res.multiplier > 1);
      streamBox.style.borderColor = 'var(--ok)';
    } else {
      falseAlarms++;
      const res = tracker.registerMiss();
      updateHUD(res.multiplier);
      playWrong();
      triggerHaptic('error');
      triggerScreenShake(container);
      streamBox.style.borderColor = 'var(--danger)';
    }
  }

  matchBtn.addEventListener('click', handleMatchAction);

  function onKeyDown(e) {
    if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault();
      handleMatchAction();
    }
  }
  window.addEventListener('keydown', onKeyDown);

  // Generate sequence of symbols with ~30% targets
  const sequence = [];
  for (let i = 0; i < totalStimuli; i++) {
    if (i >= nBackStep && Math.random() < 0.32) {
      // Force match
      sequence.push(sequence[i - nBackStep]);
      totalTargets++;
    } else {
      const candidates = SYMBOLS.filter(s => i < nBackStep || s !== sequence[i - nBackStep]);
      sequence.push(candidates[Math.floor(Math.random() * candidates.length)]);
    }
  }
  if (totalTargets === 0 && totalStimuli > nBackStep + 2) {
    // Ensure at least 3 targets
    sequence[nBackStep + 1] = sequence[1];
    sequence[nBackStep + 4] = sequence[4];
    totalTargets = 2;
  }

  function stepStream() {
    if (isCancelled) return;
    if (currentIndex >= totalStimuli) {
      finishGame();
      return;
    }

    notifyProgress();
    itemHandled = false;
    streamBox.style.borderColor = 'var(--accent)';

    const currentSym = sequence[currentIndex];
    history.push(currentSym);

    symbolEl.textContent = currentSym;
    symbolEl.style.animation = 'none';
    void symbolEl.offsetWidth; // reflow
    symbolEl.style.animation = 'nback-pop 0.22s cubic-bezier(0.34, 1.56, 0.64, 1)';

    itemStartTime = performance.now();

    // After showMs, check if target was missed and show pause
    safeTimeout(() => {
      if (isCancelled) return;

      const isTarget = history.length > nBackStep && history[history.length - 1] === history[history.length - 1 - nBackStep];
      if (isTarget && !itemHandled) {
        misses++;
        const res = tracker.registerMiss();
        updateHUD(res.multiplier);
      } else if (!isTarget && !itemHandled) {
        correctRejections++;
      }

      symbolEl.textContent = '';
      streamBox.style.borderColor = 'rgba(0, 0, 0, 0.1)';

      safeTimeout(() => {
        currentIndex++;
        stepStream();
      }, pauseMs);
    }, showMs);
  }

  function finishGame() {
    playComplete();
    triggerConfetti(root);

    const targetDenominator = Math.max(1, totalTargets);
    const hitRate = hits / targetDenominator;
    const faRate = falseAlarms / Math.max(1, totalStimuli - totalTargets);
    // Balanced accuracy
    const correctRatio = Math.max(0, Math.min(1, hitRate * 0.7 + (1 - faRate) * 0.3));

    const medianRtMs = calculateMedian(reactionTimes) || 750;
    const speedBonus = Math.max(0, Math.min(25, Math.round((1200 - medianRtMs) / 25)));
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
