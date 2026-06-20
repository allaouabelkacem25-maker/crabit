import { updateProfile, updatePassword, signOut, parseAuthError } from '../auth/auth.service.js';
import { appState, setUser } from '../state/appState.js';
import { emit, EVENTS } from '../state/stateEvents.js';
import { showToast } from '../components/toast.js';
import { confirmModal } from '../components/modal.js';
import { navigate } from '../router/router.js';
import { updateTopbarBreadcrumb } from '../components/topbar.js';
import { renderSidebar } from '../components/sidebar.js';
import { renderTopbar } from '../components/topbar.js';

export default function render(container) {
  updateTopbarBreadcrumb('settings-account');

  const user     = appState.user;
  const initials = (user?.full_name || user?.email || '').split(/\s+/).slice(0, 2).map(w => w[0]?.toUpperCase()).join('');

  container.innerHTML = `
    <div class="page page--narrow page-enter">
      <div class="page__header">
        <div class="page__header-left">
          <h1 class="page__title">Account Settings</h1>
          <p class="page__subtitle">${escHtml(user?.email || '')}</p>
        </div>
      </div>

      <div class="card mb-6">
        <h2 class="card__title mb-6">Profile</h2>

        <div style="display:flex;align-items:flex-start;gap:var(--space-6);flex-wrap:wrap;">
          <div style="display:flex;flex-direction:column;align-items:center;gap:var(--space-3);">
            <div style="position:relative;">
              ${user?.avatar_url
                ? `<img src="${esc(user.avatar_url)}" alt="${esc(user.full_name || '')}" class="avatar" style="width:72px;height:72px;" />`
                : `<div class="avatar-placeholder" style="width:72px;height:72px;font-size:var(--text-md);">${escHtml(initials)}</div>`
              }
            </div>
            <button class="btn btn--ghost btn--sm" id="avatar-btn">Change photo</button>
            <input type="file" id="avatar-input" accept="image/*" class="sr-only" aria-label="Upload profile photo" />
          </div>

          <div style="flex:1;min-width:240px;display:flex;flex-direction:column;gap:var(--space-4);">
            <div class="form-group">
              <label for="profile-name">Full name</label>
              <input type="text" id="profile-name" class="input" value="${esc(user?.full_name || '')}" maxlength="80" autocomplete="name" />
            </div>

            <div class="form-group">
              <label for="profile-email">Email address</label>
              <input type="email" id="profile-email" class="input" value="${esc(user?.email || '')}" disabled aria-describedby="email-hint" />
              <p class="field-hint" id="email-hint">Email changes are not supported yet.</p>
            </div>

            <div>
              <button class="btn btn--primary" id="save-profile-btn">Save profile</button>
            </div>
          </div>
        </div>
      </div>

      <div class="card mb-6">
        <h2 class="card__title mb-6">Change password</h2>

        <div id="pass-error" class="alert-banner alert-banner--danger mb-4" hidden>
          <svg class="alert-banner__icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <circle cx="12" cy="12" r="10"/><line x1="12" x2="12" y1="8" y2="12"/><line x1="12" x2="12.01" y1="16" y2="16"/>
          </svg>
          <p class="alert-banner__content" id="pass-error-msg"></p>
        </div>

        <div style="display:flex;flex-direction:column;gap:var(--space-4);max-width:400px;">
          <div class="form-group">
            <label for="new-password">New password</label>
            <input type="password" id="new-password" class="input" placeholder="Min. 8 characters" autocomplete="new-password" aria-describedby="new-pass-error" />
            <p class="field-error" id="new-pass-error" hidden>
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><line x1="12" x2="12" y1="8" y2="12"/><line x1="12" x2="12.01" y1="16" y2="16"/></svg>
              <span></span>
            </p>
          </div>

          <div class="form-group">
            <label for="confirm-new-password">Confirm new password</label>
            <input type="password" id="confirm-new-password" class="input" placeholder="••••••••" autocomplete="new-password" aria-describedby="confirm-pass-error" />
            <p class="field-error" id="confirm-pass-error" hidden>
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><line x1="12" x2="12" y1="8" y2="12"/><line x1="12" x2="12.01" y1="16" y2="16"/></svg>
              <span></span>
            </p>
          </div>

          <div>
            <button class="btn btn--secondary" id="change-pass-btn">Update password</button>
          </div>
        </div>
      </div>

      <div class="card mb-6">
        <h2 class="card__title mb-2">Sessions</h2>
        <p class="text-sm text-tertiary mb-4">Sign out from this device. Your farm data will remain intact.</p>
        <button class="btn btn--secondary" id="signout-btn">Sign out</button>
      </div>

      <div class="card" style="border-color:rgba(var(--danger-rgb),0.3);">
        <h2 class="card__title mb-2" style="color:var(--danger);">Danger zone</h2>
        <p class="text-sm text-tertiary mb-4">Permanently delete your account and all associated data. This cannot be undone.</p>
        <button class="btn btn--danger btn--sm" id="delete-account-btn">Delete account</button>
      </div>
    </div>
  `;

  wireProfileSection(container);
  wirePasswordSection(container);
  wireSessionSection(container);
  wireDangerSection(container);
}

