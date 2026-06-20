import { appState } from '../state/appState.js';
import { setCurrentFarm, resetFarmState } from '../state/appState.js';
import { emit, on, EVENTS } from '../state/stateEvents.js';
import { navigate } from '../router/router.js';
import { can, isOwner, isSuperAdmin } from '../state/permissions.js';
import { signOut } from '../auth/auth.service.js';
import { showToast } from './toast.js';
import { loadAlertsIntoState } from '../services/alerts.service.js';
import { loadNotificationsIntoState } from '../services/notifications.service.js';

const NAV_ITEMS = [
  { id: 'dashboard',        label: 'Dashboard',    icon: 'layout-dashboard', path: '/dashboard' },
  { id: 'rabbits',          label: 'Rabbits',       icon: 'rabbit',           path: '/rabbits' },
  { id: 'breeding',         label: 'Breeding',      icon: 'git-merge',        path: '/breeding' },
  { id: 'health',           label: 'Health',        icon: 'heart-pulse',      path: '/health' },
  { id: 'feeding',          label: 'Feeding',       icon: 'wheat',            path: '/feeding' },
  { id: 'finance',          label: 'Finance',       icon: 'circle-dollar-sign', path: '/finance',  ownerOnly: true },
  { id: 'alerts',           label: 'Alerts',        icon: 'bell',             path: '/alerts',   badge: 'alerts' },
  { id: 'reports',          label: 'Reports',       icon: 'file-text',        path: '/reports' },
];

const BOTTOM_ITEMS = [
  { id: 'settings-farm',    label: 'Farm Settings', icon: 'settings',         path: '/settings/farm',    ownerOnly: true },
  { id: 'settings-account', label: 'Account',       icon: 'user',             path: '/settings/account' },
  { id: 'admin',            label: 'Admin Panel',   icon: 'shield',           path: '/admin',            superAdminOnly: true },
];

export function renderSidebar() {
  const sidebar = document.getElementById('sidebar');
  if (!sidebar || !appState.user) return;

  sidebar.innerHTML = buildSidebarHTML();
  wireSidebarEvents(sidebar);
  updateActiveItem();
}

function buildSidebarHTML() {
  const farm     = appState.currentFarm;
  const user     = appState.user;
  const initials = getInitials(user?.full_name || user?.email || '');

  return `
    <div class="sidebar__logo">
      <div class="sidebar__logo-mark" aria-hidden="true">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#0F1117" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
          <path d="M12 2a7 7 0 0 1 7 7c0 4-3 6-3 9H8c0-3-3-5-3-9a7 7 0 0 1 7-7z"/>
          <path d="M8 18h8"/><path d="M10 22h4"/>
        </svg>
      </div>
      <span class="sidebar__logo-text">RabbitryPro</span>
    </div>

    <div class="sidebar__farm-switcher">
      ${buildFarmSwitcher()}
    </div>

    <nav class="sidebar__nav" aria-label="Main navigation">
      <div class="sidebar__nav-group">
        ${NAV_ITEMS.filter(item => !item.ownerOnly || isOwner()).map(buildNavItem).join('')}
      </div>
    </nav>

    <div class="sidebar__footer">
      <div class="sidebar__nav-group">
        ${BOTTOM_ITEMS.filter(item => {
          if (item.superAdminOnly) return isSuperAdmin();
          if (item.ownerOnly)      return isOwner();
          return true;
        }).map(buildNavItem).join('')}

        <button class="sidebar__nav-item" id="sidebar-signout" aria-label="Sign out">
          <svg class="sidebar__nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
            <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/>
            <polyline points="16 17 21 12 16 7"/>
            <line x1="21" x2="9" y1="12" y2="12"/>
          </svg>
          <span>Sign out</span>
        </button>
      </div>
    </div>
  `;
}

function buildFarmSwitcher() {
  const farm     = appState.currentFarm;
  const farms    = appState.farms;
  const hasMany  = farms.length > 1;

  return `
    <button
      class="sidebar__nav-item w-full"
      id="farm-switcher-trigger"
      aria-haspopup="${hasMany ? 'listbox' : 'false'}"
      aria-expanded="false"
      style="padding: var(--space-2) var(--space-3);"
    >
      <div class="flex-center shrink-0" style="width:28px;height:28px;background:var(--accent-subtle);border-radius:var(--radius-sm);">
        ${farm?.logo_url
          ? `<img src="${escapeAttr(farm.logo_url)}" alt="" width="28" height="28" style="border-radius:var(--radius-sm);object-fit:cover;">`
          : `<span style="font-size:var(--text-xs);font-weight:var(--weight-bold);color:var(--accent);">${getInitials(farm?.name || '')}</span>`
        }
      </div>
      <div class="flex-col min-w-0 flex-1">
        <span class="truncate text-sm font-medium text-primary">${escapeHtml(farm?.name || 'No farm')}</span>
        <span class="text-xs text-tertiary capitalize">${escapeHtml(appState.role || '')}</span>
      </div>
      ${hasMany ? `
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="color:var(--text-tertiary);flex-shrink:0;">
          <path d="m7 15 5 5 5-5"/><path d="m7 9 5-5 5 5"/>
        </svg>
      ` : ''}
    </button>
  `;
}

