import { getAllFarmsAdmin, suspendFarm } from '../services/farms.service.js';
import { showToast } from '../components/toast.js';
import { confirmModal } from '../components/modal.js';
import { showSectionLoader, showErrorState, showStatCardLoader } from '../components/loader.js';
import { updateTopbarBreadcrumb } from '../components/topbar.js';
import { supabase } from '../supabase/client.js';

export default async function render(container) {
  updateTopbarBreadcrumb('admin');

  container.innerHTML = `
    <div class="page page-enter">
      <div class="page__header">
        <div class="page__header-left">
          <h1 class="page__title">Admin Panel</h1>
          <p class="page__subtitle">Platform overview and management</p>
        </div>
        <div class="page__actions">
          <span class="badge badge--danger" style="font-size:var(--text-xs);padding:var(--space-1) var(--space-3);">Super Admin</span>
        </div>
      </div>

      <div id="platform-stats" class="mb-8"></div>

      <div class="tabs mb-6" role="tablist" aria-label="Admin sections">
        <button class="tab is-active" role="tab" aria-selected="true"  data-tab="farms" >Farms</button>
        <button class="tab"           role="tab" aria-selected="false" data-tab="users" >Users</button>
      </div>

      <div id="admin-content"></div>
    </div>
  `;

  const statsEl   = container.querySelector('#platform-stats');
  const contentEl = container.querySelector('#admin-content');

  showStatCardLoader(statsEl, 4);
  showSectionLoader(contentEl, 6);

  const [farmsRes, statsRes] = await Promise.allSettled([
    getAllFarmsAdmin(),
    getPlatformStats(),
  ]);

  if (statsRes.status === 'fulfilled') renderPlatformStats(statsEl, statsRes.value);
  else statsEl.innerHTML = '';

  const farms = farmsRes.status === 'fulfilled' ? (farmsRes.value ?? []) : [];

  if (farmsRes.status === 'rejected') {
    showErrorState(contentEl, { message: 'Could not load farms.', onRetry: () => render(container) });
    return;
  }

  renderFarms(contentEl, farms);
  wireTabs(container, contentEl, farms);
}

async function getPlatformStats() {
  const [farmsCount, usersCount, rabbitsCount] = await Promise.all([
    supabase.from('farms').select('id', { count: 'exact', head: true }),
    supabase.from('users').select('id', { count: 'exact', head: true }),
    supabase.from('rabbits').select('id', { count: 'exact', head: true }),
  ]);

  return {
    farms:   farmsCount.count ?? 0,
    users:   usersCount.count ?? 0,
    rabbits: rabbitsCount.count ?? 0,
  };
}

function renderPlatformStats(el, stats) {
  const cards = [
    { label: 'Total farms',   value: stats.farms,   color: 'accent' },
    { label: 'Total users',   value: stats.users,   color: 'info'   },
    { label: 'Total rabbits', value: stats.rabbits, color: 'accent' },
    { label: 'Platform',      value: 'Active',      color: 'accent' },
  ];

  el.innerHTML = `
    <div class="stats-grid">
      ${cards.map(c => `
        <div class="stat-card">
          <p class="stat-card__label">${escHtml(c.label)}</p>
          <p class="stat-card__value" style="color:var(--${c.color})">${escHtml(String(c.value))}</p>
        </div>
      `).join('')}
    </div>
  `;
}

function wireTabs(container, contentEl, farms) {
  container.querySelectorAll('[data-tab]').forEach(btn => {
    btn.addEventListener('click', async () => {
      container.querySelectorAll('[data-tab]').forEach(b => {
        b.classList.toggle('is-active', b === btn);
        b.setAttribute('aria-selected', b === btn ? 'true' : 'false');
      });

      if (btn.dataset.tab === 'farms') {
        renderFarms(contentEl, farms);
      } else {
        await renderUsers(contentEl);
      }
    });
  });
}

function renderFarms(contentEl, farms) {
  if (farms.length === 0) {
    contentEl.innerHTML = `<p class="text-sm text-tertiary">No farms registered yet.</p>`;
    return;
  }

  contentEl.innerHTML = `
    <div class="table-wrap">
      <table class="table" aria-label="All farms">
        <thead>
          <tr>
            <th>Farm</th>
            <th>Owner</th>
            <th>Location</th>
            <th>Status</th>
            <th>Created</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          ${farms.map(f => buildFarmRow(f)).join('')}
        </tbody>
      </table>
    </div>
  `;

  contentEl.querySelectorAll('[data-toggle-suspend]').forEach(btn => {
    btn.addEventListener('click', async () => {
      const { id, name, suspended } = btn.dataset;
      const isSuspended = suspended === 'true';
      const action      = isSuspended ? 'Unsuspend' : 'Suspend';

      const ok = await confirmModal({
        title:        `${action} farm`,
        message:      `${action} "${name}"? ${isSuspended ? 'They will regain access immediately.' : 'All members will lose access immediately.'}`,
        confirmLabel: action,
        variant:      isSuspended ? 'primary' : 'danger',
      });

      if (!ok) return;

      btn.classList.add('is-loading');
      btn.disabled = true;

      try {
        await suspendFarm(id, !isSuspended);
        showToast({ type: 'success', title: `Farm ${action.toLowerCase()}ed` });
        const refreshed = await getAllFarmsAdmin();
        renderFarms(contentEl, refreshed);
      } catch (err) {
        btn.classList.remove('is-loading');
        btn.disabled = false;
        showToast({ type: 'error', title: `${action} failed`, message: err?.message ?? 'Please try again.' });
      }
    });
  });
}

