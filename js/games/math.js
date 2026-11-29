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
import { clampLevel, getLevelConfig, computeScore } from '../levels.js';

export const id = 'math';
export const domain = 'math';

export function defaultParams() {
  return { level: 1, trials: 14 };
}

export function mount(root, params, onFinish) {
  const level = clampLevel(params.level);
  const cfg = getLevelConfig(id, level);
  const totalTrials = params.trials || 14;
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
  const tracker = new ScoreTracker(120);
  let currentTrial = 0;
  let correctCount = 0;
  const reactionTimes = [];
  let trialStartTime = 0;
  let trialActive = false;
  let currentComparison = null; // 'left', 'equal', 'right'
  let rafId = null;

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

  // Timer bar
  const timerTrack = document.createElement('div');
  timerTrack.className = 'game-timer-track';
  const timerFill = document.createElement('div');
  timerFill.className = 'game-timer-fill';
  timerTrack.appendChild(timerFill);
  container.appendChild(timerTrack);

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
  btnLeft.innerHTML = `<span>${t('gameplay.leftGreater')}</span><span class="btn-shortcut" aria-hidden="true">[1 / ‹]</span>`;

  const btnEqual = document.createElement('button');
  btnEqual.type = 'button';
  btnEqual.className = 'chalkboard-btn';
  btnEqual.dataset.choice = 'equal';
  btnEqual.innerHTML = `<span>${t('gameplay.equal')}</span><span class="btn-shortcut" aria-hidden="true">[2 / Space]</span>`;

  const btnRight = document.createElement('button');
  btnRight.type = 'button';
  btnRight.className = 'chalkboard-btn';
  btnRight.dataset.choice = 'right';
  btnRight.innerHTML = `<span>${t('gameplay.rightGreater')}</span><span class="btn-shortcut" aria-hidden="true">[3 / ›]</span>`;

  actionsGrid.appendChild(btnLeft);
  actionsGrid.appendChild(btnEqual);
  actionsGrid.appendChild(btnRight);
  container.appendChild(actionsGrid);

  root.appendChild(container);

  btnLeft.addEventListener('click', () => handleChoice('left', btnLeft));
  btnEqual.addEventListener('click', () => handleChoice('equal', btnEqual));
  btnRight.addEventListener('click', () => handleChoice('right', btnRight));

  function stopTimer() {
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
  }

  function notifyProgress() {
    if (params.onProgress) {
      params.onProgress(currentTrial + 1, totalTrials);
    }
  }

  function generateExpression() {
    const ops = cfg.ops || ['add_sub_2d'];
    const chosenOp = ops[Math.floor(Math.random() * ops.length)];

    switch (chosenOp) {
      case 'add_sub_2d': {
        const isAdd = Math.random() < 0.5;
        if (isAdd) {
          const a = Math.floor(Math.random() * 25) + 6;
          const b = Math.floor(Math.random() * 20) + 4;
          return { text: `${a} + ${b}`, val: a + b };
        } else {
          const a = Math.floor(Math.random() * 30) + 15;
          const b = Math.floor(Math.random() * (a - 4)) + 3;
          return { text: `${a} − ${b}`, val: a - b };
        }
      }

      case 'mult_add_60': {
        const isMult = Math.random() < 0.6;
        if (isMult) {
          const a = Math.floor(Math.random() * 8) + 3;
          const b = Math.floor(Math.random() * 8) + 3;
          return { text: `${a} × ${b}`, val: a * b };
        } else {
          const a = Math.floor(Math.random() * 35) + 12;
          const b = Math.floor(Math.random() * 25) + 8;
          return { text: `${a} + ${b}`, val: a + b };
        }
      }

      case 'div_lin_comb': {
        const isDiv = Math.random() < 0.45;
        if (isDiv) {
          const divisor = Math.floor(Math.random() * 7) + 3;
          const quotient = Math.floor(Math.random() * 9) + 4;
          const dividend = divisor * quotient;
          return { text: `${dividend} ÷ ${divisor}`, val: quotient };
        } else {
          const a = Math.floor(Math.random() * 7) + 3;
          const b = Math.floor(Math.random() * 6) + 3;
          const c = Math.floor(Math.random() * 14) + 2;
          return { text: `${a} × ${b} + ${c}`, val: a * b + c };
        }
      }

      case 'distributive': {
        const a = Math.floor(Math.random() * 6) + 3;
        const b = Math.floor(Math.random() * 7) + 3;
        const c = Math.floor(Math.random() * 4) + 2;
        if (Math.random() < 0.5) {
          return { text: `${a} × (${b} + ${c})`, val: a * (b + c) };
        } else {
          return { text: `${a} × (${b + c} − ${c})`, val: a * b };
        }
      }

      case 'three_step': {
        const variant = Math.floor(Math.random() * 3);
        if (variant === 0) {
          const a = Math.floor(Math.random() * 8) + 3;
          const b = Math.floor(Math.random() * 6) + 3;
          const c = Math.floor(Math.random() * 7) + 2;
          const d = Math.floor(Math.random() * 5) + 2;
          return { text: `${a}×${b} − ${c}×${d}`, val: a * b - c * d };
        } else if (variant === 1) {
          const a = Math.floor(Math.random() * 5) + 2;
          const b = Math.floor(Math.random() * 5) + 2;
          const c = Math.floor(Math.random() * 6) + 2;
          const d = Math.floor(Math.random() * 12) + 4;
          return { text: `(${a}+${b})×${c} − ${d}`, val: (a + b) * c - d };
        } else {
          const a = Math.floor(Math.random() * 15) + 5;
          const b = Math.floor(Math.random() * 5) + 3;
          const c = Math.floor(Math.random() * 5) + 3;
          return { text: `${a} − ${b}×${c}`, val: a - b * c };
        }
      }

      case 'fractions_pct_powers': {
        const variant = Math.floor(Math.random() * 3);
        if (variant === 0) {
          const multChoice = Math.random() < 0.5 ? 2 : 4;
          if (multChoice === 2) {
            const base = (Math.floor(Math.random() * 18) + 6) * 2;
            return { text: `½ × ${base}`, val: base / 2 };
          } else {
            const base = (Math.floor(Math.random() * 10) + 4) * 4;
            const numerator = Math.random() < 0.5 ? 1 : 3;
            return { text: `${numerator === 1 ? '¼' : '¾'} × ${base}`, val: (base / 4) * numerator };
          }
        } else if (variant === 1) {
          const pctChoice = Math.random() < 0.4 ? 50 : (Math.random() < 0.5 ? 25 : 10);
          if (pctChoice === 50) {
            const n = (Math.floor(Math.random() * 15) + 5) * 2;
            return { text: `50% × ${n}`, val: n / 2 };
          } else if (pctChoice === 25) {
            const n = (Math.floor(Math.random() * 12) + 3) * 4;
            return { text: `25% × ${n}`, val: n / 4 };
          } else {
            const n = (Math.floor(Math.random() * 10) + 3) * 10;
            return { text: `10% × ${n}`, val: n / 10 };
          }
        } else {
          const n = Math.floor(Math.random() * 7) + 3;
          const k = Math.floor(Math.random() * 16) + 2;
          const isAdd = Math.random() < 0.6;
          if (isAdd) {
            return { text: `${n}² + ${k}`, val: n * n + k };
          } else {
            const sub = Math.min(k, n * n - 1);
            return { text: `${n}² − ${sub}`, val: n * n - sub };
          }
        }
      }

      default: {
        const a = Math.floor(Math.random() * 20) + 5;
        const b = Math.floor(Math.random() * 15) + 3;
        return { text: `${a} + ${b}`, val: a + b };
      }
    }
  }

  function buildExpressionForTarget(targetVal) {
    // Prefer two-term non-trivial expression on higher levels
    const multDiv = Math.floor(Math.random() * 4) + 2;
    if (level >= 6 && targetVal > 8 && Math.random() < 0.5) {
      const remainder = targetVal % multDiv;
      const base = (targetVal - remainder) / multDiv;
      if (base >= 2) {
        return remainder === 0
          ? { text: `${base} × ${multDiv}`, val: targetVal }
          : { text: `${base} × ${multDiv} + ${remainder}`, val: targetVal };
      }
    }
    const minPart = Math.max(2, Math.floor(Math.abs(targetVal) * 0.25));
    const maxPart = Math.max(minPart + 2, Math.abs(targetVal) - 2);
    const part = Math.floor(Math.random() * (maxPart - minPart + 1)) + minPart;
    const diff = targetVal - part;
    if (diff === 0) {
      const offset = Math.floor(Math.random() * 6) + 3;
      return { text: `${targetVal + offset} − ${offset}`, val: targetVal };
    }
    const text = diff < 0 ? `${part} − ${Math.abs(diff)}` : `${part} + ${diff}`;
    return { text, val: targetVal };
  }

  function generateTrial() {
    let left = generateExpression();
    let right = generateExpression();

    const diffMin = cfg.diffMin ?? 0;
    const diffMax = cfg.diffMax ?? 20;
    const forceEqual = Math.random() < 0.22;

    if (forceEqual) {
      right = level < 3 && Math.random() < 0.4
        ? { text: `${left.val}`, val: left.val }
        : buildExpressionForTarget(left.val);
    } else {
      // Respect cfg.diffMin / cfg.diffMax closely
      let bestRight = right;
      let bestDist = Infinity;
      let matched = false;
      for (let attempt = 0; attempt < 18; attempt++) {
        const candidate = attempt === 0 ? right : generateExpression();
        const absDiff = Math.abs(left.val - candidate.val);
        if (absDiff >= Math.max(1, diffMin) && absDiff <= diffMax) {
          right = candidate;
          matched = true;
          break;
        }
        const err = absDiff < Math.max(1, diffMin)
          ? (Math.max(1, diffMin) - absDiff)
          : (absDiff - diffMax);
        if (err < bestDist) {
          bestDist = err;
          bestRight = candidate;
        }
      }
      if (!matched) {
        const lo = Math.max(1, diffMin);
        const hi = Math.max(lo, diffMax);
        const delta = lo + Math.floor(Math.random() * (hi - lo + 1));
        const sign = Math.random() < 0.5 ? 1 : -1;
        right = bestDist <= 2 ? bestRight : buildExpressionForTarget(left.val + sign * delta);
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
    timerFill.style.width = '100%';

    stopTimer();
    const tick = () => {
      if (!trialActive || isCancelled) return;
      const elapsed = performance.now() - trialStartTime;
      const rem = Math.max(0, 1 - (elapsed / trialLimitMs));
      timerFill.style.width = `${(rem * 100).toFixed(1)}%`;
      if (elapsed >= trialLimitMs) {
        handleTimeout();
      } else {
        rafId = requestAnimationFrame(tick);
      }
    };
    rafId = requestAnimationFrame(tick);
  }

  function handleTimeout() {
    if (!trialActive || isCancelled) return;
    trialActive = false;
    stopTimer();
    tracker.registerMiss();
    updateHUD(1);
    playWrong();
    triggerHaptic('error');
    triggerScreenShake(container);
    safeTimeout(nextTrial, 400);
  }

  function handleChoice(chosen, btn) {
    if (!trialActive || isCancelled) return;
    trialActive = false;
    stopTimer();

    const rt = performance.now() - trialStartTime;
    const isCorrect = chosen === currentComparison;

    if (isCorrect) {
      correctCount++;
      reactionTimes.push(rt);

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
      tracker.registerMiss();
      updateHUD(1);
      playWrong();
      triggerHaptic('error');
      triggerScreenShake(container);

      if (btn) btn.classList.add('choice-wrong');

      const correctBtn = currentComparison === 'left' ? btnLeft : (currentComparison === 'right' ? btnRight : btnEqual);
      if (correctBtn) correctBtn.classList.add('choice-hint');
    }

    safeTimeout(nextTrial, 400);
  }

  function onKeyDown(e) {
    if (!trialActive || isCancelled || e.repeat) return;
    if (e.key === '1' || e.key === 'ArrowLeft') {
      e.preventDefault();
      handleChoice('left', btnLeft);
    } else if (e.key === '2' || e.key === ' ' || e.key === 'ArrowDown') {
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
    if (isCancelled) return;
    trialActive = false;
    stopTimer();
    window.removeEventListener('keydown', onKeyDown);
    playComplete();
    triggerConfetti(root);

    const correctRatio = totalTrials > 0 ? (correctCount / totalTrials) : 0;
    const medianRtMs = calculateMedian(reactionTimes);
    const speedBonus = medianRtMs !== null ? Math.max(0, Math.min(20, Math.round((2000 - medianRtMs) / 40))) : 0;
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
    stopTimer();
    clearAllTimeouts();
    window.removeEventListener('keydown', onKeyDown);
    root.innerHTML = '';
  };
}
