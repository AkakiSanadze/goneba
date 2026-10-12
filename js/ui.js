// UI controller, Screen router, rendering, stats and settings
import { t, getLang, setLang } from './i18n.js';
import {
  openDB,
  getProfile,
  saveProfile,
  getSkills,
  getSkill,
  saveSkill,
  getSessions,
  getAllSessions,
  addSession,
  getStreak,
  saveStreak,
  getDailyPlan,
  saveDailyPlan,
  exportAllData,
  importAllData,
  resetAllData,
  DOMAINS
} from './db.js';
import {
  getTodayUTC,
  selectLevel,
  updateRating,
  applyInactivityDecay,
  generateDailyPlan,
  checkAndApplyStreakFreeze,
  recordPlanCompletion
} from './engine.js';
import { syncSoundSetting, setSoundEnabled, playTone } from './games/base.js';
import { clampLevel, tierOf, starsFor, MAX_LEVEL, getLevelConfig } from './levels.js';
import { startFitTest } from './fit.js';

import * as memoryGame from './games/memory.js';
import * as attentionGame from './games/attention.js';
import * as speedGame from './games/speed.js';
import * as logicGame from './games/logic.js';
import * as spatialGame from './games/spatial.js';
import * as flexibilityGame from './games/flexibility.js';
import * as mathGame from './games/math.js';
import * as nbackGame from './games/nback.js';
import * as dividedGame from './games/divided.js';
import * as languageGame from './games/language.js';

const GAME_MODULES = {
  memory: memoryGame,
  attention: attentionGame,
  speed: speedGame,
  logic: logicGame,
  spatial: spatialGame,
  flexibility: flexibilityGame,
  math: mathGame,
  nback: nbackGame,
  divided: dividedGame,
  language: languageGame
};

let activeGameUnmount = null;
let currentGameContext = null;

// Routing helpers
export function showView(viewId) {
  document.querySelectorAll('.view').forEach(view => {
    if (view.id === viewId) {
      view.classList.add('active');
    } else {
      view.classList.remove('active');
    }
  });
  window.scrollTo(0, 0);
}

// Sparkline SVG generator for last 20 sessions
function generateSparklineSVG(dataPoints, width = 130, height = 36) {
  if (!dataPoints || dataPoints.length < 2) {
    return `
      <svg class="sparkline-svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}">
        <line x1="4" y1="${height / 2}" x2="${width - 4}" y2="${height / 2}" stroke="var(--tx2)" stroke-width="1.5" stroke-dasharray="3,3" opacity="0.4" />
        <circle cx="${width / 2}" cy="${height / 2}" r="3" fill="var(--accent)" opacity="0.8" />
      </svg>
    `;
  }

  const minVal = Math.min(...dataPoints);
  const maxVal = Math.max(...dataPoints);
  const range = maxVal - minVal || 1;
  const pad = 6;
  const usableH = height - pad * 2;
  const usableW = width - pad * 2;

  const points = dataPoints.map((val, idx) => {
    const x = pad + (idx / (dataPoints.length - 1)) * usableW;
    const y = height - pad - ((val - minVal) / range) * usableH;
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });

  const lastPt = points[points.length - 1].split(',');

  return `
    <svg class="sparkline-svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}">
      <polyline fill="none" stroke="var(--accent)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" points="${points.join(' ')}" />
      <circle cx="${lastPt[0]}" cy="${lastPt[1]}" r="3.5" fill="var(--accent)" />
    </svg>
  `;
}

// Format localized date
function formatTodayDate() {
  const lang = getLang();
  const locale = lang === 'ka' ? 'ka-GE' : 'en-US';
  const now = new Date();
  return new Intl.DateTimeFormat(locale, {
    weekday: 'long',
    month: 'long',
    day: 'numeric'
  }).format(now);
}

