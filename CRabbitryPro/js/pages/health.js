import { getHealthLogs, createHealthLog, deleteHealthLog, getHealthStats } from '../services/health.service.js';
import { getActiveRabbitsForSelect } from '../services/rabbits.service.js';
import { can, isOwner } from '../state/permissions.js';
import { showToast } from '../components/toast.js';
import { openModal, confirmModal } from '../components/modal.js';
import { showSectionLoader, showEmptyState, showErrorState, showStatCardLoader } from '../components/loader.js';
import { updateTopbarBreadcrumb } from '../components/topbar.js';

let filters = { rabbitId: 'all', type: 'all', dateFrom: '', dateTo: '' };

export default async function render(container) {
  updateTopbarBreadcrumb('health');
  filters = { rabbitId: 'all', type: 'all', dateFrom: '', dateTo: '' };

  container.innerHTML = `
    <div class="page page-enter">
      <div class="page__header">
        <div class="page__header-left">
          <h1 class="page__title">Health</h1>
          <p class="page__subtitle">Track vaccinations, treatments, and checkups</p>
        </div>
        <div class="page__actions">
          ${can('health', 'create') ? `
            <button class="btn btn--primary" id="add-log-btn">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="12" x2="12" y1="5" y2="19"/><line x1="5" x2="19" y1="12" y2="12"/></svg>
              Log event
            </button>
          ` : ''}
        </div>
      </div>

      <div id="stats-row" class="mb-6"></div>

      <div style="display:flex;align-items:center;gap:var(--space-3);flex-wrap:wrap;margin-bottom:var(--space-6);">
        <select class="select" id="filter-rabbit" style="width:auto;" aria-label="Filter by rabbit">
          <option value="all">All rabbits</option>
        </select>
        <select class="select" id="filter-type" style="width:auto;" aria-label="Filter by type">
          <option value="all">All types</option>
          <option value="vaccination">Vaccination</option>
          <option value="illness">Illness</option>
          <option value="treatment">Treatment</option>
          <option value="checkup">Checkup</option>
          <option value="other">Other</option>
        </select>
        <input type="date" class="input" id="filter-from" aria-label="From date" style="width:auto;" />
        <input type="date" class="input" id="filter-to"   aria-label="To date"   style="width:auto;" />
      </div>

      <div id="log-list"></div>
    </div>
  `;

  const statsEl = container.querySelector('#stats-row');
  const listEl  = container.querySelector('#log-list');

  showStatCardLoader(statsEl, 4);
  showSectionLoader(listEl, 6);

  const [logsRes, statsRes, rabbitsRes] = await Promise.allSettled([
    getHealthLogs(filters),
    getHealthStats(),
    getActiveRabbitsForSelect(),
  ]);

  if (rabbitsRes.status === 'fulfilled') {
    populateRabbitFilter(container, rabbitsRes.value ?? []);
  }

  if (statsRes.status === 'fulfilled') {
    renderStats(statsEl, statsRes.value);
  } else {
    statsEl.innerHTML = '';
  }

  if (logsRes.status === 'rejected') {
    showErrorState(listEl, { message: 'Could not load health logs.', onRetry: () => render(container) });
    return;
  }

  renderLogs(listEl, logsRes.value ?? []);
  wireFilters(container, listEl);
  container.querySelector('#add-log-btn')?.addEventListener('click', () => openAddModal(listEl, rabbitsRes.value ?? []));
}

function renderStats(el, stats) {
  const cards = [
    { label: 'Events (30 days)', value: stats.total,       color: 'accent' },
    { label: 'Vaccinations',     value: stats.vaccination,  color: 'info'   },
    { label: 'Illnesses',        value: stats.illness,      color: 'danger' },
    { label: 'Treatments',       value: stats.treatment,    color: 'warning'},
  ];

  el.innerHTML = `
    <div class="stats-grid">
      ${cards.map(c => `
        <div class="stat-card">
          <p class="stat-card__label">${escHtml(c.label)}</p>
          <p class="stat-card__value" style="color:var(--${c.color})">${c.value}</p>
        </div>
      `).join('')}
    </div>
  `;
}

