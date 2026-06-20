import { signUp, parseAuthError } from '../auth/auth.service.js';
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

        <h1 class="auth-card__title">Create your account</h1>
        <p class="auth-card__subtitle">Start managing your farm in minutes</p>

        <div id="form-error" class="alert-banner alert-banner--danger mb-4" hidden>
          <svg class="alert-banner__icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <circle cx="12" cy="12" r="10"/><line x1="12" x2="12" y1="8" y2="12"/><line x1="12" x2="12.01" y1="16" y2="16"/>
          </svg>
          <p class="alert-banner__content" id="form-error-msg"></p>
        </div>

        <form id="register-form" novalidate>
          <div class="form-group">
            <label for="full-name">Full name</label>
            <input
              type="text"
              id="full-name"
              name="full_name"
              class="input"
              placeholder="Sarah Kowalski"
              autocomplete="name"
              required
              aria-describedby="full-name-error"
            />
            <p class="field-error" id="full-name-error" hidden>
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><line x1="12" x2="12" y1="8" y2="12"/><line x1="12" x2="12.01" y1="16" y2="16"/></svg>
              <span></span>
            </p>
          </div>

          <div class="form-group mt-4">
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
            <label for="password">Password</label>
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
            <div id="password-strength" style="margin-top:var(--space-2);display:none;">
              <div class="progress-bar">
                <div class="progress-bar__fill" id="strength-bar" style="width:0%;transition:width 300ms var(--ease-out),background-color 300ms;"></div>
              </div>
              <p class="field-hint mt-1" id="strength-label" aria-live="polite"></p>
            </div>
            <p class="field-error" id="password-error" hidden>
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><line x1="12" x2="12" y1="8" y2="12"/><line x1="12" x2="12.01" y1="16" y2="16"/></svg>
              <span></span>
            </p>
          </div>

          <div class="form-group mt-4">
            <label for="confirm-password">Confirm password</label>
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
            Create account
          </button>
        </form>

        <p class="text-center text-sm text-tertiary mt-6">
          Already have an account?
          <a href="/login" data-link class="text-accent" style="font-weight:var(--weight-medium);">Sign in</a>
        </p>
      </div>
    </div>
  `;
}

function wireEvents(container) {
  const form          = container.querySelector('#register-form');
  const submitBtn     = container.querySelector('#submit-btn');
  const nameInput     = container.querySelector('#full-name');
  const emailInput    = container.querySelector('#email');
  const passInput     = container.querySelector('#password');
  const confirmInput  = container.querySelector('#confirm-password');
  const togglePass    = container.querySelector('#toggle-password');
  const formError     = container.querySelector('#form-error');
  const formErrMsg    = container.querySelector('#form-error-msg');
  const strengthWrap  = container.querySelector('#password-strength');
  const strengthBar   = container.querySelector('#strength-bar');
  const strengthLabel = container.querySelector('#strength-label');

  togglePass.addEventListener('click', () => {
    const isPass = passInput.type === 'password';
    passInput.type = isPass ? 'text' : 'password';
    togglePass.setAttribute('aria-label', isPass ? 'Hide password' : 'Show password');
    container.querySelector('#eye-icon').innerHTML = isPass
      ? `<path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94"/><path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19"/><line x1="1" x2="23" y1="1" y2="23"/>`
      : `<path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7z"/><circle cx="12" cy="12" r="3"/>`;
  });

  passInput.addEventListener('input', () => {
    clearFieldError(container, 'password');
    const val = passInput.value;
    if (val.length > 0) {
      const s = getPasswordStrength(val);
      strengthWrap.style.display         = 'block';
      strengthBar.style.width            = `${s.pct}%`;
      strengthBar.style.backgroundColor  = s.color;
      strengthLabel.textContent          = s.label;
      strengthLabel.style.color          = s.color;
    } else {
      strengthWrap.style.display = 'none';
    }
  });

  nameInput.addEventListener('input',    () => clearFieldError(container, 'full-name'));
  emailInput.addEventListener('input',   () => clearFieldError(container, 'email'));
  confirmInput.addEventListener('input', () => clearFieldError(container, 'confirm-password'));

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    formError.hidden = true;

    const fullName = nameInput.value.trim();
    const email    = emailInput.value.trim();
    const password = passInput.value;
    const confirm  = confirmInput.value;
    let valid      = true;

    if (!fullName) {
      showFieldError(container, 'full-name', 'Full name is required.');
      valid = false;
    }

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
    } else if (password.length < 8) {
      showFieldError(container, 'password', 'Password must be at least 8 characters.');
      valid = false;
    }

    if (!confirm) {
      showFieldError(container, 'confirm-password', 'Please confirm your password.');
      valid = false;
    } else if (password !== confirm) {
      showFieldError(container, 'confirm-password', 'Passwords do not match.');
      valid = false;
    }

    if (!valid) return;

    submitBtn.classList.add('is-loading');
    submitBtn.disabled = true;

    try {
      await signUp({ email, password, fullName });
      navigate('/verify-email', { replace: true });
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

function getPasswordStrength(password) {
  let score = 0;
  if (password.length >= 8)          score++;
  if (password.length >= 12)         score++;
  if (/[A-Z]/.test(password))        score++;
  if (/[0-9]/.test(password))        score++;
  if (/[^A-Za-z0-9]/.test(password)) score++;

  if (score <= 1) return { pct: 20,  label: 'Too weak',   color: 'var(--danger)' };
  if (score === 2) return { pct: 40,  label: 'Weak',       color: 'var(--danger)' };
  if (score === 3) return { pct: 65,  label: 'Fair',       color: 'var(--warning)' };
  if (score === 4) return { pct: 85,  label: 'Strong',     color: 'var(--accent)' };
  return               { pct: 100, label: 'Very strong',  color: 'var(--accent)' };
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
