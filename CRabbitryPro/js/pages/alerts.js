import { getAlerts, resolveAlert, resolveAllAlerts, loadAlertsIntoState, ALERT_SEVERITY_LABELS, ALERT_TYPE_LABELS, ALERT_SEVERITY_VARIANT } from '../services/alerts.service.js';
import { isOwner } from '../state/permissions.js';
import { showToast } from '../components/toast.js';
import { confirmModal } from '../components/modal.js';
import { showSectionLoader, showEmptyState, showErrorState } from '../components/loader.js';
import { on, off, EVENTS } from '../state/stateEvents.js';
import { updateTopbarBreadcrumb } from '../components/topbar.js';
import { appState } from '../state/appState.js';

let filters = { resolved: false, severity: 'all' };

export default async function render(container) {
  updateTopbarBreadcrumb('alerts');
  filters = { resolved: false, severity: 'all' };

  container.innerHTML = `
    <div class="page page-enter">
      <div class="page__header">
        <div class="page__header-left">
          <h1 class="page__title">Alerts</h1>
          <p class="page__subtitle" id="alert-count">Loading…</p>
        </div>
        <div class="page__actions">
          ${isOwner() ? `<button class="btn btn--secondary" id="resolve-all-btn">Resolve all</button>` : ''}
        </div>
      </div>

      <div class="tabs mb-6" role="tablist" aria-label="Alert status">
        <button class="tab is-active" role="tab" aria-selected="true"  data-tab="active"   >Active</button>
        <button class="tab"           role="tab" aria-selected="false" data-tab="resolved" >Resolved</button>
      </div>

      <div style="display:flex;align-items:center;gap:var(--space-3);margin-bottom:var(--space-6);">
        <select class="select" id="filter-severity" style="width:auto;" aria-label="Filter by severity">
          <option value="all">All severities</option>
          <option value="critical">Critical</option>
          <option value="warning">Warning</option>
          <option value="info">Info</option>
        </select>
      </div>

      <div id="alert-list"></div>
    </div>
  `;

  const listEl  = container.querySelector('#alert-list');
  const countEl = container.querySelector('#alert-count');
  showSectionLoader(listEl, 4);

  wireTabs(container, listEl, countEl);
  wireFilters(container, listEl, countEl);
  container.querySelector('#resolve-all-btn')?.addEventListener('click', () => handleResolveAll(listEl, countEl));

  await loadAlerts(listEl, countEl);

  const alertHandler = ({ alert }) => {
    const activeList = container.querySelector('#alert-list');
    if (!activeList || filters.resolved) return;
    prependAlertCard(activeList, alert);
    updateCount(countEl);
  };

  on(EVENTS.ALERT_ADDED, alertHandler);
  container.addEventListener('unmount', () => off(EVENTS.ALERT_ADDED, alertHandler));
}

async function loadAlerts(listEl, countEl) {
  showSectionLoader(listEl, 4);
  try {
    const alerts = await getAlerts(filters);
    renderAlerts(listEl, alerts);
    updateCount(countEl);
  } catch {
    showErrorState(listEl, { message: 'Could not load alerts.', onRetry: () => loadAlerts(listEl, countEl) });
  }
}

function updateCount(countEl) {
  const count = appState.unreadAlertCount;
  if (countEl) {
    countEl.textContent = count > 0
      ? `${count} unresolved alert${count !== 1 ? 's' : ''}`
      : 'No active alerts';
  }
}

function wireTabs(container, listEl, countEl) {
  container.querySelectorAll('[data-tab]').forEach(btn => {
    btn.addEventListener('click', () => {
      container.querySelectorAll('[data-tab]').forEach(b => {
        b.classList.toggle('is-active', b === btn);
        b.setAttribute('aria-selected', b === btn ? 'true' : 'false');
      });
      filters.resolved = btn.dataset.tab === 'resolved';
      const resolveAllBtn = container.querySelector('#resolve-all-btn');
      if (resolveAllBtn) resolveAllBtn.hidden = filters.resolved;
      loadAlerts(listEl, countEl);
    });
  });
}

function wireFilters(container, listEl, countEl) {
  container.querySelector('#filter-severity').addEventListener('change', e => {
    filters.severity = e.target.value;
    loadAlerts(listEl, countEl);
  });
}

function renderAlerts(listEl, alerts) {
  if (alerts.length === 0) {
    showEmptyState(listEl, {
      icon:  '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>',
      title: filters.resolved ? 'No resolved alerts' : 'No active alerts',
      body:  filters.resolved ? 'Resolved alerts will appear here.' : 'Your farm is looking good. Alerts will appear here when action is needed.',
    });
    return;
  }

  listEl.innerHTML = `<div style="display:flex;flex-direction:column;gap:var(--space-3);" id="alerts-cards">
    ${alerts.map(a => buildAlertCard(a)).join('')}
  </div>`;

  if (isOwner() && !filters.resolved) {
    listEl.querySelectorAll('[data-resolve-id]').forEach(btn => {
      btn.addEventListener('click', async () => {
        await handleResolve(btn.dataset.resolveId, btn);
      });
    });
  }
}

