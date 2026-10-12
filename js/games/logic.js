// Game: Logic (ლოგიკა — Number Series)
import { t } from '../i18n.js';
import { runCountdown, playCorrect, playWrong, playComplete, calculateMedian } from './base.js';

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
        // Next is index 6, which follows sequence A: a1 + 3 * stepA
        target = a1 + 3 * stepA;
      } else {
        // Second difference: differences are +1, +2, +3, +4, +5...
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
    // Shuffle offsets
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

      const valSpan = document.createElement('span');
      valSpan.className = 'option-value';
      valSpan.textContent = `${val}`;

      const hintSpan = document.createElement('span');
      hintSpan.className = 'key-hint';
      hintSpan.textContent = `${idx + 1}`;

      btn.appendChild(valSpan);
      btn.appendChild(hintSpan);

      btn.addEventListener('click', () => handleSelect(val, btn));
      optionsGrid.appendChild(btn);
      currentButtons.push({ val, btn });
    });

    puzzleActive = true;
    puzzleStartTime = performance.now();
  }

  function handleSelect(val, btn) {
    if (!puzzleActive) return;
    puzzleActive = false;

    const rt = performance.now() - puzzleStartTime;
    reactionTimes.push(rt);

    const isCorrect = val === currentTargetNumber;
    if (isCorrect) {
      correctCount++;
      playCorrect();
      btn.classList.add('choice-correct');
    } else {
      playWrong();
      btn.classList.add('choice-wrong');
      // Highlight correct button
      const targetBtn = currentButtons.find(b => b.val === currentTargetNumber);
      if (targetBtn) targetBtn.btn.classList.add('choice-hint');
    }

    safeTimeout(nextPuzzle, 420);
  }

  function onKeyDown(e) {
    if (!puzzleActive) return;
    if (['1', '2', '3', '4'].includes(e.key)) {
      e.preventDefault();
      const idx = parseInt(e.key, 10) - 1;
      if (currentButtons[idx]) {
        handleSelect(currentButtons[idx].val, currentButtons[idx].btn);
      }
    }
  }
  window.addEventListener('keydown', onKeyDown);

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
    const correctRatio = totalPuzzles > 0 ? (correctCount / totalPuzzles) : 0;
    const medianRtMs = calculateMedian(reactionTimes) || 4000;

    // Score based on accuracy and reasonable speed
    const speedRatio = Math.max(0, Math.min(1, (6000 - medianRtMs) / 5000));
    const score = Math.min(100, Math.max(0, Math.round(correctRatio * (70 + speedRatio * 30))));

    if (onFinish) {
      onFinish({
        correctRatio,
        medianRtMs,
        score,
        level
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
