// IndexedDB wrapper for „გონების სავარჯიშო“ (Mind Gym)
// DB: "gonis", Version: 1

const DB_NAME = 'gonis';
const DB_VERSION = 1;

export const DOMAINS = [
  'memory', 'attention', 'speed', 'logic', 'spatial',
  'flexibility', 'math', 'nback', 'divided', 'language',
  'visual_search', 'memory_faces', 'inhibition', 'spatial_path', 'estimation',
  'word_chains', 'color_flow', 'rhythm_tempo', 'spatial_folding', 'prioritizer',
  'tower', 'raven', 'mot', 'codebreaker', 'ospan',
  'syllogism', 'set_game', 'cube_net', 'pasat', 'simon'
];

export const PLAYABLE_DOMAINS = DOMAINS;

let dbInstance = null;

export function openDB() {
  if (dbInstance) return Promise.resolve(dbInstance);

  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = (e) => {
      const db = e.target.result;

      if (!db.objectStoreNames.contains('profile')) {
        db.createObjectStore('profile', { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains('skills')) {
        db.createObjectStore('skills', { keyPath: 'domain' });
      }
      if (!db.objectStoreNames.contains('sessions')) {
        const sessionStore = db.createObjectStore('sessions', { keyPath: 'id', autoIncrement: true });
        sessionStore.createIndex('domain', 'domain', { unique: false });
        sessionStore.createIndex('startedAt', 'startedAt', { unique: false });
      }
      if (!db.objectStoreNames.contains('streak')) {
        db.createObjectStore('streak', { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains('dailyPlan')) {
        db.createObjectStore('dailyPlan', { keyPath: 'dayUTC' });
      }
    };

    request.onsuccess = async (e) => {
      dbInstance = e.target.result;
      try {
        await seedDefaults(dbInstance);
        resolve(dbInstance);
      } catch (err) {
        reject(err);
      }
    };

    request.onerror = (e) => {
      reject(e.target.error);
    };
  });
}

async function seedDefaults(db) {
  // Ensure default profile
  const profile = await getRecord(db, 'profile', 'local');
  if (!profile) {
    await putRecord(db, 'profile', {
      id: 'local',
      createdAt: new Date().toISOString(),
      lang: 'ka',
      fitDone: false,
      seenTwists: [],
      settings: {
        reduceMotionAuto: true,
        soundOn: true,
        theme: 'system'
      }
    });
  }

  // Ensure default skills in a single batch read + write transaction
  const existingSkills = await getAllRecords(db, 'skills');
  const existingDomains = new Set(existingSkills.map(s => s.domain));
  const missingDomains = DOMAINS.filter(d => !existingDomains.has(d));
  if (missingDomains.length > 0) {
    await new Promise((resolve, reject) => {
      const tx = db.transaction('skills', 'readwrite');
      const store = tx.objectStore('skills');
      for (const domain of missingDomains) {
        store.put({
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
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error || new Error('seedDefaults transaction aborted'));
    });
  }

  // Ensure default streak
  const streak = await getRecord(db, 'streak', 'local');
  if (!streak) {
    await putRecord(db, 'streak', {
      id: 'local',
      current: 0,
      longest: 0,
      freezesLeft: 1,
      lastDayUTC: null,
      freezeEarnedAt: null,
      daysCompletedTotal: 0
    });
  }
}

function getRecord(db, storeName, key) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readonly');
    const store = tx.objectStore(storeName);
    const req = store.get(key);
    req.onsuccess = () => resolve(req.result || null);
    req.onerror = () => reject(req.error);
  });
}

function putRecord(db, storeName, value) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    const store = tx.objectStore(storeName);
    const req = store.put(value);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function getAllRecords(db, storeName) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readonly');
    const store = tx.objectStore(storeName);
    const req = store.getAll();
    req.onsuccess = () => resolve(req.result || []);
    req.onerror = () => reject(req.error);
  });
}

function clearStore(db, storeName) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    const store = tx.objectStore(storeName);
    const req = store.clear();
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}

export function migrateSkill(skill) {
  if (!skill) return { skill, changed: false };
  let changed = false;
  // If maxUnlockedLevel is missing, or was mistakenly set to 2 without playing level 1:
  if (skill.maxUnlockedLevel === undefined || (!skill.played && skill.maxUnlockedLevel === 2 && (!skill.levelStars || !skill.levelStars[1]))) {
    skill.maxUnlockedLevel = 1;
    changed = true;
  }
  if (!skill.levelStars) {
    skill.levelStars = {};
    changed = true;
  }
  return { skill, changed };
}

// Profile API
export async function getProfile() {
  const db = await openDB();
  const profile = await getRecord(db, 'profile', 'local');
  if (profile && !profile.seenTwists) {
    profile.seenTwists = [];
    await putRecord(db, 'profile', profile);
  }
  return profile;
}

export async function saveProfile(profile) {
  const db = await openDB();
  profile.id = 'local';
  return putRecord(db, 'profile', profile);
}

