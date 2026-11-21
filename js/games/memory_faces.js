// Game 12: Memory Faces (სახე და სახელი — Cross-Modal Associative Memory)
import { t, getLang } from '../i18n.js';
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
  triggerConfetti,
  shuffleArray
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

const GEORGIAN_PROFESSIONS = [
  'არქიტექტორი', 'მუსიკოსი', 'ექიმი', 'მხატვარი',
  'ინჟინერი', 'მასწავლებელი', 'მზარეული', 'ფოტოგრაფი',
  'მწერალი', 'ასტრონომი', 'იურისტი', 'ბიოლოგი'
];

const GEORGIAN_CITIES = [
  'თბილისი', 'ბათუმი', 'ქუთაისი', 'თელავი',
  'სიღნაღი', 'ბორჯომი', 'მესტია', 'გორი'
];

const ENGLISH_NAMES = [
  'David', 'Nina', 'George', 'Anna', 'Lucas', 'Mary',
  'Alex', 'Tamara', 'Eric', 'Clara', 'Daniel', 'Sophie',
  'Nicholas', 'kate', 'Oliver', 'Elena'
].map(s => s[0].toUpperCase() + s.slice(1));

const ENGLISH_PROFESSIONS = [
  'Architect', 'Musician', 'Doctor', 'Painter',
  'Engineer', 'Teacher', 'Chef', 'Photographer',
  'Writer', 'Astronomer', 'Lawyer', 'Biologist'
];

const ENGLISH_CITIES = [
  'London', 'Paris', 'Tokyo', 'Rome',
  'Vienna', 'Prague', 'Oslo', 'Lisbon'
];

const SKIN_TONES = ['#fcd34d', '#fbcfe8', '#fed7aa', '#fde68a', '#e2e8f0', '#fdba74'];
const HAIR_COLORS = ['#1e293b', '#78350f', '#ca8a04', '#b91c1c', '#475569'];
const HAIR_TYPES = ['short', 'wavy', 'bun', 'curly'];
const EYE_COLORS = ['#1e293b', '#0284c7', '#15803d', '#92400e'];
const SHIRT_COLORS = ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899', '#06b6d4'];

