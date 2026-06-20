import { supabase } from '../supabase/client.js';
import { appState, setUser, setFarms, setCurrentFarm, getStoredFarmId, resetState } from '../state/appState.js';
import { emit, EVENTS } from '../state/stateEvents.js';

async function loadUserRecord(authUser) {
  const { data, error } = await supabase
    .from('users')
    .select('id, email, full_name, avatar_url, is_super_admin')
    .eq('id', authUser.id)
    .single();

  if (error) throw error;
  return data;
}

async function loadFarmMemberships(userId) {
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

export async function initAuthState() {
  const { data: { session } } = await supabase.auth.getSession();

  if (session?.user) {
    await hydrateFromSession(session.user);
  }

  emit(EVENTS.AUTH_READY, { hasSession: !!session });

  supabase.auth.onAuthStateChange(async (event, session) => {
    if (event === 'SIGNED_IN' && session?.user) {
      await hydrateFromSession(session.user);
      emit(EVENTS.AUTH_SIGNED_IN, { user: appState.user });
      return;
    }

    if (event === 'SIGNED_OUT') {
      resetState();
      emit(EVENTS.AUTH_SIGNED_OUT);
      return;
    }

    if (event === 'USER_UPDATED' && session?.user) {
      const userRecord = await loadUserRecord(session.user);
      setUser(userRecord);
      emit(EVENTS.USER_UPDATED, { user: userRecord });
      return;
    }

    if (event === 'TOKEN_REFRESHED') {
      return;
    }
  });
}

async function hydrateFromSession(authUser) {
  const [userRecord, memberships] = await Promise.all([
    loadUserRecord(authUser),
    loadFarmMemberships(authUser.id),
  ]);

  setUser(userRecord);
  setFarms(memberships);

  if (memberships.length > 0) {
    const storedId  = getStoredFarmId();
    const validId   = memberships.find(m => m.farm_id === storedId)?.farm_id;
    const targetId  = validId ?? memberships[0].farm_id;
    setCurrentFarm(targetId);
  }

  emit(EVENTS.FARMS_LOADED, { farms: memberships });
}
