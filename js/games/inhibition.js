// Game 13: Inhibition (გაჩერდი-წადი — Go / No-Go Impulsive Brake)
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

export const id = 'inhibition';
export const domain = 'inhibition';

export function defaultParams() {
  return { level: 1, trials: 20 };
}

export function mount(root, params, onFinish) {
  const level = clampLevel(params.level);
  const cfg = getLevelConfig(id, level);
  const totalTrials = params.trials || 20;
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
  const responseWindowMs = cfg.responseWindowMs || cfg.isiMs || 800;
  const interTrialMs = Math.max(220, Math.min(350, cfg.isiMs || 250));
  let currentTrial = 0;
  let correctResponses = 0;
  const goReactionTimes = [];
  let trialStartTime = 0;
  let isCurrentTrialGo = true;
  let hasTappedThisTrial = false;
  let trialActive = false;
  let timerInterval = null;
  let stopSignalTimer = null;
  let lastColor = null;

  root.innerHTML = '';
  const container = document.createElement('div');
  container.className = 'game-workspace inhibition-game';

  // HUD bar
  const hudBar = document.createElement('div');
  hudBar.className = 'game-hud-bar';
  hudBar.innerHTML = `
    <div class="game-hud-score">
      <span class="game-hud-score-label">${t('gameplay.score')}</span>
      <span id="inh-hud-score" class="game-hud-score-val">0</span>
    </div>
    <div id="inh-hud-combo" class="game-hud-combo">
      <span>🔥</span>
      <span id="inh-hud-combo-val">1x</span>
    </div>
  `;
  container.appendChild(hudBar);

  const scoreValEl = hudBar.querySelector('#inh-hud-score');
  const comboEl = hudBar.querySelector('#inh-hud-combo');
  const comboValEl = hudBar.querySelector('#inh-hud-combo-val');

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

  // Instruction banner
  const banner = document.createElement('div');
  banner.className = 'game-instruction-banner';
  banner.id = 'inh-banner';
  if (cfg.mode === 'conditional') {
    banner.textContent = t('inhibition.condPrompt');
  } else if (cfg.mode === 'stopsignal') {
    banner.textContent = t('inhibition.stopPrompt');
  } else if (cfg.mode === 'inner_pattern') {
    banner.textContent = t('inhibition.innerPrompt');
  } else if (cfg.mode === 'shape') {
    banner.textContent = t('inhibition.shapePrompt');
  } else if (cfg.mode === 'dual_lures') {
    banner.textContent = t('inhibition.dualLurePrompt');
  } else if (cfg.mode === 'blitz') {
    banner.textContent = t('inhibition.blitzPrompt');
  } else {
    banner.textContent = `${t('gameplay.inhibitionGo')} 🟢 | 🔴 ${t('gameplay.inhibitionNoGo')}`;
  }
  container.appendChild(banner);

  // Stimulus stage box
  const stageBox = document.createElement('div');
  stageBox.className = 'inh-stage-box card';
  stageBox.id = 'inh-stage-box';
  container.appendChild(stageBox);

  // Timer bar
  const timerTrack = document.createElement('div');
  timerTrack.className = 'game-timer-track';
  const timerFill = document.createElement('div');
  timerFill.className = 'game-timer-fill';
  timerTrack.appendChild(timerFill);
  container.appendChild(timerTrack);

  // Bottom action tap button
  const actionWrap = document.createElement('div');
  actionWrap.className = 'inh-action-wrap';
  const tapBtn = document.createElement('button');
  tapBtn.className = 'btn btn-primary btn-large inh-tap-btn';
  tapBtn.id = 'inh-tap-btn';
  tapBtn.type = 'button';
  tapBtn.innerHTML = `<span>${t('gameplay.inhibitionGo')}</span>`;
  actionWrap.appendChild(tapBtn);
  container.appendChild(actionWrap);

  root.appendChild(container);

  function renderStimulus(isNoGo, currentColor) {
    stageBox.innerHTML = '';
    const mode = cfg.mode || 'color';

    let shapeSvg = '';
    if (mode === 'color' || mode === 'color_lure') {
      const lureColor = mode === 'color_lure' ? (Math.random() < 0.5 ? '#f97316' : '#ef4444') : '#ef4444';
      const color = isNoGo ? lureColor : '#22c55e';
      shapeSvg = `
        <svg viewBox="0 0 100 100" width="130" height="130" aria-hidden="true">
          <circle cx="50" cy="50" r="42" fill="${color}" stroke="#ffffff" stroke-width="3" />
        </svg>
      `;
    } else if (mode === 'shape') {
      if (isNoGo) {
        shapeSvg = `
          <svg viewBox="0 0 100 100" width="130" height="130" aria-hidden="true">
            <polygon points="50,12 90,85 10,85" fill="#ef4444" stroke="#ffffff" stroke-width="3" />
          </svg>
        `;
      } else {
        shapeSvg = `
          <svg viewBox="0 0 100 100" width="130" height="130" aria-hidden="true">
            <circle cx="50" cy="50" r="42" fill="#22c55e" stroke="#ffffff" stroke-width="3" />
          </svg>
        `;
      }
    } else if (mode === 'dual_lures' || mode === 'blitz') {
      if (isNoGo) {
        const useTriangle = Math.random() < 0.5;
        const lureColor = useTriangle ? '#ef4444' : '#f97316';
        shapeSvg = useTriangle
          ? `<svg viewBox="0 0 100 100" width="130" height="130" aria-hidden="true">
               <polygon points="50,12 90,85 10,85" fill="${lureColor}" stroke="#ffffff" stroke-width="3" />
             </svg>`
          : `<svg viewBox="0 0 100 100" width="130" height="130" aria-hidden="true">
               <circle cx="50" cy="50" r="42" fill="${lureColor}" stroke="#ffffff" stroke-width="3" />
             </svg>`;
      } else {
        shapeSvg = `
          <svg viewBox="0 0 100 100" width="130" height="130" aria-hidden="true">
            <circle cx="50" cy="50" r="42" fill="#22c55e" stroke="#ffffff" stroke-width="3" />
          </svg>
        `;
      }
    } else if (mode === 'inner_pattern') {
      if (isNoGo) {
        shapeSvg = `
          <svg viewBox="0 0 100 100" width="130" height="130" aria-hidden="true">
            <circle cx="50" cy="50" r="42" fill="#0ea5e9" stroke="#ffffff" stroke-width="3" />
            <circle cx="50" cy="50" r="20" fill="#ffffff" />
          </svg>
        `;
      } else {
        shapeSvg = `
          <svg viewBox="0 0 100 100" width="130" height="130" aria-hidden="true">
            <circle cx="50" cy="50" r="42" fill="none" stroke="#0ea5e9" stroke-width="12" />
          </svg>
        `;
      }
    } else if (mode === 'conditional') {
      shapeSvg = `
        <svg viewBox="0 0 100 100" width="130" height="130" aria-hidden="true">
          <circle cx="50" cy="50" r="42" fill="${currentColor}" stroke="#ffffff" stroke-width="3" />
        </svg>
      `;
    } else {
      const color = isNoGo ? '#ef4444' : '#22c55e';
      shapeSvg = `
        <svg viewBox="0 0 100 100" width="130" height="130" aria-hidden="true">
          <circle cx="50" cy="50" r="42" fill="${color}" stroke="#ffffff" stroke-width="3" />
        </svg>
      `;
    }

    stageBox.innerHTML = `
      <div class="inh-stimulus-token ${isNoGo ? 'token-nogo' : 'token-go'}">
        ${shapeSvg}
      </div>
    `;
  }

  function startTrial() {
    if (isCancelled) return;
    trialActive = true;
    hasTappedThisTrial = false;
    stageBox.classList.remove('stop-signal-alert');
    if (stopSignalTimer) {
      clearTimeout(stopSignalTimer);
      stopSignalTimer = null;
    }
    if (params.onProgress) {
      params.onProgress(currentTrial + 1, totalTrials);
    }

    const noGoRate = cfg.noGoRate || 0.20;

    if (cfg.mode === 'conditional') {
      const colors = ['#22c55e', '#3b82f6', '#f59e0b', '#ec4899'];
      let c;
      if (lastColor === null) {
        c = colors[Math.floor(Math.random() * colors.length)];
        isCurrentTrialGo = true; // First stimulus establishes the color (tap to anchor)
      } else {
        const shouldGo = Math.random() >= noGoRate;
        if (shouldGo) {
          c = lastColor;
          isCurrentTrialGo = true;
        } else {
          const other = colors.filter(col => col !== lastColor);
          c = other[Math.floor(Math.random() * other.length)];
          isCurrentTrialGo = false;
        }
      }
      renderStimulus(!isCurrentTrialGo, c);
      lastColor = c;
    } else {
      const isDirectNoGo = cfg.mode === 'stopsignal' ? false : Math.random() < noGoRate;
      isCurrentTrialGo = !isDirectNoGo;
      renderStimulus(!isCurrentTrialGo);
    }

    // Stop-Signal & Blitz delayed brake mechanic
    const triggersStop =
      (cfg.mode === 'stopsignal' && Math.random() < noGoRate) ||
      (cfg.mode === 'blitz' && isCurrentTrialGo && Math.random() < 0.16);

    if (triggersStop) {
      const stopDelay = cfg.stopSignalDelay || 180;
      stopSignalTimer = safeTimeout(() => {
        stopSignalTimer = null;
        if (trialActive && !hasTappedThisTrial && !isCancelled) {
          isCurrentTrialGo = false;
          playTone(220, 0.14);
          stageBox.classList.add('stop-signal-alert');
          stageBox.innerHTML = `
            <div class="inh-stop-overlay">
              <span class="inh-stop-icon" aria-label="STOP">🛑</span>
            </div>
          `;
        }
      }, stopDelay);
    }

    trialStartTime = performance.now();
    timerFill.style.width = '100%';

    clearInterval(timerInterval);
    const startMs = performance.now();

    timerInterval = setInterval(() => {
      if (!trialActive || isCancelled) {
        clearInterval(timerInterval);
        return;
      }
      const elapsed = performance.now() - startMs;
      const rem = Math.max(0, 1 - (elapsed / responseWindowMs));
      timerFill.style.width = `${(rem * 100).toFixed(1)}%`;

      if (elapsed >= responseWindowMs) {
        clearInterval(timerInterval);
        handleTrialExpire();
      }
    }, 20);
  }

  function handleTap() {
    if (!trialActive || hasTappedThisTrial || isCancelled) return;
    hasTappedThisTrial = true;
    trialActive = false;
    clearInterval(timerInterval);
    if (stopSignalTimer) {
      clearTimeout(stopSignalTimer);
      stopSignalTimer = null;
    }

    const rt = performance.now() - trialStartTime;

    if (isCurrentTrialGo) {
      correctResponses++;
      goReactionTimes.push(rt);
      const res = tracker.registerHit(rt, responseWindowMs);
      playCorrect(res.combo);
      triggerHaptic('success');
      showFloatingScore(stageBox, `+${res.earned}`);
      if (res.milestoneReached) {
        playComboMilestone(res.multiplier);
      }
      updateHUD(res.multiplier);
      stageBox.classList.add('correct-flash');
      safeTimeout(() => stageBox.classList.remove('correct-flash'), 200);
    } else {
      tracker.registerMiss();
      playWrong();
      triggerHaptic('heavy');
      triggerScreenShake(stageBox);
      updateHUD(1);
      stageBox.classList.add('wrong-flash');
      safeTimeout(() => stageBox.classList.remove('wrong-flash'), 240);
    }

    proceedNext();
  }

  function handleTrialExpire() {
    if (!trialActive || isCancelled) return;
    trialActive = false;
    clearInterval(timerInterval);
    if (stopSignalTimer) {
      clearTimeout(stopSignalTimer);
      stopSignalTimer = null;
    }

    if (!isCurrentTrialGo) {
      correctResponses++;
      const res = tracker.registerHit(responseWindowMs, responseWindowMs);
      playTone(520, 0.08);
      triggerHaptic('success');
      showFloatingScore(stageBox, `+${res.earned}`);
      if (res.milestoneReached) {
        playComboMilestone(res.multiplier);
      }
      updateHUD(res.multiplier);
      stageBox.classList.add('withheld-flash');
      safeTimeout(() => stageBox.classList.remove('withheld-flash'), 200);
    } else {
      tracker.registerMiss();
      playWrong();
      triggerHaptic('error');
      updateHUD(1);
      stageBox.classList.add('wrong-flash');
      safeTimeout(() => stageBox.classList.remove('wrong-flash'), 240);
    }

    proceedNext();
  }

  function proceedNext() {
    currentTrial++;
    if (currentTrial < totalTrials) {
      safeTimeout(startTrial, interTrialMs);
    } else {
      safeTimeout(finishGame, 340);
    }
  }

  function finishGame() {
    if (isCancelled) return;
    trialActive = false;
    clearInterval(timerInterval);
    if (stopSignalTimer) {
      clearTimeout(stopSignalTimer);
      stopSignalTimer = null;
    }
    window.removeEventListener('keydown', onKeyDown);
    playComplete();
    triggerConfetti(root);

    const correctRatio = totalTrials > 0 ? (correctResponses / totalTrials) : 0;
    const medianRtMs = calculateMedian(goReactionTimes);
    const speedBonus = medianRtMs !== null ? Math.max(0, Math.min(20, Math.round((750 - medianRtMs) / 25))) : 0;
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

  function onKeyDown(e) {
    if (!trialActive || hasTappedThisTrial || isCancelled || e.repeat) return;
    if (e.code === 'Space' || e.key === ' ') {
      e.preventDefault();
      handleTap();
    }
  }

  tapBtn.addEventListener('click', handleTap);
  stageBox.addEventListener('click', handleTap);
  window.addEventListener('keydown', onKeyDown);

  const cancelCountdown = runCountdown(root, () => {
    startTrial();
  }, () => isCancelled);

  return function unmount() {
    isCancelled = true;
    cancelCountdown();
    clearInterval(timerInterval);
    if (stopSignalTimer) {
      clearTimeout(stopSignalTimer);
      stopSignalTimer = null;
    }
    clearAllTimeouts();
    tapBtn.removeEventListener('click', handleTap);
    stageBox.removeEventListener('click', handleTap);
    window.removeEventListener('keydown', onKeyDown);
    root.innerHTML = '';
  };
}
