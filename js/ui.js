// UI controller, Screen router, rendering, stats and settings
import { t, getLang, setLang } from './i18n.js';
import {
  getProfile,
  saveProfile,
  getSkills,
  getSkill,
  saveSkill,
  getAllSessions,
  addSession,
  getStreak,
  saveStreak,
  getDailyPlan,
  saveDailyPlan,
  exportAllData,
  importAllData,
  resetAllData,
  DOMAINS,
  PLAYABLE_DOMAINS,
  COGNITIVE_DOMAINS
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
import { startFitTest, skipFitTest } from './fit.js';
import { getGameVisualSVG } from './game-visuals.js';
import {
  initPWA,
  isStandalone,
  triggerInstall,
  requestScreenWakeLock,
  releaseScreenWakeLock,
  syncAppBadge,
  pushViewHistory,
  setupBottomSheetDrag
} from './pwa.js';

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
import * as visualSearchGame from './games/visual_search.js';
import * as memoryFacesGame from './games/memory_faces.js';
import * as inhibitionGame from './games/inhibition.js';
import * as spatialPathGame from './games/spatial_path.js';
import * as estimationGame from './games/estimation.js';
import * as wordChainsGame from './games/word_chains.js';
import * as colorFlowGame from './games/color_flow.js';
import * as rhythmTempoGame from './games/rhythm_tempo.js';
import * as spatialFoldingGame from './games/spatial_folding.js';
import * as prioritizerGame from './games/prioritizer.js';
import * as towerGame from './games/tower.js';
import * as ravenGame from './games/raven.js';
import * as motGame from './games/mot.js';
import * as codebreakerGame from './games/codebreaker.js';
import * as ospanGame from './games/ospan.js';
import * as syllogismGame from './games/syllogism.js';
import * as setGame from './games/set_game.js';
import * as cubeNetGame from './games/cube_net.js';
import * as pasatGame from './games/pasat.js';
import * as simonGame from './games/simon.js';

import { hasSeenTutorial, openTutorial, closeTutorialIfOpen } from './tutorial.js';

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
  language: languageGame,
  visual_search: visualSearchGame,
  memory_faces: memoryFacesGame,
  inhibition: inhibitionGame,
  spatial_path: spatialPathGame,
  estimation: estimationGame,
  word_chains: wordChainsGame,
  color_flow: colorFlowGame,
  rhythm_tempo: rhythmTempoGame,
  spatial_folding: spatialFoldingGame,
  prioritizer: prioritizerGame,
  tower: towerGame,
  raven: ravenGame,
  mot: motGame,
  codebreaker: codebreakerGame,
  ospan: ospanGame,
  syllogism: syllogismGame,
  set_game: setGame,
  cube_net: cubeNetGame,
  pasat: pasatGame,
  simon: simonGame
};

const CURATED_WORKOUTS = {
  morning: ['attention', 'speed', 'math'],
  memory: ['nback', 'memory_faces', 'memory'],
  logic: ['logic', 'syllogism', 'tower']
};

const VIEW_DEPTH = {
  'view-home': 0,
  'view-all-games': 0,
  'view-stats': 0,
  'view-settings': 0,
  'view-level-map': 1,
  'view-fit': 1,
  'view-game': 2,
  'view-result': 2
};

let activeGameUnmount = null;
let currentGameContext = null;
let resultStarTimers = [];

function clearResultStarTimers() {
  if (resultStarTimers.length) {
    resultStarTimers.forEach(clearTimeout);
    resultStarTimers = [];
  }
}

function clearResultStarTimers() {
  for (const tid of resultStarTimers) clearTimeout(tid);
  resultStarTimers = [];
}

function getTransitionDirection(fromId, toId) {
  const fromDepth = VIEW_DEPTH[fromId] ?? 0;
  const toDepth = VIEW_DEPTH[toId] ?? 0;
  if (toDepth > fromDepth) return 'forward';
  if (toDepth < fromDepth) return 'backward';
  return 'tab';
}

