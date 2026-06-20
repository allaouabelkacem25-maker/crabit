import { supabase } from '../supabase/client.js';
import { appState } from '../state/appState.js';

// fix #1 — safe UUID for non-secure contexts
function safeUUID() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    try { return crypto.randomUUID(); } catch { /* falls through */ }
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
    const r = (Math.random() * 16) | 0;
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });
}

export async function createInvitation({ farmId, email, role, permissions }) {
  const token     = safeUUID();
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();

  const { data, error } = await supabase
    .from('invitations')
    .insert({
      farm_id:       farmId,
      invited_email: email.trim().toLowerCase(),
      token,
      role:          role ?? 'worker',
      permissions:   permissions ?? {},
      status:        'pending',
      expires_at:    expiresAt,
    })
    .select()
    .single();

  if (error) throw error;
  return data;
}

export async function getPendingInvitations(farmId) {
  const { data, error } = await supabase
    .from('invitations')
    .select('id, invited_email, role, permissions, status, expires_at, created_at')
    .eq('farm_id', farmId)
    .eq('status', 'pending')
    .order('created_at', { ascending: false });

  if (error) throw error;
  return data ?? [];
}

export async function getInvitationByToken(token) {
  // fix #31 — use maybeSingle() so missing token returns null instead of throwing
  const { data, error } = await supabase
    .from('invitations')
    .select(`
      id,
      token,
      invited_email,
      role,
      permissions,
      status,
      expires_at,
      farm:farms (
        id,
        name,
        location,
        logo_url,
        owner:users!owner_id (
          full_name,
          avatar_url
        )
      )
    `)
    .eq('token', token)
    .maybeSingle();

  if (error) throw error;
  return data;
}

export async function acceptInvitation(token) {
  const invitation = await getInvitationByToken(token);

  if (!invitation) throw new Error('Invitation not found.');

  // fix #27 — verify logged-in user email matches invited email
  if (appState.user?.email?.toLowerCase() !== invitation.invited_email?.toLowerCase()) {
    throw new Error('This invitation was sent to a different email address.');
  }

  if (invitation.status !== 'pending') {
    throw new Error('This invitation has already been used or has expired.');
  }

  if (new Date(invitation.expires_at) < new Date()) {
    // fix #26 — check error on expiry update
    const { error: expiryError } = await supabase
      .from('invitations')
      .update({ status: 'expired' })
      .eq('id', invitation.id);
    if (expiryError) console.warn('Could not mark invitation as expired:', expiryError);
    throw new Error('This invitation link has expired. Ask the farm owner to send a new one.');
  }

  const { error: memberError } = await supabase
    .from('farm_members')
    .insert({
      farm_id:     invitation.farm.id,
      user_id:     appState.user.id,
      role:        invitation.role,
      permissions: invitation.permissions,
    });

  if (memberError) {
    if (memberError.code === '23505') {
      throw new Error('You are already a member of this farm.');
    }
    throw memberError;
  }

  await supabase
    .from('invitations')
    .update({ status: 'accepted' })
    .eq('id', invitation.id);

  return invitation.farm;
}

export async function revokeInvitation(invitationId) {
  const { error } = await supabase
    .from('invitations')
    .update({ status: 'expired' })
    .eq('id', invitationId);

  if (error) throw error;
}

export async function isAlreadyMember(farmId, userId) {
  const { data, error } = await supabase
    .from('farm_members')
    .select('id')
    .eq('farm_id', farmId)
    .eq('user_id', userId)
    .maybeSingle();

  if (error) throw error;
  return !!data;
}

export async function getUserMemberships(userId) {
  const { data, error } = await supabase
    .from('farm_members')
    .select(`
      farm_id,
      role,
      permissions,
      joined_at,
      farm:farms (
        id,
        name,
        location,
        logo_url,
        is_suspended
      )
    `)
    .eq('user_id', userId)
    .order('joined_at', { ascending: true });

  if (error) throw error;
  return data ?? [];
}

export function buildInviteLink(token) {
  return `${window.location.origin}/invite/${token}`;
}
