// Game: PASAT (ჯაჭვური ჯამი — Paced Serial Addition Test / Processing Speed & Working Memory)
import { t } from '../i18n.js';
import {
  runCountdown,
  playTone,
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

export const id = 'pasat';
export const domain = 'pasat';

export function defaultParams() {
  return { level: 1, trials: 14 };
}

export function mount(root, params, onFinish) {
  const level = clampLevel(params.level);
  const cfg = getLevelConfig(id, level);
  const totalTrials = params.trials || 14;
  const intervalMs = cfg.intervalMs || 2500;
  const maxDigit = cfg.maxDigit || 9;
  const rule = cfg.rule || 'sum_1back';
  const tracker = new ScoreTracker(100);

  let isCancelled = false;
  let intervalTimer = null;
  let animFrame = null;
  let twoDigitTimer = null;
  let pendingFirstDigit = null;
  let activeTimeouts = [];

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

  root.innerHTML = '';
  const container = document.createElement('div');
  container.className = 'game-workspace pasat-container';

  // HUD bar
  const hudBar = document.createElement('div');
  hudBar.className = 'game-hud-bar';
  hudBar.innerHTML = `
    <div class="game-hud-score">
      <span class="game-hud-score-label">${t('gameplay.score')}</span>
      <span id="pas-hud-score" class="game-hud-score-val">0</span>
    </div>
    <div id="pas-hud-combo" class="game-hud-combo">
      <span>🔥</span>
      <span id="pas-hud-combo-val">1x</span>
    </div>
  `;
  container.appendChild(hudBar);

  const mainInner = document.createElement('div');
  mainInner.className = 'pasat-container';
  mainInner.innerHTML = `
    <div class="pasat-rule-pill" id="pasat-rule-pill"></div>
    <div class="pasat-display-card card" id="pasat-card">
      <div class="pasat-cadence-bar-wrap">
        <div class="pasat-cadence-bar" id="pasat-bar"></div>
      </div>
      <div class="pasat-number" id="pasat-number">—</div>
      <div class="pasat-hint" id="pasat-hint">${t('pasat.first_cue')}</div>
    </div>
    <div class="pasat-keypad" id="pasat-keypad"></div>
    <div class="pasat-status-row" id="pasat-status"></div>
  `;
  container.appendChild(mainInner);
  root.appendChild(container);

  const scoreValEl = hudBar.querySelector('#pas-hud-score');
  const comboEl = hudBar.querySelector('#pas-hud-combo');
  const comboValEl = hudBar.querySelector('#pas-hud-combo-val');
  const keypadEl = mainInner.querySelector('#pasat-keypad');
  const ruleEl = mainInner.querySelector('#pasat-rule-pill');
  const numEl = mainInner.querySelector('#pasat-number');
  const hintEl = mainInner.querySelector('#pasat-hint');
  const statusEl = mainInner.querySelector('#pasat-status');
  const barEl = mainInner.querySelector('#pasat-bar');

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

  // Only render mathematically possible answer buttons
  const minAns = (rule === 'abs_diff' || rule === 'color_cued_op') ? 0 : 2;
  const maxAns = rule === 'abs_diff' ? Math.max(1, maxDigit - 1) : maxDigit * 2;
  for (let i = minAns; i <= maxAns; i++) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'btn btn-secondary pasat-key-btn';
    btn.textContent = `${i}`;
    btn.dataset.val = i;
    btn.addEventListener('click', () => handleInput(i));
    keypadEl.appendChild(btn);
  }

  let stream = [];
  let stepIndex = 0;
  let currentTargetAnswer = null;
  let answeredThisStep = false;
  let correctCount = 0;
  let totalEvaluated = 0;
  const reactionTimes = [];
  let stepStartTime = 0;

  if (rule === 'abs_diff') {
    ruleEl.textContent = t('pasat.rule_diff');
  } else if (rule === 'sum_2back') {
    ruleEl.textContent = t('pasat.rule_2back');
  } else if (rule === 'color_cued_op') {
    ruleEl.textContent = t('pasat.rule_cued');
  } else {
    ruleEl.textContent = t('pasat.rule_sum');
  }

  for (let i = 0; i < totalTrials + 3; i++) {
    let d = Math.floor(Math.random() * maxDigit) + 1;
    if (i > 0 && d === stream[i - 1]) {
      d = (d % maxDigit) + 1;
    }
    stream.push(d);
  }

  function flushPendingKey() {
    if (twoDigitTimer) {
      clearTimeout(twoDigitTimer);
      twoDigitTimer = null;
    }
    if (pendingFirstDigit !== null) {
      const val = parseInt(pendingFirstDigit, 10);
      pendingFirstDigit = null;
      if (val >= minAns && val <= maxAns) {
        handleInput(val);
      }
    }
  }

  function handleKeyDown(e) {
    if (isCancelled || e.repeat || currentTargetAnswer === null || answeredThisStep) return;

    if (e.key === 'Enter' && pendingFirstDigit !== null) {
      e.preventDefault();
      flushPendingKey();
      return;
    }

    if (!/^[0-9]$/.test(e.key)) return;
    e.preventDefault();

    if (pendingFirstDigit !== null) {
      clearTimeout(twoDigitTimer);
      twoDigitTimer = null;
      const combined = parseInt(pendingFirstDigit + e.key, 10);
      pendingFirstDigit = null;
      if (combined >= minAns && combined <= maxAns) {
        handleInput(combined);
      }
      return;
    }

    // Buffer '1' briefly when two-digit answers (10..maxAns) are possible
    if (e.key === '1' && maxAns >= 10) {
      pendingFirstDigit = '1';
      twoDigitTimer = safeTimeout(() => {
        twoDigitTimer = null;
        if (pendingFirstDigit !== null) {
          const single = parseInt(pendingFirstDigit, 10);
          pendingFirstDigit = null;
          if (single >= minAns && single <= maxAns) handleInput(single);
        }
      }, 260);
      return;
    }

    const num = parseInt(e.key, 10);
    if (num >= minAns && num <= maxAns) {
      handleInput(num);
    }
  }
  window.addEventListener('keydown', handleKeyDown);

  function advanceStep() {
    if (isCancelled) return;
    if (twoDigitTimer) {
      clearTimeout(twoDigitTimer);
      twoDigitTimer = null;
      pendingFirstDigit = null;
    }

    // Only penalize un-answered steps when an answer was actually expected
    if (currentTargetAnswer !== null && !answeredThisStep) {
      tracker.registerMiss();
      updateHUD(1);
      playWrong();
    }

    if (totalEvaluated >= totalTrials || stepIndex >= stream.length - 1) {
      finishGame();
      return;
    }

    answeredThisStep = false;
    const currentDigit = stream[stepIndex];
    let currentColor = 'var(--accent)';
    let currentOp = 'add';

    if (rule === 'color_cued_op') {
      currentOp = Math.random() < 0.5 ? 'add' : 'diff';
      currentColor = currentOp === 'add' ? '#10b981' : '#ef4444';
    }

    const opBadge = rule === 'color_cued_op' && stepIndex >= 1
      ? `<span style="font-size:0.55em; vertical-align:middle; margin-inline-start:6px;">${currentOp === 'add' ? '(+)' : '(−)'}</span>`
      : '';
    numEl.innerHTML = `${currentDigit}${opBadge}`;
    numEl.style.color = currentColor;
    numEl.classList.remove('pulse');
    void numEl.offsetWidth;
    numEl.classList.add('pulse');

    playTone(400 + currentDigit * 30, 'sine', 0.06, 0.08);

    if (rule === 'sum_2back') {
      if (stepIndex >= 2) {
        totalEvaluated++;
        currentTargetAnswer = currentDigit + stream[stepIndex - 2];
        hintEl.textContent = t('pasat.sum_with_2back');
      } else {
        currentTargetAnswer = null;
        hintEl.textContent = t('pasat.prep_2back');
      }
    } else if (rule === 'abs_diff') {
      if (stepIndex >= 1) {
        totalEvaluated++;
        currentTargetAnswer = Math.abs(currentDigit - stream[stepIndex - 1]);
        hintEl.textContent = t('pasat.diff_with_prev');
      } else {
        currentTargetAnswer = null;
        hintEl.textContent = t('pasat.first_cue');
      }
    } else if (rule === 'color_cued_op') {
      if (stepIndex >= 1) {
        totalEvaluated++;
        const prevDigit = stream[stepIndex - 1];
        if (currentOp === 'add') {
          currentTargetAnswer = currentDigit + prevDigit;
          hintEl.textContent = t('pasat.op_add');
        } else {
          currentTargetAnswer = Math.abs(currentDigit - prevDigit);
          hintEl.textContent = t('pasat.op_diff');
        }
      } else {
        currentTargetAnswer = null;
        hintEl.textContent = t('pasat.first_cue');
      }
    } else {
      if (stepIndex >= 1) {
        totalEvaluated++;
        currentTargetAnswer = currentDigit + stream[stepIndex - 1];
        hintEl.textContent = t('pasat.sum_with_prev');
      } else {
        currentTargetAnswer = null;
        hintEl.textContent = t('pasat.first_cue');
      }
    }

    if (totalEvaluated > 0) {
      statusEl.textContent = t('common.round', { current: totalEvaluated, total: totalTrials });
      if (params.onProgress) params.onProgress(totalEvaluated, totalTrials);
    } else {
      statusEl.textContent = '...';
    }

    stepStartTime = performance.now();
    stepIndex++;

    const startTime = performance.now();
    if (animFrame) cancelAnimationFrame(animFrame);

    function frame(now) {
      if (isCancelled) return;
      const elapsed = now - startTime;
      const progress = Math.max(0, 1 - (elapsed / intervalMs));
      if (barEl) {
        barEl.style.transform = `scaleX(${progress})`;
      }
      if (elapsed < intervalMs) {
        animFrame = requestAnimationFrame(frame);
      }
    }
    animFrame = requestAnimationFrame(frame);

    if (intervalTimer) clearTimeout(intervalTimer);
    intervalTimer = safeTimeout(() => {
      advanceStep();
    }, intervalMs);
  }

  function handleInput(val) {
    if (isCancelled || answeredThisStep || currentTargetAnswer === null) return;
    answeredThisStep = true;
    if (twoDigitTimer) {
      clearTimeout(twoDigitTimer);
      twoDigitTimer = null;
      pendingFirstDigit = null;
    }

    const rt = performance.now() - stepStartTime;
    reactionTimes.push(rt);

    const isCorrect = val === currentTargetAnswer;
    const keyBtn = keypadEl.querySelector(`.pasat-key-btn[data-val="${val}"]`);

    if (keyBtn) {
      keyBtn.classList.add(isCorrect ? 'btn-correct' : 'btn-wrong');
      safeTimeout(() => {
        keyBtn.classList.remove('btn-correct', 'btn-wrong');
      }, 400);
    }

    if (isCorrect) {
      correctCount++;
      const res = tracker.registerHit(rt, intervalMs);
      updateHUD(res.multiplier);
      playCorrect(res.combo);
      if (res.milestoneReached) playComboMilestone(res.multiplier);
      triggerHaptic('success');
      showFloatingScore(mainInner, `+${res.earned}`, res.multiplier > 1);
    } else {
      tracker.registerMiss();
      updateHUD(1);
      playWrong();
      triggerScreenShake(mainInner);
      triggerHaptic('error');
    }

    if (totalEvaluated >= totalTrials) {
      if (intervalTimer) {
        clearTimeout(intervalTimer);
        intervalTimer = null;
      }
      if (animFrame) cancelAnimationFrame(animFrame);
      safeTimeout(finishGame, 750);
    }
  }

  function finishGame() {
    if (isCancelled) return;
    currentTargetAnswer = null;
    window.removeEventListener('keydown', handleKeyDown);
    if (intervalTimer) clearTimeout(intervalTimer);
    if (animFrame) cancelAnimationFrame(animFrame);
    playComplete();
    triggerConfetti(root);

    const evaluatedCount = Math.max(1, totalEvaluated);
    const correctRatio = evaluatedCount > 0 ? Math.min(1, correctCount / evaluatedCount) : 0;
    const medianRtMs = calculateMedian(reactionTimes);
    const speedBonus = medianRtMs !== null ? Math.max(0, Math.min(20, Math.round((intervalMs - medianRtMs) / 100))) : 0;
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
    advanceStep();
  }, () => isCancelled);

  return function unmount() {
    isCancelled = true;
    window.removeEventListener('keydown', handleKeyDown);
    cancelCountdown();
    if (intervalTimer) clearTimeout(intervalTimer);
    if (twoDigitTimer) clearTimeout(twoDigitTimer);
    if (animFrame) cancelAnimationFrame(animFrame);
    clearAllTimeouts();
    root.innerHTML = '';
  };
}
