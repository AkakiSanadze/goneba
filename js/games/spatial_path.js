// Game 14: Spatial Path (ლაბირინთის გეზი — Maze Route Planner)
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

export const id = 'spatial_path';
export const domain = 'spatial_path';

export function defaultParams() {
  return { level: 1, trials: 3 };
}

// Maze cell structure: walls: { top, right, bottom, left }
function generateMaze(gridSize) {
  const grid = [];
  for (let y = 0; y < gridSize; y++) {
    const row = [];
    for (let x = 0; x < gridSize; x++) {
      row.push({
        x,
        y,
        visited: false,
        walls: { top: true, right: true, bottom: true, left: true }
      });
    }
    grid.push(row);
  }

  // Recursive Backtracker algorithm
  const stack = [];
  const startCell = grid[0][0];
  startCell.visited = true;
  stack.push(startCell);

  while (stack.length > 0) {
    const current = stack[stack.length - 1];
    const neighbors = [];

    const dirs = [
      { dx: 0, dy: -1, wall: 'top', opp: 'bottom' },
      { dx: 1, dy: 0, wall: 'right', opp: 'left' },
      { dx: 0, dy: 1, wall: 'bottom', opp: 'top' },
      { dx: -1, dy: 0, wall: 'left', opp: 'right' }
    ];

    for (const d of dirs) {
      const nx = current.x + d.dx;
      const ny = current.y + d.dy;
      if (nx >= 0 && nx < gridSize && ny >= 0 && ny < gridSize) {
        if (!grid[ny][nx].visited) {
          neighbors.push({ cell: grid[ny][nx], wall: d.wall, opp: d.opp });
        }
      }
    }

    if (neighbors.length > 0) {
      const next = neighbors[Math.floor(Math.random() * neighbors.length)];
      current.walls[next.wall] = false;
      next.cell.walls[next.opp] = false;
      next.cell.visited = true;
      stack.push(next.cell);
    } else {
      stack.pop();
    }
  }

  // Braid 15% of dead ends to provide multiple routing choices
  for (let y = 0; y < gridSize; y++) {
    for (let x = 0; x < gridSize; x++) {
      const c = grid[y][x];
      const wallCount = (c.walls.top ? 1 : 0) + (c.walls.right ? 1 : 0) + (c.walls.bottom ? 1 : 0) + (c.walls.left ? 1 : 0);
      if (wallCount >= 3 && Math.random() < 0.25) {
        if (x < gridSize - 1 && c.walls.right) {
          c.walls.right = false;
          grid[y][x + 1].walls.left = false;
        } else if (y < gridSize - 1 && c.walls.bottom) {
          c.walls.bottom = false;
          grid[y + 1][x].walls.top = false;
        }
      }
    }
  }

  return grid;
}

// Shortest path length between two points using BFS
function bfsDistance(grid, startX, startY, endX, endY) {
  const gridSize = grid.length;
  const queue = [{ x: startX, y: startY, dist: 0 }];
  const visited = new Set();
  visited.add(`${startX},${startY}`);

  while (queue.length > 0) {
    const { x, y, dist } = queue.shift();
    if (x === endX && y === endY) return dist;

    const cell = grid[y][x];
    const moves = [
      { dx: 0, dy: -1, can: !cell.walls.top },
      { dx: 1, dy: 0, can: !cell.walls.right },
      { dx: 0, dy: 1, can: !cell.walls.bottom },
      { dx: -1, dy: 0, can: !cell.walls.left }
    ];

    for (const m of moves) {
      if (m.can) {
        const nx = x + m.dx;
        const ny = y + m.dy;
        const key = `${nx},${ny}`;
        if (nx >= 0 && nx < gridSize && ny >= 0 && ny < gridSize && !visited.has(key)) {
          visited.add(key);
          queue.push({ x: nx, y: ny, dist: dist + 1 });
        }
      }
    }
  }
  return (gridSize * 2); // Fallback
}