let avatarClipUid = 0;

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
      hasBeard: !isTwinOf.hasBeard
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
  const clipId = `avatar-clip-${++avatarClipUid}`;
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
        <clipPath id="${clipId}">
          <circle cx="50" cy="50" r="47" />
        </clipPath>
      </defs>
      <circle cx="50" cy="50" r="48" fill="var(--card, #1e293b)" stroke="var(--border-color, #334155)" stroke-width="2" />
      <g clip-path="url(#${clipId})">
        <path d="M 18 100 C 18 76, 82 76, 82 100 Z" fill="${av.shirtColor}" />
        <path d="M 40 64 L 40 76 L 60 76 L 60 64 Z" fill="${av.skinColor}" />
        <circle cx="50" cy="46" r="26" fill="${av.skinColor}" />
        <circle cx="40" cy="45" r="3.2" fill="${av.eyeColor}" />
        <circle cx="60" cy="45" r="3.2" fill="${av.eyeColor}" />
        <circle cx="41.2" cy="44" r="1.1" fill="#ffffff" />
        <circle cx="61.2" cy="44" r="1.1" fill="#ffffff" />
        <path d="M 35 39 Q 40 37 45 39" stroke="${av.hairColor}" stroke-width="2" fill="none" stroke-linecap="round" />
        <path d="M 55 39 Q 60 37 65 39" stroke="${av.hairColor}" stroke-width="2" fill="none" stroke-linecap="round" />
        <path d="M 50 46 L 48 51 L 52 51" stroke="#ea580c" stroke-width="1.8" fill="none" stroke-linecap="round" stroke-linejoin="round" />
        ${mouthSvg}
        ${beardSvg}
        ${glassesSvg}
        ${hairPath}
      </g>
    </svg>
  `;
}

export function mount(root, params, onFinish) {
  const level = clampLevel(params.level);
  const cfg = getLevelConfig(id, level);
  const totalRounds = params.trials || (level <= 5 ? 3 : 4);
  const isEn = getLang() === 'en';
  const namePool = isEn ? ENGLISH_NAMES : GEORGIAN_NAMES;
  const profPool = isEn ? ENGLISH_PROFESSIONS : GEORGIAN_PROFESSIONS;
  const cityPool = isEn ? ENGLISH_CITIES : GEORGIAN_CITIES;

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
  let probeButtons = [];
  let rafId = null;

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

  function stopTimer() {
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
  }

  function startBarTimer(durationMs, isStillActive, onExpire) {
    stopTimer();
    const startMs = performance.now();
    timerFill.style.width = '100%';
    const tick = () => {
      if (isCancelled || !isStillActive()) return;
      const elapsed = performance.now() - startMs;
      const rem = Math.max(0, 1 - (elapsed / durationMs));
      timerFill.style.width = `${(rem * 100).toFixed(1)}%`;
      if (elapsed >= durationMs) {
        rafId = null;
        onExpire();
      } else {
        rafId = requestAnimationFrame(tick);
      }
    };
    rafId = requestAnimationFrame(tick);
  }

  let currentCohort = [];
  let probeQueue = [];

  function generateCohort() {
    const count = cfg.faceCount || 3;
    const names = shuffleArray(namePool).slice(0, count);
    const profs = shuffleArray(profPool).slice(0, count);
    const cities = shuffleArray(cityPool).slice(0, count);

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
        } while (
          attempts < 15 &&
          cohort.some(c =>
            c.avatar.hairColor === avatar.hairColor &&
            c.avatar.shirtColor === avatar.shirtColor &&
            c.avatar.hairType === avatar.hairType
          )
        );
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
    if (isCancelled) return;
    if (params.onProgress) {
      params.onProgress(currentRound + 1, totalRounds);
    }
    currentCohort = generateCohort();
    banner.textContent = t('gameplay.memorizeFaces');
    stageCard.className = 'mf-stage-card card study-phase';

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

    const studyMs = cfg.studyMs || 4000;
    let studyActive = true;
    startBarTimer(studyMs, () => studyActive, () => {
      studyActive = false;
      if (cfg.interference) {
        runInterferenceTask();
      } else {
        startProbePhase();
      }
    });
  }

  function runInterferenceTask() {
    if (isCancelled) return;
    stageCard.className = 'mf-stage-card card interference-phase';
    banner.textContent = t('memory_faces.mathCheck');

    const n1 = Math.floor(Math.random() * 8) + 3;
    const n2 = Math.floor(Math.random() * 8) + 2;
    const ans = n1 + n2;
    const choices = shuffleArray([ans, ans + 1, Math.max(1, ans - 1), ans + 2]);

    stageCard.innerHTML = `
      <div class="mf-interference-box">
        <div class="mf-interf-math">${n1} + ${n2} = ?</div>
        <div class="mf-interf-options">
          ${choices.map(c => `<button class="btn btn-secondary mf-interf-btn" type="button" data-val="${c}">${c}</button>`).join('')}
        </div>
      </div>
    `;

    let intActive = true;
    const finishInterference = () => {
      if (!intActive || isCancelled) return;
      intActive = false;
      stopTimer();
      safeTimeout(startProbePhase, 260);
    };

    stageCard.querySelectorAll('.mf-interf-btn').forEach(b => {
      b.addEventListener('click', () => {
        if (!intActive || isCancelled) return;
        const ok = parseInt(b.dataset.val, 10) === ans;
        if (ok) {
          playTone(540, 'sine', 0.08);
          b.classList.add('choice-correct');
        } else {
          playTone(220, 'sine', 0.1);
          b.classList.add('choice-wrong');
        }
        finishInterference();
      });
    });

    startBarTimer(2800, () => intActive, finishInterference);
  }

  function startProbePhase() {
    if (isCancelled) return;
    probeQueue = shuffleArray(currentCohort);
    runNextProbe();
  }

  function runNextProbe() {
    if (isCancelled) return;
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

    let queryAttr = 'name';
    if (cfg.attributes.length > 1) {
      queryAttr = cfg.attributes[Math.floor(Math.random() * cfg.attributes.length)];
    }

    const isReverse = cfg.reverseProbe && Math.random() < 0.5;
    let probeHtml = '';
    let optionsHtml = '';

    if (isReverse) {
      banner.textContent = t('memory_faces.askName');
      const distractorAvatars = shuffleArray(
        currentCohort.filter(p => p.id !== targetPerson.id).map(p => p.avatar)
      ).slice(0, 3);

      while (distractorAvatars.length < 3) {
        distractorAvatars.push(generateProceduralAvatar());
      }

      const allAvatarChoices = shuffleArray([
        { isCorrect: true, svg: renderAvatarSvg(targetPerson.avatar, 64) },
        ...distractorAvatars.map(av => ({ isCorrect: false, svg: renderAvatarSvg(av, 64) }))
      ]);

      probeHtml = `
        <div class="mf-probe-prompt-text">
          <strong>${targetPerson.name}</strong>
          ${cfg.attributes.includes('profession') && targetPerson.profession ? `<div class="mf-probe-subtext">${targetPerson.profession}</div>` : ''}
          ${cfg.attributes.includes('city') && targetPerson.city ? `<div class="mf-probe-subtext">${targetPerson.city}</div>` : ''}
        </div>
      `;

      optionsHtml = `
        <div class="mf-options-grid avatar-options">
          ${allAvatarChoices.map((c, i) => `
            <button class="btn btn-secondary mf-option-avatar-btn" type="button" data-correct="${c.isCorrect}" data-idx="${i}" aria-label="${targetPerson.name} ${i + 1}">
              ${c.svg}
            </button>
          `).join('')}
        </div>
      `;
    } else {
      if (queryAttr === 'profession') {
        banner.textContent = t('memory_faces.askProfession');
      } else if (queryAttr === 'city') {
        banner.textContent = t('memory_faces.askCity');
      } else {
        banner.textContent = t('memory_faces.askName');
      }

      const correctVal = targetPerson[queryAttr];
      const pool = queryAttr === 'profession' ? profPool : (queryAttr === 'city' ? cityPool : namePool);
      const distractors = shuffleArray(pool.filter(item => item !== correctVal)).slice(0, 3);
      const allChoices = shuffleArray([correctVal, ...distractors]);

      probeHtml = `
        <div class="mf-probe-avatar-wrap">
          ${renderAvatarSvg(targetPerson.avatar, 92)}
        </div>
      `;

      optionsHtml = `
        <div class="mf-options-grid text-options">
          ${allChoices.map((c, i) => `
            <button class="btn btn-secondary mf-option-btn" type="button" data-val="${c}" data-correct="${c === correctVal}" data-idx="${i}">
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

    probeButtons = Array.from(stageCard.querySelectorAll('.mf-option-btn, .mf-option-avatar-btn'));
    probeButtons.forEach(btn => {
      btn.addEventListener('click', () => {
        if (!probeActive || isCancelled) return;
        handleProbeAnswer(btn.dataset.correct === 'true', btn);
      });
    });

    const limitMs = cfg.probeLimitMs || 3000;
    probeStartTime = performance.now();
    startBarTimer(limitMs, () => probeActive, () => {
      handleProbeAnswer(false, null);
    });
  }

  function handleProbeAnswer(isCorrect, clickedBtn) {
    if (!probeActive || isCancelled) return;
    probeActive = false;
    stopTimer();

    const rt = performance.now() - probeStartTime;

    if (isCorrect) {
      correctProbes++;
      probeReactionTimes.push(rt);
      const res = tracker.registerHit(rt, cfg.probeLimitMs || 3000);
      playCorrect(res.combo);
      triggerHaptic('success');
      if (clickedBtn) clickedBtn.classList.add('choice-correct');
      showFloatingScore(stageCard, `+${res.earned}`);
      if (res.milestoneReached) {
        playComboMilestone(res.multiplier);
      }
      updateHUD(res.multiplier);
      stageCard.classList.add('correct-flash');
      safeTimeout(() => stageCard.classList.remove('correct-flash'), 250);
    } else {
      tracker.registerMiss();
      playWrong();
      triggerHaptic('error');
      triggerScreenShake(stageCard);
      if (clickedBtn) clickedBtn.classList.add('choice-wrong');
      const correctBtn = probeButtons.find(b => b.dataset.correct === 'true');
      if (correctBtn) correctBtn.classList.add('choice-hint');
      updateHUD(1);
      stageCard.classList.add('wrong-flash');
      safeTimeout(() => stageCard.classList.remove('wrong-flash'), 250);
    }

    safeTimeout(runNextProbe, 380);
  }

  function onKeyDown(e) {
    if (!probeActive || isCancelled || e.repeat) return;
    const keyNum = parseInt(e.key, 10);
    if (keyNum >= 1 && keyNum <= probeButtons.length) {
      e.preventDefault();
      const btn = probeButtons[keyNum - 1];
      if (btn) handleProbeAnswer(btn.dataset.correct === 'true', btn);
    }
  }
  window.addEventListener('keydown', onKeyDown);

  function finishGame() {
    if (isCancelled) return;
    probeActive = false;
    stopTimer();
    window.removeEventListener('keydown', onKeyDown);
    playComplete();
    triggerConfetti(root);

    const correctRatio = totalProbes > 0 ? (correctProbes / totalProbes) : 0;
    const medianRtMs = calculateMedian(probeReactionTimes);
    const speedBonus = medianRtMs !== null ? Math.max(0, Math.min(20, Math.round((2000 - medianRtMs) / 50))) : 0;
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
    stopTimer();
    clearAllTimeouts();
    window.removeEventListener('keydown', onKeyDown);
    root.innerHTML = '';
  };
}
