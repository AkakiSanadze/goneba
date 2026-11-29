// Game 19: Spatial Folding (ქაღალდის კეცვა — Mental Paper Folding & Punch)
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

export const id = 'spatial_folding';
export const domain = 'spatial_folding';

export function defaultParams() {
  return { level: 1, trials: 8 };
}

function renderPunchGlyph(h) {
  const x = h.x * 100;
  const y = h.y * 100;
  const r = h.r || 5;
  if (h.shape === 'triangle') {
    return `<polygon points="${x},${y - r} ${x + r},${y + r} ${x - r},${y + r}" fill="#ef4444" stroke="#ffffff" stroke-width="1.2" />`;
  }
  if (h.shape === 'diamond') {
    return `<polygon points="${x},${y - r} ${x + r},${y} ${x},${y + r} ${x - r},${y}" fill="#ef4444" stroke="#ffffff" stroke-width="1.2" />`;
  }
  if (h.shape === 'square') {
    return `<rect x="${x - r * 0.85}" y="${y - r * 0.85}" width="${r * 1.7}" height="${r * 1.7}" rx="1.5" fill="#ef4444" stroke="#ffffff" stroke-width="1.2" />`;
  }
  return `<circle cx="${x}" cy="${y}" r="${r}" fill="#ef4444" stroke="#ffffff" stroke-width="1.5" />`;
}

function renderSheetSvg(holes, size = 110, showCrease = false, creaseMode = 'ortho', cornerCut = false) {
  let creaseSvg = '';
  if (showCrease) {
    if (creaseMode === 'horizontal') {
      creaseSvg = `<line x1="0" y1="50" x2="100" y2="50" stroke="#0a84ff" stroke-width="2" stroke-dasharray="4,4" />`;
    } else if (creaseMode === 'vertical') {
      creaseSvg = `<line x1="50" y1="0" x2="50" y2="100" stroke="#0a84ff" stroke-width="2" stroke-dasharray="4,4" />`;
    } else if (creaseMode === 'diagonal') {
      creaseSvg = `
        <line x1="0" y1="0" x2="100" y2="100" stroke="#0a84ff" stroke-width="1.6" stroke-dasharray="4,4" />
        <line x1="100" y1="0" x2="0" y2="100" stroke="#0a84ff" stroke-width="1.6" stroke-dasharray="4,4" />
      `;
    } else if (creaseMode === 'diag_ortho') {
      creaseSvg = `
        <line x1="50" y1="0" x2="50" y2="100" stroke="#0a84ff" stroke-width="1.6" stroke-dasharray="4,4" />
        <line x1="0" y1="0" x2="100" y2="100" stroke="#0a84ff" stroke-width="1.6" stroke-dasharray="4,4" />
      `;
    } else if (creaseMode === 'ortho_3' || creaseMode === 'complex_3') {
      creaseSvg = `
        <line x1="0" y1="50" x2="100" y2="50" stroke="#0a84ff" stroke-width="1.5" stroke-dasharray="4,4" />
        <line x1="50" y1="0" x2="50" y2="100" stroke="#0a84ff" stroke-width="1.5" stroke-dasharray="4,4" />
        <line x1="0" y1="25" x2="100" y2="25" stroke="#38bdf8" stroke-width="1.2" stroke-dasharray="3,3" />
      `;
    } else {
      creaseSvg = `
        <line x1="0" y1="50" x2="100" y2="50" stroke="#0a84ff" stroke-width="1.5" stroke-dasharray="4,4" />
        <line x1="50" y1="0" x2="50" y2="100" stroke="#0a84ff" stroke-width="1.5" stroke-dasharray="4,4" />
      `;
    }
  }

  const cutSvg = cornerCut
    ? (showCrease
        ? `<polygon points="38,50 50,50 50,38" fill="#ef4444" stroke="#ffffff" stroke-width="1.2" />`
        : `<polygon points="50,38 62,50 50,62 38,50" fill="#0f172a" stroke="#94a3b8" stroke-width="1.5" />`)
    : '';

  const holesSvg = holes.map(renderPunchGlyph).join('');

  return `
    <svg class="spatial-sheet-svg" viewBox="0 0 100 100" width="${size}" height="${size}" aria-hidden="true">
      <rect x="2" y="2" width="96" height="96" rx="6" fill="#f8fafc" stroke="#94a3b8" stroke-width="2" />
      ${creaseSvg}
      ${cutSvg}
      ${holesSvg}
    </svg>
  `;
}

