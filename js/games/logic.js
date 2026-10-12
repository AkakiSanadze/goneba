// Game: Logic (ლოგიკა — Number Series)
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

export const id = 'logic';
export const domain = 'logic';

export function defaultParams() {
  return { level: 1, trials: 10 };
}

export function mount(root, params, onFinish) {
  const level = clampLevel(params.level);
  const cfg = getLevelConfig(id, level);
  const totalPuzzles = params.trials || 10;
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

  const tracker = new ScoreTracker(130);
  let currentPuzzleIndex = 0;
  let correctCount = 0;
  const reactionTimes = [];
  let puzzleStartTime = 0;
  let puzzleActive = false;
  let currentTargetNumber = 0;
  let currentButtons = [];

  // Setup DOM container
  root.innerHTML = '';
  const container = document.createElement('div');
  container.className = 'game-workspace logic-game';

  // In-Game Arcade HUD bar
  const hudBar = document.createElement('div');
  hudBar.className = 'game-hud-bar';
  hudBar.innerHTML = `
    <div class="game-hud-score">
      <span class="game-hud-score-label">${t('gameplay.score')}</span>
      <span id="log-hud-score" class="game-hud-score-val">0</span>
    </div>
    <div id="log-hud-combo" class="game-hud-combo">
      <span>🔥</span>
      <span id="log-hud-combo-val">1x</span>
    </div>
  `;
  container.appendChild(hudBar);

  const scoreValEl = hudBar.querySelector('#log-hud-score');
  const comboEl = hudBar.querySelector('#log-hud-combo');
  const comboValEl = hudBar.querySelector('#log-hud-combo-val');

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

  // Instructions
  const promptEl = document.createElement('div');
  promptEl.className = 'game-instruction-banner';
  promptEl.textContent = t('gameplay.logicPrompt');
  container.appendChild(promptEl);

  // Sequence display
  const sequenceEl = document.createElement('div');
  sequenceEl.className = 'logic-sequence-row';
  sequenceEl.setAttribute('role', 'region');
  sequenceEl.setAttribute('aria-label', t('gameplay.logicPrompt'));
  container.appendChild(sequenceEl);

  // Options grid (4 or 5 choices)
  const optionsGrid = document.createElement('div');
  optionsGrid.className = `logic-options-grid ${cfg.choices === 5 ? 'choices-5' : ''}`;
  container.appendChild(optionsGrid);

  root.appendChild(container);

  function notifyProgress() {
    if (params.onProgress) {
      params.onProgress(currentPuzzleIndex + 1, totalPuzzles);
    }
  }

  function generatePuzzle() {
    const modes = cfg.modes || ['arith'];
    const chosenMode = modes[Math.floor(Math.random() * modes.length)];
    const termsCount = cfg.terms || 4;

    let fullSeries = [];
    let stepForDistractor = 2;

    switch (chosenMode) {
      case 'arith': {
        const step = Math.floor(Math.random() * 7) + 2;
        stepForDistractor = step;
        const start = Math.floor(Math.random() * 20) + 1;
        for (let i = 0; i <= termsCount; i++) {
          fullSeries.push(start + i * step);
        }
        break;
      }

      case 'arith_neg': {
        const sign = Math.random() < 0.5 ? -1 : 1;
        const step = sign * (Math.floor(Math.random() * 7) + 2);
        stepForDistractor = Math.abs(step);
        const start = sign < 0 ? (Math.floor(Math.random() * 25) + 30) : (Math.floor(Math.random() * 15) + 1);
        for (let i = 0; i <= termsCount; i++) {
          fullSeries.push(start + i * step);
        }
        break;
      }

      case 'geometric': {
        const mult = Math.random() < 0.7 ? 2 : 3;
        stepForDistractor = mult;
        const start = Math.floor(Math.random() * 3) + 1;
        let curr = start;
        for (let i = 0; i <= termsCount; i++) {
          fullSeries.push(curr);
          curr *= mult;
        }
        break;
      }

      case 'alternating': {
        const add = Math.floor(Math.random() * 5) + 3;
        const sub = Math.floor(Math.random() * 3) + 1;
        stepForDistractor = add;
        let curr = Math.floor(Math.random() * 15) + 10;
        for (let i = 0; i <= termsCount; i++) {
          fullSeries.push(curr);
          if (i % 2 === 0) curr += add;
          else curr -= sub;
        }
        break;
      }

      case 'fibonacci': {
        const a = Math.floor(Math.random() * 3) + 1;
        const b = Math.floor(Math.random() * 3) + 1;
        fullSeries = [a, b];
        for (let i = 2; i <= termsCount; i++) {
          fullSeries.push(fullSeries[i - 1] + fullSeries[i - 2]);
        }
        stepForDistractor = fullSeries[fullSeries.length - 2];
        break;
      }

      case 'secondDiff': {
        const start = Math.floor(Math.random() * 8) + 1;
        const diffStart = Math.floor(Math.random() * 3) + 1;
        stepForDistractor = diffStart;
        let curr = start;
        let diff = diffStart;
        for (let i = 0; i <= termsCount; i++) {
          fullSeries.push(curr);
          curr += diff;
          diff += 1;
        }
        break;
      }

      case 'interleaved': {
        const a = Math.floor(Math.random() * 5) + 2;
        const b = Math.floor(Math.random() * 10) + 35;
        const stepA = Math.floor(Math.random() * 4) + 2;
        const stepB = Math.floor(Math.random() * 3) + 2;
        stepForDistractor = stepA;
        fullSeries = [];
        for (let i = 0; i <= termsCount; i++) {
          if (i % 2 === 0) {
            fullSeries.push(a + Math.floor(i / 2) * stepA);
          } else {
            fullSeries.push(b - Math.floor(i / 2) * stepB);
          }
        }
        break;
      }

      case 'powers': {
        const k = Math.floor(Math.random() * 4);
        const isCube = Math.random() < 0.25;
        stepForDistractor = 2;
        fullSeries = [];
        const startN = Math.floor(Math.random() * 2) + 1;
        for (let i = 0; i <= termsCount; i++) {
          const n = startN + i;
          fullSeries.push((isCube ? n * n * n : n * n) + k);
        }
        break;
      }

      default: {
        // Fallback to arithmetic
        const step = Math.floor(Math.random() * 5) + 2;
        stepForDistractor = step;
        const start = Math.floor(Math.random() * 15) + 1;
        for (let i = 0; i <= termsCount; i++) {
          fullSeries.push(start + i * step);
        }
      }
    }

    // Determine missing position
    const isMissingMiddle = chosenMode === 'missingMiddle' || (modes.includes('missingMiddle') && Math.random() < 0.6);
    let target = 0;
    let sequenceItems = [];

    if (isMissingMiddle && fullSeries.length >= 5) {
      // Missing term is placed in the middle
      const missingIdx = Math.floor(fullSeries.length / 2);
      target = fullSeries[missingIdx];
      sequenceItems = fullSeries.slice(0, termsCount).map((val, idx) => (idx === missingIdx ? '?' : val));
    } else {
      // Normal: missing term is at the end
      target = fullSeries[termsCount];
      sequenceItems = fullSeries.slice(0, termsCount);
      sequenceItems.push('?');
    }

    // Generate unique plausible distractors
    const numChoices = cfg.choices || 4;
    const numDistractors = numChoices - 1;
    const distractors = new Set();
    const candidateDeltas = [
      stepForDistractor,
      -stepForDistractor,
      1,
      -1,
      2,
      -2,
      stepForDistractor * 2,
      -stepForDistractor * 2,
      3,
      -3,
      5,
      -5
    ];

    for (const d of candidateDeltas) {
      const candidate = target + d;
      if (candidate !== target && !distractors.has(candidate)) {
        distractors.add(candidate);
      }
      if (distractors.size === numDistractors) break;
    }

    let fallbackDelta = 4;
    while (distractors.size < numDistractors) {
      const candidate = target + fallbackDelta;
      if (candidate !== target && !distractors.has(candidate)) {
        distractors.add(candidate);
      }
      fallbackDelta = fallbackDelta > 0 ? -fallbackDelta : -fallbackDelta + 1;
    }

    const options = [target, ...distractors].sort(() => Math.random() - 0.5);

    return { sequenceItems, target, options, isMissingMiddle };
  }

  function renderPuzzle(puzzle) {
    currentTargetNumber = puzzle.target;
    currentButtons = [];

    // Render sequence row
    sequenceEl.innerHTML = '';
    puzzle.sequenceItems.forEach(item => {
      const div = document.createElement('div');
      if (item === '?') {
        div.className = 'sequence-item sequence-item-mystery';
        div.textContent = '?';
      } else {
        div.className = 'sequence-item';
        div.textContent = `${item}`;
      }
      sequenceEl.appendChild(div);
    });

    // Render options
    optionsGrid.innerHTML = '';
    puzzle.options.forEach((val, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'logic-option-btn';
      btn.dataset.value = val;
      btn.setAttribute('aria-label', `${val} (${idx + 1})`);

      const textSpan = document.createElement('span');
      textSpan.className = 'option-val';
      textSpan.textContent = `${val}`;

      const hintSpan = document.createElement('span');
      hintSpan.className = 'key-hint';
      hintSpan.textContent = `${idx + 1}`;

      btn.appendChild(textSpan);
      btn.appendChild(hintSpan);

      btn.addEventListener('click', () => handleAnswer(val, btn));
      optionsGrid.appendChild(btn);
      currentButtons.push(btn);
    });

    puzzleStartTime = performance.now();
    puzzleActive = true;
  }

  function onKeyDown(e) {
    if (!puzzleActive) return;
    if (['1', '2', '3', '4', '5'].includes(e.key)) {
      e.preventDefault();
      const idx = parseInt(e.key, 10) - 1;
      const btn = currentButtons[idx];
      if (btn) {
        const val = parseInt(btn.dataset.value, 10);
        handleAnswer(val, btn);
      }
    }
  }
  window.addEventListener('keydown', onKeyDown);

  function handleAnswer(chosenVal, btn) {
    if (!puzzleActive) return;
    puzzleActive = false;

    const rt = performance.now() - puzzleStartTime;
    const isCorrect = chosenVal === currentTargetNumber;

    if (isCorrect) {
      correctCount++;
      reactionTimes.push(rt);

      const res = tracker.registerHit(rt, 4000);
      updateHUD(res.multiplier);
      playCorrect(res.combo);
      triggerHaptic('light');

      if (res.multiplier > 1 && res.combo % 3 === 0) {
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

      const correctBtn = currentButtons.find(b => parseInt(b.dataset.value, 10) === currentTargetNumber);
      if (correctBtn) correctBtn.classList.add('choice-hint');
    }

    safeTimeout(nextPuzzle, 500);
  }

  function startPuzzle() {
    if (isCancelled) return;
    notifyProgress();
    const puzzle = generatePuzzle();
    renderPuzzle(puzzle);
  }

  function nextPuzzle() {
    currentPuzzleIndex++;
    if (currentPuzzleIndex < totalPuzzles) {
      startPuzzle();
    } else {
      finishGame();
    }
  }

  function finishGame() {
    playComplete();
    triggerConfetti(root);

    const correctRatio = totalPuzzles > 0 ? (correctCount / totalPuzzles) : 0;
    const medianRtMs = calculateMedian(reactionTimes) || 1600;

    const speedBonus = Math.max(0, Math.min(20, Math.round((2500 - medianRtMs) / 50)));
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
    startPuzzle();
  }, () => isCancelled);

  return function unmount() {
    isCancelled = true;
    cancelCountdown();
    clearAllTimeouts();
    window.removeEventListener('keydown', onKeyDown);
    root.innerHTML = '';
  };
}
