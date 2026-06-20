import { signIn, parseAuthError } from '../auth/auth.service.js';
import { navigate } from '../router/router.js';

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

        <h1 class="auth-card__title">Welcome back</h1>
        <p class="auth-card__subtitle">Sign in to your farm dashboard</p>

        <div id="form-error" class="alert-banner alert-banner--danger mb-4" hidden>
          <svg class="alert-banner__icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <circle cx="12" cy="12" r="10"/><line x1="12" x2="12" y1="8" y2="12"/><line x1="12" x2="12.01" y1="16" y2="16"/>
          </svg>
          <p class="alert-banner__content" id="form-error-msg"></p>
        </div>

        <form id="login-form" novalidate>
          <div class="form-group">
            <label for="email">Email</label>
            <input
              type="email"
              id="email"
              name="email"
              class="input"
              placeholder="you@example.com"
              autocomplete="email"
              required
              aria-describedby="email-error"
            />
            <p class="field-error" id="email-error" hidden>
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><line x1="12" x2="12" y1="8" y2="12"/><line x1="12" x2="12.01" y1="16" y2="16"/></svg>
              <span></span>
            </p>
          </div>

          <div class="form-group mt-4">
            <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:var(--space-2);">
              <label for="password" style="margin:0;">Password</label>
              <a href="/forgot-password" data-link class="text-xs text-accent" style="font-weight:var(--weight-medium);">Forgot password?</a>
            </div>
            <div class="input-icon-wrap">
              <input
                type="password"
                id="password"
                name="password"
                class="input"
                placeholder="••••••••"
                autocomplete="current-password"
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

          <button type="submit" class="btn btn--primary w-full mt-6" id="submit-btn" style="height:44px;">
            Sign in
          </button>
        </form>

        <p class="text-center text-sm text-tertiary mt-6">
          Don't have an account?
          <a href="/register" data-link class="text-accent" style="font-weight:var(--weight-medium);">Create one</a>
        </p>
      </div>
    </div>
  `;
}

function wireEvents(container) {
  const form        = container.querySelector('#login-form');
  const submitBtn   = container.querySelector('#submit-btn');
  const emailInput  = container.querySelector('#email');
  const passInput   = container.querySelector('#password');
  const togglePass  = container.querySelector('#toggle-password');
  const formError   = container.querySelector('#form-error');
  const formErrMsg  = container.querySelector('#form-error-msg');

  togglePass.addEventListener('click', () => {
    const isPass = passInput.type === 'password';
    passInput.type = isPass ? 'text' : 'password';
    togglePass.setAttribute('aria-label', isPass ? 'Hide password' : 'Show password');
    container.querySelector('#eye-icon').innerHTML = isPass
      ? `<path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94"/><path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19"/><line x1="1" x2="23" y1="1" y2="23"/>`
      : `<path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7z"/><circle cx="12" cy="12" r="3"/>`;
  });

  emailInput.addEventListener('input', () => clearFieldError(container, 'email'));
  passInput.addEventListener('input',  () => clearFieldError(container, 'password'));

  form.addEventListener('submit', async (e) => {
    e.preventDefault();

    formError.hidden = true;
    const email    = emailInput.value.trim();
    const password = passInput.value;
    let valid      = true;

    if (!email) {
      showFieldError(container, 'email', 'Email is required.');
      valid = false;
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      showFieldError(container, 'email', 'Enter a valid email address.');
      valid = false;
    }

    if (!password) {
      showFieldError(container, 'password', 'Password is required.');
      valid = false;
    }

    if (!valid) return;

    submitBtn.classList.add('is-loading');
    submitBtn.disabled = true;

    try {
      await signIn({ email, password });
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
