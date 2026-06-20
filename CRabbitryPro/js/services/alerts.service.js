import { supabase } from '../supabase/client.js';
import { appState, setAlerts, prependAlert } from '../state/appState.js';
import { emit, EVENTS } from '../state/stateEvents.js';

const ALERT_SELECT = `
  id,
  farm_id,
  type,
  severity,
  message,
  reference_id,
  is_resolved,
  created_at
`;

export async function getAlerts({ resolved, severity, type, limit } = {}) {
  let query = supabase
    .from('alerts')
    .select(ALERT_SELECT)
    .eq('farm_id', appState.currentFarmId)
    .order('created_at', { ascending: false });

  if (typeof resolved === 'boolean') query = query.eq('is_resolved', resolved);
  if (severity && severity !== 'all') query = query.eq('severity', severity);
  if (type     && type     !== 'all') query = query.eq('type', type);
  if (limit) query = query.limit(limit);

  const { data, error } = await query;
  if (error) throw error;
  return data ?? [];
}

export async function loadAlertsIntoState() {
  const alerts = await getAlerts({ resolved: false });
  setAlerts(alerts);
  emit(EVENTS.ALERTS_LOADED, { alerts });
  return alerts;
}

export async function resolveAlert(id) {
  const { data, error } = await supabase
    .from('alerts')
    .update({ is_resolved: true })
    .eq('id', id)
    .eq('farm_id', appState.currentFarmId)
    .select(ALERT_SELECT)
    .single();

  if (error) throw error;

  const idx = appState.alerts.findIndex(a => a.id === id);
  if (idx !== -1) appState.alerts.splice(idx, 1);
  appState.unreadAlertCount = Math.max(0, appState.unreadAlertCount - 1);

  emit(EVENTS.ALERT_RESOLVED, { alert: data });
  return data;
}

export async function resolveAllAlerts() {
  const { error } = await supabase
    .from('alerts')
    .update({ is_resolved: true })
    .eq('farm_id', appState.currentFarmId)
    .eq('is_resolved', false);

  if (error) throw error;

  appState.alerts           = [];
  appState.unreadAlertCount = 0;

  emit(EVENTS.ALERTS_LOADED, { alerts: [] });
}

export function handleIncomingAlert(alert) {
  prependAlert(alert);
  emit(EVENTS.ALERT_ADDED, { alert });
}

export const ALERT_SEVERITY_LABELS = {
  info:     'Info',
  warning:  'Warning',
  critical: 'Critical',
};

export const ALERT_TYPE_LABELS = {
  health_due:      'Health Due',
  kindling_due:    'Kindling Due',
  low_inventory:   'Low Inventory',
  custom:          'Custom',
};

export const ALERT_SEVERITY_VARIANT = {
  info:     'info',
  warning:  'warning',
  critical: 'danger',
};
