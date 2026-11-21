// Game: Logic Chain (ლოგიკური ჯაჭვი — Verbal / Transitive & Categorical Syllogisms)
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

export const id = 'syllogism';
export const domain = 'syllogism';

export function defaultParams() {
  return { level: 1, trials: 8 };
}

const NAMES_KA = ['გიორგი', 'ნინო', 'დავითი', 'ანა', 'ლუკა', 'მარიამი', 'ალექსანდრე'];
const NAMES_EN = ['George', 'Nina', 'David', 'Anna', 'Lucas', 'Mary', 'Alex'];

function getCategoricalTemplates(isEn, kind) {
  if (kind === 'categorical_nonsense') {
    const words = isEn
      ? ['Zorps', 'Glins', 'Voxes', 'Blims', 'Krells']
      : ['ზორპი', 'გლინი', 'ვოქსი', 'ბლიმი', 'კრელი'];
    const [A, B, C] = shuffleArray(words);
    const variant = Math.floor(Math.random() * 3);
    if (variant === 0) {
      return {
        premises: isEn
          ? [`All ${A} are ${B}.`, `All ${B} are ${C}.`, `No ${C} is a mineral.`]
          : [`ყველა ${A} არის ${B}.`, `ყველა ${B} არის ${C}.`, `არც ერთი ${C} არ არის მინერალი.`],
        questionText: isEn ? `Therefore, are all ${A} also ${C}?` : `მაშასადამე, ყველა ${A} არის ${C}?`,
        isValid: true
      };
    }
    if (variant === 1) {
      return {
        premises: isEn
          ? [`All ${A} are ${B}.`, `No ${B} is ${C}.`, `Some objects are ${A}.`]
          : [`ყველა ${A} არის ${B}.`, `არც ერთი ${B} არ არის ${C}.`, `ზოგი საგანი არის ${A}.`],
        questionText: isEn ? `Can any ${A} be ${C}?` : `შეიძლება რომელიმე ${A} იყოს ${C}?`,
        isValid: false
      };
    }
    return {
      premises: isEn
        ? [`All ${A} are ${B}.`, `Some ${C} are ${B}.`, `All ${B} glow.`]
        : [`ყველა ${A} არის ${B}.`, `ზოგი ${C} არის ${B}.`, `ყველა ${B} ანათებს.`],
      questionText: isEn ? `Must all ${C} therefore be ${A}?` : `მაშასადამე, ყველა ${C} აუცილებლად ${A} არის?`,
      isValid: false
    };
  }

  if (kind === 'belief_bias') {
    const bank = isEn
      ? [
          {
            premises: ['All stones can fly.', 'Every eagle is a stone.'],
            questionText: 'Logically, can eagles fly from these premises?',
            isValid: true
          },
          {
            premises: ['All fish live in water.', 'Sharks live in water.'],
            questionText: 'Does this prove logically that sharks are fish?',
            isValid: false
          },
          {
            premises: ['No mammals have wings.', 'All bats have wings.'],
            questionText: 'Logically from these premises: bats are not mammals?',
            isValid: true
          },
          {
            premises: ['All roses are plants.', 'Some plants fade quickly.'],
            questionText: 'Must all roses therefore fade quickly?',
            isValid: false
          }
        ]
      : [
          {
            premises: ['ყველა ქვა დაფრინავს.', 'ყველა არწივი ქვაა.'],
            questionText: 'ამ პირობებიდან ლოგიკურად გამომდინარეობს, რომ არწივი დაფრინავს?',
            isValid: true
          },
          {
            premises: ['ყველა თევზი წყალში ცხოვრობს.', 'ზვიგენი წყალში ცხოვრობს.'],
            questionText: 'ამ პირობებიდან ლოგიკურად მტკიცდება, რომ ზვიგენი თევზია?',
            isValid: false
          },
          {
            premises: ['არც ერთ ძუძუმწოვარს არ აქვს ფრთა.', 'ყველა ღამურას აქვს ფრთა.'],
            questionText: 'ლოგიკურად გამომდინარეობს, რომ ღამურა ძუძუმწოვარი არ არის?',
            isValid: true
          },
          {
            premises: ['ყველა ვარდი მცენარეა.', 'ზოგი მცენარე მალე ჭკნება.'],
            questionText: 'მაშასადამე, ყველა ვარდი მალე ჭკნება?',
            isValid: false
          }
        ];
    return bank[Math.floor(Math.random() * bank.length)];
  }

  // categorical (L11)
  const cats = isEn
    ? [
        {
          premises: ['All musicians have rhythm.', 'All pianists are musicians.'],
          questionText: 'Therefore, do all pianists have rhythm?',
          isValid: true
        },
        {
          premises: ['All athletes train daily.', 'Some students train daily.'],
          questionText: 'Must all students therefore be athletes?',
          isValid: false
        },
        {
          premises: ['No reptile has fur.', 'All snakes are reptiles.'],
          questionText: 'Can any snake have fur under these rules?',
          isValid: false
        },
        {
          premises: ['All chefs know spices.', 'Nina is a chef.'],
          questionText: 'Does Nina know spices?',
          isValid: true
        }
      ]
    : [
        {
          premises: ['ყველა მუსიკოსს აქვს რიტმის გრძნობა.', 'ყველა პიანისტი მუსიკოსია.'],
          questionText: 'მაშასადამე, ყველა პიანისტს აქვს რიტმის გრძნობა?',
          isValid: true
        },
        {
          premises: ['ყველა სპორტსმენი ვარჯიშობს.', 'ზოგი სტუდენტი ვარჯიშობს.'],
          questionText: 'აუცილებლად გამომდინარეობს, რომ ყველა სტუდენტი სპორტსმენია?',
          isValid: false
        },
        {
          premises: ['არც ერთ ქვეწარმავალს არ აქვს ბეწვი.', 'ყველა გველი ქვეწარმავალია.'],
          questionText: 'შეიძლება გველს ჰქონდეს ბეწვი ამ წესებით?',
          isValid: false
        },
        {
          premises: ['ყველა მზარეული ცნობს სანელებლებს.', 'ნინო მზარეულია.'],
          questionText: 'ცნობს ნინო სანელებლებს?',
          isValid: true
        }
      ];
  return cats[Math.floor(Math.random() * cats.length)];
}

