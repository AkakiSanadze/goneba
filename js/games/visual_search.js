// Game 11: Visual Search (ვიზუალური ძიება — Eriksen Flanker & Target Spotlight)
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

export const id = 'visual_search';
export const domain = 'visual_search';

export function defaultParams() {
  return { level: 1, trials: 15 };
}

const DIRECTIONS = ['up', 'right', 'down', 'left'];
const DIR_ROTATION = {
  up: 0,
  right: 90,
  down: 180,
  left: 270,
  'up-right': 45,
  'down-right': 135,
  'down-left': 225,
  'up-left': 315
};

function createArrowSvg(dir, isTarget = false, customColor = null, iconSize = 32) {
  const rot = DIR_ROTATION[dir] !== undefined ? DIR_ROTATION[dir] : 0;
  const color = customColor || (isTarget ? 'var(--accent, #0a84ff)' : 'var(--tx, #ffffff)');
  return `
    <div class="flanker-item ${isTarget ? 'is-target' : 'is-flanker'}" style="transform: rotate(${rot}deg); color: ${color};" aria-hidden="true">
      <svg viewBox="0 0 24 24" width="${iconSize}" height="${iconSize}" stroke="currentColor" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round">
        <line x1="12" y1="19" x2="12" y2="5"></line>
        <polyline points="5 12 12 5 19 12"></polyline>
      </svg>
    </div>
  `;
}

