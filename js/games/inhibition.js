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
  let currentTrial = 0;
  let correctResponses = 0;
  const goReactionTimes = [];
  let trialStartTime = 0;
  let isCurrentTrialGo = true;
  let hasTappedThisTrial = false;
  let trialActive = false;
  let timerInterval = null;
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
  if (cfg.twist === 'inhibition.conditional' || cfg.mode === 'conditional') {
    banner.textContent = 'დააჭირე მხოლოდ თუ ფერი ემთხვევა წინას!';
  } else if (cfg.twist === 'inhibition.stopsignal' || cfg.mode === 'stopsignal') {
    banner.textContent = 'დააჭირე GO-ს, მაგრამ გაჩერდი თუ გაჩნდება 🛑 STOP!';
  } else if (cfg.mode === 'inner_pattern') {
    banner.textContent = 'რგოლი = GO (დააჭირე) | სავსე წრე = NO-GO';
  } else if (cfg.mode === 'shape') {
    banner.textContent = 'მწვანე წრე = GO | წითელი სამკუთხედი = NO-GO';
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

  // Bottom action tap button (for accessibility & mobile)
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
      const color = isNoGo ? (mode === 'color_lure' ? '#f97316' : '#ef4444') : '#22c55e';
      shapeSvg = `
        <svg viewBox="0 0 100 100" width="130" height="130">
          <circle cx="50" cy="50" r="42" fill="${color}" stroke="#ffffff" stroke-width="3" />
        </svg>
      `;
    } else if (mode === 'shape') {
      if (isNoGo) {
        // Triangle
        shapeSvg = `
          <svg viewBox="0 0 100 100" width="130" height="130">
            <polygon points="50,12 90,85 10,85" fill="#ef4444" stroke="#ffffff" stroke-width="3" />
          </svg>
        `;
      } else {
        // Circle
        shapeSvg = `
          <svg viewBox="0 0 100 100" width="130" height="130">
            <circle cx="50" cy="50" r="42" fill="#22c55e" stroke="#ffffff" stroke-width="3" />
          </svg>
        `;
      }
    } else if (mode === 'inner_pattern') {
      if (isNoGo) {
        // Solid center
        shapeSvg = `
          <svg viewBox="0 0 100 100" width="130" height="130">
            <circle cx="50" cy="50" r="42" fill="#0ea5e9" stroke="#ffffff" stroke-width="3" />
            <circle cx="50" cy="50" r="22" fill="#ffffff" />
          </svg>
        `;
      } else {
        // Hollow / Ring
        shapeSvg = `
          <svg viewBox="0 0 100 100" width="130" height="130">
            <circle cx="50" cy="50" r="42" fill="none" stroke="#0ea5e9" stroke-width="12" />
          </svg>
        `;
      }
    } else if (mode === 'conditional') {
      shapeSvg = `
        <svg viewBox="0 0 100 100" width="130" height="130">
          <circle cx="50" cy="50" r="42" fill="${currentColor}" stroke="#ffffff" stroke-width="3" />
        </svg>
      `;
    } else {
      const color = isNoGo ? '#ef4444' : '#22c55e';
      shapeSvg = `
        <svg viewBox="0 0 100 100" width="130" height="130">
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
    trialActive = true;
    hasTappedThisTrial = false;
    stageBox.classList.remove('stop-signal-alert');
    if (params.onProgress) {
      params.onProgress(currentTrial + 1, totalTrials);
    }
    const isiMs = cfg.isiMs || 800;

    // Determine Go vs No-Go
    if (cfg.mode === 'conditional') {
      const colors = ['#22c55e', '#3b82f6', '#f59e0b', '#ec4899'];
      const c = colors[Math.floor(Math.random() * colors.length)];
      if (lastColor === null) {
        isCurrentTrialGo = true; // First trial is always Go
      } else {
        isCurrentTrialGo = (c === lastColor);
      }
      renderStimulus(!isCurrentTrialGo, c);
      lastColor = c;
    } else {
      const noGoRate = cfg.noGoRate || 0.20;
      isCurrentTrialGo = Math.random() >= noGoRate;
      renderStimulus(!isCurrentTrialGo);
    }

    // Stop-Signal mechanic
    let stopSignalFired = false;
    if (cfg.mode === 'stopsignal' && Math.random() < 0.25) {
      isCurrentTrialGo = true; // Initially Go
      safeTimeout(() => {
        if (trialActive && !isCancelled) {
          isCurrentTrialGo = false; // Transitions to No-Go upon stop signal
          stopSignalFired = true;
          playTone(220, 0.15); // Low auditory stop alert
          stageBox.classList.add('stop-signal-alert');
          stageBox.innerHTML = `
            <div class="inh-stop-overlay">
              <span class="inh-stop-icon">🛑</span>
            </div>
          `;
        }
      }, cfg.stopSignalDelay || 180);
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
      const rem = Math.max(0, 1 - (elapsed / isiMs));
      timerFill.style.width = `${(rem * 100).toFixed(1)}%`;

      if (elapsed >= isiMs) {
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

    const rt = performance.now() - trialStartTime;

    if (isCurrentTrialGo) {
      // Hit (Correct Go response)
      correctResponses++;
      goReactionTimes.push(rt);
      const res = tracker.registerHit(rt, cfg.isiMs || 800);
      playCorrect();
      triggerHaptic('success');
      showFloatingScore(stageBox, `+${res.earned}`);
      if (res.multiplier > 1 && res.combo % 3 === 0) {
        playComboMilestone(res.multiplier);
      }
      updateHUD(res.multiplier);
      stageBox.classList.add('correct-flash');
      safeTimeout(() => stageBox.classList.remove('correct-flash'), 200);
    } else {
      // False Alarm (Commission error on No-Go)
      const res = tracker.registerMiss();
      playWrong();
      triggerHaptic('heavy');
      triggerScreenShake(stageBox);
      updateHUD(1);
      stageBox.classList.add('wrong-flash');
      safeTimeout(() => stageBox.classList.remove('wrong-flash'), 250);
    }

    proceedNext();
  }

  function handleTrialExpire() {
    if (!trialActive || isCancelled) return;
    trialActive = false;
    clearInterval(timerInterval);

    if (!isCurrentTrialGo) {
      // Correct Rejection (Successfully refrained on No-Go!)
      correctResponses++;
      const res = tracker.registerHit(cfg.isiMs, cfg.isiMs);
      playTone(520, 0.08);
      triggerHaptic('success');
      showFloatingScore(stageBox, `+${res.earned}`);
      updateHUD(res.multiplier);
      stageBox.classList.add('withheld-flash');
      safeTimeout(() => stageBox.classList.remove('withheld-flash'), 200);
    } else {
      // Omission error (Missed a Go signal)
      const res = tracker.registerMiss();
      playWrong();
      triggerHaptic('error');
      updateHUD(1);
      stageBox.classList.add('wrong-flash');
      safeTimeout(() => stageBox.classList.remove('wrong-flash'), 250);
    }

    proceedNext();
  }

  function proceedNext() {
    currentTrial++;
    if (currentTrial < totalTrials) {
      safeTimeout(startTrial, 250);
    } else {
      safeTimeout(finishGame, 350);
    }
  }

  function finishGame() {
    clearInterval(timerInterval);
    playComplete();
    triggerConfetti(root);

    const correctRatio = totalTrials > 0 ? (correctResponses / totalTrials) : 0;
    const medianRtMs = calculateMedian(goReactionTimes) || 600;
    const speedBonus = Math.max(0, Math.min(20, Math.round((750 - medianRtMs) / 25)));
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
    clearAllTimeouts();
    tapBtn.removeEventListener('click', handleTap);
    stageBox.removeEventListener('click', handleTap);
    window.removeEventListener('keydown', onKeyDown);
    root.innerHTML = '';
  };
}
