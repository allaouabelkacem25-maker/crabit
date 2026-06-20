import { supabase } from '../supabase/client.js';
import { appState } from '../state/appState.js';

const ACTIVITY_SELECT = `
  id,
  farm_id,
  user_id,
  action,
  entity_type,
  entity_id,
  metadata,
  created_at,
  actor:users!user_id ( id, full_name, avatar_url )
`;

export async function getActivityLogs({ entityType, entityId, userId, limit = 50 } = {}) {
  let query = supabase
    .from('activity_logs')
    .select(ACTIVITY_SELECT)
    .eq('farm_id', appState.currentFarmId)
    .order('created_at', { ascending: false });

  if (entityType) query = query.eq('entity_type', entityType);
  if (entityId)   query = query.eq('entity_id', entityId);
  if (userId)     query = query.eq('user_id', userId);
  if (limit)      query = query.limit(limit);

  const { data, error } = await query;
  if (error) throw error;
  return data ?? [];
}

export async function getRecentActivity(limit = 20) {
  return getActivityLogs({ limit });
}

export async function getRabbitTimeline(rabbitId, limit = 100) {
  return getActivityLogs({ entityType: 'rabbit', entityId: rabbitId, limit });
}

export function formatActivityMessage(log) {
  const actor = log.actor?.full_name ?? 'Someone';
  const meta  = log.metadata ?? {};

  switch (log.action) {
    case 'created_rabbit':
      return `${actor} added rabbit "${meta.name ?? 'Unknown'}"`;
    case 'updated_rabbit':
      return `${actor} updated rabbit "${meta.name ?? 'Unknown'}"`;
    case 'deleted_rabbit':
      return `${actor} removed rabbit "${meta.name ?? 'Unknown'}"`;
    case 'created_health_log':
      return `${actor} logged a ${meta.type ?? 'health event'} for "${meta.rabbit_name ?? 'a rabbit'}"`;
    case 'updated_health_log':
      return `${actor} updated a health log for "${meta.rabbit_name ?? 'a rabbit'}"`;
    case 'deleted_health_log':
      return `${actor} deleted a health log for "${meta.rabbit_name ?? 'a rabbit'}"`;
    case 'created_breeding':
      return `${actor} scheduled a breeding: ${meta.buck_name ?? '?'} × ${meta.doe_name ?? '?'}`;
    case 'updated_breeding':
      return `${actor} updated a breeding record`;
    case 'recorded_kindling':
      return `${actor} recorded kindling — ${meta.litter_count ?? 0} kits`;
    case 'created_feed_log':
      return `${actor} logged ${meta.quantity_kg ? `${meta.quantity_kg}kg of ` : ''}feeding${meta.feed_type ? ` (${meta.feed_type})` : ''}`;
    case 'created_finance_record':
      return `${actor} recorded a ${meta.type ?? 'financial'} entry — ${meta.amount ? formatCurrency(meta.amount, meta.currency) : ''}`;
    case 'invited_member':
      return `${actor} invited ${meta.email ?? 'a new member'} to the farm`;
    case 'removed_member':
      return `${actor} removed ${meta.member_name ?? 'a member'} from the farm`;
    case 'updated_permissions':
      return `${actor} updated permissions for ${meta.member_name ?? 'a member'}`;
    case 'generated_report':
      return `${actor} generated a ${meta.type ? REPORT_TYPE_SHORT[meta.type] ?? meta.type : 'report'}`;
    case 'farm_updated':
      return `${actor} updated farm settings`;
    default:
      return `${actor} performed an action`;
  }
}

export function getActivityIcon(action) {
  const map = {
    created_rabbit:       'rabbit',
    updated_rabbit:       'pencil',
    deleted_rabbit:       'trash-2',
    created_health_log:   'heart-pulse',
    updated_health_log:   'heart-pulse',
    deleted_health_log:   'trash-2',
    created_breeding:     'git-merge',
    updated_breeding:     'git-merge',
    recorded_kindling:    'baby',
    created_feed_log:     'wheat',
    created_finance_record: 'circle-dollar-sign',
    invited_member:       'user-plus',
    removed_member:       'user-minus',
    updated_permissions:  'shield',
    generated_report:     'file-text',
    farm_updated:         'settings',
  };
  return map[action] ?? 'activity';
}

function formatCurrency(amount, currency = 'USD') {
  return new Intl.NumberFormat('en-US', {
    style:    'currency',
    currency: currency,
    maximumFractionDigits: 2,
  }).format(amount);
}

const REPORT_TYPE_SHORT = {
  health_summary:  'health summary',
  breeding_report: 'breeding report',
  finance_report:  'finance report',
  custom:          'custom report',
};