export function mount(root, params, onFinish) {
  const level = clampLevel(params.level);
  const cfg = getLevelConfig(id, level);
  const totalTrials = params.trials || 15;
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

  const tracker = new ScoreTracker(100);
  let currentTrial = 0;
  let correctCount = 0;
  const reactionTimes = [];
  let trialStartTime = 0;
  let expectedDirection = null;
  let trialActive = false;
  let rafId = null;
  let flashTimeout = null;

  root.innerHTML = '';
  const container = document.createElement('div');
  container.className = 'game-workspace visual-search-game';

  // HUD bar
  const hudBar = document.createElement('div');
  hudBar.className = 'game-hud-bar';
  hudBar.innerHTML = `
    <div class="game-hud-score">
      <span class="game-hud-score-label">${t('gameplay.score')}</span>
      <span id="vs-hud-score" class="game-hud-score-val">0</span>
    </div>
    <div id="vs-hud-combo" class="game-hud-combo">
      <span>🔥</span>
      <span id="vs-hud-combo-val">1x</span>
    </div>
  `;
  container.appendChild(hudBar);

  const scoreValEl = hudBar.querySelector('#vs-hud-score');
  const comboEl = hudBar.querySelector('#vs-hud-combo');
  const comboValEl = hudBar.querySelector('#vs-hud-combo-val');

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

  const banner = document.createElement('div');
  banner.className = 'game-instruction-banner';
  banner.id = 'vs-banner';
  banner.textContent = t('gameplay.visualSearchPrompt');
  container.appendChild(banner);

  const displayBox = document.createElement('div');
  displayBox.className = 'vs-display-box card';
  displayBox.id = 'vs-display-box';
  container.appendChild(displayBox);

  const timerTrack = document.createElement('div');
  timerTrack.className = 'game-timer-track';
  const timerFill = document.createElement('div');
  timerFill.className = 'game-timer-fill';
  timerTrack.appendChild(timerFill);
  container.appendChild(timerTrack);

  const controlsBox = document.createElement('div');
  controlsBox.className = 'vs-controls-box';
  controlsBox.innerHTML = `
    <div class="vs-dpad">
      <button class="btn btn-secondary vs-btn vs-btn-up" data-dir="up" type="button" aria-label="Up">
        <span class="vs-btn-arrow">▲</span>
      </button>
      <div class="vs-dpad-middle">
        <button class="btn btn-secondary vs-btn vs-btn-left" data-dir="left" type="button" aria-label="Left">
          <span class="vs-btn-arrow">◀</span>
        </button>
        <button class="btn btn-secondary vs-btn vs-btn-down" data-dir="down" type="button" aria-label="Down">
          <span class="vs-btn-arrow">▼</span>
        </button>
        <button class="btn btn-secondary vs-btn vs-btn-right" data-dir="right" type="button" aria-label="Right">
          <span class="vs-btn-arrow">▶</span>
        </button>
      </div>
    </div>
  `;
  container.appendChild(controlsBox);
  root.appendChild(container);

  function stopTimer() {
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
  }

  function pickRandom(arr) {
    return arr[Math.floor(Math.random() * arr.length)];
  }

  function renderStimulus() {
    displayBox.innerHTML = '';
    const isFlockAmber = cfg.invertedRule && Math.random() < 0.5;

    const targetDir = pickRandom(DIRECTIONS);
    let flankerDir = targetDir;

    if (!cfg.congruent) {
      const otherDirs = DIRECTIONS.filter(d => d !== targetDir);
      if (cfg.incongruentRate ? Math.random() < cfg.incongruentRate : true) {
        flankerDir = pickRandom(otherDirs);
      }
    }

    if (isFlockAmber) {
      expectedDirection = flankerDir;
      banner.textContent = `${t('twists.spotlight.inverted.title')}: ${t('twists.spotlight.inverted.desc')}`;
    } else {
      expectedDirection = targetDir;
      banner.textContent = t('gameplay.visualSearchPrompt');
    }

    if (cfg.grid > 0) {
      const gridSize = cfg.grid;
      const iconSize = gridSize >= 9 ? 22 : (gridSize >= 7 ? 26 : 30);
      displayBox.className = `vs-display-box card vs-grid-${gridSize}`;
      const totalCells = gridSize * gridSize;
      const indices = shuffleArray(Array.from({ length: totalCells }, (_, i) => i));
      const targetIndex = indices[0];
      const maxFlankers = Math.min(totalCells - 1, cfg.flankers || (totalCells - 1));
      const flankerIndices = new Set(indices.slice(1, 1 + maxFlankers));

      const itemsHtml = [];
      for (let i = 0; i < totalCells; i++) {
        const isTarget = i === targetIndex;
        if (!isTarget && !flankerIndices.has(i)) {
          itemsHtml.push(`<div class="vs-grid-cell"></div>`);
          continue;
        }

        let itemDir = isTarget ? targetDir : flankerDir;
        if (cfg.directions8 && !isTarget && Math.random() < 0.4) {
          itemDir = pickRandom(['up-right', 'down-right', 'down-left', 'up-left']);
        }

        let customColor = null;
        if (cfg.colorCued) {
          customColor = isTarget ? '#34c759' : '#ff3b30';
        } else if (isFlockAmber) {
          customColor = '#ff9f0a';
        }

        itemsHtml.push(`
          <div class="vs-grid-cell ${isTarget ? 'is-target-cell' : ''} ${cfg.moving ? 'vs-moving' : ''}">
            ${createArrowSvg(itemDir, isTarget, customColor, iconSize)}
          </div>
        `);
      }
      displayBox.innerHTML = itemsHtml.join('');
    } else {
      displayBox.className = 'vs-display-box card vs-linear-row';
      const itemsHtml = [];
      const flankerCount = cfg.flankers || 4;
      const half = Math.floor(flankerCount / 2);

      const baseColor = isFlockAmber ? '#ff9f0a' : null;
      for (let i = 0; i < flankerCount + 1; i++) {
        const isTarget = i === half;
        const dir = isTarget ? targetDir : flankerDir;
        const itemColor = cfg.colorCued ? (isTarget ? '#34c759' : '#ff3b30') : baseColor;
        itemsHtml.push(createArrowSvg(dir, isTarget, itemColor, 32));
      }
      displayBox.innerHTML = `
        <div class="flanker-row-wrap ${cfg.moving ? 'vs-moving' : ''}">
          ${itemsHtml.join('')}
        </div>
      `;
    }

    if (cfg.flashOnly) {
      if (flashTimeout) clearTimeout(flashTimeout);
      flashTimeout = safeTimeout(() => {
        flashTimeout = null;
        if (trialActive && !isCancelled) {
          displayBox.innerHTML = '<div class="vs-flash-mask">?</div>';
        }
      }, 450);
    }
  }

  function startTrial() {
    if (isCancelled) return;
    trialActive = true;
    if (params.onProgress) {
      params.onProgress(currentTrial + 1, totalTrials);
    }
    renderStimulus();
    trialStartTime = performance.now();
    timerFill.style.width = '100%';

    const limitMs = cfg.limitMs || 1500;
    stopTimer();
    const tick = () => {
      if (!trialActive || isCancelled) return;
      const elapsed = performance.now() - trialStartTime;
      const rem = Math.max(0, 1 - (elapsed / limitMs));
      timerFill.style.width = `${(rem * 100).toFixed(1)}%`;
      if (elapsed >= limitMs) {
        handleAnswer(null, true);
      } else {
        rafId = requestAnimationFrame(tick);
      }
    };
    rafId = requestAnimationFrame(tick);
  }

  function handleAnswer(selectedDir, isTimeout = false) {
    if (!trialActive || isCancelled) return;
    trialActive = false;
    stopTimer();
    if (flashTimeout) {
      clearTimeout(flashTimeout);
      flashTimeout = null;
    }

    const rt = performance.now() - trialStartTime;
    const isCorrect = !isTimeout && selectedDir === expectedDirection;

    if (isCorrect) {
      correctCount++;
      reactionTimes.push(rt);
      const res = tracker.registerHit(rt, cfg.limitMs || 1500);
      playCorrect(res.combo);
      triggerHaptic('success');
      showFloatingScore(displayBox, `+${res.earned}`);
      if (res.milestoneReached) {
        playComboMilestone(res.multiplier);
      }
      updateHUD(res.multiplier);
      displayBox.classList.add('correct-flash');
      safeTimeout(() => displayBox.classList.remove('correct-flash'), 250);
    } else {
      tracker.registerMiss();
      playWrong();
      triggerHaptic('error');
      triggerScreenShake(displayBox);
      updateHUD(1);
      displayBox.classList.add('wrong-flash');
      safeTimeout(() => displayBox.classList.remove('wrong-flash'), 250);
    }

    currentTrial++;
    if (currentTrial < totalTrials) {
      safeTimeout(startTrial, 350);
    } else {
      safeTimeout(finishGame, 400);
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
    const speedBonus = medianRtMs !== null ? Math.max(0, Math.min(20, Math.round((1200 - medianRtMs) / 35))) : 0;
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

  function onButtonClick(e) {
    const btn = e.target.closest('.vs-btn');
    if (!btn || !trialActive || isCancelled) return;
    handleAnswer(btn.dataset.dir);
  }

  function onKeyDown(e) {
    if (!trialActive || isCancelled || e.repeat) return;
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    const keyMap = {
      ArrowUp: 'up',
      ArrowRight: 'right',
      ArrowDown: 'down',
      ArrowLeft: 'left',
      w: 'up',
      d: 'right',
      s: 'down',
      a: 'left'
    };
    if (keyMap[k]) {
      e.preventDefault();
      handleAnswer(keyMap[k]);
    }
  }

  controlsBox.addEventListener('click', onButtonClick);
  window.addEventListener('keydown', onKeyDown);

  const cancelCountdown = runCountdown(root, () => {
    startTrial();
  }, () => isCancelled);

  return function unmount() {
    isCancelled = true;
    trialActive = false;
    cancelCountdown();
    stopTimer();
    if (flashTimeout) {
      clearTimeout(flashTimeout);
      flashTimeout = null;
    }
    clearAllTimeouts();
    controlsBox.removeEventListener('click', onButtonClick);
    window.removeEventListener('keydown', onKeyDown);
    root.innerHTML = '';
  };
}
