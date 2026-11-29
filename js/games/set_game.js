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
  triggerConfetti,
  shuffleArray
} from './base.js';
import { clampLevel, getLevelConfig, computeScore } from '../levels.js';

export const id = 'set_game';
export const domain = 'set_game';

export function defaultParams() {
  return { level: 1, trials: 8 };
}

const SET_COLORS = ['#ef4444', '#10b981', '#a855f7'];
const SET_SHADINGS = ['solid', 'striped', 'open'];
const SHAPE_NAMES = ['oval', 'diamond', 'pill'];
const COLOR_NAMES = ['red', 'green', 'purple'];

let setStripeUid = 0;

function cardKey(c) {
  return `${c.shape}-${c.color}-${c.count}-${c.shading}-${c.border}`;
}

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

function hasTwoDisjointSets(sets) {
  for (let a = 0; a < sets.length; a++) {
    const setA = new Set(sets[a]);
    for (let b = a + 1; b < sets.length; b++) {
      if (sets[b].every(idx => !setA.has(idx))) {
        return true;
      }
    }
  }
  return false;
}

function buildDeck(attributesCount) {
  const useBorder = attributesCount >= 5;
  const deck = [];
  for (let s = 0; s < 3; s++) {
    for (let c = 0; c < 3; c++) {
      for (let n = 1; n <= 3; n++) {
        for (let sh = 0; sh < (attributesCount >= 4 ? 3 : 1); sh++) {
          for (let b = 0; b < (useBorder ? 3 : 1); b++) {
            deck.push({ shape: s, color: c, count: n, shading: sh, border: b });
          }
        }
      }
    }
  }
  return deck;
}

function completeThirdCard(c1, c2, attributesCount) {
  const thirdVal = (v1, v2) => (v1 === v2 ? v1 : (3 - v1 - v2));
  const thirdCount = (n1, n2) => (n1 === n2 ? n1 : (6 - n1 - n2));
  return {
    shape: thirdVal(c1.shape, c2.shape),
    color: thirdVal(c1.color, c2.color),
    count: thirdCount(c1.count, c2.count),
    shading: attributesCount >= 4 ? thirdVal(c1.shading, c2.shading) : 0,
    border: attributesCount >= 5 ? thirdVal(c1.border, c2.border) : 0
  };
}

function generateBoard(cardsCount, attributesCount, cfg) {
  const deck = buildDeck(attributesCount);
  let bestCandidate = null;

  const maxAttempts = cfg.guaranteedUnique ? 180 : 120;
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const boardCards = shuffleArray(deck).slice(0, cardsCount);
    const valid = findValidSets(boardCards, attributesCount);

    if (cfg.mode === 'find_two_disjoint') {
      if (hasTwoDisjointSets(valid)) {
        return { cards: boardCards, validSets: valid };
      }
      continue;
    }

    if (cfg.guaranteedUnique) {
      if (valid.length === 1) {
        return { cards: boardCards, validSets: valid };
      }
      if (valid.length >= 1 && (!bestCandidate || valid.length < bestCandidate.validSets.length)) {
        bestCandidate = { cards: boardCards, validSets: valid };
      }
      continue;
    }

    if (valid.length >= 1 && valid.length <= 6) {
      return { cards: boardCards, validSets: valid };
    }
    if (valid.length >= 1 && !bestCandidate) {
      bestCandidate = { cards: boardCards, validSets: valid };
    }
  }

  if (bestCandidate) return bestCandidate;

  // Deterministic guaranteed construction fallback (injects 1 or 2 disjoint sets)
  const shuffled = shuffleArray(deck);
  const chosen = shuffled.slice(0, Math.max(0, cardsCount - (cfg.mode === 'find_two_disjoint' ? 6 : 3)));
  const usedKeys = new Set(chosen.map(cardKey));

  const injectTriplet = () => {
    for (let i = 0; i < shuffled.length; i++) {
      for (let j = i + 1; j < shuffled.length; j++) {
        const c1 = shuffled[i];
        const c2 = shuffled[j];
        const c3 = completeThirdCard(c1, c2, attributesCount);
        const k1 = cardKey(c1), k2 = cardKey(c2), k3 = cardKey(c3);
        if (!usedKeys.has(k1) && !usedKeys.has(k2) && !usedKeys.has(k3) && k1 !== k2 && k2 !== k3) {
          chosen.push(c1, c2, c3);
          usedKeys.add(k1);
          usedKeys.add(k2);
          usedKeys.add(k3);
          return true;
        }
      }
    }
    return false;
  };

  injectTriplet();
  if (cfg.mode === 'find_two_disjoint') injectTriplet();
  const finalCards = shuffleArray(chosen).slice(0, cardsCount);
  return { cards: finalCards, validSets: findValidSets(finalCards, attributesCount) };
}

