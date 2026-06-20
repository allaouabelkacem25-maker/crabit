import { supabase } from '../supabase/client.js';
import { appState } from '../state/appState.js';

const FEED_LOG_SELECT = `
  id,
  farm_id,
  rabbit_id,
  logged_by,
  date,
  feed_type,
  quantity_kg,
  notes,
  created_at,
  rabbit:rabbits ( id, name, photo_url ),
  logger:users!logged_by ( id, full_name, avatar_url )
`;

export async function getFeedLogs({ rabbitId, dateFrom, dateTo, feedType, limit } = {}) {
  let query = supabase
    .from('feed_logs')
    .select(FEED_LOG_SELECT)
    .eq('farm_id', appState.currentFarmId)
    .order('date', { ascending: false });

  if (rabbitId && rabbitId !== 'all') query = query.eq('rabbit_id', rabbitId);
  if (feedType && feedType !== 'all') query = query.eq('feed_type', feedType);
  if (dateFrom) query = query.gte('date', dateFrom);
  if (dateTo)   query = query.lte('date', dateTo);
  if (limit)    query = query.limit(limit);

  const { data, error } = await query;
  if (error) throw error;
  return data ?? [];
}

export async function getFeedLog(id) {
  const { data, error } = await supabase
    .from('feed_logs')
    .select(FEED_LOG_SELECT)
    .eq('id', id)
    .eq('farm_id', appState.currentFarmId)
    .single();

  if (error) throw error;
  return data;
}

export async function createFeedLog(fields) {
  const { data, error } = await supabase
    .from('feed_logs')
    .insert({
      farm_id:    appState.currentFarmId,
      rabbit_id:  fields.rabbitId  || null,
      logged_by:  appState.user.id,
      date:       fields.date,
      feed_type:  fields.feedType  || null,
      quantity_kg: fields.quantityKg ?? null,
      notes:      fields.notes     || null,
    })
    .select(FEED_LOG_SELECT)
    .single();

  if (error) throw error;
  return data;
}

export async function updateFeedLog(id, fields) {
  const allowed = {};
  if (fields.rabbitId   !== undefined) allowed.rabbit_id   = fields.rabbitId;
  if (fields.date       !== undefined) allowed.date        = fields.date;
  if (fields.feedType   !== undefined) allowed.feed_type   = fields.feedType;
  if (fields.quantityKg !== undefined) allowed.quantity_kg = fields.quantityKg;
  if (fields.notes      !== undefined) allowed.notes       = fields.notes;

  const { data, error } = await supabase
    .from('feed_logs')
    .update(allowed)
    .eq('id', id)
    .eq('farm_id', appState.currentFarmId)
    .select(FEED_LOG_SELECT)
    .single();

  if (error) throw error;
  return data;
}

export async function deleteFeedLog(id) {
  const { error } = await supabase
    .from('feed_logs')
    .delete()
    .eq('id', id)
    .eq('farm_id', appState.currentFarmId);

  if (error) throw error;
}

export async function getFeedTypes() {
  const { data, error } = await supabase
    .from('feed_logs')
    .select('feed_type')
    .eq('farm_id', appState.currentFarmId)
    .not('feed_type', 'is', null)
    .order('feed_type', { ascending: true });

  if (error) throw error;

  return [...new Set((data ?? []).map(r => r.feed_type).filter(Boolean))];
}

export async function getFeedingStats({ dateFrom, dateTo } = {}) {
  let query = supabase
    .from('feed_logs')
    .select('feed_type, quantity_kg, date')
    .eq('farm_id', appState.currentFarmId);

  if (dateFrom) query = query.gte('date', dateFrom);
  if (dateTo)   query = query.lte('date', dateTo);

  const { data, error } = await query;
  if (error) throw error;

  const rows = data ?? [];

  const totalKg = rows.reduce((s, r) => s + (r.quantity_kg ?? 0), 0);

  const byType = {};
  rows.forEach(r => {
    if (!r.feed_type) return;
    byType[r.feed_type] = (byType[r.feed_type] ?? 0) + (r.quantity_kg ?? 0);
  });

  return {
    totalLogs: rows.length,
    totalKg:   Math.round(totalKg * 100) / 100,
    byType,
  };
}

export async function getDailyFeedSummary(daysBack = 30) {
  const dateFrom = new Date(Date.now() - daysBack * 86400000).toISOString().split('T')[0];

  const { data, error } = await supabase
    .from('feed_logs')
    .select('date, quantity_kg')
    .eq('farm_id', appState.currentFarmId)
    .gte('date', dateFrom)
    .order('date', { ascending: true });

  if (error) throw error;

  const byDate = {};
  (data ?? []).forEach(r => {
    byDate[r.date] = (byDate[r.date] ?? 0) + (r.quantity_kg ?? 0);
  });

  return Object.entries(byDate).map(([date, kg]) => ({
    date,
    kg: Math.round(kg * 100) / 100,
  }));
}

export async function getTodayFeedLogs() {
  const today = new Date().toISOString().split('T')[0];

  const { data, error } = await supabase
    .from('feed_logs')
    .select(FEED_LOG_SELECT)
    .eq('farm_id', appState.currentFarmId)
    .eq('date', today)
    .order('created_at', { ascending: false });

  if (error) throw error;
  return data ?? [];
}
