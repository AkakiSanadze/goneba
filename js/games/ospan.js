// Game: Memory Juggler (მეხსიერების ჟონგლიორი — Operation Span / Complex Working Memory)
import { t, getLang } from '../i18n.js';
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
  triggerConfetti,
  shuffleArray
} from './base.js';
import { clampLevel, getLevelConfig, computeScore } from '../levels.js';

export const id = 'ospan';
export const domain = 'ospan';

export function defaultParams() {
  return { level: 1, trials: 3 };
}

const GEORGIAN_LETTERS = ['ა', 'ბ', 'გ', 'დ', 'ე', 'ვ', 'ზ', 'თ', 'ი', 'კ', 'ლ', 'მ'];
const ENGLISH_LETTERS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'K', 'L', 'M', 'N'];

function generateCustomEq(expr, trueVal) {
  const isCorrect = Math.random() < 0.5;
  const delta = Math.random() < 0.5 ? 2 : -2;
  const displayed = isCorrect ? trueVal : Math.max(0, trueVal + delta);
  return {
    kind: 'equation',
    text: `${expr} = ${displayed}`,
    isCorrect: displayed === trueVal
  };
}

function generateSymmetryPuzzle() {
  // 4x4 grid, 5..7 filled cells, vertically symmetric ~50%
  const shouldBeSymmetric = Math.random() < 0.5;
  const cells = Array.from({ length: 4 }, () => [false, false, false, false]);

  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 2; c++) {
      const filled = Math.random() < 0.42;
      cells[r][c] = filled;
      cells[r][3 - c] = filled;
    }
  }

  // Ensure at least 3 filled cells
  let count = cells.flat().filter(Boolean).length;
  if (count < 3) {
    cells[0][0] = true;
    cells[0][3] = true;
    cells[1][1] = true;
    cells[1][2] = true;
  }

  if (!shouldBeSymmetric) {
    // Flip 1 or 2 asymmetric cells
    const flips = Math.random() < 0.5 ? 1 : 2;
    for (let f = 0; f < flips; f++) {
      const r = Math.floor(Math.random() * 4);
      const c = Math.random() < 0.5 ? 0 : 1;
      cells[r][3 - c] = !cells[r][3 - c];
    }
    // Verify not accidentally symmetric again
    const actuallySym = cells.every(row => row[0] === row[3] && row[1] === row[2]);
    if (actuallySym) {
      cells[2][3] = !cells[2][0];
    }
  }

  return {
    kind: 'symmetry',
    grid: cells.flat(),
    isCorrect: shouldBeSymmetric
  };
}

function generateVerificationItem(mathType, spatialGrid) {
  let activeType = mathType;
  if (mathType === 'mixed') {
    const pool = ['simple_add_sub', 'mult_add', 'two_step_div', 'symmetry'];
    activeType = pool[Math.floor(Math.random() * pool.length)];
  }
  if (activeType === 'symmetry' || (spatialGrid && activeType !== 'two_step_div')) {
    return generateSymmetryPuzzle();
  }

  if (activeType === 'simple_add_sub') {
    const isSub = Math.random() < 0.45;
    if (isSub) {
      const b = Math.floor(Math.random() * 7) + 2;
      const a = b + Math.floor(Math.random() * 8) + 2;
      return generateCustomEq(`${a} − ${b}`, a - b);
    }
    const a = Math.floor(Math.random() * 8) + 2;
    const b = Math.floor(Math.random() * 8) + 2;
    return generateCustomEq(`${a} + ${b}`, a + b);
  }

  if (activeType === 'mult_add') {
    const a = Math.floor(Math.random() * 5) + 2;
    const b = Math.floor(Math.random() * 5) + 2;
    const add = Math.floor(Math.random() * 5) + 1;
    return generateCustomEq(`(${a} × ${b}) + ${add}`, a * b + add);
  }

  const div = Math.floor(Math.random() * 4) + 2;
  const mult = div * (Math.floor(Math.random() * 5) + 2);
  const sub = Math.floor(Math.random() * 4) + 1;
  return generateCustomEq(`(${mult} ÷ ${div}) − ${sub}`, mult / div - sub);
}

