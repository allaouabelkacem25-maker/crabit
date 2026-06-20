const CLOSE_ICON = `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><line x1="18" x2="6" y1="6" y2="18"/><line x1="6" x2="18" y1="6" y2="18"/></svg>`;

let activeModal   = null;
let previousFocus = null;

export function openModal({ title, subtitle, body, footer, size = '', onClose } = {}) {
  closeModal();

  previousFocus = document.activeElement;

  const root    = document.getElementById('modal-root');
  const sizeClass = size ? `modal--${size}` : '';

  root.innerHTML = `
    <div class="modal-backdrop" id="modal-backdrop">
      <div class="modal ${sizeClass}" role="dialog" aria-modal="true" aria-labelledby="modal-title" id="modal-inner">
        <div class="modal__header">
          <div>
            <p class="modal__title" id="modal-title">${escapeHtml(title ?? '')}</p>
            ${subtitle ? `<p class="modal__subtitle">${escapeHtml(subtitle)}</p>` : ''}
          </div>
          <button class="modal__close" aria-label="Close dialog" id="modal-close">${CLOSE_ICON}</button>
        </div>
        ${body   ? `<div class="modal__body" id="modal-body">${body}</div>`     : ''}
        ${footer ? `<div class="modal__footer" id="modal-footer">${footer}</div>` : ''}
      </div>
    </div>
  `;

  root.removeAttribute('hidden');
  document.body.style.overflow = 'hidden';

  activeModal = { onClose };

  root.querySelector('#modal-close').addEventListener('click', closeModal);

  root.querySelector('#modal-backdrop').addEventListener('click', (e) => {
    if (e.target === e.currentTarget) closeModal();
  });

  const focusable = getFocusableElements(root);
  if (focusable.length) focusable[0].focus();

  root.addEventListener('keydown', trapFocus);
  document.addEventListener('keydown', handleEscape);

  return {
    body:   root.querySelector('#modal-body'),
    footer: root.querySelector('#modal-footer'),
    close:  closeModal,
  };
}

export function closeModal() {
  const root = document.getElementById('modal-root');
  if (!root || root.hasAttribute('hidden')) return;

  root.setAttribute('hidden', '');
  root.innerHTML            = '';
  document.body.style.overflow = '';

  root.removeEventListener('keydown', trapFocus);
  document.removeEventListener('keydown', handleEscape);

  if (activeModal?.onClose) activeModal.onClose();
  activeModal = null;

  if (previousFocus && typeof previousFocus.focus === 'function') {
    previousFocus.focus();
  }
  previousFocus = null;
}

export function confirmModal({ title, message, confirmLabel = 'Confirm', cancelLabel = 'Cancel', variant = 'primary' } = {}) {
  return new Promise((resolve) => {
    const footer = `
      <button class="btn btn--ghost" id="modal-cancel">${escapeHtml(cancelLabel)}</button>
      <button class="btn btn--${variant}" id="modal-confirm">${escapeHtml(confirmLabel)}</button>
    `;

    const { close } = openModal({
      title,
      body:   `<p class="text-secondary text-sm" style="max-width:none">${escapeHtml(message ?? '')}</p>`,
      footer,
      size:   'sm',
      onClose: () => resolve(false),
    });

    document.getElementById('modal-cancel').addEventListener('click', () => {
      close();
      resolve(false);
    });

    document.getElementById('modal-confirm').addEventListener('click', () => {
      close();
      resolve(true);
    });
  });
}

export function updateModalBody(html) {
  const body = document.getElementById('modal-body');
  if (body) body.innerHTML = html;
}

export function setModalLoading(loading) {
  const confirmBtn = document.getElementById('modal-confirm');
  if (!confirmBtn) return;
  confirmBtn.classList.toggle('is-loading', loading);
  confirmBtn.disabled = loading;
}

function handleEscape(e) {
  if (e.key === 'Escape') closeModal();
}

function trapFocus(e) {
  if (e.key !== 'Tab') return;

  const root      = document.getElementById('modal-root');
  const focusable = getFocusableElements(root);
  if (!focusable.length) return;

  const first = focusable[0];
  const last  = focusable[focusable.length - 1];

  if (e.shiftKey) {
    if (document.activeElement === first) {
      e.preventDefault();
      last.focus();
    }
  } else {
    if (document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  }
}

function getFocusableElements(container) {
  return Array.from(
    container.querySelectorAll(
      'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
    )
  ).filter(el => !el.closest('[hidden]'));
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}
