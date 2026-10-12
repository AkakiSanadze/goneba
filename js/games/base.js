// Base contract, WebAudio feedback and shared countdown helper
import { t } from '../i18n.js';
import { getProfile } from '../db.js';

let audioCtx = null;
let soundEnabled = true;

// Check profile sound settings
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

export function playTone(freq = 440, type = 'sine', duration = 0.1, gainVal = 0.08) {
  if (!soundEnabled) return;
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime);

    gain.gain.setValueAtTime(gainVal, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start();
    osc.stop(ctx.currentTime + duration);
  } catch (e) {}
}

export function playCorrect() {
  if (!soundEnabled) return;
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    
    // Two ascending pleasant chime notes
    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const gain = ctx.createGain();

    osc1.type = 'triangle';
    osc2.type = 'sine';

    osc1.frequency.setValueAtTime(587.33, now); // D5
    osc2.frequency.setValueAtTime(880.00, now + 0.08); // A5

    gain.gain.setValueAtTime(0.07, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);

    osc1.connect(gain);
    osc2.connect(gain);
    gain.connect(ctx.destination);

    osc1.start(now);
    osc1.stop(now + 0.09);
    osc2.start(now + 0.08);
    osc2.stop(now + 0.22);
  } catch (e) {}
}

export function playWrong() {
  if (!soundEnabled) return;
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(240, now);
    osc.frequency.linearRampToValueAtTime(160, now + 0.16);

    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + 0.16);
  } catch (e) {}
}

export function playCountdownTick() {
  playTone(520, 'sine', 0.06, 0.05);
}

export function playCountdownGo() {
  playTone(880, 'triangle', 0.14, 0.08);
}

export function playComplete() {
  if (!soundEnabled) return;
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    const notes = [523.25, 659.25, 783.99, 1046.50]; // C5, E5, G5, C6
    notes.forEach((freq, idx) => {
      setTimeout(() => {
        playTone(freq, 'triangle', 0.16, 0.06);
      }, idx * 70);
    });
  } catch (e) {}
}

export function calculateMedian(numbers) {
  const valid = numbers.filter(n => typeof n === 'number' && !isNaN(n) && n > 0);
  if (!valid.length) return null;
  valid.sort((a, b) => a - b);
  const mid = Math.floor(valid.length / 2);
  if (valid.length % 2 === 1) {
    return Math.round(valid[mid]);
  }
  return Math.round((valid[mid - 1] + valid[mid]) / 2);
}

// 3-2-1 Countdown overlay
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

  function next() {
    if (isCancelled && isCancelled()) {
      overlay.remove();
      return;
    }
    if (stepIdx < steps.length) {
      numberEl.textContent = steps[stepIdx];
      numberEl.className = 'countdown-number pop-in';
      // force reflow
      void numberEl.offsetWidth;
      playCountdownTick();
      stepIdx++;
      setTimeout(next, 700);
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
    overlay.remove();
  };
}
