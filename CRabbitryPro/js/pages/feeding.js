import { getFeedLogs, createFeedLog, deleteFeedLog, getFeedTypes, getFeedingStats, getDailyFeedSummary, getTodayFeedLogs } from '../services/feeding.service.js';
import { getActiveRabbitsForSelect } from '../services/rabbits.service.js';
import { can, isOwner } from '../state/permissions.js';
import { showToast } from '../components/toast.js';
import { openModal, confirmModal } from '../components/modal.js';
import { showSectionLoader, showEmptyState, showErrorState } from '../components/loader.js';
import { updateTopbarBreadcrumb } from '../components/topbar.js';

let filters = { rabbitId: 'all', feedType: 'all', dateFrom: '', dateTo: '' };

export default async function render(container) {
  updateTopbarBreadcrumb('feeding');
  filters = { rabbitId: 'all', feedType: 'all', dateFrom: '', dateTo: '' };

  container.innerHTML = `
    <div class="page page-enter">
      <div class="page__header">
        <div class="page__header-left">
          <h1 class="page__title">Feeding</h1>
          <p class="page__subtitle">Track daily feed consumption across your farm</p>
        </div>
        <div class="page__actions">
          ${can('feeding', 'create') ? `
            <button class="btn btn--primary" id="add-feed-btn">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="12" x2="12" y1="5" y2="19"/><line x1="5" x2="19" y1="12" y2="12"/></svg>
              Log feeding
            </button>
          ` : ''}
        </div>
      </div>

      <div class="grid-7-5 mb-8">
        <div>
          <div class="section__header">
            <p class="section__title">Today's logs</p>
          </div>
          <div id="today-section"></div>
        </div>
        <div>
          <div class="section__header">
            <p class="section__title">30-day summary</p>
          </div>
          <div id="summary-section"></div>
        </div>
      </div>

      <div style="display:flex;align-items:center;gap:var(--space-3);flex-wrap:wrap;margin-bottom:var(--space-6);">
        <select class="select" id="filter-rabbit"   style="width:auto;" aria-label="Filter by rabbit"><option value="all">All rabbits</option></select>
        <select class="select" id="filter-feedtype" style="width:auto;" aria-label="Filter by feed type"><option value="all">All feed types</option></select>
        <input type="date" class="input" id="filter-from" aria-label="From date" style="width:auto;" />
        <input type="date" class="input" id="filter-to"   aria-label="To date"   style="width:auto;" />
      </div>

      <div id="log-list"></div>
    </div>
  `;

  const todayEl   = container.querySelector('#today-section');
  const summaryEl = container.querySelector('#summary-section');
  const listEl    = container.querySelector('#log-list');

  showSectionLoader(todayEl, 3);
  showSectionLoader(summaryEl, 3);
  showSectionLoader(listEl, 5);

  const [logsRes, todayRes, summaryRes, statsRes, feedTypesRes, rabbitsRes] = await Promise.allSettled([
    getFeedLogs(filters),
    getTodayFeedLogs(),
    getDailyFeedSummary(30),
    getFeedingStats(),
    getFeedTypes(),
    getActiveRabbitsForSelect(),
  ]);

  const rabbits  = rabbitsRes.status  === 'fulfilled' ? (rabbitsRes.value ?? [])  : [];
  const feedTypes = feedTypesRes.status === 'fulfilled' ? (feedTypesRes.value ?? []) : [];

  populateFilters(container, rabbits, feedTypes);
  wireFilters(container, listEl);
  container.querySelector('#add-feed-btn')?.addEventListener('click', () => openAddModal(listEl, rabbits, feedTypes));

  renderToday(todayEl, todayRes.status === 'fulfilled' ? todayRes.value : []);
  renderSummary(summaryEl, summaryRes.status === 'fulfilled' ? summaryRes.value : [], statsRes.status === 'fulfilled' ? statsRes.value : null);

  if (logsRes.status === 'rejected') {
    showErrorState(listEl, { message: 'Could not load feed logs.', onRetry: () => render(container) });
    return;
  }

  renderLogs(listEl, logsRes.value ?? []);
}