function buildAlertCard(alert) {
  const variant = ALERT_SEVERITY_VARIANT[alert.severity] || 'info';
  const typeLabel = ALERT_TYPE_LABELS[alert.type] || alert.type;

  return `
    <div
      class="card card--sm"
      data-alert-id="${esc(alert.id)}"
      style="display:flex;align-items:flex-start;gap:var(--space-4);border-left:3px solid var(--${variant === 'danger' ? 'danger' : variant === 'warning' ? 'warning' : 'info'});"
    >
      <div style="flex-shrink:0;margin-top:2px;">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--${variant === 'danger' ? 'danger' : variant === 'warning' ? 'warning' : 'info'})" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          ${alert.severity === 'critical' || alert.severity === 'warning'
            ? '<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><line x1="12" x2="12" y1="9" y2="13"/><line x1="12" x2="12.01" y1="17" y2="17"/>'
            : '<circle cx="12" cy="12" r="10"/><line x1="12" x2="12" y1="8" y2="8"/><line x1="12" x2="12" y1="12" y2="16"/>'
          }
        </svg>
      </div>

      <div style="flex:1;min-width:0;">
        <div style="display:flex;align-items:center;gap:var(--space-2);margin-bottom:var(--space-2);">
          <span class="badge badge--${variant}">${escHtml(ALERT_SEVERITY_LABELS[alert.severity] || alert.severity)}</span>
          <span class="badge badge--neutral">${escHtml(typeLabel)}</span>
          <span class="text-xs text-tertiary">${formatRelativeTime(alert.created_at)}</span>
        </div>
        <p class="text-sm text-primary" style="line-height:var(--leading-normal);">${escHtml(alert.message)}</p>
      </div>

      ${isOwner() && !alert.is_resolved ? `
        <button
          class="btn btn--ghost btn--sm"
          data-resolve-id="${esc(alert.id)}"
          aria-label="Resolve alert"
          style="flex-shrink:0;"
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>
          Resolve
        </button>
      ` : alert.is_resolved ? `
        <span class="badge badge--neutral" style="flex-shrink:0;">Resolved</span>
      ` : ''}
    </div>
  `;
}

function prependAlertCard(listEl, alert) {
  const cards = listEl.querySelector('#alerts-cards');
  if (!cards) {
    listEl.innerHTML = `<div style="display:flex;flex-direction:column;gap:var(--space-3);" id="alerts-cards">
      ${buildAlertCard(alert)}
    </div>`;
    rewireResolveButtons(listEl);
    return;
  }

  const div = document.createElement('div');
  div.innerHTML = buildAlertCard(alert);
  const card = div.firstElementChild;
  cards.prepend(card);

  card.querySelector('[data-resolve-id]')?.addEventListener('click', async (e) => {
    const btn = e.currentTarget;
    await handleResolve(btn.dataset.resolveId, btn);
  });
}

function rewireResolveButtons(listEl) {
  if (!isOwner()) return;
  listEl.querySelectorAll('[data-resolve-id]').forEach(btn => {
    btn.addEventListener('click', async () => {
      await handleResolve(btn.dataset.resolveId, btn);
    });
  });
}

async function handleResolve(id, btn) {
  btn.classList.add('is-loading');
  btn.disabled = true;

  try {
    await resolveAlert(id);
    const card = document.querySelector(`[data-alert-id="${esc(id)}"]`);
    card?.remove();
    showToast({ type: 'success', title: 'Alert resolved' });

    const listEl  = document.querySelector('#alert-list');
    const countEl = document.querySelector('#alert-count');
    if (listEl && document.querySelector('#alerts-cards')?.children.length === 0) {
      showEmptyState(listEl, {
        title: 'No active alerts',
        body:  'Your farm is looking good.',
      });
    }
    updateCount(countEl);
  } catch (err) {
    btn.classList.remove('is-loading');
    btn.disabled = false;
    showToast({ type: 'error', title: 'Could not resolve alert', message: err?.message ?? 'Please try again.' });
  }
}

async function handleResolveAll(listEl, countEl) {
  const count = appState.unreadAlertCount;
  if (count === 0) return;

  const ok = await confirmModal({
    title:        'Resolve all alerts',
    message:      `Mark all ${count} active alert${count !== 1 ? 's' : ''} as resolved?`,
    confirmLabel: 'Resolve all',
  });
  if (!ok) return;

  try {
    await resolveAllAlerts();
    showEmptyState(listEl, { title: 'No active alerts', body: 'Your farm is looking good.' });
    updateCount(countEl);
    showToast({ type: 'success', title: 'All alerts resolved' });
  } catch (err) {
    showToast({ type: 'error', title: 'Could not resolve alerts', message: err?.message ?? 'Please try again.' });
  }
}

function formatRelativeTime(dateStr) {
  if (!dateStr) return '';
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1)   return 'Just now';
  if (mins < 60)  return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24)   return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 7)   return `${days}d ago`;
  return new Date(dateStr).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

function escHtml(s) { return String(s ?? '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#039;'); }
function esc(s)     { return String(s ?? '').replace(/"/g,'&quot;'); }
