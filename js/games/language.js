// Game: Language (ენობრივი მოქნილობა — Anagram Rush / Georgian Word Unscramble)
import { t } from '../i18n.js';
import {
  runCountdown,
  playCorrect,
  playWrong,
  playTone,
  playComboMilestone,
  playComplete,
  calculateMedian,
  ScoreTracker,
  showFloatingScore,
  triggerScreenShake,
  triggerHaptic,
  triggerConfetti
} from './base.js';

export const id = 'language';
export const domain = 'language';

export function defaultParams() {
  return { level: 1, trials: 8 };
}

// Curated Georgian words partitioned by difficulty / length
const GEORGIAN_WORDS_BY_LEVEL = {
  easy: [
    'მზე', 'ცა', 'ხე', 'ტყე', 'დღე', 'ზღვა', 'გული', 'წელი', 'კარი', 'თვალი', 'წიგნი', 'წყალი', 'ხელი', 'პური', 'თეთრი'
  ],
  medium: [
    'გონება', 'სიტყვა', 'ნათელი', 'ქალაქი', 'სიცოცხლე', 'ფრენა', 'წვიმა', 'ტალღა', 'მშვიდობა', 'მთა', 'სინათლე', 'სიჩქარე'
  ],
  hard: [
    'სიხარული', 'მეგობარი', 'სიმართლე', 'მოგზაური', 'სილამაზე', 'სიბრძნე', 'ვარსკვლავი', 'გამარჯვება', 'გამოწვევა'
  ]
};

