let container = null;

const ICONS = {
  success: `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>`,
  error:   `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" x2="12" y1="8" y2="12"/><line x1="12" x2="12.01" y1="16" y2="16"/></svg>`,
  warning: `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><line x1="12" x2="12" y1="9" y2="13"/><line x1="12" x2="12.01" y1="17" y2="17"/></svg>`,
  info:    `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" x2="12" y1="8" y2="8"/><line x1="12" x2="12" y1="12" y2="16"/></svg>`,
};

const CLOSE_ICON = `<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><line x1="18" x2="6" y1="6" y2="18"/><line x1="6" x2="18" y1="6" y2="18"/></svg>`;

const DURATIONS = {
  success: 4000,
  error:   6000,
  warning: 5000,
  info:    4000,
};

export function initToast() {
  container = document.getElementById('toast-root');
  if (!container) return;
  container.className = 'toast-container';
}

export function showToast({ type = 'info', title, message, duration } = {}) {
  if (!container) {
    container = document.getElementById('toast-root');
    if (!container) return;
    container.className = 'toast-container';
  }

  const toast     = document.createElement('div');
  const toastId   = crypto.randomUUID();
  const ms        = duration ?? DURATIONS[type] ?? 4000;

  toast.className       = `toast toast--${type}`;
  toast.dataset.toastId = toastId;
  toast.setAttribute('role', 'status');
  toast.innerHTML = `
    <span class="toast__icon" aria-hidden="true">${ICONS[type] ?? ICONS.info}</span>
    <div class="toast__content">
      ${title   ? `<p class="toast__title">${escapeHtml(title)}</p>`   : ''}
      ${message ? `<p class="toast__message">${escapeHtml(message)}</p>` : ''}
    </div>
    <button class="toast__close" aria-label="Dismiss notification">${CLOSE_ICON}</button>
  `;

  const closeBtn = toast.querySelector('.toast__close');
  closeBtn.addEventListener('click', () => dismissToast(toast));

  container.appendChild(toast);

  const timer = setTimeout(() => dismissToast(toast), ms);
  toast.dataset.timer = timer;

  toast.addEventListener('mouseenter', () => {
    clearTimeout(Number(toast.dataset.timer));
  });

  toast.addEventListener('mouseleave', () => {
    const remaining = setTimeout(() => dismissToast(toast), 2000);
    toast.dataset.timer = remaining;
  });

  return toastId;
}

function dismissToast(toast) {
  if (!toast || !toast.parentNode) return;
  clearTimeout(Number(toast.dataset.timer));
  toast.classList.add('is-leaving');
  setTimeout(() => toast.remove(), 220);
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}
