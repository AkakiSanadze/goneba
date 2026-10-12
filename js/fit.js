// Fit Test (საწყისი კალიბრაცია)
// 5-step initial calibration flow (3 trials each, level 2)
import { t } from './i18n.js';
import { getProfile, saveProfile, saveSkill, addSession, DOMAINS } from './db.js';
import * as memoryGame from './games/memory.js';
import * as attentionGame from './games/attention.js';
import * as speedGame from './games/speed.js';
import * as logicGame from './games/logic.js';
import * as spatialGame from './games/spatial.js';

const GAME_MODULES = {
  memory: memoryGame,
  attention: attentionGame,
  speed: speedGame,
  logic: logicGame,
  spatial: spatialGame
};

export function startFitTest(container, onFinished) {
  let currentStep = 0;
  const results = {};
  let currentUnmount = null;

  function renderStep() {
    container.innerHTML = '';

    if (currentStep >= DOMAINS.length) {
      completeFitTest();
      return;
    }

    const domain = DOMAINS[currentStep];
    const gameModule = GAME_MODULES[domain];

    // Calibration header
    const headerEl = document.createElement('div');
    headerEl.className = 'fit-test-header';

    const stepBadge = document.createElement('div');
    stepBadge.className = 'fit-step-badge';
    stepBadge.textContent = t('fit.step', { current: currentStep + 1, total: DOMAINS.length });

    const titleEl = document.createElement('h2');
    titleEl.className = 'fit-step-title';
    titleEl.textContent = `${t('domains.' + domain)} — ${t('games.names.' + domain)}`;

    const descEl = document.createElement('p');
    descEl.className = 'fit-step-desc';
    descEl.textContent = t('games.desc.' + domain);

    headerEl.appendChild(stepBadge);
    headerEl.appendChild(titleEl);
    headerEl.appendChild(descEl);
    container.appendChild(headerEl);

    // Game mount point
    const gameArea = document.createElement('div');
    gameArea.className = 'fit-game-area';
    container.appendChild(gameArea);

    // Mount game with 3 trials, level 2
    const params = {
      level: 2,
      trials: 3,
      isCalibration: true,
      onProgress: (cur, tot) => {
        // Can update mini progress if needed
      }
    };

    currentUnmount = gameModule.mount(gameArea, params, (res) => {
      results[domain] = res;
      currentStep++;
      renderStep();
    });
  }

  async function completeFitTest() {
    container.innerHTML = '';

    // Calculate & persist seeded ratings
    const calculatedSkills = {};
    for (const domain of DOMAINS) {
      const res = results[domain] || { correctRatio: 0.5, medianRtMs: 1500, score: 50 };
      const rawRating = 760 + 240 * (res.correctRatio || 0);
      const rating = Math.min(1300, Math.max(800, Math.round(rawRating)));
      const rd = 180;

      calculatedSkills[domain] = {
        domain,
        rating,
        rd,
        played: 1,
        lastPlayedAt: new Date().toISOString(),
        bestScore: res.score || 50
      };

      await saveSkill(calculatedSkills[domain]);

      // Record calibration session
      await addSession({
        game: domain,
        domain,
        startedAt: new Date(Date.now() - 30000).toISOString(),
        endedAt: new Date().toISOString(),
        level: 2,
        correctRatio: res.correctRatio || 0,
        medianRtMs: res.medianRtMs || null,
        score: res.score || 50,
        ratingBefore: 1000,
        ratingAfter: rating
      });
    }

    // Update profile
    const profile = await getProfile();
    profile.fitDone = true;
    await saveProfile(profile);

    // Render Calibration Summary Screen
    const summaryCard = document.createElement('div');
    summaryCard.className = 'fit-summary-view';

    const header = document.createElement('div');
    header.className = 'summary-hero';
    header.innerHTML = `
      <div class="summary-check-icon">✓</div>
      <h2 class="summary-title">${t('fit.summary')}</h2>
      <p class="summary-desc">${t('fit.summaryDesc')}</p>
    `;
    summaryCard.appendChild(header);

    // Domain bars
    const list = document.createElement('div');
    list.className = 'fit-results-list';

    for (const domain of DOMAINS) {
      const skill = calculatedSkills[domain];
      const item = document.createElement('div');
      item.className = 'fit-result-item';

      const pct = Math.min(100, Math.max(10, Math.round(((skill.rating - 700) / 600) * 100)));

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

    // Disclaimer
    const disclaimer = document.createElement('div');
    disclaimer.className = 'disclaimer-box';
    disclaimer.innerHTML = `<p>${t('disclaimer')}</p>`;
    summaryCard.appendChild(disclaimer);

    // Action button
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
    if (currentUnmount) currentUnmount();
    container.innerHTML = '';
  };
}
