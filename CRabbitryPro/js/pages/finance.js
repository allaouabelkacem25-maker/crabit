import { getFinanceRecords, createFinanceRecord, deleteFinanceRecord, getFinanceSummary, getMonthlyFinanceSeries, FINANCE_CATEGORIES, FINANCE_CATEGORY_LABELS } from '../services/finance.service.js';
import { showToast } from '../components/toast.js';
import { openModal, confirmModal } from '../components/modal.js';
import { showSectionLoader, showEmptyState, showErrorState } from '../components/loader.js';
import { updateTopbarBreadcrumb } from '../components/topbar.js';

let filters = { type: 'all', category: 'all', dateFrom: '', dateTo: '' };
let activeTab = 'all';

export default async function render(container) {
  updateTopbarBreadcrumb('finance');
  filters   = { type: 'all', category: 'all', dateFrom: '', dateTo: '' };
  activeTab = 'all';

  const now       = new Date();
  const monthFrom = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`;
  const monthTo   = now.toISOString().split('T')[0];

  container.innerHTML = `
    <div class="page page-enter">
      <div class="page__header">
        <div class="page__header-left">
          <h1 class="page__title">Finance</h1>
          <p class="page__subtitle">Track income, expenses, and profit</p>
        </div>
        <div class="page__actions">
          <button class="btn btn--secondary" id="add-expense-btn">Add expense</button>
          <button class="btn btn--primary"   id="add-income-btn">Add income</button>
        </div>
      </div>

      <div id="summary-row" class="mb-8"></div>

      <div class="grid-7-5 mb-8">
        <div>
          <div class="section__header"><p class="section__title">Monthly overview</p></div>
          <div class="card" style="padding:var(--space-4);">
            <canvas id="finance-chart" height="200" aria-label="Monthly income vs expenses chart" role="img"></canvas>
          </div>
        </div>
        <div>
          <div class="section__header"><p class="section__title">This month</p></div>
          <div id="month-breakdown"></div>
        </div>
      </div>

      <div style="display:flex;align-items:center;gap:var(--space-3);flex-wrap:wrap;margin-bottom:var(--space-4);">
        <div class="tabs" style="flex:1;" role="tablist" aria-label="Transaction type">
          <button class="tab is-active" role="tab" aria-selected="true"  data-tab="all"     >All</button>
          <button class="tab"           role="tab" aria-selected="false" data-tab="income"  >Income</button>
          <button class="tab"           role="tab" aria-selected="false" data-tab="expense" >Expenses</button>
        </div>
        <select class="select" id="filter-category" style="width:auto;" aria-label="Filter by category">
          <option value="all">All categories</option>
          ${FINANCE_CATEGORIES.all.map(c => `<option value="${esc(c)}">${escHtml(FINANCE_CATEGORY_LABELS[c] || c)}</option>`).join('')}
        </select>
        <input type="date" class="input" id="filter-from" style="width:auto;" aria-label="From date" />
        <input type="date" class="input" id="filter-to"   style="width:auto;" aria-label="To date" />
      </div>

      <div id="records-list"></div>
    </div>
  `;

  const summaryEl   = container.querySelector('#summary-row');
  const breakdownEl = container.querySelector('#month-breakdown');
  const listEl      = container.querySelector('#records-list');

  summaryEl.innerHTML = `<div class="stats-grid">${Array(3).fill('<div class="stat-card"><div class="skeleton skeleton--text" style="width:50%;"></div><div class="skeleton" style="height:32px;width:60%;border-radius:6px;margin-top:8px;"></div></div>').join('')}</div>`;
  showSectionLoader(breakdownEl, 3);
  showSectionLoader(listEl, 6);

  const [recordsRes, summaryRes, monthlyRes] = await Promise.allSettled([
    getFinanceRecords(filters),
    getFinanceSummary({ dateFrom: monthFrom, dateTo: monthTo }),
    getMonthlyFinanceSeries(12),
  ]);

  if (summaryRes.status === 'fulfilled') {
    renderSummary(summaryEl, summaryRes.value);
    renderBreakdown(breakdownEl, summaryRes.value);
  } else {
    summaryEl.innerHTML = '';
    breakdownEl.innerHTML = '';
  }

  if (monthlyRes.status === 'fulfilled') {
    renderChart(monthlyRes.value);
  }

  if (recordsRes.status === 'rejected') {
    showErrorState(listEl, { message: 'Could not load finance records.', onRetry: () => render(container) });
    return;
  }

  renderRecords(listEl, recordsRes.value ?? []);
  wireTabs(container, listEl);
  wireFilters(container, listEl);

  container.querySelector('#add-income-btn').addEventListener('click',  () => openAddModal(listEl, 'income'));
  container.querySelector('#add-expense-btn').addEventListener('click', () => openAddModal(listEl, 'expense'));
}

function renderSummary(el, s) {
  const profitColor = s.profit >= 0 ? 'accent' : 'danger';
  el.innerHTML = `
    <div class="stats-grid">
      <div class="stat-card">
        <p class="stat-card__label">Income this month</p>
        <p class="stat-card__value" style="color:var(--accent);">${fmtCurrency(s.totalIncome)}</p>
      </div>
      <div class="stat-card">
        <p class="stat-card__label">Expenses this month</p>
        <p class="stat-card__value" style="color:var(--danger);">${fmtCurrency(s.totalExpenses)}</p>
      </div>
      <div class="stat-card">
        <p class="stat-card__label">Net profit</p>
        <p class="stat-card__value" style="color:var(--${profitColor});">${fmtCurrency(s.profit)}</p>
        ${s.profitMargin != null ? `<p class="stat-card__change stat-card__change--flat">${s.profitMargin}% margin</p>` : ''}
      </div>
    </div>
  `;
}

function renderBreakdown(el, s) {
  const incomeEntries  = Object.entries(s.incomeByCategory);
  const expenseEntries = Object.entries(s.expenseByCategory);

  if (incomeEntries.length === 0 && expenseEntries.length === 0) {
    el.innerHTML = `<p class="text-sm text-tertiary">No transactions recorded this month.</p>`;
    return;
  }

  el.innerHTML = `
    <div class="card" style="display:flex;flex-direction:column;gap:var(--space-4);">
      ${incomeEntries.length > 0 ? `
        <div>
          <p class="text-xs text-tertiary font-semi uppercase tracking-wide mb-3">Income</p>
          ${incomeEntries.map(([cat, amt]) => buildBreakdownBar(cat, amt, s.totalIncome, 'accent')).join('')}
        </div>
      ` : ''}
      ${expenseEntries.length > 0 ? `
        <div>
          <p class="text-xs text-tertiary font-semi uppercase tracking-wide mb-3">Expenses</p>
          ${expenseEntries.map(([cat, amt]) => buildBreakdownBar(cat, amt, s.totalExpenses, 'danger')).join('')}
        </div>
      ` : ''}
    </div>
  `;
}

function buildBreakdownBar(cat, amount, total, color) {
  const pct = total > 0 ? Math.round((amount / total) * 100) : 0;
  return `
    <div style="margin-bottom:var(--space-3);">
      <div style="display:flex;justify-content:space-between;margin-bottom:var(--space-1);">
        <p class="text-sm text-secondary">${escHtml(FINANCE_CATEGORY_LABELS[cat] || cat)}</p>
        <p class="text-sm text-primary font-medium">${fmtCurrency(amount)}</p>
      </div>
      <div class="progress-bar">
        <div class="progress-bar__fill progress-bar__fill--${color === 'danger' ? 'danger' : ''}" style="width:${pct}%;background:var(--${color});"></div>
      </div>
    </div>
  `;
}

async function renderChart(series) {
  const canvas = document.getElementById('finance-chart');
  if (!canvas || series.length === 0) return;

  try {
    const { Chart, registerables } = await import('chart.js');
    Chart.register(...registerables);

    new Chart(canvas, {
      type: 'bar',
      data: {
        labels:   series.map(s => s.month),
        datasets: [
          {
            label:           'Income',
            data:            series.map(s => s.income),
            backgroundColor: 'rgba(74,222,128,0.7)',
            borderRadius:    4,
          },
          {
            label:           'Expenses',
            data:            series.map(s => s.expenses),
            backgroundColor: 'rgba(248,113,113,0.7)',
            borderRadius:    4,
          },
        ],
      },
      options: {
        responsive:          true,
        interaction:         { mode: 'index' },
        plugins: {
          legend: { labels: { color: '#94A3B8', font: { size: 11 } } },
          tooltip: { callbacks: { label: ctx => `${ctx.dataset.label}: ${fmtCurrency(ctx.parsed.y)}` } },
        },
        scales: {
          x: { ticks: { color: '#64748B', font: { size: 10 } }, grid: { color: '#2D3148' } },
          y: { ticks: { color: '#64748B', font: { size: 10 }, callback: v => fmtCurrencyShort(v) }, grid: { color: '#2D3148' }, beginAtZero: true },
        },
      },
    });
  } catch { }
}

function renderRecords(listEl, records) {
  if (records.length === 0) {
    showEmptyState(listEl, {
      title: 'No financial records',
      body:  'Start recording income and expenses to track your farm\'s profitability.',
      action: `<button class="btn btn--primary" id="empty-add-income">Add first record</button>`,
    });
    listEl.querySelector('#empty-add-income')?.addEventListener('click', () => openAddModal(listEl, 'income'));
    return;
  }

  listEl.innerHTML = `
    <div class="table-wrap">
      <table class="table" aria-label="Finance records">
        <thead>
          <tr><th>Date</th><th>Type</th><th>Category</th><th>Description</th><th style="text-align:right;">Amount</th><th></th></tr>
        </thead>
        <tbody>${records.map(buildRecordRow).join('')}</tbody>
      </table>
    </div>
  `;

  listEl.querySelectorAll('[data-del-finance]').forEach(btn => {
    btn.addEventListener('click', async () => {
      const ok = await confirmModal({ title: 'Delete record', variant: 'danger', confirmLabel: 'Delete', message: 'Delete this financial record permanently?' });
      if (!ok) return;
      try {
        await deleteFinanceRecord(btn.dataset.delFinance);
        btn.closest('tr').remove();
        showToast({ type: 'success', title: 'Record deleted' });
      } catch (err) {
        showToast({ type: 'error', title: 'Delete failed', message: err?.message ?? 'Please try again.' });
      }
    });
  });
}

function buildRecordRow(r) {
  const isIncome = r.type === 'income';
  return `
    <tr>
      <td class="table__cell--mono">${escHtml(formatDate(r.date))}</td>
      <td><span class="badge badge--${isIncome ? 'accent' : 'danger'}">${escHtml(r.type)}</span></td>
      <td>${escHtml(FINANCE_CATEGORY_LABELS[r.category] || r.category)}</td>
      <td class="text-secondary text-sm line-clamp-2" style="max-width:200px;white-space:normal;">${escHtml(r.description || '—')}</td>
      <td style="text-align:right;font-weight:var(--weight-semi);color:var(--${isIncome ? 'accent' : 'danger'});">
        ${isIncome ? '+' : '−'}${fmtCurrency(r.amount)}
      </td>
      <td class="table__cell--actions">
        <button class="btn btn--ghost btn--icon btn--sm" data-del-finance="${esc(r.id)}" aria-label="Delete record">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="var(--danger)" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg>
        </button>
      </td>
    </tr>
  `;
}

function wireTabs(container, listEl) {
  container.querySelectorAll('[data-tab]').forEach(btn => {
    btn.addEventListener('click', () => {
      container.querySelectorAll('[data-tab]').forEach(b => {
        b.classList.toggle('is-active', b === btn);
        b.setAttribute('aria-selected', b === btn ? 'true' : 'false');
      });
      activeTab     = btn.dataset.tab;
      filters.type  = activeTab === 'all' ? 'all' : activeTab;
      reloadList(listEl);
    });
  });
}

function wireFilters(container, listEl) {
  container.querySelector('#filter-category').addEventListener('change', e => { filters.category = e.target.value; reloadList(listEl); });
  container.querySelector('#filter-from').addEventListener('change',     e => { filters.dateFrom  = e.target.value; reloadList(listEl); });
  container.querySelector('#filter-to').addEventListener('change',       e => { filters.dateTo    = e.target.value; reloadList(listEl); });
}

async function reloadList(listEl) {
  showSectionLoader(listEl, 4);
  try {
    renderRecords(listEl, await getFinanceRecords(filters));
  } catch {
    showErrorState(listEl, { message: 'Could not load records.', onRetry: () => reloadList(listEl) });
  }
}

function openAddModal(listEl, defaultType) {
  const isIncome = defaultType === 'income';

  const body = `
    <div style="display:flex;flex-direction:column;gap:var(--space-4);">
      <div class="form-group">
        <label for="fin-type">Type</label>
        <select id="fin-type" class="select">
          <option value="income"  ${isIncome  ? 'selected' : ''}>Income</option>
          <option value="expense" ${!isIncome ? 'selected' : ''}>Expense</option>
        </select>
      </div>
      <div class="form-row">
        <div class="form-group">
          <label for="fin-amount">Amount <span style="color:var(--danger)">*</span></label>
          <input type="number" id="fin-amount" class="input" placeholder="0.00" min="0" step="0.01" />
          <p class="field-error" id="fin-amount-err" hidden><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" x2="12" y1="8" y2="12"/><line x1="12" x2="12.01" y1="16" y2="16"/></svg><span></span></p>
        </div>
        <div class="form-group">
          <label for="fin-date">Date</label>
          <input type="date" id="fin-date" class="input" value="${new Date().toISOString().split('T')[0]}" max="${new Date().toISOString().split('T')[0]}" />
        </div>
      </div>
      <div class="form-group">
        <label for="fin-category">Category</label>
        <select id="fin-category" class="select">
          ${FINANCE_CATEGORIES[defaultType].map(c => `<option value="${esc(c)}">${escHtml(FINANCE_CATEGORY_LABELS[c] || c)}</option>`).join('')}
        </select>
      </div>
      <div class="form-group">
        <label for="fin-desc">Description</label>
        <input type="text" id="fin-desc" class="input" placeholder="e.g. Sale of 3 Rex rabbits" />
      </div>
    </div>
  `;

  document.getElementById('fin-type')?.addEventListener('change', (e) => {
    const type = e.target.value;
    const catSel = document.getElementById('fin-category');
    if (!catSel) return;
    catSel.innerHTML = FINANCE_CATEGORIES[type]
      .map(c => `<option value="${esc(c)}">${escHtml(FINANCE_CATEGORY_LABELS[c] || c)}</option>`)
      .join('');
  });

  const footer = `
    <button class="btn btn--ghost" id="fin-cancel">Cancel</button>
    <button class="btn btn--primary" id="fin-save">Add record</button>
  `;

  const { close } = openModal({ title: `Add ${defaultType}`, body, footer });
  document.getElementById('fin-cancel')?.addEventListener('click', close);

  document.getElementById('fin-save')?.addEventListener('click', async () => {
    const amountEl  = document.getElementById('fin-amount');
    const amountErr = document.getElementById('fin-amount-err');
    const amount    = parseFloat(amountEl.value);

    if (!amount || amount <= 0) {
      amountEl.classList.add('is-error');
      amountErr.querySelector('span').textContent = 'Enter a valid amount greater than zero.';
      amountErr.hidden = false;
      return;
    }

    const saveBtn = document.getElementById('fin-save');
    saveBtn.classList.add('is-loading');
    saveBtn.disabled = true;

    try {
      await createFinanceRecord({
        type:        document.getElementById('fin-type').value,
        amount,
        category:    document.getElementById('fin-category').value,
        date:        document.getElementById('fin-date').value,
        description: document.getElementById('fin-desc').value.trim() || null,
      });
      close();
      showToast({ type: 'success', title: 'Record added' });
      await reloadList(listEl);
    } catch (err) {
      saveBtn.classList.remove('is-loading');
      saveBtn.disabled = false;
      showToast({ type: 'error', title: 'Failed to add record', message: err?.message ?? 'Please try again.' });
    }
  });
}

function fmtCurrency(n) {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 2 }).format(n ?? 0);
}

function fmtCurrencyShort(n) {
  if (Math.abs(n) >= 1000) return `$${(n / 1000).toFixed(1)}k`;
  return `$${n}`;
}

function formatDate(d) {
  if (!d) return '—';
  return new Date(d).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
}

function escHtml(s) { return String(s ?? '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#039;'); }
function esc(s)     { return String(s ?? '').replace(/"/g,'&quot;'); }
