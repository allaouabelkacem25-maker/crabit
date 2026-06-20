import { supabase } from '../supabase/client.js';
import { appState } from '../state/appState.js';

export async function getHealthLogs({ rabbitId, type, dateFrom, dateTo, limit } = {}) {
  let query = supabase
    .from('rabbit_health_logs')
    .select(`
      id,
      rabbit_id,
      farm_id,
      logged_by,
      date,
      type,
      description,
      medication,
      next_checkup_date,
      created_at,
      rabbit:rabbits ( id, name, photo_url ),
      logger:users!logged_by ( id, full_name, avatar_url )
    `)
    .eq('farm_id', appState.currentFarmId)
    .order('date', { ascending: false });

  if (rabbitId)  query = query.eq('rabbit_id', rabbitId);
  if (type && type !== 'all') query = query.eq('type', type);
  if (dateFrom)  query = query.gte('date', dateFrom);
  if (dateTo)    query = query.lte('date', dateTo);
  if (limit)     query = query.limit(limit);

  const { data, error } = await query;
  if (error) throw error;
  return data ?? [];
}

export async function getHealthLog(id) {
  const { data, error } = await supabase
    .from('rabbit_health_logs')
    .select(`
      *,
      rabbit:rabbits ( id, name, photo_url ),
      logger:users!logged_by ( id, full_name, avatar_url )
    `)
    .eq('id', id)
    .eq('farm_id', appState.currentFarmId)
    .single();

  if (error) throw error;
  return data;
}

export async function createHealthLog(fields) {
  const { data, error } = await supabase
    .from('rabbit_health_logs')
    .insert({
      rabbit_id:         fields.rabbitId,
      farm_id:           appState.currentFarmId,
      logged_by:         appState.user.id,
      date:              fields.date,
      type:              fields.type,
      description:       fields.description       || null,
      medication:        fields.medication        || null,
      next_checkup_date: fields.nextCheckupDate   || null,
    })
    .select(`
      *,
      rabbit:rabbits ( id, name, photo_url ),
      logger:users!logged_by ( id, full_name, avatar_url )
    `)
    .single();

  if (error) throw error;
  return data;
}

export async function updateHealthLog(id, fields) {
  const allowed = {};
  if (fields.date             !== undefined) allowed.date              = fields.date;
  if (fields.type             !== undefined) allowed.type              = fields.type;
  if (fields.description      !== undefined) allowed.description       = fields.description;
  if (fields.medication       !== undefined) allowed.medication        = fields.medication;
  if (fields.nextCheckupDate  !== undefined) allowed.next_checkup_date = fields.nextCheckupDate;

  const { data, error } = await supabase
    .from('rabbit_health_logs')
    .update(allowed)
    .eq('id', id)
    .eq('farm_id', appState.currentFarmId)
    .select(`
      *,
      rabbit:rabbits ( id, name, photo_url ),
      logger:users!logged_by ( id, full_name, avatar_url )
    `)
    .single();

  if (error) throw error;
  return data;
}

export async function deleteHealthLog(id) {
  const { error } = await supabase
    .from('rabbit_health_logs')
    .delete()
    .eq('id', id)
    .eq('farm_id', appState.currentFarmId);

  if (error) throw error;
}

export async function getUpcomingCheckups(daysAhead = 14) {
  const today   = new Date().toISOString().split('T')[0];
  const future  = new Date(Date.now() + daysAhead * 86400000).toISOString().split('T')[0];

  const { data, error } = await supabase
    .from('rabbit_health_logs')
    .select(`
      id,
      next_checkup_date,
      type,
      rabbit:rabbits ( id, name, photo_url, status )
    `)
    .eq('farm_id', appState.currentFarmId)
    .gte('next_checkup_date', today)
    .lte('next_checkup_date', future)
    .eq('rabbits.status', 'active')
    .order('next_checkup_date', { ascending: true });

  if (error) throw error;
  return data ?? [];
}

export async function getHealthStats() {
  const thirtyDaysAgo = new Date(Date.now() - 30 * 86400000).toISOString().split('T')[0];

  const { data, error } = await supabase
    .from('rabbit_health_logs')
    .select('type, date')
    .eq('farm_id', appState.currentFarmId)
    .gte('date', thirtyDaysAgo);

  if (error) throw error;

  const rows = data ?? [];
  const counts = {
    vaccination: 0,
    illness:     0,
    treatment:   0,
    checkup:     0,
    other:       0,
  };

  rows.forEach(r => {
    if (counts[r.type] !== undefined) counts[r.type]++;
  });

  return { total: rows.length, ...counts };
}
