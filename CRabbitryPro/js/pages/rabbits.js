import { getRabbits, getRabbitBreeds, getRabbitStats, createRabbit, deleteRabbit, calculateAge } from '../services/rabbits.service.js';
import { can, isOwner } from '../state/permissions.js';
import { showToast } from '../components/toast.js';
import { openModal, confirmModal } from '../components/modal.js';
import { showSectionLoader, showEmptyState, showErrorState } from '../components/loader.js';
import { navigate } from '../router/router.js';
import { updateTopbarBreadcrumb } from '../components/topbar.js';

let filters   = { status: 'active', search: '', gender: 'all', breed: 'all' };
let allBreeds = [];

export default async function render(container) {
  updateTopbarBreadcrumb('rabbits');
  filters = { status: 'active', search: '', gender: 'all', breed: 'all' };

  container.innerHTML = `
    <div class="page page-enter">
      <div class="page__header">
        <div class="page__header-left">
          <h1 class="page__title">Rabbits</h1>
          <p class="page__subtitle" id="rabbit-count">Loading…</p>
        </div>
        <div class="page__actions">
          ${can('rabbits', 'create') ? `
            <button class="btn btn--primary" id="add-rabbit-btn">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="12" x2="12" y1="5" y2="19"/><line x1="5" x2="19" y1="12" y2="12"/></svg>
              Add rabbit
            </button>
          ` : ''}
        </div>
      </div>

      <div style="display:flex;align-items:center;gap:var(--space-3);flex-wrap:wrap;margin-bottom:var(--space-6);">
        <div class="search-input" style="flex:1;min-width:200px;max-width:320px;">
          <svg class="search-input__icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/>
          </svg>
          <input type="text" id="search-input" placeholder="Search by name…" aria-label="Search rabbits" />
        </div>
        <select class="select" id="filter-status" style="width:auto;" aria-label="Filter by status">
          <option value="all">All status</option>
          <option value="active" selected>Active</option>
          <option value="sold">Sold</option>
          <option value="deceased">Deceased</option>
          <option value="archived">Archived</option>
        </select>
        <select class="select" id="filter-gender" style="width:auto;" aria-label="Filter by gender">
          <option value="all">All genders</option>
          <option value="male">Bucks</option>
          <option value="female">Does</option>
        </select>
        <select class="select" id="filter-breed" style="width:auto;" aria-label="Filter by breed">
          <option value="all">All breeds</option>
        </select>
      </div>

      <div id="rabbit-list"></div>
    </div>
  `;

  const listEl  = container.querySelector('#rabbit-list');
  const countEl = container.querySelector('#rabbit-count');
  showSectionLoader(listEl, 6);

  wireFilters(container, listEl);
  container.querySelector('#add-rabbit-btn')?.addEventListener('click', () => openAddModal(listEl));

  const [rabbitsRes, breedsRes, statsRes] = await Promise.allSettled([
    getRabbits(filters),
    getRabbitBreeds(),
    getRabbitStats(),
  ]);

  if (breedsRes.status === 'fulfilled') {
    allBreeds = breedsRes.value ?? [];
    const breedSelect = container.querySelector('#filter-breed');
    allBreeds.forEach(b => {
      const opt = document.createElement('option');
      opt.value = b; opt.textContent = b;
      breedSelect.appendChild(opt);
    });
  }

  if (statsRes.status === 'fulfilled') {
    const s = statsRes.value;
    countEl.textContent = `${s.active} active · ${s.total} total`;
  } else {
    countEl.textContent = '';
  }

  if (rabbitsRes.status === 'rejected') {
    showErrorState(listEl, { message: 'Could not load rabbits.', onRetry: () => render(container) });
    return;
  }

  renderList(listEl, rabbitsRes.value ?? []);
}

function wireFilters(container, listEl) {
  let debounce = null;
  container.querySelector('#search-input').addEventListener('input', e => {
    filters.search = e.target.value.trim();
    clearTimeout(debounce);
    debounce = setTimeout(() => reload(listEl), 350);
  });
  container.querySelector('#filter-status').addEventListener('change', e => { filters.status = e.target.value; reload(listEl); });
  container.querySelector('#filter-gender').addEventListener('change', e => { filters.gender = e.target.value; reload(listEl); });
  container.querySelector('#filter-breed').addEventListener('change',  e => { filters.breed  = e.target.value; reload(listEl); });
}

