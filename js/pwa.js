// PWA integration controller: Standalone detection, Smart Install Flow, 
// Screen Wake Lock, Native Badging, History Back-Navigation, and Micro-Haptics.

let deferredInstallPrompt = null;
let wakeLockSentinel = null;
let gameIsActiveGetter = null;
let closeActiveModalCallback = null;
let installUnsupportedCallback = null;
let hapticsInitialized = false;
let gesturesInitialized = false;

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
  } catch (e) {}
}

export function setupGlobalHaptics() {
  if (hapticsInitialized) return;
  hapticsInitialized = true;
  document.addEventListener('pointerdown', (e) => {
    if (!(e.target instanceof Element)) return;
    const target = e.target.closest('button, .btn, .tab-item, .game-card, .home-game-card, .curated-workout-item, .theme-card, [role="button"]');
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
  } catch (err) {}
}

export function releaseScreenWakeLock() {
  if (wakeLockSentinel) {
    try {
      wakeLockSentinel.release();
    } catch (e) {}
    wakeLockSentinel = null;
  }
}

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
  } catch (e) {}
}

// 5. SMART INSTALL PROMPT FLOW
export function initInstallPrompt() {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredInstallPrompt = e;
    checkAndShowInstallBanner();
  });

  window.addEventListener('appinstalled', () => {
    deferredInstallPrompt = null;
    const banner = document.getElementById('pwa-install-banner');
    if (banner) {
      banner.classList.remove('active');
      banner.remove();
    }
    hideIOSGuideModal();
  });

  if (isIOS() && !isStandalone()) {
    setTimeout(() => {
      checkAndShowInstallBanner();
    }, 1500);
  }
}

function checkAndShowInstallBanner() {
  if (isStandalone()) return;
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

export async function triggerInstall(onFallbackNotify) {
  if (deferredInstallPrompt) {
    deferredInstallPrompt.prompt();
    const { outcome } = await deferredInstallPrompt.userChoice;
    deferredInstallPrompt = null;
    if (outcome === 'accepted') {
      hideInstallBanner();
    }
  } else if (isIOS()) {
    showIOSGuideModal();
  } else if (installUnsupportedCallback) {
    installUnsupportedCallback();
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
  const { onNavigateHome, onNavigateView, onShowAbortConfirm, isGameActive, closeAllModals } = handlers;
  gameIsActiveGetter = isGameActive;
  closeActiveModalCallback = closeAllModals;

  if (!history.state) {
    history.replaceState({ view: 'view-home' }, '', '#home');
  }

  window.addEventListener('popstate', (e) => {
    // 1. If any modal is open, close it first and keep history state aligned
    if (closeActiveModalCallback && closeActiveModalCallback()) {
      history.pushState({ view: 'modal-closed' }, '', window.location.hash);
      return;
    }

    if (gameIsActiveGetter && gameIsActiveGetter()) {
      if (onShowAbortConfirm) {
        onShowAbortConfirm();
      }
      history.pushState({ view: 'view-game' }, '', '#game');
      return;
    }

    // 3. Otherwise navigate back to target view (or home fallback)
    const targetView = (e.state && e.state.view) || 'view-home';
    if (onNavigateView) {
      onNavigateView(targetView);
    } else if (targetView === 'view-home' && onNavigateHome) {
      onNavigateHome();
    }
  });
}

// 7. NATIVE MOBILE GESTURES (Bottom Sheet Swipe-Down + Edge-Swipe Back)
export function setupBottomSheetDrag(sheetSelector, backdropEl, onDismiss) {
  if (!backdropEl) return;
  const sheet = sheetSelector ? backdropEl.querySelector(sheetSelector) : backdropEl.firstElementChild;
  if (!sheet || sheet.dataset.dragBound === '1') return;
  sheet.dataset.dragBound = '1';

  let startY = 0;
  let deltaY = 0;
  let dragging = false;

  sheet.addEventListener('touchstart', (e) => {
    if (window.innerWidth > 640) return;
    if (!backdropEl.classList.contains('active')) return;
    // Only initiate drag when scrolled to top of sheet or grabbing handle/header
    const isHandle = e.target instanceof Element && e.target.closest('.sheet-handle, .ios-guide-header, .preview-header');
    if (sheet.scrollTop > 4 && !isHandle) return;
    startY = e.touches[0].clientY;
    deltaY = 0;
    dragging = true;
    sheet.style.transition = 'none';
  }, { passive: true });

  sheet.addEventListener('touchmove', (e) => {
    if (!dragging) return;
    const dy = e.touches[0].clientY - startY;
    if (dy > 0) {
      deltaY = dy;
      sheet.style.transform = `translateY(${dy}px)`;
    } else {
      deltaY = 0;
      sheet.style.transform = '';
    }
  }, { passive: true });

  const endDrag = () => {
    if (!dragging) return;
    dragging = false;
    sheet.style.transition = '';
    if (deltaY > 90) {
      sheet.style.transform = '';
      if (onDismiss) onDismiss();
    } else {
      sheet.style.transform = '';
    }
    deltaY = 0;
  };

  sheet.addEventListener('touchend', endDrag, { passive: true });
  sheet.addEventListener('touchcancel', endDrag, { passive: true });
}

export function initEdgeSwipeBack(onEdgeBack) {
  if (gesturesInitialized || typeof document === 'undefined') return;
  gesturesInitialized = true;

  let startX = 0;
  let startY = 0;
  let tracking = false;

  document.addEventListener('touchstart', (e) => {
    if (e.touches.length !== 1) return;
    const x = e.touches[0].clientX;
    if (x <= 26 && (!gameIsActiveGetter || !gameIsActiveGetter())) {
      startX = x;
      startY = e.touches[0].clientY;
      tracking = true;
    } else {
      tracking = false;
    }
  }, { passive: true });

  document.addEventListener('touchend', (e) => {
    if (!tracking) return;
    tracking = false;
    const touch = e.changedTouches[0];
    const dx = touch.clientX - startX;
    const dy = Math.abs(touch.clientY - startY);
    if (dx > 75 && dy < 60 && onEdgeBack) {
      onEdgeBack();
    }
  }, { passive: true });
}

// 8. INITIALIZE ALL PWA SUBSYSTEMS
export function initPWA(handlers = {}) {
  installUnsupportedCallback = handlers.onInstallUnsupported || null;
  initInstallPrompt();
  setupGlobalHaptics();
  initNativeHistory(handlers);
  if (handlers.onEdgeBack) {
    initEdgeSwipeBack(handlers.onEdgeBack);
  }

  const bannerInstallBtn = document.getElementById('btn-pwa-banner-install');
  const bannerDismissBtn = document.getElementById('btn-pwa-banner-dismiss');
  const iosGuideCloseBtn = document.getElementById('btn-ios-guide-close');
  const iosModal = document.getElementById('modal-ios-install');

  if (bannerInstallBtn) {
    bannerInstallBtn.addEventListener('click', () => {
      triggerInstall(handlers.onInstallFallback);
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

  if (iosModal) {
    iosModal.addEventListener('click', (e) => {
      if (e.target === iosModal) hideIOSGuideModal();
    });
    setupBottomSheetDrag('.modal-ios-sheet', iosModal, hideIOSGuideModal);
  }
}
