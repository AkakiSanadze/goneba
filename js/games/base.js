// Base contract, WebAudio feedback, Haptics, FX, shared helpers and countdown
import { getProfile } from '../db.js';

let audioCtx = null;
let soundEnabled = true;

export async function syncSoundSetting() {
  try {
    const profile = await getProfile();
    if (profile && profile.settings) {
      soundEnabled = profile.settings.soundOn !== false;
    }
  } catch (e) {}
}

export function setSoundEnabled(enabled) {
  soundEnabled = !!enabled;
}

export function isSoundEnabled() {
  return soundEnabled;
}

function getAudioContext() {
  if (!audioCtx && typeof window !== 'undefined') {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (AudioContextClass) {
      audioCtx = new AudioContextClass();
    }
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function prefersReducedMotion() {
  return typeof window !== 'undefined' &&
    window.matchMedia &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

// Pentatonic scale frequencies for melodic positive progression
const PENTATONIC = [
  523.25, // C5
  587.33, // D5
  659.25, // E5
  783.99, // G5
  880.00, // A5
  1046.50, // C6
  1174.66, // D6
  1318.51  // E6
];

export function playTone(freq = 440, typeOrDuration = 'sine', duration = 0.1, gainVal = 0.08, delaySec = 0) {
  if (!soundEnabled) return;
  let type = 'sine';
  let dur = duration;
  if (typeof typeOrDuration === 'number') {
    dur = typeOrDuration;
    type = 'sine';
  } else if (typeof typeOrDuration === 'string') {
    type = typeOrDuration;
  }
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    const startTime = ctx.currentTime + Math.max(0, delaySec);
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, startTime);

    gain.gain.setValueAtTime(gainVal, startTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + dur);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(startTime);
    osc.stop(startTime + dur);
  } catch (e) {}
}

// Musical ascending chime that climbs the pentatonic scale with combo (clamps at top instead of wrapping down)
export function playCorrect(combo = 1) {
  if (!soundEnabled) return;
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const baseIdx = Math.min(PENTATONIC.length - 2, Math.max(0, combo - 1));
    const note1 = PENTATONIC[baseIdx];
    const note2 = PENTATONIC[Math.min(PENTATONIC.length - 1, baseIdx + 1)];

    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const gain1 = ctx.createGain();
    const gain2 = ctx.createGain();

    osc1.type = 'triangle';
    osc2.type = 'sine';

    osc1.frequency.setValueAtTime(note1, now);
    osc2.frequency.setValueAtTime(note2, now + 0.07);

    gain1.gain.setValueAtTime(0.08, now);
    gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.18);

    gain2.gain.setValueAtTime(0.09, now + 0.07);
    gain2.gain.exponentialRampToValueAtTime(0.001, now + 0.28);

    osc1.connect(gain1);
    gain1.connect(ctx.destination);
    osc2.connect(gain2);
    gain2.connect(ctx.destination);

    osc1.start(now);
    osc1.stop(now + 0.18);
    osc2.start(now + 0.07);
    osc2.stop(now + 0.28);
  } catch (e) {}
}

// Soft wooden marimba descending tone (educational, non-punishing)
export function playWrong() {
  if (!soundEnabled) return;
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(260, now);
    osc.frequency.exponentialRampToValueAtTime(170, now + 0.18);

    gain.gain.setValueAtTime(0.09, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + 0.18);
  } catch (e) {}
}

export function playComboMilestone(multiplier = 2) {
  if (!soundEnabled) return;
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const chords = {
      2: [523.25, 659.25, 783.99],           // C Major
      3: [587.33, 739.99, 880.00],           // D Major
      4: [659.25, 830.61, 987.77, 1318.51]   // E Major arpeggio
    };
    const notes = chords[multiplier] || chords[2];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + idx * 0.04);
      gain.gain.setValueAtTime(0.07, now + idx * 0.04);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.04 + 0.22);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.04);
      osc.stop(now + idx * 0.04 + 0.22);
    });
  } catch (e) {}
}

