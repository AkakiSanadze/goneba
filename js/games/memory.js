// Game: Memory (დამახსოვრება — Grid Recall)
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

  // Score and state tracker
  const tracker = new ScoreTracker(120);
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

  // In-Game Arcade HUD bar
  const hudBar = document.createElement('div');
  hudBar.className = 'game-hud-bar';
  hudBar.innerHTML = `
    <div class="game-hud-score">
      <span class="game-hud-score-label">${t('gameplay.score')}</span>
      <span id="mem-hud-score" class="game-hud-score-val">0</span>
    </div>
    <div id="mem-hud-combo" class="game-hud-combo">
      <span>🔥</span>
      <span id="mem-hud-combo-val">1x</span>
    </div>
  `;
  container.appendChild(hudBar);

  const scoreValEl = hudBar.querySelector('#mem-hud-score');
  const comboEl = hudBar.querySelector('#mem-hud-combo');
  const comboValEl = hudBar.querySelector('#mem-hud-combo-val');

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

  // Helper: notify UI of round progress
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
      triggerHaptic('light');

      // Check if all targets found in this round
      if (selectedIndices.size === targetIndices.size) {
        roundActive = false;
        const rt = performance.now() - roundStartTime;
        reactionTimes.push(rt);
        correctRounds++;

        const res = tracker.registerHit(rt, flashMs * 3);
        updateHUD(res.multiplier);
        playCorrect(res.combo);
        if (res.multiplier > 1 && res.combo % 3 === 0) {
          playComboMilestone(res.multiplier);
        }

        showFloatingScore(btn, `+${res.earned}${res.multiplier > 1 ? ` (${res.multiplier}x)` : ''}`, res.multiplier > 1);

        promptEl.textContent = '✓';
        promptEl.className = 'game-instruction-banner text-ok';

        safeTimeout(nextRound, 650);
      } else {
        // Correct partial tile
        playCorrect(tracker.combo + 1);
        showFloatingScore(btn, `+25`);
      }
    } else {
      // Wrong tile clicked
      roundActive = false;
      btn.classList.add('tile-wrong');
      triggerHaptic('error');
      triggerScreenShake(container);
      playWrong();

      const res = tracker.registerMiss();
      updateHUD(res.multiplier);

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
    triggerConfetti(root);
    const correctRatio = totalRounds > 0 ? (correctRounds / totalRounds) : 0;
    const medianRtMs = calculateMedian(reactionTimes) || 1200;

    // Score scales with level and speed
    const speedBonus = Math.max(0, Math.min(20, Math.round((2000 - medianRtMs) / 50)));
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
