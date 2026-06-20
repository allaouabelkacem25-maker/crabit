import { supabase } from '../supabase/client.js';
import { appState } from '../state/appState.js';

const BREEDING_SELECT = `
  id,
  farm_id,
  buck_id,
  doe_id,
  bred_on,
  expected_kindling,
  actual_kindling,
  litter_count,
  survived_count,
  notes,
  status,
  created_at,
  buck:rabbits!buck_id ( id, name, breed, photo_url ),
  doe:rabbits!doe_id  ( id, name, breed, photo_url )
`;

export async function getBreedings({ status, dateFrom, dateTo, rabbitId } = {}) {
  let query = supabase
    .from('breedings')
    .select(BREEDING_SELECT)
    .eq('farm_id', appState.currentFarmId)
    .order('bred_on', { ascending: false });

  if (status && status !== 'all')  query = query.eq('status', status);
  if (dateFrom)                    query = query.gte('bred_on', dateFrom);
  if (dateTo)                      query = query.lte('bred_on', dateTo);
  if (rabbitId) {
    query = query.or(`buck_id.eq.${rabbitId},doe_id.eq.${rabbitId}`);
  }

  const { data, error } = await query;
  if (error) throw error;
  return data ?? [];
}

export async function getBreeding(id) {
  const { data, error } = await supabase
    .from('breedings')
    .select(BREEDING_SELECT)
    .eq('id', id)
    .eq('farm_id', appState.currentFarmId)
    .single();

  if (error) throw error;
  return data;
}

export async function createBreeding(fields) {
  const expectedKindling = fields.bredOn
    ? new Date(new Date(fields.bredOn).getTime() + 31 * 86400000)
        .toISOString().split('T')[0]
    : null;

  const { data, error } = await supabase
    .from('breedings')
    .insert({
      farm_id:           appState.currentFarmId,
      buck_id:           fields.buckId,
      doe_id:            fields.doeId,
      bred_on:           fields.bredOn,
      expected_kindling: fields.expectedKindling ?? expectedKindling,
      status:            'scheduled',
      notes:             fields.notes || null,
    })
    .select(BREEDING_SELECT)
    .single();

  if (error) throw error;
  return data;
}

export async function updateBreeding(id, fields) {
  const allowed = {};
  if (fields.bredOn            !== undefined) allowed.bred_on            = fields.bredOn;
  if (fields.expectedKindling  !== undefined) allowed.expected_kindling  = fields.expectedKindling;
  if (fields.actualKindling    !== undefined) allowed.actual_kindling    = fields.actualKindling;
  if (fields.litterCount       !== undefined) allowed.litter_count       = fields.litterCount;
  if (fields.survivedCount     !== undefined) allowed.survived_count     = fields.survivedCount;
  if (fields.status            !== undefined) allowed.status             = fields.status;
  if (fields.notes             !== undefined) allowed.notes              = fields.notes;

  const { data, error } = await supabase
    .from('breedings')
    .update(allowed)
    .eq('id', id)
    .eq('farm_id', appState.currentFarmId)
    .select(BREEDING_SELECT)
    .single();

  if (error) throw error;
  return data;
}

export async function deleteBreeding(id) {
  const { error } = await supabase
    .from('breedings')
    .delete()
    .eq('id', id)
    .eq('farm_id', appState.currentFarmId);

  if (error) throw error;
}

export async function recordKindling(id, { actualKindling, litterCount, survivedCount, notes }) {
  return updateBreeding(id, {
    actualKindling,
    litterCount,
    survivedCount,
    notes,
    status: 'kindled',
  });
}

export async function getUpcomingKindlings(daysAhead = 14) {
  const today  = new Date().toISOString().split('T')[0];
  const future = new Date(Date.now() + daysAhead * 86400000).toISOString().split('T')[0];

  const { data, error } = await supabase
    .from('breedings')
    .select(`
      id,
      expected_kindling,
      bred_on,
      status,
      doe:rabbits!doe_id ( id, name, photo_url ),
      buck:rabbits!buck_id ( id, name )
    `)
    .eq('farm_id', appState.currentFarmId)
    .in('status', ['scheduled', 'confirmed'])
    .gte('expected_kindling', today)
    .lte('expected_kindling', future)
    .order('expected_kindling', { ascending: true });

  if (error) throw error;
  return data ?? [];
}

export async function getBreedingStats() {
  const { data, error } = await supabase
    .from('breedings')
    .select('status, litter_count, survived_count')
    .eq('farm_id', appState.currentFarmId);

  if (error) throw error;

  const rows = data ?? [];

  const total          = rows.length;
  const kindled        = rows.filter(r => r.status === 'kindled');
  const totalKits      = kindled.reduce((s, r) => s + (r.litter_count   ?? 0), 0);
  const survivedKits   = kindled.reduce((s, r) => s + (r.survived_count ?? 0), 0);
  const avgLitter      = kindled.length > 0
    ? (totalKits / kindled.length).toFixed(1)
    : '—';
  const survivalRate   = totalKits > 0
    ? Math.round((survivedKits / totalKits) * 100)
    : null;

  return {
    total,
    scheduled:    rows.filter(r => r.status === 'scheduled').length,
    confirmed:    rows.filter(r => r.status === 'confirmed').length,
    kindled:      kindled.length,
    failed:       rows.filter(r => r.status === 'failed').length,
    totalKits,
    survivedKits,
    avgLitter,
    survivalRate,
  };
}

export async function getCalendarBreedings(year, month) {
  const start = `${year}-${String(month).padStart(2, '0')}-01`;
  const end   = new Date(year, month, 0).toISOString().split('T')[0];

  const { data, error } = await supabase
    .from('breedings')
    .select(`
      id,
      bred_on,
      expected_kindling,
      actual_kindling,
      status,
      doe:rabbits!doe_id ( id, name )
    `)
    .eq('farm_id', appState.currentFarmId)
    .or(`bred_on.gte.${start},expected_kindling.gte.${start}`)
    .or(`bred_on.lte.${end},expected_kindling.lte.${end}`)
    .order('bred_on', { ascending: true });

  if (error) throw error;
  return data ?? [];
}
