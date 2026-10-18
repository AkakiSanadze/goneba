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
  let animFrameId = null;
  let lastTimestamp = 0;

  const numGauges = cfg.gaugeCount || 3;
  const gauges = [];
  for (let i = 0; i < numGauges; i++) {
    gauges.push({
      id: i,
      value: 10 + Math.random() * 25,
      rate: (0.12 + Math.random() * 0.15) * (cfg.fillSpeed || 1.0),
      color: GAUGE_COLORS[i % GAUGE_COLORS.length]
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
  blackoutOverlay.innerHTML = `<span>⚡ BLACKOUT ⚡</span>`;
  container.appendChild(blackoutOverlay);

  root.appendChild(container);

  function renderDashboardDom() {
    dashboardGrid.innerHTML = gauges.map((g, idx) => `
      <div class="pr-gauge-card card" id="pr-card-${g.id}">
        <div class="pr-gauge-header">
          <span class="pr-gauge-title">ხაზი ${idx + 1}</span>
          <span class="pr-gauge-val" id="pr-val-${g.id}">0%</span>
        </div>
        <div class="pr-meter-track">
          <div class="pr-meter-fill" id="pr-fill-${g.id}" style="background: ${g.color};"></div>
          <div class="pr-danger-line"></div>
        </div>
        <button class="btn btn-secondary pr-vent-btn" data-gauge="${g.id}" type="button">
          VENT [${idx + 1}]
        </button>
      </div>
    `).join('');

    const btns = dashboardGrid.querySelectorAll('.pr-vent-btn');
    btns.forEach(b => {
      b.addEventListener('click', () => ventGauge(parseInt(b.dataset.gauge, 10)));
    });
  }

  function ventGauge(gaugeId) {
    if (!gameActive || isCancelled) return;
    const g = gauges.find(item => item.id === gaugeId);
    if (!g) return;

    const val = g.value;
    const cardEl = document.getElementById(`pr-card-${g.id}`);

    if (val >= 70 && val < 100) {
      // Optimal Danger Triage!
      ventsCount++;
      reactionTimes.push(1000);
      perfectVents++;
      const res = tracker.registerHit(100 - val, 50);
      playCorrect();
      triggerHaptic('success');
      showFloatingScore(cardEl, `+${res.earned} ⚡`);
      if (res.multiplier > 1 && res.combo % 3 === 0) {
        playComboMilestone(res.multiplier);
      }
      updateHUD(res.multiplier);
    } else if (val >= 35) {
      // Normal vent
      ventsCount++;
      reactionTimes.push(1000);
      const res = tracker.registerHit(200, 100);
      playTone(480, 0.05);
      showFloatingScore(cardEl, `+${res.earned}`);
      updateHUD(res.multiplier);
    } else {
      // Too early (val < 35): no triage progress
      playTone(280, 0.05);
      return;
    }

    g.value = 0; // Vent reset!

    // Linked twist: Venting A slightly raises B
    if (cfg.linked && gauges.length > 1) {
      const other = gauges[(gaugeId + 1) % gauges.length];
      other.value = Math.min(96, other.value + 15);
    }

    if (params.onProgress) {
      params.onProgress(ventsCount, totalVentsTarget);
    }

    if (ventsCount >= totalVentsTarget) {
      gameActive = false;
      safeTimeout(finishGame, 400);
    }
  }

  function handleOverflow(gauge) {
    overflowsCount++;
    const cardEl = document.getElementById(`pr-card-${gauge.id}`);
    const penalty = cfg.penalty || 15;

    tracker.score = Math.max(0, tracker.score - penalty);
    tracker.registerMiss();
    playWrong();
    triggerHaptic('heavy');
    if (cardEl) triggerScreenShake(cardEl);
    updateHUD(1);

    gauge.value = 35; // Reset after leak

    if (cfg.instantGameOver) {
      safeTimeout(finishGame, 300);
    }
  }

  function gameLoop(now) {
    if (!gameActive || isCancelled) return;
    const dt = Math.min(50, now - lastTimestamp);
    lastTimestamp = now;

    for (const g of gauges) {
      // Dynamic surging volatility
      let speedMult = 1.0;
      if (cfg.fillVolatility === 'surging' && Math.random() < 0.03) {
        speedMult = 2.2;
      } else if (cfg.fillVolatility === 'chaos') {
        speedMult = 0.8 + Math.random() * 2.5;
      }

      g.value += g.rate * dt * 0.1 * speedMult;

      if (g.value >= 100) {
        handleOverflow(g);
      }

      // Update UI elements
      const fillEl = document.getElementById(`pr-fill-${g.id}`);
      const valEl = document.getElementById(`pr-val-${g.id}`);
      if (fillEl && valEl) {
        const pct = Math.min(100, Math.round(g.value));
        fillEl.style.height = `${pct}%`;
        valEl.textContent = `${pct}%`;

        if (pct >= 75) {
          fillEl.classList.add('gauge-critical');
        } else {
          fillEl.classList.remove('gauge-critical');
        }
      }
    }

    animFrameId = requestAnimationFrame(gameLoop);
  }

  function triggerBlackoutTwist() {
    if (!cfg.blackout) return;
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
    gameActive = true;
    lastTimestamp = performance.now();
    renderDashboardDom();
    triggerBlackoutTwist();
    animFrameId = requestAnimationFrame(gameLoop);
  }

  function finishGame() {
    gameActive = false;
    cancelAnimationFrame(animFrameId);
    playComplete();
    triggerConfetti(root);

    const correctRatio = totalVentsTarget > 0 ? Math.max(0, (ventsCount - overflowsCount * 1.5) / totalVentsTarget) : 0;
    const medianRtMs = calculateMedian(reactionTimes) || 1200;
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
    if (!gameActive) return;
    const idx = parseInt(e.key, 10) - 1;
    if (idx >= 0 && idx < gauges.length) {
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
