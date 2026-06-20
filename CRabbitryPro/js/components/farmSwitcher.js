import { appState, setCurrentFarm, resetFarmState } from '../state/appState.js';
import { emit, EVENTS } from '../state/stateEvents.js';
import { navigate } from '../router/router.js';
import { loadAlertsIntoState } from '../services/alerts.service.js';
import { loadNotificationsIntoState } from '../services/notifications.service.js';
import { renderSidebar } from './sidebar.js';

export function renderFarmSwitcherPage(container) {
  if (!container) return;

  const farms = appState.farms;

  container.innerHTML = `
    <div class="auth-layout">
      <div style="width:100%;max-width:480px;">
        <div style="margin-bottom:var(--space-8);text-align:center;">
          <div style="display:inline-flex;align-items:center;justify-content:center;width:48px;height:48px;background:var(--accent-subtle);border-radius:var(--radius-lg);margin-bottom:var(--space-4);">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="var(--accent)" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>
              <polyline points="9 22 9 12 15 12 15 22"/>
            </svg>
          </div>
          <h1 class="text-lg font-bold text-primary" style="margin-bottom:var(--space-2);">Select a farm</h1>
          <p class="text-sm text-tertiary">You belong to multiple farms. Choose which one to open.</p>
        </div>

        <div style="display:flex;flex-direction:column;gap:var(--space-3);" id="farm-list">
          ${farms.map(m => buildFarmCard(m)).join('')}
        </div>
      </div>
    </div>
  `;

  container.querySelectorAll('[data-farm-id]').forEach(card => {
    card.addEventListener('click', async () => {
      const farmId = card.dataset.farmId;
      await switchToFarm(farmId);
    });

    card.addEventListener('keydown', async (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        const farmId = card.dataset.farmId;
        await switchToFarm(farmId);
      }
    });
  });
}

function buildFarmCard(membership) {
  const farm     = membership.farm;
  const role     = membership.role;
  const initials = getInitials(farm?.name || '');
  const isCurrent = membership.farm_id === appState.currentFarmId;

  return `
    <div
      class="card card--interactive"
      data-farm-id="${escapeAttr(membership.farm_id)}"
      role="button"
      tabindex="0"
      aria-pressed="${isCurrent}"
      style="${isCurrent ? 'border-color:var(--accent);background-color:var(--accent-subtle);' : ''}"
    >
      <div style="display:flex;align-items:center;gap:var(--space-4);">
        <div style="width:44px;height:44px;border-radius:var(--radius-md);background:var(--bg-overlay);border:1px solid var(--border);display:flex;align-items:center;justify-content:center;flex-shrink:0;overflow:hidden;">
          ${farm?.logo_url
            ? `<img src="${escapeAttr(farm.logo_url)}" alt="" width="44" height="44" style="object-fit:cover;">`
            : `<span style="font-size:var(--text-sm);font-weight:var(--weight-bold);color:var(--accent);">${escapeHtml(initials)}</span>`
          }
        </div>

        <div style="flex:1;min-width:0;">
          <p class="text-base font-semi text-primary truncate">${escapeHtml(farm?.name || 'Unnamed farm')}</p>
          <div style="display:flex;align-items:center;gap:var(--space-2);margin-top:var(--space-1);">
            <span class="badge badge--${role === 'owner' ? 'accent' : 'neutral'}">${escapeHtml(role)}</span>
            ${farm?.location ? `<span class="text-xs text-tertiary truncate">${escapeHtml(farm.location)}</span>` : ''}
            ${farm?.is_suspended ? `<span class="badge badge--danger">Suspended</span>` : ''}
          </div>
        </div>

        ${isCurrent
          ? `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--accent)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="flex-shrink:0;">
               <polyline points="20 6 9 17 4 12"/>
             </svg>`
          : `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--text-tertiary)" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="flex-shrink:0;">
               <path d="m9 18 6-6-6-6"/>
             </svg>`
        }
      </div>
    </div>
  `;
}

export async function switchToFarm(farmId) {
  if (farmId === appState.currentFarmId) {
    navigate('/dashboard', { replace: true });
    return;
  }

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

function getInitials(str) {
  return str.split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0].toUpperCase()).join('');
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
