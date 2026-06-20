import { supabase } from '../supabase/client.js';

export async function signUp({ email, password, fullName }) {
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: { full_name: fullName },
      emailRedirectTo: `${window.location.origin}/verify-email`,
    },
  });

  if (error) throw error;
  return data;
}

export async function signIn({ email, password }) {
  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });

  if (error) throw error;
  return data;
}

export async function signOut() {
  const { error } = await supabase.auth.signOut();
  if (error) throw error;
}

export async function requestPasswordReset(email) {
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${window.location.origin}/reset-password`,
  });

  if (error) throw error;
}

export async function updatePassword(newPassword) {
  const { data, error } = await supabase.auth.updateUser({
    password: newPassword,
  });

  if (error) throw error;
  return data;
}

export async function updateProfile({ fullName, avatarUrl }) {
  const updates = {};
  if (fullName !== undefined)  updates.full_name  = fullName;
  if (avatarUrl !== undefined) updates.avatar_url = avatarUrl;

  const { data: authData, error: authError } = await supabase.auth.updateUser({
    data: updates,
  });
  if (authError) throw authError;

  const { error: dbError } = await supabase
    .from('users')
    .update({
      ...(fullName !== undefined  && { full_name:  fullName }),
      ...(avatarUrl !== undefined && { avatar_url: avatarUrl }),
    })
    .eq('id', authData.user.id);

  if (dbError) throw dbError;

  return authData.user;
}

export async function getSession() {
  const { data, error } = await supabase.auth.getSession();
  if (error) throw error;
  return data.session;
}

export async function getUser() {
  const { data, error } = await supabase.auth.getUser();
  if (error) throw error;
  return data.user;
}

export async function resendVerificationEmail(email) {
  const { error } = await supabase.auth.resend({
    type: 'signup',
    email,
    options: {
      emailRedirectTo: `${window.location.origin}/verify-email`,
    },
  });

  if (error) throw error;
}

export function parseAuthError(error) {
  const message = error?.message ?? '';

  if (message.includes('Invalid login credentials'))
    return 'Incorrect email or password.';
  if (message.includes('Email not confirmed'))
    return 'Please verify your email before signing in.';
  if (message.includes('User already registered'))
    return 'An account with this email already exists.';
  if (message.includes('Password should be at least'))
    return 'Password must be at least 8 characters.';
  if (message.includes('rate limit') || message.includes('too many'))
    return 'Too many attempts. Please wait a moment and try again.';
  if (message.includes('network') || message.includes('fetch'))
    return 'Network error. Check your connection and try again.';

  return 'Something went wrong. Please try again.';
}