async function reload(listEl) {
  showSectionLoader(listEl, 4);
  try {
    renderList(listEl, await getRabbits(filters));
  } catch {
    showErrorState(listEl, { message: 'Could not load rabbits.', onRetry: () => reload(listEl) });
  }
}

function renderList(listEl, rabbits) {
  if (rabbits.length === 0) {
    showEmptyState(listEl, {
      icon:   '<path d="M20 8.84a10.56 10.56 0 0 0-2.09-5.02 1 1 0 0 0-1.66.17c-.2.42-.26.9-.17 1.37-.84-.22-1.64-.5-2.42-.83A14.9 14.9 0 0 0 12 4a14.9 14.9 0 0 0-2.66.53c-.78.33-1.58.61-2.42.83.09-.48.03-.95-.17-1.37a1 1 0 0 0-1.66-.17A10.56 10.56 0 0 0 3 8.84a7.5 7.5 0 0 0-.08 1c0 4.42 4.03 8 9 8h.17A7.5 7.5 0 0 0 21 9.84a7.5 7.5 0 0 0-.08-1h.08z"/>',
      title:  filters.search ? 'No rabbits match your search' : 'No rabbits yet',
      body:   filters.search ? 'Try a different name or clear your filters.' : 'Add your first rabbit to start tracking.',
      action: can('rabbits', 'create') ? `<button class="btn btn--primary" id="empty-add">Add first rabbit</button>` : '',
    });
    listEl.querySelector('#empty-add')?.addEventListener('click', () => openAddModal(listEl));
    return;
  }

  listEl.innerHTML = `
    <div class="table-wrap">
      <table class="table" aria-label="Rabbits">
        <thead>
          <tr>
            <th>Name</th><th>Breed</th><th>Gender</th><th>Age</th><th>Weight</th><th>Status</th><th></th>
          </tr>
        </thead>
        <tbody>${rabbits.map(buildRow).join('')}</tbody>
      </table>
    </div>
  `;

  listEl.querySelectorAll('tr[data-id]').forEach(row => {
    row.style.cursor = 'pointer';
    row.addEventListener('click', e => {
      if (e.target.closest('button')) return;
      navigate(`/rabbits/${row.dataset.id}`);
    });
  });

  listEl.querySelectorAll('[data-del]').forEach(btn => {
    btn.addEventListener('click', async e => {
      e.stopPropagation();
      const { id, name } = btn.dataset;
      const ok = await confirmModal({
        title: 'Remove rabbit', variant: 'danger', confirmLabel: 'Remove',
        message: `Remove "${name}"? This permanently deletes all their records.`,
      });
      if (!ok) return;
      try {
        await deleteRabbit(id);
        btn.closest('tr').remove();
        showToast({ type: 'success', title: 'Rabbit removed', message: `${name} deleted.` });
      } catch (err) {
        showToast({ type: 'error', title: 'Delete failed', message: err?.message ?? 'Please try again.' });
      }
    });
  });
}

function buildRow(r) {
  const age = calculateAge(r.date_of_birth);
  const STATUS = { active: 'accent', sold: 'neutral', deceased: 'danger', archived: 'neutral' };
  const initials = r.name.slice(0, 2).toUpperCase();

  return `
    <tr data-id="${esc(r.id)}">
      <td>
        <div style="display:flex;align-items:center;gap:var(--space-3);">
          ${r.photo_url
            ? `<img src="${esc(r.photo_url)}" alt="" class="rabbit-avatar rabbit-avatar--sm">`
            : `<div class="rabbit-avatar rabbit-avatar--sm flex-center" style="background:var(--accent-subtle);font-size:10px;font-weight:600;color:var(--accent);" aria-hidden="true">${escHtml(initials)}</div>`
          }
          <span class="table__cell--primary">${escHtml(r.name)}</span>
        </div>
      </td>
      <td>${escHtml(r.breed || '—')}</td>
      <td style="text-transform:capitalize;">${escHtml(r.gender === 'male' ? 'Buck' : r.gender === 'female' ? 'Doe' : '—')}</td>
      <td>${escHtml(age || '—')}</td>
      <td>${r.weight_kg != null ? `${r.weight_kg} kg` : '—'}</td>
      <td><span class="badge badge--${STATUS[r.status] || 'neutral'}">${escHtml(r.status)}</span></td>
      <td class="table__cell--actions">
        <div style="display:flex;gap:var(--space-1);justify-content:flex-end;">
          <button class="btn btn--ghost btn--icon btn--sm" data-view="${esc(r.id)}" aria-label="View ${esc(r.name)}">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7z"/><circle cx="12" cy="12" r="3"/></svg>
          </button>
          ${isOwner() ? `
            <button class="btn btn--ghost btn--icon btn--sm" data-del="${esc(r.id)}" data-id="${esc(r.id)}" data-name="${esc(r.name)}" aria-label="Delete ${esc(r.name)}">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="var(--danger)" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg>
            </button>
          ` : ''}
        </div>
      </td>
    </tr>
  `;
}

