export const appState = {
  user: null,
  farms: [],
  currentFarmId: null,
  currentFarm: null,
  role: null,
  permissions: {},
  alerts: [],
  notifications: [],
  unreadNotificationCount: 0,
  unreadAlertCount: 0,
  isOnline: navigator.onLine,
  isInitialized: false,
};

export function setUser(user) {
  appState.user = user;
}

export function setFarms(farms) {
  appState.farms = farms;
}

export function setCurrentFarm(farmId) {
  const membership = appState.farms.find(f => f.farm_id === farmId);
  if (!membership) return;

  appState.currentFarmId  = farmId;
  appState.currentFarm    = membership.farm;
  appState.role           = membership.role;
  appState.permissions    = membership.permissions ?? {};

  try {
    localStorage.setItem('rabbitrypro_current_farm', farmId);
  } catch {
  }
}

export function getStoredFarmId() {
  try {
    return localStorage.getItem('rabbitrypro_current_farm');
  } catch {
    return null;
  }
}

export function setAlerts(alerts) {
  appState.alerts            = alerts;
  appState.unreadAlertCount  = alerts.filter(a => !a.is_resolved).length;
}

export function setNotifications(notifications) {
  appState.notifications          = notifications;
  appState.unreadNotificationCount = notifications.filter(n => !n.is_read).length;
}

export function markNotificationRead(id) {
  const n = appState.notifications.find(n => n.id === id);
  if (n && !n.is_read) {
    n.is_read = true;
    appState.unreadNotificationCount = Math.max(0, appState.unreadNotificationCount - 1);
  }
}

export function prependAlert(alert) {
  appState.alerts.unshift(alert);
  if (!alert.is_resolved) {
    appState.unreadAlertCount += 1;
  }
}

export function prependNotification(notification) {
  appState.notifications.unshift(notification);
  if (!notification.is_read) {
    appState.unreadNotificationCount += 1;
  }
}

export function setOnlineStatus(isOnline) {
  appState.isOnline = isOnline;
}

export function setInitialized(value) {
  appState.isInitialized = value;
}

export function resetFarmState() {
  appState.currentFarmId           = null;
  appState.currentFarm             = null;
  appState.role                    = null;
  appState.permissions             = {};
  appState.alerts                  = [];
  appState.notifications           = [];
  appState.unreadNotificationCount = 0;
  appState.unreadAlertCount        = 0;
}

export function resetState() {
  appState.user                    = null;
  appState.farms                   = [];
  appState.isInitialized           = false;
  resetFarmState();
}
