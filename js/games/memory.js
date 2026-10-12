// Game: Memory (დამახსოვრება — Grid Recall)
import { t } from '../i18n.js';
import { runCountdown, playCorrect, playWrong, playComplete, calculateMedian } from './base.js';

export const id = 'memory';
export const domain = 'memory';

export function defaultParams() {
  return { level: 1, trials: 8 };
}

export function mount(root, params, onFinish) {
  const level = Math.min(10, Math.max(1, params.level || 1));
  const totalRounds = params.trials || 8;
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

  // Grid size based on level
  // level 1-3: 3x3; 4-6: 4x4; 7-10: 5x5
  const gridSize = level <= 3 ? 3 : (level <= 6 ? 4 : 5);
  const totalTiles = gridSize * gridSize;

  // N highlighted tiles: N = level + 2, min 3
  const nTargets = Math.min(totalTiles - 2, Math.max(3, level + 2));

  // Flash duration: 1200 - level * 80 ms
  const flashMs = Math.max(350, 1200 - level * 80);

  // Game state
  let currentRound = 0;
  let correctRounds = 0;
  const reactionTimes = [];
  let roundStartTime = 0;
  let targetIndices = new Set();
  let selectedIndices = new Set();
  let roundActive = false;

  // Setup DOM container
  root.innerHTML = '';
  const container = document.createElement('div');
  container.className = 'game-workspace memory-game';

  // Game status / prompt banner
  const promptEl = document.createElement('div');
  promptEl.className = 'game-instruction-banner';
  promptEl.setAttribute('aria-live', 'polite');
  container.appendChild(promptEl);

  // Grid wrapper
  const gridWrapper = document.createElement('div');
  gridWrapper.className = 'memory-grid-wrapper';
  const gridEl = document.createElement('div');
  gridEl.className = `memory-grid grid-size-${gridSize}`;
  gridEl.setAttribute('role', 'grid');
  gridWrapper.appendChild(gridEl);
  container.appendChild(gridWrapper);

  root.appendChild(container);

  // Helper: notify UI of round change
  function notifyRoundProgress() {
    if (params.onProgress) {
      params.onProgress(currentRound + 1, totalRounds);
    }
  }

  // Generate N random unique tiles
  function pickRandomTargets() {
    const targets = new Set();
    while (targets.size < nTargets) {
      const idx = Math.floor(Math.random() * totalTiles);
      targets.add(idx);
    }
    return targets;
  }

  function renderGrid() {
    gridEl.innerHTML = '';
    for (let i = 0; i < totalTiles; i++) {
      const row = Math.floor(i / gridSize) + 1;
      const col = (i % gridSize) + 1;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'memory-tile';
      btn.dataset.index = i;
      btn.setAttribute('aria-label', `${row}, ${col}`);
      btn.setAttribute('tabindex', '0');

      btn.addEventListener('click', () => handleTileClick(i, btn));
      btn.addEventListener('keydown', (e) => {
        if (e.key === ' ' || e.key === 'Enter') {
          e.preventDefault();
          handleTileClick(i, btn);
        }
      });

      gridEl.appendChild(btn);
    }
  }

  function handleTileClick(index, btn) {
    if (!roundActive || selectedIndices.has(index)) return;
    selectedIndices.add(index);

    if (targetIndices.has(index)) {
      // Correct tile clicked
      btn.classList.add('tile-correct');
      playCorrect();

      // Check if all targets found
      if (selectedIndices.size === targetIndices.size) {
        roundActive = false;
        const rt = performance.now() - roundStartTime;
        reactionTimes.push(rt);
        correctRounds++;
        promptEl.textContent = '✓';
        promptEl.className = 'game-instruction-banner text-ok';

        safeTimeout(nextRound, 650);
      }
    } else {
      // Wrong tile clicked
      roundActive = false;
      btn.classList.add('tile-wrong');
      playWrong();

      // Reveal missed targets
      const buttons = gridEl.querySelectorAll('.memory-tile');
      targetIndices.forEach(idx => {
        if (!selectedIndices.has(idx)) {
          buttons[idx].classList.add('tile-missed');
        }
      });

      promptEl.textContent = '✕';
      promptEl.className = 'game-instruction-banner text-danger';

      safeTimeout(nextRound, 900);
    }
  }

  function startRound() {
    if (isCancelled) return;
    notifyRoundProgress();
    roundActive = false;
    selectedIndices.clear();
    targetIndices = pickRandomTargets();

    // Reset tile visual states
    renderGrid();
    promptEl.textContent = t('gameplay.tapWhenReady');
    promptEl.className = 'game-instruction-banner';

    // Flash phase
    safeTimeout(() => {
      if (isCancelled) return;
      const buttons = gridEl.querySelectorAll('.memory-tile');
      targetIndices.forEach(idx => {
        buttons[idx].classList.add('tile-flash');
      });

      // End flash phase
      safeTimeout(() => {
        if (isCancelled) return;
        targetIndices.forEach(idx => {
          buttons[idx].classList.remove('tile-flash');
        });

        // Interactive phase
        roundActive = true;
        roundStartTime = performance.now();
        promptEl.textContent = t('games.desc.memory');
      }, flashMs);
    }, 350);
  }

  function nextRound() {
    currentRound++;
    if (currentRound < totalRounds) {
      startRound();
    } else {
      finishGame();
    }
  }

  function finishGame() {
    playComplete();
    const correctRatio = totalRounds > 0 ? (correctRounds / totalRounds) : 0;
    const medianRtMs = calculateMedian(reactionTimes) || 1200;

    // Score scales with level and speed
    // Higher level yields higher base score; fast completion gives bonus
    const speedBonus = Math.max(0, Math.min(20, Math.round((2000 - medianRtMs) / 50)));
    const baseScore = 30 + level * 5;
    const score = Math.min(100, Math.max(0, Math.round(correctRatio * (baseScore + speedBonus))));

    if (onFinish) {
      onFinish({
        correctRatio,
        medianRtMs,
        score,
        level
      });
    }
  }

  // Run initial countdown then start first round
  const cancelCountdown = runCountdown(root, () => {
    startRound();
  }, () => isCancelled);

  // Return unmount cleanup
  return function unmount() {
    isCancelled = true;
    cancelCountdown();
    clearAllTimeouts();
    root.innerHTML = '';
  };
}