function buildNavItem(item) {
  const icon  = getLucideIcon(item.icon);
  const badge = item.badge === 'alerts' && appState.unreadAlertCount > 0
    ? `<span class="sidebar__nav-badge" data-badge="alerts">${appState.unreadAlertCount > 99 ? '99+' : appState.unreadAlertCount}</span>`
    : item.badge === 'alerts'
      ? `<span class="sidebar__nav-badge" data-badge="alerts" hidden></span>`
      : '';

  return `
    <a
      href="${escapeAttr(item.path)}"
      data-link
      data-route="${escapeAttr(item.id)}"
      class="sidebar__nav-item"
      aria-label="${escapeAttr(item.label)}"
    >
      <svg class="sidebar__nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        ${icon}
      </svg>
      <span>${escapeHtml(item.label)}</span>
      ${badge}
    </a>
  `;
}

function wireSidebarEvents(sidebar) {
  const signOutBtn = sidebar.querySelector('#sidebar-signout');
  if (signOutBtn) {
    signOutBtn.addEventListener('click', handleSignOut);
  }

  const farmTrigger = sidebar.querySelector('#farm-switcher-trigger');
  if (farmTrigger && appState.farms.length > 1) {
    farmTrigger.addEventListener('click', (e) => {
      e.stopPropagation();
      toggleFarmDropdown(farmTrigger);
    });
  }

  sidebar.querySelectorAll('.sidebar__nav-item[data-route]').forEach(el => {
    el.addEventListener('click', (e) => {
      e.preventDefault();
      const path = el.getAttribute('href');
      if (path) navigate(path);
    });
  });
}

function toggleFarmDropdown(trigger) {
  const existing = document.getElementById('farm-dropdown');
  if (existing) {
    existing.remove();
    trigger.setAttribute('aria-expanded', 'false');
    return;
  }

  trigger.setAttribute('aria-expanded', 'true');

  const dropdown = document.createElement('div');
  dropdown.id        = 'farm-dropdown';
  dropdown.className = 'dropdown';
  dropdown.style.cssText = 'position:absolute;left:var(--space-2);right:var(--space-2);top:auto;z-index:var(--z-dropdown);';

  const items = appState.farms.map(m => `
    <button
      class="dropdown__item${m.farm_id === appState.currentFarmId ? ' is-active' : ''}"
      data-farm-id="${escapeAttr(m.farm_id)}"
      style="${m.farm_id === appState.currentFarmId ? 'color:var(--accent);' : ''}"
    >
      <div style="width:20px;height:20px;background:var(--accent-subtle);border-radius:4px;display:flex;align-items:center;justify-content:center;font-size:9px;font-weight:600;color:var(--accent);flex-shrink:0;">
        ${getInitials(m.farm?.name || '')}
      </div>
      <span class="truncate">${escapeHtml(m.farm?.name || 'Unnamed farm')}</span>
      ${m.farm_id === appState.currentFarmId
        ? `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="margin-left:auto;flex-shrink:0;" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>`
        : ''
      }
    </button>
  `).join('');

  dropdown.innerHTML = `
    <p class="dropdown__label">Switch Farm</p>
    ${items}
  `;

  const switcher = trigger.closest('.sidebar__farm-switcher');
  if (switcher) {
    switcher.style.position = 'relative';
    switcher.appendChild(dropdown);
  }

  dropdown.querySelectorAll('[data-farm-id]').forEach(btn => {
    btn.addEventListener('click', async () => {
      const farmId = btn.dataset.farmId;
      dropdown.remove();
      trigger.setAttribute('aria-expanded', 'false');
      if (farmId !== appState.currentFarmId) {
        await switchFarm(farmId);
      }
    });
  });

  const closeOnOutside = (e) => {
    if (!dropdown.contains(e.target) && e.target !== trigger) {
      dropdown.remove();
      trigger.setAttribute('aria-expanded', 'false');
      document.removeEventListener('click', closeOnOutside);
    }
  };
  setTimeout(() => document.addEventListener('click', closeOnOutside), 0);
}

async function switchFarm(farmId) {
  resetFarmState();
  setCurrentFarm(farmId);
  emit(EVENTS.FARM_SWITCHED, { farmId });

  await Promise.all([
    loadAlertsIntoState(),
    loadNotificationsIntoState(),
  ]);

  renderSidebar();
  navigate('/dashboard', { replace: true });
}