function generateProblem(cfg) {
  const isEn = getLang() === 'en';
  const names = isEn ? NAMES_EN : NAMES_KA;
  const qType = cfg.qType || 'extremum';

  if (qType === 'categorical' || qType === 'categorical_nonsense' || qType === 'belief_bias') {
    const item = getCategoricalTemplates(isEn, qType);
    const yes = t('syllogism.yes');
    const no = t('syllogism.no');
    return {
      premises: item.premises,
      questionText: item.questionText,
      options: [yes, no],
      correctChoice: item.isValid ? yes : no
    };
  }

  if (qType === '2d_dimensions') {
    // Rank people strictly along two independent dimensions: Height and Speed
    const n = Math.min(5, cfg.itemsCount || 5);
    const heightOrder = shuffleArray(names).slice(0, n);
    const speedOrder = shuffleArray(heightOrder);
    const premises = [];

    for (let i = 0; i < 3 && i < n - 1; i++) {
      premises.push(isEn
        ? `${heightOrder[i]} is taller than ${heightOrder[i + 1]}`
        : `${heightOrder[i]} უფრო მაღალია, ვიდრე ${heightOrder[i + 1]}`);
    }
    for (let i = 0; i < 3 && i < n - 1; i++) {
      premises.push(isEn
        ? `${speedOrder[i]} is faster than ${speedOrder[i + 1]}`
        : `${speedOrder[i]} უფრო სწრაფია, ვიდრე ${speedOrder[i + 1]}`);
    }

    const askSpeed = Math.random() < 0.5;
    const activeOrder = askSpeed ? speedOrder.slice(0, 4) : heightOrder.slice(0, 4);
    const idxA = 0;
    const idxB = 3;
    const swap = Math.random() < 0.5;
    const p1 = swap ? activeOrder[idxB] : activeOrder[idxA];
    const p2 = swap ? activeOrder[idxA] : activeOrder[idxB];
    const isTrue = !swap;

    const questionText = askSpeed
      ? (isEn ? `Is ${p1} faster than ${p2}?` : `${p1} უფრო სწრაფია, ვიდრე ${p2}?`)
      : (isEn ? `Is ${p1} taller than ${p2}?` : `${p1} უფრო მაღალია, ვიდრე ${p2}?`);

    const yes = t('syllogism.yes');
    const no = t('syllogism.no');
    return {
      premises: shuffleArray(premises),
      questionText,
      options: [yes, no],
      correctChoice: isTrue ? yes : no
    };
  }

  // Linear transitive ordering (heights or ages)
  const n = cfg.itemsCount || 3;
  const pool = shuffleArray(names).slice(0, n);
  const isAge = cfg.context === 'names_age';
  const targetPremises = Math.max(n - 1, cfg.premisesCount || n - 1);
  const premises = [];

  if (cfg.withNegation) {
    premises.push(isEn ? '(All people have different heights)' : '(ყველას განსხვავებული სიმაღლე აქვს)');
  }

  for (let i = 0; i < n - 1; i++) {
    const higher = pool[i];
    const lower = pool[i + 1];

    if (cfg.withNegation && Math.random() < 0.45) {
      premises.push(isEn
        ? `${lower} is NOT taller than ${higher}`
        : `${lower} არ არის უფრო მაღალი, ვიდრე ${higher}`);
    } else if (isAge) {
      premises.push(Math.random() < 0.5
        ? (isEn ? `${higher} is older than ${lower}` : `${higher} უფროსია ${lower}-ზე`)
        : (isEn ? `${lower} is younger than ${higher}` : `${lower} უმცროსია ${higher}-ზე`));
    } else if (cfg.mixedDir && Math.random() < 0.5) {
      premises.push(isEn
        ? `${lower} is shorter than ${higher}`
        : `${lower} უფრო დაბალია, ვიდრე ${higher}`);
    } else {
      premises.push(isEn
        ? `${higher} is taller than ${lower}`
        : `${higher} უფრო მაღალია, ვიდრე ${lower}`);
    }
  }

  // Add extra bridge premise if cfg.premisesCount > n - 1
  if (targetPremises > n - 1 && n >= 3) {
    premises.push(isAge
      ? (isEn ? `${pool[0]} is older than ${pool[2]}` : `${pool[0]} უფროსია ${pool[2]}-ზე`)
      : (isEn ? `${pool[0]} is taller than ${pool[2]}` : `${pool[0]} უფრო მაღალია, ვიდრე ${pool[2]}`));
  }

  const finalPremises = cfg.shuffledPremises ? shuffleArray(premises) : premises;

  let questionText = '';
  let options = [];
  let correctChoice = '';

  if (qType === 'extremum') {
    const askTop = Math.random() < 0.5;
    if (isAge) {
      questionText = askTop
        ? (isEn ? 'Who is the oldest?' : 'ვინ არის ყველაზე უფროსი?')
        : (isEn ? 'Who is the youngest?' : 'ვინ არის ყველაზე უმცროსი?');
    } else {
      questionText = askTop ? t('syllogism.whoTallest') : t('syllogism.whoShortest');
    }
    correctChoice = askTop ? pool[0] : pool[n - 1];
    options = shuffleArray(pool);
  } else if (qType === 'middle' && n >= 3) {
    questionText = t('syllogism.whoMiddle');
    correctChoice = pool[Math.floor(n / 2)];
    options = shuffleArray(pool);
  } else {
    const idxA = Math.floor(Math.random() * n);
    let idxB;
    do { idxB = Math.floor(Math.random() * n); } while (idxB === idxA);

    const isTrue = idxA < idxB;
    if (isAge) {
      questionText = isEn
        ? `Is ${pool[idxA]} older than ${pool[idxB]}?`
        : `${pool[idxA]} უფროსია ${pool[idxB]}-ზე?`;
    } else {
      questionText = isEn
        ? `Is ${pool[idxA]} taller than ${pool[idxB]}?`
        : `${pool[idxA]} უფრო მაღალია, ვიდრე ${pool[idxB]}?`;
    }
    options = [t('syllogism.yes'), t('syllogism.no')];
    correctChoice = isTrue ? t('syllogism.yes') : t('syllogism.no');
  }

  return { premises: finalPremises, questionText, options, correctChoice };
}