export function mount(root, params, onFinish) {
  const level = clampLevel(params.level);
  const cfg = getLevelConfig(id, level);
  const totalRounds = params.trials || 3;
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
  let currentRound = 0;
  let roundsWon = 0;
  const roundDurations = [];
  let roundStartTime = 0;
  let roundActive = false;

  const gridSize = cfg.gridSize || 6;
  let grid = null;
  let player = { x: 0, y: 0 };
  let exit = { x: gridSize - 1, y: gridSize - 1 };
  let checkpoints = [];
  let currentCheckpointIndex = 0;
  let stepsTaken = 0;
  let maxAllowedSteps = 20;
  let breadcrumbs = [];
  let hideWalls = false;
  let laserGateOpen = true;

  root.innerHTML = '';
  const container = document.createElement('div');
  container.className = 'game-workspace spatial-path-game';

  // HUD bar
  const hudBar = document.createElement('div');
  hudBar.className = 'game-hud-bar';
  hudBar.innerHTML = `
    <div class="game-hud-score">
      <span class="game-hud-score-label">${t('gameplay.score')}</span>
      <span id="sp-hud-score" class="game-hud-score-val">0</span>
    </div>
    <div id="sp-hud-steps" class="game-hud-combo">
      <span>👣</span>
      <span id="sp-hud-steps-val">20</span>
    </div>
    <div id="sp-hud-combo" class="game-hud-combo">
      <span>🔥</span>
      <span id="sp-hud-combo-val">1x</span>
    </div>
  `;
  container.appendChild(hudBar);

  const scoreValEl = hudBar.querySelector('#sp-hud-score');
  const stepsValEl = hudBar.querySelector('#sp-hud-steps-val');
  const comboEl = hudBar.querySelector('#sp-hud-combo');
  const comboValEl = hudBar.querySelector('#sp-hud-combo-val');

  function updateHUD(multiplier) {
    if (scoreValEl) scoreValEl.textContent = tracker.score;
    if (stepsValEl) stepsValEl.textContent = `${Math.max(0, maxAllowedSteps - stepsTaken)}`;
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
  banner.id = 'sp-banner';
  banner.textContent = t('gameplay.mazePrompt');
  container.appendChild(banner);

  // Canvas container
  const canvasWrap = document.createElement('div');
  canvasWrap.className = 'sp-canvas-wrap card';
  const canvas = document.createElement('canvas');
  canvas.width = 340;
  canvas.height = 340;
  canvasWrap.appendChild(canvas);
  container.appendChild(canvasWrap);
  const ctx = canvas.getContext('2d');

  // Controls D-Pad
  const dpadWrap = document.createElement('div');
  dpadWrap.className = 'sp-dpad-wrap';
  dpadWrap.innerHTML = `
    <div class="sp-dpad">
      <button class="btn btn-secondary sp-dpad-btn" data-dir="up" type="button" aria-label="Up">▲</button>
      <div class="sp-dpad-row">
        <button class="btn btn-secondary sp-dpad-btn" data-dir="left" type="button" aria-label="Left">◀</button>
        <button class="btn btn-secondary sp-dpad-btn" data-dir="down" type="button" aria-label="Down">▼</button>
        <button class="btn btn-secondary sp-dpad-btn" data-dir="right" type="button" aria-label="Right">▶</button>
      </div>
    </div>
  `;
  container.appendChild(dpadWrap);

  root.appendChild(container);

  function placeCheckpoints(count) {
    const pts = [];
    const used = new Set();
    used.add('0,0');
    used.add(`${gridSize - 1},${gridSize - 1}`);

    let attempts = 0;
    while (pts.length < count && attempts < 100) {
      attempts++;
      const rx = Math.floor(Math.random() * gridSize);
      const ry = Math.floor(Math.random() * gridSize);
      const key = `${rx},${ry}`;
      if (!used.has(key)) {
        used.add(key);
        pts.push({ x: rx, y: ry, id: pts.length + 1, collected: false });
      }
    }
    return pts;
  }

  function startRound() {
    roundActive = true;
    if (params.onProgress) {
      params.onProgress(currentRound + 1, totalRounds);
    }
    grid = generateMaze(gridSize);
    player = { x: 0, y: 0 };
    exit = { x: gridSize - 1, y: gridSize - 1 };
    stepsTaken = 0;
    breadcrumbs = [{ x: 0, y: 0 }];
    currentCheckpointIndex = 0;
    hideWalls = false;

    checkpoints = placeCheckpoints(cfg.checkpoints || 0);

    // Calculate optimal steps visiting checkpoints then exit
    let optimalSteps = 0;
    let cx = 0, cy = 0;
    for (const cp of checkpoints) {
      optimalSteps += bfsDistance(grid, cx, cy, cp.x, cp.y);
      cx = cp.x;
      cy = cp.y;
    }
    optimalSteps += bfsDistance(grid, cx, cy, exit.x, exit.y);

    const buffer = cfg.stepBuffer !== undefined ? cfg.stepBuffer : 4;
    maxAllowedSteps = optimalSteps + buffer;

    // Invisible walls preview twist
    if (cfg.invisibleWalls) {
      hideWalls = false;
      banner.textContent = t('twists.maze.invisible.title') + ': ' + t('twists.maze.invisible.desc');
      safeTimeout(() => {
        if (roundActive && !isCancelled) {
          hideWalls = true;
          drawMaze();
        }
      }, cfg.previewMs || 3000);
    } else {
      banner.textContent = t('gameplay.mazePrompt');
    }

    roundStartTime = performance.now();
    updateHUD(tracker.getMultiplier());
    drawMaze();
  }

  function drawMaze() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const cellSize = canvas.width / gridSize;

    // Background
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Fog of war radius check
    const fogActive = cfg.fog;
    const fogRadius = cfg.fogRadius || 1;

    // Draw Breadcrumbs
    if (cfg.breadcrumb !== false) {
      ctx.fillStyle = 'rgba(10, 132, 255, 0.2)';
      for (const bc of breadcrumbs) {
        ctx.beginPath();
        ctx.arc((bc.x + 0.5) * cellSize, (bc.y + 0.5) * cellSize, cellSize * 0.18, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Draw Walls
    if (!hideWalls) {
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 3.5;
      ctx.lineCap = 'round';

      for (let y = 0; y < gridSize; y++) {
        for (let x = 0; x < gridSize; x++) {
          if (fogActive) {
            const dist = Math.abs(x - player.x) + Math.abs(y - player.y);
            if (dist > fogRadius) continue;
          }

          const c = grid[y][x];
          const px = x * cellSize;
          const py = y * cellSize;

          ctx.beginPath();
          if (c.walls.top) {
            ctx.moveTo(px, py);
            ctx.lineTo(px + cellSize, py);
          }
          if (c.walls.right) {
            ctx.moveTo(px + cellSize, py);
            ctx.lineTo(px + cellSize, py + cellSize);
          }
          if (c.walls.bottom) {
            ctx.moveTo(px, py + cellSize);
            ctx.lineTo(px + cellSize, py + cellSize);
          }
          if (c.walls.left) {
            ctx.moveTo(px, py);
            ctx.lineTo(px, py + cellSize);
          }
          ctx.stroke();
        }
      }
    }

    // Draw Checkpoints
    for (let i = 0; i < checkpoints.length; i++) {
      const cp = checkpoints[i];
      if (fogActive && Math.abs(cp.x - player.x) + Math.abs(cp.y - player.y) > fogRadius) continue;

      const cx = (cp.x + 0.5) * cellSize;
      const cy = (cp.y + 0.5) * cellSize;

      if (cp.collected) {
        ctx.fillStyle = '#22c55e';
        ctx.beginPath();
        ctx.arc(cx, cy, cellSize * 0.22, 0, Math.PI * 2);
        ctx.fill();
      } else {
        const isNext = i === currentCheckpointIndex;
        ctx.fillStyle = isNext ? '#f59e0b' : '#64748b';
        ctx.beginPath();
        ctx.arc(cx, cy, cellSize * 0.32, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.font = `bold ${Math.floor(cellSize * 0.38)}px sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(`${cp.id}`, cx, cy);
      }
    }

    // Draw Exit Portal
    const exX = (exit.x + 0.5) * cellSize;
    const exY = (exit.y + 0.5) * cellSize;
    if (!fogActive || Math.abs(exit.x - player.x) + Math.abs(exit.y - player.y) <= fogRadius) {
      const allCollected = currentCheckpointIndex >= checkpoints.length;
      ctx.fillStyle = allCollected ? '#eab308' : '#475569';
      ctx.beginPath();
      ctx.arc(exX, exY, cellSize * 0.38, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#0f172a';
      ctx.font = `bold ${Math.floor(cellSize * 0.4)}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('⚑', exX, exY);
    }

    // Draw Player Beacon
    const plX = (player.x + 0.5) * cellSize;
    const plY = (player.y + 0.5) * cellSize;
    ctx.shadowColor = '#0a84ff';
    ctx.shadowBlur = 12;
    ctx.fillStyle = '#0a84ff';
    ctx.beginPath();
    ctx.arc(plX, plY, cellSize * 0.28, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(plX, plY, cellSize * 0.12, 0, Math.PI * 2);
    ctx.fill();

    // Fog mask overlay outside radius
    if (fogActive) {
      for (let y = 0; y < gridSize; y++) {
        for (let x = 0; x < gridSize; x++) {
          const dist = Math.abs(x - player.x) + Math.abs(y - player.y);
          if (dist > fogRadius) {
            ctx.fillStyle = '#020617';
            ctx.fillRect(x * cellSize, y * cellSize, cellSize, cellSize);
          }
        }
      }
      // Target directional beacon through fog
      const target = currentCheckpointIndex < checkpoints.length ? checkpoints[currentCheckpointIndex] : exit;
      const tDist = Math.abs(target.x - player.x) + Math.abs(target.y - player.y);
      if (tDist > fogRadius) {
        const tx = (target.x + 0.5) * cellSize;
        const ty = (target.y + 0.5) * cellSize;
        ctx.fillStyle = 'rgba(234, 179, 8, 0.4)';
        ctx.beginPath();
        ctx.arc(tx, ty, cellSize * 0.25, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  function move(dir) {
    if (!roundActive || isCancelled) return;
    const cell = grid[player.y][player.x];

    let nx = player.x;
    let ny = player.y;
    let blocked = false;

    if (dir === 'up') {
      if (cell.walls.top || player.y === 0) blocked = true;
      else ny--;
    } else if (dir === 'right') {
      if (cell.walls.right || player.x === gridSize - 1) blocked = true;
      else nx++;
    } else if (dir === 'down') {
      if (cell.walls.bottom || player.y === gridSize - 1) blocked = true;
      else ny++;
    } else if (dir === 'left') {
      if (cell.walls.left || player.x === 0) blocked = true;
      else nx--;
    }

    if (blocked) {
      playTone(180, 0.05);
      triggerHaptic('warning');
      return;
    }

    // Valid move!
    player.x = nx;
    player.y = ny;
    stepsTaken++;
    breadcrumbs.push({ x: nx, y: ny });
    playTone(480, 0.04);
    updateHUD(tracker.getMultiplier());

    // Check Checkpoint collision
    if (currentCheckpointIndex < checkpoints.length) {
      const targetCp = checkpoints[currentCheckpointIndex];
      if (targetCp.x === player.x && targetCp.y === player.y) {
        targetCp.collected = true;
        currentCheckpointIndex++;
        playTone(660, 0.1);
        triggerHaptic('success');
      }
    }

    // Check Exit collision
    if (player.x === exit.x && player.y === exit.y) {
      const allCollected = currentCheckpointIndex >= checkpoints.length;
      if (allCollected) {
        handleRoundSuccess();
        return;
      }
    }

    // Check Step Quota
    if (stepsTaken >= maxAllowedSteps) {
      handleRoundFail();
      return;
    }

    drawMaze();
  }

  function handleRoundSuccess() {
    roundActive = false;
    roundsWon++;
    const duration = performance.now() - roundStartTime;
    roundDurations.push(duration);

    const stepsLeft = Math.max(0, maxAllowedSteps - stepsTaken);
    const res = tracker.registerHit(stepsTaken * 400, maxAllowedSteps * 400);
    playCorrect();
    triggerHaptic('success');
    showFloatingScore(canvasWrap, `+${res.earned + stepsLeft * 10}`);
    if (res.multiplier > 1 && res.combo % 3 === 0) {
      playComboMilestone(res.multiplier);
    }
    updateHUD(res.multiplier);
    drawMaze();

    currentRound++;
    if (currentRound < totalRounds) {
      safeTimeout(startRound, 600);
    } else {
      safeTimeout(finishGame, 600);
    }
  }

  function handleRoundFail() {
    roundActive = false;
    const res = tracker.registerMiss();
    playWrong();
    triggerHaptic('heavy');
    triggerScreenShake(canvasWrap);
    updateHUD(1);

    currentRound++;
    if (currentRound < totalRounds) {
      safeTimeout(startRound, 700);
    } else {
      safeTimeout(finishGame, 700);
    }
  }

  function finishGame() {
    playComplete();
    triggerConfetti(root);

    const correctRatio = totalRounds > 0 ? (roundsWon / totalRounds) : 0;
    const medianRtMs = calculateMedian(roundDurations) || 8000;
    const speedBonus = Math.max(0, Math.min(20, Math.round((12000 - medianRtMs) / 300)));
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

  function onDpadClick(e) {
    const btn = e.target.closest('.sp-dpad-btn');
    if (!btn || !roundActive) return;
    move(btn.dataset.dir);
  }

  function onKeyDown(e) {
    if (!roundActive) return;
    const map = {
      ArrowUp: 'up',
      ArrowRight: 'right',
      ArrowDown: 'down',
      ArrowLeft: 'left',
      w: 'up',
      d: 'right',
      s: 'down',
      a: 'left'
    };
    if (map[e.key]) {
      e.preventDefault();
      move(map[e.key]);
    }
  }

  dpadWrap.addEventListener('click', onDpadClick);
  window.addEventListener('keydown', onKeyDown);

  const cancelCountdown = runCountdown(root, () => {
    startRound();
  }, () => isCancelled);

  return function unmount() {
    isCancelled = true;
    cancelCountdown();
    clearAllTimeouts();
    dpadWrap.removeEventListener('click', onDpadClick);
    window.removeEventListener('keydown', onKeyDown);
    root.innerHTML = '';
  };
}
