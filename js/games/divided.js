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

export const id = 'divided';
export const domain = 'divided';

export function defaultParams() {
  return { level: 1, trials: 12 };
}

const COLORS = [
  { name: 'red', hex: '#ff3b30' },
  { name: 'blue', hex: '#0a84ff' },
  { name: 'green', hex: '#34c759' }
];

export function mount(root, params, onFinish) {
  const level = Math.min(10, Math.max(1, params.level || 1));
  const totalTrains = params.trials || 12;
  let isCancelled = false;
  let animId = null;

  const tracker = new ScoreTracker(140);
  let trainsSpawned = 0;
  let trainsFinished = 0;
  let correctDeliveries = 0;
  const deliveryTimes = [];

  // Setup DOM container
  root.innerHTML = '';
  const container = document.createElement('div');
  container.className = 'game-workspace rail-game';

  // HUD bar
  const hudBar = document.createElement('div');
  hudBar.className = 'game-hud-bar';
  hudBar.innerHTML = `
    <div class="game-hud-score">
      <span class="game-hud-score-label">${t('gameplay.score')}</span>
      <span id="rail-hud-score" class="game-hud-score-val">0</span>
    </div>
    <div id="rail-hud-combo" class="game-hud-combo">
      <span>🔥</span>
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
  const promptEl = document.createElement('div');
  promptEl.className = 'game-instruction-banner';
  promptEl.textContent = t('gameplay.railPrompt');
  container.appendChild(promptEl);

  // Canvas Wrapper
  const canvasWrap = document.createElement('div');
  canvasWrap.className = 'rail-canvas-wrapper';
  const canvas = document.createElement('canvas');
  canvas.id = 'rail-canvas';
  canvasWrap.appendChild(canvas);
  container.appendChild(canvasWrap);

  const hintEl = document.createElement('div');
  hintEl.className = 'rail-instruction-hint';
  hintEl.textContent = 'კლავიატურა: [1] და [2] გადართავს ისრებს';
  container.appendChild(hintEl);

  root.appendChild(container);

  // Setup Canvas resolution & dimensions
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
    ctx.scale(dpr, dpr);
  }
  resizeCanvas();

  // Rail Geometry:
  // Train enters at x = 0, y = H / 2
  // Switch 1 at x = W * 0.35, y = H / 2 -> toggles Branch Up (to Switch 2 or Top Station) or Down (Bottom Station)
  // Switch 2 at x = W * 0.65, y = H * 0.28 -> toggles Top (Red) or Middle (Blue)
  // Stations on right (x = W - 25):
  // Station 0: Top (Red)
  // Station 1: Middle (Blue)
  // Station 2: Bottom (Green)

  const switches = [
    { id: 0, xRatio: 0.33, yRatio: 0.50, state: 0, radius: 24, label: '1' }, // 0: up, 1: down
    { id: 1, xRatio: 0.65, yRatio: 0.28, state: 0, radius: 22, label: '2' }  // 0: top, 1: middle
  ];

  function toggleSwitch(switchIdx) {
    if (switches[switchIdx]) {
      switches[switchIdx].state = 1 - switches[switchIdx].state;
      triggerHaptic('light');
      playTone(420 + switchIdx * 120, 'sine', 0.05, 0.04);
    }
  }

  // Pointer click on switches
  canvas.addEventListener('pointerdown', (e) => {
    const rect = canvas.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    const clickY = e.clientY - rect.top;

    switches.forEach((sw, idx) => {
      const swX = sw.xRatio * width;
      const swY = sw.yRatio * height;
      const dist = Math.hypot(clickX - swX, clickY - swY);
      if (dist <= sw.radius * 1.5) {
        toggleSwitch(idx);
      }
    });
  });

  // Keyboard shortcut listener: 1, 2
  function onKeyDown(e) {
    if (e.key === '1') {
      e.preventDefault();
      toggleSwitch(0);
    } else if (e.key === '2') {
      e.preventDefault();
      toggleSwitch(1);
    }
  }
  window.addEventListener('keydown', onKeyDown);

  // Train state
  const trains = [];
  const speed = 1.1 + level * 0.16;

  function spawnTrain() {
    if (isCancelled || trainsSpawned >= totalTrains) return;
    trainsSpawned++;
    if (params.onProgress) {
      params.onProgress(trainsSpawned, totalTrains);
    }

    const colorObj = COLORS[Math.floor(Math.random() * COLORS.length)];
    trains.push({
      id: trainsSpawned,
      color: colorObj,
      x: -30,
      y: height * 0.5,
      pathBranch: null,
      spawnTime: performance.now(),
      finished: false
    });

    if (trainsSpawned < totalTrains) {
      const intervalMs = Math.max(2200, 4800 - level * 260);
      setTimeout(spawnTrain, intervalMs);
    }
  }

  // Animation Loop
  let lastTime = performance.now();

  function animate(now) {
    if (isCancelled) return;
    const dt = Math.min(32, now - lastTime);
    lastTime = now;

    // Clear background
    ctx.clearRect(0, 0, width, height);

    // Draw Stations on the Right
    const stationH = height * 0.22;
    const stationW = 34;
    const stRight = width - stationW - 6;

    // Station 0: Red (top)
    const st0Y = height * 0.16;
    ctx.fillStyle = COLORS[0].hex;
    ctx.beginPath();
    ctx.roundRect(stRight, st0Y - stationH / 2, stationW, stationH, 8);
    ctx.fill();

    // Station 1: Blue (middle)
    const st1Y = height * 0.44;
    ctx.fillStyle = COLORS[1].hex;
    ctx.beginPath();
    ctx.roundRect(stRight, st1Y - stationH / 2, stationW, stationH, 8);
    ctx.fill();

    // Station 2: Green (bottom)
    const st2Y = height * 0.80;
    ctx.fillStyle = COLORS[2].hex;
    ctx.beginPath();
    ctx.roundRect(stRight, st2Y - stationH / 2, stationW, stationH, 8);
    ctx.fill();

    // Draw Rails
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#9aa7b4';
    ctx.lineCap = 'round';

    const sw0X = switches[0].xRatio * width;
    const sw0Y = switches[0].yRatio * height;
    const sw1X = switches[1].xRatio * width;
    const sw1Y = switches[1].yRatio * height;

    // Main entrance track to Switch 0
    ctx.beginPath();
    ctx.moveTo(0, sw0Y);
    ctx.lineTo(sw0X, sw0Y);
    ctx.stroke();

    // Switch 0 branch down to Station 2
    ctx.beginPath();
    ctx.moveTo(sw0X, sw0Y);
    ctx.bezierCurveTo(sw0X + 50, sw0Y, sw0X + 60, st2Y, stRight, st2Y);
    ctx.stroke();

    // Switch 0 branch up to Switch 1
    ctx.beginPath();
    ctx.moveTo(sw0X, sw0Y);
    ctx.bezierCurveTo(sw0X + 50, sw0Y, sw1X - 50, sw1Y, sw1X, sw1Y);
    ctx.stroke();

    // Switch 1 branch up to Station 0
    ctx.beginPath();
    ctx.moveTo(sw1X, sw1Y);
    ctx.bezierCurveTo(sw1X + 40, sw1Y, sw1X + 50, st0Y, stRight, st0Y);
    ctx.stroke();

    // Switch 1 branch down to Station 1
    ctx.beginPath();
    ctx.moveTo(sw1X, sw1Y);
    ctx.bezierCurveTo(sw1X + 40, sw1Y, sw1X + 50, st1Y, stRight, st1Y);
    ctx.stroke();

    // Draw Switches (Interactive Turnouts)
    switches.forEach((sw) => {
      const swX = sw.xRatio * width;
      const swY = sw.yRatio * height;

      ctx.save();
      ctx.beginPath();
      ctx.arc(swX, swY, sw.radius, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.95)';
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#0a84ff';
      ctx.stroke();

      // Lever/Arrow indicator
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

      // Key label above switch
      ctx.fillStyle = '#1d1d1f';
      ctx.font = 'bold 12px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(sw.label, swX, swY - sw.radius - 4);
    });

    // Update & Draw Trains
    for (let i = trains.length - 1; i >= 0; i--) {
      const train = trains[i];
      if (train.finished) continue;

      train.x += speed * (dt / 16);

      // Trajectory calculation based on switches
      if (train.x < sw0X) {
        train.y = sw0Y;
      } else {
        if (train.pathBranch === null) {
          train.pathBranch = switches[0].state; // 0: top/up, 1: bottom/down
        }

        if (train.pathBranch === 1) {
          // Going to Station 2 (Green)
          const prog = Math.min(1, (train.x - sw0X) / (stRight - sw0X));
          train.y = sw0Y + (st2Y - sw0Y) * (prog * prog * (3 - 2 * prog));
        } else {
          // Heading toward Switch 1
          if (train.x < sw1X) {
            const prog = (train.x - sw0X) / (sw1X - sw0X);
            train.y = sw0Y + (sw1Y - sw0Y) * (prog * prog * (3 - 2 * prog));
          } else {
            if (train.subBranch === undefined) {
              train.subBranch = switches[1].state; // 0: Station 0 (Red), 1: Station 1 (Blue)
            }
            const targetY = train.subBranch === 0 ? st0Y : st1Y;
            const prog = Math.min(1, (train.x - sw1X) / (stRight - sw1X));
            train.y = sw1Y + (targetY - sw1Y) * (prog * prog * (3 - 2 * prog));
          }
        }
      }

      // Check arrival at station
      if (train.x >= stRight - 4) {
        train.finished = true;
        trainsFinished++;
        const rt = performance.now() - train.spawnTime;
        deliveryTimes.push(rt);

        // Determine destination station color
        let arrivedColor = COLORS[2].name; // green
        if (train.pathBranch === 0) {
          arrivedColor = train.subBranch === 0 ? COLORS[0].name : COLORS[1].name;
        }

        const isCorrect = arrivedColor === train.color.name;
        if (isCorrect) {
          correctDeliveries++;
          const res = tracker.registerHit(rt, 8000);
          updateHUD(res.multiplier);
          playCorrect(res.combo);
          triggerHaptic('light');

          if (res.multiplier > 1 && res.combo % 3 === 0) {
            playComboMilestone(res.multiplier);
          }

          showFloatingScore(canvasWrap, `+${res.earned}${res.multiplier > 1 ? ` (${res.multiplier}x)` : ''}`, res.multiplier > 1);
        } else {
          const res = tracker.registerMiss();
          updateHUD(res.multiplier);
          playWrong();
          triggerHaptic('error');
          triggerScreenShake(container);
        }

        if (trainsFinished >= totalTrains) {
          setTimeout(finishGame, 600);
        }
      }

      // Draw Train Carriage
      ctx.save();
      ctx.translate(train.x, train.y);
      ctx.fillStyle = train.color.hex;
      ctx.shadowColor = train.color.hex;
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.roundRect(-16, -10, 32, 20, 6);
      ctx.fill();

      // Carriage Wheels
      ctx.fillStyle = '#1c1c1e';
      ctx.shadowBlur = 0;
      ctx.fillRect(-12, 10, 6, 3);
      ctx.fillRect(6, 10, 6, 3);
      ctx.fillRect(-12, -13, 6, 3);
      ctx.fillRect(6, -13, 6, 3);
      ctx.restore();
    }

    animId = requestAnimationFrame(animate);
  }

  function finishGame() {
    if (animId) cancelAnimationFrame(animId);
    playComplete();
    triggerConfetti(root);

    const correctRatio = totalTrains > 0 ? (correctDeliveries / totalTrains) : 0;
    const medianRtMs = calculateMedian(deliveryTimes) || 3500;

    const speedBonus = Math.max(0, Math.min(25, Math.round((5000 - medianRtMs) / 60)));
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

  const cancelCountdown = runCountdown(root, () => {
    lastTime = performance.now();
    animId = requestAnimationFrame(animate);
    spawnTrain();
  }, () => isCancelled);

  return function unmount() {
    isCancelled = true;
    cancelCountdown();
    if (animId) cancelAnimationFrame(animId);
    window.removeEventListener('keydown', onKeyDown);
    root.innerHTML = '';
  };
}