// HOME VIEW
export async function renderHome() {
  const profile = await getProfile();
  let streak = await getStreak();
  const todayUTC = getTodayUTC();

  // Check and apply streak freeze if missed days
  const freezeRes = checkAndApplyStreakFreeze(streak, todayUTC);
  if (freezeRes.updated) {
    await saveStreak(streak);
  }

  // Update date & streak in header
  const dateEl = document.getElementById('home-date');
  if (dateEl) dateEl.textContent = formatTodayDate();

  const streakEl = document.getElementById('home-streak-count');
  if (streakEl) {
    streakEl.textContent = `${streak.current || 0}`;
  }

  const freezeEl = document.getElementById('home-freeze-count');
  if (freezeEl) {
    freezeEl.textContent = `${streak.freezesLeft || 0}`;
    freezeEl.title = t('streak.freezesLeft', { count: streak.freezesLeft || 0 });
  }

  const container = document.getElementById('home-content');
  if (!container) return;
  container.innerHTML = '';

  // Case 1: Fit test not completed yet
  if (!profile.fitDone) {
    const heroCard = document.createElement('div');
    heroCard.className = 'card hero-card';
    heroCard.innerHTML = `
      <div class="hero-badge">Mind Gym</div>
      <h1 class="hero-title">${t('app.name')}</h1>
      <p class="hero-tagline">${t('tagline')}</p>
      <div class="hero-text-block">
        <p>${t('intro.p1')}</p>
        <p class="text-secondary">${t('intro.p2')}</p>
      </div>
      <div class="hero-actions">
        <button id="btn-start-fit" class="btn btn-primary btn-large" type="button">
          ${t('fit.start')}
        </button>
      </div>
    `;
    container.appendChild(heroCard);

    const startFitBtn = heroCard.querySelector('#btn-start-fit');
    if (startFitBtn) {
      startFitBtn.addEventListener('click', () => {
        launchFitTest();
      });
    }
    return;
  }

  // Case 2: Fit test completed -> Show Today's Workout
  let skills = await getSkills();
  // Apply lazy inactivity decay to skills
  for (const sk of skills) {
    applyInactivityDecay(sk, todayUTC);
    await saveSkill(sk);
  }

  let dailyPlan = await getDailyPlan(todayUTC);
  if (!dailyPlan) {
    dailyPlan = generateDailyPlan(skills, todayUTC);
    await saveDailyPlan(dailyPlan);
  }

  const workoutCard = document.createElement('div');
  workoutCard.className = 'card workout-card';

  const cardHeader = document.createElement('div');
  cardHeader.className = 'workout-card-header';
  cardHeader.innerHTML = `
    <div>
      <h2 class="workout-title">${t('home.today')}</h2>
      <p class="workout-subtitle">${dailyPlan.completed.length} / ${dailyPlan.games.length} ${t('ui.completed')}</p>
    </div>
  `;
  workoutCard.appendChild(cardHeader);

  // List of today's 3 games
  const gamesListEl = document.createElement('div');
  gamesListEl.className = 'workout-games-list';

  let nextGameToPlay = null;

  dailyPlan.games.forEach((gameId) => {
    const isDone = dailyPlan.completed.includes(gameId);
    if (!isDone && !nextGameToPlay) {
      nextGameToPlay = gameId;
    }

    const itemEl = document.createElement('div');
    itemEl.className = `workout-game-item ${isDone ? 'item-done' : 'item-ready'}`;

    itemEl.innerHTML = `
      <div class="game-item-info">
        <span class="game-item-name">${t('games.names.' + gameId)}</span>
        <span class="game-item-domain">${t('domains.' + gameId)}</span>
      </div>
      <div class="game-item-status">
        ${isDone
          ? `<span class="badge badge-done">✓ ${t('ui.completed')}</span>`
          : `<span class="badge badge-ready">${t('ui.ready')}</span>`
        }
      </div>
    `;

    // Click on ready game to launch directly
    if (!isDone) {
      itemEl.style.cursor = 'pointer';
      itemEl.addEventListener('click', () => {
        launchGame(gameId, false);
      });
    }

    gamesListEl.appendChild(itemEl);
  });
  workoutCard.appendChild(gamesListEl);

  // Bottom action button inside workout card
  const actionWrap = document.createElement('div');
  actionWrap.className = 'workout-action-wrap';

  if (nextGameToPlay) {
    const playBtn = document.createElement('button');
    playBtn.type = 'button';
    playBtn.className = 'btn btn-primary btn-large';
    playBtn.textContent = t('home.start');
    playBtn.addEventListener('click', () => {
      launchGame(nextGameToPlay, false);
    });
    actionWrap.appendChild(playBtn);
  } else {
    // All done for today
    const doneNotice = document.createElement('p');
    doneNotice.className = 'workout-done-notice';
    doneNotice.textContent = t('home.done');
    actionWrap.appendChild(doneNotice);

    const practiceBtn = document.createElement('button');
    practiceBtn.type = 'button';
    practiceBtn.className = 'btn btn-secondary btn-large';
    practiceBtn.textContent = t('home.practice');
    practiceBtn.addEventListener('click', () => {
      showView('view-all-games');
      renderAllGames();
    });
    actionWrap.appendChild(practiceBtn);
  }
  workoutCard.appendChild(actionWrap);

  container.appendChild(workoutCard);

  // Quick navigation row below
  const navRow = document.createElement('div');
  navRow.className = 'home-quick-nav';
  navRow.innerHTML = `
    <button class="nav-chip" type="button" data-view="view-stats">${t('ui.stats')}</button>
    <button class="nav-chip" type="button" data-view="view-all-games">${t('ui.games')}</button>
    <button class="nav-chip" type="button" data-view="view-settings">${t('ui.settings')}</button>
  `;
  container.appendChild(navRow);

  navRow.querySelectorAll('.nav-chip').forEach(btn => {
    btn.addEventListener('click', () => {
      const target = btn.dataset.view;
      showView(target);
      if (target === 'view-stats') renderStats();
      if (target === 'view-all-games') renderAllGames();
      if (target === 'view-settings') renderSettings();
    });
  });
}

