import { resendVerificationEmail, parseAuthError } from '../auth/auth.service.js';
import { supabase } from '../supabase/client.js';
import { navigate } from '../router/router.js';
import { appState } from '../state/appState.js';

let pollInterval = null;

export default function render(container) {
  container.innerHTML = buildHTML();
  wireEvents(container);
  startPolling(container);
}

function buildHTML() {
  const email = appState.user?.email || '';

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

        <div style="display:flex;flex-direction:column;align-items:center;text-align:center;gap:var(--space-4);">
          <div style="width:56px;height:56px;background:var(--accent-subtle);border-radius:50%;display:flex;align-items:center;justify-content:center;">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="var(--accent)" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <rect width="20" height="16" x="2" y="4" rx="2"/>
              <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/>
            </svg>
          </div>

          <div>
            <h1 style="font-size:var(--text-base);font-weight:var(--weight-semi);color:var(--text-primary);margin-bottom:var(--space-2);">Check your email</h1>
            <p class="text-sm text-tertiary" style="max-width:none;">
              We sent a verification link to<br>
              <strong class="text-primary">${escapeHtml(email)}</strong>
            </p>
          </div>

          <div style="width:100%;display:flex;flex-direction:column;gap:var(--space-3);">
            <div class="alert-banner alert-banner--info" style="text-align:left;">
              <svg class="alert-banner__icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <circle cx="12" cy="12" r="10"/><line x1="12" x2="12" y1="8" y2="8"/><line x1="12" x2="12" y1="12" y2="16"/>
              </svg>
              <p class="alert-banner__content text-sm">Click the link in the email to verify your account. This page will update automatically.</p>
            </div>

            <div id="resend-area" style="display:flex;flex-direction:column;gap:var(--space-2);">
              <button class="btn btn--secondary w-full" id="resend-btn" style="justify-content:center;">
                Resend verification email
              </button>
              <p class="field-error" id="resend-error" hidden>
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><line x1="12" x2="12" y1="8" y2="12"/><line x1="12" x2="12.01" y1="16" y2="16"/></svg>
                <span id="resend-error-msg"></span>
              </p>
            </div>

            <p class="text-xs text-tertiary" style="padding-top:var(--space-2);border-top:1px solid var(--border);">
              Wrong email?
              <a href="/register" data-link class="text-accent" style="font-weight:var(--weight-medium);">Start over</a>
              &nbsp;·&nbsp;
              Already verified?
              <a href="/login" data-link class="text-accent" style="font-weight:var(--weight-medium);">Sign in</a>
            </p>
          </div>
        </div>
      </div>
    </div>
  `;
}

function wireEvents(container) {
  const resendBtn   = container.querySelector('#resend-btn');
  const resendError = container.querySelector('#resend-error');
  const resendMsg   = container.querySelector('#resend-error-msg');

  let cooldown = false;

  resendBtn.addEventListener('click', async () => {
    if (cooldown) return;

    const email = appState.user?.email;
    if (!email) return;

    resendBtn.classList.add('is-loading');
    resendBtn.disabled  = true;
    resendError.hidden  = true;

    try {
      await resendVerificationEmail(email);
      resendBtn.classList.remove('is-loading');
      resendBtn.textContent = 'Email sent';
      cooldown = true;

      let seconds = 60;
      const timer = setInterval(() => {
        seconds--;
        resendBtn.textContent = `Resend in ${seconds}s`;
        if (seconds <= 0) {
          clearInterval(timer);
          resendBtn.textContent = 'Resend verification email';
          resendBtn.disabled    = false;
          cooldown              = false;
        }
      }, 1000);

    } catch (err) {
      resendBtn.classList.remove('is-loading');
      resendBtn.disabled    = false;
      resendMsg.textContent = parseAuthError(err);
      resendError.hidden    = false;
    }
  });
}

function startPolling(container) {
  stopPolling();

  pollInterval = setInterval(async () => {
    try {
      const { data } = await supabase.auth.getUser();
      if (data?.user?.email_confirmed_at) {
        stopPolling();
        navigate('/onboarding', { replace: true });
      }
    } catch {
    }
  }, 4000);
}

function stopPolling() {
  if (pollInterval) {
    clearInterval(pollInterval);
    pollInterval = null;
  }
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;')
    .replace(/>/g, '&gt;').replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}
