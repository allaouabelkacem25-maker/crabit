import { updatePassword, parseAuthError } from '../auth/auth.service.js';
import { navigate } from '../router/router.js';
import { appState } from '../state/appState.js';

export default function render(container) {
  container.innerHTML = buildHTML();
  wireEvents(container);
}

function buildHTML() {
  return `
    <div class="auth-layout">
      <div class="auth-card animate-fade-up">
        <div class="auth-card__logo">
          <div style="width:28px;height:28px;background:var(--accent);border-radius:var(--radius-sm);display:flex;align-items:center;justify-content:center;" aria-hidden="true">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#0F1117" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
              <path d="M12 2a7 7 0 0 1 7 7c0 4-3 6-3 9H8c0-3-3-5-3-9a7 7 0 0 1 7-7z"/>
              <path d="M8 18h8"/><path d="M10 22h4"/>
            </svg>
          </div>
          <span style="font-size:var(--text-sm);font-weight:var(--weight-bold);color:var(--text-primary);">RabbitryPro</span>
        </div>

        <div id="form-view">
          <h1 class="auth-card__title">Set new password</h1>
          <p class="auth-card__subtitle">Choose a strong password for your account</p>

          <div id="form-error" class="alert-banner alert-banner--danger mb-4" hidden>
            <svg class="alert-banner__icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <circle cx="12" cy="12" r="10"/><line x1="12" x2="12" y1="8" y2="12"/><line x1="12" x2="12.01" y1="16" y2="16"/>
            </svg>
            <p class="alert-banner__content" id="form-error-msg"></p>
          </div>

          <form id="reset-form" novalidate>
            <div class="form-group">
              <label for="password">New password</label>
              <div class="input-icon-wrap">
                <input
                  type="password"
                  id="password"
                  name="password"
                  class="input"
                  placeholder="Min. 8 characters"
                  autocomplete="new-password"
                  required
                  aria-describedby="password-error"
                />
                <button
                  type="button"
                  id="toggle-password"
                  aria-label="Show password"
                  style="position:absolute;right:var(--space-3);top:50%;transform:translateY(-50%);color:var(--text-tertiary);display:flex;align-items:center;justify-content:center;"
                >
                  <svg id="eye-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7z"/><circle cx="12" cy="12" r="3"/>
                  </svg>
                </button>
              </div>
              <p class="field-error" id="password-error" hidden>
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><line x1="12" x2="12" y1="8" y2="12"/><line x1="12" x2="12.01" y1="16" y2="16"/></svg>
                <span></span>
              </p>
            </div>

            <div class="form-group mt-4">
              <label for="confirm-password">Confirm new password</label>
              <input
                type="password"
                id="confirm-password"
                name="confirm_password"
                class="input"
                placeholder="••••••••"
                autocomplete="new-password"
                required
                aria-describedby="confirm-password-error"
              />
              <p class="field-error" id="confirm-password-error" hidden>
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><line x1="12" x2="12" y1="8" y2="12"/><line x1="12" x2="12.01" y1="16" y2="16"/></svg>
                <span></span>
              </p>
            </div>

            <button type="submit" class="btn btn--primary w-full mt-6" id="submit-btn" style="height:44px;">
              Update password
            </button>
          </form>
        </div>

        <div id="success-view" hidden>
          <div style="display:flex;flex-direction:column;align-items:center;text-align:center;gap:var(--space-4);padding:var(--space-4) 0;">
            <div style="width:56px;height:56px;background:var(--accent-subtle);border-radius:50%;display:flex;align-items:center;justify-content:center;">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="var(--accent)" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/>
              </svg>
            </div>
            <div>
              <h2 style="font-size:var(--text-base);font-weight:var(--weight-semi);color:var(--text-primary);margin-bottom:var(--space-2);">Password updated</h2>
              <p class="text-sm text-tertiary" style="max-width:none;">Your password has been changed successfully. You can now sign in with your new password.</p>
            </div>
            <a href="/login" data-link class="btn btn--primary w-full" style="justify-content:center;margin-top:var(--space-2);" id="goto-login">
              Sign in
            </a>
          </div>
        </div>

        <div id="invalid-view" hidden>
          <div style="display:flex;flex-direction:column;align-items:center;text-align:center;gap:var(--space-4);padding:var(--space-4) 0;">
            <div style="width:56px;height:56px;background:var(--danger-subtle);border-radius:50%;display:flex;align-items:center;justify-content:center;">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="var(--danger)" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <circle cx="12" cy="12" r="10"/><line x1="12" x2="12" y1="8" y2="12"/><line x1="12" x2="12.01" y1="16" y2="16"/>
              </svg>
            </div>
            <div>
              <h2 style="font-size:var(--text-base);font-weight:var(--weight-semi);color:var(--text-primary);margin-bottom:var(--space-2);">Link expired or invalid</h2>
              <p class="text-sm text-tertiary" style="max-width:none;">This password reset link has expired or already been used. Request a new one from the sign-in page.</p>
            </div>
            <a href="/forgot-password" data-link class="btn btn--secondary w-full" style="justify-content:center;">
              Request new link
            </a>
          </div>
        </div>

      </div>
    </div>
  `;
}

