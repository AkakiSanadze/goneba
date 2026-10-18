// Game 19: Spatial Folding (ქაღალდის კეცვა — Mental Paper Folding & Punch)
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

export const id = 'spatial_folding';
export const domain = 'spatial_folding';

export function defaultParams() {
  return { level: 1, trials: 8 };
}

function renderSheetSvg(holes, size = 110, showCrease = false, creaseType = 'ortho', isOption = false) {
  let creaseSvg = '';
  if (showCrease) {
    if (creaseType === 'horizontal') {
      creaseSvg = `<line x1="0" y1="50" x2="100" y2="50" stroke="#0a84ff" stroke-width="2" stroke-dasharray="4,4" />`;
    } else if (creaseType === 'vertical') {
      creaseSvg = `<line x1="50" y1="0" x2="50" y2="100" stroke="#0a84ff" stroke-width="2" stroke-dasharray="4,4" />`;
    } else if (creaseType === 'diagonal') {
      creaseSvg = `<line x1="0" y1="0" x2="100" y2="100" stroke="#0a84ff" stroke-width="2" stroke-dasharray="4,4" />`;
    } else {
      creaseSvg = `
        <line x1="0" y1="50" x2="100" y2="50" stroke="#0a84ff" stroke-width="1.5" stroke-dasharray="4,4" />
        <line x1="50" y1="0" x2="50" y2="100" stroke="#0a84ff" stroke-width="1.5" stroke-dasharray="4,4" />
      `;
    }
  }

  const holesSvg = holes.map(h => `
    <circle cx="${h.x * 100}" cy="${h.y * 100}" r="${h.r || 5}" fill="#ef4444" stroke="#ffffff" stroke-width="1.5" />
  `).join('');

  return `
    <svg class="spatial-sheet-svg" viewBox="0 0 100 100" width="${size}" height="${size}" aria-hidden="true">
      <rect x="2" y="2" width="96" height="96" rx="6" fill="#f8fafc" stroke="#94a3b8" stroke-width="2" />
      ${creaseSvg}
      ${holesSvg}
    </svg>
  `;
}

