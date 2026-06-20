import { supabase } from '../supabase/client.js';
import { appState } from '../state/appState.js';

export async function getRabbits({ status, search, breed, gender } = {}) {
  let query = supabase
    .from('rabbits')
    .select('id, name, breed, gender, date_of_birth, color, weight_kg, status, photo_url, created_at')
    .eq('farm_id', appState.currentFarmId)
    .order('name', { ascending: true });

  if (status && status !== 'all')  query = query.eq('status', status);
  if (gender && gender !== 'all')  query = query.eq('gender', gender);
  if (breed  && breed  !== 'all')  query = query.eq('breed', breed);
  if (search) {
    query = query.ilike('name', `%${search}%`);
  }

  const { data, error } = await query;
  if (error) throw error;
  return data ?? [];
}

export async function getRabbit(id) {
  const { data, error } = await supabase
    .from('rabbits')
    .select('*')
    .eq('id', id)
    .eq('farm_id', appState.currentFarmId)
    .single();

  if (error) throw error;
  return data;
}

export async function createRabbit(fields) {
  const { data, error } = await supabase
    .from('rabbits')
    .insert({
      farm_id:       appState.currentFarmId,
      name:          fields.name,
      breed:         fields.breed         || null,
      gender:        fields.gender        || 'unknown',
      date_of_birth: fields.dateOfBirth   || null,
      color:         fields.color         || null,
      weight_kg:     fields.weightKg      ?? null,
      status:        fields.status        || 'active',
      notes:         fields.notes         || null,
    })
    .select()
    .single();

  if (error) throw error;
  return data;
}

export async function updateRabbit(id, fields) {
  const allowed = {};
  if (fields.name          !== undefined) allowed.name          = fields.name;
  if (fields.breed         !== undefined) allowed.breed         = fields.breed;
  if (fields.gender        !== undefined) allowed.gender        = fields.gender;
  if (fields.dateOfBirth   !== undefined) allowed.date_of_birth = fields.dateOfBirth;
  if (fields.color         !== undefined) allowed.color         = fields.color;
  if (fields.weightKg      !== undefined) allowed.weight_kg     = fields.weightKg;
  if (fields.status        !== undefined) allowed.status        = fields.status;
  if (fields.notes         !== undefined) allowed.notes         = fields.notes;
  if (fields.photoUrl      !== undefined) allowed.photo_url     = fields.photoUrl;
  if (fields.qrCodeUrl     !== undefined) allowed.qr_code_url   = fields.qrCodeUrl;

  const { data, error } = await supabase
    .from('rabbits')
    .update(allowed)
    .eq('id', id)
    .eq('farm_id', appState.currentFarmId)
    .select()
    .single();

  if (error) throw error;
  return data;
}

export async function deleteRabbit(id) {
  const { error } = await supabase
    .from('rabbits')
    .delete()
    .eq('id', id)
    .eq('farm_id', appState.currentFarmId);

  if (error) throw error;
}

export async function uploadRabbitPhoto(rabbitId, file) {
  const ext  = file.name.split('.').pop().toLowerCase();
  const path = `${appState.currentFarmId}/${rabbitId}/${Date.now()}.${ext}`;

  const { error: uploadError } = await supabase.storage
    .from('rabbit-images')
    .upload(path, file, { upsert: true, contentType: file.type });

  if (uploadError) throw uploadError;

  const { data } = await supabase.storage
    .from('rabbit-images')
    .createSignedUrl(path, 60 * 60 * 24 * 365);

  return data.signedUrl;
}

export async function getRabbitBreeds() {
  const { data, error } = await supabase
    .from('rabbits')
    .select('breed')
    .eq('farm_id', appState.currentFarmId)
    .not('breed', 'is', null)
    .order('breed', { ascending: true });

  if (error) throw error;

  const unique = [...new Set((data ?? []).map(r => r.breed).filter(Boolean))];
  return unique;
}

export async function getRabbitStats() {
  const { data, error } = await supabase
    .from('rabbits')
    .select('status, gender')
    .eq('farm_id', appState.currentFarmId);

  if (error) throw error;

  const rows = data ?? [];

  return {
    total:    rows.length,
    active:   rows.filter(r => r.status === 'active').length,
    bucks:    rows.filter(r => r.gender === 'male'   && r.status === 'active').length,
    does:     rows.filter(r => r.gender === 'female' && r.status === 'active').length,
    sold:     rows.filter(r => r.status === 'sold').length,
    deceased: rows.filter(r => r.status === 'deceased').length,
  };
}

export async function getActiveRabbitsForSelect() {
  const { data, error } = await supabase
    .from('rabbits')
    .select('id, name, gender, breed, photo_url')
    .eq('farm_id', appState.currentFarmId)
    .eq('status', 'active')
    .order('name', { ascending: true });

  if (error) throw error;
  return data ?? [];
}

export function calculateAge(dateOfBirth) {
  if (!dateOfBirth) return null;

  const birth = new Date(dateOfBirth);
  const now   = new Date();
  const days  = Math.floor((now - birth) / (1000 * 60 * 60 * 24));

  if (days < 30)  return `${days}d`;
  if (days < 365) return `${Math.floor(days / 30)}mo`;

  const years  = Math.floor(days / 365);
  const months = Math.floor((days % 365) / 30);
  return months > 0 ? `${years}y ${months}mo` : `${years}y`;
}
