import { appState } from '../state/appState.js';
import { getRabbitStats } from '../services/rabbits.service.js';
import { getBreedingStats, getUpcomingKindlings } from '../services/breedings.service.js';
import { getCurrentMonthSummary, getPreviousMonthSummary } from '../services/finance.service.js';
import { getAlerts } from '../services/alerts.service.js';
import { getRecentActivity, formatActivityMessage, getActivityIcon } from '../services/activity.service.js';
import { getUpcomingCheckups } from '../services/health.service.js';
import { isOwner } from '../state/permissions.js';
import { on, off, EVENTS } from '../state/stateEvents.js';
import { showStatCardLoader, showSectionLoader, showErrorState } from '../components/loader.js';
import { navigate } from '../router/router.js';
import { updateTopbarBreadcrumb } from '../components/topbar.js';

export default async function render(container) {
  updateTopbarBreadcrumb('dashboard');

  container.innerHTML = `
    <div class="page page-enter">
      <div class="page__header">
        <div class="page__header-left">
          <h1 class="page__title">${escapeHtml(greet())}</h1>
          <p class="page__subtitle">${escapeHtml(appState.currentFarm?.name || '')} &mdash; ${today()}</p>
        </div>
      </div>

      <div id="stats-section" class="mb-8"></div>

      <div class="grid-7-5" style="gap:var(--space-6);">
        <div>
          <div class="section__header">
            <p class="section__title">Recent activity</p>
            <a href="#" data-link class="btn btn--ghost btn--sm text-tertiary" id="view-all-activity" style="display:none;">View all</a>
          </div>
          <div id="activity-section"></div>
        </div>

        <div style="display:flex;flex-direction:column;gap:var(--space-6);">
          <div>
            <div class="section__header">
              <p class="section__title">Active alerts</p>
              <a href="/alerts" data-link class="btn btn--ghost btn--sm text-tertiary">View all</a>
            </div>
            <div id="alerts-section"></div>
          </div>

          <div>
            <div class="section__header">
              <p class="section__title">Upcoming this week</p>
            </div>
            <div id="upcoming-section"></div>
          </div>
        </div>
      </div>
    </div>
  `;

  const statsEl    = container.querySelector('#stats-section');
  const activityEl = container.querySelector('#activity-section');
  const alertsEl   = container.querySelector('#alerts-section');
  const upcomingEl = container.querySelector('#upcoming-section');

  showStatCardLoader(statsEl, isOwner() ? 4 : 3);
  showSectionLoader(activityEl, 4);
  showSectionLoader(alertsEl, 3);
  showSectionLoader(upcomingEl, 2);

  const [
    rabbitStats,
    breedingStats,
    currentMonth,
    prevMonth,
    alerts,
    activity,
    checkups,
    kindlings,
  ] = await Promise.allSettled([
    getRabbitStats(),
    getBreedingStats(),
    isOwner() ? getCurrentMonthSummary() : Promise.resolve(null),
    isOwner() ? getPreviousMonthSummary() : Promise.resolve(null),
    getAlerts({ resolved: false, limit: 5 }),
    getRecentActivity(10),
    getUpcomingCheckups(7),
    getUpcomingKindlings(7),
  ]);

  renderStats(statsEl, rabbitStats, breedingStats, currentMonth, prevMonth);
  renderActivity(activityEl, activity);
  renderAlerts(alertsEl, alerts);
  renderUpcoming(upcomingEl, checkups, kindlings);

  const activityHandler = (payload) => {
    const section = container.querySelector('#activity-section');
    if (!section) return;
    const log = payload?.log;
    if (!log) return;
    const first = section.querySelector('.activity-item');
    if (first) {
      const item = buildActivityItem(log);
      const div  = document.createElement('div');
      div.innerHTML = item;
      first.parentNode.insertBefore(div.firstElementChild, first);
    }
  };

  on(EVENTS.ACTIVITY_ADDED, activityHandler);
  container.addEventListener('unmount', () => off(EVENTS.ACTIVITY_ADDED, activityHandler));
}