// FIT TEST LAUNCH
export function launchFitTest() {
  showView('view-fit');
  const container = document.getElementById('fit-content');
  if (!container) return;

  startFitTest(container, async () => {
    showView('view-home');
    await renderHome();
  });
}

// TOAST HELPER
let toastTimer = null;
export function showToast(message) {
  const el = document.getElementById('toast-msg');
  if (!el) return;
  el.textContent = message;
  el.classList.add('show');
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    el.classList.remove('show');
  }, 2200);
}

// GAME LAUNCH
export async function launchGame(gameId, isPractice = false, forcedLevel = null, fromLevelMap = false) {
  const gameModule = GAME_MODULES[gameId];
  if (!gameModule) return;

  const skill = await getSkill(gameId);
  const level = forcedLevel ? clampLevel(forcedLevel) : selectLevel(skill);

  currentGameContext = {
    gameId,
    domain: gameId,
    level,
    isPractice,
    fromLevelMap,
    ratingBefore: skill.rating || 1000,
    rdBefore: skill.rd || 200,
    startedAt: new Date().toISOString()
  };

  showView('view-game');

  // Setup game header
  const titleEl = document.getElementById('game-header-title');
  if (titleEl) titleEl.textContent = t('games.names.' + gameId);

  const domainEl = document.getElementById('game-header-domain');
  if (domainEl) domainEl.textContent = t('domains.' + gameId);

  const levelEl = document.getElementById('game-header-level');
  if (levelEl) levelEl.textContent = `${t('result.level')} ${level}`;

  const progressEl = document.getElementById('game-header-progress');
  if (progressEl) progressEl.textContent = '';

  const gameArea = document.getElementById('game-mount-area');
  if (!gameArea) return;
  gameArea.innerHTML = '';

  if (activeGameUnmount) {
    activeGameUnmount();
    activeGameUnmount = null;
  }

  const cfg = getLevelConfig(gameId, level);
  const profile = await getProfile();
  const seenTwists = (profile && profile.seenTwists) || [];

  const mountGame = () => {
    gameArea.innerHTML = '';
    const params = {
      ...gameModule.defaultParams(),
      level,
      onProgress: (cur, tot) => {
        if (progressEl) {
          progressEl.textContent = `${cur} / ${tot}`;
        }
      }
    };

    activeGameUnmount = gameModule.mount(gameArea, params, async (result) => {
      await handleGameFinished(result);
    });
  };

  if (cfg.twist && !seenTwists.includes(cfg.twist)) {
    const twistKey = cfg.twist;
    const twistCard = document.createElement('div');
    twistCard.className = 'twist-intro-card card';
    twistCard.id = 'twist-intro-card';
    twistCard.innerHTML = `
      <div class="twist-icon" aria-hidden="true">✨</div>
      <h2 class="twist-title">${t('twists.' + twistKey + '.title')}</h2>
      <p class="twist-desc">${t('twists.' + twistKey + '.desc')}</p>
      <button id="btn-got-it" class="btn btn-primary btn-large" type="button">
        ${t('ui.gotIt')}
      </button>
    `;
    gameArea.appendChild(twistCard);

    twistCard.querySelector('#btn-got-it').addEventListener('click', async () => {
      if (!profile.seenTwists) profile.seenTwists = [];
      profile.seenTwists.push(twistKey);
      await saveProfile(profile);
      mountGame();
    });
  } else {
    mountGame();
  }
}

