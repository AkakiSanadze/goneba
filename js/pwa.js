// PWA integration controller: Standalone detection, Smart Install Flow, 
// Screen Wake Lock, Native Badging, History Back-Navigation, and Micro-Haptics.
import { t, getLang } from './i18n.js';

let deferredInstallPrompt = null;
let wakeLockSentinel = null;
let gameIsActiveGetter = null;
let closeActiveModalCallback = null;
let navigateHomeCallback = null;

// 1. STANDALONE DETECTION
export function isStandalone() {
  if (typeof window === 'undefined') return false;
  const isMatchMedia = window.matchMedia && window.matchMedia('(display-mode: standalone)').matches;
  const isNavigator = window.navigator.standalone === true;
  const isAndroidApp = document.referrer.includes('android-app://');
  return !!(isMatchMedia || isNavigator || isAndroidApp);
}

export function isIOS() {
  if (typeof window === 'undefined') return false;
  const ua = window.navigator.userAgent.toLowerCase();
  return /iphone|ipad|ipod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
}

// 2. TACTILE HAPTICS
export function triggerHaptic(type = 'tap') {
  if (typeof window === 'undefined' || !('vibrate' in navigator)) return;
  try {
    if (type === 'tap') {
      navigator.vibrate(8);
    } else if (type === 'success') {
      navigator.vibrate([10, 30, 20]);
    } else if (type === 'error') {
      navigator.vibrate([30, 40, 30]);
    }
  } catch (e) {
    // Ignore unsupported vibration calls
  }
}

// Attach micro-haptics to interactive elements globally
export function setupGlobalHaptics() {
  document.addEventListener('pointerdown', (e) => {
    const target = e.target.closest('button, .btn, .tab-item, .game-card, .quick-card, [role="button"]');
    if (target) {
      triggerHaptic('tap');
    }
  }, { passive: true });
}

// 3. SCREEN WAKE LOCK
export async function requestScreenWakeLock() {
  if (typeof window === 'undefined' || !('wakeLock' in navigator)) return;
  if (wakeLockSentinel) return;

  try {
    wakeLockSentinel = await navigator.wakeLock.request('screen');
    wakeLockSentinel.addEventListener('release', () => {
      wakeLockSentinel = null;
    });
  } catch (err) {
    // Wake Lock request failed (e.g. low battery, backgrounded)
  }
}

export function releaseScreenWakeLock() {
  if (wakeLockSentinel) {
    try {
      wakeLockSentinel.release();
    } catch (e) {}
    wakeLockSentinel = null;
  }
}

// Handle page visibility for wake lock
if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && gameIsActiveGetter && gameIsActiveGetter()) {
      requestScreenWakeLock();
    } else if (document.visibilityState !== 'visible') {
      releaseScreenWakeLock();
    }
  });
}

// 4. APP BADGING API
export async function syncAppBadge(pendingCount = 0) {
  if (typeof window === 'undefined' || !('setAppBadge' in navigator)) return;
  try {
    if (pendingCount > 0) {
      await navigator.setAppBadge(pendingCount);
    } else {
      await navigator.clearAppBadge();
    }
  } catch (e) {
    // Badging API not supported or permissions denied
  }
}

// 5. SMART INSTALL PROMPT FLOW
export function initInstallPrompt() {
  // Catch Chromium / Android install prompt
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredInstallPrompt = e;
    checkAndShowInstallBanner();
  });

  window.addEventListener('appinstalled', () => {
    deferredInstallPrompt = null;
    hideInstallBanner();
    hideIOSGuideModal();
    const installBanner = document.getElementById('pwa-install-banner');
    if (installBanner) installBanner.remove();
  });

  // If on iOS and not standalone, check if we should show prompt
  if (isIOS() && !isStandalone()) {
    setTimeout(() => {
      checkAndShowInstallBanner();
    }, 1500);
  }
}