function populateRabbitFilter(container, rabbits) {
  const sel = container.querySelector('#filter-rabbit');
  if (!sel) return;
  rabbits.forEach(r => {
    const opt = document.createElement('option');
    opt.value = r.id; opt.textContent = r.name;
    sel.appendChild(opt);
  });
}

function wireFilters(container, listEl) {
  container.querySelector('#filter-rabbit').addEventListener('change', e => { filters.rabbitId = e.target.value; reload(listEl); });
  container.querySelector('#filter-type').addEventListener('change',   e => { filters.type     = e.target.value; reload(listEl); });
  container.querySelector('#filter-from').addEventListener('change',   e => { filters.dateFrom = e.target.value; reload(listEl); });
  container.querySelector('#filter-to').addEventListener('change',     e => { filters.dateTo   = e.target.value; reload(listEl); });
}

async function reload(listEl) {
  showSectionLoader(listEl, 4);
  try {
    renderLogs(listEl, await getHealthLogs(filters));
  } catch {
    showErrorState(listEl, { message: 'Could not load health logs.', onRetry: () => reload(listEl) });
  }
}

function renderLogs(listEl, logs) {
  if (logs.length === 0) {
    showEmptyState(listEl, {
      title: 'No health records found',
      body:  filters.type !== 'all' || filters.rabbitId !== 'all'
        ? 'Try adjusting your filters.'
        : 'Log your first health event to start tracking.',
      action: can('health', 'create') ? `<button class="btn btn--primary" id="empty-add">Log first event</button>` : '',
    });
    return;
  }

  listEl.innerHTML = `
    <div class="table-wrap">
      <table class="table" aria-label="Health logs">
        <thead>
          <tr><th>Date</th><th>Rabbit</th><th>Type</th><th>Description</th><th>Medication</th><th>Next checkup</th><th></th></tr>
        </thead>
        <tbody>${logs.map(buildLogRow).join('')}</tbody>
      </table>
    </div>
  `;

  if (isOwner()) {
    listEl.querySelectorAll('[data-del-log]').forEach(btn => {
      btn.addEventListener('click', async () => {
        const id = btn.dataset.delLog;
        const ok = await confirmModal({
          title: 'Delete health log', variant: 'danger', confirmLabel: 'Delete',
          message: 'Are you sure you want to delete this health record?',
        });
        if (!ok) return;
        try {
          await deleteHealthLog(id);
          btn.closest('tr').remove();
          showToast({ type: 'success', title: 'Health log deleted' });
        } catch (err) {
          showToast({ type: 'error', title: 'Delete failed', message: err?.message ?? 'Please try again.' });
        }
      });
    });
  }
}

function buildLogRow(log) {
  const TYPE_VARIANT = { vaccination: 'accent', illness: 'danger', treatment: 'warning', checkup: 'info', other: 'neutral' };

  return `
    <tr>
      <td class="table__cell--mono">${escHtml(formatDate(log.date))}</td>
      <td>
        <div style="display:flex;align-items:center;gap:var(--space-2);">
          ${log.rabbit?.photo_url
            ? `<img src="${esc(log.rabbit.photo_url)}" alt="" class="rabbit-avatar rabbit-avatar--sm">`
            : `<div class="rabbit-avatar rabbit-avatar--sm flex-center" style="background:var(--accent-subtle);font-size:10px;font-weight:600;color:var(--accent);" aria-hidden="true">${escHtml((log.rabbit?.name || '?').slice(0,2).toUpperCase())}</div>`
          }
          <span class="table__cell--primary">${escHtml(log.rabbit?.name || '—')}</span>
        </div>
      </td>
      <td><span class="badge badge--${TYPE_VARIANT[log.type] || 'neutral'}">${escHtml(log.type)}</span></td>
      <td class="line-clamp-2" style="max-width:200px;white-space:normal;">${escHtml(log.description || '—')}</td>
      <td>${escHtml(log.medication || '—')}</td>
      <td>${log.next_checkup_date ? `<span style="color:var(--accent);font-size:var(--text-sm);">${escHtml(formatDate(log.next_checkup_date))}</span>` : '—'}</td>
      <td class="table__cell--actions">
        ${isOwner() ? `
          <button class="btn btn--ghost btn--icon btn--sm" data-del-log="${esc(log.id)}" aria-label="Delete log">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="var(--danger)" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg>
          </button>
        ` : ''}
      </td>
    </tr>
  `;
}