// HANDLE FINISHED GAME
async function handleGameFinished(result) {
  if (!currentGameContext) return;
  const { gameId, domain, level, ratingBefore, rdBefore, startedAt, isPractice, fromLevelMap } = currentGameContext;

  const endedAt = new Date().toISOString();
  const correctRatio = result.correctRatio || 0;
  const score = result.score || 0;
  const medianRtMs = result.medianRtMs || null;

  const arcadeScore = result.arcadeScore !== undefined ? result.arcadeScore : score;
  const maxCombo = result.maxCombo || 1;

  // Calculate earned stars
  const earnedStars = starsFor(correctRatio);

  // Calculate new rating
  const update = updateRating(ratingBefore, rdBefore, level, correctRatio);
  const ratingAfter = update.newRating;
  const rdAfter = update.newRd;

  // Save session
  await addSession({
    game: gameId,
    domain,
    startedAt,
    endedAt,
    level,
    correctRatio,
    medianRtMs,
    score,
    arcadeScore,
    maxCombo,
    ratingBefore,
    ratingAfter
  });

  // Update skill with levelStars and maxUnlockedLevel
  const skill = await getSkill(domain);
  if (!skill.levelStars) skill.levelStars = {};
  skill.levelStars[level] = Math.max(skill.levelStars[level] || 0, earnedStars);

  const currentMax = skill.maxUnlockedLevel || 1;
  let newlyUnlockedLevel = null;
  if (earnedStars >= 2 && level >= currentMax && level < 15) {
    skill.maxUnlockedLevel = level + 1;
    newlyUnlockedLevel = level + 1;
  } else if (!skill.maxUnlockedLevel) {
    skill.maxUnlockedLevel = Math.max(1, selectLevel(skill));
  }

  skill.rating = ratingAfter;
  skill.rd = rdAfter;
  skill.played = (skill.played || 0) + 1;
  skill.lastPlayedAt = endedAt;
  skill.bestScore = Math.max(skill.bestScore || 0, arcadeScore);
  await saveSkill(skill);

  // If in daily plan, mark completed
  const todayUTC = getTodayUTC();
  const dailyPlan = await getDailyPlan(todayUTC);
  if (dailyPlan && dailyPlan.games.includes(gameId) && !dailyPlan.completed.includes(gameId)) {
    dailyPlan.completed.push(gameId);
    await saveDailyPlan(dailyPlan);

    // If all games in daily plan now complete, advance streak!
    if (dailyPlan.completed.length === dailyPlan.games.length) {
      let streak = await getStreak();
      const planRes = recordPlanCompletion(streak, todayUTC);
      await saveStreak(planRes.streak);
    }
  }

  // Render Result Screen
  renderResultScreen({
    gameId,
    domain,
    level,
    score,
    arcadeScore,
    maxCombo,
    correctRatio,
    medianRtMs,
    deltaR: update.deltaR,
    ratingAfter,
    earnedStars,
    newlyUnlockedLevel,
    fromLevelMap: !!fromLevelMap
  });
}

