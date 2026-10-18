// Game: Memory Juggler (მეხსიერების ჟონგლიორი — Operation Span / Complex Working Memory)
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

export const id = 'ospan';
export const domain = 'ospan';

export function defaultParams() {
  return { level: 1, trials: 3 };
}

const GEORGIAN_LETTERS = ['ა', 'ბ', 'გ', 'დ', 'ე', 'ვ', 'ზ', 'თ', 'ი', 'კ', 'ლ', 'მ'];

function generateEquation(mathType) {
  let a, b, c, isCorrect, displayedResult;

  if (mathType === 'simple_add_sub') {
    a = Math.floor(Math.random() * 8) + 2;
    b = Math.floor(Math.random() * 8) + 2;
    c = a + b;
  } else if (mathType === 'mult_add') {
    a = Math.floor(Math.random() * 5) + 2;
    b = Math.floor(Math.random() * 5) + 2;
    const add = Math.floor(Math.random() * 5) + 1;
    c = (a * b) + add;
    return generateCustomEq(`(${a} × ${b}) + ${add}`, c);
  } else {
    // two_step_div or mixed
    const div = Math.floor(Math.random() * 4) + 2;
    const mult = div * (Math.floor(Math.random() * 5) + 2);
    const sub = Math.floor(Math.random() * 4) + 1;
    c = (mult / div) - sub;
    return generateCustomEq(`(${mult} ÷ ${div}) - ${sub}`, c);
  }

  isCorrect = Math.random() < 0.5;
  displayedResult = isCorrect ? c : (c + (Math.random() < 0.5 ? 1 : -1) * (Math.floor(Math.random() * 3) + 1));
  return {
    text: `${a} + ${b} = ${displayedResult}`,
    isCorrect: displayedResult === c
  };
}

function generateCustomEq(expr, trueVal) {
  const isCorrect = Math.random() < 0.5;
  const displayed = isCorrect ? trueVal : (trueVal + (Math.random() < 0.5 ? 2 : -2));
  return {
    text: `${expr} = ${displayed}`,
    isCorrect: displayed === trueVal
  };
}

