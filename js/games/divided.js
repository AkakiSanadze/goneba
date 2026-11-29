// Game: Divided Attention (გაყოფილი ყურადღება — Rail Switcher / Train Conductor)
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

export const id = 'divided';
export const domain = 'divided';

export function defaultParams() {
  return { level: 1, trials: 12 };
}

const ALL_COLORS = [
  { name: 'red', hex: '#ff3b30', sym: 'A' },
  { name: 'blue', hex: '#0a84ff', sym: 'B' },
  { name: 'green', hex: '#34c759', sym: 'C' },
  { name: 'yellow', hex: '#eab308', sym: 'D' }
];

export function mount(root, params, onFinish) {
  const level = clampLevel(params.level);
  const cfg = getLevelConfig(id, level);
  const totalTrains = params.trials || 12;
  let isCancelled = false;
  let gameActive = false;
  let animId = null;

  const nStations = cfg.stations || 2;
  const activeColors = ALL_COLORS.slice(0, nStations);
  const trainSpeed = cfg.speed || 1.3;
  const spawnIntervalMs = cfg.intervalMs || 3000;
  const isSimultaneous = !!cfg.simultaneous;

  const tracker = new ScoreTracker(140);
  let trainsSpawned = 0;
  let trainsFinished = 0;
  let correctDeliveries = 0;
  const correctDeliveryTimes = [];
  let activeTimeouts = [];
  let spawnAccMs = spawnIntervalMs; // Spawn first train immediately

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

  root.innerHTML = '';
  const container = document.createElement('div');
  container.className = 'game-workspace rail-game';

  const hudBar = document.createElement('div');
  hudBar.className = 'game-hud-bar';
  hudBar.innerHTML = `
    <div class="game-hud-score">
      <span class="game-hud-score-label">${t('gameplay.score')}</span>
      <span id="rail-hud-score" class="game-hud-score-val">0</span>
    </div>
    <div id="rail-hud-combo" class="game-hud-combo">
      <span aria-hidden="true">🔥</span>
      <span id="rail-hud-combo-val">1x</span>
    </div>
  `;
  container.appendChild(hudBar);

  const scoreValEl = hudBar.querySelector('#rail-hud-score');
  const comboEl = hudBar.querySelector('#rail-hud-combo');
  const comboValEl = hudBar.querySelector('#rail-hud-combo-val');

  function updateHUD(multiplier) {
    if (scoreValEl) scoreValEl.textContent = tracker.score;
    if (comboValEl) comboValEl.textContent = `${multiplier}x`;
    if (comboEl) {
      if (multiplier >= 4) comboEl.className = 'game-hud-combo active max-combo';
      else if (multiplier > 1) comboEl.className = 'game-hud-combo active';
      else comboEl.className = 'game-hud-combo';
    }
  }

  const promptEl = document.createElement('div');
  promptEl.className = 'game-instruction-banner';
  promptEl.textContent = t('gameplay.railPrompt');
  container.appendChild(promptEl);

  const canvasWrap = document.createElement('div');
  canvasWrap.className = 'rail-canvas-wrapper';
  const canvas = document.createElement('canvas');
  canvas.id = 'rail-canvas';
  canvasWrap.appendChild(canvas);
  container.appendChild(canvasWrap);

  const hintEl = document.createElement('div');
  hintEl.className = 'rail-instruction-hint';
  hintEl.textContent = t('divided.kbdHint');
  container.appendChild(hintEl);

  root.appendChild(container);

  const ctx = canvas.getContext('2d');
  let width = 480;
  let height = 360;

  function resizeCanvas() {
    const rect = canvasWrap.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = rect.width || 480;
    height = rect.height || 360;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  resizeCanvas();
  window.addEventListener('resize', resizeCanvas);

  const switches = [];
  if (nStations === 2) {
    switches.push({ id: 0, xRatio: 0.42, yRatio: 0.50, state: 0, radius: 24, label: '1' });
  } else if (nStations === 3) {
    switches.push({ id: 0, xRatio: 0.33, yRatio: 0.50, state: 0, radius: 24, label: '1' });
    switches.push({ id: 1, xRatio: 0.65, yRatio: 0.28, state: 0, radius: 22, label: '2' });
  } else {
    switches.push({ id: 0, xRatio: 0.30, yRatio: 0.50, state: 0, radius: 24, label: '1' });
    switches.push({ id: 1, xRatio: 0.62, yRatio: 0.26, state: 0, radius: 22, label: '2' });
    switches.push({ id: 2, xRatio: 0.62, yRatio: 0.74, state: 0, radius: 22, label: '3' });
  }

  function toggleSwitch(idx) {
    if (!gameActive || isCancelled) return;
    if (switches[idx]) {
      switches[idx].state = 1 - switches[idx].state;
      triggerHaptic('light');
      playTone(420 + idx * 120, 'sine', 0.05, 0.04);
    }
  }

  canvas.addEventListener('pointerdown', (e) => {
    if (!gameActive || isCancelled) return;
    const rect = canvas.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    const clickY = e.clientY - rect.top;

    // Pick single closest switch within tap radius
    let bestIdx = -1;
    let bestDist = Infinity;
    switches.forEach((sw, idx) => {
      const swX = sw.xRatio * width;
      const swY = sw.yRatio * height;
      const dist = Math.hypot(clickX - swX, clickY - swY);
      const hitRadius = Math.max(30, sw.radius * 1.4);
      if (dist <= hitRadius && dist < bestDist) {
        bestDist = dist;
        bestIdx = idx;
      }
    });
    if (bestIdx !== -1) {
      toggleSwitch(bestIdx);
    }
  });

  function onKeyDown(e) {
    if (!gameActive || isCancelled || e.repeat) return;
    if (e.key === '1') {
      e.preventDefault();
      toggleSwitch(0);
    } else if (e.key === '2' && switches.length > 1) {
      e.preventDefault();
      toggleSwitch(1);
    } else if (e.key === '3' && switches.length > 2) {
      e.preventDefault();
      toggleSwitch(2);
    }
  }
  window.addEventListener('keydown', onKeyDown);

  const trains = [];

  function doSpawnOneTrain(forceColor = null) {
    if (isCancelled || trainsSpawned >= totalTrains) return;
    trainsSpawned++;
    if (params.onProgress) {
      params.onProgress(trainsSpawned, totalTrains);
    }

    const colorObj = forceColor || activeColors[Math.floor(Math.random() * activeColors.length)];
    trains.push({
      id: trainsSpawned,
      color: colorObj,
      x: -30,
      y: height * 0.5,
      branch0: null,
      subBranch: null,
      spawnTime: performance.now()
    });
  }

  function spawnTrainWave() {
    if (isCancelled || trainsSpawned >= totalTrains) return;
    if (isSimultaneous && trainsSpawned + 1 < totalTrains) {
      const color1 = activeColors[Math.floor(Math.random() * (nStations / 2))];
      const color2 = activeColors[Math.floor(nStations / 2 + Math.random() * (nStations / 2))];
      doSpawnOneTrain(color1);
      safeTimeout(() => {
        if (!isCancelled && gameActive && trainsSpawned < totalTrains) {
          doSpawnOneTrain(color2);
        }
      }, 700);
    } else {
      doSpawnOneTrain();
    }
  }

  let lastTime = performance.now();

  function animate(now) {
    if (isCancelled || !gameActive) return;
    const dt = Math.min(32, Math.max(1, now - lastTime));
    lastTime = now;

    // Advance spawn clock inside RAF so backgrounded tabs never clump trains
    if (trainsSpawned < totalTrains) {
      spawnAccMs += dt;
      if (spawnAccMs >= spawnIntervalMs) {
        spawnAccMs = 0;
        spawnTrainWave();
      }
    }

    ctx.clearRect(0, 0, width, height);

    const stationH = Math.max(26, Math.floor(height / (nStations * 1.6)));
    const stationW = 36;
    const stRight = width - stationW - 6;

    const stationYs = [];
    for (let s = 0; s < nStations; s++) {
      const y = height * (0.16 + (s * 0.68) / (nStations - 1));
      stationYs.push(y);

      ctx.fillStyle = activeColors[s].hex;
      ctx.beginPath();
      ctx.roundRect(stRight, y - stationH / 2, stationW, stationH, 8);
      ctx.fill();

      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 13px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(activeColors[s].sym, stRight + stationW / 2, y);
    }

    ctx.lineWidth = 4;
    ctx.strokeStyle = '#9aa7b4';
    ctx.lineCap = 'round';

    const sw0X = switches[0].xRatio * width;
    const sw0Y = switches[0].yRatio * height;

    ctx.beginPath();
    ctx.moveTo(0, sw0Y);
    ctx.lineTo(sw0X, sw0Y);
    ctx.stroke();

    if (nStations === 2) {
      ctx.beginPath();
      ctx.moveTo(sw0X, sw0Y);
      ctx.bezierCurveTo(sw0X + 50, sw0Y, sw0X + 60, stationYs[0], stRight, stationYs[0]);
      ctx.moveTo(sw0X, sw0Y);
      ctx.bezierCurveTo(sw0X + 50, sw0Y, sw0X + 60, stationYs[1], stRight, stationYs[1]);
      ctx.stroke();
    } else if (nStations === 3) {
      const sw1X = switches[1].xRatio * width;
      const sw1Y = switches[1].yRatio * height;
      ctx.beginPath();
      ctx.moveTo(sw0X, sw0Y);
      ctx.bezierCurveTo(sw0X + 50, sw0Y, sw0X + 60, stationYs[2], stRight, stationYs[2]);
      ctx.moveTo(sw0X, sw0Y);
      ctx.bezierCurveTo(sw0X + 45, sw0Y, sw1X - 45, sw1Y, sw1X, sw1Y);
      ctx.moveTo(sw1X, sw1Y);
      ctx.bezierCurveTo(sw1X + 40, sw1Y, sw1X + 50, stationYs[0], stRight, stationYs[0]);
      ctx.moveTo(sw1X, sw1Y);
      ctx.bezierCurveTo(sw1X + 40, sw1Y, sw1X + 50, stationYs[1], stRight, stationYs[1]);
      ctx.stroke();
    } else {
      const sw1X = switches[1].xRatio * width;
      const sw1Y = switches[1].yRatio * height;
      const sw2X = switches[2].xRatio * width;
      const sw2Y = switches[2].yRatio * height;
      ctx.beginPath();
      ctx.moveTo(sw0X, sw0Y);
      ctx.bezierCurveTo(sw0X + 40, sw0Y, sw1X - 40, sw1Y, sw1X, sw1Y);
      ctx.moveTo(sw0X, sw0Y);
      ctx.bezierCurveTo(sw0X + 40, sw0Y, sw2X - 40, sw2Y, sw2X, sw2Y);
      ctx.moveTo(sw1X, sw1Y);
      ctx.bezierCurveTo(sw1X + 35, sw1Y, sw1X + 45, stationYs[0], stRight, stationYs[0]);
      ctx.moveTo(sw1X, sw1Y);
      ctx.bezierCurveTo(sw1X + 35, sw1Y, sw1X + 45, stationYs[1], stRight, stationYs[1]);
      ctx.moveTo(sw2X, sw2Y);
      ctx.bezierCurveTo(sw2X + 35, sw2Y, sw2X + 45, stationYs[2], stRight, stationYs[2]);
      ctx.moveTo(sw2X, sw2Y);
      ctx.bezierCurveTo(sw2X + 35, sw2Y, sw2X + 45, stationYs[3], stRight, stationYs[3]);
      ctx.stroke();
    }

    switches.forEach((sw) => {
      const swX = sw.xRatio * width;
      const swY = sw.yRatio * height;

      ctx.save();
      ctx.beginPath();
      ctx.arc(swX, swY, sw.radius, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.96)';
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#0a84ff';
      ctx.stroke();

      ctx.translate(swX, swY);
      const angle = sw.state === 0 ? -0.45 : 0.45;
      ctx.rotate(angle);
      ctx.beginPath();
      ctx.moveTo(-10, 0);
      ctx.lineTo(10, 0);
      ctx.lineTo(5, -4);
      ctx.strokeStyle = '#1d1d1f';
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.restore();

      ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
      ctx.beginPath();
      ctx.arc(swX, swY - sw.radius - 8, 10, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 12px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(sw.label, swX, swY - sw.radius - 8);
    });

    // Scale speed with width so 320px phones and 580px desktops have fair reaction time
    const widthScale = width / 480;

    for (let i = trains.length - 1; i >= 0; i--) {
      const train = trains[i];
      train.x += trainSpeed * widthScale * (dt / 16);

      if (nStations === 2) {
        if (train.x < sw0X) {
          train.y = sw0Y;
        } else {
          if (train.branch0 === null) train.branch0 = switches[0].state;
          const targetY = train.branch0 === 0 ? stationYs[0] : stationYs[1];
          const prog = Math.min(1, (train.x - sw0X) / (stRight - sw0X));
          train.y = sw0Y + (targetY - sw0Y) * (prog * prog * (3 - 2 * prog));
        }
      } else if (nStations === 3) {
        const sw1X = switches[1].xRatio * width;
        const sw1Y = switches[1].yRatio * height;
        if (train.x < sw0X) {
          train.y = sw0Y;
        } else {
          if (train.branch0 === null) train.branch0 = switches[0].state;
          if (train.branch0 === 1) {
            const prog = Math.min(1, (train.x - sw0X) / (stRight - sw0X));
            train.y = sw0Y + (stationYs[2] - sw0Y) * (prog * prog * (3 - 2 * prog));
          } else if (train.x < sw1X) {
            const prog = (train.x - sw0X) / (sw1X - sw0X);
            train.y = sw0Y + (sw1Y - sw0Y) * (prog * prog * (3 - 2 * prog));
          } else {
            if (train.subBranch === null) train.subBranch = switches[1].state;
            const targetY = train.subBranch === 0 ? stationYs[0] : stationYs[1];
            const prog = Math.min(1, (train.x - sw1X) / (stRight - sw1X));
            train.y = sw1Y + (targetY - sw1Y) * (prog * prog * (3 - 2 * prog));
          }
        }
      } else {
        const sw1X = switches[1].xRatio * width;
        const sw1Y = switches[1].yRatio * height;
        const sw2X = switches[2].xRatio * width;
        const sw2Y = switches[2].yRatio * height;

        if (train.x < sw0X) {
          train.y = sw0Y;
        } else {
          if (train.branch0 === null) train.branch0 = switches[0].state;
          if (train.branch0 === 0) {
            if (train.x < sw1X) {
              const prog = (train.x - sw0X) / (sw1X - sw0X);
              train.y = sw0Y + (sw1Y - sw0Y) * (prog * prog * (3 - 2 * prog));
            } else {
              if (train.subBranch === null) train.subBranch = switches[1].state;
              const targetY = train.subBranch === 0 ? stationYs[0] : stationYs[1];
              const prog = Math.min(1, (train.x - sw1X) / (stRight - sw1X));
              train.y = sw1Y + (targetY - sw1Y) * (prog * prog * (3 - 2 * prog));
            }
          } else {
            if (train.x < sw2X) {
              const prog = (train.x - sw0X) / (sw2X - sw0X);
              train.y = sw0Y + (sw2Y - sw0Y) * (prog * prog * (3 - 2 * prog));
            } else {
              if (train.subBranch === null) train.subBranch = switches[2].state;
              const targetY = train.subBranch === 0 ? stationYs[2] : stationYs[3];
              const prog = Math.min(1, (train.x - sw2X) / (stRight - sw2X));
              train.y = sw2Y + (targetY - sw2Y) * (prog * prog * (3 - 2 * prog));
            }
          }
        }
      }

      if (train.x >= stRight - 4) {
        trains.splice(i, 1);
        trainsFinished++;
        const rt = performance.now() - train.spawnTime;

        let arrivedIndex = 0;
        if (nStations === 2) {
          arrivedIndex = train.branch0 === 0 ? 0 : 1;
        } else if (nStations === 3) {
          arrivedIndex = train.branch0 === 1 ? 2 : (train.subBranch === 0 ? 0 : 1);
        } else {
          arrivedIndex = train.branch0 === 0
            ? (train.subBranch === 0 ? 0 : 1)
            : (train.subBranch === 0 ? 2 : 3);
        }

        const isCorrect = activeColors[arrivedIndex]?.name === train.color.name;

        if (isCorrect) {
          correctDeliveries++;
          correctDeliveryTimes.push(rt);
          const res = tracker.registerHit(rt, 8000);
          updateHUD(res.multiplier);
          playCorrect(res.combo);
          triggerHaptic('light');
          if (res.milestoneReached) playComboMilestone(res.multiplier);
          showFloatingScore(canvasWrap, `+${res.earned}${res.multiplier > 1 ? ` (${res.multiplier}x)` : ''}`, res.multiplier > 1);
        } else {
          const res = tracker.registerMiss();
          updateHUD(res.multiplier);
          playWrong();
          triggerHaptic('error');
          triggerScreenShake(container);
        }

        if (trainsFinished >= totalTrains) {
          safeTimeout(finishGame, 500);
        }
        continue;
      }

      ctx.save();
      ctx.translate(train.x, train.y);
      ctx.fillStyle = train.color.hex;
      ctx.shadowColor = train.color.hex;
      ctx.shadowBlur = 8;
      ctx.beginPath();
      ctx.roundRect(-16, -10, 32, 20, 6);
      ctx.fill();

      ctx.fillStyle = '#ffffff';
      ctx.shadowBlur = 0;
      ctx.font = 'bold 12px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(train.color.sym, 0, 1);

      ctx.fillStyle = '#1c1c1e';
      ctx.fillRect(-12, 10, 6, 3);
      ctx.fillRect(6, 10, 6, 3);
      ctx.fillRect(-12, -13, 6, 3);
      ctx.fillRect(6, -13, 6, 3);
      ctx.restore();
    }

    animId = requestAnimationFrame(animate);
  }

  function finishGame() {
    gameActive = false;
    if (animId) cancelAnimationFrame(animId);
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('resize', resizeCanvas);
    playComplete();
    triggerConfetti(root);

    const correctRatio = totalTrains > 0 ? Math.min(1, correctDeliveries / totalTrains) : 0;
    const medianRtMs = calculateMedian(correctDeliveryTimes);
    const speedBonus = medianRtMs !== null
      ? Math.max(0, Math.min(20, Math.round((5000 - medianRtMs) / 60)))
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
    gameActive = true;
    lastTime = performance.now();
    animId = requestAnimationFrame(animate);
  }, () => isCancelled);

  return function unmount() {
    isCancelled = true;
    gameActive = false;
    cancelCountdown();
    clearAllTimeouts();
    if (animId) cancelAnimationFrame(animId);
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('resize', resizeCanvas);
    root.innerHTML = '';
  };
}
