// Game: Triplet (სამეული — SET / Multi-Attribute Pattern Recognition)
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
  triggerConfetti
} from './base.js';
import { clampLevel, getLevelConfig, computeScore } from '../levels.js';

export const id = 'set_game';
export const domain = 'set_game';

export function defaultParams() {
  return { level: 1, trials: 8 };
}

const SET_SHAPES = ['oval', 'diamond', 'pill'];
const SET_COLORS = ['#ef4444', '#10b981', '#a855f7'];
const SET_SHADINGS = ['solid', 'striped', 'open'];

function isSet(c1, c2, c3, attributesCount = 4) {
  const attrs = ['shape', 'color', 'count', 'shading', 'border'];
  for (let i = 0; i < attributesCount; i++) {
    const a = attrs[i];
    const v1 = c1[a];
    const v2 = c2[a];
    const v3 = c3[a];
    const allSame = (v1 === v2 && v2 === v3);
    const allDiff = (v1 !== v2 && v2 !== v3 && v1 !== v3);
    if (!allSame && !allDiff) return false;
  }
  return true;
}

function findValidSets(cards, attributesCount = 4) {
  const sets = [];
  for (let i = 0; i < cards.length - 2; i++) {
    for (let j = i + 1; j < cards.length - 1; j++) {
      for (let k = j + 1; k < cards.length; k++) {
        if (isSet(cards[i], cards[j], cards[k], attributesCount)) {
          sets.push([i, j, k]);
        }
      }
    }
  }
  return sets;
}

function generateBoard(cardsCount, attributesCount) {
  const useBorder = attributesCount >= 5;
  for (let attempt = 0; attempt < 100; attempt++) {
    const deck = [];
    for (let s = 0; s < 3; s++) {
      for (let c = 0; c < 3; c++) {
        for (let n = 1; n <= 3; n++) {
          for (let sh = 0; sh < (attributesCount >= 4 ? 3 : 1); sh++) {
            for (let b = 0; b < (useBorder ? 3 : 1); b++) {
              deck.push({
                shape: s,
                color: c,
                count: n,
                shading: sh,
                border: b
              });
            }
          }
        }
      }
    }

    // Shuffle and pick cardsCount
    deck.sort(() => Math.random() - 0.5);
    const boardCards = deck.slice(0, cardsCount);
    const valid = findValidSets(boardCards, attributesCount);

    if (valid.length >= 1) {
      return { cards: boardCards, validSets: valid };
    }
  }

  // Fallback
  return { cards: [], validSets: [] };
}

function renderSetCardSVG(card, isSelected = false) {
  const color = SET_COLORS[card.color];
  const fillType = SET_SHADINGS[card.shading];
  const count = card.count;

  let fillAttr = color;
  let strokeAttr = color;
  if (fillType === 'open') {
    fillAttr = 'none';
  } else if (fillType === 'striped') {
    fillAttr = `url(#set-stripe-${card.color})`;
  }

  function drawGlyph(cx, cy) {
    if (card.shape === 0) { // oval
      return `<ellipse cx="${cx}" cy="${cy}" rx="6" ry="14" fill="${fillAttr}" stroke="${strokeAttr}" stroke-width="2" />`;
    } else if (card.shape === 1) { // diamond
      return `<polygon points="${cx},${cy - 14} ${cx + 7},${cy} ${cx},${cy + 14} ${cx - 7},${cy}" fill="${fillAttr}" stroke="${strokeAttr}" stroke-width="2" />`;
    } else { // pill
      return `<rect x="${cx - 6}" y="${cy - 14}" width="12" height="28" rx="6" fill="${fillAttr}" stroke="${strokeAttr}" stroke-width="2" />`;
    }
  }

  let glyphs = '';
  if (count === 1) {
    glyphs = drawGlyph(35, 45);
  } else if (count === 2) {
    glyphs = drawGlyph(24, 45) + drawGlyph(46, 45);
  } else {
    glyphs = drawGlyph(16, 45) + drawGlyph(35, 45) + drawGlyph(54, 45);
  }

  let borderDecor = '';
  if (card.border === 1) {
    borderDecor = `<rect x="3" y="3" width="64" height="84" rx="6" fill="none" stroke="${color}" stroke-width="2" />`;
  } else if (card.border === 2) {
    borderDecor = `<rect x="3" y="3" width="64" height="84" rx="6" fill="none" stroke="${color}" stroke-width="2" stroke-dasharray="4,3" />`;
  }

  return `
    <svg class="set-card-svg ${isSelected ? 'selected' : ''}" viewBox="0 0 70 90" width="70" height="90">
      <defs>
        <pattern id="set-stripe-${card.color}" width="4" height="4" patternTransform="rotate(45)" patternUnits="userSpaceOnUse">
          <line x1="0" y1="0" x2="0" y2="4" stroke="${color}" stroke-width="1.8" />
        </pattern>
      </defs>
      <rect width="70" height="90" rx="8" fill="#ffffff" stroke="${isSelected ? '#38bdf8' : 'rgba(0,0,0,0.15)'}" stroke-width="${isSelected ? '3' : '1.5'}" />
      ${borderDecor}
      ${glyphs}
    </svg>
  `;
}