export function mount(root, params, onFinish) {
  const level = clampLevel(params.level);
  const cfg = getLevelConfig(id, level);
  const totalSets = params.trials || 3;
  const tracker = new ScoreTracker(140);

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
    <div class="ospan-container">
      <div class="ospan-card card" id="ospan-card"></div>
    </div>
  `;

  let currentSet = 0;
  let mathTotal = 0;
  let mathCorrect = 0;
  let lettersTotal = 0;
  let lettersCorrect = 0;
  let reactionTimes = [];

  function startSet() {
    if (isCancelled) return;
    const lettersCount = cfg.lettersCount || 3;
    const letterSequence = [];

    // Choose distinct letters
    const pool = [...GEORGIAN_LETTERS].sort(() => Math.random() - 0.5);
    for (let i = 0; i < lettersCount; i++) {
      letterSequence.push(pool[i]);
    }

    let itemIdx = 0;

    function runNextItem() {
      if (itemIdx >= lettersCount) {
        showRecallPhase(letterSequence);
        return;
      }

      // Step 1: Equation
      const eq = generateEquation(cfg.mathType);
      const card = root.querySelector('#ospan-card');
      if (!card) return;

      const tStart = Date.now();
      card.innerHTML = `
        <div class="ospan-phase-label">${t('ospan.verifyLabel')}</div>
        <div class="ospan-equation-text">${eq.text}</div>
        <div class="ospan-tf-actions">
          <button id="btn-ospan-false" class="btn btn-secondary btn-large" type="button">✕ ${t('ospan.false')}</button>
          <button id="btn-ospan-true" class="btn btn-primary btn-large" type="button">✓ ${t('ospan.true')}</button>
        </div>
      `;

      let itemTimer = null;
      let answered = false;

      function onAnswer(userChoice) {
        if (answered) return;
        answered = true;
        if (itemTimer) clearTimeout(itemTimer);
        mathTotal++;
        const rt = Date.now() - tStart;
        reactionTimes.push(rt);

        if (userChoice !== null && userChoice === eq.isCorrect) {
          mathCorrect++;
          playCorrect();
        } else {
          playWrong();
          triggerScreenShake(root);
        }

        // Step 2: Show Letter
        showLetterStep(letterSequence[itemIdx], () => {
          itemIdx++;
          runNextItem();
        });
      }

      if (cfg.limitPerItemMs) {
        itemTimer = safeTimeout(() => {
          if (!answered) onAnswer(null);
        }, cfg.limitPerItemMs);
      }

      const btnT = card.querySelector('#btn-ospan-true');
      const btnF = card.querySelector('#btn-ospan-false');
      btnT.onclick = () => onAnswer(true);
      btnF.onclick = () => onAnswer(false);
    }

    runNextItem();
  }

  function showLetterStep(letter, onDone) {
    const card = root.querySelector('#ospan-card');
    if (!card) return;

    card.innerHTML = `
      <div class="ospan-phase-label">${t('ospan.rememberLabel')}</div>
      <div class="ospan-letter-display">${letter}</div>
    `;

    safeTimeout(onDone, 1200);
  }

  function showRecallPhase(letterSequence) {
    const card = root.querySelector('#ospan-card');
    if (!card) return;

    const targetSeq = cfg.backwardRecall ? [...letterSequence].reverse() : letterSequence;
    const recalledSeq = [];

    card.innerHTML = `
      <div class="ospan-phase-label">${cfg.backwardRecall ? t('ospan.recallBackLabel') : t('ospan.recallLabel')}</div>
      <div class="ospan-recalled-slots" id="ospan-slots"></div>
      <div class="ospan-letters-grid" id="ospan-letter-btns"></div>
      <div class="ospan-recall-actions">
        <button id="btn-ospan-clear" class="btn btn-secondary" type="button">${t('ospan.clear')}</button>
        <button id="btn-ospan-done" class="btn btn-primary" type="button">${t('ospan.submit')}</button>
      </div>
    `;

    const slotsWrap = card.querySelector('#ospan-slots');
    const btnsWrap = card.querySelector('#ospan-letter-btns');

    function updateSlots() {
      slotsWrap.innerHTML = '';
      for (let i = 0; i < targetSeq.length; i++) {
        const slot = document.createElement('div');
        slot.className = `ospan-slot ${recalledSeq[i] ? 'filled' : ''}`;
        slot.textContent = recalledSeq[i] || '';
        slotsWrap.appendChild(slot);
      }
    }

    GEORGIAN_LETTERS.forEach(char => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'ospan-letter-btn';
      btn.textContent = char;
      btn.onclick = () => {
        if (recalledSeq.length < targetSeq.length) {
          recalledSeq.push(char);
          updateSlots();
        }
      };
      btnsWrap.appendChild(btn);
    });

    const clearBtn = card.querySelector('#btn-ospan-clear');
    clearBtn.onclick = () => {
      recalledSeq.length = 0;
      updateSlots();
    };

    const doneBtn = card.querySelector('#btn-ospan-done');
    doneBtn.onclick = () => {
      doneBtn.disabled = true;
      // Evaluate set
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
        playCorrect();
        tracker.add(1, 1000);
        showFloatingScore(root, `+${Math.round(setAcc * 100)}`, true);
      } else {
        playWrong();
        tracker.add(0, 1000);
      }

      currentSet++;
      if (params.onProgress) params.onProgress(currentSet, totalSets);

      if (currentSet < totalSets) {
        safeTimeout(startSet, 800);
      } else {
        safeTimeout(finishGame, 900);
      }
    };

    updateSlots();
  }

  function finishGame() {
    playComplete();
    triggerConfetti(root);

    const letterRatio = lettersTotal > 0 ? (lettersCorrect / lettersTotal) : 0;
    const mathRatio = mathTotal > 0 ? (mathCorrect / mathTotal) : 1;
    // Penalty if math ignored
    const penalty = mathRatio < 0.85 ? 0.8 : 1.0;
    const correctRatio = Math.max(0, Math.min(1.0, letterRatio * penalty));

    const medianRtMs = calculateMedian(reactionTimes) || 2000;
    const score = computeScore(correctRatio, level, 10);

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
    activeTimeouts.forEach(clearTimeout);
    root.innerHTML = '';
  };
}
