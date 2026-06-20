import { getReports, createReport, deleteReport, getReportDownloadUrl, REPORT_TYPE_LABELS, REPORT_STATUS_LABELS, REPORT_STATUS_VARIANT } from '../services/reports.service.js';
import { can, isOwner } from '../state/permissions.js';
import { showToast } from '../components/toast.js';
import { openModal, confirmModal } from '../components/modal.js';
import { showSectionLoader, showEmptyState, showErrorState } from '../components/loader.js';
import { updateTopbarBreadcrumb } from '../components/topbar.js';

export default async function render(container) {
  updateTopbarBreadcrumb('reports');

  container.innerHTML = `
    <div class="page page-enter">
      <div class="page__header">
        <div class="page__header-left">
          <h1 class="page__title">Reports</h1>
          <p class="page__subtitle">Generate and download farm reports</p>
        </div>
        <div class="page__actions">
          ${can('reports', 'create') ? `
            <button class="btn btn--primary" id="generate-btn">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="12" x2="12" y1="5" y2="19"/><line x1="5" x2="19" y1="12" y2="12"/></svg>
              Generate report
            </button>
          ` : ''}
        </div>
      </div>

      <div class="grid-3 mb-8">
        ${Object.entries(REPORT_TYPE_LABELS).map(([type, label]) => buildReportTypeCard(type, label)).join('')}
      </div>

      <div class="section__header">
        <p class="section__title">Report history</p>
      </div>
      <div id="report-list"></div>
    </div>
  `;

  const listEl = container.querySelector('#report-list');
  showSectionLoader(listEl, 4);

  container.querySelector('#generate-btn')?.addEventListener('click', () => openGenerateModal(listEl));
  container.querySelectorAll('[data-quick-generate]').forEach(btn => {
    btn.addEventListener('click', () => openGenerateModal(listEl, btn.dataset.quickGenerate));
  });

  try {
    const reports = await getReports({ limit: 20 });
    renderReports(listEl, reports);
  } catch {
    showErrorState(listEl, { message: 'Could not load reports.', onRetry: () => render(container) });
  }
}

function buildReportTypeCard(type, label) {
  const ICONS = {
    health_summary:  '<path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/><path d="M3.22 12H9.5l1.5-3 2 4.5 1.5-3H21"/>',
    breeding_report: '<circle cx="18" cy="18" r="3"/><circle cx="6" cy="6" r="3"/><path d="M6 21V9a9 9 0 0 0 9 9"/>',
    finance_report:  '<circle cx="12" cy="12" r="10"/><path d="M16 8h-6a2 2 0 1 0 0 4h4a2 2 0 1 1 0 4H8"/><path d="M12 18V6"/>',
    custom:          '<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/>',
  };

  return `
    <div class="card card--interactive" style="cursor:pointer;" ${can('reports', 'create') ? `data-quick-generate="${esc(type)}"` : ''} role="${can('reports', 'create') ? 'button' : 'article'}" ${can('reports', 'create') ? 'tabindex="0"' : ''} aria-label="${can('reports', 'create') ? `Generate ${escHtml(label)}` : escHtml(label)}">
      <div style="display:flex;align-items:flex-start;gap:var(--space-4);">
        <div style="width:36px;height:36px;background:var(--accent-subtle);border-radius:var(--radius-md);display:flex;align-items:center;justify-content:center;flex-shrink:0;">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--accent)" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            ${ICONS[type] ?? ''}
          </svg>
        </div>
        <div>
          <p class="text-base font-semi text-primary">${escHtml(label)}</p>
          <p class="text-sm text-tertiary mt-1">${getReportDescription(type)}</p>
        </div>
      </div>
      ${can('reports', 'create') ? `
        <div style="display:flex;align-items:center;gap:var(--space-2);margin-top:var(--space-4);">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="var(--accent)" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <line x1="12" x2="12" y1="5" y2="19"/><line x1="5" x2="19" y1="12" y2="12"/>
          </svg>
          <span class="text-xs text-accent font-medium">Generate</span>
        </div>
      ` : ''}
    </div>
  `;
}

function renderReports(listEl, reports) {
  if (reports.length === 0) {
    showEmptyState(listEl, {
      icon:   '<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/>',
      title:  'No reports yet',
      body:   'Generate your first report to get started.',
      action: can('reports', 'create') ? `<button class="btn btn--primary" id="empty-generate">Generate report</button>` : '',
    });
    listEl.querySelector('#empty-generate')?.addEventListener('click', () => openGenerateModal(listEl));
    return;
  }

  listEl.innerHTML = `
    <div class="table-wrap">
      <table class="table" aria-label="Reports">
        <thead>
          <tr><th>Report</th><th>Period</th><th>Generated by</th><th>Status</th><th>Created</th><th></th></tr>
        </thead>
        <tbody>${reports.map(buildReportRow).join('')}</tbody>
      </table>
    </div>
  `;

  listEl.querySelectorAll('[data-download-report]').forEach(btn => {
    btn.addEventListener('click', async () => {
      const fileUrl = btn.dataset.downloadReport;
      btn.classList.add('is-loading');
      btn.disabled = true;
      try {
        const signedUrl = await getReportDownloadUrl(fileUrl);
        if (signedUrl) {
          const a = document.createElement('a');
          a.href = signedUrl; a.target = '_blank'; a.click();
        }
      } catch (err) {
        showToast({ type: 'error', title: 'Download failed', message: err?.message ?? 'Please try again.' });
      } finally {
        btn.classList.remove('is-loading');
        btn.disabled = false;
      }
    });
  });

  if (isOwner()) {
    listEl.querySelectorAll('[data-del-report]').forEach(btn => {
      btn.addEventListener('click', async () => {
        const ok = await confirmModal({ title: 'Delete report', variant: 'danger', confirmLabel: 'Delete', message: 'Delete this report permanently?' });
        if (!ok) return;
        try {
          await deleteReport(btn.dataset.delReport);
          btn.closest('tr').remove();
          showToast({ type: 'success', title: 'Report deleted' });
        } catch (err) {
          showToast({ type: 'error', title: 'Delete failed', message: err?.message ?? 'Please try again.' });
        }
      });
    });
  }
}