function prefersReducedMotion() {
  return typeof window !== 'undefined' &&
    window.matchMedia &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

// Routing helpers with directional View Transitions & per-tab scroll memory
export function showView(viewId, pushHistory = true) {
  clearResultStarTimers();
  document.querySelectorAll('.floating-score-popup, .confetti-container').forEach(el => el.remove());
  if (viewId !== 'view-result') {
    clearResultStarTimers();
  }

  const prevViewId = currentViewId;
  const prevViewEl = document.querySelector('.view.active');
  if (prevViewEl && (VIEW_DEPTH[prevViewId] ?? 0) === 0) {
    tabScrollPositions.set(prevViewId, prevViewEl.scrollTop);
  }

  const applyDOM = () => {
    document.querySelectorAll('.view').forEach(view => {
      if (view.id === viewId) {
        view.classList.add('active');
      } else {
        view.classList.remove('active');
      }
    });

    const bottomBar = document.getElementById('bottom-tab-bar');
    if (bottomBar) {
      if (viewId === 'view-game' || viewId === 'view-fit') {
        bottomBar.classList.add('hidden');
      } else {
        bottomBar.classList.remove('hidden');
      }

      bottomBar.querySelectorAll('.tab-item').forEach(tab => {
        tab.classList.toggle('active', tab.dataset.view === viewId);
      });
    }

    const nextViewEl = document.getElementById(viewId);
    if (nextViewEl) {
      if ((VIEW_DEPTH[viewId] ?? 0) === 0 && tabScrollPositions.has(viewId)) {
        nextViewEl.scrollTop = tabScrollPositions.get(viewId);
      } else {
        nextViewEl.scrollTop = 0;
      }
    }
    window.scrollTo(0, 0);
  };

  currentViewId = viewId;

  if (pushHistory) {
    pushViewHistory(viewId);
  }

  const canViewTransition =
    typeof document.startViewTransition === 'function' &&
    prevViewId !== viewId &&
    !prefersReducedMotion();

  if (canViewTransition) {
    const dir = getTransitionDirection(prevViewId, viewId);
    try {
      document.startViewTransition({
        update: applyDOM,
        types: [dir]
      });
      return;
    } catch (e) {
      // Fallback for older startViewTransition(callback) implementations without types
      try {
        document.startViewTransition(applyDOM);
        return;
      } catch (err) {}
    }
  }

  applyDOM();
}

// THEMES CONFIGURATION & MANAGEMENT
export const THEMES = [
  { id: 'system', icon: '💻', metaColor: '#0a84ff', previewColors: ['#0a84ff', '#ffffff', '#121214'] },
  { id: 'light', icon: '☀️', metaColor: '#ffffff', previewColors: ['#fafafa', '#ffffff', '#0a84ff'] },
  { id: 'dark', icon: '🌙', metaColor: '#121214', previewColors: ['#121214', '#1c1c1e', '#0a84ff'] },
  { id: 'cyberpunk', icon: '⚡', metaColor: '#0d0221', previewColors: ['#0d0221', '#1e0d42', '#00f0ff'] },
  { id: 'gameboy', icon: '👾', metaColor: '#8bac0f', previewColors: ['#8bac0f', '#9bbc0f', '#0f380f'] },
  { id: 'midnight', icon: '🌌', metaColor: '#000000', previewColors: ['#000000', '#101014', '#38bdf8'] },
  { id: 'zen', icon: '🌿', metaColor: '#0f1f17', previewColors: ['#0f1f17', '#1c3529', '#34d399'] }
];

export function getSavedTheme() {
  return localStorage.getItem('gonis_theme') || 'system';
}

export async function applyTheme(themeId, smooth = false) {
  const valid = THEMES.some(t => t.id === themeId);
  const targetTheme = valid ? themeId : 'system';

  if (smooth && !prefersReducedMotion()) {
    document.documentElement.classList.add('theme-transitioning');
    window.clearTimeout(window.__themeTransitionTimer);
    window.__themeTransitionTimer = setTimeout(() => {
      document.documentElement.classList.remove('theme-transitioning');
    }, 220);
  }

  if (targetTheme === 'system') {
    document.documentElement.removeAttribute('data-theme');
  } else {
    document.documentElement.setAttribute('data-theme', targetTheme);
  }

  localStorage.setItem('gonis_theme', targetTheme);

  const themeObj = THEMES.find(th => th.id === targetTheme);
  let metaColor = themeObj ? themeObj.metaColor : '#0a84ff';
  if (targetTheme === 'system') {
    const isDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
    metaColor = isDark ? '#121214' : '#ffffff';
  }
  const metaEl = document.querySelector('meta[name="theme-color"]');
  if (metaEl) {
    metaEl.setAttribute('content', metaColor);
  }

  const quickThemeIcon = document.getElementById('quick-theme-icon');
  if (quickThemeIcon && themeObj) {
    quickThemeIcon.textContent = themeObj.icon;
  }

  try {
    const profile = await getProfile();
    if (profile) {
      if (!profile.settings) profile.settings = {};
      if (profile.settings.theme !== targetTheme) {
        profile.settings.theme = targetTheme;
        await saveProfile(profile);
      }
    }
  } catch (e) {}
}

export async function cycleTheme() {
  const current = getSavedTheme();
  const currentIndex = THEMES.findIndex(th => th.id === current);
  const nextIndex = (currentIndex + 1) % THEMES.length;
  const nextTheme = THEMES[nextIndex];
  await applyTheme(nextTheme.id, true);

  showToast(t('theme.switched', { name: t('theme.' + nextTheme.id) }));

  const activeView = document.querySelector('.view.active');
  if (activeView && activeView.id === 'view-settings') {
    renderSettings();
  }
}

export function syncQuickControls(profile = null) {
  const soundIcon = document.getElementById('quick-sound-icon');
  const langLabel = document.getElementById('quick-lang-label');
  const themeIcon = document.getElementById('quick-theme-icon');
  const curLang = getLang();

  if (langLabel) {
    langLabel.textContent = curLang === 'ka' ? 'GE' : 'EN';
  }

  if (soundIcon) {
    const isSoundOn = profile && profile.settings ? profile.settings.soundOn !== false : true;
    soundIcon.textContent = isSoundOn ? '🔊' : '🔇';
  }

  if (themeIcon) {
    const curThemeId = getSavedTheme();
    const th = THEMES.find(item => item.id === curThemeId);
    if (th) themeIcon.textContent = th.icon;
  }
}

// Sparkline SVG generator for last 20 sessions
function generateSparklineSVG(dataPoints, width = 130, height = 36) {
  if (!dataPoints || dataPoints.length < 2) {
    return `
      <svg class="sparkline-svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" aria-hidden="true">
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
    <svg class="sparkline-svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" aria-hidden="true">
      <polyline fill="none" stroke="var(--accent)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" points="${points.join(' ')}" />
      <circle cx="${lastPt[0]}" cy="${lastPt[1]}" r="3.5" fill="var(--accent)" />
    </svg>
  `;
}

function formatTodayDate() {
  const now = new Date();
  if (getLang() === 'ka') {
    const weekdaysKa = ['კვირა', 'ორშაბათი', 'სამშაბათი', 'ოთხშაბათი', 'ხუთშაბათი', 'პარასკევი', 'შაბათი'];
    const monthsKa = ['იანვარი', 'თებერვალი', 'მარტი', 'აპრილი', 'მაისი', 'ივნისი', 'ივლისი', 'აგვისტო', 'სექტემბერი', 'ოქტომბერი', 'ნოემბერი', 'დეკემბერი'];
    return `${weekdaysKa[now.getDay()]}, ${now.getDate()} ${monthsKa[now.getMonth()]}`;
  }
  return new Intl.DateTimeFormat('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric'
  }).format(now);
}

// Game Preview Modal
export async function openGamePreview(gameId) {
  const modal = document.getElementById('modal-game-preview');
  if (!modal) {
    launchGame(gameId);
    return;
  }

  const skill = await getSkill(gameId);
  const recLevel = selectLevel(skill);

  const domainEl = document.getElementById('modal-preview-domain');
  const titleEl = document.getElementById('modal-preview-title');
  const descEl = document.getElementById('modal-preview-desc');
  const ratingEl = document.getElementById('modal-preview-rating');
  const bestEl = document.getElementById('modal-preview-best');
  const levelEl = document.getElementById('modal-preview-level');
  const visualEl = document.getElementById('modal-preview-visual');

  if (visualEl) visualEl.innerHTML = getGameVisualSVG(gameId, 84);
  if (domainEl) domainEl.textContent = t('domains.' + gameId);
  if (titleEl) titleEl.textContent = t('games.names.' + gameId);
  if (descEl) descEl.textContent = t('games.desc.' + gameId);
  if (ratingEl) ratingEl.textContent = `${skill ? skill.rating : 1000}`;
  if (bestEl) bestEl.textContent = `${skill ? skill.bestScore : 0}`;
  if (levelEl) levelEl.textContent = `L${recLevel}`;

  const quickPlayBtn = document.getElementById('btn-preview-quick-play');
  const levelMapBtn = document.getElementById('btn-preview-level-map');
  const closeBtn = document.getElementById('btn-close-game-preview');

  const closeModal = () => {
    modal.classList.remove('active');
  };

  if (closeBtn) closeBtn.onclick = closeModal;
  modal.onclick = (e) => {
    if (e.target === modal) closeModal();
  };
  setupBottomSheetDrag('.game-preview-dialog', modal, closeModal);

  if (quickPlayBtn) {
    quickPlayBtn.onclick = () => {
      closeModal();
      launchGame(gameId);
    };
  }

  if (levelMapBtn) {
    levelMapBtn.onclick = () => {
      closeModal();
      renderLevelMap(gameId);
    };
  }

  modal.classList.add('active');
}

// In-Page Calibration Overlay
let activeFitAbort = null;
export function launchFitTestOverlay() {
  const overlay = document.getElementById('modal-fit-overlay');
  const content = document.getElementById('fit-modal-content');
  if (!overlay || !content) {
    launchFitTest();
    return;
  }

  overlay.classList.add('active');
  content.innerHTML = '';

  const closeOverlay = async () => {
    if (activeFitAbort) {
      activeFitAbort();
      activeFitAbort = null;
    }
    overlay.classList.remove('active');
    content.innerHTML = '';
    await renderHome();
  };

  activeFitAbort = startFitTest(
    content,
    async () => {
      showToast('✓ ' + t('fit.calibrated'));
      await closeOverlay();
    },
    async () => {
      await closeOverlay();
    }
  );
}

// Helper to bind keyboard activation on interactive card divs
function bindCardAction(el, handler) {
  el.setAttribute('role', 'button');
  el.setAttribute('tabindex', '0');
  el.addEventListener('click', handler);
  el.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      handler();
    }
  });
}

