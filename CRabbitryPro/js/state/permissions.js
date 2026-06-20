import { appState } from './appState.js';

export function can(module, action) {
  if (!appState.role) return false;
  if (appState.user?.is_super_admin) return true;
  if (appState.role === 'owner') return true;

  const modulePerms = appState.permissions?.[module];
  if (!modulePerms) return false;

  return modulePerms[action] === true;
}

export function canAny(module, actions) {
  return actions.some(action => can(module, action));
}

export function canAll(module, actions) {
  return actions.every(action => can(module, action));
}

export function isOwner() {
  return appState.role === 'owner' || appState.user?.is_super_admin === true;
}

export function isSuperAdmin() {
  return appState.user?.is_super_admin === true;
}

export function isWorker() {
  return appState.role === 'worker';
}

export function getDefaultWorkerPermissions() {
  return {
    rabbits:  { view: true,  create: false, edit: false, delete: false },
    health:   { view: true,  create: false, edit: false, delete: false },
    feeding:  { view: true,  create: false, edit: false, delete: false },
    breeding: { view: true,  create: false, edit: false, delete: false },
    finance:  { view: false, create: false, edit: false, delete: false },
    reports:  { view: true,  create: false },
    settings: { view: false, edit: false },
  };
}

export function getFullWorkerPermissions() {
  return {
    rabbits:  { view: true, create: true, edit: true, delete: false },
    health:   { view: true, create: true, edit: true, delete: false },
    feeding:  { view: true, create: true, edit: true, delete: false },
    breeding: { view: true, create: true, edit: true, delete: false },
    finance:  { view: false, create: false, edit: false, delete: false },
    reports:  { view: true,  create: true },
    settings: { view: false, edit: false },
  };
}
