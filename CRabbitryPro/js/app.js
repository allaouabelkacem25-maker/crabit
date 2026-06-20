import { initAuthState } from './auth/auth.state.js';
import { initRouter, navigate } from './router/router.js';
import { appState, setOnlineStatus, setInitialized } from './state/appState.js';
import { emit, on, EVENTS } from './state/stateEvents.js';
import { renderSidebar } from './components/sidebar.js';
import { renderTopbar } from './components/topbar.js';
import { initToast } from './components/toast.js';
import { initRealtime } from './realtime/realtimeManager.js';
import { initSyncManager } from './offline/syncManager.js';

async function boot() {
  initToast();
  initOnlineListeners();

  on(EVENTS.AUTH_READY, async ({ hasSession }) => {
    setInitialized(true);

    if (hasSession) {
      renderShell();
      await initRealtime();
    }

    await initRouter();
  });

  on(EVENTS.AUTH_SIGNED_IN, async () => {
    renderShell();
    await initRealtime();
  });

  on(EVENTS.AUTH_SIGNED_OUT, async () => {
    const { destroyRealtime } = await import('./realtime/realtimeManager.js');
    destroyRealtime();
    clearShell();
    navigate('/login', { replace: true });
  });

  on(EVENTS.FARM_SWITCHED, async () => {
    const { reinitRealtime } = await import('./realtime/realtimeManager.js');
    await reinitRealtime();
    renderShell();
  });

  on(EVENTS.FARMS_LOADED, () => {
    renderShell();
  });

  on(EVENTS.ALERT_ADDED, () => {
    updateShellBadges();
  });

  on(EVENTS.NOTIFICATION_ADDED, () => {
    updateShellBadges();
  });

  on(EVENTS.NOTIFICATION_READ, () => {
    updateShellBadges();
  });

  await initAuthState();
  initSyncManager();
}

function renderShell() {
  if (!appState.user) return;
  renderSidebar();
  renderTopbar();
}

function clearShell() {
  const sidebar   = document.getElementById('sidebar');
  const topbar    = document.getElementById('topbar-container');
  if (sidebar) sidebar.innerHTML = '';
  if (topbar)  topbar.innerHTML  = '';
}

function updateShellBadges() {
  const alertBadge        = document.querySelector('[data-badge="alerts"]');
  const notificationBadge = document.querySelector('[data-badge="notifications"]');

  if (alertBadge) {
    const count = appState.unreadAlertCount;
    alertBadge.textContent  = count > 0 ? (count > 99 ? '99+' : String(count)) : '';
    alertBadge.hidden       = count === 0;
  }

  if (notificationBadge) {
    const count = appState.unreadNotificationCount;
    notificationBadge.textContent = count > 0 ? (count > 99 ? '99+' : String(count)) : '';
    notificationBadge.hidden      = count === 0;
  }
}

function initOnlineListeners() {
  window.addEventListener('online', () => {
    setOnlineStatus(true);
    emit(EVENTS.ONLINE_STATUS_CHANGED, { isOnline: true });
  });

  window.addEventListener('offline', () => {
    setOnlineStatus(false);
    emit(EVENTS.ONLINE_STATUS_CHANGED, { isOnline: false });
  });
}

boot().catch(err => {
  console.error('[app] Boot failed:', err);
  document.getElementById('app-loader')?.removeAttribute('hidden');
  document.getElementById('app-loader')?.classList.remove('is-hidden');
});
