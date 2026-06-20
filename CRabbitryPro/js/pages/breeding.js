import { getBreedings, createBreeding, updateBreeding, deleteBreeding, recordKindling, getBreedingStats, getCalendarBreedings } from '../services/breedings.service.js';
import { getActiveRabbitsForSelect } from '../services/rabbits.service.js';
import { can, isOwner } from '../state/permissions.js';
import { showToast } from '../components/toast.js';
import { openModal, confirmModal } from '../components/modal.js';
import { showSectionLoader, showEmptyState, showErrorState, showStatCardLoader } from '../components/loader.js';
import { updateTopbarBreadcrumb } from '../components/topbar.js';

let activeTab = 'list';
let filters   = { status: 'all' };

export default async function render(container) {
  updateTopbarBreadcrumb('breeding');
  filters   = { status: 'all' };
  activeTab = 'list';

  container.innerHTML = `
    <div class="page page-enter">
      <div class="page__header">
        <div class="page__header-left">
          <h1 class="page__title">Breeding</h1>
          <p class="page__subtitle">Schedule pairings and track kindling</p>
        </div>
        <div class="page__actions">
          ${can('breeding', 'create') ? `
            <button class="btn btn--primary" id="add-breeding-btn">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="12" x2="12" y1="5" y2="19"/><line x1="5" x2="19" y1="12" y2="12"/></svg>
              Schedule breeding
            </button>
          ` : ''}
        </div>
      </div>

      <div id="stats-row" class="mb-6"></div>

      <div class="tabs mb-6" role="tablist" aria-label="Breeding views">
        <button class="tab is-active" role="tab" aria-selected="true"  data-tab="list"     id="tab-list">List</button>
        <button class="tab"           role="tab" aria-selected="false" data-tab="calendar" id="tab-calendar">Calendar</button>
      </div>

      <div style="display:flex;align-items:center;gap:var(--space-3);flex-wrap:wrap;margin-bottom:var(--space-6);" id="list-filters">
        <select class="select" id="filter-status" style="width:auto;" aria-label="Filter by status">
          <option value="all">All status</option>
          <option value="scheduled">Scheduled</option>
          <option value="confirmed">Confirmed</option>
          <option value="kindled">Kindled</option>
          <option value="failed">Failed</option>
        </select>
      </div>

      <div id="breeding-content"></div>
    </div>
  `;

  const statsEl   = container.querySelector('#stats-row');
  const contentEl = container.querySelector('#breeding-content');
  showStatCardLoader(statsEl, 4);
  showSectionLoader(contentEl, 5);

  const [statsRes, breedingsRes, rabbitsRes] = await Promise.allSettled([
    getBreedingStats(),
    getBreedings(filters),
    getActiveRabbitsForSelect(),
  ]);

  const rabbits = rabbitsRes.status === 'fulfilled' ? (rabbitsRes.value ?? []) : [];

  if (statsRes.status === 'fulfilled') renderStats(statsEl, statsRes.value);
  else statsEl.innerHTML = '';

  if (breedingsRes.status === 'rejected') {
    showErrorState(contentEl, { message: 'Could not load breeding records.', onRetry: () => render(container) });
    return;
  }

  renderList(contentEl, breedingsRes.value ?? [], rabbits);
  wireTabs(container, contentEl, rabbits);
  wireFilters(container, contentEl, rabbits);
  container.querySelector('#add-breeding-btn')?.addEventListener('click', () => openAddModal(contentEl, rabbits));
}

