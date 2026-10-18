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
  triggerConfetti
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
  { id: 0, color: '#ef4444', glow: 'rgba(239, 68, 68, 0.8)', name: 'წითელი' },
  { id: 1, color: '#3b82f6', glow: 'rgba(59, 130, 246, 0.8)', name: 'ლურჯი' },
  { id: 2, color: '#10b981', glow: 'rgba(16, 185, 129, 0.8)', name: 'მწვანე' },
  { id: 3, color: '#f59e0b', glow: 'rgba(245, 158, 11, 0.8)', name: 'ყვითელი' },
  { id: 4, color: '#8b5cf6', glow: 'rgba(139, 92, 246, 0.8)', name: 'იასამნისფერი' },
  { id: 5, color: '#ec4899', glow: 'rgba(236, 72, 153, 0.8)', name: 'ვარდისფერი' },
  { id: 6, color: '#06b6d4', glow: 'rgba(6, 182, 212, 0.8)', name: 'ცისფერი' },
  { id: 7, color: '#f97316', glow: 'rgba(249, 115, 22, 0.8)', name: 'ნარინჯისფერი' }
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

  root.innerHTML = `
    <div class="simon-container">
      <div class="simon-mode-pill" id="simon-mode-pill"></div>

      <div class="simon-status-header">
        <div class="simon-turn-indicator" id="simon-turn">...</div>
        <div class="simon-step-dots" id="simon-dots"></div>
      </div>

      <div class="simon-board-wrap">
        <div class="simon-board simon-board-${padsCount}" id="simon-board"></div>
      </div>

      <div class="simon-status-row" id="simon-status"></div>
    </div>
  `;

  const modePill = root.querySelector('#simon-mode-pill');
  if (isAudioOnly && isReverse) {
    modePill.textContent = t('simon.mode_audio_rev') || 'სმენითი რეჟიმი + უკუმიმდევრობა!';
  } else if (isAudioOnly) {
    modePill.textContent = t('simon.mode_audio') || 'სმენითი რეჟიმი (მხოლოდ ბგერა!)';
  } else if (isReverse) {
    modePill.textContent = t('simon.mode_reverse') || 'უკუმიმდევრობა (ბოლოდან პირველისკენ!)';
  } else {
    modePill.textContent = t('simon.mode_standard') || 'გაიმეორე თანმიმდევრობა';
  }

  const boardEl = root.querySelector('#simon-board');
  const activePads = PAD_COLORS.slice(0, padsCount);

  activePads.forEach((p, idx) => {
    const pad = document.createElement('button');
    pad.className = 'simon-pad';
    pad.id = `simon-pad-${idx}`;
    pad.dataset.padId = idx;
    pad.style.setProperty('--pad-base-color', p.color);
    pad.style.setProperty('--pad-glow-color', p.glow);
    pad.setAttribute('aria-label', p.name);

    pad.addEventListener('click', () => handlePadClick(idx));
    boardEl.appendChild(pad);
  });

  let currentTrial = 0;
  let correctCount = 0;
  let trialStartTime = 0;
  let reactionTimes = [];
  let currentSequence = [];
  let targetInputSequence = [];
  let userStep = 0;
  let isPlaybackActive = false;

  function flashPad(padIdx, durationMs, showVisual = true) {
    const pad = root.querySelector(`#simon-pad-${padIdx}`);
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
    const dotsEl = root.querySelector('#simon-dots');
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
    const turnEl = root.querySelector('#simon-turn');
    const statusEl = root.querySelector('#simon-status');
    statusEl.textContent = t('common.round', { current: currentTrial + 1, total: totalTrials });

    const minLen = cfg.seqLenMin || 4;
    const maxLen = cfg.seqLenMax || 5;
    const seqLen = Math.floor(Math.random() * (maxLen - minLen + 1)) + minLen;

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
    turnEl.textContent = t('simon.turn_observe') || 'მოუსმინე და დაიმახსოვრე...';
    turnEl.className = 'simon-turn-indicator turn-observe';

    const pads = root.querySelectorAll('.simon-pad');
    pads.forEach(p => p.disabled = true);

    let delay = 600;
    currentSequence.forEach((padIdx) => {
      safeTimeout(() => {
        flashPad(padIdx, toneStepMs * 0.75, !isAudioOnly);
      }, delay);
      delay += toneStepMs;
    });

    safeTimeout(() => {
      isPlaybackActive = false;
      pads.forEach(p => p.disabled = false);
      turnEl.textContent = isReverse
        ? (t('simon.turn_repeat_rev') || 'გაიმეორე უკუღმა!')
        : (t('simon.turn_repeat') || 'შენი ჯერია!');
      turnEl.className = 'simon-turn-indicator turn-user';
      trialStartTime = Date.now();
      renderStepDots();
    }, delay + 200);
  }

  function handlePadClick(padIdx) {
    if (isCancelled || isPlaybackActive) return;

    flashPad(padIdx, 250, true);

    const expectedPad = targetInputSequence[userStep];
    const rt = Date.now() - trialStartTime;

    if (padIdx === expectedPad) {
      userStep++;
      renderStepDots();

      if (userStep >= targetInputSequence.length) {
        isPlaybackActive = true;
        pads.forEach(p => p.disabled = true);
        reactionTimes.push(rt);
        correctCount++;
        const pts = tracker.addSuccess(rt);
        playCorrect(tracker.combo);
        if (tracker.combo % 3 === 0) playComboMilestone(tracker.combo);
        triggerHaptic('success');
        showFloatingScore(root, `+${pts}`, true);

        currentTrial++;
        if (params.onProgress) params.onProgress(currentTrial, totalTrials);

        safeTimeout(() => {
          if (currentTrial < totalTrials) {
            loadTrial();
          } else {
            finishGame();
          }
        }, 1000);
      }
    } else {
      reactionTimes.push(rt);
      tracker.addFailure();
      playWrong();
      triggerScreenShake(root);
      triggerHaptic('error');

      const pads = root.querySelectorAll('.simon-pad');
      pads.forEach(p => p.disabled = true);

      currentTrial++;
      if (params.onProgress) params.onProgress(currentTrial, totalTrials);

      safeTimeout(() => {
        if (currentTrial < totalTrials) {
          loadTrial();
        } else {
          finishGame();
        }
      }, 1200);
    }
  }

  function finishGame() {
    playComplete();
    triggerConfetti(root);

    const correctRatio = totalTrials > 0 ? (correctCount / totalTrials) : 0;
    const medianRtMs = calculateMedian(reactionTimes) || 1200;
    const speedBonus = Math.max(0, Math.min(20, Math.round((2000 - medianRtMs) / 100)));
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
    activeTimeouts.forEach(clearTimeout);
    root.innerHTML = '';
  };
}