function renderToday(el, logs) {
  if (logs.length === 0) {
    el.innerHTML = `<p class="text-sm text-tertiary" style="padding:var(--space-3) 0;">No feedings logged today yet.</p>`;
    return;
  }

  const totalKg = logs.reduce((s, l) => s + (l.quantity_kg ?? 0), 0);

  el.innerHTML = `
    <div style="margin-bottom:var(--space-3);">
      <p class="text-xs text-tertiary">Total today: <span class="text-accent font-semi">${round2(totalKg)} kg</span></p>
    </div>
    <div style="display:flex;flex-direction:column;gap:var(--space-2);">
      ${logs.slice(0, 5).map(l => `
        <div style="display:flex;align-items:center;gap:var(--space-3);padding:var(--space-2) var(--space-3);background:var(--bg-elevated);border:1px solid var(--border);border-radius:var(--radius-md);">
          <div style="flex:1;min-width:0;">
            <p class="text-sm text-primary">${escHtml(l.rabbit?.name || 'Farm-wide')}</p>
            <p class="text-xs text-tertiary">${escHtml(l.feed_type || 'Feed')}${l.quantity_kg ? ` · ${l.quantity_kg} kg` : ''}</p>
          </div>
          <p class="text-xs text-tertiary">${formatTime(l.created_at)}</p>
        </div>
      `).join('')}
    </div>
  `;
}

function renderSummary(el, dailySeries, stats) {
  if (dailySeries.length === 0) {
    el.innerHTML = `<p class="text-sm text-tertiary" style="padding:var(--space-3) 0;">No feeding data in the last 30 days.</p>`;
    return;
  }

  const totalKg = stats?.totalKg ?? dailySeries.reduce((s, d) => s + d.kg, 0);
  const byType  = stats?.byType ?? {};
  const topTypes = Object.entries(byType).sort((a, b) => b[1] - a[1]).slice(0, 3);

  el.innerHTML = `
    <div style="display:flex;flex-direction:column;gap:var(--space-3);">
      <div style="display:flex;justify-content:space-between;align-items:baseline;">
        <p class="text-xs text-tertiary">Total consumed</p>
        <p class="text-base font-semi text-primary">${round2(totalKg)} kg</p>
      </div>
      ${topTypes.length > 0 ? `
        <div style="display:flex;flex-direction:column;gap:var(--space-2);">
          ${topTypes.map(([type, kg]) => {
            const pct = totalKg > 0 ? Math.round((kg / totalKg) * 100) : 0;
            return `
              <div>
                <div style="display:flex;justify-content:space-between;margin-bottom:var(--space-1);">
                  <p class="text-xs text-secondary">${escHtml(type)}</p>
                  <p class="text-xs text-tertiary">${round2(kg)} kg</p>
                </div>
                <div class="progress-bar">
                  <div class="progress-bar__fill" style="width:${pct}%;"></div>
                </div>
              </div>
            `;
          }).join('')}
        </div>
      ` : ''}
      <canvas id="feed-chart" height="100" aria-label="Daily feeding chart" role="img"></canvas>
    </div>
  `;

  renderFeedChart(dailySeries);
}

async function renderFeedChart(series) {
  const canvas = document.getElementById('feed-chart');
  if (!canvas || series.length === 0) return;

  try {
    const { Chart, registerables } = await import('chart.js');
    Chart.register(...registerables);

    new Chart(canvas, {
      type: 'line',
      data: {
        labels:   series.map(d => new Date(d.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })),
        datasets: [{
          data:            series.map(d => d.kg),
          borderColor:     '#4ADE80',
          backgroundColor: 'rgba(74,222,128,0.08)',
          borderWidth:     2,
          pointRadius:     2,
          tension:         0.4,
          fill:            true,
        }],
      },
      options: {
        responsive: true,
        plugins:    { legend: { display: false }, tooltip: { callbacks: { label: ctx => `${ctx.parsed.y} kg` } } },
        scales: {
          x: { ticks: { color: '#64748B', font: { size: 10 }, maxTicksLimit: 6 }, grid: { color: '#2D3148' } },
          y: { ticks: { color: '#64748B', font: { size: 10 } },                  grid: { color: '#2D3148' }, beginAtZero: true },
        },
      },
    });
  } catch { }
}

