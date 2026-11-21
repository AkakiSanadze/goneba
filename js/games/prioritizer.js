// Game 20: Prioritizer (პრიორიტეტის ბადე — Emergency Dispatch / Multi-Task Triage)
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

export const id = 'prioritizer';
export const domain = 'prioritizer';

export function defaultParams() {
  return { level: 1, trials: 20 };
}

const GAUGE_COLORS = ['#38bdf8', '#34d399', '#f472b6', '#fbbf24', '#a78bfa'];

export function mount(root, params, onFinish) {
  const level = clampLevel(params.level);
  const cfg = getLevelConfig(id, level);
  const totalVentsTarget = params.trials || 20;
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
  let ventsCount = 0;
  let overflowsCount = 0;
  let perfectVents = 0;
  const reactionTimes = [];
  let gameActive = false;
  let hasFinished = false;
  let animFrameId = null;
  let lastTimestamp = 0;

  const numGauges = cfg.gaugeCount || 3;
  const gauges = [];
  for (let i = 0; i < numGauges; i++) {
    gauges.push({
      id: i,
      value: 10 + Math.random() * 25,
      rate: (0.12 + Math.random() * 0.14) * (cfg.fillSpeed || 1.0),
      color: GAUGE_COLORS[i % GAUGE_COLORS.length],
      phaseOffset: Math.random() * Math.PI * 2,
      surgeUntil: 0,
      dangerAt: 0,
      cardEl: null,
      fillEl: null,
      valEl: null
    });
  }

  root.innerHTML = '';
  const container = document.createElement('div');
  container.className = 'game-workspace prioritizer-game';

  // HUD bar
  const hudBar = document.createElement('div');
  hudBar.className = 'game-hud-bar';
  hudBar.innerHTML = `
    <div class="game-hud-score">
      <span class="game-hud-score-label">${t('gameplay.score')}</span>
      <span id="pr-hud-score" class="game-hud-score-val">0</span>
    </div>
    <div id="pr-hud-triage" class="game-hud-combo">
      <span>⚡</span>
      <span id="pr-hud-triage-val">0 / ${totalVentsTarget}</span>
    </div>
    <div id="pr-hud-combo" class="game-hud-combo">
      <span>🔥</span>
      <span id="pr-hud-combo-val">1x</span>
    </div>
  `;
  container.appendChild(hudBar);

  const scoreValEl = hudBar.querySelector('#pr-hud-score');
  const triageValEl = hudBar.querySelector('#pr-hud-triage-val');
  const comboEl = hudBar.querySelector('#pr-hud-combo');
  const comboValEl = hudBar.querySelector('#pr-hud-combo-val');

  function updateHUD(multiplier) {
    if (scoreValEl) scoreValEl.textContent = tracker.score;
    if (triageValEl) triageValEl.textContent = `${ventsCount} / ${totalVentsTarget}`;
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
  banner.id = 'pr-banner';
  banner.textContent = t('gameplay.prioritizerPrompt');
  container.appendChild(banner);

  // Gauges Dashboard Grid
  const dashboardGrid = document.createElement('div');
  dashboardGrid.className = `pr-dashboard-grid pr-cols-${numGauges}`;
  dashboardGrid.id = 'pr-dashboard-grid';
  container.appendChild(dashboardGrid);

  // Blackout Overlay for twist
  const blackoutOverlay = document.createElement('div');
  blackoutOverlay.className = 'pr-blackout-overlay';
  blackoutOverlay.id = 'pr-blackout-overlay';
  blackoutOverlay.innerHTML = `<span>${t('prioritizer.blackout')}</span>`;
  container.appendChild(blackoutOverlay);

  root.appendChild(container);

  function renderDashboardDom() {
    dashboardGrid.innerHTML = gauges.map((g, idx) => `
      <div class="pr-gauge-card card" id="pr-card-${g.id}">
        <div class="pr-gauge-header">
          <span class="pr-gauge-title">${t('prioritizer.lineLabel', { n: idx + 1 })}</span>
          <span class="pr-gauge-val" id="pr-val-${g.id}">0%</span>
        </div>
        <div class="pr-meter-track">
          <div class="pr-meter-fill" id="pr-fill-${g.id}" style="background: ${g.color};"></div>
          <div class="pr-danger-line"></div>
        </div>
        <button class="btn btn-secondary pr-vent-btn" data-gauge="${g.id}" type="button">
          ${t('prioritizer.ventBtn', { n: idx + 1 })}
        </button>
      </div>
    `).join('');

    gauges.forEach(g => {
      g.cardEl = dashboardGrid.querySelector(`#pr-card-${g.id}`);
      g.fillEl = dashboardGrid.querySelector(`#pr-fill-${g.id}`);
      g.valEl = dashboardGrid.querySelector(`#pr-val-${g.id}`);
    });

    dashboardGrid.querySelectorAll('.pr-vent-btn').forEach(b => {
      b.addEventListener('click', () => ventGauge(parseInt(b.dataset.gauge, 10)));
    });
  }

  function ventGauge(gaugeId) {
    if (!gameActive || isCancelled || hasFinished) return;
    const g = gauges.find(item => item.id === gaugeId);
    if (!g) return;

    const val = g.value;
    const now = performance.now();

    if (val >= 70 && val < 100) {
      ventsCount++;
      reactionTimes.push(g.dangerAt > 0 ? Math.round(now - g.dangerAt) : 650);
      perfectVents++;
      const res = tracker.registerHit(Math.max(1, 100 - val), 50);
      playCorrect(res.combo);
      triggerHaptic('success');
      showFloatingScore(g.cardEl, `+${res.earned} ⚡`);
      if (res.milestoneReached) {
        playComboMilestone(res.multiplier);
      }
      updateHUD(res.multiplier);
    } else if (val >= 35) {
      ventsCount++;
      reactionTimes.push(g.dangerAt > 0 ? Math.round(now - g.dangerAt) : 1100);
      const res = tracker.registerHit(200, 100);
      playTone(480, 'sine', 0.05);
      showFloatingScore(g.cardEl, `+${res.earned}`);
      updateHUD(res.multiplier);
    } else {
      playTone(280, 'sine', 0.05);
      return;
    }

    g.value = 0;
    g.dangerAt = 0;
    g.surgeUntil = 0;

    if (cfg.linked && gauges.length > 1) {
      const other = gauges[(gaugeId + 1) % gauges.length];
      other.value = Math.min(96, other.value + 14);
      if (other.value >= 60 && other.dangerAt === 0) {
        other.dangerAt = now;
      }
    }

    if (params.onProgress) {
      params.onProgress(ventsCount, totalVentsTarget);
    }

    if (ventsCount >= totalVentsTarget) {
      gameActive = false;
      hasFinished = true;
      safeTimeout(finishGame, 380);
    }
  }

  function handleOverflow(gauge) {
    if (!gameActive || hasFinished || isCancelled) return;
    overflowsCount++;
    const penalty = cfg.penalty || 15;

    tracker.score = Math.max(0, tracker.score - penalty);
    tracker.registerMiss();
    playWrong();
    triggerHaptic('heavy');
    if (gauge.cardEl) triggerScreenShake(gauge.cardEl);
    updateHUD(1);

    gauge.value = 35;
    gauge.dangerAt = 0;
    gauge.surgeUntil = 0;

    if (cfg.instantGameOver) {
      gameActive = false;
      hasFinished = true;
      cancelAnimationFrame(animFrameId);
      safeTimeout(finishGame, 320);
    }
  }

  let nextDoubleSurgeAt = 0;

  function gameLoop(now) {
    if (!gameActive || isCancelled || hasFinished) return;
    const dt = Math.min(50, now - lastTimestamp);
    lastTimestamp = now;

    const vol = cfg.fillVolatility || 'steady';

    if (vol === 'double_surge' && now > nextDoubleSurgeAt) {
      nextDoubleSurgeAt = now + 2600 + Math.random() * 1400;
      const idxA = Math.floor(Math.random() * gauges.length);
      const idxB = (idxA + 1 + Math.floor(Math.random() * Math.max(1, gauges.length - 1))) % gauges.length;
      gauges[idxA].surgeUntil = now + 950;
      if (gauges[idxB]) gauges[idxB].surgeUntil = now + 950;
    }

    if (vol === 'surging_pairs' && now > nextDoubleSurgeAt) {
      nextDoubleSurgeAt = now + 2400 + Math.random() * 1200;
      const idxA = Math.floor(Math.random() * gauges.length);
      const idxB = (idxA + 1) % gauges.length;
      gauges[idxA].surgeUntil = now + 900;
      gauges[idxB].surgeUntil = now + 900;
    }

    for (const g of gauges) {
      let speedMult = 1.0;

      if (vol === 'surging') {
        if (g.surgeUntil > now) {
          speedMult = 2.15;
        } else if (Math.random() < dt * 0.0014) {
          g.surgeUntil = now + 750;
          speedMult = 2.15;
        }
      } else if (vol === 'dynamic') {
        speedMult = 0.72 + 0.65 * (0.5 + 0.5 * Math.sin(now * 0.0022 + g.phaseOffset));
      } else if (vol === 'double_surge' || vol === 'surging_pairs') {
        speedMult = g.surgeUntil > now ? 2.2 : 0.92;
      } else if (vol === 'chaos') {
        speedMult = 0.75 + (0.5 + 0.5 * Math.sin(now * 0.004 + g.phaseOffset)) * 1.65;
        if (Math.random() < dt * 0.002) speedMult *= 1.5;
      }

      g.value += g.rate * dt * 0.1 * speedMult;

      if (g.value >= 60 && g.dangerAt === 0) {
        g.dangerAt = now;
      }

      if (g.value >= 100) {
        handleOverflow(g);
        if (!gameActive) return;
      }

      if (g.fillEl && g.valEl) {
        const clamped = Math.min(100, Math.max(0, g.value));
        const pct = Math.round(clamped);
        g.fillEl.style.transform = `scaleY(${(clamped / 100).toFixed(3)})`;
        g.valEl.textContent = `${pct}%`;

        if (pct >= 75) {
          g.fillEl.classList.add('gauge-critical');
        } else {
          g.fillEl.classList.remove('gauge-critical');
        }
      }
    }

    animFrameId = requestAnimationFrame(gameLoop);
  }

  function triggerBlackoutTwist() {
    if (!cfg.blackout || !gameActive || isCancelled) return;
    safeTimeout(() => {
      if (gameActive && !isCancelled) {
        blackoutOverlay.classList.add('active');
        safeTimeout(() => {
          blackoutOverlay.classList.remove('active');
          triggerBlackoutTwist();
        }, cfg.blackoutDurationMs || 2000);
      }
    }, 4000);
  }

  function startGame() {
    if (isCancelled) return;
    gameActive = true;
    lastTimestamp = performance.now();
    renderDashboardDom();
    if (params.onProgress) params.onProgress(0, totalVentsTarget);
    triggerBlackoutTwist();
    animFrameId = requestAnimationFrame(gameLoop);
  }

  function finishGame() {
    if (isCancelled) return;
    gameActive = false;
    hasFinished = true;
    cancelAnimationFrame(animFrameId);
    window.removeEventListener('keydown', onKeyDown);
    playComplete();
    triggerConfetti(root);

    const correctRatio = totalVentsTarget > 0
      ? Math.min(1, Math.max(0, (ventsCount - overflowsCount * 1.5) / totalVentsTarget))
      : 0;
    const medianRtMs = calculateMedian(reactionTimes);
    const speedBonus = Math.max(0, Math.min(20, Math.round(perfectVents * 1.5)));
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
    if (!gameActive || isCancelled || e.repeat) return;
    const idx = parseInt(e.key, 10) - 1;
    if (idx >= 0 && idx < gauges.length) {
      e.preventDefault();
      ventGauge(gauges[idx].id);
    }
  }

  window.addEventListener('keydown', onKeyDown);

  const cancelCountdown = runCountdown(root, () => {
    startGame();
  }, () => isCancelled);

  return function unmount() {
    isCancelled = true;
    gameActive = false;
    cancelCountdown();
    cancelAnimationFrame(animFrameId);
    clearAllTimeouts();
    window.removeEventListener('keydown', onKeyDown);
    root.innerHTML = '';
  };
}