// HOME VIEW (Hybrid Dashboard)
export async function renderHome() {
  const profile = await getProfile();
  const streak = await getStreak();
  const todayUTC = getTodayUTC();

  const freezeRes = checkAndApplyStreakFreeze(streak, todayUTC);
  if (freezeRes.updated) {
    await saveStreak(streak);
  }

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

  syncQuickControls(profile);

  const container = document.getElementById('home-content');
  if (!container) return;
  container.innerHTML = '';

  // 1. GREETING BANNER
  const greetingCard = document.createElement('div');
  greetingCard.className = 'card home-greeting-card';
  greetingCard.innerHTML = `
    <div class="greeting-text-wrap">
      <h2 class="greeting-title">${t('home.greeting')}</h2>
      <p class="greeting-sub">${t('home.greetingSub')}</p>
    </div>
  `;
  container.appendChild(greetingCard);

  // 2. CALIBRATION BANNER / WIDGET
  const calCard = document.createElement('div');
  calCard.className = 'card home-calibration-card';
  if (!profile.fitDone) {
    calCard.innerHTML = `
      <div class="cal-card-content">
        <div class="cal-badge-pill">${t('fit.badge')}</div>
        <h3 class="cal-title">${t('fit.promptTitle')}</h3>
        <p class="cal-desc">${t('fit.promptDesc')}</p>
        <div class="cal-actions">
          <button id="btn-home-fit-start" class="btn btn-primary" type="button">
            ${t('fit.start')}
          </button>
          <button id="btn-home-fit-skip" class="btn btn-secondary" type="button">
            ${t('fit.skip')}
          </button>
        </div>
      </div>
    `;
    container.appendChild(calCard);

    calCard.querySelector('#btn-home-fit-start').addEventListener('click', () => {
      launchFitTestOverlay();
    });

    calCard.querySelector('#btn-home-fit-skip').addEventListener('click', async () => {
      await skipFitTest();
      showToast('✓ ' + t('fit.calibrated'));
      await renderHome();
    });
  } else {
    calCard.classList.add('cal-card-compact');
    calCard.innerHTML = `
      <div class="cal-compact-row">
        <div class="cal-status-info">
          <span class="cal-check-icon" aria-hidden="true">✓</span>
          <span class="cal-status-text">${t('fit.calibrated')}</span>
        </div>
        <button id="btn-home-recalibrate" class="btn btn-secondary btn-sm" type="button">
          ${t('home.recalibrate')}
        </button>
      </div>
    `;
    container.appendChild(calCard);

    calCard.querySelector('#btn-home-recalibrate').addEventListener('click', () => {
      launchFitTestOverlay();
    });
  }

  // Skills & Inactivity decay (only persist skills that actually changed)
  let skills = await getSkills();
  for (const sk of skills) {
    if (applyInactivityDecay(sk, todayUTC)) {
      await saveSkill(sk);
    }
  }

  const activeDomains = PLAYABLE_DOMAINS;
  const playableSkills = skills.filter(s => activeDomains.includes(s.domain));
  const skillMap = new Map(skills.map(s => [s.domain, s]));

  // 3. TODAY'S WORKOUT PLAN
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

    const sk = skillMap.get(gameId);
    const curLevel = selectLevel(sk);

    itemEl.innerHTML = `
      <div class="workout-game-thumb">
        ${getGameVisualSVG(gameId, 44)}
      </div>
      <div class="game-item-info">
        <span class="game-item-name">${t('games.names.' + gameId)}</span>
        <span class="game-item-domain">${t('domains.' + gameId)}</span>
      </div>
      <div class="game-item-status">
        ${isDone
          ? `<span class="badge badge-done">✓ ${t('result.level')} ${curLevel}</span>`
          : `<span class="badge badge-level">${t('result.level')} ${curLevel}</span>`
        }
      </div>
    `;

    if (!isDone) {
      itemEl.style.cursor = 'pointer';
      itemEl.addEventListener('click', () => {
        launchGame(gameId, { fromDailyPlan: true });
      });
    }

    gamesListEl.appendChild(itemEl);
  });
  workoutCard.appendChild(gamesListEl);

  const actionWrap = document.createElement('div');
  actionWrap.className = 'workout-action-wrap';

  if (nextGameToPlay) {
    const playBtn = document.createElement('button');
    playBtn.id = 'btn-home-start';
    playBtn.type = 'button';
    playBtn.className = 'btn btn-primary btn-large';
    const nextSk = skillMap.get(nextGameToPlay);
    const nextLvl = selectLevel(nextSk);
    playBtn.textContent = `${t('home.start')} (${t('result.level')} ${nextLvl})`;
    playBtn.addEventListener('click', () => {
      launchGame(nextGameToPlay, { fromDailyPlan: true });
    });
    actionWrap.appendChild(playBtn);
  } else {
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

  // 3.5 CURATED WORKOUTS (3-game playlists)
  const curatedCard = document.createElement('div');
  curatedCard.className = 'card home-curated-card';
  curatedCard.innerHTML = `
    <div class="curated-header">
      <h3 class="curated-header-title">⚡ ${t('home.curatedTitle')}</h3>
      <p class="curated-desc">${t('home.curatedSubtitle')}</p>
    </div>
    <div class="curated-workouts-grid">
      <div class="curated-workout-item" data-workout="morning">
        <span class="curated-icon" aria-hidden="true">🌅</span>
        <div class="curated-info">
          <span class="curated-title">${t('curated.morning.title')}</span>
          <span class="curated-desc">${t('curated.morning.desc')}</span>
        </div>
        <span class="curated-arrow" aria-hidden="true">▶</span>
      </div>
      <div class="curated-workout-item" data-workout="memory">
        <span class="curated-icon" aria-hidden="true">🧠</span>
        <div class="curated-info">
          <span class="curated-title">${t('curated.memory.title')}</span>
          <span class="curated-desc">${t('curated.memory.desc')}</span>
        </div>
        <span class="curated-arrow" aria-hidden="true">▶</span>
      </div>
      <div class="curated-workout-item" data-workout="logic">
        <span class="curated-icon" aria-hidden="true">🎯</span>
        <div class="curated-info">
          <span class="curated-title">${t('curated.logic.title')}</span>
          <span class="curated-desc">${t('curated.logic.desc')}</span>
        </div>
        <span class="curated-arrow" aria-hidden="true">▶</span>
      </div>
    </div>
  `;

  const CURATED_WORKOUTS = {
    morning: ['attention', 'speed', 'math'],
    memory: ['memory', 'nback', 'memory_faces'],
    logic: ['logic', 'syllogism', 'tower']
  };

  curatedCard.querySelectorAll('.curated-workout-item').forEach(item => {
    item.addEventListener('click', () => {
      const type = item.dataset.workout;
      const games = CURATED_WORKOUTS[type];
      if (games && games.length > 0) {
        launchGame(games[0], {
          curatedSession: { id: type, games: [...games], index: 0 }
        });
      }
    });
  });

  container.appendChild(curatedCard);

  // 4. BRAIN INDEX / MINI STATS
  const allSessions = await getAllSessions();
  const totalSessionsCount = allSessions.length;
  let avgRating = 1000;
  let topSkill = { domain: activeDomains[0], rating: 1000 };

  const playedSkills = playableSkills.filter(s => (s.played || 0) > 0);
  if (playedSkills.length > 0) {
    const sumRatings = playedSkills.reduce((acc, s) => acc + (s.rating || 1000), 0);
    avgRating = Math.round(sumRatings / playedSkills.length);
    playedSkills.forEach(s => {
      if ((s.rating || 1000) > (topSkill.rating || 1000)) {
        topSkill = s;
      }
    });
  } else if (playableSkills.length > 0) {
    avgRating = 1000;
    topSkill = playableSkills[0];
  }

  const brainIndexCard = document.createElement('div');
  brainIndexCard.className = 'card brain-index-card';
  brainIndexCard.innerHTML = `
    <div class="brain-index-header">
      <h3 class="brain-index-title">🧠 ${t('home.brainIndex')}</h3>
    </div>
    <div class="brain-index-grid">
      <div class="brain-stat-box">
        <span class="brain-stat-val">${avgRating}</span>
        <span class="brain-stat-lbl">${t('home.avgRating')}</span>
      </div>
      <div class="brain-stat-box">
        <span class="brain-stat-val">${totalSessionsCount}</span>
        <span class="brain-stat-lbl">${t('home.sessionsCount')}</span>
      </div>
      <div class="brain-stat-box">
        <span class="brain-stat-val">${t('domains.' + topSkill.domain)}</span>
        <span class="brain-stat-lbl">${t('home.topSkill')}</span>
      </div>
    </div>
  `;
  container.appendChild(brainIndexCard);

  // 5. GAMES CATALOG GRID (30 GAMES)
  const catalogSection = document.createElement('div');
  catalogSection.className = 'home-catalog-section';
  catalogSection.innerHTML = `
    <div class="section-header-row">
      <div>
        <h3 class="section-title">🎮 ${t('home.catalogTitle')}</h3>
        <p class="section-sub">${t('home.catalogSubtitle')}</p>
      </div>
    </div>
  `;

  const grid = document.createElement('div');
  grid.className = 'home-games-grid';

  activeDomains.forEach(domain => {
    const sk = skillMap.get(domain) || { rating: 1000, bestScore: 0 };
    const card = document.createElement('div');
    card.className = 'card home-game-card';

    card.innerHTML = `
      <div class="home-game-visual-wrap">
        <div class="home-game-visual">
          ${getGameVisualSVG(domain, 60)}
        </div>
        <div class="home-game-badges">
          ${(sk.played || 0) === 0 ? `<span class="badge badge-new">${t('ui.new')}</span>` : ''}
          <span class="game-domain-badge">${t('domains.' + domain)}</span>
          <span class="game-rating-badge">★ ${sk.rating || 1000}</span>
        </div>
      </div>
      <div class="home-game-info">
        <h4 class="home-game-name">${t('games.names.' + domain)}</h4>
        <p class="home-game-desc">${t('games.desc.' + domain)}</p>
      </div>
    `;

    bindCardAction(card, () => openGamePreview(domain));
    grid.appendChild(card);
  });

  catalogSection.appendChild(grid);
  container.appendChild(catalogSection);
}