async function handleSignOut() {
  try {
    await signOut();
  } catch {
    showToast({ type: 'error', title: 'Sign out failed', message: 'Please try again.' });
  }
}

export function updateActiveItem() {
  const path    = window.location.pathname;
  const sidebar = document.getElementById('sidebar');
  if (!sidebar) return;

  sidebar.querySelectorAll('.sidebar__nav-item[data-route]').forEach(el => {
    const route    = el.dataset.route;
    const isActive = isRouteActive(route, path);
    el.classList.toggle('is-active', isActive);
    el.setAttribute('aria-current', isActive ? 'page' : 'false');
  });
}

function isRouteActive(routeId, path) {
  const map = {
    'dashboard':        '/dashboard',
    'rabbits':          '/rabbits',
    'rabbit-profile':   '/rabbits',
    'breeding':         '/breeding',
    'health':           '/health',
    'feeding':          '/feeding',
    'finance':          '/finance',
    'alerts':           '/alerts',
    'reports':          '/reports',
    'settings-farm':    '/settings/farm',
    'settings-account': '/settings/account',
    'admin':            '/admin',
  };
  const base = map[routeId];
  return base ? path.startsWith(base) : false;
}

function getInitials(str) {
  return str
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map(w => w[0].toUpperCase())
    .join('');
}

function getLucideIcon(name) {
  const icons = {
    'layout-dashboard':    '<rect width="7" height="9" x="3" y="3" rx="1"/><rect width="7" height="5" x="14" y="3" rx="1"/><rect width="7" height="9" x="14" y="12" rx="1"/><rect width="7" height="5" x="3" y="16" rx="1"/>',
    'rabbit':              '<path d="M20 8.84a10.56 10.56 0 0 0-2.09-5.02 1 1 0 0 0-1.66.17c-.2.42-.26.9-.17 1.37-.84-.22-1.64-.5-2.42-.83A14.9 14.9 0 0 0 12 4a14.9 14.9 0 0 0-2.66.53c-.78.33-1.58.61-2.42.83.09-.48.03-.95-.17-1.37a1 1 0 0 0-1.66-.17A10.56 10.56 0 0 0 3 8.84a7.5 7.5 0 0 0-.08 1c0 4.42 4.03 8 9 8h.17A7.5 7.5 0 0 0 21 9.84a7.5 7.5 0 0 0-.08-1h.08z"/><path d="M10 15c0 1.1-.9 2-2 2s-2-.9-2-2 .9-2 2-2 2 .9 2 2z"/><path d="M14 15c0 1.1.9 2 2 2s2-.9 2-2-.9-2-2-2-2 .9-2 2z"/>',
    'git-merge':           '<circle cx="18" cy="18" r="3"/><circle cx="6" cy="6" r="3"/><path d="M6 21V9a9 9 0 0 0 9 9"/>',
    'heart-pulse':         '<path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/><path d="M3.22 12H9.5l1.5-3 2 4.5 1.5-3H21"/>',
    'wheat':               '<path d="M2 22 16 8"/><path d="M3.47 12.53 5 11l1.53 1.53a3.5 3.5 0 0 1 0 4.94L5 19l-1.53-1.53a3.5 3.5 0 0 1 0-4.94z"/><path d="M7.47 8.53 9 7l1.53 1.53a3.5 3.5 0 0 1 0 4.94L9 15l-1.53-1.53a3.5 3.5 0 0 1 0-4.94z"/><path d="M11.47 4.53 13 3l1.53 1.53a3.5 3.5 0 0 1 0 4.94L13 11l-1.53-1.53a3.5 3.5 0 0 1 0-4.94z"/><path d="M20 2h2v2a4 4 0 0 1-4 4h-2V6a4 4 0 0 1 4-4z"/><path d="M11.47 17.47 13 19l-1.53 1.53a3.5 3.5 0 0 1-4.94 0L5 19l1.53-1.53a3.5 3.5 0 0 1 4.94 0z"/>',
    'circle-dollar-sign':  '<circle cx="12" cy="12" r="10"/><path d="M16 8h-6a2 2 0 1 0 0 4h4a2 2 0 1 1 0 4H8"/><path d="M12 18V6"/>',
    'bell':                '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>',
    'file-text':           '<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/><line x1="10" x2="8" y1="13" y2="13"/><line x1="16" x2="8" y1="17" y2="17"/><line x1="12" x2="8" y1="9" y2="9"/>',
    'settings':            '<path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/>',
    'user':                '<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
    'shield':              '<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/>',
  };
  return icons[name] ?? '<circle cx="12" cy="12" r="3"/>';
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;')
    .replace(/>/g, '&gt;').replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function escapeAttr(str) {
  return String(str ?? '').replace(/"/g, '&quot;');
}