function openAddModal(listEl, rabbits) {
  const rabbitOptions = rabbits.map(r =>
    `<option value="${esc(r.id)}">${escHtml(r.name)}${r.gender === 'male' ? ' (Buck)' : r.gender === 'female' ? ' (Doe)' : ''}</option>`
  ).join('');

  const body = `
    <div style="display:flex;flex-direction:column;gap:var(--space-4);">
      <div class="form-row">
        <div class="form-group">
          <label for="h-rabbit">Rabbit <span style="color:var(--danger)">*</span></label>
          <select id="h-rabbit" class="select">
            <option value="">Select rabbit…</option>
            ${rabbitOptions}
          </select>
          <p class="field-error" id="h-rabbit-err" hidden><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" x2="12" y1="8" y2="12"/><line x1="12" x2="12.01" y1="16" y2="16"/></svg><span></span></p>
        </div>
        <div class="form-group">
          <label for="h-date">Date <span style="color:var(--danger)">*</span></label>
          <input type="date" id="h-date" class="input" value="${new Date().toISOString().split('T')[0]}" max="${new Date().toISOString().split('T')[0]}" />
        </div>
      </div>
      <div class="form-group">
        <label for="h-type">Event type <span style="color:var(--danger)">*</span></label>
        <select id="h-type" class="select">
          <option value="vaccination">Vaccination</option>
          <option value="illness">Illness</option>
          <option value="treatment">Treatment</option>
          <option value="checkup">Checkup</option>
          <option value="other">Other</option>
        </select>
      </div>
      <div class="form-group">
        <label for="h-desc">Description</label>
        <textarea id="h-desc" class="input input--textarea" placeholder="Describe the health event…" rows="3"></textarea>
      </div>
      <div class="form-row">
        <div class="form-group">
          <label for="h-med">Medication</label>
          <input type="text" id="h-med" class="input" placeholder="e.g. Ivermectin 0.2ml" />
        </div>
        <div class="form-group">
          <label for="h-next">Next checkup date</label>
          <input type="date" id="h-next" class="input" min="${new Date().toISOString().split('T')[0]}" />
        </div>
      </div>
    </div>
  `;

  const footer = `
    <button class="btn btn--ghost" id="h-cancel">Cancel</button>
    <button class="btn btn--primary" id="h-save">Log event</button>
  `;

  const { close } = openModal({ title: 'Log health event', body, footer });
  document.getElementById('h-cancel')?.addEventListener('click', close);

  document.getElementById('h-save')?.addEventListener('click', async () => {
    const rabbitEl  = document.getElementById('h-rabbit');
    const rabbitErr = document.getElementById('h-rabbit-err');
    const rabbitId  = rabbitEl.value;

    if (!rabbitId) {
      rabbitEl.classList.add('is-error');
      rabbitErr.querySelector('span').textContent = 'Please select a rabbit.';
      rabbitErr.hidden = false;
      return;
    }

    const saveBtn = document.getElementById('h-save');
    saveBtn.classList.add('is-loading');
    saveBtn.disabled = true;

    try {
      await createHealthLog({
        rabbitId,
        date:             document.getElementById('h-date').value,
        type:             document.getElementById('h-type').value,
        description:      document.getElementById('h-desc').value.trim() || null,
        medication:       document.getElementById('h-med').value.trim()  || null,
        nextCheckupDate:  document.getElementById('h-next').value        || null,
      });
      close();
      showToast({ type: 'success', title: 'Health event logged' });
      await reload(listEl);
    } catch (err) {
      saveBtn.classList.remove('is-loading');
      saveBtn.disabled = false;
      showToast({ type: 'error', title: 'Failed to log event', message: err?.message ?? 'Please try again.' });
    }
  });
}

function formatDate(d) {
  if (!d) return '—';
  return new Date(d).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
}

function escHtml(s) { return String(s ?? '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#039;'); }
function esc(s)     { return String(s ?? '').replace(/"/g,'&quot;'); }
