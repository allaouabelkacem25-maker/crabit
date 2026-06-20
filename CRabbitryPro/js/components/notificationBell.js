import { appState } from '../state/appState.js';
import { on, off, EVENTS } from '../state/stateEvents.js';
import { markAsRead, markAllAsRead } from '../services/notifications.service.js';

let _container = null;
let _unsubscribe = null;

export function initNotificationBell(container) {
  _container = container;

  const handler = () => updateBadge();
  on(EVENTS.NOTIFICATION_ADDED,   handler);
  on(EVENTS.NOTIFICATION_READ,    handler);
  on(EVENTS.NOTIFICATIONS_LOADED, handler);

  _unsubscribe = () => {
    off(EVENTS.NOTIFICATION_ADDED,   handler);
    off(EVENTS.NOTIFICATION_READ,    handler);
    off(EVENTS.NOTIFICATIONS_LOADED, handler);
  };

  updateBadge();
  return { destroy };
}

export function destroy() {
  _unsubscribe?.();
  _container = null;
}

export function updateBadge() {
  if (!_container) return;

  const badge   = _container.querySelector('[data-badge="notifications"]');
  const trigger = _container.querySelector('#notification-trigger');
  const count   = appState.unreadNotificationCount;

  if (badge) {
    badge.textContent = count > 99 ? '99+' : String(count);
    badge.hidden      = count === 0;
  }

  if (trigger) {
    trigger.setAttribute(
      'aria-label',
      count > 0
        ? `${count} unread notification${count !== 1 ? 's' : ''}`
        : 'Notifications'
    );
  }
}

export function buildNotificationPanel(onClose) {
  const notifications = appState.notifications.slice(0, 10);
  const unread        = appState.unreadNotificationCount;

  const panel = document.createElement('div');
  panel.id            = 'notification-panel';
  panel.className     = 'dropdown dropdown--right';
  panel.style.cssText = 'right:0;top:calc(100% + 8px);min-width:320px;max-height:420px;overflow-y:auto;';
  panel.setAttribute('role', 'listbox');
  panel.setAttribute('aria-label', 'Notifications');

  panel.innerHTML = `
    <div style="display:flex;align-items:center;justify-content:space-between;padding:var(--space-3) var(--space-3) var(--space-2);border-bottom:1px solid var(--border);">
      <p class="text-sm font-semi text-primary">Notifications</p>
      ${unread > 0
        ? `<button class="btn btn--ghost btn--sm" id="bell-mark-all">Mark all read</button>`
        : ''
      }
    </div>

    ${notifications.length === 0
      ? `<div style="padding:var(--space-8) var(--space-4);text-align:center;">
           <p class="text-sm text-tertiary">No notifications yet</p>
         </div>`
      : `<div>
           ${notifications.map(n => buildNotificationItem(n)).join('')}
         </div>`
    }

    <div style="padding:var(--space-2);border-top:1px solid var(--border);">
      <a href="/alerts" data-link class="btn btn--ghost btn--sm w-full" style="justify-content:center;">View all alerts</a>
    </div>
  `;

  panel.querySelector('#bell-mark-all')?.addEventListener('click', async () => {
    await markAllAsRead();
    onClose?.();
  });

  panel.querySelectorAll('[data-notif-id]').forEach(item => {
    item.addEventListener('click', async () => {
      const id = item.dataset.notifId;
      if (!item.dataset.read) {
        await markAsRead(id);
        item.style.backgroundColor = '';
        item.querySelector('.notif-dot')?.remove();
        item.dataset.read = 'true';
      }
    });
  });

  return panel;
}

function buildNotificationItem(n) {
  return `
    <div
      class="dropdown__item"
      data-notif-id="${escAttr(n.id)}"
      data-read="${n.is_read ? 'true' : ''}"
      role="option"
      tabindex="0"
      style="align-items:flex-start;gap:var(--space-3);${!n.is_read ? 'background-color:var(--accent-subtle);' : ''}"
    >
      <div style="flex:1;min-width:0;">
        <p class="text-sm text-primary line-clamp-2" style="white-space:normal;">${escHtml(n.message)}</p>
        <p class="text-xs text-tertiary mt-1">${formatRelativeTime(n.created_at)}</p>
      </div>
      ${!n.is_read
        ? `<span class="notif-dot" style="width:6px;height:6px;margin-top:6px;background:var(--accent);border-radius:50%;flex-shrink:0;" aria-hidden="true"></span>`
        : ''
      }
    </div>
  `;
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

function escHtml(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;')
    .replace(/>/g, '&gt;').replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function escAttr(s) {
  return String(s ?? '').replace(/"/g, '&quot;');
}
