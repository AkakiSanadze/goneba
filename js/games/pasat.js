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
    <div class="pasat-container">
      <div class="pasat-rule-pill" id="pasat-rule-pill"></div>
      
      <div class="pasat-display-card card" id="pasat-card">
        <div class="pasat-cadence-bar-wrap">
          <div class="pasat-cadence-bar" id="pasat-bar"></div>
        </div>
        <div class="pasat-number" id="pasat-number">—</div>
        <div class="pasat-hint" id="pasat-hint">${t('pasat.first_cue') || 'დაიმახსოვრე პირველი ციფრი'}</div>
      </div>

      <div class="pasat-keypad" id="pasat-keypad"></div>

      <div class="pasat-status-row" id="pasat-status"></div>
    </div>
  `;

  const keypadEl = root.querySelector('#pasat-keypad');
  const maxAns = (rule === 'abs_diff') ? 9 : 18;
  const keys = [];
  for (let i = 0; i <= maxAns; i++) {
    keys.push(i);
  }

  keys.forEach(k => {
    const btn = document.createElement('button');
    btn.className = 'btn btn-secondary pasat-key-btn';
    btn.textContent = k;
    btn.dataset.val = k;
    btn.addEventListener('click', () => handleInput(k));
    keypadEl.appendChild(btn);
  });

  function handleKeyDown(e) {
    if (isCancelled) return;
    const num = parseInt(e.key, 10);
    if (!isNaN(num) && num >= 0 && num <= maxAns) {
      handleInput(num);
    }
  }
  window.addEventListener('keydown', handleKeyDown);

  let stream = [];
  let stepIndex = 0;
  let currentTargetAnswer = null;
  let answeredThisStep = false;
  let correctCount = 0;
  let totalEvaluated = 0;
  let reactionTimes = [];
  let stepStartTime = 0;

  const ruleEl = root.querySelector('#pasat-rule-pill');
  if (rule === 'abs_diff') {
    ruleEl.textContent = t('pasat.rule_diff') || 'წესი: სხვაობა (|მიმდინარე − წინა|)';
  } else if (rule === 'sum_2back') {
    ruleEl.textContent = t('pasat.rule_2back') || 'წესი: 2 ნაბიჯით წინა ციფრთან შეკრება';
  } else if (rule === 'color_cued_op') {
    ruleEl.textContent = t('pasat.rule_cued') || 'მწვანე = ჯამი (+) | წითელი = სხვაობა (−)';
  } else {
    ruleEl.textContent = t('pasat.rule_sum') || 'წესი: მიმდინარე + წინა ციფრი';
  }

  for (let i = 0; i < totalTrials + 3; i++) {
    let d = Math.floor(Math.random() * maxDigit) + 1;
    if (i > 0 && d === stream[i - 1]) {
      d = (d % maxDigit) + 1;
    }
    stream.push(d);
  }

  function advanceStep() {
    if (isCancelled) return;
    if (totalEvaluated >= totalTrials || stepIndex >= stream.length - 1) {
      finishGame();
      return;
    }

    const numEl = root.querySelector('#pasat-number');
    const hintEl = root.querySelector('#pasat-hint');
    const statusEl = root.querySelector('#pasat-status');
    const barEl = root.querySelector('#pasat-bar');

    if (!numEl || !hintEl) return;

    if (stepIndex >= (rule === 'sum_2back' ? 2 : 1) && !answeredThisStep) {
      tracker.addFailure();
      playWrong();
    }

    answeredThisStep = false;
    const currentDigit = stream[stepIndex];
    let currentColor = 'var(--accent)';
    let currentOp = 'add';

    if (rule === 'color_cued_op') {
      currentOp = (Math.random() < 0.5) ? 'add' : 'diff';
      currentColor = (currentOp === 'add') ? '#10b981' : '#ef4444';
    }

    numEl.textContent = currentDigit;
    numEl.style.color = currentColor;
    numEl.classList.remove('pulse');
    void numEl.offsetWidth;
    numEl.classList.add('pulse');

    playTone(400 + currentDigit * 30, 'sine', 0.06, 0.08);

    if (rule === 'sum_2back') {
      if (stepIndex >= 2) {
        totalEvaluated++;
        const prevDigit = stream[stepIndex - 2];
        currentTargetAnswer = currentDigit + prevDigit;
        hintEl.textContent = `${t('pasat.sum_with_2back') || 'შეაჯამე 2 ნაბიჯით წინასთან'} (${prevDigit})`;
      } else {
        currentTargetAnswer = null;
        hintEl.textContent = t('pasat.prep_2back') || `დაიმახსოვრე (#${stepIndex + 1})`;
      }
    } else if (rule === 'abs_diff') {
      if (stepIndex >= 1) {
        totalEvaluated++;
        const prevDigit = stream[stepIndex - 1];
        currentTargetAnswer = Math.abs(currentDigit - prevDigit);
        hintEl.textContent = `${t('pasat.diff_with_prev') || 'სხვაობა წინასთან'} (|${currentDigit} - ${prevDigit}|)`;
      } else {
        currentTargetAnswer = null;
        hintEl.textContent = t('pasat.first_cue') || 'დაიმახსოვრე პირველი ციფრი';
      }
    } else if (rule === 'color_cued_op') {
      if (stepIndex >= 1) {
        totalEvaluated++;
        const prevDigit = stream[stepIndex - 1];
        if (currentOp === 'add') {
          currentTargetAnswer = currentDigit + prevDigit;
          hintEl.textContent = `${t('pasat.op_add') || 'შეკრება'} (+ ${prevDigit})`;
        } else {
          currentTargetAnswer = Math.abs(currentDigit - prevDigit);
          hintEl.textContent = `${t('pasat.op_diff') || 'სხვაობა'} (– ${prevDigit})`;
        }
      } else {
        currentTargetAnswer = null;
        hintEl.textContent = t('pasat.first_cue') || 'დაიმახსოვრე პირველი ციფრი';
      }
    } else {
      if (stepIndex >= 1) {
        totalEvaluated++;
        const prevDigit = stream[stepIndex - 1];
        currentTargetAnswer = currentDigit + prevDigit;
        hintEl.textContent = `${t('pasat.sum_with_prev') || 'შეაჯამე წინასთან'} (+ ${prevDigit})`;
      } else {
        currentTargetAnswer = null;
        hintEl.textContent = t('pasat.first_cue') || 'დაიმახსოვრე პირველი ციფრი';
      }
    }

    if (totalEvaluated > 0) {
      statusEl.textContent = `${t('common.round') || 'რაუნდი'} ${totalEvaluated} / ${totalTrials}`;
      if (params.onProgress) params.onProgress(totalEvaluated, totalTrials);
    } else {
      statusEl.textContent = '...';
    }

    stepStartTime = Date.now();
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
    const rt = Date.now() - stepStartTime;
    reactionTimes.push(rt);

    const isCorrect = (val === currentTargetAnswer);
    const keyBtn = root.querySelector(`.pasat-key-btn[data-val="${val}"]`);

    if (keyBtn) {
      keyBtn.classList.add(isCorrect ? 'btn-correct' : 'btn-wrong');
      safeTimeout(() => {
        keyBtn.classList.remove('btn-correct', 'btn-wrong');
      }, 400);
    }

    if (isCorrect) {
      correctCount++;
      const pts = tracker.addSuccess(rt);
      playCorrect(tracker.combo);
      if (tracker.combo % 3 === 0) playComboMilestone(tracker.combo);
      triggerHaptic('success');
      showFloatingScore(root, `+${pts}`, true);
    } else {
      tracker.addFailure();
      playWrong();
      triggerScreenShake(root);
      triggerHaptic('error');
    }

    if (totalEvaluated >= totalTrials) {
      if (intervalTimer) clearTimeout(intervalTimer);
      if (animFrame) cancelAnimationFrame(animFrame);
      safeTimeout(finishGame, 800);
    }
  }

  function finishGame() {
    window.removeEventListener('keydown', handleKeyDown);
    if (animFrame) cancelAnimationFrame(animFrame);
    playComplete();
    triggerConfetti(root);

    const evaluatedCount = Math.max(1, totalEvaluated);
    const correctRatio = evaluatedCount > 0 ? (correctCount / evaluatedCount) : 0;
    const medianRtMs = calculateMedian(reactionTimes) || 1200;
    const speedBonus = Math.max(0, Math.min(20, Math.round((intervalMs - medianRtMs) / 100)));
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
    if (animFrame) cancelAnimationFrame(animFrame);
    activeTimeouts.forEach(clearTimeout);
    root.innerHTML = '';
  };
}
