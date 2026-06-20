export function showPageLoader(container) {
  if (!container) return;
  container.innerHTML = `
    <div class="page" style="min-height:60vh;display:flex;align-items:center;justify-content:center;">
      <div style="display:flex;flex-direction:column;align-items:center;gap:var(--space-4);">
        <div class="app-loader__spinner" aria-hidden="true"></div>
        <p class="text-sm text-tertiary">Loading…</p>
      </div>
    </div>
  `;
}

export function showSectionLoader(container, rows = 3) {
  if (!container) return;
  const skeletons = Array.from({ length: rows }, () => `
    <div class="card card--sm" style="display:flex;align-items:center;gap:var(--space-3);">
      <div class="skeleton skeleton--avatar" style="width:40px;height:40px;flex-shrink:0;"></div>
      <div style="flex:1;display:flex;flex-direction:column;gap:var(--space-2);">
        <div class="skeleton skeleton--title" style="width:40%;"></div>
        <div class="skeleton skeleton--text"  style="width:65%;"></div>
      </div>
      <div class="skeleton skeleton--text" style="width:60px;"></div>
    </div>
  `).join('');

  container.innerHTML = `<div style="display:flex;flex-direction:column;gap:var(--space-3);">${skeletons}</div>`;
}

export function showStatCardLoader(container, count = 4) {
  if (!container) return;
  const cards = Array.from({ length: count }, () => `
    <div class="stat-card">
      <div class="skeleton skeleton--text" style="width:50%;"></div>
      <div class="skeleton" style="height:36px;width:70%;border-radius:var(--radius-sm);"></div>
      <div class="skeleton skeleton--text" style="width:40%;"></div>
    </div>
  `).join('');

  container.innerHTML = `<div class="stats-grid">${cards}</div>`;
}

export function showTableLoader(container, cols = 5, rows = 6) {
  if (!container) return;
  const headerCells = Array.from({ length: cols }, () =>
    `<th><div class="skeleton skeleton--text" style="width:${40 + Math.random() * 40 | 0}%;"></div></th>`
  ).join('');

  const bodyRows = Array.from({ length: rows }, () => {
    const cells = Array.from({ length: cols }, (_, i) =>
      `<td><div class="skeleton skeleton--text" style="width:${i === 0 ? 60 : 30 + Math.random() * 40 | 0}%;"></div></td>`
    ).join('');
    return `<tr>${cells}</tr>`;
  }).join('');

  container.innerHTML = `
    <div class="table-wrap">
      <table class="table">
        <thead><tr>${headerCells}</tr></thead>
        <tbody>${bodyRows}</tbody>
      </table>
    </div>
  `;
}

export function showEmptyState(container, { icon, title, body, action } = {}) {
  if (!container) return;
  const iconSvg = icon ?? `<circle cx="12" cy="12" r="10"/><line x1="12" x2="12" y1="8" y2="12"/><line x1="12" x2="12.01" y1="16" y2="16"/>`;
  container.innerHTML = `
    <div class="empty-state">
      <svg class="empty-state__icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        ${iconSvg}
      </svg>
      ${title  ? `<p class="empty-state__title">${escapeHtml(title)}</p>`  : ''}
      ${body   ? `<p class="empty-state__body">${escapeHtml(body)}</p>`    : ''}
      ${action ? action                                                     : ''}
    </div>
  `;
}

export function showErrorState(container, { message, onRetry } = {}) {
  if (!container) return;
  const retryId = `retry-${crypto.randomUUID().slice(0, 8)}`;
  container.innerHTML = `
    <div class="empty-state">
      <svg class="empty-state__icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" style="color:var(--danger);" aria-hidden="true">
        <circle cx="12" cy="12" r="10"/>
        <line x1="12" x2="12" y1="8"  y2="12"/>
        <line x1="12" x2="12.01" y1="16" y2="16"/>
      </svg>
      <p class="empty-state__title">Something went wrong</p>
      <p class="empty-state__body">${escapeHtml(message ?? 'An unexpected error occurred. Please try again.')}</p>
      ${onRetry ? `<button class="btn btn--secondary" id="${retryId}">Try again</button>` : ''}
    </div>
  `;
  if (onRetry) {
    document.getElementById(retryId)?.addEventListener('click', onRetry);
  }
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;')
    .replace(/>/g, '&gt;').replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}
