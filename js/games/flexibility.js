// Game: Flexibility (მოქნილობა — Mind Shift / Task Switching)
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
  triggerConfetti,
  shuffleArray
} from './base.js';
import { clampLevel, getLevelConfig, computeScore } from '../levels.js';

export const id = 'flexibility';
export const domain = 'flexibility';

export function defaultParams() {
  return { level: 1, trials: 16 };
}

const SHAPES = ['circle', 'square', 'triangle', 'star'];
const COLORS = ['red', 'blue', 'green', 'yellow'];
const COUNTS = [1, 2, 3];

const COLOR_HEX = {
  red: '#ff3b30',
  blue: '#0a84ff',
  green: '#34c759',
  yellow: '#ffd60a'
};

function getShapeInnerSVG(shape, hex) {
  if (shape === 'circle') {
    return `<circle cx="40" cy="40" r="32" fill="${hex}" />`;
  } else if (shape === 'square') {
    return `<rect x="12" y="12" width="56" height="56" rx="8" fill="${hex}" />`;
  } else if (shape === 'triangle') {
    return `<polygon points="40,12 70,68 10,68" fill="${hex}" />`;
  } else if (shape === 'star') {
    return `<polygon points="40,8 49,29 72,30 53,44 60,67 40,53 20,67 27,44 8,30 31,29" fill="${hex}" />`;
  }
  return '';
}

function getStimulusSVG(shape, color, count = 1, size = 80) {
  const hex = COLOR_HEX[color] || '#0a84ff';
  const inner = getShapeInnerSVG(shape, hex);

  if (count === 1) {
    return `
      <svg class="stimulus-shape-svg" viewBox="0 0 80 80" width="${size}" height="${size}" aria-hidden="true">
        ${inner}
      </svg>
    `;
  } else if (count === 2) {
    const s2 = Math.round(size * 0.65);
    return `
      <div style="display:flex; gap:6px; align-items:center; justify-content:center;" aria-hidden="true">
        <svg viewBox="0 0 80 80" width="${s2}" height="${s2}" aria-hidden="true">${inner}</svg>
        <svg viewBox="0 0 80 80" width="${s2}" height="${s2}" aria-hidden="true">${inner}</svg>
      </div>
    `;
  } else {
    const s3 = Math.round(size * 0.52);
    return `
      <div style="display:flex; flex-direction:column; align-items:center; gap:2px;" aria-hidden="true">
        <svg viewBox="0 0 80 80" width="${s3}" height="${s3}" aria-hidden="true">${inner}</svg>
        <div style="display:flex; gap:4px;">
          <svg viewBox="0 0 80 80" width="${s3}" height="${s3}" aria-hidden="true">${inner}</svg>
          <svg viewBox="0 0 80 80" width="${s3}" height="${s3}" aria-hidden="true">${inner}</svg>
        </div>
      </div>
    `;
  }
}

