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

export const id = 'logic';
export const domain = 'logic';

export function defaultParams() {
  return { level: 1, trials: 10 };
}

export function mount(root, params, onFinish) {
  const level = Math.min(10, Math.max(1, params.level || 1));
  const totalPuzzles = params.trials || 10;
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

  // Options grid (4 choices)
  const optionsGrid = document.createElement('div');
  optionsGrid.className = 'logic-options-grid';
  container.appendChild(optionsGrid);

  root.appendChild(container);

  function notifyProgress() {
    if (params.onProgress) {
      params.onProgress(currentPuzzleIndex + 1, totalPuzzles);
    }
  }

  // Generate sequence based on level rules
  function generatePuzzle() {
    let sequence = [];
    let target = 0;

    if (level <= 3) {
      // Level 1-3: Arithmetic +a or -a
      const step = (Math.random() < 0.25 ? -1 : 1) * (Math.floor(Math.random() * 7) + 2);
      const start = Math.floor(Math.random() * 20) + 1;
      const termsCount = 4;
      for (let i = 0; i < termsCount; i++) {
        sequence.push(start + i * step);
      }
      target = start + termsCount * step;
    } else if (level <= 6) {
      // Level 4-6: Geometric *a or Alternating +a, -b
      const useGeometric = Math.random() < 0.45;
      if (useGeometric) {
        const mult = Math.random() < 0.7 ? 2 : 3;
        const start = Math.floor(Math.random() * 4) + 1;
        const termsCount = 4;
        let curr = start;
        for (let i = 0; i < termsCount; i++) {
          sequence.push(curr);
          curr *= mult;
        }
        target = curr;
      } else {
        // Alternating +a, -b
        const add = Math.floor(Math.random() * 6) + 4;
        const sub = Math.floor(Math.random() * 3) + 1;
        let curr = Math.floor(Math.random() * 15) + 5;
        const termsCount = 5;
        for (let i = 0; i < termsCount; i++) {
          sequence.push(curr);
          if (i % 2 === 0) curr += add;
          else curr -= sub;
        }
        target = curr;
      }
    } else {
      // Level 7-10: Fibonacci-like, Interleaved rules, or Quadratic/second differences
      const mode = Math.random();
      if (mode < 0.35) {
        // Fibonacci-like
        const a = Math.floor(Math.random() * 4) + 1;
        const b = Math.floor(Math.random() * 4) + 2;
        sequence = [a, b, a + b, a + 2 * b, 2 * a + 3 * b];
        target = sequence[3] + sequence[4];
      } else if (mode < 0.7) {
        // Interleaved: even indices +a, odd indices -b
        const a1 = Math.floor(Math.random() * 5) + 2;
        const b1 = Math.floor(Math.random() * 10) + 40;
        const stepA = Math.floor(Math.random() * 3) + 2;
        const stepB = Math.floor(Math.random() * 4) + 2;
        sequence = [a1, b1, a1 + stepA, b1 - stepB, a1 + 2 * stepA, b1 - 2 * stepB];
        target = a1 + 3 * stepA;
      } else {
        // Second difference
        const start = Math.floor(Math.random() * 10) + 1;
        const diffStart = Math.floor(Math.random() * 3) + 1;
        let curr = start;
        let diff = diffStart;
        for (let i = 0; i < 5; i++) {
          sequence.push(curr);
          curr += diff;
          diff += 1;
        }
        target = curr;
      }
    }

    // Generate 3 unique distractors
    const distractors = new Set();
    const offsets = [1, -1, 2, -2, 3, -3, 5, -5, 10, -10];
    offsets.sort(() => Math.random() - 0.5);

    for (const off of offsets) {
      const candidate = target + off;
      if (candidate !== target && !distractors.has(candidate)) {
        distractors.add(candidate);
      }
      if (distractors.size === 3) break;
    }

    // Combine and shuffle options
    const options = [target, ...distractors].sort(() => Math.random() - 0.5);

    return { sequence, target, options };
  }

  function renderPuzzle(puzzle) {
    currentTargetNumber = puzzle.target;
    currentButtons = [];

    // Render sequence row
    sequenceEl.innerHTML = '';
    puzzle.sequence.forEach(num => {
      const item = document.createElement('div');
      item.className = 'sequence-item';
      item.textContent = `${num}`;
      sequenceEl.appendChild(item);
    });

    const mystery = document.createElement('div');
    mystery.className = 'sequence-item sequence-item-mystery';
    mystery.textContent = '?';
    sequenceEl.appendChild(mystery);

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

  // Keyboard shortcut listener: 1, 2, 3, 4
  function onKeyDown(e) {
    if (!puzzleActive) return;
    if (['1', '2', '3', '4'].includes(e.key)) {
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
      // Highlight correct button
      currentButtons.forEach(b => {
        if (parseInt(b.dataset.value, 10) === currentTargetNumber) {
          b.classList.add('choice-hint');
        }
      });
    }

    safeTimeout(nextPuzzle, 450);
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
    const medianRtMs = calculateMedian(reactionTimes) || 2000;

    const speedBonus = Math.max(0, Math.min(25, Math.round((2800 - medianRtMs) / 50)));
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

  // Run initial countdown then start first puzzle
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