// Skills API
export async function getSkills() {
  const db = await openDB();
  const skills = await getAllRecords(db, 'skills');
  for (const skill of skills) {
    const { changed } = migrateSkill(skill);
    if (changed) {
      await putRecord(db, 'skills', skill);
    }
  }
  return skills;
}

export async function getSkill(domain) {
  const db = await openDB();
  const skill = await getRecord(db, 'skills', domain);
  if (skill) {
    const { changed } = migrateSkill(skill);
    if (changed) {
      await putRecord(db, 'skills', skill);
    }
  }
  return skill;
}

export async function saveSkill(skill) {
  const db = await openDB();
  return putRecord(db, 'skills', skill);
}

// Sessions API
export async function addSession(session) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('sessions', 'readwrite');
    const store = tx.objectStore('sessions');
    const req = store.add(session);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function getSessions(domain = null, limit = 20) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('sessions', 'readonly');
    const store = tx.objectStore('sessions');
    let req;

    if (domain) {
      const index = store.index('domain');
      req = index.getAll(domain);
    } else {
      req = store.getAll();
    }

    req.onsuccess = () => {
      let results = req.result || [];
      // Sort newest first
      results.sort((a, b) => new Date(b.startedAt) - new Date(a.startedAt));
      if (limit > 0) {
        results = results.slice(0, limit);
      }
      resolve(results);
    };
    req.onerror = () => reject(req.error);
  });
}

export async function getAllSessions() {
  const db = await openDB();
  return getAllRecords(db, 'sessions');
}

// Streak API
export async function getStreak() {
  const db = await openDB();
  return getRecord(db, 'streak', 'local');
}

export async function saveStreak(streak) {
  const db = await openDB();
  streak.id = 'local';
  return putRecord(db, 'streak', streak);
}

// Daily Plan API
export async function getDailyPlan(dayUTC) {
  const db = await openDB();
  return getRecord(db, 'dailyPlan', dayUTC);
}

export async function saveDailyPlan(plan) {
  const db = await openDB();
  return putRecord(db, 'dailyPlan', plan);
}

// Export / Import / Reset
export async function exportAllData() {
  const db = await openDB();
  const profile = await getRecord(db, 'profile', 'local');
  const skills = await getAllRecords(db, 'skills');
  const sessions = await getAllRecords(db, 'sessions');
  const streak = await getRecord(db, 'streak', 'local');
  const dailyPlans = await getAllRecords(db, 'dailyPlan');

  return {
    version: 1,
    exportedAt: new Date().toISOString(),
    data: {
      profile,
      skills,
      sessions,
      streak,
      dailyPlans
    }
  };
}

function isPlainObject(val) {
  return val !== null && typeof val === 'object' && !Array.isArray(val);
}

export async function importAllData(payload) {
  if (!isPlainObject(payload) || !isPlainObject(payload.data)) {
    throw new Error('Invalid backup file');
  }

  const { profile, skills, sessions, streak, dailyPlans } = payload.data;

  if (profile !== undefined && profile !== null && !isPlainObject(profile)) {
    throw new Error('Invalid backup file: profile');
  }
  if (skills !== undefined && (!Array.isArray(skills) || skills.some(sk => !isPlainObject(sk) || typeof sk.domain !== 'string' || !sk.domain))) {
    throw new Error('Invalid backup file: skills');
  }
  if (sessions !== undefined && (!Array.isArray(sessions) || sessions.some(s => !isPlainObject(s)))) {
    throw new Error('Invalid backup file: sessions');
  }
  if (streak !== undefined && streak !== null && !isPlainObject(streak)) {
    throw new Error('Invalid backup file: streak');
  }
  if (dailyPlans !== undefined && (!Array.isArray(dailyPlans) || dailyPlans.some(dp => !isPlainObject(dp) || typeof dp.dayUTC !== 'string' || !dp.dayUTC))) {
    throw new Error('Invalid backup file: dailyPlans');
  }

  const db = await openDB();

  // Clear current stores only after full validation passes
  await clearStore(db, 'profile');
  await clearStore(db, 'skills');
  await clearStore(db, 'sessions');
  await clearStore(db, 'streak');
  await clearStore(db, 'dailyPlan');

  // Restore profile
  if (profile) {
    await putRecord(db, 'profile', profile);
  }
  // Restore skills
  if (Array.isArray(skills)) {
    for (const sk of skills) {
      await putRecord(db, 'skills', sk);
    }
  }
  // Restore sessions
  if (Array.isArray(sessions)) {
    for (const sess of sessions) {
      await putRecord(db, 'sessions', sess);
    }
  }
  // Restore streak
  if (streak) {
    await putRecord(db, 'streak', streak);
  }
  // Restore daily plans
  if (Array.isArray(dailyPlans)) {
    for (const dp of dailyPlans) {
      await putRecord(db, 'dailyPlan', dp);
    }
  }

  // Ensure defaults if any missing
  await seedDefaults(db);
}

export async function resetAllData() {
  const db = await openDB();
  await clearStore(db, 'profile');
  await clearStore(db, 'skills');
  await clearStore(db, 'sessions');
  await clearStore(db, 'streak');
  await clearStore(db, 'dailyPlan');
  await seedDefaults(db);
}