function renderStats(el, rabbitRes, breedingRes, currentRes, prevRes) {
  const rabbits  = rabbitRes.status  === 'fulfilled' ? rabbitRes.value  : null;
  const breeding = breedingRes.status === 'fulfilled' ? breedingRes.value : null;
  const current  = currentRes?.status === 'fulfilled' ? currentRes.value  : null;
  const prev     = prevRes?.status    === 'fulfilled' ? prevRes.value     : null;

  const profitDelta = current && prev
    ? current.profit - prev.profit
    : null;

  const cards = [
    {
      label:  'Active rabbits',
      value:  rabbits?.active ?? '—',
      sub:    rabbits ? `${rabbits.bucks} bucks · ${rabbits.does} does` : '',
      icon:   'rabbit',
      color:  'accent',
    },
    {
      label:  'Scheduled breedings',
      value:  breeding?.scheduled ?? '—',
      sub:    breeding ? `${breeding.kindled} kindled this season` : '',
      icon:   'git-merge',
      color:  'info',
    },
    {
      label:  'Survival rate',
      value:  breeding?.survivalRate != null ? `${breeding.survivalRate}%` : '—',
      sub:    breeding?.avgLitter ? `Avg litter: ${breeding.avgLitter} kits` : '',
      icon:   'heart-pulse',
      color:  'accent',
    },
    ...(isOwner() && current ? [{
      label:  'Profit this month',
      value:  formatCurrency(current.profit),
      sub:    profitDelta != null
        ? `${profitDelta >= 0 ? '+' : ''}${formatCurrency(profitDelta)} vs last month`
        : '',
      icon:   'circle-dollar-sign',
      color:  current.profit >= 0 ? 'accent' : 'danger',
    }] : []),
  ];

  el.innerHTML = `
    <div class="stats-grid">
      ${cards.map(c => `
        <div class="stat-card">
          <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:var(--space-3);">
            <p class="stat-card__label">${escapeHtml(c.label)}</p>
            <div class="stat-card__icon stat-card__icon--${c.color}">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                ${getIconPath(c.icon)}
              </svg>
            </div>
          </div>
          <p class="stat-card__value">${escapeHtml(String(c.value))}</p>
          ${c.sub ? `<p class="stat-card__change stat-card__change--flat">${escapeHtml(c.sub)}</p>` : ''}
        </div>
      `).join('')}
    </div>
  `;
}

function renderActivity(el, res) {
  if (res.status === 'rejected') {
    showErrorState(el, { message: 'Could not load recent activity.' });
    return;
  }

  const logs = res.value ?? [];

  if (logs.length === 0) {
    el.innerHTML = `
      <div style="padding:var(--space-8) 0;text-align:center;">
        <p class="text-sm text-tertiary">No activity yet. Start by adding your first rabbit.</p>
        <a href="/rabbits" data-link class="btn btn--secondary btn--sm mt-4">Add rabbit</a>
      </div>
    `;
    return;
  }

  el.innerHTML = `
    <div style="display:flex;flex-direction:column;gap:var(--space-1);">
      ${logs.map(log => buildActivityItem(log)).join('')}
    </div>
  `;
}

function buildActivityItem(log) {
  const actor    = log.actor ?? {};
  const initials = getInitials(actor.full_name || 'U');
  const message  = formatActivityMessage(log);
  const time     = formatRelativeTime(log.created_at);

  return `
    <div class="activity-item" style="display:flex;align-items:flex-start;gap:var(--space-3);padding:var(--space-3);border-radius:var(--radius-md);transition:background var(--duration-fast) var(--ease-out);" onmouseenter="this.style.background='var(--bg-overlay)'" onmouseleave="this.style.background=''">
      <div class="avatar-placeholder avatar-placeholder--sm" title="${escapeHtml(actor.full_name || 'User')}" aria-hidden="true">${escapeHtml(initials)}</div>
      <div style="flex:1;min-width:0;">
        <p class="text-sm text-primary line-clamp-2" style="white-space:normal;">${escapeHtml(message)}</p>
        <p class="text-xs text-tertiary mt-1">${escapeHtml(time)}</p>
      </div>
    </div>
  `;
}

