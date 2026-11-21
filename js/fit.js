// Fit Test (საწყისი კალიბრაცია)
// 5-step initial calibration flow (3 trials each, level 2)
import { t } from './i18n.js';
import { getProfile, saveProfile, getSkill, saveSkill, addSession, DOMAINS } from './db.js';
import * as memoryGame from './games/memory.js';
import * as attentionGame from './games/attention.js';
import * as speedGame from './games/speed.js';
import * as logicGame from './games/logic.js';
import * as spatialGame from './games/spatial.js';

const FIT_DOMAINS = ['memory', 'attention', 'speed', 'logic', 'spatial'];

const GAME_MODULES = {
  memory: memoryGame,
  attention: attentionGame,
  speed: speedGame,
  logic: logicGame,
  spatial: spatialGame
};

export async function skipFitTest() {
  const profile = await getProfile();
  profile.fitDone = true;
  await saveProfile(profile);

  for (const domain of DOMAINS) {
    const existing = await getSkill(domain);
    if (!existing || !existing.rating) {
      await saveSkill({
        domain,
        rating: 1000,
        rd: 200,
        played: 0,
        lastPlayedAt: null,
        bestScore: 0,
        maxUnlockedLevel: 1,
        levelStars: {}
      });
    }
  }
}

export function startFitTest(container, onFinished, onCancel) {
  let currentStep = 0;
  const results = {};
  let currentUnmount = null;
  let stepStartedAt = new Date().toISOString();

  function cleanupCurrent() {
    if (currentUnmount) {
      try { currentUnmount(); } catch (e) {}
      currentUnmount = null;
    }
  }

  function renderStep() {
    cleanupCurrent();
    container.innerHTML = '';

    if (currentStep >= FIT_DOMAINS.length) {
      completeFitTest();
      return;
    }

    const domain = FIT_DOMAINS[currentStep];
    const gameModule = GAME_MODULES[domain];
    stepStartedAt = new Date().toISOString();

    // Calibration header
    const headerEl = document.createElement('div');
    headerEl.className = 'fit-test-header';

    const topRow = document.createElement('div');
    topRow.className = 'fit-header-top-row';

    const stepBadge = document.createElement('div');
    stepBadge.className = 'fit-step-badge';
    stepBadge.textContent = t('fit.step', { current: currentStep + 1, total: FIT_DOMAINS.length });

    const closeBtn = document.createElement('button');
    closeBtn.className = 'fit-header-close-btn';
    closeBtn.type = 'button';
    closeBtn.setAttribute('aria-label', t('ui.close'));
    closeBtn.innerHTML = '<span aria-hidden="true">✕</span>';
    closeBtn.addEventListener('click', () => {
      cleanupCurrent();
      if (onCancel) onCancel();
    });

    topRow.appendChild(stepBadge);
    topRow.appendChild(closeBtn);
    headerEl.appendChild(topRow);

    const titleEl = document.createElement('h2');
    titleEl.className = 'fit-step-title';
    titleEl.textContent = `${t('domains.' + domain)} — ${t('games.names.' + domain)}`;

    const descEl = document.createElement('p');
    descEl.className = 'fit-step-desc';
    descEl.textContent = t('games.desc.' + domain);

    headerEl.appendChild(titleEl);
    headerEl.appendChild(descEl);
    container.appendChild(headerEl);

    // Game mount point
    const gameArea = document.createElement('div');
    gameArea.className = 'fit-game-area';
    container.appendChild(gameArea);

    const params = {
      level: 2,
      trials: 3,
      isCalibration: true,
      onProgress: () => {}
    };

    const stepStartSnap = stepStartedAt;
    currentUnmount = gameModule.mount(gameArea, params, (res) => {
      results[domain] = {
        ...res,
        startedAt: stepStartSnap,
        endedAt: new Date().toISOString()
      };
      currentStep++;
      renderStep();
    });
  }

  async function completeFitTest() {
    cleanupCurrent();
    container.innerHTML = '';

    const calculatedSkills = {};
    for (const domain of FIT_DOMAINS) {
      const existing = await getSkill(domain);
      const res = results[domain] || { correctRatio: 0.5, medianRtMs: null, score: 0 };
      const cr = Math.min(1, Math.max(0, res.correctRatio || 0));
      // 800..1200 calibration range so L1 (<920), L2 (920-1049), and L3 (>=1050) are all reachable
      const rawRating = 800 + 400 * cr;
      const rating = Math.min(1200, Math.max(800, Math.round(rawRating)));
      const rd = 180;
      const ratingBefore = existing && typeof existing.rating === 'number' ? existing.rating : 1000;

      let calibLevel = 1;
      if (rating >= 1050) calibLevel = 3;
      else if (rating >= 920) calibLevel = 2;

      const scoreVal = typeof res.score === 'number' ? res.score : 0;
      const arcadeVal = typeof res.arcadeScore === 'number' ? res.arcadeScore : scoreVal;

      calculatedSkills[domain] = {
        domain,
        rating,
        rd,
        played: (existing ? (existing.played || 0) : 0) + 1,
        lastPlayedAt: res.endedAt || new Date().toISOString(),
        bestScore: existing ? Math.max(existing.bestScore || 0, arcadeVal) : arcadeVal,
        maxUnlockedLevel: existing ? Math.max(existing.maxUnlockedLevel || 1, calibLevel) : calibLevel,
        levelStars: existing && existing.levelStars ? existing.levelStars : {}
      };

      await saveSkill(calculatedSkills[domain]);

      await addSession({
        game: domain,
        domain,
        startedAt: res.startedAt || new Date(Date.now() - 15000).toISOString(),
        endedAt: res.endedAt || new Date().toISOString(),
        level: 2,
        correctRatio: cr,
        medianRtMs: res.medianRtMs ?? null,
        score: scoreVal,
        arcadeScore: arcadeVal,
        maxCombo: res.maxCombo || 0,
        ratingBefore,
        ratingAfter: rating
      });
    }

    for (const domain of DOMAINS) {
      if (!calculatedSkills[domain]) {
        const existing = await getSkill(domain);
        if (!existing || !existing.rating) {
          await saveSkill({
            domain,
            rating: 1000,
            rd: 200,
            played: 0,
            lastPlayedAt: null,
            bestScore: 0,
            maxUnlockedLevel: 1,
            levelStars: {}
          });
        }
      }
    }

    const profile = await getProfile();
    profile.fitDone = true;
    await saveProfile(profile);

    // Render Calibration Summary Screen
    const summaryCard = document.createElement('div');
    summaryCard.className = 'fit-summary-view';

    const header = document.createElement('div');
    header.className = 'summary-hero';
    header.innerHTML = `
      <div class="summary-check-icon" aria-hidden="true">✓</div>
      <h2 class="summary-title">${t('fit.summary')}</h2>
      <p class="summary-desc">${t('fit.summaryDesc')}</p>
    `;
    summaryCard.appendChild(header);

    const list = document.createElement('div');
    list.className = 'fit-results-list';

    for (const domain of FIT_DOMAINS) {
      const skill = calculatedSkills[domain];
      const item = document.createElement('div');
      item.className = 'fit-result-item';

      const pct = Math.min(100, Math.max(10, Math.round(((skill.rating - 750) / 500) * 100)));

      item.innerHTML = `
        <div class="result-item-header">
          <span class="domain-name">${t('domains.' + domain)}</span>
          <span class="rating-val">${skill.rating}</span>
        </div>
        <div class="rating-bar-track">
          <div class="rating-bar-fill" style="width: ${pct}%"></div>
        </div>
      `;
      list.appendChild(item);
    }
    summaryCard.appendChild(list);

    const disclaimer = document.createElement('div');
    disclaimer.className = 'disclaimer-box';
    disclaimer.innerHTML = `<p>${t('disclaimer')}</p>`;
    summaryCard.appendChild(disclaimer);

    const actions = document.createElement('div');
    actions.className = 'summary-actions';
    const continueBtn = document.createElement('button');
    continueBtn.type = 'button';
    continueBtn.className = 'btn btn-primary btn-large';
    continueBtn.textContent = t('fit.continue');
    continueBtn.addEventListener('click', () => {
      if (onFinished) onFinished();
    });
    actions.appendChild(continueBtn);
    summaryCard.appendChild(actions);

    container.appendChild(summaryCard);
  }

  renderStep();

  return function abort() {
    cleanupCurrent();
    container.innerHTML = '';
  };
}
