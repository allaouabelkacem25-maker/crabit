const listeners = new Map();

export function on(event, fn) {
  if (!listeners.has(event)) {
    listeners.set(event, new Set());
  }
  listeners.get(event).add(fn);
}

export function off(event, fn) {
  listeners.get(event)?.delete(fn);
}

export function emit(event, payload) {
  listeners.get(event)?.forEach(fn => {
    try {
      fn(payload);
    } catch (err) {
      console.error(`[stateEvents] Error in listener for "${event}":`, err);
    }
  });
}

export function once(event, fn) {
  function wrapper(payload) {
    fn(payload);
    off(event, wrapper);
  }
  on(event, wrapper);
}

export function clear(event) {
  listeners.delete(event);
}

export const EVENTS = {
  AUTH_READY:            'auth:ready',
  AUTH_SIGNED_IN:        'auth:signed-in',
  AUTH_SIGNED_OUT:       'auth:signed-out',
  USER_UPDATED:          'user:updated',
  FARMS_LOADED:          'farms:loaded',
  FARM_SWITCHED:         'farm:switched',
  FARM_UPDATED:          'farm:updated',
  ALERTS_LOADED:         'alerts:loaded',
  ALERT_ADDED:           'alert:added',
  ALERT_RESOLVED:        'alert:resolved',
  NOTIFICATIONS_LOADED:  'notifications:loaded',
  NOTIFICATION_ADDED:    'notification:added',
  NOTIFICATION_READ:     'notification:read',
  ONLINE_STATUS_CHANGED: 'online:changed',
  RABBIT_CREATED:        'rabbit:created',
  RABBIT_UPDATED:        'rabbit:updated',
  RABBIT_DELETED:        'rabbit:deleted',
  BREEDING_UPDATED:      'breeding:updated',
  HEALTH_LOG_ADDED:      'health:log-added',
  FEED_LOG_ADDED:        'feed:log-added',
  FINANCE_UPDATED:       'finance:updated',
  MEMBERS_UPDATED:       'members:updated',
};