export function mount(root, params, onFinish) {
  const level = clampLevel(params.level);
  const cfg = getLevelConfig(id, level);
  const totalTrials = params.trials || 8;
  const tracker = new ScoreTracker(130);

  let isCancelled = false;
  let activeTimeouts = [];
  let rafId = null;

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
  container.className = 'game-workspace syllogism-container';

  // HUD bar
  const hudBar = document.createElement('div');
  hudBar.className = 'game-hud-bar';
  hudBar.innerHTML = `
    <div class="game-hud-score">
      <span class="game-hud-score-label">${t('gameplay.score')}</span>
      <span id="syl-hud-score" class="game-hud-score-val">0</span>
    </div>
    <div id="syl-hud-combo" class="game-hud-combo">
      <span>🔥</span>
      <span id="syl-hud-combo-val">1x</span>
    </div>
  `;
  container.appendChild(hudBar);

  const stageWrap = document.createElement('div');
  stageWrap.className = 'syllogism-container';
  stageWrap.innerHTML = `
    <div class="game-timer-track"><div class="game-timer-fill" id="syl-timer-fill"></div></div>
    <div class="syllogism-card card" id="syllo-card">
      <div class="syllo-premises-list" id="syllo-premises"></div>
      <div class="syllo-divider"></div>
      <div class="syllo-question" id="syllo-question"></div>
    </div>
    <div class="syllo-options-grid" id="syllo-options"></div>
  `;
  container.appendChild(stageWrap);
  root.appendChild(container);

  const scoreValEl = hudBar.querySelector('#syl-hud-score');
  const comboEl = hudBar.querySelector('#syl-hud-combo');
  const comboValEl = hudBar.querySelector('#syl-hud-combo-val');
  const timerFill = stageWrap.querySelector('#syl-timer-fill');
  const premisesEl = stageWrap.querySelector('#syllo-premises');
  const questionEl = stageWrap.querySelector('#syllo-question');
  const optionsEl = stageWrap.querySelector('#syllo-options');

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
  let trialActive = false;
  const reactionTimes = [];
  let optionButtons = [];
  let currentCorrectChoice = '';

  function loadTrial() {
    if (isCancelled) return;
    if (params.onProgress) params.onProgress(currentTrial + 1, totalTrials);

    const problem = generateProblem(cfg);
    currentCorrectChoice = problem.correctChoice;
    trialStartTime = performance.now();
    trialActive = true;

    premisesEl.innerHTML = problem.premises
      .map(p => `<div class="syllo-premise-item">💬 „${p}“</div>`)
      .join('');
    questionEl.textContent = problem.questionText;

    optionsEl.innerHTML = '';
    optionButtons = [];
    problem.options.forEach((opt, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn btn-secondary btn-large syllo-opt-btn';
      btn.dataset.value = opt;
      btn.textContent = `${opt}`;
      btn.onclick = () => onChoice(opt === problem.correctChoice, btn);
      optionsEl.appendChild(btn);
      optionButtons.push({ btn, value: opt, idx });
    });

    const limit = cfg.limitMs || 15000;
    stopTimer();
    if (timerFill) timerFill.style.width = '100%';
    const tick = () => {
      if (!trialActive || isCancelled) return;
      const elapsed = performance.now() - trialStartTime;
      const rem = Math.max(0, 1 - (elapsed / limit));
      if (timerFill) timerFill.style.width = `${(rem * 100).toFixed(1)}%`;
      if (elapsed >= limit) {
        onChoice(false, null);
      } else {
        rafId = requestAnimationFrame(tick);
      }
    };
    rafId = requestAnimationFrame(tick);
  }

  function onChoice(isCorrect, btnEl) {
    if (!trialActive || isCancelled) return;
    trialActive = false;
    stopTimer();

    const limit = cfg.limitMs || 15000;
    const rt = performance.now() - trialStartTime;

    if (isCorrect) {
      correctCount++;
      reactionTimes.push(rt);
      const res = tracker.registerHit(rt, limit);
      updateHUD(res.multiplier);
      playCorrect(res.combo);
      if (res.milestoneReached) playComboMilestone(res.multiplier);
      triggerHaptic('success');
      if (btnEl) btnEl.classList.add('btn-primary', 'choice-correct');
      showFloatingScore(stageWrap, `+${res.earned}`, res.multiplier > 1);
    } else {
      tracker.registerMiss();
      updateHUD(1);
      playWrong();
      triggerScreenShake(stageWrap);
      triggerHaptic('error');
      if (btnEl) btnEl.classList.add('btn-danger', 'choice-wrong');
      const correctEntry = optionButtons.find(o => o.value === currentCorrectChoice);
      if (correctEntry) correctEntry.btn.classList.add('choice-hint');
    }

    optionButtons.forEach(o => { o.btn.disabled = true; });
    currentTrial++;

    if (currentTrial < totalTrials) {
      safeTimeout(loadTrial, 750);
    } else {
      safeTimeout(finishGame, 800);
    }
  }

  function onKeyDown(e) {
    if (!trialActive || isCancelled || e.repeat) return;
    const keyNum = parseInt(e.key, 10);
    if (keyNum >= 1 && keyNum <= optionButtons.length) {
      e.preventDefault();
      const entry = optionButtons[keyNum - 1];
      if (entry) onChoice(entry.value === currentCorrectChoice, entry.btn);
    }
  }
  window.addEventListener('keydown', onKeyDown);

  function finishGame() {
    if (isCancelled) return;
    trialActive = false;
    stopTimer();
    window.removeEventListener('keydown', onKeyDown);
    playComplete();
    triggerConfetti(root);

    const correctRatio = totalTrials > 0 ? (correctCount / totalTrials) : 0;
    const medianRtMs = calculateMedian(reactionTimes);
    const limit = cfg.limitMs || 15000;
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
    loadTrial();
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
