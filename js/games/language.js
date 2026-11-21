// Game: Language (ენობრივი მოქნილობა — Anagram Rush / Bilingual Word Unscramble)
import { t, getLang } from '../i18n.js';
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
  triggerConfetti,
  shuffleArray
} from './base.js';
import { clampLevel, getLevelConfig, computeScore } from '../levels.js';

export const id = 'language';
export const domain = 'language';

export function defaultParams() {
  return { level: 1, trials: 8 };
}

// Curated Georgian nominative nouns strictly partitioned by character length (2..12)
export const GEORGIAN_WORDS_BY_LENGTH = {
  2: ['ხე', 'ცა', 'და', 'ჭა', 'ბუ', 'კუ', 'რუ', 'ძე', 'დო', 'ძუ'],
  3: ['მზე', 'ტყე', 'დღე', 'თმა', 'ძმა', 'რძე', 'რქა', 'ქვა', 'ყმა', 'მთა', 'გზა', 'თხა', 'ეზო', 'ენა', 'ჩაი', 'ტბა', 'თვე'],
  4: ['კარი', 'ხელი', 'პური', 'გული', 'წელი', 'ზღვა', 'ჩიტი', 'კატა', 'მელა', 'ხილი', 'ყანა', 'ბაღი', 'დანა', 'ჭიქა', 'ბატი', 'დილა', 'ღამე', 'ძალა', 'წესი', 'გორი', 'ფოთი', 'ველი', 'სოკო'],
  5: ['სახლი', 'ოთახი', 'სკამი', 'კოვზი', 'თეფში', 'ქვაბი', 'დათვი', 'ირემი', 'მგელი', 'შაშვი', 'წიგნი', 'წყალი', 'თვალი', 'თეთრი', 'ფრენა', 'წვიმა', 'ტალღა', 'სარკე', 'ხალხი', 'მტერი', 'ლექსი', 'ნიავი', 'კვირა', 'სევდა', 'იმედი', 'ვაშლი', 'ატამი', 'ნიორი', 'ხახვი', 'ცოდნა'],
  6: ['გონება', 'სიტყვა', 'ნათელი', 'ქალაქი', 'არწივი', 'მტრედი', 'მაგიდა', 'წერილი', 'პეპელა', 'ბუნება', 'მსხალი', 'საღამო', 'შუადღე', 'რწმენა', 'ბრძოლა', 'მარცხი', 'სწავლა', 'კანონი', 'ბათუმი', 'სოხუმი', 'მცხეთა', 'თელავი', 'ოკეანე', 'სინაზე', 'ტყუილი'],
  7: ['ალუბალი', 'სტაფილო', 'სიბრძნე', 'სიჩქარე', 'სინათლე', 'სიზმარი', 'სანთელი', 'ყვავილი', 'სიმღერა', 'ღრუბელი', 'ჩანგალი', 'ფანჯარა', 'სიამაყე', 'სამყარო', 'ზამთარი', 'ზაფხული', 'თბილისი', 'ქუთაისი', 'რუსთავი', 'ზუგდიდი', 'მდინარე', 'მწერალი', 'სიბნელე', 'ქვეყანა'],
  8: ['მეგობარი', 'წელიწადი', 'სიცოცხლე', 'სიხარული', 'მშვიდობა', 'სიმამაცე', 'სიმართლე', 'სამშობლო', 'მერცხალი', 'მხატვარი', 'მთავრობა', 'სიმდიდრე', 'მომავალი', 'მოლოდინი', 'საოცრება', 'სასწაული'],
  9: ['სისუფთავე', 'მწვერვალი', 'ქარიშხალი', 'გაზაფხული', 'შემოდგომა', 'სიყვარული', 'დასვენება', 'სამართალი', 'მიწისძვრა', 'განათლება', 'თავდადება', 'მოთმინება', 'ერთგულება', 'მშობლიური', 'გულუხვობა', 'თანადგომა', 'გამძლეობა', 'შთაგონება'],
  10: ['გამარჯვება', 'სახელმწიფო', 'საქართველო', 'წყალდიდობა', 'ფარშავანგი', 'ახალგაზრდა', 'შვილიშვილი', 'დეიდაშვილი', 'ავტომობილი', 'ვერტმფრენი', 'ველოსიპედი', 'მატარებელი', 'ტელევიზორი', 'მიკროსკოპი', 'ბიბლიოთეკა', 'მეცნიერება', 'მადლიერება', 'სოლიდარობა'],
  11: ['თავმდაბლობა', 'მზრუნველობა', 'თანაგრძნობა', 'თავდაჯერება', 'მამიდაშვილი', 'აკადემიკოსი', 'არქიტექტორი', 'კომპოზიტორი', 'საავადმყოფო', 'ლაბორატორია', 'ციხესიმაგრე', 'თავისუფლება', 'შემფასებელი', 'თავშესაფარი', 'მონაწილეობა', 'მოქალაქეობა', 'ქველმოქმედი', 'ფოტოაპარატი', 'თანამგზავრი', 'გამჭრიახობა'],
  12: ['მასწავლებელი', 'ხელმძღვანელი', 'გამომძიებელი', 'უნივერსიტეტი', 'თვითმფრინავი', 'გამომცემლობა', 'მომხმარებელი', 'თანამშრომელი', 'შთამომავლობა', 'მემკვიდრეობა', 'შემსრულებელი', 'გამარჯვებული', 'დამფუძნებელი', 'მესაკუთრეობა', 'კეთილმოსურნე', 'მომსახურეობა']
};