export function playCountdownTick() {
  playTone(520, 'sine', 0.06, 0.05);
}

export function playCountdownGo() {
  playTone(880, 'triangle', 0.14, 0.08);
}

// WebAudio timeline scheduled completion arpeggio (no leaking setTimeouts)
export function playComplete() {
  if (!soundEnabled) return;
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    const notes = [523.25, 659.25, 783.99, 1046.50, 1318.51];
    notes.forEach((freq, idx) => {
      playTone(freq, 'triangle', 0.18, 0.07, idx * 0.065);
    });
  } catch (e) {}
}

// Haptic feedback via Vibration API
export function triggerHaptic(type = 'light') {
  if (typeof navigator === 'undefined' || !navigator.vibrate) return;
  try {
    if (type === 'tap' || type === 'light') {
      navigator.vibrate(10);
    } else if (type === 'medium') {
      navigator.vibrate(24);
    } else if (type === 'heavy') {
      navigator.vibrate(40);
    } else if (type === 'warning') {
      navigator.vibrate([15, 30, 15]);
    } else if (type === 'error') {
      navigator.vibrate([20, 40, 20]);
    } else if (type === 'success') {
      navigator.vibrate([12, 28, 22]);
    }
  } catch (e) {}
}

// Unbiased Fisher-Yates shuffle (returns new array)
export function shuffleArray(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

// Median calculation helper (permits 0ms optimal latencies, excludes NaN/Infinity/negative)
export function calculateMedian(numbers) {
  const valid = numbers.filter(n => typeof n === 'number' && Number.isFinite(n) && n >= 0);
  if (!valid.length) return null;
  valid.sort((a, b) => a - b);
  const mid = Math.floor(valid.length / 2);
  if (valid.length % 2 === 1) {
    return Math.round(valid[mid]);
  }
  return Math.round((valid[mid - 1] + valid[mid]) / 2);
}

// Dual-layer Arcade Score & Combo tracker
export class ScoreTracker {
  constructor(basePerTrial = 100) {
    this.score = 0;
    this.combo = 0;
    this.maxCombo = 0;
    this.basePerTrial = basePerTrial;
  }

  getMultiplier() {
    if (this.combo >= 8) return 4;
    if (this.combo >= 5) return 3;
    if (this.combo >= 3) return 2;
    return 1;
  }

  registerHit(reactionTimeMs = 0, timeLimitMs = 3000) {
    const prevMult = this.getMultiplier();
    this.combo++;
    if (this.combo > this.maxCombo) {
      this.maxCombo = this.combo;
    }
    const mult = this.getMultiplier();

    // Time bonus: up to +50% of basePerTrial for fast reactions (including 0ms)
    let timeBonus = 0;
    if (typeof reactionTimeMs === 'number' && Number.isFinite(reactionTimeMs) && reactionTimeMs >= 0 && timeLimitMs > 0) {
      const speedRatio = Math.max(0, Math.min(1, 1 - (reactionTimeMs / timeLimitMs)));
      timeBonus = Math.round(speedRatio * this.basePerTrial * 0.5);
    }

    const earned = Math.round((this.basePerTrial + timeBonus) * mult);
    this.score += earned;
    return {
      earned,
      score: this.score,
      combo: this.combo,
      multiplier: mult,
      milestoneReached: mult > prevMult
    };
  }

  registerMiss() {
    this.combo = 0;
    return {
      earned: 0,
      score: this.score,
      combo: 0,
      multiplier: 1,
      milestoneReached: false
    };
  }

  addSuccess(reactionTimeMs = 0, timeLimitMs = 3000) {
    const res = this.registerHit(reactionTimeMs, timeLimitMs);
    return res.earned;
  }

  addFailure() {
    this.registerMiss();
    return 0;
  }

  add(isSuccess, reactionTimeMs = 0, timeLimitMs = 3000) {
    if (isSuccess) return this.addSuccess(reactionTimeMs, timeLimitMs);
    return this.addFailure();
  }

  addTrial(isSuccess, reactionTimeMs = 0, timeLimitMs = 3000) {
    return this.add(isSuccess, reactionTimeMs, timeLimitMs);
  }
}

// Floating Score Pop-up effect
export function showFloatingScore(anchorEl, text, isBonus = false) {
  if (!anchorEl || !anchorEl.isConnected) return;
  const popup = document.createElement('div');
  popup.className = `floating-score-popup ${isBonus ? 'bonus-pop' : ''}`;
  popup.textContent = text;

  const rect = anchorEl.getBoundingClientRect();
  if (rect.width === 0 && rect.height === 0) return;

  popup.style.left = `${rect.left + rect.width / 2}px`;
  popup.style.top = `${rect.top + rect.height / 3}px`;

  document.body.appendChild(popup);
  setTimeout(() => {
    if (popup.parentNode) popup.remove();
  }, 850);
}

const shakeTimers = new WeakMap();

// Subtle Screen Shake on mistake or big hit
export function triggerScreenShake(container) {
  if (!container || prefersReducedMotion()) return;
  const prevTimer = shakeTimers.get(container);
  if (prevTimer) clearTimeout(prevTimer);

  container.classList.remove('shake-fx');
  void container.offsetWidth;
  container.classList.add('shake-fx');
  const tid = setTimeout(() => {
    container.classList.remove('shake-fx');
    shakeTimers.delete(container);
  }, 350);
  shakeTimers.set(container, tid);
}

// Confetti burst for combos and completion
export function triggerConfetti(parent = document.body, count = 22) {
  if (!parent || prefersReducedMotion()) return;
  const container = document.createElement('div');
  container.className = 'confetti-container';

  const colors = ['#0a84ff', '#32d74b', '#ffd60a', '#ff9f0a', '#bf5af2', '#64d2ff'];
  for (let i = 0; i < count; i++) {
    const bit = document.createElement('div');
    bit.className = 'confetti-bit';
    bit.style.backgroundColor = colors[Math.floor(Math.random() * colors.length)];
    bit.style.left = `${20 + Math.random() * 60}%`;
    bit.style.top = `${10 + Math.random() * 20}%`;
    bit.style.setProperty('--dx', `${(Math.random() - 0.5) * 220}px`);
    bit.style.setProperty('--dy', `${60 + Math.random() * 200}px`);
    bit.style.setProperty('--rot', `${(Math.random() - 0.5) * 720}deg`);
    bit.style.animationDelay = `${Math.random() * 120}ms`;
    container.appendChild(bit);
  }

  parent.appendChild(container);
  setTimeout(() => {
    if (container.parentNode) container.remove();
  }, 1200);
}

// 3-2-1 Countdown overlay with proper pop-in animation replay on every step
export function runCountdown(parent, onReady, isCancelled) {
  const overlay = document.createElement('div');
  overlay.className = 'game-countdown-overlay';
  overlay.setAttribute('role', 'alert');
  overlay.setAttribute('aria-live', 'assertive');

  const numberEl = document.createElement('div');
  numberEl.className = 'countdown-number';
  overlay.appendChild(numberEl);
  parent.appendChild(overlay);

  const steps = ['3', '2', '1'];
  let stepIdx = 0;
  let stepTimer = null;

  function next() {
    if (isCancelled && isCancelled()) {
      overlay.remove();
      return;
    }
    if (stepIdx < steps.length) {
      numberEl.classList.remove('countdown-number');
      void numberEl.offsetWidth;
      numberEl.textContent = steps[stepIdx];
      numberEl.classList.add('countdown-number');
      playCountdownTick();
      stepIdx++;
      stepTimer = setTimeout(next, 700);
    } else {
      playCountdownGo();
      overlay.remove();
      if (!isCancelled || !isCancelled()) {
        onReady();
      }
    }
  }

  next();

  return () => {
    if (stepTimer) clearTimeout(stepTimer);
    overlay.remove();
  };
}
