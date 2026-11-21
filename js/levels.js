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
    { modes: ['arith'], terms: 5, choices: 4 },
    { modes: ['arith_neg'], terms: 4, choices: 4 },
    { modes: ['arith', 'geometric'], terms: 4, choices: 4 },
    { modes: ['arith', 'geometric'], terms: 5, choices: 4 },
    { modes: ['geometric', 'alternating'], terms: 4, choices: 5 },
    { modes: ['geometric', 'alternating'], terms: 5, choices: 5 },
    { modes: ['alternating', 'fibonacci'], terms: 5, choices: 5 },
    { modes: ['fibonacci', 'secondDiff'], terms: 5, choices: 5 },
    { modes: ['alternating', 'fibonacci', 'secondDiff'], terms: 6, choices: 5 },
    { modes: ['interleaved'], terms: 6, choices: 5, twist: 'logic.interleaved' },
    { modes: ['interleaved', 'powers'], terms: 6, choices: 5 },
    { modes: ['missingMiddle'], terms: 5, choices: 5, twist: 'logic.middle' },
    { modes: ['missingMiddle', 'interleaved', 'powers'], terms: 6, choices: 5 },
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
  ],

  visual_search: [
    { grid: 0, flankers: 4, congruent: true, limitMs: 1800 },
    { grid: 0, flankers: 4, congruent: true, limitMs: 1650 },
    { grid: 0, flankers: 4, congruent: true, limitMs: 1500 },
    { grid: 0, flankers: 4, congruent: false, incongruentRate: 0.5, limitMs: 1400 },
    { grid: 0, flankers: 4, congruent: false, incongruentRate: 0.5, limitMs: 1200 },
    { grid: 5, flankers: 12, congruent: false, limitMs: 1100 },
    { grid: 5, flankers: 16, congruent: false, limitMs: 1000 },
    { grid: 5, flankers: 20, congruent: false, limitMs: 900 },
    { grid: 7, flankers: 28, congruent: false, limitMs: 800 },
    { grid: 7, flankers: 36, congruent: false, limitMs: 700 },
    { grid: 7, flankers: 40, congruent: false, limitMs: 1400, flashOnly: true, twist: 'spotlight.flash' },
    { grid: 7, flankers: 40, congruent: false, limitMs: 1300, colorCued: true, twist: 'spotlight.color' },
    { grid: 7, flankers: 40, congruent: false, limitMs: 1300, invertedRule: true, twist: 'spotlight.inverted' },
    { grid: 7, flankers: 44, congruent: false, limitMs: 1200, moving: true },
    { grid: 9, flankers: 55, congruent: false, limitMs: 1200, directions8: true, twist: 'spotlight.crowd' }
  ],

  memory_faces: [
    { faceCount: 2, attributes: ['name'], studyMs: 5000, probeLimitMs: 4000 },
    { faceCount: 2, attributes: ['name'], studyMs: 5000, probeLimitMs: 3800 },
    { faceCount: 2, attributes: ['name'], studyMs: 4800, probeLimitMs: 3500 },
    { faceCount: 3, attributes: ['name'], studyMs: 4500, probeLimitMs: 3500 },
    { faceCount: 3, attributes: ['name'], studyMs: 4200, probeLimitMs: 3200 },
    { faceCount: 4, attributes: ['name', 'profession'], studyMs: 4000, probeLimitMs: 3000 },
    { faceCount: 4, attributes: ['name', 'profession'], studyMs: 3800, probeLimitMs: 2900 },
    { faceCount: 4, attributes: ['name', 'profession'], studyMs: 3600, probeLimitMs: 2800 },
    { faceCount: 5, attributes: ['name', 'profession', 'city'], studyMs: 5500, probeLimitMs: 2600 },
    { faceCount: 5, attributes: ['name', 'profession', 'city'], studyMs: 5500, probeLimitMs: 2500 },
    { faceCount: 5, attributes: ['name', 'profession'], studyMs: 5200, probeLimitMs: 2500, twins: true, twist: 'faces.twins' },
    { faceCount: 6, attributes: ['name', 'profession'], studyMs: 5500, probeLimitMs: 2500 },
    { faceCount: 5, attributes: ['name', 'profession'], studyMs: 5000, probeLimitMs: 2500, interference: true, twist: 'faces.interference' },
    { faceCount: 6, attributes: ['name', 'profession'], studyMs: 5500, probeLimitMs: 2000, reverseProbe: true },
    { faceCount: 6, attributes: ['name', 'profession', 'city'], studyMs: 5500, probeLimitMs: 1800, twist: 'faces.master' }
  ],

  inhibition: [
    { isiMs: 1200, noGoRate: 0.20, mode: 'color' },
    { isiMs: 1100, noGoRate: 0.20, mode: 'color' },
    { isiMs: 1000, noGoRate: 0.20, mode: 'color' },
    { isiMs: 900, noGoRate: 0.22, mode: 'color_lure' },
    { isiMs: 800, noGoRate: 0.22, mode: 'color_lure' },
    { isiMs: 700, noGoRate: 0.25, mode: 'shape' },
    { isiMs: 650, noGoRate: 0.25, mode: 'shape' },
    { isiMs: 600, noGoRate: 0.25, mode: 'shape' },
    { isiMs: 550, noGoRate: 0.25, mode: 'inner_pattern' },
    { isiMs: 480, noGoRate: 0.25, mode: 'inner_pattern' },
    { isiMs: 450, responseWindowMs: 1100, noGoRate: 0.25, mode: 'conditional', twist: 'inhibition.conditional' },
    { isiMs: 420, responseWindowMs: 1000, noGoRate: 0.28, mode: 'dual_lures' },
    { isiMs: 400, responseWindowMs: 950, noGoRate: 0.25, mode: 'stopsignal', stopSignalDelay: 180, twist: 'inhibition.stopsignal' },
    { isiMs: 360, responseWindowMs: 850, noGoRate: 0.30, mode: 'stopsignal', stopSignalDelay: 150 },
    { isiMs: 320, responseWindowMs: 780, noGoRate: 0.33, mode: 'blitz', twist: 'inhibition.blitz' }
  ],

  spatial_path: [
    { gridSize: 5, checkpoints: 0, stepBuffer: 6 },
    { gridSize: 5, checkpoints: 0, stepBuffer: 5 },
    { gridSize: 5, checkpoints: 0, stepBuffer: 5 },
    { gridSize: 6, checkpoints: 1, stepBuffer: 4 },
    { gridSize: 6, checkpoints: 1, stepBuffer: 4 },
    { gridSize: 7, checkpoints: 2, stepBuffer: 3 },
    { gridSize: 7, checkpoints: 2, stepBuffer: 3 },
    { gridSize: 7, checkpoints: 2, stepBuffer: 3 },
    { gridSize: 8, checkpoints: 3, stepBuffer: 2 },
    { gridSize: 8, checkpoints: 3, stepBuffer: 2 },
    { gridSize: 8, checkpoints: 2, stepBuffer: 3, fog: true, fogRadius: 1, twist: 'maze.fog' },
    { gridSize: 9, checkpoints: 3, stepBuffer: 3, laserGate: true },
    { gridSize: 8, checkpoints: 2, stepBuffer: 2, invisibleWalls: true, previewMs: 3000, twist: 'maze.invisible' },
    { gridSize: 9, checkpoints: 3, stepBuffer: 2, breadcrumb: true },
    { gridSize: 10, checkpoints: 4, stepBuffer: 1, chaser: true, twist: 'maze.master' }
  ],

  estimation: [
    { ratio: 2.0, flashMs: 900, sizeConfound: false, groups: 2 },
    { ratio: 1.8, flashMs: 820, sizeConfound: false, groups: 2 },
    { ratio: 1.6, flashMs: 750, sizeConfound: false, groups: 2 },
    { ratio: 1.6, flashMs: 650, sizeConfound: true, groups: 2 },
    { ratio: 1.5, flashMs: 600, sizeConfound: true, groups: 2 },
    { ratio: 1.33, flashMs: 550, equalArea: true, groups: 2 },
    { ratio: 1.30, flashMs: 520, equalArea: true, groups: 2 },
    { ratio: 1.25, flashMs: 480, equalArea: true, groups: 2 },
    { ratio: 1.20, flashMs: 450, clustered: true, groups: 2 },
    { ratio: 1.15, flashMs: 420, clustered: true, groups: 2 },
    { ratio: 1.12, flashMs: 400, tight: true, groups: 2, twist: 'estimation.tight' },
    { ratio: 1.10, flashMs: 350, rapid: true, groups: 2 },
    { ratio: 1.20, flashMs: 500, groups: 3, twist: 'estimation.triple' },
    { ratio: 1.15, flashMs: 400, groups: 3, sizeConfound: true },
    { ratio: 1.08, flashMs: 250, groups: 2, twist: 'estimation.flash' }
  ],

  word_chains: [
    { categoriesCount: 2, limitMs: 3500, vocabTier: 'concrete_common' },
    { categoriesCount: 2, limitMs: 3250, vocabTier: 'concrete_common' },
    { categoriesCount: 2, limitMs: 3000, vocabTier: 'concrete_common' },
    { categoriesCount: 2, limitMs: 2800, vocabTier: 'abstract' },
    { categoriesCount: 2, limitMs: 2600, vocabTier: 'abstract' },
    { categoriesCount: 3, limitMs: 2400, vocabTier: 'mixed' },
    { categoriesCount: 3, limitMs: 2250, vocabTier: 'mixed' },
    { categoriesCount: 3, limitMs: 2100, vocabTier: 'mixed' },
    { categoriesCount: 3, limitMs: 1900, vocabTier: 'advanced' },
    { categoriesCount: 3, limitMs: 1700, vocabTier: 'advanced' },
    { categoriesCount: 4, limitMs: 1800, vocabTier: 'mixed', twist: 'words.quad' },
    { categoriesCount: 4, limitMs: 1600, vocabTier: 'cross_category' },
    { categoriesCount: 3, limitMs: 1700, vocabTier: 'mixed', negationRule: true, twist: 'words.negation' },
    { categoriesCount: 4, limitMs: 1500, vocabTier: 'advanced' },
    { categoriesCount: 4, limitMs: 1300, vocabTier: 'blitz', twist: 'words.blitz' }
  ],

  color_flow: [
    { colorsCount: 2, gatesCount: 1, exitsCount: 2, speedMult: 1.0 },
    { colorsCount: 2, gatesCount: 1, exitsCount: 2, speedMult: 1.15 },
    { colorsCount: 2, gatesCount: 1, exitsCount: 2, speedMult: 1.25 },
    { colorsCount: 2, gatesCount: 2, exitsCount: 2, speedMult: 1.3 },
    { colorsCount: 2, gatesCount: 2, exitsCount: 2, speedMult: 1.45 },
    { colorsCount: 3, gatesCount: 3, exitsCount: 3, speedMult: 1.6 },
    { colorsCount: 3, gatesCount: 3, exitsCount: 3, speedMult: 1.7 },
    { colorsCount: 3, gatesCount: 3, exitsCount: 3, speedMult: 1.8 },
    { colorsCount: 3, gatesCount: 3, exitsCount: 3, speedMult: 2.0 },
    { colorsCount: 3, gatesCount: 3, exitsCount: 3, speedMult: 2.1 },
    { colorsCount: 3, gatesCount: 3, exitsCount: 3, speedMult: 1.8, dualTone: true, twist: 'flow.dual' },
    { colorsCount: 4, gatesCount: 3, exitsCount: 4, speedMult: 2.2 },
    { colorsCount: 3, gatesCount: 3, exitsCount: 3, speedMult: 2.4, surge: true, twist: 'flow.surge' },
    { colorsCount: 4, gatesCount: 3, exitsCount: 4, speedMult: 2.4, simultaneous: 2 },
    { colorsCount: 4, gatesCount: 3, exitsCount: 4, speedMult: 2.6, reverseGate: true, twist: 'flow.master' }
  ],

  rhythm_tempo: [
    { meter: '4/4', bpm: 80, windowMs: 90 },
    { meter: '4/4', bpm: 88, windowMs: 90 },
    { meter: '4/4', bpm: 95, windowMs: 85 },
    { meter: '4/4_subdiv', bpm: 100, windowMs: 75 },
    { meter: '4/4_subdiv', bpm: 115, windowMs: 75 },
    { meter: 'syncopation', bpm: 110, windowMs: 65 },
    { meter: 'syncopation', bpm: 118, windowMs: 65 },
    { meter: 'syncopation', bpm: 125, windowMs: 60 },
    { meter: 'swing', bpm: 120, windowMs: 55 },
    { meter: 'swing', bpm: 135, windowMs: 55 },
    { meter: 'polyrhythm_3_2', bpm: 100, windowMs: 50, twist: 'rhythm.polyrhythm' },
    { meter: '7/8', bpm: 120, windowMs: 48 },
    { meter: '4/4', bpm: 110, windowMs: 45, muteGapBars: 2, twist: 'rhythm.mute' },
    { meter: '4/4', bpm: 125, windowMs: 40, muteGapBars: 3 },
    { meter: 'accelerando', bpm: 100, bpmStart: 100, bpmEnd: 150, windowMs: 45, twist: 'rhythm.master' }
  ],

  spatial_folding: [
    { foldsCount: 1, foldTypes: ['horizontal'], holesCount: 1 },
    { foldsCount: 1, foldTypes: ['vertical'], holesCount: 1 },
    { foldsCount: 1, foldTypes: ['horizontal', 'vertical'], holesCount: 1 },
    { foldsCount: 2, foldTypes: ['ortho'], holesCount: 1 },
    { foldsCount: 2, foldTypes: ['ortho'], holesCount: 1 },
    { foldsCount: 2, foldTypes: ['ortho'], holesCount: 2 },
    { foldsCount: 2, foldTypes: ['ortho'], holesCount: 2 },
    { foldsCount: 2, foldTypes: ['ortho'], holesCount: 2 },
    { foldsCount: 2, foldTypes: ['diagonal'], holesCount: 1 },
    { foldsCount: 2, foldTypes: ['diagonal'], holesCount: 1 },
    { foldsCount: 2, foldTypes: ['diag_ortho'], holesCount: 1, twist: 'folding.diagonal' },
    { foldsCount: 3, foldTypes: ['ortho_3'], holesCount: 1 },
    { foldsCount: 2, foldTypes: ['ortho'], holesCount: 1, cornerCut: true, twist: 'folding.corner' },
    { foldsCount: 3, foldTypes: ['complex_3'], holesCount: 2 },
    { foldsCount: 3, foldTypes: ['complex_3'], holesCount: 2, shapedPunches: true, twist: 'folding.master' }
  ],

  prioritizer: [
    { gaugeCount: 2, fillVolatility: 'steady', penalty: 5, fillSpeed: 1.0 },
    { gaugeCount: 2, fillVolatility: 'steady', penalty: 8, fillSpeed: 1.2 },
    { gaugeCount: 2, fillVolatility: 'steady', penalty: 10, fillSpeed: 1.35 },
    { gaugeCount: 3, fillVolatility: 'steady', penalty: 12, fillSpeed: 1.2 },
    { gaugeCount: 3, fillVolatility: 'steady', penalty: 15, fillSpeed: 1.35 },
    { gaugeCount: 3, fillVolatility: 'surging', penalty: 18, fillSpeed: 1.4 },
    { gaugeCount: 3, fillVolatility: 'surging', penalty: 20, fillSpeed: 1.5 },
    { gaugeCount: 3, fillVolatility: 'surging', penalty: 22, fillSpeed: 1.6 },
    { gaugeCount: 4, fillVolatility: 'dynamic', penalty: 25, fillSpeed: 1.6 },
    { gaugeCount: 4, fillVolatility: 'dynamic', penalty: 28, fillSpeed: 1.7 },
    { gaugeCount: 4, fillVolatility: 'dynamic', penalty: 30, fillSpeed: 1.6, linked: true, twist: 'priority.linked' },
    { gaugeCount: 4, fillVolatility: 'double_surge', penalty: 35, fillSpeed: 1.8 },
    { gaugeCount: 4, fillVolatility: 'dynamic', penalty: 35, fillSpeed: 1.7, blackout: true, blackoutDurationMs: 2000, twist: 'priority.blackout' },
    { gaugeCount: 5, fillVolatility: 'surging_pairs', penalty: 40, fillSpeed: 1.8, linked: true },
    { gaugeCount: 5, fillVolatility: 'chaos', penalty: 50, fillSpeed: 2.0, instantGameOver: true, twist: 'priority.chaos' }
  ],

  tower: [
    { ballsCount: 3, minMoves: 2, allowUndo: true, preplan: false, blind: false, pegsCount: 3 },
    { ballsCount: 3, minMoves: 3, allowUndo: true, preplan: false, blind: false, pegsCount: 3 },
    { ballsCount: 3, minMoves: 4, allowUndo: true, preplan: false, blind: false, pegsCount: 3 },
    { ballsCount: 4, minMoves: 4, allowUndo: true, preplan: false, blind: false, pegsCount: 3 },
    { ballsCount: 4, minMoves: 5, allowUndo: true, preplan: false, blind: false, pegsCount: 3 },
    { ballsCount: 4, minMoves: 5, allowUndo: false, preplan: false, blind: false, pegsCount: 3 },
    { ballsCount: 4, minMoves: 6, allowUndo: false, preplan: false, blind: false, pegsCount: 3 },
    { ballsCount: 5, minMoves: 6, allowUndo: false, preplan: false, blind: false, pegsCount: 3 },
    { ballsCount: 5, minMoves: 7, allowUndo: false, preplan: false, blind: false, pegsCount: 3 },
    { ballsCount: 5, minMoves: 8, allowUndo: false, preplan: false, blind: false, pegsCount: 3 },
    { ballsCount: 4, minMoves: 5, allowUndo: false, preplan: true, blind: false, pegsCount: 3, twist: 'tower.preplan' },
    { ballsCount: 5, minMoves: 6, allowUndo: false, preplan: true, blind: false, pegsCount: 3 },
    { ballsCount: 5, minMoves: 7, allowUndo: false, preplan: false, blind: true, previewMs: 4000, pegsCount: 3, twist: 'tower.blind' },
    { ballsCount: 6, minMoves: 8, allowUndo: false, preplan: false, blind: true, previewMs: 3500, pegsCount: 4 },
    { ballsCount: 6, minMoves: 9, allowUndo: false, preplan: true, blind: true, previewMs: 3000, pegsCount: 4, limitMs: 45000, twist: 'tower.master' }
  ],

  raven: [
    { rulesCount: 1, ruleTypes: ['count'], choicesCount: 4, limitMs: 45000 },
    { rulesCount: 1, ruleTypes: ['rotation'], choicesCount: 4, limitMs: 45000 },
    { rulesCount: 1, ruleTypes: ['constant_row'], choicesCount: 6, limitMs: 45000 },
    { rulesCount: 2, ruleTypes: ['count', 'rotation'], choicesCount: 6, limitMs: 45000 },
    { rulesCount: 2, ruleTypes: ['shape', 'fill'], choicesCount: 6, limitMs: 40000 },
    { rulesCount: 2, ruleTypes: ['distribution_three', 'count'], choicesCount: 8, limitMs: 40000 },
    { rulesCount: 2, ruleTypes: ['rotation', 'distribution_three'], choicesCount: 8, limitMs: 35000, smartDistractors: true },
    { rulesCount: 3, ruleTypes: ['count', 'shape', 'rotation'], choicesCount: 8, limitMs: 35000 },
    { rulesCount: 3, ruleTypes: ['shape', 'fill', 'distribution_three'], choicesCount: 8, limitMs: 30000 },
    { rulesCount: 3, ruleTypes: ['rotation', 'fill', 'count'], choicesCount: 8, limitMs: 28000 },
    { rulesCount: 1, ruleTypes: ['xor_overlay'], choicesCount: 8, limitMs: 30000, twist: 'raven.xor' },
    { rulesCount: 2, ruleTypes: ['xor_overlay', 'rotation'], choicesCount: 8, limitMs: 26000 },
    { rulesCount: 3, ruleTypes: ['shape', 'fill', 'rotation'], choicesCount: 8, limitMs: 35000, missingCells: 2, twist: 'raven.dual' },
    { rulesCount: 4, ruleTypes: ['shape', 'fill', 'rotation', 'count'], choicesCount: 8, limitMs: 30000, missingCells: 2 },
    { rulesCount: 2, ruleTypes: ['xor_overlay', 'distribution_three'], choicesCount: 8, limitMs: 22000, missingCells: 2, twist: 'raven.master' }
  ],

  mot: [
    { ballsCount: 8, targetsCount: 2, speedMult: 1.0, trackSec: 6 },
    { ballsCount: 8, targetsCount: 3, speedMult: 1.0, trackSec: 6 },
    { ballsCount: 10, targetsCount: 3, speedMult: 1.1, trackSec: 6 },
    { ballsCount: 10, targetsCount: 4, speedMult: 1.2, trackSec: 6 },
    { ballsCount: 12, targetsCount: 4, speedMult: 1.35, trackSec: 7 },
    { ballsCount: 12, targetsCount: 4, speedMult: 1.5, trackSec: 8 },
    { ballsCount: 12, targetsCount: 5, speedMult: 1.5, trackSec: 8 },
    { ballsCount: 14, targetsCount: 5, speedMult: 1.6, trackSec: 8 },
    { ballsCount: 14, targetsCount: 5, speedMult: 1.8, trackSec: 8 },
    { ballsCount: 16, targetsCount: 5, speedMult: 1.9, trackSec: 9 },
    { ballsCount: 14, targetsCount: 5, speedMult: 1.7, trackSec: 8, occluders: true, twist: 'mot.occluder' },
    { ballsCount: 16, targetsCount: 6, speedMult: 1.8, trackSec: 9, occluders: true },
    { ballsCount: 14, targetsCount: 5, speedMult: 1.8, trackSec: 8, chaos: true, twist: 'mot.chaos' },
    { ballsCount: 18, targetsCount: 6, speedMult: 2.0, trackSec: 9, chaos: true, occluders: true },
    { ballsCount: 20, targetsCount: 7, speedMult: 2.2, trackSec: 10, chaos: true, occluders: true, twist: 'mot.master' }
  ],

  codebreaker: [
    { holesCount: 3, colorsCount: 4, maxTries: 8, allowDuplicates: false },
    { holesCount: 3, colorsCount: 5, maxTries: 8, allowDuplicates: false },
    { holesCount: 4, colorsCount: 5, maxTries: 9, allowDuplicates: false },
    { holesCount: 4, colorsCount: 6, maxTries: 9, allowDuplicates: false },
    { holesCount: 4, colorsCount: 6, maxTries: 8, allowDuplicates: true },
    { holesCount: 4, colorsCount: 6, maxTries: 7, allowDuplicates: true },
    { holesCount: 5, colorsCount: 6, maxTries: 9, allowDuplicates: false },
    { holesCount: 5, colorsCount: 7, maxTries: 9, allowDuplicates: true },
    { holesCount: 5, colorsCount: 7, maxTries: 8, allowDuplicates: true },
    { holesCount: 5, colorsCount: 8, maxTries: 8, allowDuplicates: true },
    { holesCount: 4, colorsCount: 6, maxTries: 8, allowDuplicates: true, allowBlank: true, twist: 'code.blank' },
    { holesCount: 5, colorsCount: 7, maxTries: 8, allowDuplicates: true, allowBlank: true },
    { holesCount: 4, colorsCount: 6, maxTries: 9, allowDuplicates: true, lyingClue: true, twist: 'code.lie' },
    { holesCount: 5, colorsCount: 7, maxTries: 9, allowDuplicates: true, lyingClue: true },
    { holesCount: 6, colorsCount: 8, maxTries: 9, allowDuplicates: true, limitMs: 90000, twist: 'code.master' }
  ],

  ospan: [
    { lettersCount: 2, mathType: 'simple_add_sub', limitPerItemMs: 5000 },
    { lettersCount: 3, mathType: 'simple_add_sub', limitPerItemMs: 5000 },
    { lettersCount: 3, mathType: 'mult_add', limitPerItemMs: 4500 },
    { lettersCount: 4, mathType: 'mult_add', limitPerItemMs: 4000 },
    { lettersCount: 4, mathType: 'mult_add', limitPerItemMs: 3000 },
    { lettersCount: 5, mathType: 'mult_add', limitPerItemMs: 3000 },
    { lettersCount: 5, mathType: 'two_step_div', limitPerItemMs: 2500 },
    { lettersCount: 6, mathType: 'two_step_div', limitPerItemMs: 2500 },
    { lettersCount: 6, mathType: 'two_step_div', limitPerItemMs: 2200 },
    { lettersCount: 7, mathType: 'two_step_div', limitPerItemMs: 2200 },
    { lettersCount: 4, mathType: 'symmetry', limitPerItemMs: 3000, spatialGrid: true, twist: 'ospan.symmetry' },
    { lettersCount: 5, mathType: 'symmetry', limitPerItemMs: 2500, spatialGrid: true },
    { lettersCount: 5, mathType: 'two_step_div', limitPerItemMs: 2500, backwardRecall: true, twist: 'ospan.backward' },
    { lettersCount: 6, mathType: 'two_step_div', limitPerItemMs: 2200, backwardRecall: true },
    { lettersCount: 7, mathType: 'mixed', limitPerItemMs: 2000, backwardRecall: true, twist: 'ospan.master' }
  ],

  syllogism: [
    { premisesCount: 2, itemsCount: 3, qType: 'extremum', mixedDir: false, limitMs: 15000 },
    { premisesCount: 2, itemsCount: 3, qType: 'extremum', mixedDir: true, limitMs: 15000 },
    { premisesCount: 3, itemsCount: 4, qType: 'extremum', mixedDir: true, limitMs: 15000 },
    { premisesCount: 3, itemsCount: 4, qType: 'binary_compare', mixedDir: true, limitMs: 14000 },
    { premisesCount: 3, itemsCount: 4, qType: 'binary_compare', shuffledPremises: true, limitMs: 13000 },
    { premisesCount: 4, itemsCount: 5, qType: 'binary_compare', shuffledPremises: true, limitMs: 13000 },
    { premisesCount: 4, itemsCount: 5, qType: 'binary_compare', withNegation: true, limitMs: 13000 },
    { premisesCount: 5, itemsCount: 6, qType: 'extremum', withNegation: true, limitMs: 12000 },
    { premisesCount: 5, itemsCount: 6, qType: 'binary_compare', context: 'names_age', limitMs: 12000 },
    { premisesCount: 4, itemsCount: 5, qType: 'middle', limitMs: 11000 },
    { premisesCount: 2, itemsCount: 3, qType: 'categorical', limitMs: 14000, twist: 'syllo.categorical' },
    { premisesCount: 3, itemsCount: 4, qType: 'categorical_nonsense', limitMs: 13000 },
    { premisesCount: 2, itemsCount: 3, qType: 'belief_bias', limitMs: 13000, twist: 'syllo.belief' },
    { premisesCount: 6, itemsCount: 7, qType: 'binary_compare', withNegation: true, limitMs: 10000 },
    { premisesCount: 6, itemsCount: 5, qType: '2d_dimensions', limitMs: 12000, twist: 'syllo.master' }
  ],

  set_game: [
    { attributesCount: 3, cardsCount: 6, limitMs: 25000, mode: 'find_one' },
    { attributesCount: 3, cardsCount: 8, limitMs: 25000, mode: 'find_one' },
    { attributesCount: 3, cardsCount: 9, limitMs: 22000, mode: 'find_one' },
    { attributesCount: 4, cardsCount: 6, limitMs: 25000, mode: 'find_one' },
    { attributesCount: 4, cardsCount: 9, limitMs: 22000, mode: 'find_one' },
    { attributesCount: 4, cardsCount: 9, limitMs: 18000, mode: 'find_one' },
    { attributesCount: 4, cardsCount: 12, limitMs: 20000, mode: 'find_one' },
    { attributesCount: 4, cardsCount: 12, limitMs: 15000, mode: 'find_one' },
    { attributesCount: 4, cardsCount: 12, limitMs: 15000, mode: 'find_one', guaranteedUnique: true },
    { attributesCount: 4, cardsCount: 15, limitMs: 15000, mode: 'find_one', guaranteedUnique: true },
    { attributesCount: 4, cardsCount: 9, limitMs: 18000, mode: 'count_all', twist: 'set.count' },
    { attributesCount: 4, cardsCount: 12, limitMs: 18000, mode: 'count_all' },
    { attributesCount: 5, cardsCount: 9, limitMs: 20000, mode: 'find_one', fifthAttribute: 'border', twist: 'set.hyper' },
    { attributesCount: 5, cardsCount: 12, limitMs: 18000, mode: 'find_one', fifthAttribute: 'border' },
    { attributesCount: 5, cardsCount: 15, limitMs: 20000, mode: 'find_two_disjoint', fifthAttribute: 'border', twist: 'set.master' }
  ],

  cube_net: [
    { type: 'net_to_cube', facePattern: 'colors', choicesCount: 3, limitMs: 30000 },
    { type: 'net_to_cube', facePattern: 'colors', choicesCount: 4, limitMs: 30000 },
    { type: 'net_to_cube', facePattern: 'symbols', choicesCount: 4, limitMs: 30000 },
    { type: 'net_to_cube', facePattern: 'symbols', choicesCount: 4, mirrorDistractor: true, limitMs: 28000 },
    { type: 'net_to_cube', facePattern: 'arrows', choicesCount: 4, limitMs: 28000 },
    { type: 'net_to_cube', facePattern: 'arrows', choicesCount: 4, limitMs: 25000 },
    { type: 'cube_to_net', facePattern: 'arrows', choicesCount: 4, limitMs: 28000 },
    { type: 'cube_to_net', facePattern: 'arrows', choicesCount: 4, limitMs: 25000 },
    { type: 'opposite_face', facePattern: 'symbols', choicesCount: 5, limitMs: 20000 },
    { type: 'mixed_net', facePattern: 'arrows', choicesCount: 4, limitMs: 20000 },
    { type: 'cube_rolling', facePattern: 'symbols', rollSteps: 2, choicesCount: 4, limitMs: 25000, twist: 'cube.rolling' },
    { type: 'cube_rolling', facePattern: 'arrows', rollSteps: 4, choicesCount: 4, limitMs: 25000 },
    { type: 'invalid_cube', facePattern: 'arrows', choicesCount: 4, limitMs: 25000, twist: 'cube.invalid' },
    { type: 'cube_rolling', facePattern: 'arrows', rollSteps: 5, oriented: true, choicesCount: 4, limitMs: 22000 },
    { type: 'cube_rolling', facePattern: 'arrows', rollSteps: 6, oriented: true, choicesCount: 4, limitMs: 15000, twist: 'cube.master' }
  ],

  pasat: [
    { intervalMs: 3000, maxDigit: 5, rule: 'sum_1back' },
    { intervalMs: 2800, maxDigit: 6, rule: 'sum_1back' },
    { intervalMs: 2600, maxDigit: 9, rule: 'sum_1back' },
    { intervalMs: 2400, maxDigit: 9, rule: 'sum_1back' },
    { intervalMs: 2200, maxDigit: 9, rule: 'sum_1back' },
    { intervalMs: 2000, maxDigit: 9, rule: 'sum_1back' },
    { intervalMs: 1900, maxDigit: 9, rule: 'sum_1back' },
    { intervalMs: 1800, maxDigit: 9, rule: 'sum_1back' },
    { intervalMs: 1700, maxDigit: 9, rule: 'sum_1back' },
    { intervalMs: 1600, maxDigit: 9, rule: 'sum_1back' },
    { intervalMs: 2200, maxDigit: 9, rule: 'abs_diff', twist: 'pasat.subtract' },
    { intervalMs: 1800, maxDigit: 9, rule: 'abs_diff' },
    { intervalMs: 2400, maxDigit: 9, rule: 'sum_2back', twist: 'pasat.twoback' },
    { intervalMs: 2000, maxDigit: 9, rule: 'sum_2back' },
    { intervalMs: 1800, maxDigit: 9, rule: 'color_cued_op', twist: 'pasat.master' }
  ],

  simon: [
    { padsCount: 4, seqLenMin: 3, seqLenMax: 4, toneStepMs: 800, mode: 'standard' },
    { padsCount: 4, seqLenMin: 4, seqLenMax: 5, toneStepMs: 750, mode: 'standard' },
    { padsCount: 4, seqLenMin: 5, seqLenMax: 6, toneStepMs: 700, mode: 'standard' },
    { padsCount: 6, seqLenMin: 5, seqLenMax: 6, toneStepMs: 700, mode: 'standard' },
    { padsCount: 6, seqLenMin: 6, seqLenMax: 7, toneStepMs: 650, mode: 'standard' },
    { padsCount: 6, seqLenMin: 6, seqLenMax: 7, toneStepMs: 550, mode: 'standard' },
    { padsCount: 6, seqLenMin: 7, seqLenMax: 8, toneStepMs: 550, mode: 'standard' },
    { padsCount: 8, seqLenMin: 7, seqLenMax: 8, toneStepMs: 500, mode: 'standard' },
    { padsCount: 8, seqLenMin: 8, seqLenMax: 9, toneStepMs: 500, mode: 'standard' },
    { padsCount: 8, seqLenMin: 9, seqLenMax: 10, toneStepMs: 450, mode: 'standard' },
    { padsCount: 6, seqLenMin: 5, seqLenMax: 6, toneStepMs: 600, mode: 'reverse', twist: 'simon.reverse' },
    { padsCount: 6, seqLenMin: 6, seqLenMax: 7, toneStepMs: 550, mode: 'reverse' },
    { padsCount: 6, seqLenMin: 5, seqLenMax: 6, toneStepMs: 650, mode: 'audio_only', twist: 'simon.audio' },
    { padsCount: 6, seqLenMin: 6, seqLenMax: 7, toneStepMs: 600, mode: 'audio_only' },
    { padsCount: 6, seqLenMin: 6, seqLenMax: 7, toneStepMs: 550, mode: 'audio_only_reverse', twist: 'simon.master' }
  ]
};

export function getLevelConfig(gameId, level) {
  const gameLevels = LEVELS[gameId];
  if (!gameLevels) {
    throw new Error(`Unknown gameId: "${gameId}"`);
  }
  const src = gameLevels[clampLevel(level) - 1];
  if (typeof structuredClone === 'function') {
    return structuredClone(src);
  }
  return JSON.parse(JSON.stringify(src));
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
  const score = Math.round(cr * (35 + 3 * L + sb));
  return Math.min(100, Math.max(0, score));
}
