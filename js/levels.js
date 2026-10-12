// Central level progression configuration for Goneba (15 levels per game)
// 3 tiers: Beginner (1-5), Advanced (6-10), Master (11-15)

export const MAX_LEVEL = 15;

export const TIERS = {
  beginner: [1, 5],
  advanced: [6, 10],
  master: [11, 15]
};

export function tierOf(level) {
  const l = clampLevel(level);
  if (l <= 5) return 'beginner';
  if (l <= 10) return 'advanced';
  return 'master';
}

export function clampLevel(l) {
  return Math.min(MAX_LEVEL, Math.max(1, Math.round(l || 1)));
}

export const LEVELS = {
  memory: [
    { grid: 3, targets: 3, flashMs: 1200, sequence: false },
    { grid: 3, targets: 3, flashMs: 1100, sequence: false },
    { grid: 3, targets: 4, flashMs: 1000, sequence: false },
    { grid: 4, targets: 4, flashMs: 1000, sequence: false },
    { grid: 4, targets: 5, flashMs: 900, sequence: false },
    { grid: 4, targets: 6, flashMs: 850, sequence: false },
    { grid: 5, targets: 6, flashMs: 800, sequence: false },
    { grid: 5, targets: 7, flashMs: 750, sequence: false },
    { grid: 5, targets: 8, flashMs: 700, sequence: false },
    { grid: 5, targets: 9, flashMs: 650, sequence: false },
    { grid: 6, targets: 9, flashMs: 650, sequence: false, twist: 'memory.grid6' },
    { grid: 6, targets: 10, flashMs: 600, sequence: false },
    { grid: 6, targets: 5, flashMs: 700, sequence: true, twist: 'memory.sequence' },
    { grid: 6, targets: 6, flashMs: 600, sequence: true },
    { grid: 6, targets: 7, flashMs: 500, sequence: true }
  ],

  attention: [
    { limitMs: 3000, congruentRatio: 0, shuffleButtons: false, meaningRuleRatio: 0, ring: false },
    { limitMs: 2850, congruentRatio: 0, shuffleButtons: false, meaningRuleRatio: 0, ring: false },
    { limitMs: 2700, congruentRatio: 0, shuffleButtons: false, meaningRuleRatio: 0, ring: false },
    { limitMs: 2550, congruentRatio: 0.25, shuffleButtons: false, meaningRuleRatio: 0, ring: false },
    { limitMs: 2400, congruentRatio: 0.25, shuffleButtons: false, meaningRuleRatio: 0, ring: false },
    { limitMs: 2250, congruentRatio: 0.25, shuffleButtons: true, meaningRuleRatio: 0, ring: false },
    { limitMs: 2100, congruentRatio: 0.25, shuffleButtons: true, meaningRuleRatio: 0, ring: false },
    { limitMs: 1950, congruentRatio: 0.25, shuffleButtons: true, meaningRuleRatio: 0, ring: false },
    { limitMs: 1800, congruentRatio: 0.25, shuffleButtons: true, meaningRuleRatio: 0, ring: false },
    { limitMs: 1700, congruentRatio: 0.25, shuffleButtons: true, meaningRuleRatio: 0, ring: false },
    { limitMs: 1700, congruentRatio: 0.25, shuffleButtons: true, meaningRuleRatio: 0.30, ring: false, twist: 'attention.meaning' },
    { limitMs: 1600, congruentRatio: 0.25, shuffleButtons: true, meaningRuleRatio: 0.35, ring: false },
    { limitMs: 1500, congruentRatio: 0.25, shuffleButtons: true, meaningRuleRatio: 0.40, ring: false },
    { limitMs: 1450, congruentRatio: 0.25, shuffleButtons: true, meaningRuleRatio: 0.40, ring: true, twist: 'attention.ring' },
    { limitMs: 1350, congruentRatio: 0.25, shuffleButtons: true, meaningRuleRatio: 0.45, ring: true }
  ],

  speed: [
    { radiusPx: 56, lifetimeMs: 2200, jitter: false, decoyRatio: 0, moveSpeed: 0 },
    { radiusPx: 54, lifetimeMs: 2050, jitter: false, decoyRatio: 0, moveSpeed: 0 },
    { radiusPx: 52, lifetimeMs: 1900, jitter: false, decoyRatio: 0, moveSpeed: 0 },
    { radiusPx: 50, lifetimeMs: 1750, jitter: false, decoyRatio: 0, moveSpeed: 0 },
    { radiusPx: 48, lifetimeMs: 1600, jitter: false, decoyRatio: 0, moveSpeed: 0 },
    { radiusPx: 46, lifetimeMs: 1450, jitter: true, decoyRatio: 0, moveSpeed: 0 },
    { radiusPx: 44, lifetimeMs: 1300, jitter: true, decoyRatio: 0, moveSpeed: 0 },
    { radiusPx: 42, lifetimeMs: 1150, jitter: true, decoyRatio: 0, moveSpeed: 0 },
    { radiusPx: 40, lifetimeMs: 1050, jitter: true, decoyRatio: 0, moveSpeed: 0 },
    { radiusPx: 38, lifetimeMs: 950, jitter: true, decoyRatio: 0, moveSpeed: 0 },
    { radiusPx: 38, lifetimeMs: 950, jitter: true, decoyRatio: 0.25, moveSpeed: 0, twist: 'speed.decoy' },
    { radiusPx: 36, lifetimeMs: 900, jitter: true, decoyRatio: 0.30, moveSpeed: 0 },
    { radiusPx: 36, lifetimeMs: 900, jitter: true, decoyRatio: 0.30, moveSpeed: 40, twist: 'speed.moving' },
    { radiusPx: 34, lifetimeMs: 850, jitter: true, decoyRatio: 0.33, moveSpeed: 60 },
    { radiusPx: 34, lifetimeMs: 800, jitter: true, decoyRatio: 0.35, moveSpeed: 80 }
  ],

  logic: [
    { modes: ['arith'], terms: 4, choices: 4 },
    { modes: ['arith'], terms: 4, choices: 4 },
    { modes: ['arith_neg'], terms: 4, choices: 4 },
    { modes: ['arith', 'geometric'], terms: 4, choices: 4 },
    { modes: ['arith', 'geometric'], terms: 5, choices: 4 },
    { modes: ['geometric', 'alternating'], terms: 5, choices: 5 },
    { modes: ['geometric', 'alternating'], terms: 5, choices: 5 },
    { modes: ['alternating', 'fibonacci', 'secondDiff'], terms: 5, choices: 5 },
    { modes: ['alternating', 'fibonacci', 'secondDiff'], terms: 5, choices: 5 },
    { modes: ['alternating', 'fibonacci', 'secondDiff'], terms: 5, choices: 5 },
    { modes: ['interleaved'], terms: 6, choices: 5, twist: 'logic.interleaved' },
    { modes: ['interleaved', 'powers'], terms: 6, choices: 5 },
    { modes: ['missingMiddle', 'interleaved', 'powers', 'alternating', 'fibonacci', 'secondDiff'], terms: 6, choices: 5, twist: 'logic.middle' },
    { modes: ['missingMiddle', 'interleaved', 'powers', 'alternating', 'fibonacci', 'secondDiff'], terms: 6, choices: 5 },
    { modes: ['missingMiddle', 'interleaved', 'powers', 'alternating', 'fibonacci', 'secondDiff'], terms: 6, choices: 5 }
  ],

  spatial: [
    { angles: [90, 180, 270], choices: 3, mirrorDistractors: 1, cells: 4, iso3d: false },
    { angles: [90, 180, 270], choices: 3, mirrorDistractors: 1, cells: 4, iso3d: false },
    { angles: [90, 180, 270], choices: 3, mirrorDistractors: 1, cells: 5, iso3d: false },
    { angles: [30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330], choices: 3, mirrorDistractors: 1, cells: 5, iso3d: false },
    { angles: [30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330], choices: 3, mirrorDistractors: 1, cells: 5, iso3d: false },
    { angles: [30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330], choices: 3, mirrorDistractors: 1, cells: 6, iso3d: false },
    { angles: [30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330], choices: 3, mirrorDistractors: 1, cells: 6, iso3d: false },
    { angles: [30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330], choices: 3, mirrorDistractors: 1, cells: 7, iso3d: false },
    { angles: [30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330], choices: 3, mirrorDistractors: 1, cells: 7, iso3d: false },
    { angles: [30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330], choices: 3, mirrorDistractors: 1, cells: 7, iso3d: false },
    { angles: [30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330], choices: 4, mirrorDistractors: 2, cells: 7, iso3d: false, twist: 'spatial.four' },
    { angles: [30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330], choices: 4, mirrorDistractors: 2, cells: 7, iso3d: false },
    { angles: [90, 180, 270], choices: 4, mirrorDistractors: 2, cells: 4, iso3d: true, twist: 'spatial.iso3d' },
    { angles: [90, 180, 270], choices: 4, mirrorDistractors: 2, cells: 5, iso3d: true },
    { angles: [90, 180, 270], choices: 4, mirrorDistractors: 2, cells: 6, iso3d: true }
  ],

  flexibility: [
    { limitMs: 3500, choices: 2, rules: ['shape', 'color'], switchProb: 0.30, cued: true },
    { limitMs: 3300, choices: 2, rules: ['shape', 'color'], switchProb: 0.30, cued: true },
    { limitMs: 3100, choices: 2, rules: ['shape', 'color'], switchProb: 0.30, cued: true },
    { limitMs: 2900, choices: 4, rules: ['shape', 'color'], switchProb: 0.35, cued: true },
    { limitMs: 2700, choices: 4, rules: ['shape', 'color'], switchProb: 0.35, cued: true },
    { limitMs: 2550, choices: 4, rules: ['shape', 'color'], switchProb: 0.50, cued: true },
    { limitMs: 2390, choices: 4, rules: ['shape', 'color'], switchProb: 0.50, cued: true },
    { limitMs: 2230, choices: 4, rules: ['shape', 'color'], switchProb: 0.50, cued: true },
    { limitMs: 2070, choices: 4, rules: ['shape', 'color'], switchProb: 0.50, cued: true },
    { limitMs: 1900, choices: 4, rules: ['shape', 'color'], switchProb: 0.50, cued: true },
    { limitMs: 1900, choices: 4, rules: ['shape', 'color', 'count'], switchProb: 0.50, cued: true, twist: 'flex.count' },
    { limitMs: 1800, choices: 4, rules: ['shape', 'color', 'count'], switchProb: 0.50, cued: true },
    { limitMs: 1700, choices: 4, rules: ['shape', 'color', 'count'], switchProb: 0.50, cued: true },
    { limitMs: 1700, choices: 4, rules: ['shape', 'color', 'count'], switchProb: 0.50, cued: false, twist: 'flex.uncued' },
    { limitMs: 1600, choices: 4, rules: ['shape', 'color', 'count'], switchProb: 0.50, cued: false }
  ],

  math: [
    { limitMs: 4500, ops: ['add_sub_2d'], diffMin: 5, diffMax: 15 },
    { limitMs: 4250, ops: ['add_sub_2d'], diffMin: 5, diffMax: 12 },
    { limitMs: 4000, ops: ['mult_add_60'], diffMin: 4, diffMax: 10 },
    { limitMs: 3750, ops: ['mult_add_60'], diffMin: 4, diffMax: 10 },
    { limitMs: 3500, ops: ['mult_add_60'], diffMin: 3, diffMax: 8 },
    { limitMs: 3250, ops: ['div_lin_comb'], diffMin: 3, diffMax: 8 },
    { limitMs: 3000, ops: ['div_lin_comb'], diffMin: 2, diffMax: 6 },
    { limitMs: 2800, ops: ['distributive'], diffMin: 2, diffMax: 6 },
    { limitMs: 2600, ops: ['distributive'], diffMin: 1, diffMax: 5 },
    { limitMs: 2400, ops: ['distributive'], diffMin: 1, diffMax: 4 },
    { limitMs: 2400, ops: ['three_step'], diffMin: 1, diffMax: 4, twist: 'math.multi' },
    { limitMs: 2300, ops: ['three_step'], diffMin: 1, diffMax: 3 },
    { limitMs: 2300, ops: ['fractions_pct_powers'], diffMin: 0, diffMax: 3, twist: 'math.fractions' },
    { limitMs: 2200, ops: ['fractions_pct_powers'], diffMin: 0, diffMax: 3 },
    { limitMs: 2100, ops: ['fractions_pct_powers'], diffMin: 0, diffMax: 3 }
  ],

  nback: [
    { n: 1, showMs: 1400, lureRatio: 0, dual: false },
    { n: 1, showMs: 1350, lureRatio: 0, dual: false },
    { n: 1, showMs: 1300, lureRatio: 0, dual: false },
    { n: 2, showMs: 1350, lureRatio: 0.10, dual: false },
    { n: 2, showMs: 1300, lureRatio: 0.10, dual: false },
    { n: 2, showMs: 1250, lureRatio: 0.10, dual: false },
    { n: 2, showMs: 1200, lureRatio: 0.10, dual: false },
    { n: 3, showMs: 1300, lureRatio: 0.10, dual: false },
    { n: 3, showMs: 1250, lureRatio: 0.10, dual: false },
    { n: 3, showMs: 1200, lureRatio: 0.10, dual: false },
    { n: 3, showMs: 1100, lureRatio: 0.20, dual: false, twist: 'nback.lures' },
    { n: 3, showMs: 1000, lureRatio: 0.20, dual: false },
    { n: 4, showMs: 1200, lureRatio: 0.15, dual: false, twist: 'nback.four' },
    { n: 4, showMs: 1100, lureRatio: 0.15, dual: false },
    { n: 3, showMs: 1500, lureRatio: 0.10, dual: true, twist: 'nback.dual' }
  ],

  divided: [
    { speed: 1.26, intervalMs: 4540, switches: 1, stations: 2, simultaneous: false },
    { speed: 1.42, intervalMs: 4280, switches: 1, stations: 2, simultaneous: false },
    { speed: 1.58, intervalMs: 4020, switches: 1, stations: 2, simultaneous: false },
    { speed: 1.74, intervalMs: 3760, switches: 1, stations: 2, simultaneous: false },
    { speed: 1.90, intervalMs: 3500, switches: 1, stations: 2, simultaneous: false },
    { speed: 2.06, intervalMs: 3240, switches: 2, stations: 3, simultaneous: false, twist: 'rail.three' },
    { speed: 2.22, intervalMs: 3000, switches: 2, stations: 3, simultaneous: false },
    { speed: 2.38, intervalMs: 2800, switches: 2, stations: 3, simultaneous: false },
    { speed: 2.54, intervalMs: 2600, switches: 2, stations: 3, simultaneous: false },
    { speed: 2.70, intervalMs: 2400, switches: 2, stations: 3, simultaneous: false },
    { speed: 2.80, intervalMs: 2300, switches: 3, stations: 4, simultaneous: false, twist: 'rail.four' },
    { speed: 2.90, intervalMs: 2200, switches: 3, stations: 4, simultaneous: false },
    { speed: 2.90, intervalMs: 2600, switches: 3, stations: 4, simultaneous: true, twist: 'rail.double' },
    { speed: 3.00, intervalMs: 2500, switches: 3, stations: 4, simultaneous: true },
    { speed: 3.10, intervalMs: 2400, switches: 3, stations: 4, simultaneous: true }
  ],

  language: [
    { lengthMin: 2, lengthMax: 4, limitMs: 8000, decoyLetters: 0, allowReveal: true },
    { lengthMin: 2, lengthMax: 4, limitMs: 7600, decoyLetters: 0, allowReveal: true },
    { lengthMin: 2, lengthMax: 4, limitMs: 7200, decoyLetters: 0, allowReveal: true },
    { lengthMin: 4, lengthMax: 5, limitMs: 6800, decoyLetters: 0, allowReveal: true },
    { lengthMin: 4, lengthMax: 5, limitMs: 6400, decoyLetters: 0, allowReveal: true },
    { lengthMin: 5, lengthMax: 6, limitMs: 6200, decoyLetters: 0, allowReveal: true },
    { lengthMin: 5, lengthMax: 6, limitMs: 6000, decoyLetters: 0, allowReveal: true },
    { lengthMin: 5, lengthMax: 6, limitMs: 5800, decoyLetters: 0, allowReveal: true },
    { lengthMin: 6, lengthMax: 8, limitMs: 5600, decoyLetters: 0, allowReveal: true },
    { lengthMin: 6, lengthMax: 8, limitMs: 5400, decoyLetters: 0, allowReveal: true },
    { lengthMin: 8, lengthMax: 9, limitMs: 6000, decoyLetters: 0, allowReveal: true, twist: 'anagram.long' },
    { lengthMin: 8, lengthMax: 10, limitMs: 6000, decoyLetters: 1, allowReveal: true, twist: 'anagram.decoy' },
    { lengthMin: 8, lengthMax: 10, limitMs: 5800, decoyLetters: 1, allowReveal: true },
    { lengthMin: 8, lengthMax: 10, limitMs: 5600, decoyLetters: 1, allowReveal: true },
    { lengthMin: 9, lengthMax: 12, limitMs: 5500, decoyLetters: 1, allowReveal: false, twist: 'anagram.noreveal' }
  ]
};

export function getLevelConfig(gameId, level) {
  const gameLevels = LEVELS[gameId];
  if (!gameLevels) {
    throw new Error(`Unknown gameId: "${gameId}"`);
  }
  return { ...gameLevels[clampLevel(level) - 1] };
}

export function starsFor(correctRatio) {
  const r = correctRatio || 0;
  if (r >= 0.95) return 3;
  if (r >= 0.80) return 2;
  if (r >= 0.60) return 1;
  return 0;
}

export function computeScore(correctRatio, level, speedBonus = 0) {
  const cr = Math.min(1, Math.max(0, correctRatio || 0));
  if (cr === 0) return 0;
  const L = clampLevel(level);
  const sb = Math.min(20, Math.max(0, Math.round(speedBonus || 0)));
  const score = Math.round(cr * (35 + 3 * L) + sb);
  return Math.min(100, Math.max(0, score));
}