function wireEvents(container) {
  const formView      = container.querySelector('#form-view');
  const successView   = container.querySelector('#success-view');
  const invalidView   = container.querySelector('#invalid-view');
  const form          = container.querySelector('#reset-form');
  const submitBtn     = container.querySelector('#submit-btn');
  const passInput     = container.querySelector('#password');
  const confirmInput  = container.querySelector('#confirm-password');
  const togglePass    = container.querySelector('#toggle-password');
  const formError     = container.querySelector('#form-error');
  const formErrMsg    = container.querySelector('#form-error-msg');

  if (!appState.user) {
    formView.hidden = true;
    invalidView.removeAttribute('hidden');
    return;
  }

  togglePass.addEventListener('click', () => {
    const isPass = passInput.type === 'password';
    passInput.type = isPass ? 'text' : 'password';
    togglePass.setAttribute('aria-label', isPass ? 'Hide password' : 'Show password');
    container.querySelector('#eye-icon').innerHTML = isPass
      ? `<path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94"/><path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19"/><line x1="1" x2="23" y1="1" y2="23"/>`
      : `<path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7z"/><circle cx="12" cy="12" r="3"/>`;
  });

  passInput.addEventListener('input',    () => clearFieldError(container, 'password'));
  confirmInput.addEventListener('input', () => clearFieldError(container, 'confirm-password'));

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    formError.hidden = true;

    const password = passInput.value;
    const confirm  = confirmInput.value;
    let valid      = true;

    if (!password) {
      showFieldError(container, 'password', 'Password is required.');
      valid = false;
    } else if (password.length < 8) {
      showFieldError(container, 'password', 'Password must be at least 8 characters.');
      valid = false;
    }

    if (!confirm) {
      showFieldError(container, 'confirm-password', 'Please confirm your new password.');
      valid = false;
    } else if (password !== confirm) {
      showFieldError(container, 'confirm-password', 'Passwords do not match.');
      valid = false;
    }

    if (!valid) return;

    submitBtn.classList.add('is-loading');
    submitBtn.disabled = true;

    try {
      await updatePassword(password);
      formView.hidden = true;
      successView.removeAttribute('hidden');
    } catch (err) {
      const msg = parseAuthError(err);
      formErrMsg.textContent = msg;
      formError.hidden = false;
      formError.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    } finally {
      submitBtn.classList.remove('is-loading');
      submitBtn.disabled = false;
    }
  });
}

function showFieldError(container, field, message) {
  const input = container.querySelector(`#${field}`);
  const error = container.querySelector(`#${field}-error`);
  if (input) input.classList.add('is-error');
  if (error) {
    error.querySelector('span').textContent = message;
    error.hidden = false;
  }
}

function clearFieldError(container, field) {
  const input = container.querySelector(`#${field}`);
  const error = container.querySelector(`#${field}-error`);
  if (input) input.classList.remove('is-error');
  if (error) error.hidden = true;
}