function renderLogs(listEl, logs) {
  if (logs.length === 0) {
    showEmptyState(listEl, {
      title: 'No feed logs found',
      body:  'Log your first feeding to start tracking consumption.',
      action: can('feeding', 'create') ? `<button class="btn btn--primary" id="empty-add">Log feeding</button>` : '',
    });
    return;
  }

  listEl.innerHTML = `
    <div class="table-wrap">
      <table class="table" aria-label="Feed logs">
        <thead>
          <tr><th>Date</th><th>Rabbit</th><th>Feed type</th><th>Quantity</th><th>Logged by</th><th>Notes</th><th></th></tr>
        </thead>
        <tbody>${logs.map(buildLogRow).join('')}</tbody>
      </table>
    </div>
  `;

  if (isOwner()) {
    listEl.querySelectorAll('[data-del-feed]').forEach(btn => {
      btn.addEventListener('click', async () => {
        const ok = await confirmModal({ title: 'Delete feed log', variant: 'danger', confirmLabel: 'Delete', message: 'Delete this feeding record?' });
        if (!ok) return;
        try {
          await deleteFeedLog(btn.dataset.delFeed);
          btn.closest('tr').remove();
          showToast({ type: 'success', title: 'Feed log deleted' });
        } catch (err) {
          showToast({ type: 'error', title: 'Delete failed', message: err?.message ?? 'Please try again.' });
        }
      });
    });
  }
}

function buildLogRow(l) {
  return `
    <tr>
      <td class="table__cell--mono">${escHtml(formatDate(l.date))}</td>
      <td>
        ${l.rabbit
          ? `<div style="display:flex;align-items:center;gap:var(--space-2);">
               ${l.rabbit.photo_url ? `<img src="${esc(l.rabbit.photo_url)}" alt="" class="rabbit-avatar rabbit-avatar--sm">` : `<div class="rabbit-avatar rabbit-avatar--sm flex-center" style="background:var(--accent-subtle);font-size:10px;font-weight:600;color:var(--accent);" aria-hidden="true">${escHtml(l.rabbit.name.slice(0,2).toUpperCase())}</div>`}
               <span class="table__cell--primary">${escHtml(l.rabbit.name)}</span>
             </div>`
          : `<span class="text-tertiary text-sm">Farm-wide</span>`
        }
      </td>
      <td>${escHtml(l.feed_type || '—')}</td>
      <td>${l.quantity_kg != null ? `<span class="font-medium text-primary">${l.quantity_kg} kg</span>` : '—'}</td>
      <td class="text-secondary text-sm">${escHtml(l.logger?.full_name || '—')}</td>
      <td class="line-clamp-2 text-secondary text-sm" style="max-width:160px;white-space:normal;">${escHtml(l.notes || '—')}</td>
      <td class="table__cell--actions">
        ${isOwner() ? `
          <button class="btn btn--ghost btn--icon btn--sm" data-del-feed="${esc(l.id)}" aria-label="Delete log">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="var(--danger)" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg>
          </button>
        ` : ''}
      </td>
    </tr>
  `;
}

function populateFilters(container, rabbits, feedTypes) {
  const rabbitSel   = container.querySelector('#filter-rabbit');
  const feedTypeSel = container.querySelector('#filter-feedtype');
  rabbits.forEach(r => {
    const o = document.createElement('option'); o.value = r.id; o.textContent = r.name; rabbitSel.appendChild(o);
  });
  feedTypes.forEach(t => {
    const o = document.createElement('option'); o.value = t; o.textContent = t; feedTypeSel.appendChild(o);
  });
}

