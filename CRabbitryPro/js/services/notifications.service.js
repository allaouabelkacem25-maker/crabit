import { supabase } from '../supabase/client.js';
import { appState, setNotifications, markNotificationRead, prependNotification } from '../state/appState.js';
import { emit, EVENTS } from '../state/stateEvents.js';

const NOTIFICATION_SELECT = `
  id,
  user_id,
  farm_id,
  message,
  type,
  is_read,
  created_at
`;

export async function getNotifications({ isRead, limit = 30 } = {}) {
  let query = supabase
    .from('notifications')
    .select(NOTIFICATION_SELECT)
    .eq('user_id', appState.user.id)
    .eq('farm_id', appState.currentFarmId)
    .order('created_at', { ascending: false });

  if (typeof isRead === 'boolean') query = query.eq('is_read', isRead);
  if (limit) query = query.limit(limit);

  const { data, error } = await query;
  if (error) throw error;
  return data ?? [];
}

export async function loadNotificationsIntoState() {
  const notifications = await getNotifications({ limit: 50 });
  setNotifications(notifications);
  emit(EVENTS.NOTIFICATIONS_LOADED, { notifications });
  return notifications;
}

export async function markAsRead(id) {
  const { error } = await supabase
    .from('notifications')
    .update({ is_read: true })
    .eq('id', id)
    .eq('user_id', appState.user.id);

  if (error) throw error;

  markNotificationRead(id);
  emit(EVENTS.NOTIFICATION_READ, { id });
}

export async function markAllAsRead() {
  const { error } = await supabase
    .from('notifications')
    .update({ is_read: true })
    .eq('user_id', appState.user.id)
    .eq('farm_id', appState.currentFarmId)
    .eq('is_read', false);

  if (error) throw error;

  appState.notifications.forEach(n => { n.is_read = true; });
  appState.unreadNotificationCount = 0;

  emit(EVENTS.NOTIFICATIONS_LOADED, { notifications: appState.notifications });
}

export function handleIncomingNotification(notification) {
  prependNotification(notification);
  emit(EVENTS.NOTIFICATION_ADDED, { notification });
}

export async function getUnreadCount() {
  const { count, error } = await supabase
    .from('notifications')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', appState.user.id)
    .eq('farm_id', appState.currentFarmId)
    .eq('is_read', false);

  if (error) throw error;
  return count ?? 0;
}
