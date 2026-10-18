// Game 12: Memory Faces (სახე და სახელი — Cross-Modal Associative Memory)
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

export const id = 'memory_faces';
export const domain = 'memory_faces';

export function defaultParams() {
  return { level: 1, trials: 4 };
}

const GEORGIAN_NAMES = [
  'დავითი', 'ნინო', 'გიორგი', 'ანა', 'ლუკა', 'მარიამი',
  'ალექსანდრე', 'თამარი', 'ირაკლი', 'სალომე', 'სანდრო',
  'თინათინი', 'ზურა', 'სოფიო', 'ნიკოლოზი', 'ქეთევანი'
];

const PROFESSIONS = [
  'არქიტექტორი', 'მუსიკოსი', 'ექიმი', 'მხატვარი',
  'ინჟინერი', 'მასწავლებელი', 'მზარეული', 'ფოტოგრაფი',
  'მწერალი', 'ასტრონომი', 'იურისტი', 'ბიოლოგი'
];

const CITIES = [
  'თბილისი', 'ბათუმი', 'ქუთაისი', 'თელავი',
  'სიღნაღი', 'ბორჯომი', 'მესტია', 'გორი'
];

const SKIN_TONES = ['#fcd34d', '#fbcfe8', '#fed7aa', '#fde68a', '#e2e8f0', '#fdba74'];
const HAIR_COLORS = ['#1e293b', '#78350f', '#ca8a04', '#b91c1c', '#475569'];
const HAIR_TYPES = ['short', 'wavy', 'bun', 'curly'];
const EYE_COLORS = ['#1e293b', '#0284c7', '#15803d', '#92400e'];
const SHIRT_COLORS = ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899', '#06b6d4'];

function generateProceduralAvatar(isTwinOf = null) {
  if (isTwinOf) {
    return {
      skinColor: isTwinOf.skinColor,
      hairType: isTwinOf.hairType,
      hairColor: isTwinOf.hairColor,
      eyeColor: isTwinOf.eyeColor === '#1e293b' ? '#0284c7' : '#1e293b',
      glasses: !isTwinOf.glasses,
      shirtColor: isTwinOf.shirtColor,
      mouthType: isTwinOf.mouthType,
      hasBeard: isTwinOf.hasBeard
    };
  }

  const pick = arr => arr[Math.floor(Math.random() * arr.length)];
  return {
    skinColor: pick(SKIN_TONES),
    hairType: pick(HAIR_TYPES),
    hairColor: pick(HAIR_COLORS),
    eyeColor: pick(EYE_COLORS),
    glasses: Math.random() < 0.35,
    shirtColor: pick(SHIRT_COLORS),
    mouthType: pick(['smile', 'grin', 'calm']),
    hasBeard: Math.random() < 0.25
  };
}

