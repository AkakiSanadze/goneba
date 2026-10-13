// Game: Logic Chain (ლოგიკური ჯაჭვი — Verbal / Transitive Reasoning / Syllogisms)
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

export const id = 'syllogism';
export const domain = 'syllogism';

export function defaultParams() {
  return { level: 1, trials: 8 };
}

const NAMES = ['გიორგი', 'ნინო', 'დავითი', 'ანა', 'ლუკა', 'მარიამი', 'ალექსანდრე'];

function generateLinearProblem(cfg) {
  const n = cfg.itemsCount || 3;
  const pool = [...NAMES].sort(() => Math.random() - 0.5).slice(0, n);

  // pool[0] > pool[1] > pool[2] ...
  const premises = [];
  for (let i = 0; i < n - 1; i++) {
    const higher = pool[i];
    const lower = pool[i + 1];

    if (cfg.withNegation && Math.random() < 0.4) {
      // lower is NOT taller than higher
      premises.push(`${lower} არ არის უფრო მაღალი, ვიდრე ${higher}`);
    } else {
      if (cfg.mixedDir && Math.random() < 0.5) {
        // lower is shorter than higher
        premises.push(`${lower} უფრო დაბალია, ვიდრე ${higher}`);
      } else {
        premises.push(`${higher} უფრო მაღალია, ვიდრე ${lower}`);
      }
    }
  }

  if (cfg.shuffledPremises) {
    premises.sort(() => Math.random() - 0.5);
  }

  // Generate question
  const qType = cfg.qType || 'extremum';
  let questionText = '';
  let options = [];
  let correctChoice = '';

  if (qType === 'extremum') {
    const askTallest = Math.random() < 0.5;
    questionText = askTallest ? t('syllogism.whoTallest') : t('syllogism.whoShortest');
    correctChoice = askTallest ? pool[0] : pool[n - 1];
    options = [...pool].sort(() => Math.random() - 0.5);
  } else if (qType === 'middle' && n >= 3) {
    questionText = t('syllogism.whoMiddle');
    correctChoice = pool[Math.floor(n / 2)];
    options = [...pool].sort(() => Math.random() - 0.5);
  } else {
    // binary comparison
    const idxA = Math.floor(Math.random() * n);
    let idxB;
    do { idxB = Math.floor(Math.random() * n); } while (idxB === idxA);

    const isTrue = idxA < idxB;
    questionText = `${pool[idxA]} უფრო მაღალია, ვიდრე ${pool[idxB]}?`;
    options = [t('syllogism.yes'), t('syllogism.no')];
    correctChoice = isTrue ? t('syllogism.yes') : t('syllogism.no');
  }

  return { premises, questionText, options, correctChoice };
}

export function mount(root, params, onFinish) {
  const level = clampLevel(params.level);
  const cfg = getLevelConfig(id, level);
  const totalTrials = params.trials || 8;
  const tracker = new ScoreTracker(130);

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
    <div class="syllogism-container">
      <div class="syllogism-card card" id="syllo-card">
        <div class="syllo-premises-list" id="syllo-premises"></div>
        <div class="syllo-divider"></div>
        <div class="syllo-question" id="syllo-question"></div>
      </div>
      <div class="syllo-options-grid" id="syllo-options"></div>
    </div>
  `;

  let currentTrial = 0;
  let correctCount = 0;
  let trialStartTime = 0;
  let reactionTimes = [];

  function loadTrial() {
    if (isCancelled) return;
    const problem = generateLinearProblem(cfg);
    trialStartTime = Date.now();

    const premisesEl = root.querySelector('#syllo-premises');
    if (premisesEl) {
      premisesEl.innerHTML = problem.premises
        .map(p => `<div class="syllo-premise-item">💬 „${p}“</div>`)
        .join('');
    }

    const questionEl = root.querySelector('#syllo-question');
    if (questionEl) {
      questionEl.textContent = problem.questionText;
    }

    const optionsEl = root.querySelector('#syllo-options');
    if (optionsEl) {
      optionsEl.innerHTML = '';
      problem.options.forEach(opt => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'btn btn-secondary btn-large syllo-opt-btn';
        btn.textContent = opt;
        btn.onclick = () => onChoice(opt === problem.correctChoice, btn);
        optionsEl.appendChild(btn);
      });
    }

    if (timerInterval) clearTimeout(timerInterval);
    const limit = cfg.limitMs || 15000;
    timerInterval = safeTimeout(() => {
      onChoice(false, null);
    }, limit);
  }

  function onChoice(isCorrect, btnEl) {
    if (isCancelled) return;
    if (timerInterval) clearTimeout(timerInterval);

    const rt = Date.now() - trialStartTime;
    reactionTimes.push(rt);

    if (isCorrect) {
      correctCount++;
      playCorrect();
      tracker.add(1, rt);
      if (btnEl) btnEl.classList.add('btn-primary');
      showFloatingScore(root, '+100', true);
    } else {
      playWrong();
      tracker.add(0, rt);
      triggerScreenShake(root);
      triggerHaptic('error');
      if (btnEl) btnEl.classList.add('btn-danger');
    }

    const btns = root.querySelectorAll('.syllo-opt-btn');
    btns.forEach(b => b.disabled = true);

    currentTrial++;
    if (params.onProgress) params.onProgress(currentTrial, totalTrials);

    if (currentTrial < totalTrials) {
      safeTimeout(loadTrial, 700);
    } else {
      safeTimeout(finishGame, 800);
    }
  }

  function finishGame() {
    playComplete();
    triggerConfetti(root);

    const correctRatio = totalTrials > 0 ? (correctCount / totalTrials) : 0;
    const medianRtMs = calculateMedian(reactionTimes) || 4000;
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
    loadTrial();
  }, () => isCancelled);

  return function unmount() {
    isCancelled = true;
    cancelCountdown();
    activeTimeouts.forEach(clearTimeout);
    root.innerHTML = '';
  };
}
