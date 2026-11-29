// Game: Simon (მელოდიის ექო — Audio-Visual Sequence Memory & Ear Training)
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
  triggerConfetti,
  isSoundEnabled
} from './base.js';
import { clampLevel, getLevelConfig, computeScore } from '../levels.js';

export const id = 'simon';
export const domain = 'simon';

export function defaultParams() {
  return { level: 1, trials: 6 };
}

const PAD_FREQUENCIES = [
  261.63, // C4
  293.66, // D4
  329.63, // E4
  392.00, // G4
  440.00, // A4
  523.25, // C5
  587.33, // D5
  659.25  // E5
];

const PAD_COLORS = [
  { id: 0, color: '#ef4444', glow: 'rgba(239, 68, 68, 0.8)', colorKey: 'red' },
  { id: 1, color: '#3b82f6', glow: 'rgba(59, 130, 246, 0.8)', colorKey: 'blue' },
  { id: 2, color: '#10b981', glow: 'rgba(16, 185, 129, 0.8)', colorKey: 'green' },
  { id: 3, color: '#f59e0b', glow: 'rgba(245, 158, 11, 0.8)', colorKey: 'yellow' },
  { id: 4, color: '#8b5cf6', glow: 'rgba(139, 92, 246, 0.8)', colorKey: 'purple' },
  { id: 5, color: '#ec4899', glow: 'rgba(236, 72, 153, 0.8)', colorKey: 'pink' },
  { id: 6, color: '#06b6d4', glow: 'rgba(6, 182, 212, 0.8)', colorKey: 'cyan' },
  { id: 7, color: '#f97316', glow: 'rgba(249, 115, 22, 0.8)', colorKey: 'orange' }
];