function renderStats(el, s) {
  const cards = [
    { label: 'Scheduled',   value: s.scheduled,                        color: 'warning' },
    { label: 'Kindled',     value: s.kindled,                          color: 'accent'  },
    { label: 'Avg litter',  value: s.avgLitter,                        color: 'info'    },
    { label: 'Survival',    value: s.survivalRate != null ? `${s.survivalRate}%` : '—', color: 'accent' },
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

function wireTabs(container, contentEl, rabbits) {
  container.querySelectorAll('[data-tab]').forEach(btn => {
    btn.addEventListener('click', async () => {
      container.querySelectorAll('[data-tab]').forEach(b => {
        b.classList.toggle('is-active', b === btn);
        b.setAttribute('aria-selected', b === btn ? 'true' : 'false');
      });
      activeTab = btn.dataset.tab;
      const filtersBar = container.querySelector('#list-filters');
      filtersBar.style.display = activeTab === 'list' ? '' : 'none';

      if (activeTab === 'list') {
        await reloadList(contentEl, rabbits);
      } else {
        await renderCalendar(contentEl, rabbits);
      }
    });
  });
}

function wireFilters(container, contentEl, rabbits) {
  container.querySelector('#filter-status').addEventListener('change', e => {
    filters.status = e.target.value;
    reloadList(contentEl, rabbits);
  });
}

async function reloadList(contentEl, rabbits) {
  showSectionLoader(contentEl, 4);
  try {
    renderList(contentEl, await getBreedings(filters), rabbits);
  } catch {
    showErrorState(contentEl, { message: 'Could not load breeding records.', onRetry: () => reloadList(contentEl, rabbits) });
  }
}

function renderList(contentEl, breedings, rabbits) {
  if (breedings.length === 0) {
    showEmptyState(contentEl, {
      title: 'No breeding records',
      body:  filters.status !== 'all' ? 'No records match the selected status.' : 'Schedule your first breeding to get started.',
      action: can('breeding', 'create')
        ? `<button class="btn btn--primary" id="empty-add">Schedule breeding</button>`
        : '',
    });
    contentEl.querySelector('#empty-add')?.addEventListener('click', () => openAddModal(contentEl, rabbits));
    return;
  }

  const STATUS = { scheduled: 'warning', confirmed: 'info', kindled: 'accent', failed: 'danger' };

  contentEl.innerHTML = `
    <div style="display:flex;flex-direction:column;gap:var(--space-3);">
      ${breedings.map(b => `
        <div class="card card--sm" style="display:flex;align-items:flex-start;gap:var(--space-4);">
          <div style="flex:1;min-width:0;">
            <div style="display:flex;align-items:center;gap:var(--space-2);margin-bottom:var(--space-2);">
              <span class="badge badge--${STATUS[b.status] || 'neutral'}">${escHtml(b.status)}</span>
              <span class="text-xs text-tertiary">${formatDate(b.bred_on)}</span>
            </div>
            <p class="text-base font-semi text-primary mb-1">
              ${escHtml(b.buck?.name || 'Unknown Buck')}
              <span class="text-tertiary font-regular"> × </span>
              ${escHtml(b.doe?.name  || 'Unknown Doe')}
            </p>
            <div style="display:flex;gap:var(--space-4);flex-wrap:wrap;">
              ${b.expected_kindling ? `<p class="text-xs text-tertiary">Expected: <span class="text-secondary">${formatDate(b.expected_kindling)}</span></p>` : ''}
              ${b.actual_kindling   ? `<p class="text-xs text-tertiary">Kindled: <span class="text-accent">${formatDate(b.actual_kindling)}</span></p>` : ''}
              ${b.litter_count != null ? `<p class="text-xs text-tertiary">${b.litter_count} kits · ${b.survived_count ?? 0} survived</p>` : ''}
            </div>
            ${b.notes ? `<p class="text-xs text-tertiary mt-2">${escHtml(b.notes)}</p>` : ''}
          </div>
          <div style="display:flex;gap:var(--space-2);flex-shrink:0;">
            ${(b.status === 'scheduled' || b.status === 'confirmed') && can('breeding', 'edit') ? `
              <button class="btn btn--secondary btn--sm" data-record-kindling="${esc(b.id)}" aria-label="Record kindling">
                Record birth
              </button>
            ` : ''}
            ${isOwner() ? `
              <button class="btn btn--ghost btn--icon btn--sm" data-del-breeding="${esc(b.id)}" aria-label="Delete">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="var(--danger)" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg>
              </button>
            ` : ''}
          </div>
        </div>
      `).join('')}
    </div>
  `;

  contentEl.querySelectorAll('[data-record-kindling]').forEach(btn => {
    btn.addEventListener('click', () => openKindlingModal(btn.dataset.recordKindling, contentEl, rabbits));
  });

  contentEl.querySelectorAll('[data-del-breeding]').forEach(btn => {
    btn.addEventListener('click', async () => {
      const ok = await confirmModal({ title: 'Delete breeding record', variant: 'danger', confirmLabel: 'Delete', message: 'Delete this breeding record permanently?' });
      if (!ok) return;
      try {
        await deleteBreeding(btn.dataset.delBreeding);
        btn.closest('.card').remove();
        showToast({ type: 'success', title: 'Breeding record deleted' });
      } catch (err) {
        showToast({ type: 'error', title: 'Delete failed', message: err?.message ?? 'Please try again.' });
      }
    });
  });
}

async function renderCalendar(contentEl, rabbits) {
  showSectionLoader(contentEl, 3);
  const now = new Date();
  try {
    const events = await getCalendarBreedings(now.getFullYear(), now.getMonth() + 1);
    const days   = getDaysInMonth(now.getFullYear(), now.getMonth());
    const first  = new Date(now.getFullYear(), now.getMonth(), 1).getDay();

    const cells = Array.from({ length: first }, () => `<div></div>`);
    days.forEach(d => {
      const dateStr  = d.toISOString().split('T')[0];
      const dayEvents = events.filter(e => e.bred_on === dateStr || e.expected_kindling === dateStr);
      cells.push(`
        <div style="min-height:80px;padding:var(--space-2);background:var(--bg-elevated);border:1px solid var(--border);border-radius:var(--radius-sm);">
          <p style="font-size:var(--text-xs);color:${isToday(d) ? 'var(--accent)' : 'var(--text-tertiary)'};font-weight:${isToday(d) ? 'var(--weight-semi)' : 'var(--weight-regular)'};">${d.getDate()}</p>
          ${dayEvents.map(e => `
            <div style="margin-top:2px;padding:2px var(--space-1);background:var(--${e.expected_kindling === dateStr ? 'warning' : 'info'}-subtle);border-radius:3px;font-size:10px;color:var(--${e.expected_kindling === dateStr ? 'warning' : 'info'});white-space:nowrap;overflow:hidden;text-overflow:ellipsis;" title="${esc(e.doe?.name || '')}">
              ${e.expected_kindling === dateStr ? '🐣' : '♥'} ${escHtml(e.doe?.name || 'Doe')}
            </div>
          `).join('')}
        </div>
      `);
    });

    contentEl.innerHTML = `
      <div>
        <p class="text-base font-semi text-primary mb-4">${now.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}</p>
        <div style="display:grid;grid-template-columns:repeat(7,1fr);gap:var(--space-1);margin-bottom:var(--space-2);">
          ${['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].map(d => `<p style="text-align:center;font-size:var(--text-xs);color:var(--text-disabled);font-weight:var(--weight-semi);">${d}</p>`).join('')}
        </div>
        <div style="display:grid;grid-template-columns:repeat(7,1fr);gap:var(--space-1);">
          ${cells.join('')}
        </div>
        <div style="display:flex;gap:var(--space-4);margin-top:var(--space-4);">
          <div style="display:flex;align-items:center;gap:var(--space-2);"><div style="width:12px;height:12px;background:var(--info-subtle);border-radius:2px;"></div><p class="text-xs text-tertiary">Breeding date</p></div>
          <div style="display:flex;align-items:center;gap:var(--space-2);"><div style="width:12px;height:12px;background:var(--warning-subtle);border-radius:2px;"></div><p class="text-xs text-tertiary">Expected kindling</p></div>
        </div>
      </div>
    `;
  } catch {
    showErrorState(contentEl, { message: 'Could not load calendar.' });
  }
}

function openAddModal(contentEl, rabbits) {
  const bucks = rabbits.filter(r => r.gender === 'male');
  const does  = rabbits.filter(r => r.gender === 'female');

  const body = `
    <div style="display:flex;flex-direction:column;gap:var(--space-4);">
      <div class="form-row">
        <div class="form-group">
          <label for="b-buck">Buck <span style="color:var(--danger)">*</span></label>
          <select id="b-buck" class="select">
            <option value="">Select buck…</option>
            ${bucks.map(r => `<option value="${esc(r.id)}">${escHtml(r.name)}</option>`).join('')}
          </select>
          <p class="field-error" id="b-buck-err" hidden><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" x2="12" y1="8" y2="12"/><line x1="12" x2="12.01" y1="16" y2="16"/></svg><span></span></p>
        </div>
        <div class="form-group">
          <label for="b-doe">Doe <span style="color:var(--danger)">*</span></label>
          <select id="b-doe" class="select">
            <option value="">Select doe…</option>
            ${does.map(r => `<option value="${esc(r.id)}">${escHtml(r.name)}</option>`).join('')}
          </select>
          <p class="field-error" id="b-doe-err" hidden><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" x2="12" y1="8" y2="12"/><line x1="12" x2="12.01" y1="16" y2="16"/></svg><span></span></p>
        </div>
      </div>
      <div class="form-row">
        <div class="form-group">
          <label for="b-date">Bred on <span style="color:var(--danger)">*</span></label>
          <input type="date" id="b-date" class="input" value="${new Date().toISOString().split('T')[0]}" max="${new Date().toISOString().split('T')[0]}" />
        </div>
        <div class="form-group">
          <label for="b-expected">Expected kindling</label>
          <input type="date" id="b-expected" class="input" />
        </div>
      </div>
      <div class="form-group">
        <label for="b-notes">Notes</label>
        <textarea id="b-notes" class="input input--textarea" rows="2" placeholder="Any notes about this pairing…"></textarea>
      </div>
    </div>
  `;

  document.getElementById('b-date')?.addEventListener('change', (e) => {
    const bred = new Date(e.target.value);
    if (!isNaN(bred)) {
      const expected = new Date(bred.getTime() + 31 * 86400000);
      const expInput = document.getElementById('b-expected');
      if (expInput && !expInput.value) expInput.value = expected.toISOString().split('T')[0];
    }
  });

  const footer = `
    <button class="btn btn--ghost" id="b-cancel">Cancel</button>
    <button class="btn btn--primary" id="b-save">Schedule</button>
  `;

  const { close } = openModal({ title: 'Schedule breeding', body, footer });
  document.getElementById('b-cancel')?.addEventListener('click', close);

  document.getElementById('b-save')?.addEventListener('click', async () => {
    const buckEl  = document.getElementById('b-buck');
    const doeEl   = document.getElementById('b-doe');
    let valid = true;

    if (!buckEl.value) {
      buckEl.classList.add('is-error');
      const e = document.getElementById('b-buck-err');
      e.querySelector('span').textContent = 'Select a buck.';
      e.hidden = false;
      valid = false;
    }
    if (!doeEl.value) {
      doeEl.classList.add('is-error');
      const e = document.getElementById('b-doe-err');
      e.querySelector('span').textContent = 'Select a doe.';
      e.hidden = false;
      valid = false;
    }
    if (!valid) return;

    const saveBtn = document.getElementById('b-save');
    saveBtn.classList.add('is-loading');
    saveBtn.disabled = true;

    try {
      await createBreeding({
        buckId:           buckEl.value,
        doeId:            doeEl.value,
        bredOn:           document.getElementById('b-date').value,
        expectedKindling: document.getElementById('b-expected').value || null,
        notes:            document.getElementById('b-notes').value.trim() || null,
      });
      close();
      showToast({ type: 'success', title: 'Breeding scheduled' });
      await reloadList(contentEl, []);
    } catch (err) {
      saveBtn.classList.remove('is-loading');
      saveBtn.disabled = false;
      showToast({ type: 'error', title: 'Failed to schedule', message: err?.message ?? 'Please try again.' });
    }
  });
}

function openKindlingModal(breedingId, contentEl, rabbits) {
  const body = `
    <div style="display:flex;flex-direction:column;gap:var(--space-4);">
      <div class="form-row">
        <div class="form-group">
          <label for="k-date">Actual kindling date <span style="color:var(--danger)">*</span></label>
          <input type="date" id="k-date" class="input" value="${new Date().toISOString().split('T')[0]}" max="${new Date().toISOString().split('T')[0]}" />
        </div>
      </div>
      <div class="form-row">
        <div class="form-group">
          <label for="k-litter">Litter count</label>
          <input type="number" id="k-litter" class="input" placeholder="8" min="0" max="20" />
        </div>
        <div class="form-group">
          <label for="k-survived">Survived</label>
          <input type="number" id="k-survived" class="input" placeholder="6" min="0" max="20" />
        </div>
      </div>
      <div class="form-group">
        <label for="k-notes">Notes</label>
        <textarea id="k-notes" class="input input--textarea" rows="2" placeholder="Any observations about the birth…"></textarea>
      </div>
    </div>
  `;

  const footer = `
    <button class="btn btn--ghost" id="k-cancel">Cancel</button>
    <button class="btn btn--primary" id="k-save">Record birth</button>
  `;

  const { close } = openModal({ title: 'Record kindling', body, footer });
  document.getElementById('k-cancel')?.addEventListener('click', close);

  document.getElementById('k-save')?.addEventListener('click', async () => {
    const saveBtn = document.getElementById('k-save');
    saveBtn.classList.add('is-loading');
    saveBtn.disabled = true;

    try {
      await recordKindling(breedingId, {
        actualKindling: document.getElementById('k-date').value,
        litterCount:    parseInt(document.getElementById('k-litter').value) || null,
        survivedCount:  parseInt(document.getElementById('k-survived').value) || null,
        notes:          document.getElementById('k-notes').value.trim() || null,
      });
      close();
      showToast({ type: 'success', title: 'Birth recorded' });
      await reloadList(contentEl, rabbits);
    } catch (err) {
      saveBtn.classList.remove('is-loading');
      saveBtn.disabled = false;
      showToast({ type: 'error', title: 'Failed to record', message: err?.message ?? 'Please try again.' });
    }
  });
}

function getDaysInMonth(year, month) {
  const days = [];
  const date = new Date(year, month, 1);
  while (date.getMonth() === month) {
    days.push(new Date(date));
    date.setDate(date.getDate() + 1);
  }
  return days;
}

function isToday(d) {
  const t = new Date();
  return d.getDate() === t.getDate() && d.getMonth() === t.getMonth() && d.getFullYear() === t.getFullYear();
}

function formatDate(d) {
  if (!d) return '—';
  return new Date(d).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
}

function escHtml(s) { return String(s ?? '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#039;'); }
function esc(s)     { return String(s ?? '').replace(/"/g,'&quot;'); }