function dedupeHoles(list) {
  const unique = [];
  for (const h of list) {
    const cx = Math.max(0.12, Math.min(0.88, h.x));
    const cy = Math.max(0.12, Math.min(0.88, h.y));
    const exists = unique.some(u => Math.hypot(u.x - cx, u.y - cy) < 0.06 && u.shape === h.shape);
    if (!exists) {
      unique.push({ ...h, x: cx, y: cy });
    }
  }
  return unique;
}

function unfoldPoints(basePunches, creaseMode) {
  let pts = [...basePunches];

  const reflectX = (arr) => [...arr, ...arr.map(p => ({ ...p, x: 1 - p.x }))];
  const reflectY = (arr) => [...arr, ...arr.map(p => ({ ...p, y: 1 - p.y }))];
  const reflectMainDiag = (arr) => [...arr, ...arr.map(p => ({ ...p, x: p.y, y: p.x }))];
  const reflectAntiDiag = (arr) => [...arr, ...arr.map(p => ({ ...p, x: 1 - p.y, y: 1 - p.x }))];

  if (creaseMode === 'horizontal') {
    pts = reflectY(pts);
  } else if (creaseMode === 'vertical') {
    pts = reflectX(pts);
  } else if (creaseMode === 'diagonal') {
    pts = reflectAntiDiag(reflectMainDiag(pts));
  } else if (creaseMode === 'diag_ortho') {
    pts = reflectX(reflectMainDiag(pts));
  } else if (creaseMode === 'ortho_3') {
    // Fold top half down at y=0.5 (x2), then y=0.25 quarter, then x=0.5
    pts = reflectX(reflectY([...pts, ...pts.map(p => ({ ...p, y: 0.5 - (p.y - 0.5) * 0.5 }))]));
  } else if (creaseMode === 'complex_3') {
    pts = reflectAntiDiag(reflectX(reflectY(pts)));
  } else {
    // 'ortho' 2-fold
    pts = reflectY(reflectX(pts));
  }

  return dedupeHoles(pts);
}

function holesSignature(holes) {
  return holes
    .map(h => `${Math.round(h.x * 20)},${Math.round(h.y * 20)},${h.shape || 'circle'}`)
    .sort()
    .join('|');
}