function buildReportRow(r) {
  const variant = REPORT_STATUS_VARIANT[r.status] || 'neutral';

  return `
    <tr>
      <td class="table__cell--primary">${escHtml(REPORT_TYPE_LABELS[r.type] || r.type)}</td>
      <td class="text-secondary text-sm">
        ${r.date_from && r.date_to
          ? `${formatDate(r.date_from)} – ${formatDate(r.date_to)}`
          : r.date_from ? `From ${formatDate(r.date_from)}`
          : '—'
        }
      </td>
      <td class="text-secondary text-sm">${escHtml(r.creator?.full_name || '—')}</td>
      <td><span class="badge badge--${variant}">${escHtml(REPORT_STATUS_LABELS[r.status] || r.status)}</span></td>
      <td class="table__cell--mono">${escHtml(formatDate(r.created_at))}</td>
      <td class="table__cell--actions">
        <div style="display:flex;gap:var(--space-2);justify-content:flex-end;">
          ${r.status === 'ready' && r.file_url ? `
            <button class="btn btn--secondary btn--sm" data-download-report="${esc(r.file_url)}" aria-label="Download report">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
                <polyline points="7 10 12 15 17 10"/><line x1="12" x2="12" y1="15" y2="3"/>
              </svg>
              Download
            </button>
          ` : r.status === 'generating' ? `
            <span class="text-xs text-tertiary" style="display:flex;align-items:center;gap:var(--space-2);">
              <div class="app-loader__spinner" style="width:14px;height:14px;border-width:1px;" aria-hidden="true"></div>
              Generating…
            </span>
          ` : ''}
          ${isOwner() ? `
            <button class="btn btn--ghost btn--icon btn--sm" data-del-report="${esc(r.id)}" aria-label="Delete report">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="var(--danger)" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg>
            </button>
          ` : ''}
        </div>
      </td>
    </tr>
  `;
}

function openGenerateModal(listEl, preselectedType) {
  const body = `
    <div style="display:flex;flex-direction:column;gap:var(--space-4);">
      <div class="form-group">
        <label for="rep-type">Report type</label>
        <select id="rep-type" class="select">
          ${Object.entries(REPORT_TYPE_LABELS).map(([v, l]) =>
            `<option value="${esc(v)}" ${preselectedType === v ? 'selected' : ''}>${escHtml(l)}</option>`
          ).join('')}
        </select>
      </div>
      <div class="form-row">
        <div class="form-group">
          <label for="rep-from">Date from</label>
          <input type="date" id="rep-from" class="input" />
        </div>
        <div class="form-group">
          <label for="rep-to">Date to</label>
          <input type="date" id="rep-to" class="input" value="${new Date().toISOString().split('T')[0]}" />
        </div>
      </div>
      <div class="alert-banner alert-banner--info">
        <svg class="alert-banner__icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <circle cx="12" cy="12" r="10"/><line x1="12" x2="12" y1="8" y2="8"/><line x1="12" x2="12" y1="12" y2="16"/>
        </svg>
        <p class="alert-banner__content text-sm">Reports are generated in the background. You'll see them in the list when ready.</p>
      </div>
    </div>
  `;

  const footer = `
    <button class="btn btn--ghost" id="rep-cancel">Cancel</button>
    <button class="btn btn--primary" id="rep-generate">Generate</button>
  `;

  const { close } = openModal({ title: 'Generate report', body, footer });
  document.getElementById('rep-cancel')?.addEventListener('click', close);

  document.getElementById('rep-generate')?.addEventListener('click', async () => {
    const saveBtn = document.getElementById('rep-generate');
    saveBtn.classList.add('is-loading');
    saveBtn.disabled = true;

    try {
      await createReport({
        type:     document.getElementById('rep-type').value,
        dateFrom: document.getElementById('rep-from').value || null,
        dateTo:   document.getElementById('rep-to').value   || null,
      });
      close();
      showToast({ type: 'success', title: 'Report queued', message: 'It will appear in the list when ready.' });
      const reports = await getReports({ limit: 20 });
      renderReports(listEl, reports);
    } catch (err) {
      saveBtn.classList.remove('is-loading');
      saveBtn.disabled = false;
      showToast({ type: 'error', title: 'Failed to generate', message: err?.message ?? 'Please try again.' });
    }
  });
}

function getReportDescription(type) {
  const descs = {
    health_summary:  'Vaccination records, illness history, and upcoming checkups.',
    breeding_report: 'Breeding schedules, kindling outcomes, and litter statistics.',
    finance_report:  'Income, expenses, and profit breakdown for a selected period.',
    custom:          'Select specific date ranges and data points for a custom report.',
  };
  return descs[type] || '';
}

function formatDate(d) {
  if (!d) return '—';
  return new Date(d).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
}

function escHtml(s) { return String(s ?? '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#039;'); }
function esc(s)     { return String(s ?? '').replace(/"/g,'&quot;'); }
