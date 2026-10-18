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
import { clampLevel, getLevelConfig, computeScore } from '../levels.js';

export const id = 'language';
export const domain = 'language';

export function defaultParams() {
  return { level: 1, trials: 8 };
}

// Curated, verified Georgian nominative nouns strictly partitioned by length ([...w].length = 2..12)
const GEORGIAN_WORDS_BY_LENGTH = {
  2: ['ხე', 'ცა', 'და', 'ჭა', 'ბუ', 'კუ', 'რუ', 'ძე', 'დო', 'ძუ'],
  3: ['მზე', 'ტყე', 'დღე', 'თმა', 'ძმა', 'რძე', 'რქა', 'ქვა', 'ყმა', 'მთა', 'გზა', 'თხა', 'ეზო', 'ენა', 'ჩაი', 'ტბა', 'თვე'],
  4: ['კარი', 'ხელი', 'პური', 'გული', 'წელი', 'ზღვა', 'ჩიტი', 'კატა', 'მელა', 'ხილი', 'ყანა', 'ბაღი', 'დანა', 'ჭიქა', 'ბატი', 'დილა', 'ღამე', 'ძალა', 'წესი', 'გორი', 'ფოთი', 'ველი', 'სოკო'],
  5: ['სახლი', 'ოთახი', 'სკამი', 'კოვზი', 'თეფში', 'ქვაბი', 'დათვი', 'ირემი', 'მგელი', 'შაშვი', 'წიგნი', 'წყალი', 'თვალი', 'თეთრი', 'ფრენა', 'წვიმა', 'ტალღა', 'სარკე', 'ხალხი', 'მტერი', 'ლექსი', 'ნიავი', 'კვირა', 'სევდა', 'იმედი'],
  6: ['გონება', 'სიტყვა', 'ნათელი', 'ქალაქი', 'არწივი', 'მტრედი', 'მაგიდა', 'წერილი', 'პეპელა', 'ბუნება', 'ვაშლი', 'მსხალი', 'ატამი', 'ნიორი', 'ხახვი', 'საღამო', 'შუადღე', 'რწმენა', 'ბრძოლა', 'მარცხი', 'სწავლა', 'ცოდნა', 'კანონი'],
  7: ['ალუბალი', 'სტაფილო', 'სიბრძნე', 'სიჩქარე', 'სინათლე', 'სიზმარი', 'სანთელი', 'ყვავილი', 'სიმღერა', 'ღრუბელი', 'ჩანგალი', 'ფანჯარა', 'სიამაყე', 'სამყარო', 'ზამთარი', 'ზაფხული', 'თბილისი', 'ქუთაისი', 'ბათუმი', 'სოხუმი', 'რუსთავი', 'მცხეთა', 'თელავი', 'ზუგდიდი', 'მდინარე', 'ოკეანე'],
  8: ['მეგობარი', 'წელიწადი', 'სიცოცხლე', 'სიხარული', 'მშვიდობა', 'სიმამაცე', 'სიმართლე', 'სამშობლო', 'მერცხალი', 'მხატვარი', 'მთავრობა', 'მწერალი', 'სიბნელე', 'სინაზე', 'სიმდიდრე', 'მომავალი', 'მოლოდინი', 'საოცრება', 'სასწაული', 'ტყუილი', 'ქვეყანა'],
  9: ['სისუფთავე', 'მწვერვალი', 'ქარიშხალი', 'გაზაფხული', 'შემოდგომა', 'სიყვარული', 'დასვენება', 'სამართალი', 'მიწისძვრა', 'განათლება', 'თავდადება', 'მოთმინება', 'ერთგულება', 'მშობლიური', 'გულუხვობა', 'სიამაყისა', 'თანადგომა', 'სოლიდარობა', 'გამძლეობა'],
  10: ['გამარჯვება', 'სახელმწიფო', 'საქართველო', 'წყალდიდობა', 'ფარშავანგი', 'ახალგაზრდა', 'შვილიშვილი', 'დეიდაშვილი', 'ავტომობილი', 'ვერტმფრენი', 'ველოსიპედი', 'მატარებელი', 'ტელევიზორი', 'მიკროსკოპი', 'ბიბლიოთეკა', 'მეცნიერება', 'მადლიერება', 'შთაგონება'],
  11: ['თავმდაბლობა', 'მზრუნველობა', 'თანაგრძნობა', 'თავდაჯერება', 'მამიდაშვილი', 'აკადემიკოსი', 'არქიტექტორი', 'კომპოზიტორი', 'საავადმყოფო', 'ლაბორატორია', 'ციხესიმაგრე', 'თავისუფლება', 'შემფასებელი', 'თავშესაფარი', 'მონაწილეობა', 'მოქალაქეობა', 'ქველმოქმედი', 'ფოტოაპარატი', 'თანამგზავრი', 'გამჭრიახობა'],
  12: ['მასწავლებელი', 'ხელმძღვანელი', 'გამომძიებელი', 'უნივერსიტეტი', 'თვითმფრინავი', 'გამომცემლობა', 'მომხმარებელი', 'თანამშრომელი', 'შთამომავლობა', 'მემკვიდრეობა', 'შემსრულებელი', 'გამარჯვებული', 'დამფუძნებელი', 'მესაკუთრეობა', 'კეთილმოსურნე', 'მომსახურეობა']
};