// FIT TEST LAUNCH (Fallback to full view)
export function launchFitTest() {
  showView('view-fit');
  const container = document.getElementById('fit-content');
  if (!container) return;

  startFitTest(
    container,
    async () => {
      showView('view-home');
      await renderHome();
    },
    async () => {
      showView('view-home');
      await renderHome();
    }
  );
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
  }, 2400);
}

// GAME LAUNCH
export async function launchGame(gameId, optionsOrLegacy = {}, legacyForcedLevel = null, legacyFromLevelMap = false, legacyFromDailyPlan = false) {
  const gameModule = GAME_MODULES[gameId];
  if (!gameModule) return;

  const opts = (typeof optionsOrLegacy === 'object' && optionsOrLegacy !== null)
    ? optionsOrLegacy
    : {
        forcedLevel: legacyForcedLevel,
        fromLevelMap: legacyFromLevelMap,
        fromDailyPlan: legacyFromDailyPlan
      };

  const {
    forcedLevel = null,
    fromLevelMap = false,
    fromDailyPlan = false,
    curatedSession = null
  } = opts;

  const skill = await getSkill(gameId);
  const level = forcedLevel ? clampLevel(forcedLevel) : selectLevel(skill);

  currentGameContext = {
    gameId,
    domain: gameId,
    level,
    fromLevelMap: !!fromLevelMap,
    fromDailyPlan: !!fromDailyPlan,
    curatedSession: curatedSession ? { ...curatedSession, games: [...curatedSession.games] } : null,
    ratingBefore: skill.rating || 1000,
    rdBefore: skill.rd || 200,
    startedAt: new Date().toISOString()
  };

  showView('view-game');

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

  const cfg = getLevelConfig(gameId, level);
  const profile = await getProfile();
  const seenTwists = (profile && profile.seenTwists) || [];

  const mountGame = () => {
    if (activeGameUnmount) {
      try { activeGameUnmount(); } catch (e) {}
      activeGameUnmount = null;
    }
    gameArea.innerHTML = '';
    requestScreenWakeLock();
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
      releaseScreenWakeLock();
      await handleGameFinished(result);
    });
  };

  const proceedToGame = async () => {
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
        const freshProfile = await getProfile();
        if (!Array.isArray(freshProfile.seenTwists)) freshProfile.seenTwists = [];
        if (!freshProfile.seenTwists.includes(twistKey)) {
          freshProfile.seenTwists.push(twistKey);
          await saveProfile(freshProfile);
        }
        mountGame();
      });
    } else {
      mountGame();
    }
  };

  const seenTut = await hasSeenTutorial(gameId);
  if (!seenTut) {
    openTutorial(gameId, () => {
      proceedToGame();
    }, true);
  } else {
    proceedToGame();
  }
}

// HANDLE FINISHED GAME
async function handleGameFinished(result) {
  if (!currentGameContext) return;
  const { gameId, domain, level, ratingBefore, rdBefore, startedAt, fromLevelMap, fromDailyPlan, curatedSession } = currentGameContext;

  const endedAt = new Date().toISOString();
  const correctRatio = Math.min(1, Math.max(0, result.correctRatio || 0));
  const score = result.score || 0;
  const medianRtMs = result.medianRtMs ?? null;

  const arcadeScore = result.arcadeScore !== undefined ? result.arcadeScore : score;
  const maxCombo = result.maxCombo !== undefined ? result.maxCombo : 0;

  const earnedStars = starsFor(correctRatio);
  const update = updateRating(ratingBefore, rdBefore, level, correctRatio);
  const ratingAfter = update.newRating;
  const rdAfter = update.newRd;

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

  const skill = await getSkill(domain);
  if (!skill.levelStars) skill.levelStars = {};
  skill.levelStars[level] = Math.max(skill.levelStars[level] || 0, earnedStars);

  const currentMax = skill.maxUnlockedLevel || 1;
  let newlyUnlockedLevel = null;
  if (earnedStars >= 2 && level >= currentMax && level < MAX_LEVEL) {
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

  // Daily plan tracking
  const todayUTC = getTodayUTC();
  const dailyPlan = await getDailyPlan(todayUTC);
  let dailyCompletedNow = false;
  if (dailyPlan && dailyPlan.games.includes(gameId) && !dailyPlan.completed.includes(gameId)) {
    dailyPlan.completed.push(gameId);
    await saveDailyPlan(dailyPlan);

    if (dailyPlan.completed.length === dailyPlan.games.length) {
      const streak = await getStreak();
      const planRes = recordPlanCompletion(streak, todayUTC);
      await saveStreak(planRes.streak);
      dailyCompletedNow = true;
    }
  }

  // Curated 3-game workout progression
  let nextCuratedGame = null;
  let nextCuratedSession = null;
  let curatedCompletedNow = false;
  if (curatedSession && Array.isArray(curatedSession.games)) {
    const nextIdx = (curatedSession.index || 0) + 1;
    if (nextIdx < curatedSession.games.length) {
      nextCuratedGame = curatedSession.games[nextIdx];
      nextCuratedSession = { ...curatedSession, index: nextIdx };
    } else {
      curatedCompletedNow = true;
    }
  }

  // Determine if this was part of the daily plan and if a next daily game exists
  const isDailyPlanGame = !curatedSession && (!!fromDailyPlan || (dailyPlan && dailyPlan.games && dailyPlan.games.includes(gameId)));
  let nextDailyGame = null;

  if (isDailyPlanGame && !fromLevelMap && dailyPlan && dailyPlan.games) {
    const currentIndex = dailyPlan.games.indexOf(gameId);
    if (currentIndex !== -1) {
      for (let i = 1; i < dailyPlan.games.length; i++) {
        const candidate = dailyPlan.games[(currentIndex + i) % dailyPlan.games.length];
        if (!dailyPlan.completed.includes(candidate)) {
          nextDailyGame = candidate;
          break;
        }
      }
    }
    if (!nextDailyGame) {
      nextDailyGame = dailyPlan.games.find(g => !dailyPlan.completed.includes(g)) || null;
    }
  }

  updateDailyBadge();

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
    fromLevelMap: !!fromLevelMap,
    fromDailyPlan: isDailyPlanGame,
    nextDailyGame,
    dailyCompletedNow,
    curatedSession,
    nextCuratedGame,
    nextCuratedSession,
    curatedCompletedNow
  });
}