export const ENGLISH_WORDS_BY_LENGTH = {
  2: ['go', 'up', 'do', 'we', 'he', 'by', 'no', 'so', 'in', 'on'],
  3: ['sun', 'sky', 'day', 'sea', 'art', 'owl', 'fox', 'oak', 'map', 'key', 'air', 'ice', 'gem', 'red', 'tea', 'cup'],
  4: ['mind', 'tree', 'wind', 'rain', 'star', 'book', 'fire', 'home', 'song', 'bird', 'moon', 'wave', 'gold', 'seed', 'time', 'lamp', 'lake', 'leaf'],
  5: ['brain', 'light', 'water', 'earth', 'cloud', 'flame', 'stone', 'river', 'heart', 'dream', 'sound', 'voice', 'spark', 'truth', 'peace', 'clock', 'piano', 'apple'],
  6: ['memory', 'bridge', 'forest', 'garden', 'island', 'planet', 'silver', 'spring', 'winter', 'summer', 'mirror', 'anchor', 'beacon', 'wisdom', 'energy', 'spirit', 'castle', 'violet'],
  7: ['compass', 'horizon', 'journey', 'balance', 'crystal', 'harmony', 'silence', 'freedom', 'pattern', 'thought', 'captain', 'morning', 'evening', 'library', 'thunder', 'lantern'],
  8: ['strength', 'kindness', 'treasure', 'mountain', 'sunshine', 'building', 'language', 'question', 'solution', 'strategy', 'momentum', 'daylight', 'creative', 'progress', 'spectrum'],
  9: ['attention', 'discovery', 'education', 'knowledge', 'adventure', 'happiness', 'brilliant', 'character', 'structure', 'principle', 'precision', 'threshold', 'milestone', 'framework'],
  10: ['foundation', 'reflection', 'confidence', 'compassion', 'discipline', 'perception', 'technology', 'innovation', 'expression', 'motivation', 'generation', 'simplicity'],
  11: ['imagination', 'celebration', 'achievement', 'exploration', 'information', 'perspective', 'inspiration', 'equilibrium', 'reliability', 'temperature', 'electricity'],
  12: ['architecture', 'intelligence', 'conversation', 'organization', 'headquarters', 'preservation', 'neighborhood', 'relationship', 'breakthrough', 'championship']
};

const GEORGIAN_LETTERS = [
  'ა', 'ბ', 'გ', 'დ', 'ე', 'ვ', 'ზ', 'თ', 'ი', 'კ', 'ლ', 'მ', 'ნ', 'ო', 'პ', 'ჟ', 'რ', 'ს', 'ტ', 'უ', 'ფ', 'ქ', 'ღ', 'ყ', 'შ', 'ჩ', 'ც', 'ძ', 'წ', 'ჭ', 'ხ', 'ჯ', 'ჰ'
];
const ENGLISH_LETTERS = 'abcdefghijklmnopqrstuvwxyz'.split('');