// RENDER RESULT SCREEN
function renderResultScreen(data) {
  showView('view-result');
  const container = document.getElementById('result-content');
  if (!container) return;

  const sign = data.deltaR >= 0 ? '+' : '';
  const deltaClass = data.deltaR > 0 ? 'text-ok' : (data.deltaR < 0 ? 'text-danger' : '');

  const unlockedBadgeHtml = data.newlyUnlockedLevel
    ? `<div class="result-unlocked-badge">${t('result.levelUnlocked', { level: data.newlyUnlockedLevel })}</div>`
    : '';

  const nextBtnHtml = data.newlyUnlockedLevel
    ? `<button id="btn-result-next" class="btn btn-primary btn-large" type="button">${t('result.nextLevel')}</button>`
    : '';

  const secondaryActionHtml = data.fromLevelMap
    ? `<button id="btn-result-map" class="btn btn-secondary btn-large" type="button">${t('result.levelMap')}</button>`
    : `<button id="btn-result-home" class="btn btn-primary btn-large" type="button">${t('ui.homeBtn')}</button>`;

  container.innerHTML = `
    <div class="result-card card">
      <div class="result-header">
        <span class="result-domain-badge">${t('domains.' + data.domain)}</span>
        <h2 class="result-game-title">${t('games.names.' + data.gameId)}</h2>
      </div>

      <div class="result-stars-row" id="result-stars-row" aria-label="${t('result.stars')}: ${data.earnedStars || 0}">
        <span class="star-slot" data-star="1">⭐</span>
        <span class="star-slot" data-star="2">⭐</span>
        <span class="star-slot" data-star="3">⭐</span>
      </div>

      ${unlockedBadgeHtml}

      <div class="result-score-circle">
        <span class="score-num">${data.arcadeScore || data.score}</span>
        <span class="score-label">${t('gameplay.arcadeScore')}</span>
      </div>

      <div class="result-stats-grid">
        <div class="result-stat-box">
          <span class="stat-label">${t('result.correct')}</span>
          <span class="stat-val">${Math.round(data.correctRatio * 100)}%</span>
        </div>
        <div class="result-stat-box">
          <span class="stat-label">${t('gameplay.maxCombo')}</span>
          <span class="stat-val text-warn">🔥 ${data.maxCombo || 1}x</span>
        </div>
        <div class="result-stat-box">
          <span class="stat-label">${t('result.rt')}</span>
          <span class="stat-val">${data.medianRtMs ? `${Math.round(data.medianRtMs)} ${t('misc.ms')}` : '—'}</span>
        </div>
        <div class="result-stat-box">
          <span class="stat-label">${t('result.ratingChange')}</span>
          <span class="stat-val ${deltaClass}">${sign}${data.deltaR} (${data.ratingAfter})</span>
        </div>
      </div>

      <div class="disclaimer-box">
        <p>${t('disclaimer')}</p>
      </div>

      <div class="result-actions-col">
        ${nextBtnHtml}
        <div class="result-actions-row">
          <button id="btn-result-again" class="btn btn-secondary btn-large" type="button">
            ${t('ui.again')}
          </button>
          ${secondaryActionHtml}
        </div>
        ${data.fromLevelMap ? `<button id="btn-result-home" class="btn btn-secondary" type="button">${t('ui.homeBtn')}</button>` : ''}
      </div>
    </div>
  `;

  // Ascending star animation with audio notes
  const starSlots = container.querySelectorAll('.star-slot');
  const earned = data.earnedStars || 0;
  const PENTATONIC_NOTES = [523.25, 659.25, 783.99]; // C5, E5, G5
  for (let i = 0; i < earned; i++) {
    setTimeout(() => {
      if (starSlots[i]) {
        starSlots[i].classList.add('star-popped');
        playTone(PENTATONIC_NOTES[i] || 440, 'sine', 0.18, 0.10);
      }
    }, 280 + i * 260);
  }

  // Button listeners
  if (data.newlyUnlockedLevel) {
    const nextBtn = document.getElementById('btn-result-next');
    if (nextBtn) {
      nextBtn.addEventListener('click', () => {
        launchGame(data.gameId, true, data.newlyUnlockedLevel, data.fromLevelMap);
      });
    }
  }

  const againBtn = document.getElementById('btn-result-again');
  if (againBtn) {
    againBtn.addEventListener('click', () => {
      launchGame(data.gameId, true, data.level, data.fromLevelMap);
    });
  }

  const mapBtn = document.getElementById('btn-result-map');
  if (mapBtn) {
    mapBtn.addEventListener('click', () => {
      renderLevelMap(data.gameId);
    });
  }

  const homeBtn = document.getElementById('btn-result-home');
  if (homeBtn) {
    homeBtn.addEventListener('click', () => {
      showView('view-home');
      renderHome();
    });
  }
}