function renderSetCardSVG(card) {
  const color = SET_COLORS[card.color];
  const fillType = SET_SHADINGS[card.shading];
  const count = card.count;
  const patId = `set-stripe-${++setStripeUid}`;

  let fillAttr = color;
  if (fillType === 'open') {
    fillAttr = 'none';
  } else if (fillType === 'striped') {
    fillAttr = `url(#${patId})`;
  }

  function drawGlyph(cx, cy) {
    if (card.shape === 0) {
      return `<ellipse cx="${cx}" cy="${cy}" rx="6" ry="14" fill="${fillAttr}" stroke="${color}" stroke-width="2" />`;
    } else if (card.shape === 1) {
      return `<polygon points="${cx},${cy - 14} ${cx + 7},${cy} ${cx},${cy + 14} ${cx - 7},${cy}" fill="${fillAttr}" stroke="${color}" stroke-width="2" />`;
    } else {
      return `<rect x="${cx - 6}" y="${cy - 14}" width="12" height="28" rx="6" fill="${fillAttr}" stroke="${color}" stroke-width="2" />`;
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
    <svg class="set-card-svg" viewBox="0 0 70 90" width="70" height="90" aria-hidden="true">
      <defs>
        <pattern id="${patId}" width="4" height="4" patternTransform="rotate(45)" patternUnits="userSpaceOnUse">
          <line x1="0" y1="0" x2="0" y2="4" stroke="${color}" stroke-width="1.8" />
        </pattern>
      </defs>
      <rect class="set-card-bg" width="70" height="90" rx="8" fill="#ffffff" stroke="rgba(0,0,0,0.15)" stroke-width="1.5" />
      ${borderDecor}
      ${glyphs}
    </svg>
  `;
}

export function mount(root, params, onFinish) {
  const level = clampLevel(params.level);
  const cfg = getLevelConfig(id, level);
  const totalTrials = params.trials || 8;
  const mode = cfg.mode || 'find_one';
  const tracker = new ScoreTracker(150);

  let isCancelled = false;
  let activeTimeouts = [];
  let rafId = null;
  let wrongUnlockTimer = null;

  function safeTimeout(fn, ms) {
    const tid = setTimeout(() => {
      activeTimeouts = activeTimeouts.filter(x => x !== tid);
      if (!isCancelled) fn();
    }, ms);
    activeTimeouts.push(tid);
    return tid;
  }

  function clearAllTimeouts() {
    activeTimeouts.forEach(clearTimeout);
    activeTimeouts = [];
  }

  function stopTimer() {
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
  }

  root.innerHTML = '';
  const container = document.createElement('div');
  container.className = 'game-workspace set-game-container';

  // HUD bar
  const hudBar = document.createElement('div');
  hudBar.className = 'game-hud-bar';
  hudBar.innerHTML = `
    <div class="game-hud-score">
      <span class="game-hud-score-label">${t('gameplay.score')}</span>
      <span id="set-hud-score" class="game-hud-score-val">0</span>
    </div>
    <div id="set-hud-combo" class="game-hud-combo">
      <span>🔥</span>
      <span id="set-hud-combo-val">1x</span>
    </div>
  `;
  container.appendChild(hudBar);

  const stageWrap = document.createElement('div');
  stageWrap.className = 'set-game-container';
  stageWrap.innerHTML = `
    <div class="set-prompt" id="set-prompt"></div>
    <div class="game-timer-track"><div class="game-timer-fill" id="set-timer-fill"></div></div>
    <div class="set-board-grid card" id="set-board"></div>
    <div class="set-count-choices" id="set-count-choices"></div>
  `;
  container.appendChild(stageWrap);
  root.appendChild(container);

  const scoreValEl = hudBar.querySelector('#set-hud-score');
  const comboEl = hudBar.querySelector('#set-hud-combo');
  const comboValEl = hudBar.querySelector('#set-hud-combo-val');
  const promptEl = stageWrap.querySelector('#set-prompt');
  const timerFill = stageWrap.querySelector('#set-timer-fill');
  const boardEl = stageWrap.querySelector('#set-board');
  const countChoicesEl = stageWrap.querySelector('#set-count-choices');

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

  let currentTrial = 0;
  let correctCount = 0;
  let trialStartTime = 0;
  const reactionTimes = [];
  let board = null;
  let selectedIndices = [];
  let foundDisjointIndices = new Set();
  let tripletsFoundThisBoard = 0;
  let cardButtons = [];
  let isBoardLocked = false;

  function updatePrompt() {
    if (mode === 'count_all') {
      promptEl.textContent = t('set_game.promptCount');
    } else if (mode === 'find_two_disjoint') {
      promptEl.textContent = `${t('set_game.promptDouble')} (${tripletsFoundThisBoard}/2)`;
    } else {
      promptEl.textContent = t('set_game.prompt');
    }
  }

  function loadBoard() {
    if (isCancelled) return;
    if (params.onProgress) params.onProgress(currentTrial + 1, totalTrials);
    if (wrongUnlockTimer) {
      clearTimeout(wrongUnlockTimer);
      wrongUnlockTimer = null;
    }

    isBoardLocked = false;
    selectedIndices = [];
    foundDisjointIndices.clear();
    tripletsFoundThisBoard = 0;
    board = generateBoard(cfg.cardsCount || 9, cfg.attributesCount || 4, cfg);
    updatePrompt();

    renderBoardOnce();
    renderCountModeIfNeeded();

    trialStartTime = performance.now();
    const limit = cfg.limitMs || 20000;
    stopTimer();
    if (timerFill) timerFill.style.width = '100%';

    const tick = () => {
      if (isCancelled || isBoardLocked) return;
      const elapsed = performance.now() - trialStartTime;
      const rem = Math.max(0, 1 - (elapsed / limit));
      if (timerFill) timerFill.style.width = `${(rem * 100).toFixed(1)}%`;
      if (elapsed >= limit) {
        onFail();
      } else {
        rafId = requestAnimationFrame(tick);
      }
    };
    rafId = requestAnimationFrame(tick);
  }

  function renderBoardOnce() {
    boardEl.innerHTML = '';
    cardButtons = [];

    board.cards.forEach((card, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'set-card-cell';
      btn.setAttribute('aria-pressed', 'false');
      btn.setAttribute('aria-label', `${card.count} ${COLOR_NAMES[card.color]} ${SHAPE_NAMES[card.shape]}`);
      btn.innerHTML = renderSetCardSVG(card);
      if (mode === 'count_all') {
        btn.disabled = true;
      } else {
        btn.addEventListener('click', () => onCardClick(idx));
      }
      boardEl.appendChild(btn);
      cardButtons.push(btn);
    });
  }

  function syncCardVisuals() {
    cardButtons.forEach((btn, idx) => {
      const isSelected = selectedIndices.includes(idx);
      const isFound = foundDisjointIndices.has(idx);
      btn.classList.toggle('selected', isSelected);
      btn.classList.toggle('choice-correct', isFound);
      btn.setAttribute('aria-pressed', isSelected ? 'true' : 'false');
      const svg = btn.querySelector('.set-card-svg');
      const bg = btn.querySelector('.set-card-bg');
      if (svg) svg.classList.toggle('selected', isSelected);
      if (bg) {
        bg.setAttribute('stroke', isFound ? '#22c55e' : (isSelected ? '#38bdf8' : 'rgba(0,0,0,0.15)'));
        bg.setAttribute('stroke-width', isFound || isSelected ? '3' : '1.5');
      }
    });
  }

  function renderCountModeIfNeeded() {
    countChoicesEl.innerHTML = '';
    if (mode !== 'count_all') return;

    const actual = board.validSets.length;
    const candidates = new Set([actual]);
    const offsets = [-2, -1, 1, 2, 3];
    for (const off of offsets) {
      if (candidates.size >= 4) break;
      const val = actual + off;
      if (val >= 1) candidates.add(val);
    }
    while (candidates.size < 4) {
      candidates.add(candidates.size + actual + 1);
    }
    const sortedCounts = Array.from(candidates).sort((a, b) => a - b);

    sortedCounts.forEach(countVal => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn btn-secondary';
      btn.textContent = t('set_game.countChoice', { count: countVal });
      btn.addEventListener('click', () => onCountAnswer(countVal, actual, btn));
      countChoicesEl.appendChild(btn);
    });
  }

  function onCountAnswer(chosen, actual, btnEl) {
    if (isCancelled || isBoardLocked) return;
    isBoardLocked = true;
    stopTimer();

    const rt = performance.now() - trialStartTime;
    const limit = cfg.limitMs || 20000;

    if (chosen === actual) {
      reactionTimes.push(rt);
      correctCount++;
      const res = tracker.registerHit(rt, limit);
      updateHUD(res.multiplier);
      playCorrect(res.combo);
      if (res.milestoneReached) playComboMilestone(res.multiplier);
      triggerHaptic('success');
      btnEl.classList.add('choice-correct');
      showFloatingScore(stageWrap, `+${res.earned}`, res.multiplier > 1);
    } else {
      tracker.registerMiss();
      updateHUD(1);
      playWrong();
      triggerScreenShake(stageWrap);
      triggerHaptic('error');
      btnEl.classList.add('choice-wrong');
    }

    currentTrial++;
    if (currentTrial < totalTrials) {
      safeTimeout(loadBoard, 850);
    } else {
      safeTimeout(finishGame, 900);
    }
  }

  function onCardClick(idx) {
    if (isCancelled || isBoardLocked || foundDisjointIndices.has(idx)) return;
    const pos = selectedIndices.indexOf(idx);
    if (pos !== -1) {
      selectedIndices.splice(pos, 1);
    } else if (selectedIndices.length < 3) {
      selectedIndices.push(idx);
    }
    syncCardVisuals();

    if (selectedIndices.length === 3) {
      isBoardLocked = true;
      checkSelectedTriplet();
    }
  }

  function checkSelectedTriplet() {
    const [i, j, k] = selectedIndices;
    const isValid = isSet(board.cards[i], board.cards[j], board.cards[k], cfg.attributesCount || 4);

    if (isValid) {
      const rt = performance.now() - trialStartTime;
      const limit = cfg.limitMs || 20000;

      if (mode === 'find_two_disjoint' && tripletsFoundThisBoard === 0) {
        // Lock first found set and let user find second disjoint set
        tripletsFoundThisBoard = 1;
        foundDisjointIndices.add(i);
        foundDisjointIndices.add(j);
        foundDisjointIndices.add(k);
        cardButtons[i].disabled = true;
        cardButtons[j].disabled = true;
        cardButtons[k].disabled = true;
        selectedIndices = [];
        isBoardLocked = false;
        updatePrompt();
        syncCardVisuals();
        const res = tracker.registerHit(rt, limit);
        updateHUD(res.multiplier);
        playCorrect(res.combo);
        triggerHaptic('success');
        showFloatingScore(stageWrap, `+${res.earned}`, res.multiplier > 1);
        return;
      }

      stopTimer();
      reactionTimes.push(rt);
      correctCount++;
      const res = tracker.registerHit(rt, limit);
      updateHUD(res.multiplier);
      playCorrect(res.combo);
      if (res.milestoneReached) playComboMilestone(res.multiplier);
      triggerHaptic('success');
      selectedIndices.forEach(idx => foundDisjointIndices.add(idx));
      syncCardVisuals();
      showFloatingScore(stageWrap, `+${res.earned}`, res.multiplier > 1);

      currentTrial++;
      if (currentTrial < totalTrials) {
        safeTimeout(loadBoard, 800);
      } else {
        safeTimeout(finishGame, 900);
      }
    } else {
      tracker.registerMiss();
      updateHUD(1);
      playWrong();
      triggerScreenShake(stageWrap);
      triggerHaptic('error');
      wrongUnlockTimer = safeTimeout(() => {
        wrongUnlockTimer = null;
        selectedIndices = [];
        isBoardLocked = false;
        syncCardVisuals();
      }, 400);
    }
  }

  function onFail() {
    if (isCancelled || isBoardLocked) return;
    isBoardLocked = true;
    stopTimer();
    if (wrongUnlockTimer) {
      clearTimeout(wrongUnlockTimer);
      wrongUnlockTimer = null;
    }
    tracker.registerMiss();
    updateHUD(1);
    playWrong();
    triggerScreenShake(stageWrap);
    triggerHaptic('error');

    currentTrial++;
    if (currentTrial < totalTrials) {
      safeTimeout(loadBoard, 800);
    } else {
      safeTimeout(finishGame, 900);
    }
  }

  function finishGame() {
    if (isCancelled) return;
    isBoardLocked = true;
    stopTimer();
    playComplete();
    triggerConfetti(root);

    const correctRatio = totalTrials > 0 ? (correctCount / totalTrials) : 0;
    const medianRtMs = calculateMedian(reactionTimes);
    const limit = cfg.limitMs || 20000;
    const speedBonus = medianRtMs !== null
      ? Math.max(0, Math.min(20, Math.round(((limit - medianRtMs) / limit) * 20)))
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
    loadBoard();
  }, () => isCancelled);

  return function unmount() {
    isCancelled = true;
    isBoardLocked = true;
    cancelCountdown();
    stopTimer();
    clearAllTimeouts();
    root.innerHTML = '';
  };
}
