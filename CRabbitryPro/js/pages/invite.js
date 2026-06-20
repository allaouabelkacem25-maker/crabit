import { getInvitationByToken, acceptInvitation } from '../services/farm-members.service.js';
import { getUserMemberships } from '../services/farm-members.service.js';
import { navigate } from '../router/router.js';
import { appState, setFarms, setCurrentFarm } from '../state/appState.js';
import { showToast } from '../components/toast.js';

export default async function render(container, params) {
  const token = params?.token;

  if (!token) {
    renderInvalid(container, 'Invalid invitation link.');
    return;
  }

  renderLoading(container);

  let invitation = null;
  try {
    invitation = await getInvitationByToken(token);
  } catch {
    renderInvalid(container, 'This invitation link is invalid or has expired.');
    return;
  }

  if (!invitation || invitation.status !== 'pending') {
    renderInvalid(container, 'This invitation has already been used or has expired.');
    return;
  }

  if (new Date(invitation.expires_at) < new Date()) {
    renderInvalid(container, 'This invitation link has expired. Ask the farm owner to send a new one.');
    return;
  }

  if (!appState.user) {
    renderGuestView(container, invitation, token);
    return;
  }

  renderAcceptView(container, invitation, token);
}

function renderLoading(container) {
  container.innerHTML = `
    <div class="auth-layout">
      <div class="auth-card" style="display:flex;align-items:center;justify-content:center;min-height:240px;">
        <div style="display:flex;flex-direction:column;align-items:center;gap:var(--space-3);">
          <div class="app-loader__spinner" aria-hidden="true"></div>
          <p class="text-sm text-tertiary">Loading invitation…</p>
        </div>
      </div>
    </div>
  `;
}

function renderInvalid(container, message) {
  container.innerHTML = `
    <div class="auth-layout">
      <div class="auth-card animate-fade-up">
        ${logo()}
        <div style="display:flex;flex-direction:column;align-items:center;text-align:center;gap:var(--space-4);">
          <div style="width:56px;height:56px;background:var(--danger-subtle);border-radius:50%;display:flex;align-items:center;justify-content:center;">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="var(--danger)" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <circle cx="12" cy="12" r="10"/><line x1="12" x2="12" y1="8" y2="12"/><line x1="12" x2="12.01" y1="16" y2="16"/>
            </svg>
          </div>
          <div>
            <h1 style="font-size:var(--text-base);font-weight:var(--weight-semi);color:var(--text-primary);margin-bottom:var(--space-2);">Invitation unavailable</h1>
            <p class="text-sm text-tertiary" style="max-width:none;">${escapeHtml(message)}</p>
          </div>
          <a href="/login" data-link class="btn btn--secondary w-full" style="justify-content:center;">Go to sign in</a>
        </div>
      </div>
    </div>
  `;
}

function renderGuestView(container, invitation, token) {
  const farm  = invitation.farm;
  const owner = farm?.owner;

  container.innerHTML = `
    <div class="auth-layout">
      <div class="auth-card animate-fade-up">
        ${logo()}
        <div style="display:flex;flex-direction:column;align-items:center;text-align:center;gap:var(--space-6);">
          <div>
            <div style="width:56px;height:56px;background:var(--accent-subtle);border-radius:50%;display:flex;align-items:center;justify-content:center;margin:0 auto var(--space-4);">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="var(--accent)" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>
                <polyline points="9 22 9 12 15 12 15 22"/>
              </svg>
            </div>
            <h1 style="font-size:var(--text-base);font-weight:var(--weight-semi);color:var(--text-primary);margin-bottom:var(--space-2);">
              You've been invited
            </h1>
            <p class="text-sm text-tertiary" style="max-width:none;">
              <strong class="text-primary">${escapeHtml(owner?.full_name || 'Someone')}</strong>
              invited you to join
              <strong class="text-primary">${escapeHtml(farm?.name || 'a farm')}</strong>
              as a <span class="badge badge--neutral" style="display:inline-flex;">${escapeHtml(invitation.role)}</span>
            </p>
          </div>

          <div style="width:100%;display:flex;flex-direction:column;gap:var(--space-3);">
            <a
              href="/register?invite=${encodeURIComponent(token)}"
              data-link
              class="btn btn--primary w-full"
              style="justify-content:center;height:44px;"
            >
              Create account &amp; join farm
            </a>
            <a
              href="/login?invite=${encodeURIComponent(token)}"
              data-link
              class="btn btn--secondary w-full"
              style="justify-content:center;"
            >
              Sign in to existing account
            </a>
          </div>

          <p class="text-xs text-tertiary">
            Invited as <strong>${escapeHtml(invitation.invited_email)}</strong>
          </p>
        </div>
      </div>
    </div>
  `;
}