function renderAlerts(el, res) {
  if (res.status === 'rejected') {
    showErrorState(el, { message: 'Could not load alerts.' });
    return;
  }

  const alerts = res.value ?? [];

  if (alerts.length === 0) {
    el.innerHTML = `<p class="text-sm text-tertiary" style="padding:var(--space-3) 0;">No active alerts. Farm is looking good.</p>`;
    return;
  }

  const VARIANT = { info: 'info', warning: 'warning', critical: 'danger' };

  el.innerHTML = `
    <div style="display:flex;flex-direction:column;gap:var(--space-2);">
      ${alerts.map(a => `
        <div class="alert-banner alert-banner--${VARIANT[a.severity] || 'info'}">
          <svg class="alert-banner__icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            ${a.severity === 'critical'
              ? '<circle cx="12" cy="12" r="10"/><line x1="12" x2="12" y1="8" y2="12"/><line x1="12" x2="12.01" y1="16" y2="16"/>'
              : '<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><line x1="12" x2="12" y1="9" y2="13"/><line x1="12" x2="12.01" y1="17" y2="17"/>'
            }
          </svg>
          <p class="alert-banner__content text-sm line-clamp-2" style="white-space:normal;">${escapeHtml(a.message)}</p>
        </div>
      `).join('')}
    </div>
  `;
}

function renderUpcoming(el, checkupsRes, kindlingsRes) {
  const checkups  = checkupsRes.status  === 'fulfilled' ? (checkupsRes.value ?? [])  : [];
  const kindlings = kindlingsRes.status === 'fulfilled' ? (kindlingsRes.value ?? []) : [];

  const items = [
    ...kindlings.map(b => ({
      label: `Kindling due — ${b.doe?.name || 'Doe'}`,
      date:  b.expected_kindling,
      color: 'warning',
    })),
    ...checkups.map(c => ({
      label: `Checkup — ${c.rabbit?.name || 'Rabbit'}`,
      date:  c.next_checkup_date,
      color: 'info',
    })),
  ].sort((a, b) => new Date(a.date) - new Date(b.date)).slice(0, 5);

  if (items.length === 0) {
    el.innerHTML = `<p class="text-sm text-tertiary" style="padding:var(--space-3) 0;">Nothing scheduled in the next 7 days.</p>`;
    return;
  }

  el.innerHTML = `
    <div style="display:flex;flex-direction:column;gap:var(--space-2);">
      ${items.map(item => `
        <div style="display:flex;align-items:center;gap:var(--space-3);padding:var(--space-3);background:var(--bg-elevated);border:1px solid var(--border);border-radius:var(--radius-md);">
          <div style="width:4px;height:36px;background:var(--${item.color});border-radius:var(--radius-pill);flex-shrink:0;" aria-hidden="true"></div>
          <div style="flex:1;min-width:0;">
            <p class="text-sm text-primary truncate">${escapeHtml(item.label)}</p>
            <p class="text-xs text-tertiary">${formatDate(item.date)}</p>
          </div>
        </div>
      `).join('')}
    </div>
  `;
}

function greet() {
  const h    = new Date().getHours();
  const name = appState.user?.full_name?.split(' ')[0] || '';
  const time = h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
  return name ? `${time}, ${name}` : time;
}

function today() {
  return new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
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
  return `${days}d ago`;
}

function formatDate(dateStr) {
  if (!dateStr) return '';
  return new Date(dateStr).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
}

function formatCurrency(amount) {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(amount ?? 0);
}

function getInitials(str) {
  return str.split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0].toUpperCase()).join('');
}

function getIconPath(name) {
  const map = {
    'rabbit':             '<path d="M20 8.84a10.56 10.56 0 0 0-2.09-5.02 1 1 0 0 0-1.66.17c-.2.42-.26.9-.17 1.37-.84-.22-1.64-.5-2.42-.83A14.9 14.9 0 0 0 12 4a14.9 14.9 0 0 0-2.66.53c-.78.33-1.58.61-2.42.83.09-.48.03-.95-.17-1.37a1 1 0 0 0-1.66-.17A10.56 10.56 0 0 0 3 8.84a7.5 7.5 0 0 0-.08 1c0 4.42 4.03 8 9 8h.17A7.5 7.5 0 0 0 21 9.84a7.5 7.5 0 0 0-.08-1h.08z"/>',
    'git-merge':          '<circle cx="18" cy="18" r="3"/><circle cx="6" cy="6" r="3"/><path d="M6 21V9a9 9 0 0 0 9 9"/>',
    'heart-pulse':        '<path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/><path d="M3.22 12H9.5l1.5-3 2 4.5 1.5-3H21"/>',
    'circle-dollar-sign': '<circle cx="12" cy="12" r="10"/><path d="M16 8h-6a2 2 0 1 0 0 4h4a2 2 0 1 1 0 4H8"/><path d="M12 18V6"/>',
  };
  return map[name] ?? '';
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;')
    .replace(/>/g, '&gt;').replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}