export function mount(root, params, onFinish) {
  const level = clampLevel(params.level);
  const cfg = getLevelConfig(id, level);
  const totalTrials = params.trials || 16;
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
  const numChoices = cfg.choices || 4;
  const allowedRules = cfg.rules || ['shape', 'color'];
  const hasCountRule = allowedRules.includes('count');
  const isCued = cfg.cued !== false;
  const switchProb = cfg.switchProb || 0.35;

  const tracker = new ScoreTracker(110);
  let currentTrial = 0;
  let correctCount = 0;
  let forgivenSwitchProbes = 0;
  const reactionTimes = [];
  let trialStartTime = 0;
  let trialActive = false;

  let currentRule = allowedRules[0];
  let ruleStreak = 0;
  let justSwitched = false;
  let errorsOnCurrentRule = 0;
  let currentCorrectIndex = -1;
  let currentButtons = [];
  let timerInterval = null;

  // Setup DOM
  root.innerHTML = '';
  const container = document.createElement('div');
  container.className = 'game-workspace flexibility-game';

  // HUD bar
  const hudBar = document.createElement('div');
  hudBar.className = 'game-hud-bar';
  hudBar.innerHTML = `
    <div class="game-hud-score">
      <span class="game-hud-score-label">${t('gameplay.score')}</span>
      <span id="flx-hud-score" class="game-hud-score-val">0</span>
    </div>
    <div id="flx-hud-combo" class="game-hud-combo">
      <span>🔥</span>
      <span id="flx-hud-combo-val">1x</span>
    </div>
  `;
  container.appendChild(hudBar);

  const scoreValEl = hudBar.querySelector('#flx-hud-score');
  const comboEl = hudBar.querySelector('#flx-hud-combo');
  const comboValEl = hudBar.querySelector('#flx-hud-combo-val');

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

  // Rule Banner
  const ruleBanner = document.createElement('div');
  ruleBanner.className = 'rule-banner';
  container.appendChild(ruleBanner);

  // Timer bar
  const timerTrack = document.createElement('div');
  timerTrack.className = 'game-timer-track';
  const timerFill = document.createElement('div');
  timerFill.className = 'game-timer-fill';
  timerTrack.appendChild(timerFill);
  container.appendChild(timerTrack);

  // Stimulus Card
  const stimulusCard = document.createElement('div');
  stimulusCard.className = 'stimulus-card-box';
  container.appendChild(stimulusCard);

  // Choice Options Grid
  const choiceGrid = document.createElement('div');
  choiceGrid.className = 'flex-choice-grid';
  container.appendChild(choiceGrid);

  root.appendChild(container);

  function notifyProgress() {
    if (params.onProgress) {
      params.onProgress(currentTrial + 1, totalTrials);
    }
  }

  function pickOther(arr, currentVal) {
    const rest = arr.filter(item => item !== currentVal);
    return rest[Math.floor(Math.random() * rest.length)];
  }

  function generateTrial() {
    ruleStreak++;
    justSwitched = false;
    const minStreak = isCued ? 2 : 4;
    const shouldSwitch = (ruleStreak >= minStreak && Math.random() < switchProb) || ruleStreak >= 6;

    if (shouldSwitch) {
      const otherRules = allowedRules.filter(r => r !== currentRule);
      currentRule = otherRules[Math.floor(Math.random() * otherRules.length)];
      ruleStreak = 1;
      errorsOnCurrentRule = 0;
      justSwitched = true;
    }

    const targetShape = SHAPES[Math.floor(Math.random() * SHAPES.length)];
    const targetColor = COLORS[Math.floor(Math.random() * COLORS.length)];
    const targetCount = hasCountRule ? COUNTS[Math.floor(Math.random() * COUNTS.length)] : 1;

    const choices = [];

    // Correct choice: matches target on currentRule, differs on all other attributes
    choices.push({
      shape: currentRule === 'shape' ? targetShape : pickOther(SHAPES, targetShape),
      color: currentRule === 'color' ? targetColor : pickOther(COLORS, targetColor),
      count: currentRule === 'count' ? targetCount : (hasCountRule ? pickOther(COUNTS, targetCount) : 1),
      isCorrect: true
    });

    // Distractor choices: must NOT match target on currentRule
    while (choices.length < numChoices) {
      const s = currentRule === 'shape' ? pickOther(SHAPES, targetShape) : SHAPES[Math.floor(Math.random() * SHAPES.length)];
      const c = currentRule === 'color' ? pickOther(COLORS, targetColor) : COLORS[Math.floor(Math.random() * COLORS.length)];
      const cnt = currentRule === 'count' ? pickOther(COUNTS, targetCount) : (hasCountRule ? COUNTS[Math.floor(Math.random() * COUNTS.length)] : 1);

      const duplicate = choices.some(ch => ch.shape === s && ch.color === c && ch.count === cnt);
      if (!duplicate) {
        choices.push({ shape: s, color: c, count: cnt, isCorrect: false });
      }
    }

    return {
      rule: currentRule,
      stimulus: { shape: targetShape, color: targetColor, count: targetCount },
      choices: shuffleArray(choices)
    };
  }

  function renderTrial(trialData) {
    currentButtons = [];

    if (isCued) {
      ruleBanner.className = `rule-banner rule-${trialData.rule}`;
      let icon = '🎨';
      let label = t('gameplay.flexRuleColor');
      if (trialData.rule === 'shape') {
        icon = '🔷';
        label = t('gameplay.flexRuleShape');
      } else if (trialData.rule === 'count') {
        icon = '🔢';
        label = t('gameplay.flexRuleCount');
      }
      ruleBanner.innerHTML = `<span>${icon}</span> <span>${label}</span>`;
    } else {
      ruleBanner.className = 'rule-banner rule-uncued';
      if (errorsOnCurrentRule >= 1) {
        ruleBanner.innerHTML = `<span>❓</span> <span>${t('gameplay.flexRuleChanged')}</span>`;
      } else {
        ruleBanner.innerHTML = `<span>❓</span> <span>${t('gameplay.flexRuleUncued')}</span>`;
      }
    }

    stimulusCard.innerHTML = getStimulusSVG(
      trialData.stimulus.shape,
      trialData.stimulus.color,
      trialData.stimulus.count,
      110
    );

    choiceGrid.innerHTML = '';
    trialData.choices.forEach((choice, idx) => {
      if (choice.isCorrect) currentCorrectIndex = idx;

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'flex-choice-btn';
      btn.dataset.index = idx;
      btn.dataset.correct = choice.isCorrect ? 'true' : 'false';
      const colorLabel = t(`colors.${choice.color}`) || choice.color;
      btn.setAttribute('aria-label', `${colorLabel} ${choice.shape} ${choice.count} (${idx + 1})`);

      btn.innerHTML = `
        <span class="key-hint" aria-hidden="true">${idx + 1}</span>
        ${getStimulusSVG(choice.shape, choice.color, choice.count, 60)}
      `;

      btn.addEventListener('click', () => handleChoice(choice.isCorrect, btn));
      choiceGrid.appendChild(btn);
      currentButtons.push(btn);
    });

    trialStartTime = performance.now();
    trialActive = true;
    timerFill.style.width = '100%';

    clearInterval(timerInterval);
    const startMs = performance.now();
    timerInterval = setInterval(() => {
      if (!trialActive || isCancelled) {
        clearInterval(timerInterval);
        return;
      }
      const elapsed = performance.now() - startMs;
      const rem = Math.max(0, 1 - (elapsed / trialLimitMs));
      timerFill.style.width = `${(rem * 100).toFixed(1)}%`;
      if (elapsed >= trialLimitMs) {
        clearInterval(timerInterval);
        handleTimeout();
      }
    }, 25);
  }

  function handleTimeout() {
    if (!trialActive || isCancelled) return;
    trialActive = false;
    clearInterval(timerInterval);
    errorsOnCurrentRule++;
    const res = tracker.registerMiss();
    updateHUD(res.multiplier);
    playWrong();
    triggerHaptic('error');
    triggerScreenShake(container);
    const correctBtn = currentButtons[currentCorrectIndex];
    if (correctBtn) correctBtn.classList.add('choice-hint');
    safeTimeout(nextTrial, 400);
  }

  function handleChoice(isCorrect, btn) {
    if (!trialActive || isCancelled) return;
    trialActive = false;
    clearInterval(timerInterval);

    const rt = performance.now() - trialStartTime;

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
      errorsOnCurrentRule++;
      // Fair grace for first uncued rule-switch probe (natural discovery cost in WCST)
      const isUncuedProbe = !isCued && justSwitched && errorsOnCurrentRule === 1;
      if (isUncuedProbe) {
        forgivenSwitchProbes++;
        ruleBanner.innerHTML = `<span>💡</span> <span>${t('gameplay.flexRuleChanged')}</span>`;
      } else {
        const res = tracker.registerMiss();
        updateHUD(res.multiplier);
      }
      playWrong();
      triggerHaptic('error');
      triggerScreenShake(container);

      if (btn) btn.classList.add('choice-wrong');
      const correctBtn = currentButtons[currentCorrectIndex];
      if (correctBtn) correctBtn.classList.add('choice-hint');
    }

    safeTimeout(nextTrial, 360);
  }

  function onKeyDown(e) {
    if (!trialActive || isCancelled || e.repeat) return;
    const keyNum = parseInt(e.key, 10);
    if (keyNum >= 1 && keyNum <= numChoices) {
      e.preventDefault();
      const btn = currentButtons[keyNum - 1];
      if (btn) {
        handleChoice(btn.dataset.correct === 'true', btn);
      }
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
    clearInterval(timerInterval);
    window.removeEventListener('keydown', onKeyDown);
    playComplete();
    triggerConfetti(root);

    const scoredTrials = correctCount > 0 ? Math.max(1, totalTrials - forgivenSwitchProbes) : totalTrials;
    const correctRatio = scoredTrials > 0 ? Math.min(1, correctCount / scoredTrials) : 0;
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
    clearInterval(timerInterval);
    clearAllTimeouts();
    window.removeEventListener('keydown', onKeyDown);
    root.innerHTML = '';
  };
}