export function mount(root, params, onFinish) {
  const level = clampLevel(params.level);
  const cfg = getLevelConfig(id, level);
  const totalTrials = params.trials || 6;
  const padsCount = cfg.padsCount || 4;
  const toneStepMs = cfg.toneStepMs || 700;
  const mode = cfg.mode || 'standard';
  const isReverse = mode.includes('reverse');
  const isAudioOnly = mode.includes('audio_only');

  const tracker = new ScoreTracker(120);

  let isCancelled = false;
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
  container.className = 'game-workspace simon-container';

  // HUD bar
  const hudBar = document.createElement('div');
  hudBar.className = 'game-hud-bar';
  hudBar.innerHTML = `
    <div class="game-hud-score">
      <span class="game-hud-score-label">${t('gameplay.score')}</span>
      <span id="sim-hud-score" class="game-hud-score-val">0</span>
    </div>
    <div id="sim-hud-combo" class="game-hud-combo">
      <span>🔥</span>
      <span id="sim-hud-combo-val">1x</span>
    </div>
  `;
  container.appendChild(hudBar);

  const stageWrap = document.createElement('div');
  stageWrap.className = 'simon-container';
  stageWrap.innerHTML = `
    <div class="simon-mode-pill" id="simon-mode-pill"></div>
    <div class="simon-status-header">
      <div class="simon-turn-indicator" id="simon-turn">...</div>
      <div class="simon-step-dots" id="simon-dots"></div>
    </div>
    <div class="simon-board-wrap">
      <div class="simon-board simon-board-${padsCount}" id="simon-board"></div>
    </div>
    <div class="simon-status-row" id="simon-status"></div>
  `;
  container.appendChild(stageWrap);
  root.appendChild(container);

  const scoreValEl = hudBar.querySelector('#sim-hud-score');
  const comboEl = hudBar.querySelector('#sim-hud-combo');
  const comboValEl = hudBar.querySelector('#sim-hud-combo-val');
  const modePill = stageWrap.querySelector('#simon-mode-pill');
  const boardEl = stageWrap.querySelector('#simon-board');
  const turnEl = stageWrap.querySelector('#simon-turn');
  const dotsEl = stageWrap.querySelector('#simon-dots');
  const statusEl = stageWrap.querySelector('#simon-status');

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

  if (isAudioOnly && isReverse) {
    modePill.textContent = t('simon.mode_audio_rev');
  } else if (isAudioOnly) {
    modePill.textContent = t('simon.mode_audio');
  } else if (isReverse) {
    modePill.textContent = t('simon.mode_reverse');
  } else {
    modePill.textContent = t('simon.mode_standard');
  }

  const padButtons = [];
  const activePads = PAD_COLORS.slice(0, padsCount);

  activePads.forEach((p, idx) => {
    const pad = document.createElement('button');
    pad.type = 'button';
    pad.className = 'simon-pad';
    pad.id = `simon-pad-${idx}`;
    pad.dataset.padId = idx;
    pad.style.setProperty('--pad-base-color', p.color);
    pad.style.setProperty('--pad-glow-color', p.glow);
    pad.setAttribute('aria-label', `${t(`colors.${p.colorKey}`) || p.colorKey} (${idx + 1})`);

    pad.addEventListener('click', () => handlePadClick(idx));
    boardEl.appendChild(pad);
    padButtons.push(pad);
  });

  let currentTrial = 0;
  let correctCount = 0;
  let trialStartTime = 0;
  const reactionTimes = [];
  let currentSequence = [];
  let targetInputSequence = [];
  let seqLengthSum = 0;
  let userStep = 0;
  let isPlaybackActive = false;

  function setPadsDisabled(disabled) {
    padButtons.forEach(p => { p.disabled = disabled; });
  }

  function flashPad(padIdx, durationMs, showVisual = true) {
    const pad = padButtons[padIdx];
    const freq = PAD_FREQUENCIES[padIdx % PAD_FREQUENCIES.length];
    playTone(freq, 'triangle', durationMs / 1000, 0.25);

    if (showVisual && pad) {
      pad.classList.add('active');
      safeTimeout(() => {
        pad.classList.remove('active');
      }, durationMs * 0.8);
    }
  }

  function renderStepDots() {
    if (!dotsEl) return;
    const len = currentSequence.length;
    let html = '';
    for (let i = 0; i < len; i++) {
      let cls = 'simon-dot';
      if (i < userStep) cls += ' done';
      else if (i === userStep && !isPlaybackActive) cls += ' current';
      html += `<span class="${cls}"></span>`;
    }
    dotsEl.innerHTML = html;
  }

  function loadTrial() {
    if (isCancelled) return;
    if (params.onProgress) params.onProgress(currentTrial + 1, totalTrials);

    const mutedWarn = isAudioOnly && !isSoundEnabled() ? ` • ${t('simon.audioMutedWarn')}` : '';
    statusEl.textContent = `${t('common.round', { current: currentTrial + 1, total: totalTrials })}${mutedWarn}`;

    const minLen = cfg.seqLenMin || 4;
    const maxLen = cfg.seqLenMax || 5;
    const seqLen = Math.floor(Math.random() * (maxLen - minLen + 1)) + minLen;
    seqLengthSum += seqLen;

    currentSequence = [];
    for (let i = 0; i < seqLen; i++) {
      let nextPad = Math.floor(Math.random() * padsCount);
      if (i >= 2 && nextPad === currentSequence[i - 1] && nextPad === currentSequence[i - 2]) {
        nextPad = (nextPad + 1) % padsCount;
      }
      currentSequence.push(nextPad);
    }

    targetInputSequence = isReverse ? [...currentSequence].reverse() : [...currentSequence];
    userStep = 0;
    renderStepDots();

    isPlaybackActive = true;
    turnEl.textContent = t('simon.turn_observe');
    turnEl.className = 'simon-turn-indicator turn-observe';
    setPadsDisabled(true);

    const soundMutedFallback = isAudioOnly && !isSoundEnabled();
    let delay = 600;
    currentSequence.forEach((padIdx) => {
      safeTimeout(() => {
        flashPad(padIdx, toneStepMs * 0.75, !isAudioOnly || soundMutedFallback);
      }, delay);
      delay += toneStepMs;
    });

    safeTimeout(() => {
      if (isCancelled) return;
      isPlaybackActive = false;
      setPadsDisabled(false);
      turnEl.textContent = isReverse ? t('simon.turn_repeat_rev') : t('simon.turn_repeat');
      turnEl.className = 'simon-turn-indicator turn-user';
      trialStartTime = performance.now();
      renderStepDots();
    }, delay + 200);
  }

  function handlePadClick(padIdx) {
    if (isCancelled || isPlaybackActive) return;

    flashPad(padIdx, 250, true);

    const expectedPad = targetInputSequence[userStep];
    const rt = performance.now() - trialStartTime;
    const timeLimitMs = Math.max(2500, targetInputSequence.length * 950);

    if (padIdx === expectedPad) {
      userStep++;
      renderStepDots();

      if (userStep >= targetInputSequence.length) {
        isPlaybackActive = true;
        setPadsDisabled(true);
        reactionTimes.push(rt);
        correctCount++;

        const res = tracker.registerHit(rt, timeLimitMs);
        updateHUD(res.multiplier);
        playCorrect(res.combo);
        if (res.milestoneReached) playComboMilestone(res.multiplier);
        triggerHaptic('success');
        showFloatingScore(stageWrap, `+${res.earned}`, res.multiplier > 1);

        currentTrial++;
        safeTimeout(() => {
          if (currentTrial < totalTrials) {
            loadTrial();
          } else {
            finishGame();
          }
        }, 900);
      }
    } else {
      isPlaybackActive = true;
      setPadsDisabled(true);
      tracker.registerMiss();
      updateHUD(1);
      playWrong();
      triggerScreenShake(stageWrap);
      triggerHaptic('error');

      currentTrial++;
      safeTimeout(() => {
        if (currentTrial < totalTrials) {
          loadTrial();
        } else {
          finishGame();
        }
      }, 1100);
    }
  }

  function onKeyDown(e) {
    if (isCancelled || isPlaybackActive || e.repeat) return;
    const idx = parseInt(e.key, 10) - 1;
    if (idx >= 0 && idx < padsCount) {
      e.preventDefault();
      handlePadClick(idx);
    }
  }
  window.addEventListener('keydown', onKeyDown);

  function finishGame() {
    if (isCancelled) return;
    isPlaybackActive = true;
    window.removeEventListener('keydown', onKeyDown);
    playComplete();
    triggerConfetti(root);

    const correctRatio = totalTrials > 0 ? (correctCount / totalTrials) : 0;
    const medianRtMs = calculateMedian(reactionTimes);
    const avgLen = seqLengthSum / Math.max(1, totalTrials);
    const targetRefMs = avgLen * 750;
    const speedBonus = medianRtMs !== null
      ? Math.max(0, Math.min(20, Math.round(((targetRefMs - medianRtMs) / targetRefMs) * 20)))
      : 0;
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
    loadTrial();
  }, () => isCancelled);

  return function unmount() {
    isCancelled = true;
    cancelCountdown();
    clearAllTimeouts();
    window.removeEventListener('keydown', onKeyDown);
    root.innerHTML = '';
  };
}
