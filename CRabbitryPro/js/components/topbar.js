import { appState } from '../state/appState.js';
import { navigate } from '../router/router.js';
import { signOut } from '../auth/auth.service.js';
import { on, EVENTS } from '../state/stateEvents.js';
import { showToast } from './toast.js';

const ROUTE_LABELS = {
  'dashboard':        'Dashboard',
  'rabbits':          'Rabbits',
  'rabbit-profile':   'Rabbit Profile',
  'breeding':         'Breeding',
  'health':           'Health',
  'feeding':          'Feeding',
  'finance':          'Finance',
  'alerts':           'Alerts',
  'reports':          'Reports',
  'settings-farm':    'Farm Settings',
  'settings-account': 'Account Settings',
  'admin':            'Admin Panel',
  'onboarding':       'Setup',
};

export function renderTopbar() {
  const container = document.getElementById('topbar-container');
  if (!container || !appState.user) return;

  container.innerHTML = buildTopbarHTML();
  wireTopbarEvents(container);

  on(EVENTS.NOTIFICATION_ADDED,   () => updateNotificationBadge(container));
  on(EVENTS.NOTIFICATION_READ,    () => updateNotificationBadge(container));
  on(EVENTS.NOTIFICATIONS_LOADED, () => updateNotificationBadge(container));
}

function buildTopbarHTML() {
  const user     = appState.user;
  const unread   = appState.unreadNotificationCount;
  const initials = getInitials(user?.full_name || user?.email || '');

  return `
    <div class="topbar">
      <div class="topbar__left">
        <button class="mobile-menu-toggle" id="mobile-menu-toggle" aria-label="Open navigation menu" aria-expanded="false">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <line x1="4" x2="20" y1="12" y2="12"/>
            <line x1="4" x2="20" y1="6"  y2="6"/>
            <line x1="4" x2="20" y1="18" y2="18"/>
          </svg>
        </button>

        <nav class="topbar__breadcrumb" aria-label="Breadcrumb">
          <span class="topbar__breadcrumb-item" id="topbar-farm-name">${escapeHtml(appState.currentFarm?.name || '')}</span>
          <span class="topbar__breadcrumb-sep" aria-hidden="true">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
              <path d="m9 18 6-6-6-6"/>
            </svg>
          </span>
          <span class="topbar__breadcrumb-item topbar__breadcrumb-item--current" id="topbar-page-label" aria-current="page">
            ${escapeHtml(getCurrentPageLabel())}
          </span>
        </nav>
      </div>

      <div class="topbar__right">
        <div class="relative" id="notification-wrap">
          <button
            class="btn btn--ghost btn--icon"
            id="notification-trigger"
            aria-label="${unread > 0 ? `${unread} unread notification${unread !== 1 ? 's' : ''}` : 'Notifications'}"
            aria-haspopup="true"
            aria-expanded="false"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/>
              <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>
            </svg>
            <span
              class="sidebar__nav-badge"
              data-badge="notifications"
              style="position:absolute;top:4px;right:4px;min-width:16px;padding:0 4px;font-size:10px;"
              ${unread === 0 ? 'hidden' : ''}
            >${unread > 99 ? '99+' : unread}</span>
          </button>
        </div>

        <div class="relative" id="user-menu-wrap">
          <button
            class="btn btn--ghost btn--icon"
            id="user-menu-trigger"
            aria-label="User menu"
            aria-haspopup="true"
            aria-expanded="false"
            style="border-radius:var(--radius-pill);width:32px;height:32px;padding:0;"
          >
            ${appState.user?.avatar_url
              ? `<img src="${escapeAttr(appState.user.avatar_url)}" alt="${escapeAttr(appState.user.full_name || '')}" class="avatar avatar--md" style="pointer-events:none;">`
              : `<div class="avatar-placeholder avatar-placeholder--md" style="pointer-events:none;">${escapeHtml(initials)}</div>`
            }
          </button>
        </div>
      </div>
    </div>
  `;
}

function wireTopbarEvents(container) {
  container.querySelector('#mobile-menu-toggle')?.addEventListener('click', toggleMobileSidebar);

  const notifTrigger = container.querySelector('#notification-trigger');
  notifTrigger?.addEventListener('click', (e) => {
    e.stopPropagation();
    toggleNotificationPanel(notifTrigger, container.querySelector('#notification-wrap'));
  });

  const userTrigger = container.querySelector('#user-menu-trigger');
  userTrigger?.addEventListener('click', (e) => {
    e.stopPropagation();
    toggleUserMenu(userTrigger, container.querySelector('#user-menu-wrap'));
  });
}

