// Game: Code Breaker (კოდის გამტეხი — Mastermind / Deductive Reasoning)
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

export const id = 'codebreaker';
export const domain = 'codebreaker';

export function defaultParams() {
  return { level: 1, trials: 2 };
}

const PEGS_META = [
  { hex: '#ef4444', sym: '1', key: 'red' },
  { hex: '#3b82f6', sym: '2', key: 'blue' },
  { hex: '#10b981', sym: '3', key: 'green' },
  { hex: '#eab308', sym: '4', key: 'yellow' },
  { hex: '#a855f7', sym: '5', key: 'purple' },
  { hex: '#f97316', sym: '6', key: 'orange' },
  { hex: '#06b6d4', sym: '7', key: 'cyan' },
  { hex: '#ec4899', sym: '8', key: 'pink' }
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

  const holes = cfg.holesCount || 4;
  const colors = cfg.colorsCount || 6;
  const maxTries = cfg.maxTries || 8;
  const allowBlank = !!cfg.allowBlank;
  const timeLimitMs = cfg.limitMs || 0;

  let isCancelled = false;
  let activeTimeouts = [];
  let timerRafId = null;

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

  root.innerHTML = `
    <div class="game-workspace codebreaker-container">
      <div class="game-hud-bar">
        <div class="game-hud-score">
          <span class="game-hud-score-label">${t('gameplay.score')}</span>
          <span id="cb-hud-score" class="game-hud-score-val">0</span>
        </div>
        <div id="cb-hud-combo" class="game-hud-combo">
          <span aria-hidden="true">🔥</span>
          <span id="cb-hud-combo-val">1x</span>
        </div>
      </div>
      ${timeLimitMs > 0 ? '<div class="game-timer-track"><div class="game-timer-fill" id="cb-timer-fill"></div></div>' : ''}
      <div class="codebreaker-history-board card" id="codebreaker-history"></div>
      <div class="codebreaker-input-panel">
        <div class="codebreaker-current-guess" id="codebreaker-slots"></div>
        <div class="codebreaker-palette" id="codebreaker-palette"></div>
        <div class="codebreaker-actions">
          <button id="btn-cb-backspace" class="btn btn-secondary" type="button" aria-label="${t('codebreaker.backspace')}">⌫</button>
          <button id="btn-cb-submit" class="btn btn-primary" type="button">${t('codebreaker.checkBtn')}</button>
        </div>
      </div>
    </div>
  `;

  const scoreValEl = root.querySelector('#cb-hud-score');
  const comboEl = root.querySelector('#cb-hud-combo');
  const comboValEl = root.querySelector('#cb-hud-combo-val');
  const timerFill = root.querySelector('#cb-timer-fill');

  function updateHUD(multiplier) {
    if (scoreValEl) scoreValEl.textContent = tracker.score;
    if (comboValEl) comboValEl.textContent = `${multiplier}x`;
    if (comboEl) {
      if (multiplier >= 4) comboEl.className = 'game-hud-combo active max-combo';
      else if (multiplier > 1) comboEl.className = 'game-hud-combo active';
      else comboEl.className = 'game-hud-combo';
    }
  }

  let currentTrial = 0;
  let secretCode = [];
  let currentGuess = [];
  let guessesHistory = [];
  let trialRts = [];
  let trialScores = [];
  let trialStartTime = 0;
  let lyingRowIndex = -1;
  let isTransitioning = false;
  let gameReady = false;

  function renderPalette() {
    const pal = root.querySelector('#codebreaker-palette');
    if (!pal) return;
    pal.innerHTML = '';

    for (let c = 0; c < colors; c++) {
      const meta = PEGS_META[c];
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'cb-pal-btn';
      btn.style.backgroundColor = meta.hex;
      btn.textContent = meta.sym;
      btn.setAttribute('aria-label', `${t('colors.' + meta.key)} (${meta.sym})`);
      btn.addEventListener('click', () => addPegToGuess(c));
      pal.appendChild(btn);
    }

    if (allowBlank) {
      const blankBtn = document.createElement('button');
      blankBtn.type = 'button';
      blankBtn.className = 'cb-pal-btn cb-pal-blank';
      blankBtn.style.backgroundColor = 'var(--bg2)';
      blankBtn.style.color = 'var(--tx)';
      blankBtn.style.borderStyle = 'dashed';
      blankBtn.textContent = '∅';
      blankBtn.setAttribute('aria-label', `${t('codebreaker.blank')} (0)`);
      blankBtn.addEventListener('click', () => addPegToGuess(-1));
      pal.appendChild(blankBtn);
    }

    const backBtn = root.querySelector('#btn-cb-backspace');
    if (backBtn) {
      backBtn.onclick = removeLastPeg;
    }

    const submitBtn = root.querySelector('#btn-cb-submit');
    if (submitBtn) {
      submitBtn.onclick = onSubmitGuess;
    }
  }

  function addPegToGuess(pegVal) {
    if (isCancelled || !gameReady || isTransitioning) return;
    if (currentGuess.length < holes) {
      currentGuess.push(pegVal);
      triggerHaptic('light');
      renderSlots();
    }
  }

  function removeLastPeg() {
    if (isCancelled || !gameReady || isTransitioning) return;
    if (currentGuess.length > 0) {
      currentGuess.pop();
      renderSlots();
    }
  }

  function stopTimer() {
    if (timerRafId) {
      cancelAnimationFrame(timerRafId);
      timerRafId = null;
    }
  }

  function startPuzzleTimer() {
    stopTimer();
    if (!timeLimitMs || !timerFill) return;
    timerFill.style.width = '100%';
    function tick(now) {
      if (isCancelled || isTransitioning || !gameReady) return;
      const elapsed = now - trialStartTime;
      const rem = Math.max(0, 1 - elapsed / timeLimitMs);
      timerFill.style.width = `${(rem * 100).toFixed(1)}%`;
      if (elapsed >= timeLimitMs) {
        failPuzzle();
        return;
      }
      timerRafId = requestAnimationFrame(tick);
    }
    timerRafId = requestAnimationFrame(tick);
  }

  function initPuzzle() {
    if (isCancelled) return;
    gameReady = true;
    isTransitioning = false;
    if (params.onProgress) {
      params.onProgress(currentTrial + 1, totalTrials);
    }

    secretCode = [];
    const poolValues = allowBlank
      ? [-1, ...Array.from({ length: colors }, (_, i) => i)]
      : Array.from({ length: colors }, (_, i) => i);

    if (cfg.allowDuplicates) {
      for (let i = 0; i < holes; i++) {
        secretCode.push(poolValues[Math.floor(Math.random() * poolValues.length)]);
      }
    } else {
      secretCode = shuffleArray(poolValues).slice(0, holes);
    }

    lyingRowIndex = cfg.lyingClue ? (1 + Math.floor(Math.random() * Math.min(3, maxTries - 2))) : -1;
    currentGuess = [];
    guessesHistory = [];
    trialStartTime = performance.now();

    renderHistory();
    renderSlots();
    startPuzzleTimer();
  }

  function stylePeg(el, val) {
    if (val === -1) {
      el.style.backgroundColor = 'transparent';
      el.style.border = '1px dashed var(--border-color)';
      el.style.color = 'var(--tx2)';
      el.textContent = '∅';
    } else {
      const meta = PEGS_META[val];
      el.style.backgroundColor = meta.hex;
      el.style.color = '#ffffff';
      el.textContent = meta.sym;
    }
  }

  function renderHistory() {
    const board = root.querySelector('#codebreaker-history');
    if (!board) return;
    board.innerHTML = '';

    for (let r = 0; r < maxTries; r++) {
      const rowEl = document.createElement('div');
      rowEl.className = 'cb-row';

      const rowData = guessesHistory[r];
      const pegsWrap = document.createElement('div');
      pegsWrap.className = 'cb-pegs-wrap';

      for (let h = 0; h < holes; h++) {
        const peg = document.createElement('div');
        peg.className = 'cb-hole';
        if (rowData && rowData.guess[h] !== undefined) {
          stylePeg(peg, rowData.guess[h]);
          peg.classList.add('filled');
        }
        pegsWrap.appendChild(peg);
      }
      rowEl.appendChild(pegsWrap);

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

    for (let h = 0; h < holes; h++) {
      const slot = document.createElement('button');
      slot.type = 'button';
      const val = currentGuess[h];
      slot.className = `cb-slot ${val !== undefined ? 'active' : ''}`;
      if (val !== undefined) {
        stylePeg(slot, val);
        slot.setAttribute('aria-label', val === -1 ? t('codebreaker.blank') : t('colors.' + PEGS_META[val].key));
      } else {
        slot.setAttribute('aria-label', `${h + 1}`);
      }
      slot.addEventListener('click', () => {
        if (isTransitioning) return;
        if (currentGuess[h] !== undefined) {
          currentGuess.splice(h, 1);
          renderSlots();
        }
      });
      slots.appendChild(slot);
    }
  }

  function failPuzzle() {
    isTransitioning = true;
    stopTimer();
    trialScores.push(0);
    const res = tracker.registerMiss();
    updateHUD(res.multiplier);
    playWrong();
    triggerScreenShake(root);
    triggerHaptic('error');

    currentTrial++;
    if (currentTrial < totalTrials) {
      safeTimeout(initPuzzle, 1200);
    } else {
      safeTimeout(finishGame, 1300);
    }
  }

  function onSubmitGuess() {
    if (isCancelled || !gameReady || isTransitioning) return;
    if (currentGuess.length < holes) {
      triggerHaptic('error');
      triggerScreenShake(root);
      return;
    }

    let result = evaluateGuess(currentGuess, secretCode);
    const isSolved = (result.exact === holes);

    // Deceptive clue twist: guaranteed false clue on lyingRowIndex (never when solved)
    if (cfg.lyingClue && guessesHistory.length === lyingRowIndex && !isSolved) {
      if (result.exact > 0) {
        result = { ...result, exact: result.exact - 1 };
      } else if (result.colorOnly > 0) {
        result = { ...result, colorOnly: result.colorOnly - 1 };
      } else {
        result = { ...result, exact: 1 };
      }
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
      isTransitioning = true;
      stopTimer();
      const rt = performance.now() - trialStartTime;
      trialRts.push(rt);

      // Fair efficiency: solving within maxTries always clears >= 0.80 (2 stars) to unlock next level
      const left = maxTries - guessesHistory.length;
      const efficiency = 0.80 + 0.20 * (left / Math.max(1, maxTries - 1));
      trialScores.push(Math.min(1, efficiency));

      const res = tracker.registerHit(rt, timeLimitMs || 60000);
      updateHUD(res.multiplier);
      playCorrect(res.combo);
      if (res.milestoneReached) playComboMilestone(res.multiplier);
      triggerHaptic('success');
      showFloatingScore(root, `+${res.earned}`, res.multiplier > 1);

      currentTrial++;
      if (currentTrial < totalTrials) {
        safeTimeout(initPuzzle, 1000);
      } else {
        safeTimeout(finishGame, 1100);
      }
    } else if (guessesHistory.length >= maxTries) {
      failPuzzle();
    } else {
      triggerHaptic('light');
    }
  }

  function onKeyDown(e) {
    if (isCancelled || !gameReady || isTransitioning || e.repeat) return;
    const num = parseInt(e.key, 10);
    if (!Number.isNaN(num) && num >= 1 && num <= colors) {
      e.preventDefault();
      addPegToGuess(num - 1);
    } else if (allowBlank && e.key === '0') {
      e.preventDefault();
      addPegToGuess(-1);
    } else if (e.key === 'Backspace') {
      e.preventDefault();
      removeLastPeg();
    } else if (e.key === 'Enter') {
      e.preventDefault();
      onSubmitGuess();
    }
  }
  window.addEventListener('keydown', onKeyDown);

  function finishGame() {
    isTransitioning = true;
    stopTimer();
    window.removeEventListener('keydown', onKeyDown);
    playComplete();
    triggerConfetti(root);

    const correctRatio = trialScores.length > 0
      ? Math.min(1, trialScores.reduce((a, b) => a + b, 0) / totalTrials)
      : 0;
    const medianRtMs = calculateMedian(trialRts);
    const speedBonus = medianRtMs !== null
      ? Math.max(0, Math.min(20, Math.round((45000 - medianRtMs) / 2000)))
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

  renderPalette();

  const cancelCountdown = runCountdown(root, () => {
    initPuzzle();
  }, () => isCancelled);

  return function unmount() {
    isCancelled = true;
    cancelCountdown();
    stopTimer();
    clearAllTimeouts();
    window.removeEventListener('keydown', onKeyDown);
    root.innerHTML = '';
  };
}