function wireProfileSection(container) {
  const avatarBtn   = container.querySelector('#avatar-btn');
  const avatarInput = container.querySelector('#avatar-input');
  const saveBtn     = container.querySelector('#save-profile-btn');

  avatarBtn.addEventListener('click', () => avatarInput.click());

  avatarInput.addEventListener('change', async () => {
    const file = avatarInput.files?.[0];
    if (!file) return;
    avatarBtn.textContent = 'Uploading…';
    avatarBtn.disabled    = true;
    try {
      const { uploadRabbitPhoto } = await import('../services/rabbits.service.js');
      const reader = new FileReader();
      reader.onload = async () => {
        try {
          const updatedUser = await updateProfile({ avatarUrl: reader.result });
          setUser({ ...appState.user, avatar_url: updatedUser.user_metadata?.avatar_url || appState.user.avatar_url });
          emit(EVENTS.USER_UPDATED, { user: appState.user });
          renderSidebar();
          renderTopbar();
          showToast({ type: 'success', title: 'Photo updated' });
        } catch (err) {
          showToast({ type: 'error', title: 'Upload failed', message: err?.message ?? 'Please try again.' });
        } finally {
          avatarBtn.textContent = 'Change photo';
          avatarBtn.disabled    = false;
        }
      };
      reader.readAsDataURL(file);
    } catch (err) {
      showToast({ type: 'error', title: 'Upload failed', message: err?.message ?? 'Please try again.' });
      avatarBtn.textContent = 'Change photo';
      avatarBtn.disabled    = false;
    }
  });

  saveBtn.addEventListener('click', async () => {
    const fullName = container.querySelector('#profile-name').value.trim();
    if (!fullName) {
      showToast({ type: 'error', title: 'Name cannot be empty.' });
      return;
    }

    saveBtn.classList.add('is-loading');
    saveBtn.disabled = true;

    try {
      await updateProfile({ fullName });
      setUser({ ...appState.user, full_name: fullName });
      emit(EVENTS.USER_UPDATED, { user: appState.user });
      renderSidebar();
      renderTopbar();
      showToast({ type: 'success', title: 'Profile saved' });
    } catch (err) {
      showToast({ type: 'error', title: 'Save failed', message: parseAuthError(err) });
    } finally {
      saveBtn.classList.remove('is-loading');
      saveBtn.disabled = false;
    }
  });
}

function wirePasswordSection(container) {
  const newPassEl     = container.querySelector('#new-password');
  const confirmPassEl = container.querySelector('#confirm-new-password');
  const changeBtn     = container.querySelector('#change-pass-btn');
  const passError     = container.querySelector('#pass-error');
  const passErrMsg    = container.querySelector('#pass-error-msg');

  newPassEl.addEventListener('input',     () => { newPassEl.classList.remove('is-error');     container.querySelector('#new-pass-error').hidden = true; });
  confirmPassEl.addEventListener('input', () => { confirmPassEl.classList.remove('is-error'); container.querySelector('#confirm-pass-error').hidden = true; });

  changeBtn.addEventListener('click', async () => {
    passError.hidden = true;
    const newPass     = newPassEl.value;
    const confirmPass = confirmPassEl.value;
    let valid = true;

    if (!newPass || newPass.length < 8) {
      newPassEl.classList.add('is-error');
      const e = container.querySelector('#new-pass-error');
      e.querySelector('span').textContent = 'Password must be at least 8 characters.';
      e.hidden = false;
      valid = false;
    }

    if (!confirmPass) {
      confirmPassEl.classList.add('is-error');
      const e = container.querySelector('#confirm-pass-error');
      e.querySelector('span').textContent = 'Please confirm your new password.';
      e.hidden = false;
      valid = false;
    } else if (newPass !== confirmPass) {
      confirmPassEl.classList.add('is-error');
      const e = container.querySelector('#confirm-pass-error');
      e.querySelector('span').textContent = 'Passwords do not match.';
      e.hidden = false;
      valid = false;
    }

    if (!valid) return;

    changeBtn.classList.add('is-loading');
    changeBtn.disabled = true;

    try {
      await updatePassword(newPass);
      newPassEl.value     = '';
      confirmPassEl.value = '';
      showToast({ type: 'success', title: 'Password updated' });
    } catch (err) {
      passErrMsg.textContent = parseAuthError(err);
      passError.hidden       = false;
    } finally {
      changeBtn.classList.remove('is-loading');
      changeBtn.disabled = false;
    }
  });
}

function wireSessionSection(container) {
  container.querySelector('#signout-btn').addEventListener('click', async () => {
    try {
      await signOut();
    } catch {
      showToast({ type: 'error', title: 'Sign out failed', message: 'Please try again.' });
    }
  });
}

function wireDangerSection(container) {
  container.querySelector('#delete-account-btn').addEventListener('click', async () => {
    const ok = await confirmModal({
      title:        'Delete account',
      message:      'This permanently deletes your account and removes you from all farms. This cannot be undone.',
      confirmLabel: 'Delete my account',
      variant:      'danger',
    });

    if (!ok) return;

    showToast({
      type:    'info',
      title:   'Account deletion',
      message: 'Please contact support to complete account deletion.',
    });
  });
}

function escHtml(s) { return String(s ?? '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#039;'); }
function esc(s)     { return String(s ?? '').replace(/"/g,'&quot;'); }
