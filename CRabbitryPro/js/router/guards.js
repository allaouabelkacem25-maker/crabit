import { appState } from '../state/appState.js';

export async function runGuards(guards) {
  for (const guard of guards) {
    const result = await GUARD_MAP[guard]?.();
    if (result) return result;
  }
  return null;
}

const GUARD_MAP = {
  auth:       guardAuth,
  guest:      guardGuest,
  farm:       guardFarm,
  owner:      guardOwner,
  superAdmin: guardSuperAdmin,
};

function guardAuth() {
  if (!appState.user) {
    return { redirect: '/login' };
  }
  return null;
}

function guardGuest() {
  if (appState.user) {
    if (!appState.currentFarmId) {
      return { redirect: '/onboarding' };
    }
    return { redirect: '/dashboard' };
  }
  return null;
}

function guardFarm() {
  if (!appState.farms || appState.farms.length === 0) {
    return { redirect: '/onboarding' };
  }
  if (!appState.currentFarmId) {
    return { redirect: '/onboarding' };
  }
  if (appState.currentFarm?.is_suspended) {
    return { redirect: '/suspended' };
  }
  return null;
}

function guardOwner() {
  if (appState.user?.is_super_admin) return null;
  if (appState.role !== 'owner') {
    return { redirect: '/dashboard' };
  }
  return null;
}

function guardSuperAdmin() {
  if (!appState.user?.is_super_admin) {
    return { redirect: '/dashboard' };
  }
  return null;
}