// STATS VIEW
export async function renderStats() {
  const container = document.getElementById('stats-content');
  if (!container) return;
  container.innerHTML = `<div class="loading-box">${t('ui.loading')}</div>`;

  const skills = await getSkills();
  const sessions = await getAllSessions();
  const streak = await getStreak();

  container.innerHTML = '';

  // Overview streak & sessions card
  const overviewCard = document.createElement('div');
  overviewCard.className = 'card stats-overview-card';
  overviewCard.innerHTML = `
    <div class="overview-stat">
      <span class="stat-large-num">${sessions.length}</span>
      <span class="stat-small-label">${t('stats.sessions')}</span>
    </div>
    <div class="overview-stat">
      <span class="stat-large-num">🔥 ${streak.current || 0}</span>
      <span class="stat-small-label">${t('stats.currentStreak')}</span>
    </div>
    <div class="overview-stat">
      <span class="stat-large-num">🏆 ${streak.longest || 0}</span>
      <span class="stat-small-label">${t('stats.longestStreak')}</span>
    </div>
  `;
  container.appendChild(overviewCard);

  // Per-domain cards
  const domainsGrid = document.createElement('div');
  domainsGrid.className = 'stats-domains-grid';

  for (const sk of skills) {
    const domainSessions = await getSessions(sk.domain, 20);
    // Reverse so oldest is first for sparkline
    const sessionHistory = [...domainSessions].reverse();
    const ratingsHistory = sessionHistory.map(s => s.ratingAfter || s.ratingBefore || sk.rating);
    const recommendedLvl = selectLevel(sk);

    const card = document.createElement('div');
    card.className = 'card domain-stat-card';

    card.innerHTML = `
      <div class="domain-stat-header">
        <div>
          <h3 class="domain-title">${t('domains.' + sk.domain)}</h3>
          <span class="game-subtitle">${t('games.names.' + sk.domain)}</span>
        </div>
        <div class="domain-rating-box">
          <span class="domain-rating-num">${sk.rating}</span>
          <span class="domain-rating-label">${t('stats.rating')}</span>
        </div>
      </div>

      <div class="sparkline-wrapper">
        <span class="sparkline-title">${t('stats.history')}</span>
        ${generateSparklineSVG(ratingsHistory)}
      </div>

      <div class="domain-meta-row">
        <span>${t('stats.level')}: <strong>${recommendedLvl}</strong></span>
        <span>${t('stats.sessions')}: <strong>${sk.played || 0}</strong></span>
        <span>${t('stats.best')}: <strong>${sk.bestScore || 0}</strong></span>
      </div>
    `;
    domainsGrid.appendChild(card);
  }
  container.appendChild(domainsGrid);

  // Disclaimer block
  const disclaimerBox = document.createElement('div');
  disclaimerBox.className = 'disclaimer-box';
  disclaimerBox.innerHTML = `<p>${t('disclaimer')}</p>`;
  container.appendChild(disclaimerBox);
}

let currentLevelMapGame = null;

// LEVEL MAP VIEW
export async function renderLevelMap(gameId) {
  currentLevelMapGame = gameId;
  showView('view-level-map');

  const titleEl = document.getElementById('level-map-title');
  if (titleEl) titleEl.textContent = t('games.names.' + gameId);

  const container = document.getElementById('level-map-content');
  if (!container) return;
  container.innerHTML = `<div class="loading-box">${t('ui.loading')}</div>`;

  const skill = await getSkill(gameId);
  const maxUnlocked = Math.max(1, skill.maxUnlockedLevel || 1);
  const recLevel = selectLevel(skill);

  container.innerHTML = '';

  const wrap = document.createElement('div');
  wrap.className = 'level-map-container';

  // Header info card
  const headerCard = document.createElement('div');
  headerCard.className = 'card level-map-header-card';
  headerCard.innerHTML = `
    <div class="level-map-info-row">
      <span class="level-map-domain-tag">${t('domains.' + gameId)}</span>
      <div class="level-map-stats-badges">
        <span>${t('stats.rating')}: <strong>${skill.rating || 1000}</strong></span>
        <span>${t('stats.best')}: <strong>${skill.bestScore || 0}</strong></span>
      </div>
    </div>
    <button id="btn-launch-rec-level" class="btn-rec-level" type="button">
      ${t('levelMap.recommended')} (L${recLevel})
    </button>
    <div class="level-map-tiers-legend">
      <div class="tier-legend-item">
        <span class="tier-dot dot-beginner"></span>
        <span>${t('tiers.beginner')} (1–5)</span>
      </div>
      <div class="tier-legend-item">
        <span class="tier-dot dot-advanced"></span>
        <span>${t('tiers.advanced')} (6–10)</span>
      </div>
      <div class="tier-legend-item">
        <span class="tier-dot dot-master"></span>
        <span>${t('tiers.master')} (11–15)</span>
      </div>
    </div>
  `;

  headerCard.querySelector('#btn-launch-rec-level').addEventListener('click', () => {
    launchGame(gameId, true, recLevel, true);
  });

  wrap.appendChild(headerCard);

  // 15 Level Cells in 5x3 Grid
  const grid = document.createElement('div');
  grid.className = 'level-map-grid';

  for (let L = 1; L <= MAX_LEVEL; L++) {
    const tier = tierOf(L);
    const isLocked = L > maxUnlocked;
    const stars = (skill.levelStars && skill.levelStars[L]) || 0;
    const isRec = L === recLevel;

    const cell = document.createElement('button');
    cell.type = 'button';
    cell.className = `level-cell tier-${tier} ${isLocked ? 'is-locked' : 'is-unlocked'} ${isRec ? 'is-current' : ''}`;
    cell.setAttribute('aria-label', `Level ${L}${isLocked ? ' (Locked)' : `, ${stars} stars`}`);

    let statusHtml = '';
    if (isLocked) {
      statusHtml = '<span aria-hidden="true">🔒</span>';
    } else {
      let starsHtml = '';
      for (let s = 1; s <= 3; s++) {
        starsHtml += s <= stars ? '⭐' : '☆';
      }
      statusHtml = `<span aria-hidden="true">${starsHtml}</span>`;
    }

    cell.innerHTML = `
      <span class="level-cell-num">${L}</span>
      <div class="level-cell-status">${statusHtml}</div>
    `;

    cell.addEventListener('click', () => {
      if (isLocked) {
        cell.classList.remove('cell-shake');
        void cell.offsetWidth;
        cell.classList.add('cell-shake');
        showToast(t('levelMap.lockedToast'));
      } else {
        launchGame(gameId, true, L, true);
      }
    });

    grid.appendChild(cell);
  }

  wrap.appendChild(grid);
  container.appendChild(wrap);
}