function toggleMobileSidebar() {
  const sidebar = document.getElementById('sidebar');
  const toggle  = document.getElementById('mobile-menu-toggle');
  const isOpen  = sidebar?.classList.contains('is-open');

  if (isOpen) {
    closeMobileSidebar();
    return;
  }

  sidebar?.classList.add('is-open');
  toggle?.setAttribute('aria-expanded', 'true');

  let overlay = document.getElementById('sidebar-overlay');
  if (!overlay) {
    overlay = document.createElement('div');
    overlay.id        = 'sidebar-overlay';
    overlay.className = 'sidebar-overlay is-visible';
    overlay.setAttribute('aria-hidden', 'true');
    document.body.appendChild(overlay);
  }
  overlay.addEventListener('click', closeMobileSidebar, { once: true });
}

function closeMobileSidebar() {
  document.getElementById('sidebar')?.classList.remove('is-open');
  document.getElementById('mobile-menu-toggle')?.setAttribute('aria-expanded', 'false');
  document.getElementById('sidebar-overlay')?.remove();
}

function toggleNotificationPanel(trigger, wrap) {
  const existing = document.getElementById('notification-panel');
  if (existing) {
    existing.remove();
    trigger.setAttribute('aria-expanded', 'false');
    return;
  }

  trigger.setAttribute('aria-expanded', 'true');

  const notifications = appState.notifications.slice(0, 10);
  const panel         = document.createElement('div');
  panel.id            = 'notification-panel';
  panel.className     = 'dropdown dropdown--right';
  panel.style.cssText = 'right:0;top:calc(100% + 8px);min-width:320px;max-height:400px;overflow-y:auto;';
  panel.setAttribute('role', 'listbox');
  panel.setAttribute('aria-label', 'Notifications');

  panel.innerHTML = `
    <div class="flex-between px-3 py-2" style="border-bottom:1px solid var(--border);">
      <p class="text-sm font-semi text-primary">Notifications</p>
      ${appState.unreadNotificationCount > 0
        ? `<button class="btn btn--ghost btn--sm" id="mark-all-read">Mark all read</button>`
        : ''
      }
    </div>
    ${notifications.length === 0
      ? `<div class="empty-state" style="padding:var(--space-8) var(--space-4);">
           <p class="text-sm text-tertiary">No notifications yet</p>
         </div>`
      : notifications.map(n => `
          <div
            class="dropdown__item"
            data-notif-id="${escapeAttr(n.id)}"
            style="align-items:flex-start;gap:var(--space-3);${!n.is_read ? 'background-color:var(--accent-subtle);' : ''}"
            role="option"
            tabindex="0"
          >
            <div class="flex-col gap-1 flex-1 min-w-0">
              <p class="text-sm text-primary line-clamp-2" style="white-space:normal;">${escapeHtml(n.message)}</p>
              <p class="text-xs text-tertiary">${formatRelativeTime(n.created_at)}</p>
            </div>
            ${!n.is_read
              ? `<span style="width:6px;height:6px;margin-top:6px;background:var(--accent);border-radius:50%;flex-shrink:0;" aria-hidden="true"></span>`
              : ''
            }
          </div>
        `).join('')
    }
    <div style="padding:var(--space-2);border-top:1px solid var(--border);">
      <a href="/alerts" data-link class="btn btn--ghost btn--sm w-full" style="justify-content:center;">View all alerts</a>
    </div>
  `;

  wrap.appendChild(panel);

  panel.querySelector('#mark-all-read')?.addEventListener('click', async () => {
    const { markAllAsRead } = await import('../services/notifications.service.js');
    await markAllAsRead();
    panel.remove();
    trigger.setAttribute('aria-expanded', 'false');
  });

  panel.querySelectorAll('[data-notif-id]').forEach(el => {
    el.addEventListener('click', async () => {
      const { markAsRead } = await import('../services/notifications.service.js');
      await markAsRead(el.dataset.notifId);
      el.style.backgroundColor = '';
      el.querySelector('span[aria-hidden]')?.remove();
    });
  });

  closeOnOutsideClick(panel, trigger, 'notification-panel', () => {
    trigger.setAttribute('aria-expanded', 'false');
  });
}