export function mount(root, params, onFinish) {
  const level = Math.min(10, Math.max(1, params.level || 1));
  const totalTrials = params.trials || 8;
  let isCancelled = false;
  let activeTimeouts = [];

  function safeTimeout(fn, ms) {
    const tid = setTimeout(() => {
      activeTimeouts = activeTimeouts.filter(id => id !== tid);
      if (!isCancelled) fn();
    }, ms);
    activeTimeouts.push(tid);
    return tid;
  }

  function clearAllTimeouts() {
    activeTimeouts.forEach(clearTimeout);
    activeTimeouts = [];
  }

  // Per-word time limit
  const trialLimitMs = Math.max(3500, 8000 - level * 400);

  const tracker = new ScoreTracker(130);
  let currentTrialIndex = 0;
  let correctCount = 0;
  const reactionTimes = [];
  let trialStartTime = 0;
  let trialActive = false;

  let currentTargetWord = '';
  let selectedIndices = [];
  let currentTileElements = [];

  // Setup DOM container
  root.innerHTML = '';
  const container = document.createElement('div');
  container.className = 'game-workspace language-game';

  // HUD bar
  const hudBar = document.createElement('div');
  hudBar.className = 'game-hud-bar';
  hudBar.innerHTML = `
    <div class="game-hud-score">
      <span class="game-hud-score-label">${t('gameplay.score')}</span>
      <span id="lng-hud-score" class="game-hud-score-val">0</span>
    </div>
    <div id="lng-hud-combo" class="game-hud-combo">
      <span>🔥</span>
      <span id="lng-hud-combo-val">1x</span>
    </div>
  `;
  container.appendChild(hudBar);

  const scoreValEl = hudBar.querySelector('#lng-hud-score');
  const comboEl = hudBar.querySelector('#lng-hud-combo');
  const comboValEl = hudBar.querySelector('#lng-hud-combo-val');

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
  promptEl.textContent = t('gameplay.anagramPrompt');
  container.appendChild(promptEl);

  // Target slot (where selected letters appear)
  const targetSlot = document.createElement('div');
  targetSlot.className = 'anagram-target-slot';
  container.appendChild(targetSlot);

  // Scrambled letter rack
  const letterRack = document.createElement('div');
  letterRack.className = 'anagram-rack';
  container.appendChild(letterRack);

  // Controls
  const controls = document.createElement('div');
  controls.className = 'anagram-controls';

  const clearBtn = document.createElement('button');
  clearBtn.type = 'button';
  clearBtn.className = 'btn btn-secondary';
  clearBtn.textContent = '↺ ' + t('gameplay.clearWord');
  controls.appendChild(clearBtn);

  const revealBtn = document.createElement('button');
  revealBtn.type = 'button';
  revealBtn.className = 'btn btn-reveal';
  revealBtn.textContent = '💡 ' + t('gameplay.showAnswer');
  controls.appendChild(revealBtn);

  container.appendChild(controls);

  root.appendChild(container);

  clearBtn.addEventListener('click', () => {
    resetSelection();
  });

  revealBtn.addEventListener('click', () => {
    revealAnswer();
  });

  function notifyProgress() {
    if (params.onProgress) {
      params.onProgress(currentTrialIndex + 1, totalTrials);
    }
  }

  // Pick word according to level
  function pickWord() {
    let pool = GEORGIAN_WORDS_BY_LEVEL.easy;
    if (level >= 4 && level <= 7) {
      pool = GEORGIAN_WORDS_BY_LEVEL.medium;
    } else if (level >= 8) {
      pool = GEORGIAN_WORDS_BY_LEVEL.hard;
    }
    return pool[Math.floor(Math.random() * pool.length)];
  }

  function scrambleWord(word) {
    const letters = word.split('');
    let scrambled = [...letters];
    // Keep shuffling until not identical to original (unless length <= 2)
    let attempts = 0;
    while (attempts < 10 && scrambled.join('') === word && letters.length > 2) {
      scrambled.sort(() => Math.random() - 0.5);
      attempts++;
    }
    return scrambled;
  }

  let scrambledLetters = [];

  function resetSelection() {
    selectedIndices = [];
    currentTileElements.forEach(tile => tile.classList.remove('used'));
    updateTargetSlot();
  }

  function updateTargetSlot() {
    targetSlot.innerHTML = '';
    const currentWord = selectedIndices.map(idx => scrambledLetters[idx]).join('');

    for (let i = 0; i < currentTargetWord.length; i++) {
      if (i < currentWord.length) {
        const box = document.createElement('button');
        box.type = 'button';
        box.className = 'anagram-tile slot-filled';
        box.textContent = currentWord[i];
        box.setAttribute('aria-label', currentWord[i]);
        box.addEventListener('click', () => {
          if (!trialActive) return;
          const removedIdx = selectedIndices.splice(i, 1)[0];
          if (currentTileElements[removedIdx]) {
            currentTileElements[removedIdx].classList.remove('used');
          }
          playTone(420, 'sine', 0.04, 0.04);
          updateTargetSlot();
        });
        targetSlot.appendChild(box);
      } else {
        const box = document.createElement('div');
        box.className = 'anagram-tile';
        box.textContent = '';
        box.style.borderStyle = 'dashed';
        box.style.opacity = '0.5';
        targetSlot.appendChild(box);
      }
    }

    // Check if word completed
    if (currentWord.length === currentTargetWord.length) {
      checkAssembledWord(currentWord);
    }
  }

  function checkAssembledWord(word) {
    if (!trialActive) return;
    trialActive = false;

    const rt = performance.now() - trialStartTime;
    const isCorrect = word === currentTargetWord;

    if (isCorrect) {
      correctCount++;
      reactionTimes.push(rt);

      const res = tracker.registerHit(rt, trialLimitMs);
      updateHUD(res.multiplier);
      playCorrect(res.combo);
      triggerHaptic('light');

      if (res.multiplier > 1 && res.combo % 3 === 0) {
        playComboMilestone(res.multiplier);
      }

      showFloatingScore(targetSlot, `+${res.earned}${res.multiplier > 1 ? ` (${res.multiplier}x)` : ''}`, res.multiplier > 1);
      promptEl.textContent = '✓ ' + currentTargetWord;
      promptEl.className = 'game-instruction-banner text-ok';

      safeTimeout(nextTrial, 500);
    } else {
      const res = tracker.registerMiss();
      updateHUD(res.multiplier);
      playWrong();
      triggerHaptic('error');
      triggerScreenShake(container);

      promptEl.innerHTML = `<span>✕ ${t('gameplay.correctWas')}<strong>${currentTargetWord}</strong></span>`;
      promptEl.className = 'game-instruction-banner text-danger';

      targetSlot.innerHTML = '';
      for (let i = 0; i < currentTargetWord.length; i++) {
        const box = document.createElement('div');
        box.className = 'anagram-tile slot-revealed slot-revealed-error';
        box.textContent = currentTargetWord[i];
        targetSlot.appendChild(box);
      }
      currentTileElements.forEach(tile => tile.classList.add('used'));

      let advanceTimer = safeTimeout(nextTrial, 1800);
      const onQuickAdvance = () => {
        if (isCancelled) return;
        container.removeEventListener('click', onQuickAdvance);
        clearTimeout(advanceTimer);
        nextTrial();
      };
      safeTimeout(() => {
        container.addEventListener('click', onQuickAdvance, { once: true });
      }, 150);
    }
  }

  function revealAnswer() {
    if (!trialActive) return;
    trialActive = false;

    const res = tracker.registerMiss();
    updateHUD(res.multiplier);
    playTone(392, 'sine', 0.12, 0.05);
    triggerHaptic('light');

    promptEl.innerHTML = `<span>💡 ${t('gameplay.correctWas')}<strong>${currentTargetWord}</strong></span>`;
    promptEl.className = 'game-instruction-banner text-ok';

    targetSlot.innerHTML = '';
    for (let i = 0; i < currentTargetWord.length; i++) {
      const box = document.createElement('div');
      box.className = 'anagram-tile slot-revealed';
      box.textContent = currentTargetWord[i];
      targetSlot.appendChild(box);
    }
    currentTileElements.forEach(tile => tile.classList.add('used'));

    let advanceTimer = safeTimeout(nextTrial, 1800);
    const onQuickAdvance = () => {
      if (isCancelled) return;
      container.removeEventListener('click', onQuickAdvance);
      clearTimeout(advanceTimer);
      nextTrial();
    };
    safeTimeout(() => {
      container.addEventListener('click', onQuickAdvance, { once: true });
    }, 150);
  }

  function handleTileClick(index, tileEl) {
    if (!trialActive) return;
    if (selectedIndices.includes(index)) {
      // Toggle unselect if clicked again
      const pos = selectedIndices.indexOf(index);
      selectedIndices.splice(pos, 1);
      tileEl.classList.remove('used');
      playTone(420, 'sine', 0.04, 0.04);
      updateTargetSlot();
      return;
    }
    selectedIndices.push(index);
    tileEl.classList.add('used');
    playTone(520 + selectedIndices.length * 60, 'sine', 0.04, 0.04);
    updateTargetSlot();
  }

  // Keyboard typing support (Georgian letters or Backspace)
  function onKeyDown(e) {
    if (!trialActive) return;
    if (e.key === 'Backspace') {
      e.preventDefault();
      if (selectedIndices.length > 0) {
        const lastIdx = selectedIndices.pop();
        if (currentTileElements[lastIdx]) {
          currentTileElements[lastIdx].classList.remove('used');
        }
        updateTargetSlot();
      }
      return;
    }

    // Check if key matches an unused tile letter
    const key = e.key;
    const availableTileIdx = scrambledLetters.findIndex((char, idx) => char === key && !selectedIndices.includes(idx));
    if (availableTileIdx !== -1) {
      e.preventDefault();
      handleTileClick(availableTileIdx, currentTileElements[availableTileIdx]);
    }
  }
  window.addEventListener('keydown', onKeyDown);

  function startTrial() {
    if (isCancelled) return;
    notifyProgress();
    selectedIndices = [];
    currentTileElements = [];

    currentTargetWord = pickWord();
    scrambledLetters = scrambleWord(currentTargetWord);

    promptEl.textContent = t('gameplay.anagramPrompt');
    promptEl.className = 'game-instruction-banner';

    // Render rack
    letterRack.innerHTML = '';
    scrambledLetters.forEach((letter, idx) => {
      const tile = document.createElement('button');
      tile.type = 'button';
      tile.className = 'anagram-tile';
      tile.textContent = letter;
      tile.addEventListener('click', () => handleTileClick(idx, tile));
      letterRack.appendChild(tile);
      currentTileElements.push(tile);
    });

    updateTargetSlot();

    trialStartTime = performance.now();
    trialActive = true;
  }

  function nextTrial() {
    currentTrialIndex++;
    if (currentTrialIndex < totalTrials) {
      startTrial();
    } else {
      finishGame();
    }
  }

  function finishGame() {
    playComplete();
    triggerConfetti(root);

    const correctRatio = totalTrials > 0 ? (correctCount / totalTrials) : 0;
    const medianRtMs = calculateMedian(reactionTimes) || 2800;

    const speedBonus = Math.max(0, Math.min(25, Math.round((4500 - medianRtMs) / 60)));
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
