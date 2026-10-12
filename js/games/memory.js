// Game: Memory (დამახსოვრება — Grid Recall & Sequence Memory)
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

export const id = 'memory';
export const domain = 'memory';

export function defaultParams() {
  return { level: 1, trials: 8 };
}

export function mount(root, params, onFinish) {
  const level = clampLevel(params.level);
  const cfg = getLevelConfig(id, level);
  const totalRounds = params.trials || 8;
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

  const gridSize = cfg.grid;
  const totalTiles = gridSize * gridSize;
  const nTargets = cfg.targets;
  const flashMs = cfg.flashMs;
  const isSequence = !!cfg.sequence;

  // Score and state tracker
  const tracker = new ScoreTracker(120);
  let currentRound = 0;
  let correctRounds = 0;
  const reactionTimes = [];
  let roundStartTime = 0;
  let targetIndices = new Set();
  let targetSequence = [];
  let selectedIndices = new Set();
  let seqTapIndex = 0;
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

  function notifyRoundProgress() {
    if (params.onProgress) {
      params.onProgress(currentRound + 1, totalRounds);
    }
  }

  function pickRandomTargets() {
    const list = [];
    const used = new Set();
    while (list.length < nTargets) {
      const idx = Math.floor(Math.random() * totalTiles);
      if (!used.has(idx)) {
        used.add(idx);
        list.push(idx);
      }
    }
    return list;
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

    if (isSequence) {
      // Sequence recall mode: must tap in exact order
      if (index === targetSequence[seqTapIndex]) {
        // Correct step in sequence
        btn.textContent = `${seqTapIndex + 1}`;
        btn.classList.add('tile-correct', 'sequence-hit');
        triggerHaptic('light');
        seqTapIndex++;

        if (seqTapIndex === targetSequence.length) {
          // Completed full sequence
          roundActive = false;
          const rt = performance.now() - roundStartTime;
          reactionTimes.push(rt);
          correctRounds++;

          const res = tracker.registerHit(rt, flashMs * targetSequence.length * 2);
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
          // Correct intermediate step
          playCorrect(tracker.combo + 1);
          showFloatingScore(btn, `+25`);
        }
      } else {
        // Tapped wrong tile / out of sequence order
        roundActive = false;
        btn.classList.add('tile-wrong');
        triggerHaptic('error');
        triggerScreenShake(container);
        playWrong();

        const res = tracker.registerMiss();
        updateHUD(res.multiplier);

        // Reveal sequence numbers on targets
        const buttons = gridEl.querySelectorAll('.memory-tile');
        targetSequence.forEach((idx, step) => {
          buttons[idx].textContent = `${step + 1}`;
          if (!buttons[idx].classList.contains('tile-correct')) {
            buttons[idx].classList.add('tile-missed');
          }
        });

        promptEl.textContent = '✕';
        promptEl.className = 'game-instruction-banner text-danger';

        safeTimeout(nextRound, 900);
      }
    } else {
      // Standard grid recall mode: any order
      if (targetIndices.has(index)) {
        btn.classList.add('tile-correct');
        triggerHaptic('light');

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
          playCorrect(tracker.combo + 1);
          showFloatingScore(btn, `+25`);
        }
      } else {
        roundActive = false;
        btn.classList.add('tile-wrong');
        triggerHaptic('error');
        triggerScreenShake(container);
        playWrong();

        const res = tracker.registerMiss();
        updateHUD(res.multiplier);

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
  }

  function startRound() {
    if (isCancelled) return;
    notifyRoundProgress();
    roundActive = false;
    selectedIndices.clear();
    seqTapIndex = 0;

    targetSequence = pickRandomTargets();
    targetIndices = new Set(targetSequence);

    renderGrid();
    promptEl.textContent = t('gameplay.tapWhenReady');
    promptEl.className = 'game-instruction-banner';

    if (isSequence) {
      // Flash sequence: light up one tile at a time with 150ms gap
      safeTimeout(() => {
        if (isCancelled) return;
        const buttons = gridEl.querySelectorAll('.memory-tile');
        const gapMs = 150;

        targetSequence.forEach((targetIdx, step) => {
          const onDelay = step * (flashMs + gapMs);
          const offDelay = onDelay + flashMs;

          safeTimeout(() => {
            if (isCancelled) return;
            buttons[targetIdx].classList.add('tile-flash');
          }, onDelay);

          safeTimeout(() => {
            if (isCancelled) return;
            buttons[targetIdx].classList.remove('tile-flash');
          }, offDelay);
        });

        // After entire sequence flashes, start interactive phase
        const totalFlashDuration = targetSequence.length * (flashMs + gapMs);
        safeTimeout(() => {
          if (isCancelled) return;
          roundActive = true;
          roundStartTime = performance.now();
          promptEl.textContent = t('games.desc.memory');
        }, totalFlashDuration);
      }, 350);

    } else {
      // Standard mode: flash all targets at once
      safeTimeout(() => {
        if (isCancelled) return;
        const buttons = gridEl.querySelectorAll('.memory-tile');
        targetIndices.forEach(idx => {
          buttons[idx].classList.add('tile-flash');
        });

        safeTimeout(() => {
          if (isCancelled) return;
          targetIndices.forEach(idx => {
            buttons[idx].classList.remove('tile-flash');
          });

          roundActive = true;
          roundStartTime = performance.now();
          promptEl.textContent = t('games.desc.memory');
        }, flashMs);
      }, 350);
    }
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

    const speedBonus = Math.max(0, Math.min(20, Math.round((2000 - medianRtMs) / 50)));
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
    startRound();
  }, () => isCancelled);

  return function unmount() {
    isCancelled = true;
    cancelCountdown();
    clearAllTimeouts();
    root.innerHTML = '';
  };
}
