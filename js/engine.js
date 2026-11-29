// Rating engine, item difficulty, daily session planner and streak logic
// Elo + Glicko-lite, UTC-based dates

import { DOMAINS, PLAYABLE_DOMAINS } from './db.js';
export { DOMAINS, PLAYABLE_DOMAINS };

export function getTodayUTC() {
  return new Date().toISOString().slice(0, 10);
}

export function daysBetweenUTC(dateStrA, dateStrB) {
  if (!dateStrA || !dateStrB) return 0;
  const dA = new Date(dateStrA + 'T00:00:00Z').getTime();
  const dB = new Date(dateStrB + 'T00:00:00Z').getTime();
  return Math.round((dB - dA) / (1000 * 60 * 60 * 24));
}

export function getPreviousDayUTC(dateStr) {
  const d = new Date(dateStr + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
}

// Ri = 940 + L * 40
export function getItemRating(level) {
  const L = Math.min(15, Math.max(1, Math.round(level)));
  return 940 + L * 40;
}

// E = 1 / (1 + 10^((Ri - R)/400))
export function expectedScore(rating, level) {
  const Ri = getItemRating(level);
  const exponent = (Ri - rating) / 400;
  return 1 / (1 + Math.pow(10, exponent));
}

// Level selection: prioritize player's max unlocked level (progression-based).
// Brand new games start at Level 1, and scale up as user unlocks higher levels.
export function selectLevel(skill) {
  if (!skill) return 1;
  if (!skill.played || skill.played === 0) {
    return 1;
  }
  const maxLvl = skill.maxUnlockedLevel || 1;
  return Math.min(15, Math.max(1, maxLvl));
}

// Rating update: R' = R + K * (A - E) with K = 24
// rd' = clamp(rd - 8 * (1 - |A - E|), 45, 350)
export function updateRating(R, rd, level, correctRatio) {
  const A = Math.min(1, Math.max(0, correctRatio));
  const E = expectedScore(R, level);
  const K = 24;

  const rawDelta = K * (A - E);
  const newR = Math.round(R + rawDelta);
  const deltaR = newR - R;

  const absDiff = Math.abs(A - E);
  const newRd = Math.round(Math.min(350, Math.max(45, rd - 8 * (1 - absDiff))));

  return {
    newRating: newR,
    newRd,
    deltaR,
    expectedScore: E
  };
}

// Inactivity deviation growth: rd + 6 per full UTC day of inactivity
// Returns true if skill was modified and needs persistence.
export function applyInactivityDecay(skill, nowUTC = getTodayUTC()) {
  if (!skill) return false;
  const lastCheck = skill.lastInactivityCheckUTC || (skill.lastPlayedAt ? skill.lastPlayedAt.slice(0, 10) : null);
  let changed = false;

  if (lastCheck) {
    const elapsedDays = daysBetweenUTC(lastCheck, nowUTC);
    if (elapsedDays > 0) {
      const addedRd = elapsedDays * 6;
      const nextRd = Math.min(350, (skill.rd || 200) + addedRd);
      if (nextRd !== skill.rd) {
        skill.rd = nextRd;
        changed = true;
      }
    }
  }

  if (skill.lastInactivityCheckUTC !== nowUTC) {
    skill.lastInactivityCheckUTC = nowUTC;
    changed = true;
  }

  return changed;
}

// Simple deterministic hash for seed = dayUTC
function hashDayString(str) {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = ((hash << 5) - hash) + str.charCodeAt(i);
    hash |= 0;
  }
  return Math.abs(hash);
}