function renderAvatarSvg(av, size = 88) {
  let hairPath = '';
  if (av.hairType === 'short') {
    hairPath = `<path d="M 24 44 C 24 20, 76 20, 76 44 C 70 32, 60 26, 50 26 C 40 26, 30 32, 24 44 Z" fill="${av.hairColor}" />`;
  } else if (av.hairType === 'wavy') {
    hairPath = `<path d="M 20 54 C 18 26, 82 26, 80 54 C 85 40, 80 18, 50 16 C 20 18, 15 40, 20 54 Z" fill="${av.hairColor}" />`;
  } else if (av.hairType === 'bun') {
    hairPath = `<circle cx="50" cy="16" r="11" fill="${av.hairColor}" /><path d="M 24 44 C 24 22, 76 22, 76 44 C 70 32, 50 24, 24 44 Z" fill="${av.hairColor}" />`;
  } else {
    hairPath = `<path d="M 20 48 Q 16 28 32 20 Q 50 12 68 20 Q 84 28 80 48 Q 72 30 50 28 Q 28 30 20 48 Z" fill="${av.hairColor}" />`;
  }

  const glassesSvg = av.glasses
    ? `<circle cx="40" cy="45" r="7.5" stroke="#1e293b" stroke-width="2.2" fill="none" /><circle cx="60" cy="45" r="7.5" stroke="#1e293b" stroke-width="2.2" fill="none" /><line x1="47.5" y1="45" x2="52.5" y2="45" stroke="#1e293b" stroke-width="2.2" />`
    : '';

  let mouthSvg = `<path d="M 43 56 Q 50 63 57 56" stroke="#c2410c" stroke-width="2.5" fill="none" stroke-linecap="round" />`;
  if (av.mouthType === 'grin') {
    mouthSvg = `<path d="M 42 55 Q 50 65 58 55 Z" fill="#ffffff" stroke="#c2410c" stroke-width="2" />`;
  } else if (av.mouthType === 'calm') {
    mouthSvg = `<line x1="44" y1="58" x2="56" y2="58" stroke="#c2410c" stroke-width="2.5" stroke-linecap="round" />`;
  }

  const beardSvg = av.hasBeard
    ? `<path d="M 36 56 Q 50 74 64 56 Q 58 66 50 67 Q 42 66 36 56 Z" fill="${av.hairColor}" opacity="0.85" />`
    : '';

  return `
    <svg class="procedural-avatar-svg" viewBox="0 0 100 100" width="${size}" height="${size}" aria-hidden="true">
      <defs>
        <clipPath id="avatar-clip-${Math.random().toString(36).substring(2, 8)}">
          <circle cx="50" cy="50" r="48" />
        </clipPath>
      </defs>
      <circle cx="50" cy="50" r="48" fill="var(--card, #1e293b)" stroke="var(--border, #334155)" stroke-width="2" />
      <g>
        <!-- Shoulders / Shirt -->
        <path d="M 18 100 C 18 76, 82 76, 82 100 Z" fill="${av.shirtColor}" />
        <!-- Neck -->
        <path d="M 40 64 L 40 76 L 60 76 L 60 64 Z" fill="${av.skinColor}" />
        <!-- Head -->
        <circle cx="50" cy="46" r="26" fill="${av.skinColor}" />
        <!-- Eyes -->
        <circle cx="40" cy="45" r="3.2" fill="${av.eyeColor}" />
        <circle cx="60" cy="45" r="3.2" fill="${av.eyeColor}" />
        <circle cx="41.2" cy="44" r="1.1" fill="#ffffff" />
        <circle cx="61.2" cy="44" r="1.1" fill="#ffffff" />
        <!-- Eyebrows -->
        <path d="M 35 39 Q 40 37 45 39" stroke="${av.hairColor}" stroke-width="2" fill="none" stroke-linecap="round" />
        <path d="M 55 39 Q 60 37 65 39" stroke="${av.hairColor}" stroke-width="2" fill="none" stroke-linecap="round" />
        <!-- Nose -->
        <path d="M 50 46 L 48 51 L 52 51" stroke="#ea580c" stroke-width="1.8" fill="none" stroke-linecap="round" stroke-linejoin="round" />
        <!-- Mouth & Beard -->
        ${mouthSvg}
        ${beardSvg}
        <!-- Glasses -->
        ${glassesSvg}
        <!-- Hair -->
        ${hairPath}
      </g>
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
  const totalRounds = params.trials || (level <= 5 ? 3 : 4);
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
  let currentRound = 0;
  let correctProbes = 0;
  let totalProbes = 0;
  const probeReactionTimes = [];
  let probeStartTime = 0;
  let probeActive = false;
  let timerInterval = null;

  root.innerHTML = '';
  const container = document.createElement('div');
  container.className = 'game-workspace memory-faces-game';

  // HUD bar
  const hudBar = document.createElement('div');
  hudBar.className = 'game-hud-bar';
  hudBar.innerHTML = `
    <div class="game-hud-score">
      <span class="game-hud-score-label">${t('gameplay.score')}</span>
      <span id="mf-hud-score" class="game-hud-score-val">0</span>
    </div>
    <div id="mf-hud-combo" class="game-hud-combo">
      <span>🔥</span>
      <span id="mf-hud-combo-val">1x</span>
    </div>
  `;
  container.appendChild(hudBar);

  const scoreValEl = hudBar.querySelector('#mf-hud-score');
  const comboEl = hudBar.querySelector('#mf-hud-combo');
  const comboValEl = hudBar.querySelector('#mf-hud-combo-val');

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
  banner.id = 'mf-banner';
  banner.textContent = t('gameplay.memorizeFaces');
  container.appendChild(banner);

  // Main stage card
  const stageCard = document.createElement('div');
  stageCard.className = 'mf-stage-card card';
  stageCard.id = 'mf-stage-card';
  container.appendChild(stageCard);

  // Timer bar
  const timerTrack = document.createElement('div');
  timerTrack.className = 'game-timer-track';
  const timerFill = document.createElement('div');
  timerFill.className = 'game-timer-fill';
  timerTrack.appendChild(timerFill);
  container.appendChild(timerTrack);

  root.appendChild(container);

  let currentCohort = [];
  let probeQueue = [];

  function generateCohort() {
    const count = cfg.faceCount || 3;
    const names = shuffle(GEORGIAN_NAMES).slice(0, count);
    const profs = shuffle(PROFESSIONS).slice(0, count);
    const cities = shuffle(CITIES).slice(0, count);

    const cohort = [];
    for (let i = 0; i < count; i++) {
      let avatar = null;
      if (cfg.twins && i === 1 && cohort[0]) {
        avatar = generateProceduralAvatar(cohort[0].avatar);
      } else {
        let attempts = 0;
        do {
          avatar = generateProceduralAvatar();
          attempts++;
        } while (attempts < 15 && cohort.some(c => c.avatar.hairColor === avatar.hairColor && c.avatar.shirtColor === avatar.shirtColor && c.avatar.hairType === avatar.hairType));
      }

      cohort.push({
        id: i,
        name: names[i],
        profession: profs[i],
        city: cities[i],
        avatar
      });
    }
    return cohort;
  }

  function startRound() {
    if (params.onProgress) {
      params.onProgress(currentRound + 1, totalRounds);
    }
    currentCohort = generateCohort();
    banner.textContent = t('gameplay.memorizeFaces');
    stageCard.className = 'mf-stage-card card study-phase';

    // Render Study Grid
    const cardsHtml = currentCohort.map(person => {
      let detailsHtml = `<div class="mf-person-name">${person.name}</div>`;
      if (cfg.attributes.includes('profession')) {
        detailsHtml += `<div class="mf-person-attr">💼 ${person.profession}</div>`;
      }
      if (cfg.attributes.includes('city')) {
        detailsHtml += `<div class="mf-person-attr">📍 ${person.city}</div>`;
      }

      return `
        <div class="mf-study-item">
          ${renderAvatarSvg(person.avatar, 72)}
          <div class="mf-study-info">${detailsHtml}</div>
        </div>
      `;
    }).join('');

    stageCard.innerHTML = `<div class="mf-study-grid">${cardsHtml}</div>`;

    // Study countdown timer
    const studyMs = cfg.studyMs || 4000;
    const startStudy = performance.now();
    timerFill.style.width = '100%';

    clearInterval(timerInterval);
    timerInterval = setInterval(() => {
      if (isCancelled) {
        clearInterval(timerInterval);
        return;
      }
      const elapsed = performance.now() - startStudy;
      const rem = Math.max(0, 1 - (elapsed / studyMs));
      timerFill.style.width = `${(rem * 100).toFixed(1)}%`;

      if (elapsed >= studyMs) {
        clearInterval(timerInterval);
        if (cfg.interference) {
          runInterferenceTask();
        } else {
          startProbePhase();
        }
      }
    }, 25);
  }

  function runInterferenceTask() {
    stageCard.className = 'mf-stage-card card interference-phase';
    banner.textContent = t('twists.faces.interference.title');

    const n1 = Math.floor(Math.random() * 8) + 3;
    const n2 = Math.floor(Math.random() * 8) + 2;
    const ans = n1 + n2;
    const wrong1 = ans + 1;
    const wrong2 = Math.max(1, ans - 1);
    const wrong3 = ans + 2;
    const choices = shuffle([ans, wrong1, wrong2, wrong3]);

    stageCard.innerHTML = `
      <div class="mf-interference-box">
        <div class="mf-interf-math">${n1} + ${n2} = ?</div>
        <div class="mf-interf-options">
          ${choices.map(c => `<button class="btn btn-secondary mf-interf-btn" type="button" data-val="${c}">${c}</button>`).join('')}
        </div>
      </div>
    `;

    let intDone = false;
    let intTimer = null;
    const finishInterference = () => {
      if (intDone || isCancelled) return;
      intDone = true;
      if (intTimer) {
        clearTimeout(intTimer);
        intTimer = null;
      }
      startProbePhase();
    };

    const mathBtns = stageCard.querySelectorAll('.mf-interf-btn');
    mathBtns.forEach(b => {
      b.addEventListener('click', () => {
        playTone(380, 0.08);
        finishInterference();
      });
    });

    intTimer = safeTimeout(finishInterference, 2800);
  }

  function startProbePhase() {
    probeQueue = shuffle([...currentCohort]);
    runNextProbe();
  }

  function runNextProbe() {
    if (probeQueue.length === 0) {
      currentRound++;
      if (currentRound < totalRounds) {
        safeTimeout(startRound, 400);
      } else {
        safeTimeout(finishGame, 400);
      }
      return;
    }

    const targetPerson = probeQueue.pop();
    totalProbes++;
    probeActive = true;
    stageCard.className = 'mf-stage-card card probe-phase';

    // Choose query type: name or profession or city
    let queryAttr = 'name';
    if (cfg.attributes.length > 1) {
      queryAttr = cfg.attributes[Math.floor(Math.random() * cfg.attributes.length)];
    }

    const isReverse = cfg.reverseProbe && Math.random() < 0.5;

    let probeHtml = '';
    let optionsHtml = '';

    if (isReverse) {
      // Show Name/Profession, player picks matching Face among 4
      banner.textContent = t('gameplay.whoIsThis');
      const distractorAvatars = shuffle(
        currentCohort.filter(p => p.id !== targetPerson.id).map(p => p.avatar)
      ).slice(0, 3);

      while (distractorAvatars.length < 3) {
        distractorAvatars.push(generateProceduralAvatar());
      }

      const allAvatarChoices = shuffle([
        { isCorrect: true, svg: renderAvatarSvg(targetPerson.avatar, 64) },
        ...distractorAvatars.map(av => ({ isCorrect: false, svg: renderAvatarSvg(av, 64) }))
      ]);

      probeHtml = `
        <div class="mf-probe-prompt-text">
          <strong>${targetPerson.name}</strong>
          ${targetPerson.profession ? `<div class="mf-probe-subtext">${targetPerson.profession}</div>` : ''}
        </div>
      `;

      optionsHtml = `
        <div class="mf-options-grid avatar-options">
          ${allAvatarChoices.map((c, i) => `
            <button class="btn btn-secondary mf-option-avatar-btn" type="button" data-correct="${c.isCorrect}" data-idx="${i}">
              ${c.svg}
            </button>
          `).join('')}
        </div>
      `;
    } else {
      // Standard: Show Face, player picks Name / Attribute
      banner.textContent = queryAttr === 'profession'
        ? 'რა არის მისი პროფესია?'
        : (queryAttr === 'city' ? 'რომელ ქალაქში ცხოვრობს?' : t('gameplay.whoIsThis'));

      let correctVal = targetPerson[queryAttr];
      let pool = queryAttr === 'profession' ? PROFESSIONS : (queryAttr === 'city' ? CITIES : GEORGIAN_NAMES);
      const distractors = shuffle(pool.filter(item => item !== correctVal)).slice(0, 3);
      const allChoices = shuffle([correctVal, ...distractors]);

      probeHtml = `
        <div class="mf-probe-avatar-wrap">
          ${renderAvatarSvg(targetPerson.avatar, 92)}
        </div>
      `;

      optionsHtml = `
        <div class="mf-options-grid text-options">
          ${allChoices.map(c => `
            <button class="btn btn-secondary mf-option-btn" type="button" data-val="${c}" data-correct="${c === correctVal}">
              ${c}
            </button>
          `).join('')}
        </div>
      `;
    }

    stageCard.innerHTML = `
      <div class="mf-probe-container">
        ${probeHtml}
        ${optionsHtml}
      </div>
    `;

    // Attach click listener
    const buttons = stageCard.querySelectorAll('.mf-option-btn, .mf-option-avatar-btn');
    buttons.forEach(btn => {
      btn.addEventListener('click', () => {
        if (!probeActive) return;
        const isCorrect = btn.dataset.correct === 'true';
        handleProbeAnswer(isCorrect);
      });
    });

    // Probe timer
    const limitMs = cfg.probeLimitMs || 3000;
    const startMs = performance.now();
    probeStartTime = startMs;
    timerFill.style.width = '100%';

    clearInterval(timerInterval);
    timerInterval = setInterval(() => {
      if (!probeActive || isCancelled) {
        clearInterval(timerInterval);
        return;
      }
      const elapsed = performance.now() - startMs;
      const rem = Math.max(0, 1 - (elapsed / limitMs));
      timerFill.style.width = `${(rem * 100).toFixed(1)}%`;

      if (elapsed >= limitMs) {
        clearInterval(timerInterval);
        handleProbeAnswer(false, true);
      }
    }, 25);
  }

  function handleProbeAnswer(isCorrect, isTimeout = false) {
    if (!probeActive || isCancelled) return;
    probeActive = false;
    clearInterval(timerInterval);

    const rt = performance.now() - probeStartTime;

    if (isCorrect) {
      correctProbes++;
      probeReactionTimes.push(rt);
      const res = tracker.registerHit(rt, cfg.probeLimitMs || 3000);
      playCorrect();
      triggerHaptic('success');
      showFloatingScore(stageCard, `+${res.earned}`);
      if (res.multiplier > 1 && res.combo % 3 === 0) {
        playComboMilestone(res.multiplier);
      }
      updateHUD(res.multiplier);
      stageCard.classList.add('correct-flash');
      safeTimeout(() => stageCard.classList.remove('correct-flash'), 250);
    } else {
      const res = tracker.registerMiss();
      playWrong();
      triggerHaptic('error');
      triggerScreenShake(stageCard);
      updateHUD(1);
      stageCard.classList.add('wrong-flash');
      safeTimeout(() => stageCard.classList.remove('wrong-flash'), 250);
    }

    safeTimeout(runNextProbe, 350);
  }

  function finishGame() {
    clearInterval(timerInterval);
    playComplete();
    triggerConfetti(root);

    const correctRatio = totalProbes > 0 ? (correctProbes / totalProbes) : 0;
    const medianRtMs = calculateMedian(probeReactionTimes) || 1500;
    const speedBonus = Math.max(0, Math.min(20, Math.round((2000 - medianRtMs) / 50)));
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
    startRound();
  }, () => isCancelled);

  return function unmount() {
    isCancelled = true;
    cancelCountdown();
    clearInterval(timerInterval);
    clearAllTimeouts();
    root.innerHTML = '';
  };
}
