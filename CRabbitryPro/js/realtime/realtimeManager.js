import { supabase } from '../supabase/client.js';
import { appState } from '../state/appState.js';
import { handleIncomingAlert } from '../services/alerts.service.js';
import { handleIncomingNotification } from '../services/notifications.service.js';
import { emit, EVENTS } from '../state/stateEvents.js';

const channels = new Map();

export async function initRealtime() {
  if (!appState.currentFarmId || !appState.user) return;
  await destroyRealtime();
  subscribeToAlerts(appState.currentFarmId);
  subscribeToNotifications(appState.user.id, appState.currentFarmId);
  subscribeToActivity(appState.currentFarmId);
}

export async function reinitRealtime() {
  await destroyRealtime();
  await initRealtime();
}

export async function destroyRealtime() {
  for (const [key, channel] of channels.entries()) {
    await supabase.removeChannel(channel);
    channels.delete(key);
  }
}

function subscribeToAlerts(farmId) {
  const key     = `alerts:${farmId}`;
  if (channels.has(key)) return;

  const channel = supabase
    .channel(key)
    .on(
      'postgres_changes',
      {
        event:  'INSERT',
        schema: 'public',
        table:  'alerts',
        filter: `farm_id=eq.${farmId}`,
      },
      (payload) => {
        if (payload.new && !payload.new.is_resolved) {
          handleIncomingAlert(payload.new);
        }
      }
    )
    .subscribe();

  channels.set(key, channel);
}

function subscribeToNotifications(userId, farmId) {
  const key     = `notifications:${userId}:${farmId}`;
  if (channels.has(key)) return;

  const channel = supabase
    .channel(key)
    .on(
      'postgres_changes',
      {
        event:  'INSERT',
        schema: 'public',
        table:  'notifications',
        filter: `user_id=eq.${userId}`,
      },
      (payload) => {
        if (payload.new && payload.new.farm_id === farmId) {
          handleIncomingNotification(payload.new);
        }
      }
    )
    .subscribe();

  channels.set(key, channel);
}

function subscribeToActivity(farmId) {
  const key     = `activity:${farmId}`;
  if (channels.has(key)) return;

  const channel = supabase
    .channel(key)
    .on(
      'postgres_changes',
      {
        event:  'INSERT',
        schema: 'public',
        table:  'activity_logs',
        filter: `farm_id=eq.${farmId}`,
      },
      (payload) => {
        if (payload.new) {
          emit(EVENTS.ACTIVITY_ADDED, { log: payload.new });
        }
      }
    )
    .subscribe();

  channels.set(key, channel);
}