function checkAndShowInstallBanner() {
  if (isStandalone()) return;
  
  // Check if dismissed within the last 5 days
  const dismissedTime = localStorage.getItem('gonis_pwa_dismissed');
  if (dismissedTime && Date.now() - parseInt(dismissedTime, 10) < 5 * 24 * 60 * 60 * 1000) {
    return;
  }

  showInstallBanner();
}

export function showInstallBanner() {
  if (isStandalone()) return;
  const banner = document.getElementById('pwa-install-banner');
  if (banner) {
    banner.classList.add('active');
  }
}

export function hideInstallBanner() {
  const banner = document.getElementById('pwa-install-banner');
  if (banner) {
    banner.classList.remove('active');
  }
  localStorage.setItem('gonis_pwa_dismissed', Date.now().toString());
}

export async function triggerInstall() {
  if (deferredInstallPrompt) {
    deferredInstallPrompt.prompt();
    const { outcome } = await deferredInstallPrompt.userChoice;
    deferredInstallPrompt = null;
    if (outcome === 'accepted') {
      hideInstallBanner();
    }
  } else if (isIOS()) {
    showIOSGuideModal();
  } else {
    // Fallback for browsers without beforeinstallprompt
    showIOSGuideModal();
  }
}

export function showIOSGuideModal() {
  const modal = document.getElementById('modal-ios-install');
  if (modal) {
    modal.classList.add('active');
  }
}

export function hideIOSGuideModal() {
  const modal = document.getElementById('modal-ios-install');
  if (modal) {
    modal.classList.remove('active');
  }
}

// 6. NATIVE BACK-NAVIGATION (HISTORY POPSTATE)
export function pushViewHistory(viewId) {
  if (typeof window === 'undefined') return;
  const state = { view: viewId };
  const hash = '#' + viewId.replace('view-', '');
  if (window.location.hash !== hash) {
    history.pushState(state, '', hash);
  }
}

export function initNativeHistory(handlers = {}) {
  const { onNavigateHome, onShowAbortConfirm, isGameActive, closeAllModals } = handlers;
  gameIsActiveGetter = isGameActive;
  closeActiveModalCallback = closeAllModals;
  navigateHomeCallback = onNavigateHome;

  // Set initial state
  if (!history.state) {
    history.replaceState({ view: 'view-home' }, '', '#home');
  }

  window.addEventListener('popstate', (e) => {
    // 1. If any modal is open, close it first and prevent further back jump
    if (closeActiveModalCallback && closeActiveModalCallback()) {
      e.preventDefault();
      // Keep state aligned
      history.pushState({ view: 'modal-closed' }, '', window.location.hash);
      return;
    }

    // 2. If inside a game, popstate should trigger abort confirmation instead of abruptly leaving
    if (gameIsActiveGetter && gameIsActiveGetter()) {
      e.preventDefault();
      if (onShowAbortConfirm) {
        onShowAbortConfirm();
      }
      history.pushState({ view: 'view-game' }, '', '#game');
      return;
    }

    // 3. Otherwise navigate back to appropriate view or home
    const targetView = (e.state && e.state.view) || 'view-home';
    if (targetView === 'view-home' && onNavigateHome) {
      onNavigateHome();
    }
  });
}

// 7. INITIALIZE ALL PWA SUBSYSTEMS
export function initPWA(handlers = {}) {
  initInstallPrompt();
  setupGlobalHaptics();
  initNativeHistory(handlers);

  // Setup click listeners for install banner & iOS guide
  const bannerInstallBtn = document.getElementById('btn-pwa-banner-install');
  const bannerDismissBtn = document.getElementById('btn-pwa-banner-dismiss');
  const iosGuideCloseBtn = document.getElementById('btn-ios-guide-close');

  if (bannerInstallBtn) {
    bannerInstallBtn.addEventListener('click', () => {
      triggerInstall();
    });
  }

  if (bannerDismissBtn) {
    bannerDismissBtn.addEventListener('click', () => {
      hideInstallBanner();
    });
  }

  if (iosGuideCloseBtn) {
    iosGuideCloseBtn.addEventListener('click', () => {
      hideIOSGuideModal();
    });
  }
}