export function mount(root, params, onFinish) {
  const level = clampLevel(params.level);
  const cfg = getLevelConfig(id, level);
  const totalTrials = params.trials || 8;
  const isEn = getLang() === 'en';
  const wordBank = isEn ? ENGLISH_WORDS_BY_LENGTH : GEORGIAN_WORDS_BY_LENGTH;
  const alphabet = isEn ? ENGLISH_LETTERS : GEORGIAN_LETTERS;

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

  // Scale limit generously for longer words (8-12 chars) so level 11-15 stays intense yet playable
  const trialLimitMs = Math.max(cfg.limitMs || 6000, (cfg.lengthMax || 6) * 1400);
  const tracker = new ScoreTracker(130);
  let currentTrialIndex = 0;
  let correctCount = 0;
  const reactionTimes = [];
  let trialStartTime = 0;
  let trialActive = false;
  let rafId = null;

  const usedWords = new Set();
  let currentTargetWord = '';
  let selectedIndices = [];
  let currentTileElements = [];
  let scrambledLetters = [];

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

  // Timer bar
  const timerTrack = document.createElement('div');
  timerTrack.className = 'game-timer-track';
  const timerFill = document.createElement('div');
  timerFill.className = 'game-timer-fill';
  timerTrack.appendChild(timerFill);
  container.appendChild(timerTrack);

  // Target slot (where assembled word appears)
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
  if (cfg.allowReveal !== false) {
    controls.appendChild(revealBtn);
  }

  container.appendChild(controls);
  root.appendChild(container);

  clearBtn.addEventListener('click', () => {
    if (!trialActive || isCancelled) return;
    resetSelection();
  });

  revealBtn.addEventListener('click', () => {
    revealAnswer();
  });

  function stopTimer() {
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
  }

  function notifyProgress() {
    if (params.onProgress) {
      params.onProgress(currentTrialIndex + 1, totalTrials);
    }
  }

  function pickWord() {
    const minL = cfg.lengthMin || 3;
    const maxL = cfg.lengthMax || 6;
    const candidates = [];
    for (let l = minL; l <= maxL; l++) {
      const pool = wordBank[l] || [];
      for (const w of pool) {
        if (!usedWords.has(w)) candidates.push(w);
      }
    }
    if (candidates.length > 0) {
      const chosen = candidates[Math.floor(Math.random() * candidates.length)];
      usedWords.add(chosen);
      return chosen;
    }
    const fallbackPool = wordBank[minL] || wordBank[4];
    return fallbackPool[Math.floor(Math.random() * fallbackPool.length)];
  }

  function scrambleWord(word) {
    const letters = [...word];
    let scrambled;
    if (letters.length === 2) {
      scrambled = letters[0] !== letters[1] ? [letters[1], letters[0]] : letters;
    } else {
      scrambled = shuffleArray(letters);
      let attempts = 0;
      while (attempts < 12 && scrambled.join('') === word) {
        scrambled = shuffleArray(letters);
        attempts++;
      }
    }

    const nDecoys = cfg.decoyLetters || 0;
    for (let d = 0; d < nDecoys; d++) {
      const randomChar = alphabet[Math.floor(Math.random() * alphabet.length)];
      scrambled.push(randomChar);
    }

    return shuffleArray(scrambled);
  }

  function resetSelection() {
    if (!trialActive) return;
    selectedIndices = [];
    currentTileElements.forEach(tile => tile.classList.remove('used'));
    updateTargetSlot();
  }

  function updateTargetSlot() {
    targetSlot.innerHTML = '';
    const currentWord = selectedIndices.map(idx => scrambledLetters[idx]).join('');
    const targetLength = [...currentTargetWord].length;

    for (let i = 0; i < targetLength; i++) {
      if (i < selectedIndices.length) {
        const char = scrambledLetters[selectedIndices[i]];
        const box = document.createElement('button');
        box.type = 'button';
        box.className = 'anagram-tile slot-filled';
        box.textContent = char;
        box.setAttribute('aria-label', char);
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

    if (selectedIndices.length === targetLength) {
      checkAssembledWord(currentWord);
    }
  }

  function selectRackIndex(idx) {
    if (!trialActive || isCancelled) return;
    const tile = currentTileElements[idx];
    if (!tile || tile.classList.contains('used')) return;
    const targetLen = [...currentTargetWord].length;
    if (selectedIndices.length < targetLen) {
      selectedIndices.push(idx);
      tile.classList.add('used');
      playTone(520, 'sine', 0.05, 0.05);
      updateTargetSlot();
    }
  }

  function handleTimeout() {
    if (!trialActive || isCancelled) return;
    trialActive = false;
    stopTimer();

    tracker.registerMiss();
    updateHUD(1);
    playWrong();
    triggerHaptic('error');
    triggerScreenShake(container);

    targetSlot.innerHTML = '';
    for (const char of [...currentTargetWord]) {
      const box = document.createElement('div');
      box.className = 'anagram-tile slot-filled tile-wrong';
      box.textContent = char;
      targetSlot.appendChild(box);
    }
    promptEl.textContent = '⏱ ' + t('gameplay.correctWas') + currentTargetWord;
    promptEl.className = 'game-instruction-banner text-danger';

    safeTimeout(nextTrial, 1300);
  }

  function checkAssembledWord(word) {
    if (!trialActive) return;
    trialActive = false;
    stopTimer();

    const rt = performance.now() - trialStartTime;
    const dictionary = wordBank[[...word].length] || [];
    const isCorrect = word === currentTargetWord || dictionary.includes(word);

    if (isCorrect) {
      correctCount++;
      reactionTimes.push(rt);

      const res = tracker.registerHit(rt, trialLimitMs);
      updateHUD(res.multiplier);
      playCorrect(res.combo);
      triggerHaptic('light');

      if (res.milestoneReached) {
        playComboMilestone(res.multiplier);
      }

      showFloatingScore(targetSlot, `+${res.earned}${res.multiplier > 1 ? ` (${res.multiplier}x)` : ''}`, res.multiplier > 1);

      targetSlot.querySelectorAll('.slot-filled').forEach(el => {
        el.classList.add('tile-correct');
      });
      promptEl.textContent = '✓ ' + word;
      promptEl.className = 'game-instruction-banner text-ok';

      safeTimeout(nextTrial, 700);
    } else {
      tracker.registerMiss();
      updateHUD(1);
      playWrong();
      triggerHaptic('error');
      triggerScreenShake(container);

      targetSlot.querySelectorAll('.slot-filled').forEach(el => {
        el.classList.add('tile-wrong');
      });
      promptEl.textContent = '✕ ' + t('gameplay.correctWas') + currentTargetWord;
      promptEl.className = 'game-instruction-banner text-danger';

      safeTimeout(nextTrial, 1300);
    }
  }

  function revealAnswer() {
    if (!trialActive) return;
    trialActive = false;
    stopTimer();

    tracker.registerMiss();
    updateHUD(1);
    playWrong();
    triggerHaptic('error');
    triggerScreenShake(container);

    targetSlot.innerHTML = '';
    for (const char of [...currentTargetWord]) {
      const box = document.createElement('div');
      box.className = 'anagram-tile slot-filled tile-hint';
      box.textContent = char;
      targetSlot.appendChild(box);
    }

    promptEl.textContent = '💡 ' + t('gameplay.correctWas') + currentTargetWord;
    promptEl.className = 'game-instruction-banner text-accent';

    safeTimeout(nextTrial, 1600);
  }

  function startTrial() {
    if (isCancelled) return;
    notifyProgress();
    selectedIndices = [];
    currentTileElements = [];

    currentTargetWord = pickWord();
    scrambledLetters = scrambleWord(currentTargetWord);

    promptEl.textContent = t('gameplay.anagramPrompt');
    promptEl.className = 'game-instruction-banner';

    updateTargetSlot();

    letterRack.innerHTML = '';
    scrambledLetters.forEach((char, idx) => {
      const tile = document.createElement('button');
      tile.type = 'button';
      tile.className = 'anagram-tile';
      tile.textContent = char;
      tile.dataset.index = idx;
      tile.addEventListener('click', () => selectRackIndex(idx));
      letterRack.appendChild(tile);
      currentTileElements.push(tile);
    });

    trialStartTime = performance.now();
    trialActive = true;
    timerFill.style.width = '100%';

    stopTimer();
    const tick = () => {
      if (!trialActive || isCancelled) return;
      const elapsed = performance.now() - trialStartTime;
      const rem = Math.max(0, 1 - (elapsed / trialLimitMs));
      timerFill.style.width = `${(rem * 100).toFixed(1)}%`;
      if (elapsed >= trialLimitMs) {
        handleTimeout();
      } else {
        rafId = requestAnimationFrame(tick);
      }
    };
    rafId = requestAnimationFrame(tick);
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
    if (isCancelled) return;
    trialActive = false;
    stopTimer();
    window.removeEventListener('keydown', onKeyDown);
    playComplete();
    triggerConfetti(root);

    const correctRatio = totalTrials > 0 ? (correctCount / totalTrials) : 0;
    const medianRtMs = calculateMedian(reactionTimes);
    const speedBonus = medianRtMs !== null ? Math.max(0, Math.min(20, Math.round((7000 - medianRtMs) / 140))) : 0;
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
    if (e.key === 'Backspace') {
      e.preventDefault();
      if (selectedIndices.length > 0) {
        const removedIdx = selectedIndices.pop();
        if (currentTileElements[removedIdx]) {
          currentTileElements[removedIdx].classList.remove('used');
        }
        playTone(420, 'sine', 0.04, 0.04);
        updateTargetSlot();
      }
      return;
    }
    if (e.key === 'Escape' || e.key === 'Delete') {
      e.preventDefault();
      resetSelection();
      return;
    }
    const ch = e.key.toLowerCase();
    if ([...ch].length === 1) {
      const matchIdx = scrambledLetters.findIndex((letter, i) =>
        letter === ch && !currentTileElements[i]?.classList.contains('used')
      );
      if (matchIdx !== -1) {
        e.preventDefault();
        selectRackIndex(matchIdx);
      }
    }
  }
  window.addEventListener('keydown', onKeyDown);

  const cancelCountdown = runCountdown(root, () => {
    startTrial();
  }, () => isCancelled);

  return function unmount() {
    isCancelled = true;
    cancelCountdown();
    stopTimer();
    clearAllTimeouts();
    window.removeEventListener('keydown', onKeyDown);
    root.innerHTML = '';
  };
}