export function mount(root, params, onFinish) {
  const level = clampLevel(params.level);
  const cfg = getLevelConfig(id, level);
  const totalTrials = params.trials || 8;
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
  let trialActive = false;
  let correctOptionIdx = 0;

  root.innerHTML = '';
  const container = document.createElement('div');
  container.className = 'game-workspace spatial-folding-game';

  // HUD bar
  const hudBar = document.createElement('div');
  hudBar.className = 'game-hud-bar';
  hudBar.innerHTML = `
    <div class="game-hud-score">
      <span class="game-hud-score-label">${t('gameplay.score')}</span>
      <span id="sf-hud-score" class="game-hud-score-val">0</span>
    </div>
    <div id="sf-hud-combo" class="game-hud-combo">
      <span>🔥</span>
      <span id="sf-hud-combo-val">1x</span>
    </div>
  `;
  container.appendChild(hudBar);

  const scoreValEl = hudBar.querySelector('#sf-hud-score');
  const comboEl = hudBar.querySelector('#sf-hud-combo');
  const comboValEl = hudBar.querySelector('#sf-hud-combo-val');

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
  banner.id = 'sf-banner';
  banner.textContent = t('gameplay.foldingPrompt');
  container.appendChild(banner);

  // Folded Paper Challenge Card
  const challengeCard = document.createElement('div');
  challengeCard.className = 'sf-challenge-card card';
  challengeCard.id = 'sf-challenge-card';
  container.appendChild(challengeCard);

  // 4 Options Grid
  const optionsGrid = document.createElement('div');
  optionsGrid.className = 'sf-options-grid';
  container.appendChild(optionsGrid);

  root.appendChild(container);

  function startTrial() {
    if (isCancelled) return;
    trialActive = true;
    if (params.onProgress) {
      params.onProgress(currentTrial + 1, totalTrials);
    }
    banner.textContent = t('gameplay.foldingPrompt');

    const foldPool = cfg.foldTypes || ['ortho'];
    const creaseMode = foldPool[Math.floor(Math.random() * foldPool.length)];
    const holesCount = cfg.holesCount || 1;
    const shapePool = cfg.shapedPunches ? ['triangle', 'diamond', 'square'] : ['circle'];

    const basePunches = [];
    for (let h = 0; h < holesCount; h++) {
      let bx = 0.62 + Math.random() * 0.20;
      let by = 0.66 + Math.random() * 0.18;
      if (creaseMode === 'horizontal') {
        bx = 0.22 + Math.random() * 0.56;
        by = 0.68 + Math.random() * 0.16;
      } else if (creaseMode === 'vertical') {
        bx = 0.68 + Math.random() * 0.16;
        by = 0.22 + Math.random() * 0.56;
      } else if (creaseMode === 'diagonal' || creaseMode === 'diag_ortho') {
        bx = 0.64 + Math.random() * 0.16;
        by = 0.20 + Math.random() * 0.16;
      }
      if (h === 1) {
        bx = Math.max(0.16, Math.min(0.84, 1 - bx * 0.85));
        by = Math.max(0.16, Math.min(0.84, by - 0.14));
      }
      basePunches.push({
        x: Math.max(0.15, Math.min(0.85, bx)),
        y: Math.max(0.15, Math.min(0.85, by)),
        r: 5,
        shape: shapePool[h % shapePool.length]
      });
    }

    const correctHoles = unfoldPoints(basePunches, creaseMode);
    const seen = new Set([holesSignature(correctHoles)]);
    const distractors = [];

    const candidateTransforms = [
      unfoldPoints(basePunches.map(p => ({ ...p, x: 1 - p.y, y: p.x })), creaseMode),
      unfoldPoints(basePunches.map(p => ({ ...p, x: Math.max(0.15, Math.min(0.85, p.x - 0.16)), y: p.y })), creaseMode),
      correctHoles.map(h => ({ ...h, x: 1 - h.y, y: h.x })),
      correctHoles.map(h => ({ ...h, x: Math.max(0.15, Math.min(0.85, h.x * 0.72 + 0.14)), y: Math.max(0.15, Math.min(0.85, h.y * 0.72 + 0.14)) })),
      correctHoles.slice(0, Math.max(1, correctHoles.length - 1)),
      unfoldPoints(basePunches, creaseMode === 'vertical' ? 'horizontal' : 'vertical')
    ];

    for (const cand of candidateTransforms) {
      if (distractors.length >= 3) break;
      const cleanCand = dedupeHoles(cand);
      const sig = holesSignature(cleanCand);
      if (!seen.has(sig) && cleanCand.length > 0) {
        seen.add(sig);
        distractors.push(cleanCand);
      }
    }

    while (distractors.length < 3) {
      const shifted = dedupeHoles(
        correctHoles.map((h, i) => ({ ...h, x: (h.x + 0.17 + i * 0.05) % 0.7 + 0.15 }))
      );
      distractors.push(shifted);
    }

    const allChoices = shuffleArray([
      { holes: correctHoles, isCorrect: true },
      ...distractors.slice(0, 3).map(holes => ({ holes, isCorrect: false }))
    ]);

    correctOptionIdx = allChoices.findIndex(c => c.isCorrect);

    challengeCard.innerHTML = `
      <div class="sf-diagram-row">
        <div class="sf-diagram-step">
          <div class="sf-step-label">${t('spatial_folding.step1Label')}</div>
          ${renderSheetSvg(basePunches, 120, true, creaseMode, !!cfg.cornerCut)}
        </div>
      </div>
    `;

    optionsGrid.innerHTML = allChoices.map((choice, idx) => `
      <button class="btn btn-secondary sf-choice-card" type="button" data-idx="${idx}" aria-label="${idx + 1}">
        <span class="sf-choice-num" aria-hidden="true">[${idx + 1}]</span>
        ${renderSheetSvg(choice.holes, 92, false, creaseMode, !!cfg.cornerCut)}
      </button>
    `).join('');

    optionsGrid.querySelectorAll('.sf-choice-card').forEach(b => {
      b.addEventListener('click', () => handleChoice(parseInt(b.dataset.idx, 10), b));
    });

    trialStartTime = performance.now();
  }

  function handleChoice(chosenIdx, btnEl) {
    if (!trialActive || isCancelled) return;
    trialActive = false;

    const rt = performance.now() - trialStartTime;
    const isCorrect = chosenIdx === correctOptionIdx;

    if (isCorrect) {
      correctCount++;
      reactionTimes.push(rt);
      const res = tracker.registerHit(rt, 6000);
      playCorrect(res.combo);
      triggerHaptic('success');
      if (btnEl) btnEl.classList.add('choice-correct');
      showFloatingScore(challengeCard, `+${res.earned}`, res.multiplier > 1);
      if (res.milestoneReached) {
        playComboMilestone(res.multiplier);
      }
      updateHUD(res.multiplier);
      challengeCard.classList.add('correct-flash');
      safeTimeout(() => challengeCard.classList.remove('correct-flash'), 250);
    } else {
      tracker.registerMiss();
      playWrong();
      triggerHaptic('error');
      triggerScreenShake(challengeCard);
      if (btnEl) btnEl.classList.add('choice-wrong');
      const correctBtn = optionsGrid.querySelector(`.sf-choice-card[data-idx="${correctOptionIdx}"]`);
      if (correctBtn) correctBtn.classList.add('choice-hint');
      updateHUD(1);
      challengeCard.classList.add('wrong-flash');
      safeTimeout(() => challengeCard.classList.remove('wrong-flash'), 250);
    }

    currentTrial++;
    if (currentTrial < totalTrials) {
      safeTimeout(startTrial, 480);
    } else {
      safeTimeout(finishGame, 500);
    }
  }

  function finishGame() {
    if (isCancelled) return;
    trialActive = false;
    window.removeEventListener('keydown', onKeyDown);
    playComplete();
    triggerConfetti(root);

    const correctRatio = totalTrials > 0 ? (correctCount / totalTrials) : 0;
    const medianRtMs = calculateMedian(reactionTimes);
    const speedBonus = medianRtMs !== null ? Math.max(0, Math.min(20, Math.round((4000 - medianRtMs) / 80))) : 0;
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
    if (!trialActive || isCancelled || e.repeat) return;
    const idx = parseInt(e.key, 10) - 1;
    if (idx >= 0 && idx <= 3) {
      e.preventDefault();
      const btn = optionsGrid.querySelector(`.sf-choice-card[data-idx="${idx}"]`);
      handleChoice(idx, btn);
    }
  }

  window.addEventListener('keydown', onKeyDown);

  const cancelCountdown = runCountdown(root, () => {
    startTrial();
  }, () => isCancelled);

  return function unmount() {
    isCancelled = true;
    cancelCountdown();
    clearAllTimeouts();
    window.removeEventListener('keydown', onKeyDown);
    root.innerHTML = '';
  };
}
