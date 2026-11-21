// Game 16: Word Categories (სიტყვების კატეგორია — Semantic Category Sorter)
import { t, getLang } from '../i18n.js';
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

export const id = 'word_chains';
export const domain = 'word_chains';

export function defaultParams() {
  return { level: 1, trials: 15 };
}

const CATEGORIES_DATA = {
  animal: {
    id: 'animal',
    label: { ka: 'ცხოველი', en: 'Animal' },
    basic: {
      ka: ['ძაღლი', 'კატა', 'მელა', 'დათვი', 'მგელი', 'ირემი', 'ლომი', 'ვეფხვი', 'სპილო'],
      en: ['Dog', 'Cat', 'Fox', 'Bear', 'Wolf', 'Deer', 'Lion', 'Tiger', 'Elephant']
    },
    advanced: {
      ka: ['ჟირაფი', 'ზღარბი', 'ციყვი', 'არწივი', 'შველი', 'ტურა', 'ქამელეონი', 'პინგვინი', 'დელფინი'],
      en: ['Chameleon', 'Hedgehog', 'Squirrel', 'Albatross', 'Platypus', 'Gazelle', 'Penguin', 'Dolphin']
    }
  },
  plant: {
    id: 'plant',
    label: { ka: 'მცენარე', en: 'Plant' },
    basic: {
      ka: ['მუხა', 'ფიჭვი', 'ვარდი', 'ტიტა', 'ვაზი', 'ალუბალი', 'ქერი', 'გვირილა'],
      en: ['Oak', 'Pine', 'Rose', 'Tulip', 'Grapevine', 'Cherry', 'Daisy', 'Willow']
    },
    advanced: {
      ka: ['იასამანი', 'წიფელი', 'ბროწეული', 'სოჭი', 'ენძელა', 'ევკალიპტი', 'ორქიდეა', 'სექვოია'],
      en: ['Lavender', 'Orchid', 'Sequoia', 'Pomegranate', 'Eucalyptus', 'Magnolia', 'Cypress', 'Bamboo']
    }
  },
  object: {
    id: 'object',
    label: { ka: 'საგანი', en: 'Object' },
    basic: {
      ka: ['სკამი', 'მაგიდა', 'საათი', 'სარკე', 'წიგნი', 'კალამი', 'ჭიქა', 'ჩანთა'],
      en: ['Chair', 'Table', 'Clock', 'Mirror', 'Book', 'Pen', 'Glass', 'Bag']
    },
    advanced: {
      ka: ['ჩაქუჩი', 'გასაღები', 'თერმომეტრი', 'კომპასი', 'ტელესკოპი', 'მიკროსკოპი', 'ლამპარი', 'ქოლგა'],
      en: ['Compass', 'Telescope', 'Microscope', 'Barometer', 'Pendulum', 'Lantern', 'Metronome', 'Anchor']
    }
  },
  emotion: {
    id: 'emotion',
    label: { ka: 'გრძნობა', en: 'Emotion' },
    basic: {
      ka: ['სიხარული', 'სევდა', 'იმედი', 'შიში', 'სიმშვიდე', 'სიყვარული', 'ხალისი'],
      en: ['Joy', 'Sadness', 'Hope', 'Fear', 'Calm', 'Love', 'Cheer']
    },
    advanced: {
      ka: ['აღტაცება', 'ნაღველი', 'სიამაყე', 'მღელვარება', 'რისხვა', 'ნოსტალგია', 'თანაგრძნობა', 'ეჭვი'],
      en: ['Nostalgia', 'Empathy', 'Serenity', 'Awe', 'Melancholy', 'Gratitude', 'Anticipation', 'Wonder']
    }
  },
  profession: {
    id: 'profession',
    label: { ka: 'პროფესია', en: 'Profession' },
    basic: {
      ka: ['ექიმი', 'მებაღე', 'მზარეული', 'მხატვარი', 'მწერალი', 'მასწავლებელი', 'მსახიობი'],
      en: ['Doctor', 'Gardener', 'Chef', 'Painter', 'Writer', 'Teacher', 'Actor']
    },
    advanced: {
      ka: ['არქიტექტორი', 'ინჟინერი', 'მეზღვაური', 'ასტრონომი', 'ქირურგი', 'დირიჟორი', 'არქეოლოგი', 'ბიოლოგი'],
      en: ['Architect', 'Engineer', 'Astronomer', 'Conductor', 'Archaeologist', 'Surgeon', 'Biologist', 'Navigator']
    }
  },
  place: {
    id: 'place',
    label: { ka: 'ადგილი', en: 'Place' },
    basic: {
      ka: ['მთა', 'ტყე', 'მდინარე', 'ველი', 'ტბა', 'ზღვა', 'ქალაქი', 'სოფელი'],
      en: ['Mountain', 'Forest', 'River', 'Valley', 'Lake', 'Sea', 'City', 'Village']
    },
    advanced: {
      ka: ['ხეობა', 'უდაბნო', 'კუნძული', 'მღვიმე', 'არქიპელაგი', 'პლატო', 'ფიორდი', 'ოაზისი'],
      en: ['Archipelago', 'Plateau', 'Fjord', 'Oasis', 'Canyon', 'Peninsula', 'Glacier', 'Cavern']
    }
  }
};

