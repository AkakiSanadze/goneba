// Game 16: Word Categories (სიტყვების კატეგორია — Semantic Category Sorter)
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

export const id = 'word_chains';
export const domain = 'word_chains';

export function defaultParams() {
  return { level: 1, trials: 15 };
}

const CATEGORIES_DATA = {
  animal: {
    id: 'animal',
    label: 'ცხოველი',
    words: ['ძაღლი', 'კატა', 'მელა', 'დათვი', 'მგელი', 'ირემი', 'ლომი', 'ვეფხვი', 'სპილო', 'ჟირაფი', 'ზღარბი', 'ციყვი', 'არწივი', 'შველი', 'ტურა']
  },
  plant: {
    id: 'plant',
    label: 'მცენარე',
    words: ['მუხა', 'ფიჭვი', 'ვარდი', 'ტიტა', 'გვირილა', 'იასამანი', 'კაკალი', 'წიფელი', 'ვაზი', 'ბროწეული', 'ალუბალი', 'ქერი', 'სოჭი', 'ენძელა']
  },
  object: {
    id: 'object',
    label: 'საგანი',
    words: ['სკამი', 'მაგიდა', 'ჩაქუჩი', 'საათი', 'სარკე', 'წიგნი', 'კალამი', 'დანა', 'ფანქარი', 'გასაღები', 'ჭიქა', 'ჩანთა', 'თეფში', 'საწოლი']
  },
  emotion: {
    id: 'emotion',
    label: 'გრძნობა',
    words: ['სიხარული', 'სევდა', 'იმედი', 'შიში', 'აღტაცება', 'სიმშვიდე', 'სიყვარული', 'ნაღველი', 'სიამაყე', 'ხალისი', 'მღელვარება', 'რისხვა']
  },
  profession: {
    id: 'profession',
    label: 'პროფესია',
    words: ['ექიმი', 'მესაჭე', 'მებაღე', 'მზარეული', 'მხატვარი', 'მწერალი', 'მასწავლებელი', 'არქიტექტორი', 'ინჟინერი', 'მეზღვაური', 'მსახიობი']
  },
  place: {
    id: 'place',
    label: 'ადგილი',
    words: ['მთა', 'ტყე', 'მდინარე', 'ველი', 'ტბა', 'ზღვა', 'ქალაქი', 'სოფელი', 'ხეობა', 'უდაბნო', 'კუნძული', 'მღვიმე']
  }
};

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
  const totalTrials = params.trials || 15;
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
  let timerInterval = null;
  let currentWord = '';
  let correctCatId = '';
  let activeCategories = [];

  root.innerHTML = '';
  const container = document.createElement('div');
  container.className = 'game-workspace word-chains-game';

  // HUD bar
  const hudBar = document.createElement('div');
  hudBar.className = 'game-hud-bar';
  hudBar.innerHTML = `
    <div class="game-hud-score">
      <span class="game-hud-score-label">${t('gameplay.score')}</span>
      <span id="wc-hud-score" class="game-hud-score-val">0</span>
    </div>
    <div id="wc-hud-combo" class="game-hud-combo">
      <span>🔥</span>
      <span id="wc-hud-combo-val">1x</span>
    </div>
  `;
  container.appendChild(hudBar);

  const scoreValEl = hudBar.querySelector('#wc-hud-score');
  const comboEl = hudBar.querySelector('#wc-hud-combo');
  const comboValEl = hudBar.querySelector('#wc-hud-combo-val');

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
  banner.id = 'wc-banner';
  banner.textContent = t('gameplay.wordsPrompt');
  container.appendChild(banner);

  // Word Card Area
  const wordCard = document.createElement('div');
  wordCard.className = 'wc-word-card card';
  wordCard.id = 'wc-word-card';
  container.appendChild(wordCard);

  // Timer bar
  const timerTrack = document.createElement('div');
  timerTrack.className = 'game-timer-track';
  const timerFill = document.createElement('div');
  timerFill.className = 'game-timer-fill';
  timerTrack.appendChild(timerFill);
  container.appendChild(timerTrack);

  // Category Bins
  const binsBox = document.createElement('div');
  binsBox.className = 'wc-bins-box';
  container.appendChild(binsBox);

  root.appendChild(container);

  function pickCategories() {
    const tier = cfg.vocabTier || 'concrete_common';
    let pool = [];

    if (tier === 'concrete_common') {
      pool = ['animal', 'plant'];
    } else if (tier === 'abstract') {
      pool = ['emotion', 'object'];
    } else if (cfg.categoriesCount === 3) {
      pool = shuffle(['animal', 'plant', 'object', 'emotion', 'profession', 'place']).slice(0, 3);
    } else if (cfg.categoriesCount >= 4) {
      pool = shuffle(['animal', 'plant', 'object', 'emotion', 'profession', 'place']).slice(0, 4);
    } else {
      pool = shuffle(['animal', 'plant', 'object', 'emotion']).slice(0, 2);
    }

    return pool.map(id => CATEGORIES_DATA[id]);
  }

  activeCategories = pickCategories();

  function startTrial() {
    trialActive = true;
    if (params.onProgress) {
      params.onProgress(currentTrial + 1, totalTrials);
    }
    if (!activeCategories || activeCategories.length === 0) {
      activeCategories = pickCategories();
    }

    // Pick target category and word
    const targetCat = activeCategories[Math.floor(Math.random() * activeCategories.length)];
    currentWord = targetCat.words[Math.floor(Math.random() * targetCat.words.length)];

    const isNegation = cfg.negationRule && Math.random() < 0.5;

    if (isNegation) {
      banner.textContent = t('twists.words.negation.title') + ': ' + t('twists.words.negation.desc');
      // Player must pick a category that does NOT match targetCat!
      const nonMatches = activeCategories.filter(c => c.id !== targetCat.id);
      correctCatId = nonMatches.map(c => c.id); // Any non-matching category is valid
    } else {
      banner.textContent = t('gameplay.wordsPrompt');
      correctCatId = [targetCat.id];
    }

    // Display Word
    wordCard.innerHTML = `
      <div class="wc-word-label">${currentWord}</div>
    `;

    // Render Category Bins
    binsBox.className = `wc-bins-box wc-cols-${activeCategories.length}`;
    binsBox.innerHTML = activeCategories.map((cat, idx) => `
      <button class="btn btn-secondary wc-bin-btn" type="button" data-cat="${cat.id}">
        <span class="wc-bin-num">[${idx + 1}]</span>
        <span class="wc-bin-name">${cat.label}</span>
      </button>
    `).join('');

    const btns = binsBox.querySelectorAll('.wc-bin-btn');
    btns.forEach(b => {
      b.addEventListener('click', () => handleAnswer(b.dataset.cat));
    });

    trialStartTime = performance.now();
    timerFill.style.width = '100%';

    const limitMs = cfg.limitMs || 2500;
    const startMs = performance.now();

    clearInterval(timerInterval);
    timerInterval = setInterval(() => {
      if (!trialActive || isCancelled) {
        clearInterval(timerInterval);
        return;
      }
      const elapsed = performance.now() - startMs;
      const rem = Math.max(0, 1 - (elapsed / limitMs));
      timerFill.style.width = `${(rem * 100).toFixed(1)}%`;

      if (elapsed >= limitMs) {
        clearInterval(timerInterval);
        handleAnswer(null, true);
      }
    }, 20);
  }

  function handleAnswer(chosenCatId, isTimeout = false) {
    if (!trialActive || isCancelled) return;
    trialActive = false;
    clearInterval(timerInterval);

    const rt = performance.now() - trialStartTime;
    const isCorrect = !isTimeout && correctCatId.includes(chosenCatId);

    if (isCorrect) {
      correctCount++;
      reactionTimes.push(rt);
      const res = tracker.registerHit(rt, cfg.limitMs || 2500);
      playCorrect();
      triggerHaptic('success');
      showFloatingScore(wordCard, `+${res.earned}`);
      if (res.multiplier > 1 && res.combo % 3 === 0) {
        playComboMilestone(res.multiplier);
      }
      updateHUD(res.multiplier);
      wordCard.classList.add('correct-flash');
      safeTimeout(() => wordCard.classList.remove('correct-flash'), 250);
    } else {
      const res = tracker.registerMiss();
      playWrong();
      triggerHaptic('error');
      triggerScreenShake(wordCard);
      updateHUD(1);
      wordCard.classList.add('wrong-flash');
      safeTimeout(() => wordCard.classList.remove('wrong-flash'), 250);
    }

    currentTrial++;
    if (currentTrial < totalTrials) {
      safeTimeout(startTrial, 350);
    } else {
      safeTimeout(finishGame, 400);
    }
  }

  function finishGame() {
    clearInterval(timerInterval);
    playComplete();
    triggerConfetti(root);

    const correctRatio = totalTrials > 0 ? (correctCount / totalTrials) : 0;
    const medianRtMs = calculateMedian(reactionTimes) || 1500;
    const speedBonus = Math.max(0, Math.min(20, Math.round((2000 - medianRtMs) / 40)));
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
    if (idx >= 0 && idx < activeCategories.length) {
      handleAnswer(activeCategories[idx].id);
    }
  }

  window.addEventListener('keydown', onKeyDown);

  const cancelCountdown = runCountdown(root, () => {
    startTrial();
  }, () => isCancelled);

  return function unmount() {
    isCancelled = true;
    cancelCountdown();
    clearInterval(timerInterval);
    clearAllTimeouts();
    window.removeEventListener('keydown', onKeyDown);
    root.innerHTML = '';
  };
}