// ALL GAMES VIEW
export async function renderAllGames() {
  const container = document.getElementById('all-games-content');
  if (!container) return;
  container.innerHTML = '';

  const skills = await getSkills();
  const skillMap = new Map(skills.map(s => [s.domain, s]));

  const list = document.createElement('div');
  list.className = 'all-games-list';

  DOMAINS.forEach(domain => {
    const sk = skillMap.get(domain) || { rating: 1000, bestScore: 0 };
    const card = document.createElement('div');
    card.className = 'card all-game-card';
    card.style.cursor = 'pointer';

    card.innerHTML = `
      <div class="all-game-info">
        <span class="all-game-domain">${t('domains.' + domain)}</span>
        <h3 class="all-game-title">${t('games.names.' + domain)}</h3>
        <p class="all-game-desc">${t('games.desc.' + domain)}</p>
        <div class="all-game-stats">
          <span>${t('stats.rating')}: <strong>${sk.rating}</strong></span>
          <span>${t('stats.best')}: <strong>${sk.bestScore || 0}</strong></span>
        </div>
      </div>
      <div class="all-game-action">
        <button class="btn btn-primary" type="button" data-game="${domain}">
          ${t('ui.levels')}
        </button>
      </div>
    `;

    card.addEventListener('click', () => {
      renderLevelMap(domain);
    });

    list.appendChild(card);
  });

  container.appendChild(list);
}