export function mount(root, params, onFinish) {
  const level = clampLevel(params.level);
  const cfg = getLevelConfig(id, level);
  const totalTrials = params.trials || 8;
  const tracker = new ScoreTracker(150);

  let isCancelled = false;
  let activeTimeouts = [];
  let timerInterval = null;

  function safeTimeout(fn, ms) {
    const tid = setTimeout(() => {
      activeTimeouts = activeTimeouts.filter(x => x !== tid);
      if (!isCancelled) fn();
    }, ms);
    activeTimeouts.push(tid);
    return tid;
  }

  root.innerHTML = `
    <div class="set-game-container">
      <div class="set-prompt" id="set-prompt">${t('set_game.prompt')}</div>
      <div class="set-board-grid card" id="set-board"></div>
      <div class="set-status-row" id="set-status"></div>
    </div>
  `;

  let currentTrial = 0;
  let correctCount = 0;
  let trialStartTime = 0;
  let reactionTimes = [];
  let board = null;
  let selectedIndices = [];
  let isBoardLocked = false;

  function loadBoard() {
    if (isCancelled) return;
    isBoardLocked = false;
    board = generateBoard(cfg.cardsCount || 9, cfg.attributesCount || 4);
    selectedIndices = [];
    trialStartTime = Date.now();

    renderCards();

    if (timerInterval) clearTimeout(timerInterval);
    const limit = cfg.limitMs || 20000;
    timerInterval = safeTimeout(() => {
      // Timeout
      onFail();
    }, limit);
  }

  function renderCards() {
    const boardEl = root.querySelector('#set-board');
    if (!boardEl) return;
    boardEl.innerHTML = '';

    board.cards.forEach((card, idx) => {
      const cardWrap = document.createElement('div');
      cardWrap.className = 'set-card-cell';
      const isSel = selectedIndices.includes(idx);
      cardWrap.innerHTML = renderSetCardSVG(card, isSel);
      cardWrap.onclick = () => onCardClick(idx);
      boardEl.appendChild(cardWrap);
    });
  }

  function onCardClick(idx) {
    if (isCancelled || isBoardLocked) return;
    const pos = selectedIndices.indexOf(idx);
    if (pos !== -1) {
      selectedIndices.splice(pos, 1);
    } else {
      if (selectedIndices.length < 3) {
        selectedIndices.push(idx);
      }
    }
    renderCards();

    if (selectedIndices.length === 3) {
      isBoardLocked = true;
      checkSelectedTriplet();
    }
  }

  function checkSelectedTriplet() {
    const [i, j, k] = selectedIndices;
    const isValid = isSet(board.cards[i], board.cards[j], board.cards[k], cfg.attributesCount || 4);

    if (isValid) {
      if (timerInterval) clearTimeout(timerInterval);
      const rt = Date.now() - trialStartTime;
      reactionTimes.push(rt);

      correctCount++;
      playCorrect();
      tracker.add(1, rt);
      showFloatingScore(root, '+150', true);

      currentTrial++;
      if (params.onProgress) params.onProgress(currentTrial, totalTrials);

      if (currentTrial < totalTrials) {
        safeTimeout(loadBoard, 800);
      } else {
        safeTimeout(finishGame, 900);
      }
    } else {
      tracker.add(0, 3000);
      playWrong();
      triggerScreenShake(root);
      triggerHaptic('error');
      selectedIndices = [];
      safeTimeout(() => {
        isBoardLocked = false;
        renderCards();
      }, 400);
    }
  }

  function onFail() {
    playWrong();
    tracker.add(0, cfg.limitMs || 20000);
    currentTrial++;
    if (params.onProgress) params.onProgress(currentTrial, totalTrials);

    if (currentTrial < totalTrials) {
      safeTimeout(loadBoard, 800);
    } else {
      safeTimeout(finishGame, 900);
    }
  }

  function finishGame() {
    playComplete();
    triggerConfetti(root);

    const correctRatio = totalTrials > 0 ? (correctCount / totalTrials) : 0;
    const medianRtMs = calculateMedian(reactionTimes) || 8000;
    const score = computeScore(correctRatio, level, 12);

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
    loadBoard();
  }, () => isCancelled);

  return function unmount() {
    isCancelled = true;
    cancelCountdown();
    if (timerInterval) clearTimeout(timerInterval);
    activeTimeouts.forEach(clearTimeout);
    root.innerHTML = '';
  };
}
