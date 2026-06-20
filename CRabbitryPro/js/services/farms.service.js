import { supabase } from '../supabase/client.js';
import { appState } from '../state/appState.js';

export async function createFarm({ name, location, logoUrl }) {
  const { data, error } = await supabase
    .from('farms')
    .insert({
      name,
      location:  location  || null,
      logo_url:  logoUrl   || null,
      owner_id:  appState.user.id,
    })
    .select()
    .single();

  if (error) throw error;

  await supabase
    .from('farm_members')
    .insert({
      farm_id:     data.id,
      user_id:     appState.user.id,
      role:        'owner',
      permissions: {},
    });

  return data;
}

export async function getFarm(farmId) {
  const { data, error } = await supabase
    .from('farms')
    .select('*')
    .eq('id', farmId)
    .single();

  if (error) throw error;
  return data;
}

export async function updateFarm(farmId, updates) {
  const allowed = {};
  if (updates.name      !== undefined) allowed.name      = updates.name;
  if (updates.location  !== undefined) allowed.location  = updates.location;
  if (updates.logoUrl   !== undefined) allowed.logo_url  = updates.logoUrl;

  const { data, error } = await supabase
    .from('farms')
    .update(allowed)
    .eq('id', farmId)
    .select()
    .single();

  if (error) throw error;
  return data;
}

export async function uploadFarmLogo(farmId, file) {
  const ext      = file.name.split('.').pop();
  const path     = `${farmId}/logo.${ext}`;

  const { error: uploadError } = await supabase.storage
    .from('farm-assets')
    .upload(path, file, { upsert: true });

  if (uploadError) throw uploadError;

  const { data } = supabase.storage
    .from('farm-assets')
    .getPublicUrl(path);

  return data.publicUrl;
}

export async function getFarmMembers(farmId) {
  const { data, error } = await supabase
    .from('farm_members')
    .select(`
      id,
      farm_id,
      user_id,
      role,
      permissions,
      joined_at,
      user:users (
        id,
        email,
        full_name,
        avatar_url
      )
    `)
    .eq('farm_id', farmId)
    .order('joined_at', { ascending: true });

  if (error) throw error;
  return data ?? [];
}

export async function updateMemberPermissions(memberId, permissions) {
  const { data, error } = await supabase
    .from('farm_members')
    .update({ permissions })
    .eq('id', memberId)
    .select()
    .single();

  if (error) throw error;
  return data;
}

export async function removeMember(memberId) {
  const { error } = await supabase
    .from('farm_members')
    .delete()
    .eq('id', memberId);

  if (error) throw error;
}

export async function getAllFarmsAdmin() {
  const { data, error } = await supabase
    .from('farms')
    .select(`
      id,
      name,
      location,
      logo_url,
      is_suspended,
      created_at,
      owner:users!owner_id (
        id,
        email,
        full_name
      )
    `)
    .order('created_at', { ascending: false });

  if (error) throw error;
  return data ?? [];
}

export async function suspendFarm(farmId, suspended) {
  const { data, error } = await supabase
    .from('farms')
    .update({ is_suspended: suspended })
    .eq('id', farmId)
    .select()
    .single();

  if (error) throw error;
  return data;
}