const GEORGIAN_LETTERS = [
  'ა', 'ბ', 'გ', 'დ', 'ე', 'ვ', 'ზ', 'თ', 'ი', 'კ', 'ლ', 'მ', 'ნ', 'ო', 'პ', 'ჟ', 'რ', 'ს', 'ტ', 'უ', 'ფ', 'ქ', 'ღ', 'ყ', 'შ', 'ჩ', 'ც', 'ძ', 'წ', 'ჭ', 'ხ', 'ჯ', 'ჰ'
];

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

  const trialLimitMs = cfg.limitMs;
  const tracker = new ScoreTracker(130);
  let currentTrialIndex = 0;
  let correctCount = 0;
  const reactionTimes = [];
  let trialStartTime = 0;
  let trialActive = false;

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
  // Twist: anagram.noreveal at Level 15
  if (cfg.allowReveal !== false) {
    controls.appendChild(revealBtn);
  }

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

  function pickWord() {
    const minL = cfg.lengthMin || 3;
    const maxL = cfg.lengthMax || 6;
    const allowedLengths = [];
    for (let l = minL; l <= maxL; l++) {
      if (GEORGIAN_WORDS_BY_LENGTH[l] && GEORGIAN_WORDS_BY_LENGTH[l].length > 0) {
        allowedLengths.push(l);
      }
    }
    const chosenLen = allowedLengths[Math.floor(Math.random() * allowedLengths.length)] || 4;
    const pool = GEORGIAN_WORDS_BY_LENGTH[chosenLen];
    return pool[Math.floor(Math.random() * pool.length)];
  }

  function shuffleArray(arr) {
    const a = [...arr];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function scrambleWord(word) {
    const letters = [...word];
    let scrambled = shuffleArray(letters);
    let attempts = 0;
    while (attempts < 10 && scrambled.join('') === word && letters.length > 2) {
      scrambled = shuffleArray(letters);
      attempts++;
    }

    // Add decoy letters (twist: anagram.decoy)
    const nDecoys = cfg.decoyLetters || 0;
    for (let d = 0; d < nDecoys; d++) {
      const randomChar = GEORGIAN_LETTERS[Math.floor(Math.random() * GEORGIAN_LETTERS.length)];
      scrambled.push(randomChar);
    }
    scrambled = shuffleArray(scrambled);

    return scrambled;
  }

  function resetSelection() {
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

  function checkAssembledWord(word) {
    if (!trialActive) return;
    trialActive = false;

    const rt = performance.now() - trialStartTime;
    const dictionary = GEORGIAN_WORDS_BY_LENGTH[word.length] || [];
    const isCorrect = word === currentTargetWord || dictionary.includes(word);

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

      targetSlot.querySelectorAll('.slot-filled').forEach(el => {
        el.classList.add('tile-correct');
      });
      promptEl.textContent = '✓ ' + currentTargetWord;
      promptEl.className = 'game-instruction-banner text-ok';

      safeTimeout(nextTrial, 700);
    } else {
      const res = tracker.registerMiss();
      updateHUD(res.multiplier);
      playWrong();
      triggerHaptic('error');
      triggerScreenShake(container);

      targetSlot.querySelectorAll('.slot-filled').forEach(el => {
        el.classList.add('tile-wrong');
      });
      promptEl.textContent = '✕ ' + t('gameplay.correctWas') + currentTargetWord;
      promptEl.className = 'game-instruction-banner text-danger';

      safeTimeout(nextTrial, 1400);
    }
  }

  function revealAnswer() {
    if (!trialActive) return;
    trialActive = false;

    const res = tracker.registerMiss();
    updateHUD(res.multiplier);
    playWrong();
    triggerHaptic('error');
    triggerScreenShake(container);

    targetSlot.innerHTML = '';
    const letters = [...currentTargetWord];
    letters.forEach(char => {
      const box = document.createElement('div');
      box.className = 'anagram-tile slot-filled tile-hint';
      box.textContent = char;
      targetSlot.appendChild(box);
    });

    promptEl.textContent = '💡 ' + t('gameplay.correctWas') + currentTargetWord;
    promptEl.className = 'game-instruction-banner text-accent';

    safeTimeout(nextTrial, 1800);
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

      tile.addEventListener('click', () => {
        if (!trialActive || tile.classList.contains('used')) return;
        const targetLen = [...currentTargetWord].length;
        if (selectedIndices.length < targetLen) {
          selectedIndices.push(idx);
          tile.classList.add('used');
          playTone(520, 'sine', 0.05, 0.05);
          updateTargetSlot();
        }
      });

      letterRack.appendChild(tile);
      currentTileElements.push(tile);
    });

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
    const medianRtMs = calculateMedian(reactionTimes) || 4500;

    const speedBonus = Math.max(0, Math.min(20, Math.round((7000 - medianRtMs) / 100)));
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
    startTrial();
  }, () => isCancelled);

  return function unmount() {
    isCancelled = true;
    cancelCountdown();
    clearAllTimeouts();
    root.innerHTML = '';
  };
}