export function mount(root, params, onFinish) {
  const level = clampLevel(params.level);
  const cfg = getLevelConfig(id, level);
  const totalTrials = params.trials || 15;
  const lang = getLang() === 'en' ? 'en' : 'ka';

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
  let rafId = null;
  let prevWord = '';
  let correctCatIds = [];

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

  const banner = document.createElement('div');
  banner.className = 'game-instruction-banner';
  banner.id = 'wc-banner';
  banner.textContent = t('gameplay.wordsPrompt');
  container.appendChild(banner);

  const wordCard = document.createElement('div');
  wordCard.className = 'wc-word-card card';
  wordCard.id = 'wc-word-card';
  container.appendChild(wordCard);

  const timerTrack = document.createElement('div');
  timerTrack.className = 'game-timer-track';
  const timerFill = document.createElement('div');
  timerFill.className = 'game-timer-fill';
  timerTrack.appendChild(timerFill);
  container.appendChild(timerTrack);

  const binsBox = document.createElement('div');
  binsBox.className = 'wc-bins-box';
  container.appendChild(binsBox);

  root.appendChild(container);

  function stopTimer() {
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
  }

  function pickCategories() {
    const tier = cfg.vocabTier || 'concrete_common';
    let pool = [];

    if (tier === 'concrete_common') {
      pool = ['animal', 'plant'];
    } else if (tier === 'abstract') {
      pool = ['emotion', 'object'];
    } else if (tier === 'cross_category') {
      pool = shuffleArray(['animal', 'emotion', 'profession', 'place']).slice(0, cfg.categoriesCount || 4);
    } else if ((cfg.categoriesCount || 2) >= 4) {
      pool = shuffleArray(['animal', 'plant', 'object', 'emotion', 'profession', 'place']).slice(0, 4);
    } else if (cfg.categoriesCount === 3) {
      pool = shuffleArray(['animal', 'plant', 'object', 'emotion', 'profession', 'place']).slice(0, 3);
    } else {
      pool = shuffleArray(['animal', 'plant', 'object', 'emotion']).slice(0, 2);
    }

    return pool.map(catId => CATEGORIES_DATA[catId]);
  }

  function getWordsForCategory(cat) {
    const tier = cfg.vocabTier || 'concrete_common';
    if (tier === 'concrete_common') return cat.basic[lang];
    if (tier === 'advanced' || tier === 'blitz') return cat.advanced[lang];
    return [...cat.basic[lang], ...cat.advanced[lang]];
  }

  const activeCategories = pickCategories();

  // Render static bin buttons once on mount
  binsBox.className = `wc-bins-box wc-cols-${activeCategories.length}`;
  binsBox.innerHTML = activeCategories.map((cat, idx) => `
    <button class="btn btn-secondary wc-bin-btn" type="button" data-cat="${cat.id}">
      <span class="wc-bin-num" aria-hidden="true">[${idx + 1}]</span>
      <span class="wc-bin-name">${cat.label[lang]}</span>
    </button>
  `).join('');

  binsBox.querySelectorAll('.wc-bin-btn').forEach(b => {
    b.addEventListener('click', () => handleAnswer(b.dataset.cat));
  });

  function startTrial() {
    if (isCancelled) return;
    trialActive = true;
    if (params.onProgress) {
      params.onProgress(currentTrial + 1, totalTrials);
    }

    const targetCat = activeCategories[Math.floor(Math.random() * activeCategories.length)];
    const wordPool = getWordsForCategory(targetCat).filter(w => w !== prevWord);
    const chosenWord = wordPool[Math.floor(Math.random() * wordPool.length)] || getWordsForCategory(targetCat)[0];
    prevWord = chosenWord;

    const isNegation = cfg.negationRule && Math.random() < 0.5;
    wordCard.classList.toggle('is-negation', isNegation);

    if (isNegation) {
      banner.textContent = `${t('twists.words.negation.title')}: ${t('twists.words.negation.desc')}`;
      correctCatIds = activeCategories.filter(c => c.id !== targetCat.id).map(c => c.id);
      wordCard.innerHTML = `
        <span class="wc-negation-badge">${t('words.negationPrefix')}</span>
        <div class="wc-word-label">${chosenWord}</div>
      `;
    } else {
      banner.textContent = t('gameplay.wordsPrompt');
      correctCatIds = [targetCat.id];
      wordCard.innerHTML = `<div class="wc-word-label">${chosenWord}</div>`;
    }

    trialStartTime = performance.now();
    timerFill.style.width = '100%';

    const limitMs = cfg.limitMs || 2500;
    stopTimer();
    const tick = () => {
      if (!trialActive || isCancelled) return;
      const elapsed = performance.now() - trialStartTime;
      const rem = Math.max(0, 1 - (elapsed / limitMs));
      timerFill.style.width = `${(rem * 100).toFixed(1)}%`;
      if (elapsed >= limitMs) {
        handleAnswer(null, true);
      } else {
        rafId = requestAnimationFrame(tick);
      }
    };
    rafId = requestAnimationFrame(tick);
  }

  function handleAnswer(chosenCatId, isTimeout = false) {
    if (!trialActive || isCancelled) return;
    trialActive = false;
    stopTimer();

    const rt = performance.now() - trialStartTime;
    const isCorrect = !isTimeout && correctCatIds.includes(chosenCatId);

    if (isCorrect) {
      correctCount++;
      reactionTimes.push(rt);
      const res = tracker.registerHit(rt, cfg.limitMs || 2500);
      playCorrect(res.combo);
      triggerHaptic('success');
      showFloatingScore(wordCard, `+${res.earned}`);
      if (res.milestoneReached) {
        playComboMilestone(res.multiplier);
      }
      updateHUD(res.multiplier);
      wordCard.classList.add('correct-flash');
      safeTimeout(() => wordCard.classList.remove('correct-flash'), 250);
    } else {
      tracker.registerMiss();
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
    if (isCancelled) return;
    trialActive = false;
    stopTimer();
    window.removeEventListener('keydown', onKeyDown);
    playComplete();
    triggerConfetti(root);

    const correctRatio = totalTrials > 0 ? (correctCount / totalTrials) : 0;
    const medianRtMs = calculateMedian(reactionTimes);
    const speedBonus = medianRtMs !== null ? Math.max(0, Math.min(20, Math.round((2000 - medianRtMs) / 40))) : 0;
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
    if (idx >= 0 && idx < activeCategories.length) {
      e.preventDefault();
      handleAnswer(activeCategories[idx].id);
    }
  }

  window.addEventListener('keydown', onKeyDown);

  const cancelCountdown = runCountdown(root, () => {
    startTrial();
  }, () => isCancelled);

  return function unmount() {
    isCancelled = true;
    trialActive = false;
    cancelCountdown();
    stopTimer();
    clearAllTimeouts();
    window.removeEventListener('keydown', onKeyDown);
    root.innerHTML = '';
  };
}