export async function updateDailyBadge() {
  try {
    const todayUTC = getTodayUTC();
    const plan = await getDailyPlan(todayUTC);
    if (plan && plan.games) {
      const remaining = plan.games.length - (plan.completed ? plan.completed.length : 0);
      await syncAppBadge(remaining);
    } else {
      await syncAppBadge(5);
    }
  } catch (e) {}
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

  const dailyCompleteBadgeHtml = data.dailyCompletedNow
    ? `<div class="result-plan-complete-badge">${t('result.dailyComplete')}</div>`
    : (data.curatedCompletedNow
        ? `<div class="result-plan-complete-badge">${t('result.curatedComplete')}</div>`
        : '');

  const nextSequentialGame = data.nextCuratedGame || data.nextDailyGame;
  const nextDailyBtnHtml = nextSequentialGame
    ? `<button id="btn-result-next-daily" class="btn btn-primary btn-large btn-with-sub" type="button">
        <span class="btn-main-text">${t('result.nextDailyGame')} ▶</span>
        <span class="btn-sub-text">${t('games.names.' + nextSequentialGame)}</span>
      </button>`
    : '';

  const nextLevelBtnClass = nextSequentialGame ? 'btn btn-secondary btn-large' : 'btn btn-primary btn-large';
  const nextBtnHtml = data.newlyUnlockedLevel
    ? `<button id="btn-result-next" class="${nextLevelBtnClass}" type="button">${t('result.nextLevel')}</button>`
    : '';

  const hasPrimaryAbove = !!nextSequentialGame || !!data.newlyUnlockedLevel;
  const homeBtnClass = hasPrimaryAbove ? 'btn btn-secondary btn-large' : 'btn btn-primary btn-large';

  const secondaryActionHtml = data.fromLevelMap
    ? `<button id="btn-result-map" class="btn btn-secondary btn-large" type="button">${t('result.levelMap')}</button>`
    : `<button id="btn-result-home" class="${homeBtnClass}" type="button">${t('ui.homeBtn')}</button>`;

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
      ${dailyCompleteBadgeHtml}
      ${curatedCompleteBadgeHtml}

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
          <span class="stat-val text-warn">🔥 ${data.maxCombo || 0}x</span>
        </div>
        <div class="result-stat-box">
          <span class="stat-label">${t('result.rt')}</span>
          <span class="stat-val">${data.medianRtMs !== null ? `${Math.round(data.medianRtMs)} ${t('misc.ms')}` : '—'}</span>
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
        ${nextCuratedBtnHtml}
        ${nextDailyBtnHtml}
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

  // Ascending star animation with audio notes (tracked for cleanup on navigation)
  const starSlots = container.querySelectorAll('.star-slot');
  const earned = data.earnedStars || 0;
  const PENTATONIC_NOTES = [523.25, 659.25, 783.99];
  for (let i = 0; i < earned; i++) {
    const tid = setTimeout(() => {
      if (starSlots[i]) {
        starSlots[i].classList.add('star-popped');
        playTone(PENTATONIC_NOTES[i] || 440, 'sine', 0.18, 0.10);
      }
    }, 280 + i * 260);
    resultStarTimers.push(tid);
  }

  // Button listeners
  if (nextSequentialGame) {
    const nextDailyBtn = document.getElementById('btn-result-next-daily');
    if (nextDailyBtn) {
      nextDailyBtn.addEventListener('click', () => {
        if (data.nextCuratedGame && data.nextCuratedSession) {
          launchGame(data.nextCuratedGame, { curatedSession: data.nextCuratedSession });
        } else {
          launchGame(data.nextDailyGame, { fromDailyPlan: true });
        }
      });
    }
  }

  if (data.newlyUnlockedLevel) {
    const nextBtn = document.getElementById('btn-result-next');
    if (nextBtn) {
      nextBtn.addEventListener('click', () => {
        launchGame(data.gameId, { forcedLevel: data.newlyUnlockedLevel, fromLevelMap: data.fromLevelMap });
      });
    }
  }

  const againBtn = document.getElementById('btn-result-again');
  if (againBtn) {
    againBtn.addEventListener('click', () => {
      launchGame(data.gameId, {
        forcedLevel: data.level,
        fromLevelMap: data.fromLevelMap,
        fromDailyPlan: data.fromDailyPlan,
        curatedSession: data.curatedSession
      });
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

// ==========================================================================
// Cognitive Radar Chart, 28-Day Activity Heatmap & Achievement Badges
// ==========================================================================

const COGNITIVE_CLUSTERS = [
  { id: 'memory', key: 'categories.memory', radarKa: 'მეხსიერება', radarEn: 'Memory', games: ['memory', 'nback', 'memory_faces', 'spatial_path', 'ospan', 'simon'] },
  { id: 'attention', key: 'categories.attention', radarKa: 'ყურადღება', radarEn: 'Attention', games: ['attention', 'speed', 'visual_search', 'inhibition', 'mot', 'set_game'] },
  { id: 'flexibility', key: 'categories.flexibility', radarKa: 'მოქნილობა', radarEn: 'Flexibility', games: ['flexibility', 'divided', 'color_flow', 'prioritizer', 'tower', 'pasat'] },
  { id: 'logic', key: 'categories.logic', radarKa: 'ლოგიკა', radarEn: 'Logic', games: ['logic', 'math', 'estimation', 'spatial_folding', 'raven', 'codebreaker'] },
  { id: 'language', key: 'categories.language', radarKa: 'ენა / სივრცე', radarEn: 'Language / Spatial', games: ['language', 'spatial', 'word_chains', 'rhythm_tempo', 'syllogism', 'cube_net'] }
];

function generateRadarSVG(skills) {
  const skillMap = new Map(skills.map(s => [s.domain, s]));

  const domainScores = COGNITIVE_CLUSTERS.map(d => {
    let sum = 0;
    let count = 0;
    d.games.forEach(g => {
      const sk = skillMap.get(g);
      if (sk && (sk.played || 0) > 0) {
        sum += (sk.rating || 1000);
        count++;
      }
    });
    const rating = count > 0 ? Math.round(sum / count) : 1000;
    const label = isKa ? d.radarKa : d.radarEn;
    return { label, rating };
  });

  const cx = 170;
  const cy = 170;
  const maxR = 92;
  const N = domainScores.length;

  const gridFractions = [0.35, 0.7, 1.0];
  let gridPolygons = '';
  gridFractions.forEach(frac => {
    const pts = [];
    for (let i = 0; i < N; i++) {
      const angle = (i * 2 * Math.PI / N) - (Math.PI / 2);
      const x = cx + maxR * frac * Math.cos(angle);
      const y = cy + maxR * frac * Math.sin(angle);
      pts.push(`${x.toFixed(1)},${y.toFixed(1)}`);
    }
    gridPolygons += `<polygon points="${pts.join(' ')}" fill="none" stroke="var(--border-color)" stroke-width="1" stroke-dasharray="3,3" opacity="0.8"/>`;
  });

  let axisLines = '';
  let axisLabels = '';
  const dataPoints = [];

  domainScores.forEach((d, i) => {
    const angle = (i * 2 * Math.PI / N) - (Math.PI / 2);
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);

    const endX = cx + maxR * cos;
    const endY = cy + maxR * sin;
    axisLines += `<line x1="${cx}" y1="${cy}" x2="${endX.toFixed(1)}" y2="${endY.toFixed(1)}" stroke="var(--border-color)" stroke-width="1" opacity="0.7"/>`;

    const norm = Math.max(0.2, Math.min(1.0, (d.rating - 600) / 1000));
    const px = cx + maxR * norm * cos;
    const py = cy + maxR * norm * sin;
    dataPoints.push({ x: px, y: py });

    // Label position (pushed out by 24px)
    const lx = cx + (maxR + 24) * cos;
    const ly = cy + (maxR + 24) * sin;

    let anchor = 'middle';
    if (Math.abs(cos) >= 0.25) {
      anchor = cos > 0 ? 'start' : 'end';
    }

    axisLabels += `<text class="radar-axis-label" style="text-anchor:${anchor}" x="${lx.toFixed(1)}" y="${ly.toFixed(1)}">${d.label} (${d.rating})</text>`;
  });

  const dataPolyPoints = dataPoints.map(p => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
  const dataDots = dataPoints.map(p => `<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="4.5" fill="var(--accent)" stroke="var(--panel)" stroke-width="1.5"/>`).join('');

  return `
    <svg class="radar-svg" viewBox="-35 0 410 340" width="100%" height="100%">
      ${gridPolygons}
      ${axisLines}
      <polygon points="${dataPolyPoints}" fill="var(--accent-soft, rgba(10, 132, 255, 0.28))" stroke="var(--accent)" stroke-width="2.5" />
      ${dataDots}
      ${axisLabels}
    </svg>
  `;
}

function renderRadarCard(skills) {
  const card = document.createElement('div');
  card.className = 'card stats-radar-card';
  card.innerHTML = `
    <div class="radar-card-header">
      <div>
        <h3 class="radar-title">🕸️ ${t('stats.radarTitle')}</h3>
        <span class="heatmap-subtitle">${t('stats.radarSubtitle')}</span>
      </div>
    </div>
    <div class="radar-svg-container">
      ${generateRadarSVG(skills)}
    </div>
  `;
  return card;
}

function renderHeatmapCard(sessions) {
  const dayCountMap = new Map();
  sessions.forEach(s => {
    const raw = s.startedAt || s.endedAt || s.date || s.timestamp;
    let dateStr = null;
    if (typeof raw === 'string' && raw.length >= 10) {
      dateStr = raw.slice(0, 10);
    } else if (raw) {
      const parsed = new Date(raw);
      if (!Number.isNaN(parsed.getTime())) {
        dateStr = parsed.toISOString().slice(0, 10);
      }
    }
    if (dateStr) {
      dayCountMap.set(dateStr, (dayCountMap.get(dateStr) || 0) + 1);
    }
  });

  // Align grid to Monday..Sunday across 4 calendar weeks ending this Sunday
  const today = new Date();
  const todayStr = today.toISOString().slice(0, 10);
  const monIndex = (today.getUTCDay() + 6) % 7; // Mon=0 .. Sun=6
  const startOffset = 21 + monIndex; // Monday 3 weeks ago
  const startMs = Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate()) - startOffset * 86400000;

  const days = [];
  const todayStr = getTodayUTC();
  const todayDate = new Date(todayStr + 'T00:00:00Z');
  for (let i = 27; i >= 0; i--) {
    const d = new Date(todayDate.getTime() - i * 86400000);
    const dateStr = d.toISOString().slice(0, 10);
    const isFuture = dateStr > todayStr;
    const count = isFuture ? 0 : (dayCountMap.get(dateStr) || 0);
    days.push({ dateStr, count, isFuture });
  }

  // Align grid columns with Monday (0) .. Sunday (6)
  const firstDayDate = new Date(days[0].dateStr + 'T00:00:00Z');
  const leadingEmpty = (firstDayDate.getUTCDay() + 6) % 7;
  const trailingEmpty = (7 - ((leadingEmpty + days.length) % 7)) % 7;

  const isKa = getLang() === 'ka';
  const weekdays = isKa ? ['ორ', 'სა', 'ოთ', 'ხუ', 'პა', 'შა', 'კვ'] : ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'];

  const cellsHtml = [
    ...Array.from({ length: leadingEmpty }, () => '<div class="heatmap-cell empty" aria-hidden="true"></div>'),
    ...days.map(day => {
      let lvl = 'lvl-0';
      if (day.count >= 5) lvl = 'lvl-3';
      else if (day.count >= 3) lvl = 'lvl-2';
      else if (day.count >= 1) lvl = 'lvl-1';
      return `<div class="heatmap-cell ${lvl}" title="${day.dateStr}: ${day.count} ${t('stats.sessions')}"></div>`;
    }),
    ...Array.from({ length: trailingEmpty }, () => '<div class="heatmap-cell empty" aria-hidden="true"></div>')
  ].join('');

  const card = document.createElement('div');
  card.className = 'card stats-heatmap-card';
  card.innerHTML = `
    <div class="heatmap-header">
      <div>
        <h3 class="heatmap-title">📅 ${t('stats.heatmapTitle')}</h3>
        <span class="heatmap-subtitle">${t('stats.heatmapSubtitle')}</span>
      </div>
    </div>
    <div class="heatmap-weekdays">
      ${weekdays.map(w => `<span>${w}</span>`).join('')}
    </div>
    <div class="heatmap-grid">
      ${cellsHtml}
    </div>
  `;
  return card;
}

const BADGES_CONFIG = [
  { id: 'first_session', icon: '🎯', check: (s) => s.length >= 1 },
  { id: 'streak_3', icon: '🔥', check: (s, sk, str) => (str.longest || 0) >= 3 || (str.current || 0) >= 3 },
  { id: 'streak_7', icon: '⚡', check: (s, sk, str) => (str.longest || 0) >= 7 || (str.current || 0) >= 7 },
  { id: 'perfect', icon: '💎', check: (s) => s.some(sess => sess.correctRatio >= 1) },
  { id: 'versatile', icon: '🌟', check: (s, sk) => sk.filter(k => (k.played || 0) > 0).length >= 5 },
  { id: 'master', icon: '👑', check: (s, sk) => sk.some(k => (k.maxUnlockedLevel || 1) >= 5) },
  { id: 'grandmaster', icon: '🏆', check: (s, sk) => sk.some(k => (k.maxUnlockedLevel || 1) >= 10) },
  { id: 'athlete', icon: '🚀', check: (s) => s.length >= 20 }
];

function renderBadgesCard(sessions, skills, streak) {
  const card = document.createElement('div');
  card.className = 'card stats-badges-card';
  card.innerHTML = `
    <div class="badges-header">
      <h3 class="badges-title">🏅 ${t('stats.badgesTitle')}</h3>
      <span class="heatmap-subtitle">${t('stats.badgesSubtitle')}</span>
    </div>
    <div class="badges-grid">
      ${BADGES_CONFIG.map(b => {
        const unlocked = b.check(sessions, skills, streak);
        return `
          <div class="badge-item ${unlocked ? 'unlocked' : 'locked'}">
            <span class="badge-icon" aria-hidden="true">${b.icon}</span>
            <span class="badge-name">${t('badge.' + b.id + '.title')}</span>
            <span class="badge-desc">${t('badge.' + b.id + '.desc')}</span>
          </div>
        `;
      }).join('')}
    </div>
  `;
  return card;
}

// STATS VIEW
export async function renderStats() {
  const container = document.getElementById('stats-content');
  if (!container) return;
  container.innerHTML = `<div class="loading-box">${t('ui.loading')}</div>`;

  const [skills, sessions, streak] = await Promise.all([
    getSkills(),
    getAllSessions(),
    getStreak()
  ]);

  // Group sessions per domain in memory (avoids 30 separate IDB transactions)
  const sessionsByDomain = new Map();
  for (const sess of sessions) {
    if (!sessionsByDomain.has(sess.domain)) {
      sessionsByDomain.set(sess.domain, []);
    }
    sessionsByDomain.get(sess.domain).push(sess);
  }

  container.innerHTML = '';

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

  container.appendChild(renderRadarCard(skills));
  container.appendChild(renderHeatmapCard(sessions));
  container.appendChild(renderBadgesCard(sessions, skills, streak));

  // 2. 28-Day Activity Heatmap
  const heatmapCard = renderHeatmapCard(sessions);
  container.appendChild(heatmapCard);

  // 3. Achievement Badges
  const badgesCard = renderBadgesCard(sessions, skills, streak);
  container.appendChild(badgesCard);

  // Group all sessions by domain in memory (eliminates 30 N+1 IDB queries)
  const sessionsByDomain = new Map();
  for (const s of sessions) {
    if (!s || !s.domain) continue;
    if (!sessionsByDomain.has(s.domain)) {
      sessionsByDomain.set(s.domain, []);
    }
    sessionsByDomain.get(s.domain).push(s);
  }
  for (const list of sessionsByDomain.values()) {
    list.sort((a, b) => new Date(a.startedAt) - new Date(b.startedAt));
  }

  // Per-domain cards
  const domainsGrid = document.createElement('div');
  domainsGrid.className = 'stats-domains-grid';

  for (const sk of skills) {
    const allDomainSessions = sessionsByDomain.get(sk.domain) || [];
    const sessionHistory = allDomainSessions.slice(-20);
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
    launchGame(gameId, { forcedLevel: recLevel, fromLevelMap: true });
  });

  wrap.appendChild(headerCard);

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
    cell.setAttribute(
      'aria-label',
      `${t('result.level')} ${L}${isLocked ? ` (${t('levelMap.lockedLabel')})` : `, ${stars} ${t('result.stars')}`}`
    );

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
        launchGame(gameId, { forcedLevel: L, fromLevelMap: true });
      }
    });

    grid.appendChild(cell);
  }

  wrap.appendChild(grid);
  container.appendChild(wrap);
}