function buildFarmRow(f) {
  const isSuspended = f.is_suspended;
  const ownerName   = f.owner?.full_name || f.owner?.email || '—';
  const initials    = (f.name || '').slice(0, 2).toUpperCase();

  return `
    <tr>
      <td>
        <div style="display:flex;align-items:center;gap:var(--space-3);">
          ${f.logo_url
            ? `<img src="${esc(f.logo_url)}" alt="" style="width:28px;height:28px;border-radius:var(--radius-sm);object-fit:cover;border:1px solid var(--border);">`
            : `<div style="width:28px;height:28px;background:var(--accent-subtle);border-radius:var(--radius-sm);display:flex;align-items:center;justify-content:center;font-size:10px;font-weight:600;color:var(--accent);" aria-hidden="true">${escHtml(initials)}</div>`
          }
          <span class="table__cell--primary">${escHtml(f.name)}</span>
        </div>
      </td>
      <td class="text-secondary text-sm">${escHtml(ownerName)}</td>
      <td class="text-secondary text-sm">${escHtml(f.location || '—')}</td>
      <td>
        ${isSuspended
          ? `<span class="badge badge--danger">Suspended</span>`
          : `<span class="badge badge--accent">Active</span>`
        }
      </td>
      <td class="table__cell--mono">${escHtml(formatDate(f.created_at))}</td>
      <td class="table__cell--actions">
        <button
          class="btn btn--${isSuspended ? 'secondary' : 'danger'} btn--sm"
          data-toggle-suspend="${esc(f.id)}"
          data-id="${esc(f.id)}"
          data-name="${esc(f.name)}"
          data-suspended="${isSuspended}"
          aria-label="${isSuspended ? 'Unsuspend' : 'Suspend'} ${esc(f.name)}"
        >
          ${isSuspended ? 'Unsuspend' : 'Suspend'}
        </button>
      </td>
    </tr>
  `;
}

async function renderUsers(contentEl) {
  showSectionLoader(contentEl, 5);

  try {
    const { data, error } = await supabase
      .from('users')
      .select('id, email, full_name, avatar_url, is_super_admin, created_at')
      .order('created_at', { ascending: false })
      .limit(50);

    if (error) throw error;

    const users = data ?? [];

    if (users.length === 0) {
      contentEl.innerHTML = `<p class="text-sm text-tertiary">No users registered yet.</p>`;
      return;
    }

    contentEl.innerHTML = `
      <div class="table-wrap">
        <table class="table" aria-label="All users">
          <thead>
            <tr>
              <th>User</th>
              <th>Email</th>
              <th>Role</th>
              <th>Joined</th>
            </tr>
          </thead>
          <tbody>
            ${users.map(u => buildUserRow(u)).join('')}
          </tbody>
        </table>
      </div>
    `;
  } catch {
    showErrorState(contentEl, { message: 'Could not load users.', onRetry: () => renderUsers(contentEl) });
  }
}

function buildUserRow(u) {
  const initials = (u.full_name || u.email || '').split(/\s+/).slice(0, 2).map(w => w[0]?.toUpperCase()).join('');

  return `
    <tr>
      <td>
        <div style="display:flex;align-items:center;gap:var(--space-3);">
          ${u.avatar_url
            ? `<img src="${esc(u.avatar_url)}" alt="" class="avatar avatar--sm">`
            : `<div class="avatar-placeholder avatar-placeholder--sm">${escHtml(initials)}</div>`
          }
          <span class="table__cell--primary">${escHtml(u.full_name || '—')}</span>
        </div>
      </td>
      <td class="text-secondary text-sm">${escHtml(u.email)}</td>
      <td>
        ${u.is_super_admin
          ? `<span class="badge badge--danger">Super Admin</span>`
          : `<span class="badge badge--neutral">User</span>`
        }
      </td>
      <td class="table__cell--mono">${escHtml(formatDate(u.created_at))}</td>
    </tr>
  `;
}

function formatDate(d) {
  if (!d) return '—';
  return new Date(d).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
}

function escHtml(s) { return String(s ?? '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#039;'); }
function esc(s)     { return String(s ?? '').replace(/"/g,'&quot;'); }