// Daily session planner:
// 5 games/day: two from lowest-rated domains, two moderate/developing, one rotating (or 1 unplayed if available);
// deterministic per UTC day (seed = dayUTC).
export function generateDailyPlan(skillsList, dayUTC = getTodayUTC()) {
  const domainsPool = (PLAYABLE_DOMAINS && PLAYABLE_DOMAINS.length > 0) ? PLAYABLE_DOMAINS : DOMAINS;
  const map = new Map();
  for (const domain of domainsPool) {
    map.set(domain, { domain, rating: 1000, played: 0 });
  }
  for (const sk of skillsList) {
    if (map.has(sk.domain)) {
      map.set(sk.domain, sk);
    }
  }

  const allSkills = Array.from(map.values());
  const unplayed = allSkills.filter(s => !s.played || s.played === 0).sort((a, b) => a.domain.localeCompare(b.domain));
  const played = allSkills.filter(s => s.played > 0).sort((a, b) => {
    if (a.rating !== b.rating) return a.rating - b.rating;
    return a.domain.localeCompare(b.domain);
  });

  const hash = hashDayString(dayUTC);
  const selectedGames = [];

  // If there are unplayed domains, pick exactly 1 unplayed domain deterministically
  let unplayedPick = null;
  if (unplayed.length > 0) {
    const unplayedIndex = hash % unplayed.length;
    unplayedPick = unplayed[unplayedIndex].domain;
  }

  if (played.length >= 4) {
    const lowest1 = played[0].domain;
    const lowest2 = played[1].domain;
    const mod1 = played[2].domain;
    const mod2 = played[3].domain;
    selectedGames.push(lowest1, lowest2, mod1, mod2);

    if (unplayedPick) {
      selectedGames.push(unplayedPick);
    } else {
      // All games have been played at least once: pick 5th rotating slot from remaining
      const remaining = played.slice(4).map(s => s.domain);
      const rotatingIndex = remaining.length > 0 ? (hash % remaining.length) : 0;
      const rotating = remaining.length > 0 ? remaining[rotatingIndex] : played[0].domain;
      selectedGames.push(rotating);
    }
  } else {
    // Brand new user with fewer than 4 played games
    for (const p of played) {
      selectedGames.push(p.domain);
    }
    if (unplayedPick && !selectedGames.includes(unplayedPick)) {
      selectedGames.push(unplayedPick);
    }
    let offset = 1;
    while (selectedGames.length < 5 && selectedGames.length < domainsPool.length) {
      const candidate = unplayed[(hash + offset) % unplayed.length].domain;
      if (!selectedGames.includes(candidate)) {
        selectedGames.push(candidate);
      }
      offset++;
    }
  }

  const games = Array.from(new Set(selectedGames)).slice(0, 5);

  return {
    dayUTC,
    games,
    completed: []
  };
}

// Streak Maintenance & Freeze logic
// Freeze: if user misses a day and freezesLeft > 0, auto-consume freeze on open and keep streak
// freezesLeft regenerates up to max 2, +1 per 7 completed days.
export function checkAndApplyStreakFreeze(streak, todayUTC = getTodayUTC()) {
  let updated = false;
  let freezeConsumed = false;

  if (!streak.lastDayUTC) {
    return { streak, freezeConsumed, updated };
  }

  const diff = daysBetweenUTC(streak.lastDayUTC, todayUTC);
  const yesterday = getPreviousDayUTC(todayUTC);

  if (diff <= 1) {
    // 0: completed today, 1: completed yesterday. Streak is safe!
    return { streak, freezeConsumed, updated };
  }

  const missedDays = diff - 1;

  if (streak.freezesLeft && streak.freezesLeft >= missedDays) {
    streak.freezesLeft -= missedDays;
    streak.lastDayUTC = yesterday; // Rescued by freeze
    freezeConsumed = true;
    updated = true;
  } else {
    // Streak expired
    if (streak.current > 0) {
      streak.current = 0;
      updated = true;
    }
  }

  return { streak, freezeConsumed, updated };
}

// Record completion of the full daily plan
export function recordPlanCompletion(streak, todayUTC = getTodayUTC()) {
  const yesterday = getPreviousDayUTC(todayUTC);

  if (streak.lastDayUTC === todayUTC) {
    return { streak, alreadyCounted: true, freezeEarned: false };
  }

  if (streak.lastDayUTC === yesterday) {
    streak.current = (streak.current || 0) + 1;
  } else {
    streak.current = 1;
  }

  streak.lastDayUTC = todayUTC;
  streak.longest = Math.max(streak.longest || 0, streak.current);

  streak.daysCompletedTotal = (streak.daysCompletedTotal || 0) + 1;
  let freezeEarned = false;

  if (streak.daysCompletedTotal % 7 === 0 && (streak.freezesLeft || 0) < 2) {
    streak.freezesLeft = Math.min(2, (streak.freezesLeft || 0) + 1);
    streak.freezeEarnedAt = todayUTC;
    freezeEarned = true;
  }

  return { streak, alreadyCounted: false, freezeEarned };
}