// ALL GAMES VIEW
let currentCatalogCategory = 'all';

export async function renderAllGames() {
  const container = document.getElementById('all-games-content');
  if (!container) return;
  container.innerHTML = '';

  const skills = await getSkills();
  const skillMap = new Map(skills.map(s => [s.domain, s]));

  const CATEGORY_CLUSTERS = [
    { id: 'all', key: 'categories.all', games: PLAYABLE_DOMAINS },
    ...COGNITIVE_CLUSTERS
  ];

  const filterBar = document.createElement('div');
  filterBar.className = 'catalog-filter-bar';
  filterBar.setAttribute('role', 'tablist');

  CATEGORY_CLUSTERS.forEach(cat => {
    const pill = document.createElement('button');
    pill.type = 'button';
    pill.className = `catalog-filter-pill ${cat.id === currentCatalogCategory ? 'active' : ''}`;
    pill.dataset.cat = cat.id;
    pill.setAttribute('role', 'tab');
    pill.setAttribute('aria-selected', cat.id === currentCatalogCategory ? 'true' : 'false');
    pill.textContent = `${t(cat.key)} (${cat.games.length})`;

    pill.addEventListener('click', () => {
      currentCatalogCategory = cat.id;
      filterBar.querySelectorAll('.catalog-filter-pill').forEach(p => {
        const isAct = p.dataset.cat === cat.id;
        p.classList.toggle('active', isAct);
        p.setAttribute('aria-selected', isAct ? 'true' : 'false');
      });
      pill.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
      applyFilter();
    });

    filterBar.appendChild(pill);
  });

  container.appendChild(filterBar);

  const list = document.createElement('div');
  list.className = 'all-games-list';

  PLAYABLE_DOMAINS.forEach(domain => {
    const sk = skillMap.get(domain) || { rating: 1000, bestScore: 0 };
    const card = document.createElement('div');
    card.className = 'card all-game-card';
    card.dataset.game = domain;
    card.style.cursor = 'pointer';

    card.innerHTML = `
      <div class="all-game-visual">
        ${getGameVisualSVG(domain, 64)}
      </div>
      <div class="all-game-info">
        <div class="all-game-top">
          <span class="all-game-domain">${t('domains.' + domain)}</span>
          ${(sk.played || 0) === 0 ? `<span class="badge badge-new">${t('ui.new')}</span>` : ''}
          <span class="all-game-rating-badge">★ ${sk.rating}</span>
        </div>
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

  function applyFilter() {
    const cluster = CATEGORY_CLUSTERS.find(c => c.id === currentCatalogCategory) || CATEGORY_CLUSTERS[0];
    const cards = list.querySelectorAll('.all-game-card');
    cards.forEach(card => {
      const gId = card.dataset.game;
      card.style.display = (cluster.id === 'all' || cluster.games.includes(gId)) ? 'flex' : 'none';
    });
  }

  applyFilter();
}

// SETTINGS VIEW
export async function renderSettings() {
  const container = document.getElementById('settings-content');
  if (!container) return;

  const profile = await getProfile();
  const currentLang = getLang();
  const currentTheme = getSavedTheme();
  const isSoundOn = profile.settings ? profile.settings.soundOn !== false : true;
  const isInstalled = isStandalone();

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
      <h3 class="settings-section-title">${t('settings.theme')}</h3>
      <div class="theme-grid">
        ${THEMES.map(th => {
          const isActive = th.id === currentTheme;
          const name = t('theme.' + th.id);
          return `
            <div class="theme-card ${isActive ? 'active' : ''}" data-theme-id="${th.id}" role="button" tabindex="0" aria-label="${name}" aria-pressed="${isActive}">
              <div class="theme-card-icon" aria-hidden="true">${th.icon}</div>
              <div class="theme-card-title">${name}</div>
              <div class="theme-swatches" aria-hidden="true">
                ${th.previewColors.map(c => `<span class="theme-swatch" style="background:${c}"></span>`).join('')}
              </div>
              ${isActive ? '<span class="theme-badge-active" aria-hidden="true">✓</span>' : ''}
            </div>
          `;
        }).join('')}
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
      <div class="settings-toggle-row">
        <div>
          <h3 class="settings-section-title">${t('settings.install')}</h3>
          <p class="settings-subtext">${isInstalled ? t('settings.installed') : t('settings.installDesc')}</p>
        </div>
        ${!isInstalled ? `
          <button type="button" class="btn btn-primary btn-sm" id="btn-settings-install">
            📲 ${t('pwa.installBtn')}
          </button>
        ` : `<span class="badge-installed text-ok">✓ ${t('settings.installed')}</span>`}
      </div>
    </div>

    <div class="settings-group card">
      <h3 class="settings-section-title">${t('settings.export')} / ${t('settings.import')}</h3>
      <div class="backup-actions">
        <button type="button" class="btn btn-secondary" id="btn-export-data">
          📥 ${t('settings.export')}
        </button>
        <label class="btn btn-secondary file-input-label" tabindex="0">
          📤 ${t('settings.import')}
          <input type="file" id="input-import-file" accept=".json" style="display:none">
        </label>
      </div>
      <div id="settings-msg" class="settings-feedback-msg" aria-live="polite"></div>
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

  // Theme switch handlers (click + keyboard activation)
  container.querySelectorAll('.theme-card').forEach(card => {
    const selectTheme = async () => {
      const thId = card.dataset.themeId;
      await applyTheme(thId, true);
      renderSettings();
    };
    card.addEventListener('click', selectTheme);
    card.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        selectTheme();
      }
    });
  });

  document.getElementById('btn-lang-ka').addEventListener('click', () => {
    setLang('ka');
  });
  document.getElementById('btn-lang-en').addEventListener('click', () => {
    setLang('en');
  });

  document.getElementById('chk-sound').addEventListener('change', async (e) => {
    const val = e.target.checked;
    setSoundEnabled(val);
    if (!profile.settings) profile.settings = {};
    profile.settings.soundOn = val;
    await saveProfile(profile);
    syncQuickControls(profile);
    renderSettings();
  });

  const btnSettingsInstall = document.getElementById('btn-settings-install');
  if (btnSettingsInstall) {
    btnSettingsInstall.addEventListener('click', () => {
      triggerInstall((msg) => showToast(msg));
    });
  }

  document.getElementById('btn-export-data').addEventListener('click', async () => {
    const data = await exportAllData();
    const jsonStr = JSON.stringify(data, null, 2);
    const blob = new Blob([jsonStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `gonis-backup-${getTodayUTC()}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  });

  const fileInput = document.getElementById('input-import-file');
  fileInput.addEventListener('change', async (e) => {
    const file = e.target.files && e.target.files[0];
    const msgEl = document.getElementById('settings-msg');
    if (!file) return;

    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      await importAllData(parsed);

      // Re-sync runtime state from imported profile
      const importedProfile = await getProfile();
      await syncSoundSetting();
      await applyTheme(importedProfile?.settings?.theme || 'system', false);
      syncQuickControls(importedProfile);
      const targetLang = importedProfile?.lang === 'en' ? 'en' : 'ka';
      if (targetLang !== getLang()) {
        setLang(targetLang);
      }

      if (msgEl) {
        msgEl.textContent = `✓ ${t('settings.importSuccess')}`;
        msgEl.className = 'settings-feedback-msg text-ok';
      }
      setTimeout(() => {
        renderSettings();
      }, 900);
    } catch (err) {
      if (msgEl) {
        msgEl.textContent = `✕ ${t('settings.importError')}`;
        msgEl.className = 'settings-feedback-msg text-danger';
      }
    } finally {
      e.target.value = '';
    }
  });

  document.getElementById('btn-reset-data').addEventListener('click', async () => {
    if (confirm(t('settings.resetConfirm'))) {
      await resetAllData();
      await syncSoundSetting();
      await applyTheme('system', false);
      setLang('ka');
      showView('view-home');
      renderHome();
    }
  });
}