function wireFilters(container, listEl) {
  container.querySelector('#filter-rabbit').addEventListener('change',   e => { filters.rabbitId = e.target.value; reload(listEl); });
  container.querySelector('#filter-feedtype').addEventListener('change', e => { filters.feedType  = e.target.value; reload(listEl); });
  container.querySelector('#filter-from').addEventListener('change',     e => { filters.dateFrom  = e.target.value; reload(listEl); });
  container.querySelector('#filter-to').addEventListener('change',       e => { filters.dateTo    = e.target.value; reload(listEl); });
}

async function reload(listEl) {
  showSectionLoader(listEl, 4);
  try {
    renderLogs(listEl, await getFeedLogs(filters));
  } catch {
    showErrorState(listEl, { message: 'Could not load feed logs.', onRetry: () => reload(listEl) });
  }
}

function openAddModal(listEl, rabbits, feedTypes) {
  const body = `
    <div style="display:flex;flex-direction:column;gap:var(--space-4);">
      <div class="form-row">
        <div class="form-group">
          <label for="f-rabbit">Rabbit <span class="text-tertiary" style="font-weight:400;">(optional)</span></label>
          <select id="f-rabbit" class="select">
            <option value="">Farm-wide</option>
            ${rabbits.map(r => `<option value="${esc(r.id)}">${escHtml(r.name)}</option>`).join('')}
          </select>
        </div>
        <div class="form-group">
          <label for="f-date">Date</label>
          <input type="date" id="f-date" class="input" value="${new Date().toISOString().split('T')[0]}" max="${new Date().toISOString().split('T')[0]}" />
        </div>
      </div>
      <div class="form-row">
        <div class="form-group">
          <label for="f-type">Feed type</label>
          <input type="text" id="f-type" class="input" placeholder="Pellets, hay, greens…" list="feedtype-dl" />
          <datalist id="feedtype-dl">${feedTypes.map(t => `<option value="${esc(t)}">`).join('')}</datalist>
        </div>
        <div class="form-group">
          <label for="f-qty">Quantity (kg)</label>
          <input type="number" id="f-qty" class="input" placeholder="1.5" min="0" step="0.01" />
        </div>
      </div>
      <div class="form-group">
        <label for="f-notes">Notes</label>
        <textarea id="f-notes" class="input input--textarea" rows="2" placeholder="Any notes about this feeding…"></textarea>
      </div>
    </div>
  `;

  const footer = `
    <button class="btn btn--ghost" id="f-cancel">Cancel</button>
    <button class="btn btn--primary" id="f-save">Log feeding</button>
  `;

  const { close } = openModal({ title: 'Log feeding', body, footer });
  document.getElementById('f-cancel')?.addEventListener('click', close);

  document.getElementById('f-save')?.addEventListener('click', async () => {
    const saveBtn = document.getElementById('f-save');
    saveBtn.classList.add('is-loading');
    saveBtn.disabled = true;

    try {
      await createFeedLog({
        rabbitId:   document.getElementById('f-rabbit').value || null,
        date:       document.getElementById('f-date').value,
        feedType:   document.getElementById('f-type').value.trim()   || null,
        quantityKg: parseFloat(document.getElementById('f-qty').value) || null,
        notes:      document.getElementById('f-notes').value.trim()  || null,
      });
      close();
      showToast({ type: 'success', title: 'Feeding logged' });
      await reload(listEl);
    } catch (err) {
      saveBtn.classList.remove('is-loading');
      saveBtn.disabled = false;
      showToast({ type: 'error', title: 'Failed to log', message: err?.message ?? 'Please try again.' });
    }
  });
}

function round2(n) { return Math.round(n * 100) / 100; }

function formatDate(d) {
  if (!d) return '—';
  return new Date(d).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
}

function formatTime(d) {
  if (!d) return '';
  return new Date(d).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
}

function escHtml(s) { return String(s ?? '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#039;'); }
function esc(s)     { return String(s ?? '').replace(/"/g,'&quot;'); }
