// Game: Code Breaker (კოდის გამტეხი — Mastermind / Deductive Reasoning)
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

export const id = 'codebreaker';
export const domain = 'codebreaker';

export function defaultParams() {
  return { level: 1, trials: 2 };
}

const PEGS_COLORS = [
  '#ef4444', // Red
  '#3b82f6', // Blue
  '#10b981', // Green
  '#eab308', // Yellow
  '#a855f7', // Purple
  '#f97316', // Orange
  '#06b6d4', // Cyan
  '#ec4899'  // Pink
];

function evaluateGuess(guess, secret) {
  let exact = 0;
  let colorOnly = 0;

  const secretRem = [];
  const guessRem = [];

  for (let i = 0; i < secret.length; i++) {
    if (guess[i] === secret[i]) {
      exact++;
    } else {
      secretRem.push(secret[i]);
      guessRem.push(guess[i]);
    }
  }

  for (let i = 0; i < guessRem.length; i++) {
    const idx = secretRem.indexOf(guessRem[i]);
    if (idx !== -1) {
      colorOnly++;
      secretRem.splice(idx, 1);
    }
  }

  return { exact, colorOnly };
}

export function mount(root, params, onFinish) {
  const level = clampLevel(params.level);
  const cfg = getLevelConfig(id, level);
  const totalTrials = params.trials || 2;
  const tracker = new ScoreTracker(180);

  let isCancelled = false;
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
    <div class="codebreaker-container">
      <div class="codebreaker-history-board card" id="codebreaker-history"></div>
      <div class="codebreaker-input-panel">
        <div class="codebreaker-current-guess" id="codebreaker-slots"></div>
        <div class="codebreaker-palette" id="codebreaker-palette"></div>
        <div class="codebreaker-actions">
          <button id="btn-cb-backspace" class="btn btn-secondary" type="button">⌫</button>
          <button id="btn-cb-submit" class="btn btn-primary" type="button">${t('codebreaker.checkBtn')}</button>
        </div>
      </div>
    </div>
  `;

  let currentTrial = 0;
  let secretCode = [];
  let currentGuess = [];
  let guessesHistory = [];
  let trialRts = [];
  let trialScores = [];
  let trialStartTime = 0;

  let isTransitioning = false;

  function initPuzzle() {
    isTransitioning = false;
    const holes = cfg.holesCount || 4;
    const colors = cfg.colorsCount || 6;

    secretCode = [];
    if (cfg.allowDuplicates) {
      for (let i = 0; i < holes; i++) {
        secretCode.push(Math.floor(Math.random() * colors));
      }
    } else {
      const avail = Array.from({ length: colors }, (_, i) => i).sort(() => Math.random() - 0.5);
      secretCode = avail.slice(0, holes);
    }

    currentGuess = [];
    guessesHistory = [];
    trialStartTime = Date.now();

    renderHistory();
    renderSlots();
    renderPalette();
  }

  function renderHistory() {
    const board = root.querySelector('#codebreaker-history');
    if (!board) return;
    board.innerHTML = '';

    const maxTries = cfg.maxTries || 8;
    for (let r = 0; r < maxTries; r++) {
      const rowEl = document.createElement('div');
      rowEl.className = 'cb-row';

      const rowData = guessesHistory[r];
      const pegsWrap = document.createElement('div');
      pegsWrap.className = 'cb-pegs-wrap';

      for (let h = 0; h < (cfg.holesCount || 4); h++) {
        const peg = document.createElement('div');
        peg.className = 'cb-hole';
        if (rowData && rowData.guess[h] !== undefined) {
          const colorIdx = rowData.guess[h];
          peg.style.backgroundColor = PEGS_COLORS[colorIdx];
          peg.classList.add('filled');
        }
        pegsWrap.appendChild(peg);
      }
      rowEl.appendChild(pegsWrap);

      // Clues feedback box
      const clueBox = document.createElement('div');
      clueBox.className = 'cb-clue-box';
      if (rowData) {
        for (let i = 0; i < rowData.exact; i++) {
          const pin = document.createElement('div');
          pin.className = 'cb-pin exact';
          clueBox.appendChild(pin);
        }
        for (let i = 0; i < rowData.colorOnly; i++) {
          const pin = document.createElement('div');
          pin.className = 'cb-pin color-only';
          clueBox.appendChild(pin);
        }
      }
      rowEl.appendChild(clueBox);

      board.appendChild(rowEl);
    }
  }

  function renderSlots() {
    const slots = root.querySelector('#codebreaker-slots');
    if (!slots) return;
    slots.innerHTML = '';
    const holes = cfg.holesCount || 4;

    for (let h = 0; h < holes; h++) {
      const slot = document.createElement('div');
      slot.className = `cb-slot ${currentGuess[h] !== undefined ? 'active' : ''}`;
      if (currentGuess[h] !== undefined) {
        slot.style.backgroundColor = PEGS_COLORS[currentGuess[h]];
      }
      slot.addEventListener('click', () => {
        if (currentGuess[h] !== undefined) {
          currentGuess.splice(h, 1);
          renderSlots();
        }
      });
      slots.appendChild(slot);
    }
  }

  function renderPalette() {
    const pal = root.querySelector('#codebreaker-palette');
    if (!pal) return;
    pal.innerHTML = '';
    const colors = cfg.colorsCount || 6;

    for (let c = 0; c < colors; c++) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'cb-pal-btn';
      btn.style.backgroundColor = PEGS_COLORS[c];
      btn.addEventListener('click', () => {
        if (currentGuess.length < (cfg.holesCount || 4)) {
          currentGuess.push(c);
          renderSlots();
        }
      });
      pal.appendChild(btn);
    }

    const backBtn = root.querySelector('#btn-cb-backspace');
    if (backBtn) {
      backBtn.onclick = () => {
        if (currentGuess.length > 0) {
          currentGuess.pop();
          renderSlots();
        }
      };
    }

    const submitBtn = root.querySelector('#btn-cb-submit');
    if (submitBtn) {
      submitBtn.onclick = onSubmitGuess;
    }
  }

  function onSubmitGuess() {
    if (isCancelled || isTransitioning) return;
    const holes = cfg.holesCount || 4;
    if (currentGuess.length < holes) {
      triggerHaptic('error');
      triggerScreenShake(root);
      return;
    }

    let result = evaluateGuess(currentGuess, secretCode);
    const isSolved = (result.exact === holes);

    // If lying twist enabled, simulate an off-by-one clue on random row, but NEVER if solved!
    if (cfg.lyingClue && guessesHistory.length === 2 && !isSolved) {
      result = { ...result, exact: Math.max(0, result.exact - 1) };
    }

    guessesHistory.push({
      guess: [...currentGuess],
      exact: result.exact,
      colorOnly: result.colorOnly
    });

    currentGuess = [];
    renderHistory();
    renderSlots();

    if (isSolved) {
      // Solved!
      isTransitioning = true;
      const rt = Date.now() - trialStartTime;
      trialRts.push(rt);

      const maxTries = cfg.maxTries || 8;
      const left = maxTries - guessesHistory.length;
      const efficiency = 0.6 + 0.4 * (left / maxTries);
      trialScores.push(efficiency);

      playCorrect();
      tracker.add(1, rt);
      showFloatingScore(root, `+${Math.round(efficiency * 100)}`, true);

      currentTrial++;
      if (params.onProgress) params.onProgress(currentTrial, totalTrials);

      if (currentTrial < totalTrials) {
        safeTimeout(initPuzzle, 1000);
      } else {
        safeTimeout(finishGame, 1100);
      }
    } else if (guessesHistory.length >= (cfg.maxTries || 8)) {
      // Failed tries
      isTransitioning = true;
      trialScores.push(0);
      playWrong();
      tracker.add(0, 4000);
      triggerScreenShake(root);
      triggerHaptic('error');

      currentTrial++;
      if (params.onProgress) params.onProgress(currentTrial, totalTrials);

      if (currentTrial < totalTrials) {
        safeTimeout(initPuzzle, 1200);
      } else {
        safeTimeout(finishGame, 1300);
      }
    } else {
      triggerHaptic('light');
    }
  }

  function finishGame() {
    playComplete();
    triggerConfetti(root);

    const correctRatio = trialScores.length > 0
      ? (trialScores.reduce((a, b) => a + b, 0) / totalTrials)
      : 0;
    const medianRtMs = calculateMedian(trialRts) || 15000;
    const score = computeScore(correctRatio, level, 15);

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
    initPuzzle();
  }, () => isCancelled);

  return function unmount() {
    isCancelled = true;
    cancelCountdown();
    activeTimeouts.forEach(clearTimeout);
    root.innerHTML = '';
  };
}