export function mount(root, params, onFinish) {
  const level = clampLevel(params.level);
  const cfg = getLevelConfig(id, level);
  const totalSets = params.trials || 3;
  const lettersAlphabet = getLang() === 'en' ? ENGLISH_LETTERS : GEORGIAN_LETTERS;
  const tracker = new ScoreTracker(140);

  let isCancelled = false;
  let activeTimeouts = [];
  let rafId = null;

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

  function stopTimer() {
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
  }

  root.innerHTML = '';
  const container = document.createElement('div');
  container.className = 'game-workspace ospan-container';

  // HUD bar
  const hudBar = document.createElement('div');
  hudBar.className = 'game-hud-bar';
  hudBar.innerHTML = `
    <div class="game-hud-score">
      <span class="game-hud-score-label">${t('gameplay.score')}</span>
      <span id="osp-hud-score" class="game-hud-score-val">0</span>
    </div>
    <div id="osp-hud-combo" class="game-hud-combo">
      <span>🔥</span>
      <span id="osp-hud-combo-val">1x</span>
    </div>
  `;
  container.appendChild(hudBar);

  const card = document.createElement('div');
  card.className = 'ospan-card card';
  card.id = 'ospan-card';
  container.appendChild(card);

  root.appendChild(container);

  const scoreValEl = hudBar.querySelector('#osp-hud-score');
  const comboEl = hudBar.querySelector('#osp-hud-combo');
  const comboValEl = hudBar.querySelector('#osp-hud-combo-val');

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

  let currentSet = 0;
  let mathTotal = 0;
  let mathCorrect = 0;
  let lettersTotal = 0;
  let lettersCorrect = 0;
  const reactionTimes = [];

  // Keyboard context tracking for active verification vs recall phase
  let activeKeyHandler = null;

  function setPhaseKeyHandler(fn) {
    activeKeyHandler = fn;
  }

  function onKeyDown(e) {
    if (isCancelled || e.repeat || !activeKeyHandler) return;
    activeKeyHandler(e);
  }
  window.addEventListener('keydown', onKeyDown);

  function startSet() {
    if (isCancelled) return;
    if (params.onProgress) {
      params.onProgress(currentSet + 1, totalSets);
    }

    const lettersCount = cfg.lettersCount || 3;
    const letterSequence = shuffleArray(lettersAlphabet).slice(0, lettersCount);
    let itemIdx = 0;

    function runNextItem() {
      if (isCancelled) return;
      if (itemIdx >= lettersCount) {
        showRecallPhase(letterSequence);
        return;
      }

      const item = generateVerificationItem(cfg.mathType, !!cfg.spatialGrid);
      const tStart = performance.now();
      const limitMs = cfg.limitPerItemMs || 4500;

      const stimulusHtml = item.kind === 'symmetry'
        ? `<div class="ospan-sym-grid" aria-hidden="true">${item.grid.map(filled =>
            `<div class="ospan-sym-cell${filled ? ' filled' : ''}"></div>`
          ).join('')}</div>`
        : `<div class="ospan-equation-text">${item.text}</div>`;

      card.innerHTML = `
        <div class="ospan-phase-label">${item.kind === 'symmetry' ? t('ospan.symLabel') : t('ospan.verifyLabel')}</div>
        <div class="game-timer-track"><div class="game-timer-fill" id="osp-timer-fill"></div></div>
        ${stimulusHtml}
        <div class="ospan-tf-actions">
          <button id="btn-ospan-false" class="btn btn-secondary btn-large" type="button">✕ ${t('ospan.false')}</button>
          <button id="btn-ospan-true" class="btn btn-primary btn-large" type="button">✓ ${t('ospan.true')}</button>
        </div>
      `;

      const timerFill = card.querySelector('#osp-timer-fill');
      let answered = false;

      function onAnswer(userChoice) {
        if (answered || isCancelled) return;
        answered = true;
        stopTimer();
        setPhaseKeyHandler(null);

        mathTotal++;
        const rt = performance.now() - tStart;
        reactionTimes.push(rt);

        if (userChoice !== null && userChoice === item.isCorrect) {
          mathCorrect++;
          const res = tracker.registerHit(rt, limitMs);
          updateHUD(res.multiplier);
          playCorrect(res.combo);
          triggerHaptic('light');
          if (res.milestoneReached) playComboMilestone(res.multiplier);
        } else {
          tracker.registerMiss();
          updateHUD(1);
          playWrong();
          triggerScreenShake(card);
          triggerHaptic('error');
        }

        showLetterStep(letterSequence[itemIdx], () => {
          itemIdx++;
          runNextItem();
        });
      }

      const tick = () => {
        if (answered || isCancelled) return;
        const elapsed = performance.now() - tStart;
        const rem = Math.max(0, 1 - (elapsed / limitMs));
        if (timerFill) timerFill.style.width = `${(rem * 100).toFixed(1)}%`;
        if (elapsed >= limitMs) {
          onAnswer(null);
        } else {
          rafId = requestAnimationFrame(tick);
        }
      };
      rafId = requestAnimationFrame(tick);

      card.querySelector('#btn-ospan-true').onclick = () => onAnswer(true);
      card.querySelector('#btn-ospan-false').onclick = () => onAnswer(false);

      setPhaseKeyHandler((e) => {
        if (e.key === '1' || e.key === 'ArrowLeft' || e.key === 'f' || e.key === 'F') {
          e.preventDefault();
          onAnswer(false);
        } else if (e.key === '2' || e.key === 'ArrowRight' || e.key === 't' || e.key === 'T') {
          e.preventDefault();
          onAnswer(true);
        }
      });
    }

    runNextItem();
  }

  function showLetterStep(letter, onDone) {
    if (isCancelled) return;
    setPhaseKeyHandler(null);
    card.innerHTML = `
      <div class="ospan-phase-label">${t('ospan.rememberLabel')}</div>
      <div class="ospan-letter-display">${letter}</div>
    `;
    safeTimeout(onDone, 1200);
  }

  function showRecallPhase(letterSequence) {
    if (isCancelled) return;
    stopTimer();
    const targetSeq = cfg.backwardRecall ? [...letterSequence].reverse() : letterSequence;
    const recalledSeq = [];

    card.innerHTML = `
      <div class="ospan-phase-label">${cfg.backwardRecall ? t('ospan.recallBackLabel') : t('ospan.recallLabel')}</div>
      <div class="ospan-recalled-slots" id="ospan-slots"></div>
      <div class="ospan-letters-grid" id="ospan-letter-btns"></div>
      <div class="ospan-recall-actions">
        <button id="btn-ospan-clear" class="btn btn-secondary" type="button">${t('ospan.clear')}</button>
        <button id="btn-ospan-done" class="btn btn-primary" type="button" disabled>${t('ospan.submit')}</button>
      </div>
    `;

    const slotsWrap = card.querySelector('#ospan-slots');
    const btnsWrap = card.querySelector('#ospan-letter-btns');
    const clearBtn = card.querySelector('#btn-ospan-clear');
    const doneBtn = card.querySelector('#btn-ospan-done');
    const letterBtnMap = new Map();
    let submitted = false;

    function updateSlots() {
      slotsWrap.innerHTML = '';
      for (let i = 0; i < targetSeq.length; i++) {
        const slot = document.createElement('div');
        slot.className = `ospan-slot ${recalledSeq[i] ? 'filled' : ''}`;
        slot.textContent = recalledSeq[i] || '';
        slotsWrap.appendChild(slot);
      }
      letterBtnMap.forEach((btn, char) => {
        btn.disabled = recalledSeq.includes(char) || recalledSeq.length >= targetSeq.length;
      });
      doneBtn.disabled = submitted || recalledSeq.length === 0;
    }

    function addLetter(char) {
      if (submitted || recalledSeq.includes(char) || recalledSeq.length >= targetSeq.length) return;
      recalledSeq.push(char);
      updateSlots();
    }

    lettersAlphabet.forEach(char => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'ospan-letter-btn';
      btn.textContent = char;
      btn.onclick = () => addLetter(char);
      btnsWrap.appendChild(btn);
      letterBtnMap.set(char, btn);
    });

    clearBtn.onclick = () => {
      if (submitted) return;
      recalledSeq.length = 0;
      updateSlots();
    };

    const submitRecall = () => {
      if (submitted || recalledSeq.length === 0 || isCancelled) return;
      submitted = true;
      setPhaseKeyHandler(null);
      doneBtn.disabled = true;

      let setHits = 0;
      for (let i = 0; i < targetSeq.length; i++) {
        lettersTotal++;
        if (recalledSeq[i] === targetSeq[i]) {
          lettersCorrect++;
          setHits++;
        }
      }

      const setAcc = setHits / targetSeq.length;
      if (setAcc >= 0.7) {
        const res = tracker.registerHit(500, 1500);
        updateHUD(res.multiplier);
        playCorrect(res.combo);
        triggerHaptic('success');
        if (res.milestoneReached) playComboMilestone(res.multiplier);
        showFloatingScore(card, `+${res.earned}`, res.multiplier > 1);
      } else {
        tracker.registerMiss();
        updateHUD(1);
        playWrong();
        triggerHaptic('error');
        triggerScreenShake(card);
      }

      currentSet++;
      if (currentSet < totalSets) {
        safeTimeout(startSet, 800);
      } else {
        safeTimeout(finishGame, 850);
      }
    };

    doneBtn.onclick = submitRecall;

    setPhaseKeyHandler((e) => {
      if (e.key === 'Backspace') {
        e.preventDefault();
        if (recalledSeq.length > 0) {
          recalledSeq.pop();
          updateSlots();
        }
      } else if (e.key === 'Enter' && recalledSeq.length > 0) {
        e.preventDefault();
        submitRecall();
      } else {
        const upper = e.key.toUpperCase();
        const match = letterBtnMap.has(upper) ? upper : (letterBtnMap.has(e.key) ? e.key : null);
        if (match) {
          e.preventDefault();
          addLetter(match);
        }
      }
    });

    updateSlots();
  }

  function finishGame() {
    if (isCancelled) return;
    stopTimer();
    setPhaseKeyHandler(null);
    window.removeEventListener('keydown', onKeyDown);
    playComplete();
    triggerConfetti(root);

    const letterRatio = lettersTotal > 0 ? (lettersCorrect / lettersTotal) : 0;
    const mathRatio = mathTotal > 0 ? (mathCorrect / mathTotal) : 1;
    // Meaningful dual-task penalty when math accuracy drops
    const correctRatio = Math.max(0, Math.min(1, letterRatio * (0.4 + 0.6 * mathRatio)));

    const medianRtMs = calculateMedian(reactionTimes);
    const limitRef = cfg.limitPerItemMs || 4000;
    const speedBonus = medianRtMs !== null
      ? Math.max(0, Math.min(20, Math.round(((limitRef - medianRtMs) / limitRef) * 20)))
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
    startSet();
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