function openAddModal(listEl) {
  const body = `
    <div style="display:flex;flex-direction:column;gap:var(--space-4);">
      <div class="form-row">
        <div class="form-group">
          <label for="m-name">Name <span style="color:var(--danger)">*</span></label>
          <input type="text" id="m-name" class="input" placeholder="Daisy" maxlength="60" />
          <p class="field-error" id="m-name-err" hidden><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" x2="12" y1="8" y2="12"/><line x1="12" x2="12.01" y1="16" y2="16"/></svg><span></span></p>
        </div>
        <div class="form-group">
          <label for="m-breed">Breed</label>
          <input type="text" id="m-breed" class="input" placeholder="New Zealand White" list="breed-dl" />
          <datalist id="breed-dl">${allBreeds.map(b => `<option value="${esc(b)}">`).join('')}</datalist>
        </div>
      </div>
      <div class="form-row">
        <div class="form-group">
          <label for="m-gender">Gender</label>
          <select id="m-gender" class="select">
            <option value="unknown">Unknown</option>
            <option value="male">Buck (male)</option>
            <option value="female">Doe (female)</option>
          </select>
        </div>
        <div class="form-group">
          <label for="m-dob">Date of birth</label>
          <input type="date" id="m-dob" class="input" max="${new Date().toISOString().split('T')[0]}" />
        </div>
      </div>
      <div class="form-row">
        <div class="form-group">
          <label for="m-color">Color</label>
          <input type="text" id="m-color" class="input" placeholder="White with grey tips" />
        </div>
        <div class="form-group">
          <label for="m-weight">Weight (kg)</label>
          <input type="number" id="m-weight" class="input" placeholder="2.5" min="0" max="20" step="0.01" />
        </div>
      </div>
      <div class="form-group">
        <label for="m-notes">Notes</label>
        <textarea id="m-notes" class="input input--textarea" placeholder="Any notes about this rabbit…" rows="2"></textarea>
      </div>
    </div>
  `;

  const footer = `
    <button class="btn btn--ghost" id="m-cancel">Cancel</button>
    <button class="btn btn--primary" id="m-save">Add rabbit</button>
  `;

  const { close } = openModal({ title: 'Add rabbit', subtitle: 'New rabbits are set to active by default.', body, footer });
  document.getElementById('m-cancel')?.addEventListener('click', close);

  document.getElementById('m-save')?.addEventListener('click', async () => {
    const nameEl  = document.getElementById('m-name');
    const nameErr = document.getElementById('m-name-err');
    const name    = nameEl.value.trim();

    if (!name) {
      nameEl.classList.add('is-error');
      nameErr.querySelector('span').textContent = 'Name is required.';
      nameErr.hidden = false;
      nameEl.focus();
      return;
    }

    const saveBtn = document.getElementById('m-save');
    saveBtn.classList.add('is-loading');
    saveBtn.disabled = true;

    try {
      await createRabbit({
        name,
        breed:       document.getElementById('m-breed').value.trim()   || null,
        gender:      document.getElementById('m-gender').value,
        dateOfBirth: document.getElementById('m-dob').value            || null,
        color:       document.getElementById('m-color').value.trim()   || null,
        weightKg:    parseFloat(document.getElementById('m-weight').value) || null,
        notes:       document.getElementById('m-notes').value.trim()   || null,
      });
      close();
      showToast({ type: 'success', title: 'Rabbit added', message: `${name} has been added to your farm.` });
      await reload(listEl);
    } catch (err) {
      saveBtn.classList.remove('is-loading');
      saveBtn.disabled = false;
      showToast({ type: 'error', title: 'Failed to add', message: err?.message ?? 'Please try again.' });
    }
  });
}

function esc(s)    { return String(s ?? '').replace(/"/g, '&quot;'); }
function escHtml(s){ return String(s ?? '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#039;'); }