// SETTINGS VIEW
export async function renderSettings() {
  const container = document.getElementById('settings-content');
  if (!container) return;

  const profile = await getProfile();
  const currentLang = getLang();
  const isSoundOn = profile.settings ? profile.settings.soundOn !== false : true;

  container.innerHTML = `
    <div class="settings-group card">
      <h3 class="settings-section-title">${t('settings.lang')}</h3>
      <div class="lang-toggle-wrap">
        <button type="button" class="btn ${currentLang === 'ka' ? 'btn-primary' : 'btn-secondary'}" id="btn-lang-ka">
          ქართული
        </button>
        <button type="button" class="btn ${currentLang === 'en' ? 'btn-primary' : 'btn-secondary'}" id="btn-lang-en">
          English
        </button>
      </div>
    </div>

    <div class="settings-group card">
      <div class="settings-toggle-row">
        <div>
          <h3 class="settings-section-title">${t('settings.sound')}</h3>
          <p class="settings-subtext">${isSoundOn ? t('settings.soundOn') : t('settings.soundOff')}</p>
        </div>
        <label class="switch">
          <input type="checkbox" id="chk-sound" ${isSoundOn ? 'checked' : ''}>
          <span class="slider round"></span>
        </label>
      </div>
    </div>

    <div class="settings-group card">
      <h3 class="settings-section-title">${t('settings.export')} / ${t('settings.import')}</h3>
      <div class="backup-actions">
        <button type="button" class="btn btn-secondary" id="btn-export-data">
          📥 ${t('settings.export')}
        </button>
        <label class="btn btn-secondary file-input-label">
          📤 ${t('settings.import')}
          <input type="file" id="input-import-file" accept=".json" style="display:none">
        </label>
      </div>
      <div id="settings-msg" class="settings-feedback-msg"></div>
    </div>

    <div class="settings-group card card-danger">
      <h3 class="settings-section-title text-danger">${t('settings.reset')}</h3>
      <p class="settings-subtext">${t('settings.resetConfirm')}</p>
      <button type="button" class="btn btn-danger" id="btn-reset-data">
        ⚠️ ${t('settings.reset')}
      </button>
    </div>

    <div class="settings-privacy-note">
      <p>🔒 ${t('settings.privacy')}</p>
    </div>
  `;

  // Language switch handlers
  document.getElementById('btn-lang-ka').addEventListener('click', () => {
    setLang('ka');
  });
  document.getElementById('btn-lang-en').addEventListener('click', () => {
    setLang('en');
  });

  // Sound toggle handler
  document.getElementById('chk-sound').addEventListener('change', async (e) => {
    const val = e.target.checked;
    setSoundEnabled(val);
    if (!profile.settings) profile.settings = {};
    profile.settings.soundOn = val;
    await saveProfile(profile);
    renderSettings();
  });

  // Export handler
  document.getElementById('btn-export-data').addEventListener('click', async () => {
    const data = await exportAllData();
    const jsonStr = JSON.stringify(data, null, 2);
    const blob = new Blob([jsonStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `gonis-backup-${getTodayUTC()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  });

  // Import handler
  const fileInput = document.getElementById('input-import-file');
  fileInput.addEventListener('change', async (e) => {
    const file = e.target.files && e.target.files[0];
    const msgEl = document.getElementById('settings-msg');
    if (!file) return;

    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      await importAllData(parsed);
      if (msgEl) {
        msgEl.textContent = `✓ ${t('settings.importSuccess')}`;
        msgEl.className = 'settings-feedback-msg text-ok';
      }
      setTimeout(() => {
        renderSettings();
      }, 1200);
    } catch (err) {
      if (msgEl) {
        msgEl.textContent = `✕ ${t('settings.importError')}`;
        msgEl.className = 'settings-feedback-msg text-danger';
      }
    }
  });

  // Reset handler
  document.getElementById('btn-reset-data').addEventListener('click', async () => {
    if (confirm(t('settings.resetConfirm'))) {
      if (confirm(t('settings.resetConfirm'))) {
        await resetAllData();
        showView('view-home');
        renderHome();
      }
    }
  });
}

// SETUP GLOBAL EVENT LISTENERS & MODALS
export function initUI() {
  syncSoundSetting();

  // Navigation clicks (Header back buttons & bottom tabs)
  document.querySelectorAll('[data-nav-back]').forEach(btn => {
    btn.addEventListener('click', () => {
      showView('view-home');
      renderHome();
    });
  });

  // Game abort button & confirm modal
  const abortBtn = document.getElementById('btn-game-abort');
  const abortModal = document.getElementById('modal-abort-confirm');
  const confirmAbortBtn = document.getElementById('btn-confirm-abort');
  const cancelAbortBtn = document.getElementById('btn-cancel-abort');

  if (abortBtn && abortModal) {
    abortBtn.addEventListener('click', () => {
      abortModal.classList.add('active');
    });

    if (cancelAbortBtn) {
      cancelAbortBtn.addEventListener('click', () => {
        abortModal.classList.remove('active');
      });
    }

    if (confirmAbortBtn) {
      confirmAbortBtn.addEventListener('click', () => {
        abortModal.classList.remove('active');
        if (activeGameUnmount) {
          activeGameUnmount();
          activeGameUnmount = null;
        }
        showView('view-home');
        renderHome();
      });
    }
  }

  // Level map back button
  const levelMapBack = document.getElementById('btn-level-map-back');
  if (levelMapBack) {
    levelMapBack.addEventListener('click', () => {
      showView('view-all-games');
      renderAllGames();
    });
  }

  // Langchange listener: re-render currently active view
  window.addEventListener('gonis:langchange', () => {
    const activeView = document.querySelector('.view.active');
    if (activeView) {
      if (activeView.id === 'view-home') renderHome();
      else if (activeView.id === 'view-stats') renderStats();
      else if (activeView.id === 'view-all-games') renderAllGames();
      else if (activeView.id === 'view-level-map' && currentLevelMapGame) renderLevelMap(currentLevelMapGame);
      else if (activeView.id === 'view-settings') renderSettings();
    }
    // Update global static text strings
    updateStaticLabels();
  });

  updateStaticLabels();
}

function updateStaticLabels() {
  document.querySelectorAll('[data-i18n]').forEach(el => {
    const key = el.dataset.i18n;
    if (key) {
      el.textContent = t(key);
    }
  });
  document.querySelectorAll('[data-i18n-aria]').forEach(el => {
    const key = el.dataset.i18nAria;
    if (key) {
      el.setAttribute('aria-label', t(key));
    }
  });
}