// SETUP GLOBAL EVENT LISTENERS & MODALS
export function initUI() {
  document.documentElement.lang = getLang();
  syncSoundSetting();
  applyTheme(getSavedTheme(), false);

  if (window.matchMedia) {
    window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
      if (getSavedTheme() === 'system') {
        applyTheme('system', false);
      }
    });
  }

  document.querySelectorAll('[data-nav-back]').forEach(btn => {
    btn.addEventListener('click', () => {
      showView('view-home');
      renderHome();
    });
  });

  const abortBtn = document.getElementById('btn-game-abort');
  const abortModal = document.getElementById('modal-abort-confirm');
  const confirmAbortBtn = document.getElementById('btn-confirm-abort');
  const cancelAbortBtn = document.getElementById('btn-cancel-abort');

  if (abortBtn && abortModal) {
    setupBottomSheetDrag('.modal-dialog', abortModal, () => {
      abortModal.classList.remove('active');
    });

    abortBtn.addEventListener('click', () => {
      abortModal.classList.add('active');
    });

    if (cancelAbortBtn) {
      cancelAbortBtn.addEventListener('click', () => {
        abortModal.classList.remove('active');
      });
    }

    abortModal.addEventListener('click', (e) => {
      if (e.target === abortModal) abortModal.classList.remove('active');
    });

    if (confirmAbortBtn) {
      confirmAbortBtn.addEventListener('click', () => {
        abortModal.classList.remove('active');
        releaseScreenWakeLock();
        if (activeGameUnmount) {
          try { activeGameUnmount(); } catch (e) {}
          activeGameUnmount = null;
        }
        const ctx = currentGameContext;
        currentGameContext = null;
        if (ctx && ctx.fromLevelMap) {
          renderLevelMap(ctx.gameId);
        } else {
          showView('view-home');
          renderHome();
        }
      });
    }
  }

  const tutorialBtn = document.getElementById('btn-game-tutorial');
  if (tutorialBtn) {
    tutorialBtn.addEventListener('click', () => {
      if (currentGameContext && currentGameContext.gameId) {
        const { gameId, level, fromLevelMap, fromDailyPlan, curatedSession } = currentGameContext;
        releaseScreenWakeLock();
        if (activeGameUnmount) {
          try { activeGameUnmount(); } catch (e) {}
          activeGameUnmount = null;
        }
        openTutorial(gameId, () => {
          launchGame(gameId, { forcedLevel: level, fromLevelMap, fromDailyPlan, curatedSession });
        }, true);
      }
    });
  }

  const levelMapBack = document.getElementById('btn-level-map-back');
  if (levelMapBack) {
    levelMapBack.addEventListener('click', () => {
      showView('view-all-games');
      renderAllGames();
    });
  }

  document.querySelectorAll('#bottom-tab-bar .tab-item').forEach(btn => {
    btn.addEventListener('click', () => {
      const target = btn.dataset.view;
      if (currentViewId === target) {
        const activeViewEl = document.getElementById(target);
        if (activeViewEl) activeViewEl.scrollTo({ top: 0, behavior: 'smooth' });
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }
      showView(target);
      if (target === 'view-home') renderHome();
      else if (target === 'view-all-games') renderAllGames();
      else if (target === 'view-stats') renderStats();
      else if (target === 'view-settings') renderSettings();
    });
  });

  const quickSoundBtn = document.getElementById('btn-quick-sound');
  if (quickSoundBtn) {
    quickSoundBtn.addEventListener('click', async () => {
      const profile = await getProfile();
      if (!profile.settings) profile.settings = {};
      const cur = profile.settings.soundOn !== false;
      const next = !cur;
      profile.settings.soundOn = next;
      setSoundEnabled(next);
      await saveProfile(profile);
      syncQuickControls(profile);
      showToast(next ? t('settings.soundOn') : t('settings.soundOff'));
    });
  }

  const quickThemeBtn = document.getElementById('btn-quick-theme');
  if (quickThemeBtn) {
    quickThemeBtn.addEventListener('click', () => {
      cycleTheme();
    });
  }

  const quickLangBtn = document.getElementById('btn-quick-lang');
  if (quickLangBtn) {
    quickLangBtn.addEventListener('click', () => {
      const cur = getLang();
      setLang(cur === 'ka' ? 'en' : 'ka');
    });
  }

  // Langchange listener: immediately sync static labels, persist lang & re-render active view
  window.addEventListener('gonis:langchange', async () => {
    updateStaticLabels();
    const profile = await getProfile();
    if (profile && profile.lang !== getLang()) {
      profile.lang = getLang();
      await saveProfile(profile);
    }
    syncQuickControls(profile);

    const activeView = document.querySelector('.view.active');
    if (activeView) {
      if (activeView.id === 'view-home') renderHome();
      else if (activeView.id === 'view-stats') renderStats();
      else if (activeView.id === 'view-all-games') renderAllGames();
      else if (activeView.id === 'view-level-map' && currentLevelMapGame) renderLevelMap(currentLevelMapGame);
      else if (activeView.id === 'view-settings') renderSettings();
    }
  });

  const closeAllModals = () => {
    let closed = false;
    if (closeTutorialIfOpen()) {
      closed = true;
    }
    if (activeFitAbort) {
      try { activeFitAbort(); } catch (e) {}
      activeFitAbort = null;
      const fitOverlay = document.getElementById('modal-fit-overlay');
      const fitContent = document.getElementById('fit-modal-content');
      if (fitOverlay && fitOverlay.classList.contains('active')) {
        fitOverlay.classList.remove('active');
        if (fitContent) fitContent.innerHTML = '';
        closed = true;
      }
    }
    const modalList = [
      document.getElementById('modal-abort-confirm'),
      document.getElementById('modal-game-preview'),
      document.getElementById('modal-ios-install')
    ];
    modalList.forEach(m => {
      if (m && m.classList.contains('active')) {
        m.classList.remove('active');
        closed = true;
      }
    });
    return closed;
  };

  initPWA({
    onNavigateToView: (targetView) => {
      showView(targetView, false);
      if (targetView === 'view-home') renderHome();
      else if (targetView === 'view-all-games') renderAllGames();
      else if (targetView === 'view-stats') renderStats();
      else if (targetView === 'view-settings') renderSettings();
      else if (targetView === 'view-level-map' && currentLevelMapGame) renderLevelMap(currentLevelMapGame);
    },
    onEdgeBack: () => {
      if (closeAllModals()) return;
      if (currentViewId === 'view-level-map') {
        showView('view-all-games');
        renderAllGames();
      } else if (currentViewId === 'view-result' || currentViewId === 'view-stats' || currentViewId === 'view-all-games' || currentViewId === 'view-settings') {
        showView('view-home');
        renderHome();
      }
    },
    onNavigateView: (viewId) => {
      if (viewId === 'view-all-games') {
        showView('view-all-games', false);
        renderAllGames();
      } else if (viewId === 'view-stats') {
        showView('view-stats', false);
        renderStats();
      } else if (viewId === 'view-settings') {
        showView('view-settings', false);
        renderSettings();
      } else if (viewId === 'view-level-map' && currentLevelMapGame) {
        showView('view-level-map', false);
        renderLevelMap(currentLevelMapGame);
      } else {
        showView('view-home', false);
        renderHome();
      }
    },
    onInstallUnsupported: () => {
      showToast(t('pwa.installUnsupported'));
    },
    onShowAbortConfirm: () => {
      if (abortModal) abortModal.classList.add('active');
    },
    isGameActive: () => {
      return !!activeGameUnmount;
    },
    closeAllModals: () => {
      let closed = false;
      const fitModal = document.getElementById('modal-fit-overlay');
      if (fitModal && fitModal.classList.contains('active')) {
        if (activeFitAbort) {
          activeFitAbort();
          activeFitAbort = null;
        }
        const fitContent = document.getElementById('fit-modal-content');
        if (fitContent) fitContent.innerHTML = '';
        fitModal.classList.remove('active');
        closed = true;
      }

      const modalList = [
        document.getElementById('modal-abort-confirm'),
        document.getElementById('modal-game-preview'),
        document.getElementById('modal-game-tutorial'),
        document.getElementById('modal-ios-install')
      ];
      modalList.forEach(m => {
        if (m && m.classList.contains('active')) {
          m.classList.remove('active');
          closed = true;
        }
      });
      return closed;
    }
  });

  updateDailyBadge();
  updateStaticLabels();
}

function updateStaticLabels() {
  document.title = t('app.name');
  document.querySelectorAll('[data-i18n]').forEach(el => {
    const key = el.dataset.i18n;
    if (key) {
      el.textContent = t(key);
    }
  });
  document.querySelectorAll('[data-i18n-aria]').forEach(el => {
    const key = el.dataset.i18nAria;
    if (key) {
      const label = t(key);
      el.setAttribute('aria-label', label);
      if (el.hasAttribute('title')) {
        el.setAttribute('title', label);
      }
    }
  });
  document.querySelectorAll('[data-i18n-title]').forEach(el => {
    const key = el.dataset.i18nTitle;
    if (key) {
      el.setAttribute('title', t(key));
    }
  });
}
