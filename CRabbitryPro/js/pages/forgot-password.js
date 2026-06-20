import { requestPasswordReset, parseAuthError } from '../auth/auth.service.js';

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
          <h1 class="auth-card__title">Reset your password</h1>
          <p class="auth-card__subtitle">Enter your email and we'll send you a reset link</p>

          <div id="form-error" class="alert-banner alert-banner--danger mb-4" hidden>
            <svg class="alert-banner__icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <circle cx="12" cy="12" r="10"/><line x1="12" x2="12" y1="8" y2="12"/><line x1="12" x2="12.01" y1="16" y2="16"/>
            </svg>
            <p class="alert-banner__content" id="form-error-msg"></p>
          </div>

          <form id="reset-form" novalidate>
            <div class="form-group">
              <label for="email">Email address</label>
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

            <button type="submit" class="btn btn--primary w-full mt-6" id="submit-btn" style="height:44px;">
              Send reset link
            </button>
          </form>

          <p class="text-center text-sm text-tertiary mt-6">
            Remember your password?
            <a href="/login" data-link class="text-accent" style="font-weight:var(--weight-medium);">Sign in</a>
          </p>
        </div>

        <div id="success-view" hidden>
          <div style="display:flex;flex-direction:column;align-items:center;text-align:center;gap:var(--space-4);padding:var(--space-4) 0;">
            <div style="width:56px;height:56px;background:var(--accent-subtle);border-radius:50%;display:flex;align-items:center;justify-content:center;">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="var(--accent)" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <rect width="20" height="16" x="2" y="4" rx="2"/>
                <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/>
              </svg>
            </div>
            <div>
              <h2 style="font-size:var(--text-base);font-weight:var(--weight-semi);color:var(--text-primary);margin-bottom:var(--space-2);">Check your inbox</h2>
              <p class="text-sm text-tertiary" style="max-width:none;">
                We sent a password reset link to <strong id="sent-to-email" class="text-primary"></strong>.
                It expires in 24 hours.
              </p>
            </div>
            <div class="alert-banner alert-banner--info w-full" style="text-align:left;">
              <svg class="alert-banner__icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <circle cx="12" cy="12" r="10"/><line x1="12" x2="12" y1="8" y2="8"/><line x1="12" x2="12" y1="12" y2="16"/>
              </svg>
              <p class="alert-banner__content text-sm">Didn't receive it? Check your spam folder, or <button class="text-accent" style="font-weight:var(--weight-medium);background:none;border:none;padding:0;cursor:pointer;" id="resend-btn">send again</button>.</p>
            </div>
            <a href="/login" data-link class="btn btn--secondary w-full" style="justify-content:center;margin-top:var(--space-2);">
              Back to sign in
            </a>
          </div>
        </div>
      </div>
    </div>
  `;
}

function wireEvents(container) {
  const form       = container.querySelector('#reset-form');
  const submitBtn  = container.querySelector('#submit-btn');
  const emailInput = container.querySelector('#email');
  const formError  = container.querySelector('#form-error');
  const formErrMsg = container.querySelector('#form-error-msg');
  const formView   = container.querySelector('#form-view');
  const successView = container.querySelector('#success-view');
  const sentTo     = container.querySelector('#sent-to-email');
  const resendBtn  = container.querySelector('#resend-btn');

  let submittedEmail = '';

  emailInput.addEventListener('input', () => {
    emailInput.classList.remove('is-error');
    container.querySelector('#email-error').hidden = true;
  });

  async function submit(email) {
    submitBtn && (submitBtn.classList.add('is-loading'), submitBtn.disabled = true);
    formError.hidden = true;

    try {
      await requestPasswordReset(email);
      submittedEmail  = email;
      sentTo.textContent = email;
      formView.hidden    = true;
      successView.removeAttribute('hidden');
    } catch (err) {
      const msg = parseAuthError(err);
      formErrMsg.textContent = msg;
      formError.hidden = false;
    } finally {
      if (submitBtn) {
        submitBtn.classList.remove('is-loading');
        submitBtn.disabled = false;
      }
    }
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = emailInput.value.trim();

    if (!email) {
      emailInput.classList.add('is-error');
      const err = container.querySelector('#email-error');
      err.querySelector('span').textContent = 'Email is required.';
      err.hidden = false;
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      emailInput.classList.add('is-error');
      const err = container.querySelector('#email-error');
      err.querySelector('span').textContent = 'Enter a valid email address.';
      err.hidden = false;
      return;
    }

    await submit(email);
  });

  resendBtn.addEventListener('click', async () => {
    if (!submittedEmail) return;
    resendBtn.textContent = 'Sending…';
    resendBtn.disabled    = true;
    try {
      await requestPasswordReset(submittedEmail);
      resendBtn.textContent = 'Sent!';
      setTimeout(() => {
        resendBtn.textContent = 'send again';
        resendBtn.disabled    = false;
      }, 3000);
    } catch {
      resendBtn.textContent = 'Try again';
      resendBtn.disabled    = false;
    }
  });
}