function toggleUserMenu(trigger, wrap) {
  const existing = document.getElementById('user-menu-dropdown');
  if (existing) {
    existing.remove();
    trigger.setAttribute('aria-expanded', 'false');
    return;
  }

  trigger.setAttribute('aria-expanded', 'true');

  const user     = appState.user;
  const dropdown = document.createElement('div');
  dropdown.id            = 'user-menu-dropdown';
  dropdown.className     = 'dropdown dropdown--right';
  dropdown.style.cssText = 'right:0;top:calc(100% + 8px);min-width:200px;';

  dropdown.innerHTML = `
    <div style="padding:var(--space-3) var(--space-3) var(--space-2);">
      <p class="text-sm font-medium text-primary truncate">${escapeHtml(user?.full_name || 'User')}</p>
      <p class="text-xs text-tertiary truncate">${escapeHtml(user?.email || '')}</p>
    </div>
    <div class="dropdown__divider"></div>
    <button class="dropdown__item" id="user-menu-account">
      <svg class="dropdown__item__icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>
      </svg>
      Account settings
    </button>
    <div class="dropdown__divider"></div>
    <button class="dropdown__item dropdown__item--danger" id="user-menu-signout">
      <svg class="dropdown__item__icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/>
        <polyline points="16 17 21 12 16 7"/>
        <line x1="21" x2="9" y1="12" y2="12"/>
      </svg>
      Sign out
    </button>
  `;

  wrap.appendChild(dropdown);

  dropdown.querySelector('#user-menu-account')?.addEventListener('click', () => {
    dropdown.remove();
    trigger.setAttribute('aria-expanded', 'false');
    navigate('/settings/account');
  });

  dropdown.querySelector('#user-menu-signout')?.addEventListener('click', async () => {
    dropdown.remove();
    try { await signOut(); } catch {
      showToast({ type: 'error', title: 'Sign out failed', message: 'Please try again.' });
    }
  });

  closeOnOutsideClick(dropdown, trigger, 'user-menu-dropdown', () => {
    trigger.setAttribute('aria-expanded', 'false');
  });
}

function updateNotificationBadge(container) {
  const badge   = container?.querySelector('[data-badge="notifications"]');
  const trigger = container?.querySelector('#notification-trigger');
  if (!badge) return;

  const count       = appState.unreadNotificationCount;
  badge.textContent = count > 99 ? '99+' : String(count);
  badge.hidden      = count === 0;

  if (trigger) {
    trigger.setAttribute(
      'aria-label',
      count > 0
        ? `${count} unread notification${count !== 1 ? 's' : ''}`
        : 'Notifications'
    );
  }
}

export function updateTopbarBreadcrumb(routeId, extra) {
  const label    = document.getElementById('topbar-page-label');
  const farmName = document.getElementById('topbar-farm-name');

  if (label)    label.textContent    = extra || ROUTE_LABELS[routeId] || '';
  if (farmName) farmName.textContent = appState.currentFarm?.name || '';
}

function getCurrentPageLabel() {
  const first = window.location.pathname.split('/').filter(Boolean)[0];
  const map = {
    dashboard: 'Dashboard', rabbits: 'Rabbits', breeding: 'Breeding',
    health: 'Health',       feeding: 'Feeding', finance: 'Finance',
    alerts: 'Alerts',       reports: 'Reports', settings: 'Settings',
    admin: 'Admin Panel',   onboarding: 'Setup',
  };
  return map[first] || 'Dashboard';
}

function closeOnOutsideClick(panel, trigger, id, onClose) {
  const handler = (e) => {
    if (!panel.contains(e.target) && e.target !== trigger) {
      document.getElementById(id)?.remove();
      onClose?.();
      document.removeEventListener('click', handler);
    }
  };
  setTimeout(() => document.addEventListener('click', handler), 0);
}

function formatRelativeTime(dateStr) {
  if (!dateStr) return '';
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1)  return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24)  return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 7)  return `${days}d ago`;
  return new Date(dateStr).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

function getInitials(str) {
  return str.split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0].toUpperCase()).join('');
}

function escapeHtml(str) {
  return String(str ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;')
    .replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#039;');
}

function escapeAttr(str) {
  return String(str ?? '').replace(/"/g, '&quot;');
}