function renderAcceptView(container, invitation, token) {
  const farm  = invitation.farm;
  const owner = farm?.owner;

  container.innerHTML = `
    <div class="auth-layout">
      <div class="auth-card animate-fade-up">
        ${logo()}
        <div style="display:flex;flex-direction:column;align-items:center;text-align:center;gap:var(--space-6);">
          <div>
            <div style="width:56px;height:56px;background:var(--accent-subtle);border-radius:50%;display:flex;align-items:center;justify-content:center;margin:0 auto var(--space-4);">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="var(--accent)" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>
                <polyline points="9 22 9 12 15 12 15 22"/>
              </svg>
            </div>
            <h1 style="font-size:var(--text-base);font-weight:var(--weight-semi);color:var(--text-primary);margin-bottom:var(--space-2);">
              Join ${escapeHtml(farm?.name || 'this farm')}
            </h1>
            <p class="text-sm text-tertiary" style="max-width:none;">
              <strong class="text-primary">${escapeHtml(owner?.full_name || 'The farm owner')}</strong>
              is inviting you to join as a
              <span class="badge badge--${invitation.role === 'owner' ? 'accent' : 'neutral'}" style="display:inline-flex;">${escapeHtml(invitation.role)}</span>
            </p>
          </div>

          <div id="invite-error" class="alert-banner alert-banner--danger w-full" hidden>
            <svg class="alert-banner__icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <circle cx="12" cy="12" r="10"/><line x1="12" x2="12" y1="8" y2="12"/><line x1="12" x2="12.01" y1="16" y2="16"/>
            </svg>
            <p class="alert-banner__content" id="invite-error-msg"></p>
          </div>

          <div style="width:100%;display:flex;flex-direction:column;gap:var(--space-3);">
            <button class="btn btn--primary w-full" id="accept-btn" style="justify-content:center;height:44px;">
              Accept invitation
            </button>
            <button class="btn btn--ghost w-full" id="decline-btn" style="justify-content:center;">
              Decline
            </button>
          </div>

          <p class="text-xs text-tertiary">
            Signed in as <strong>${escapeHtml(appState.user?.email || '')}</strong>
          </p>
        </div>
      </div>
    </div>
  `;

  const acceptBtn   = container.querySelector('#accept-btn');
  const declineBtn  = container.querySelector('#decline-btn');
  const errBanner   = container.querySelector('#invite-error');
  const errMsg      = container.querySelector('#invite-error-msg');

  acceptBtn.addEventListener('click', async () => {
    acceptBtn.classList.add('is-loading');
    acceptBtn.disabled  = true;
    declineBtn.disabled = true;
    errBanner.hidden    = true;

    try {
      const farm = await acceptInvitation(token);

      const memberships = await getUserMemberships(appState.user.id);
      setFarms(memberships);
      setCurrentFarm(farm.id);

      showToast({ type: 'success', title: `Joined ${farm.name}`, message: 'Welcome to the farm.' });
      navigate('/dashboard', { replace: true });
    } catch (err) {
      errMsg.textContent  = err?.message ?? 'Failed to accept invitation. Please try again.';
      errBanner.hidden    = false;
      acceptBtn.classList.remove('is-loading');
      acceptBtn.disabled  = false;
      declineBtn.disabled = false;
    }
  });

  declineBtn.addEventListener('click', () => {
    navigate('/dashboard', { replace: true });
  });
}

function logo() {
  return `
    <div class="auth-card__logo">
      <div style="width:28px;height:28px;background:var(--accent);border-radius:var(--radius-sm);display:flex;align-items:center;justify-content:center;" aria-hidden="true">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#0F1117" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
          <path d="M12 2a7 7 0 0 1 7 7c0 4-3 6-3 9H8c0-3-3-5-3-9a7 7 0 0 1 7-7z"/>
          <path d="M8 18h8"/><path d="M10 22h4"/>
        </svg>
      </div>
      <span style="font-size:var(--text-sm);font-weight:var(--weight-bold);color:var(--text-primary);">RabbitryPro</span>
    </div>
  `;
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;')
    .replace(/>/g, '&gt;').replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}