function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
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
    trialActive = true;
    if (params.onProgress) {
      params.onProgress(currentTrial + 1, totalTrials);
    }
    banner.textContent = t('gameplay.foldingPrompt');

    const foldsCount = cfg.foldsCount || 1;
    let foldType = 'vertical';

    if (foldsCount === 1) {
      foldType = Math.random() < 0.5 ? 'vertical' : 'horizontal';
    } else if (cfg.foldTypes && cfg.foldTypes.includes('diagonal')) {
      foldType = 'diagonal';
    } else {
      foldType = 'ortho';
    }

    // Determine base punch point in quadrant or half with guaranteed asymmetry
    let bx = 0.60 + Math.random() * 0.14;
    let by = 0.78 + Math.random() * 0.14;
    if (foldType === 'horizontal') {
      bx = 0.25 + Math.random() * 0.5;
      by = 0.72 + Math.random() * 0.18;
    } else if (foldType === 'vertical') {
      bx = 0.72 + Math.random() * 0.18;
      by = 0.25 + Math.random() * 0.5;
    } else if (foldType === 'diagonal') {
      bx = 0.58 + Math.random() * 0.12;
      by = 0.80 + Math.random() * 0.12;
    }

    const basePunch = { x: bx, y: by, r: 5 };

    // Generate Unfolded Holes
    let correctHoles = [];
    if (foldType === 'vertical') {
      correctHoles = [
        basePunch,
        { x: 1 - basePunch.x, y: basePunch.y, r: 5 }
      ];
    } else if (foldType === 'horizontal') {
      correctHoles = [
        basePunch,
        { x: basePunch.x, y: 1 - basePunch.y, r: 5 }
      ];
    } else if (foldType === 'diagonal') {
      correctHoles = [
        basePunch,
        { x: basePunch.y, y: basePunch.x, r: 5 }
      ];
    } else {
      // Orthogonal (both vertical and horizontal) -> 4 holes
      correctHoles = [
        basePunch,
        { x: 1 - basePunch.x, y: basePunch.y, r: 5 },
        { x: basePunch.x, y: 1 - basePunch.y, r: 5 },
        { x: 1 - basePunch.x, y: 1 - basePunch.y, r: 5 }
      ];
    }

    // Generate 3 plausible distractors
    const distractor1 = correctHoles.slice(0, Math.max(1, correctHoles.length - 1)); // Missing hole
    const distractor2 = correctHoles.map(h => ({ x: 1 - h.y, y: 1 - h.x, r: 5 })); // Inverted axis
    const distractor3 = correctHoles.map(h => ({ x: (h.x + 0.2) % 0.9 + 0.05, y: h.y, r: 5 })); // Shifted

    const allChoices = shuffle([
      { holes: correctHoles, isCorrect: true },
      { holes: distractor1, isCorrect: false },
      { holes: distractor2, isCorrect: false },
      { holes: distractor3, isCorrect: false }
    ]);

    correctOptionIdx = allChoices.findIndex(c => c.isCorrect);

    // Render Challenge Diagram
    challengeCard.innerHTML = `
      <div class="sf-diagram-row">
        <div class="sf-diagram-step">
          <div class="sf-step-label">1. კეცვა და ნახვრეტი</div>
          ${renderSheetSvg([basePunch], 120, true, foldType)}
        </div>
      </div>
    `;

    // Render 4 Options
    optionsGrid.innerHTML = allChoices.map((choice, idx) => `
      <button class="btn btn-secondary sf-choice-card" type="button" data-idx="${idx}">
        <span class="sf-choice-num">[${idx + 1}]</span>
        ${renderSheetSvg(choice.holes, 92, false, foldType, true)}
      </button>
    `).join('');

    const btns = optionsGrid.querySelectorAll('.sf-choice-card');
    btns.forEach(b => {
      b.addEventListener('click', () => handleChoice(parseInt(b.dataset.idx, 10)));
    });

    trialStartTime = performance.now();
  }

  function handleChoice(chosenIdx) {
    if (!trialActive || isCancelled) return;
    trialActive = false;

    const rt = performance.now() - trialStartTime;
    const isCorrect = chosenIdx === correctOptionIdx;

    if (isCorrect) {
      correctCount++;
      reactionTimes.push(rt);
      const res = tracker.registerHit(rt, 6000);
      playCorrect();
      triggerHaptic('success');
      showFloatingScore(challengeCard, `+${res.earned}`);
      if (res.multiplier > 1 && res.combo % 3 === 0) {
        playComboMilestone(res.multiplier);
      }
      updateHUD(res.multiplier);
      challengeCard.classList.add('correct-flash');
      safeTimeout(() => challengeCard.classList.remove('correct-flash'), 250);
    } else {
      const res = tracker.registerMiss();
      playWrong();
      triggerHaptic('error');
      triggerScreenShake(challengeCard);
      updateHUD(1);
      challengeCard.classList.add('wrong-flash');
      safeTimeout(() => challengeCard.classList.remove('wrong-flash'), 250);
    }

    currentTrial++;
    if (currentTrial < totalTrials) {
      safeTimeout(startTrial, 450);
    } else {
      safeTimeout(finishGame, 500);
    }
  }

  function finishGame() {
    playComplete();
    triggerConfetti(root);

    const correctRatio = totalTrials > 0 ? (correctCount / totalTrials) : 0;
    const medianRtMs = calculateMedian(reactionTimes) || 2500;
    const speedBonus = Math.max(0, Math.min(20, Math.round((4000 - medianRtMs) / 80)));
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
    if (!trialActive) return;
    const idx = parseInt(e.key, 10) - 1;
    if (idx >= 0 && idx <= 3) {
      handleChoice(idx);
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
