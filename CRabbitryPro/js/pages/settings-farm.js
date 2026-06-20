import { getFarm, updateFarm, uploadFarmLogo, getFarmMembers, updateMemberPermissions, removeMember } from '../services/farms.service.js';
import { createInvitation, getPendingInvitations, revokeInvitation, buildInviteLink } from '../services/farm-members.service.js';
import { appState, setCurrentFarm, setFarms } from '../state/appState.js';
import { emit, EVENTS } from '../state/stateEvents.js';
import { getUserMemberships } from '../services/farm-members.service.js';
import { getDefaultWorkerPermissions, getFullWorkerPermissions } from '../state/permissions.js';
import { showToast } from '../components/toast.js';
import { openModal, confirmModal } from '../components/modal.js';
import { showSectionLoader, showErrorState } from '../components/loader.js';
import { renderSidebar } from '../components/sidebar.js';
import { updateTopbarBreadcrumb } from '../components/topbar.js';
import { navigate } from '../router/router.js';

export default async function render(container) {
  updateTopbarBreadcrumb('settings-farm');

  container.innerHTML = `
    <div class="page page--narrow page-enter">
      <div class="page__header">
        <div class="page__header-left">
          <h1 class="page__title">Farm Settings</h1>
          <p class="page__subtitle">${escHtml(appState.currentFarm?.name || '')}</p>
        </div>
      </div>

      <div id="farm-info-section"></div>
      <div id="members-section" class="mt-8"></div>
      <div id="invitations-section" class="mt-8"></div>
      <div id="danger-section" class="mt-8"></div>
    </div>
  `;

  const farmInfoEl    = container.querySelector('#farm-info-section');
  const membersEl     = container.querySelector('#members-section');
  const invitationsEl = container.querySelector('#invitations-section');
  const dangerEl      = container.querySelector('#danger-section');

  showSectionLoader(farmInfoEl, 2);
  showSectionLoader(membersEl, 3);

  const [farmRes, membersRes, invitationsRes] = await Promise.allSettled([
    getFarm(appState.currentFarmId),
    getFarmMembers(appState.currentFarmId),
    getPendingInvitations(appState.currentFarmId),
  ]);

  if (farmRes.status === 'rejected') {
    showErrorState(farmInfoEl, { message: 'Could not load farm details.', onRetry: () => render(container) });
    return;
  }

  const farm        = farmRes.value;
  const members     = membersRes.status === 'fulfilled' ? (membersRes.value ?? []) : [];
  const invitations = invitationsRes.status === 'fulfilled' ? (invitationsRes.value ?? []) : [];

  renderFarmInfo(farmInfoEl, farm, container);
  renderMembers(membersEl, members, container);
  renderInvitations(invitationsEl, invitations, membersEl, container);
  renderDangerZone(dangerEl);
}

function renderFarmInfo(el, farm, container) {
  const initials = (farm.name || '').slice(0, 2).toUpperCase();

  el.innerHTML = `
    <div class="card">
      <h2 class="card__title mb-6">Farm profile</h2>
      <div style="display:flex;align-items:flex-start;gap:var(--space-6);flex-wrap:wrap;">
        <div style="display:flex;flex-direction:column;align-items:center;gap:var(--space-3);">
          <div style="width:80px;height:80px;border-radius:var(--radius-lg);background:var(--bg-overlay);border:1px solid var(--border);display:flex;align-items:center;justify-content:center;overflow:hidden;" id="logo-preview">
            ${farm.logo_url
              ? `<img src="${esc(farm.logo_url)}" alt="" width="80" height="80" style="object-fit:cover;">`
              : `<span style="font-size:var(--text-lg);font-weight:var(--weight-bold);color:var(--accent);">${escHtml(initials)}</span>`
            }
          </div>
          <button class="btn btn--ghost btn--sm" id="logo-btn">Change logo</button>
          <input type="file" id="logo-input" accept="image/*" class="sr-only" aria-label="Upload farm logo" />
        </div>

        <div style="flex:1;min-width:240px;display:flex;flex-direction:column;gap:var(--space-4);">
          <div class="form-group">
            <label for="farm-name-input">Farm name</label>
            <input type="text" id="farm-name-input" class="input" value="${esc(farm.name || '')}" maxlength="80" />
          </div>
          <div class="form-group">
            <label for="farm-location-input">Location <span class="text-tertiary" style="font-weight:400;">(optional)</span></label>
            <input type="text" id="farm-location-input" class="input" value="${esc(farm.location || '')}" maxlength="100" placeholder="Vermont, USA" />
          </div>
          <div>
            <button class="btn btn--primary" id="save-farm-btn">Save changes</button>
          </div>
        </div>
      </div>
    </div>
  `;

  el.querySelector('#logo-btn').addEventListener('click', () => el.querySelector('#logo-input').click());
  el.querySelector('#logo-input').addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const btn = el.querySelector('#logo-btn');
    btn.textContent = 'Uploading…';
    btn.disabled = true;
    try {
      const url = await uploadFarmLogo(appState.currentFarmId, file);
      await updateFarm(appState.currentFarmId, { logoUrl: url });
      el.querySelector('#logo-preview').innerHTML = `<img src="${esc(url)}" alt="" width="80" height="80" style="object-fit:cover;">`;
      showToast({ type: 'success', title: 'Logo updated' });
      const memberships = await getUserMemberships(appState.user.id);
      setFarms(memberships);
      setCurrentFarm(appState.currentFarmId);
      renderSidebar();
    } catch (err) {
      showToast({ type: 'error', title: 'Upload failed', message: err?.message ?? 'Please try again.' });
    } finally {
      btn.textContent = 'Change logo';
      btn.disabled = false;
    }
  });

  el.querySelector('#save-farm-btn').addEventListener('click', async () => {
    const name     = el.querySelector('#farm-name-input').value.trim();
    const location = el.querySelector('#farm-location-input').value.trim();
    if (!name) {
      showToast({ type: 'error', title: 'Farm name is required.' });
      return;
    }
    const saveBtn = el.querySelector('#save-farm-btn');
    saveBtn.classList.add('is-loading');
    saveBtn.disabled = true;
    try {
      await updateFarm(appState.currentFarmId, { name, location: location || null });
      const memberships = await getUserMemberships(appState.user.id);
      setFarms(memberships);
      setCurrentFarm(appState.currentFarmId);
      emit(EVENTS.FARM_UPDATED, { farmId: appState.currentFarmId });
      renderSidebar();
      container.querySelector('.page__subtitle').textContent = name;
      showToast({ type: 'success', title: 'Farm settings saved' });
    } catch (err) {
      showToast({ type: 'error', title: 'Save failed', message: err?.message ?? 'Please try again.' });
    } finally {
      saveBtn.classList.remove('is-loading');
      saveBtn.disabled = false;
    }
  });
}

function renderMembers(el, members, container) {
  el.innerHTML = `
    <div class="card">
      <div class="card__header">
        <h2 class="card__title">Team members</h2>
        <button class="btn btn--primary btn--sm" id="invite-btn">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="12" x2="12" y1="5" y2="19"/><line x1="5" x2="19" y1="12" y2="12"/></svg>
          Invite worker
        </button>
      </div>

      <div style="display:flex;flex-direction:column;gap:var(--space-3);">
        ${members.map(m => buildMemberRow(m)).join('')}
      </div>
    </div>
  `;

  el.querySelector('#invite-btn').addEventListener('click', () => {
    const invEl = container.querySelector('#invitations-section');
    openInviteModal(invEl, container);
  });

  el.querySelectorAll('[data-edit-perms]').forEach(btn => {
    const memberId = btn.dataset.editPerms;
    const member   = members.find(m => m.id === memberId);
    if (!member) return;
    btn.addEventListener('click', () => openPermissionsModal(member, el, members, container));
  });

  el.querySelectorAll('[data-remove-member]').forEach(btn => {
    btn.addEventListener('click', async () => {
      const id   = btn.dataset.removeMember;
      const name = btn.dataset.memberName;
      const ok   = await confirmModal({
        title:        'Remove member',
        message:      `Remove ${name} from this farm? They will lose all access immediately.`,
        confirmLabel: 'Remove',
        variant:      'danger',
      });
      if (!ok) return;
      try {
        await removeMember(id);
        btn.closest('[data-member-row]').remove();
        showToast({ type: 'success', title: `${name} removed` });
      } catch (err) {
        showToast({ type: 'error', title: 'Could not remove member', message: err?.message ?? 'Please try again.' });
      }
    });
  });
}

function buildMemberRow(m) {
  const user     = m.user ?? {};
  const isOwnerM = m.role === 'owner';
  const isSelf   = user.id === appState.user?.id;
  const initials = (user.full_name || user.email || '').split(' ').slice(0, 2).map(w => w[0]?.toUpperCase()).join('');

  return `
    <div style="display:flex;align-items:center;gap:var(--space-3);" data-member-row="${esc(m.id)}">
      ${user.avatar_url
        ? `<img src="${esc(user.avatar_url)}" alt="${esc(user.full_name || '')}" class="avatar avatar--md">`
        : `<div class="avatar-placeholder avatar-placeholder--md">${escHtml(initials)}</div>`
      }
      <div style="flex:1;min-width:0;">
        <p class="text-sm font-medium text-primary truncate">${escHtml(user.full_name || user.email || 'Unknown')}</p>
        <p class="text-xs text-tertiary truncate">${escHtml(user.email || '')}</p>
      </div>
      <span class="badge badge--${isOwnerM ? 'accent' : 'neutral'}">${escHtml(m.role)}</span>
      ${!isOwnerM ? `
        <button class="btn btn--ghost btn--sm" data-edit-perms="${esc(m.id)}" aria-label="Edit permissions for ${esc(user.full_name || '')}">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/>
          </svg>
          Permissions
        </button>
      ` : ''}
      ${!isSelf && !isOwnerM ? `
        <button class="btn btn--ghost btn--icon btn--sm" data-remove-member="${esc(m.id)}" data-member-name="${esc(user.full_name || user.email || 'this member')}" aria-label="Remove ${esc(user.full_name || '')}">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="var(--danger)" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/>
            <line x1="17" x2="23" y1="11" y2="11"/>
          </svg>
        </button>
      ` : ''}
    </div>
  `;
}

function openPermissionsModal(member, membersEl, members, container) {
  const user   = member.user ?? {};
  const perms  = member.permissions ?? getDefaultWorkerPermissions();

  const MODULES = ['rabbits', 'health', 'feeding', 'breeding', 'reports'];
  const ACTIONS = { rabbits: ['view','create','edit','delete'], health: ['view','create','edit','delete'], feeding: ['view','create','edit','delete'], breeding: ['view','create','edit','delete'], reports: ['view','create'] };

  const body = `
    <div style="display:flex;flex-direction:column;gap:var(--space-6);">
      <div style="display:flex;align-items:center;gap:var(--space-3);">
        <div class="avatar-placeholder avatar-placeholder--md">${escHtml((user.full_name || 'U').slice(0,2).toUpperCase())}</div>
        <div>
          <p class="text-sm font-medium text-primary">${escHtml(user.full_name || user.email || '')}</p>
          <p class="text-xs text-tertiary">Worker permissions</p>
        </div>
      </div>

      <div style="display:flex;gap:var(--space-2);margin-bottom:var(--space-2);">
        <button class="btn btn--ghost btn--sm" id="preset-default">View only</button>
        <button class="btn btn--ghost btn--sm" id="preset-full">Full access</button>
      </div>

      <div style="display:flex;flex-direction:column;gap:var(--space-4);">
        ${MODULES.map(mod => `
          <div>
            <p class="text-sm font-semi text-primary mb-3" style="text-transform:capitalize;">${mod}</p>
            <div style="display:flex;gap:var(--space-4);flex-wrap:wrap;">
              ${(ACTIONS[mod] || []).map(action => `
                <label class="checkbox-wrap">
                  <input type="checkbox" id="perm-${mod}-${action}" data-mod="${mod}" data-action="${action}"
                    ${perms[mod]?.[action] ? 'checked' : ''} />
                  <span class="checkbox-wrap__label" style="text-transform:capitalize;">${action}</span>
                </label>
              `).join('')}
            </div>
          </div>
        `).join('')}
      </div>
    </div>
  `;

  const footer = `
    <button class="btn btn--ghost" id="perm-cancel">Cancel</button>
    <button class="btn btn--primary" id="perm-save">Save permissions</button>
  `;

  const { close } = openModal({ title: 'Edit permissions', body, footer, size: 'lg' });
  document.getElementById('perm-cancel')?.addEventListener('click', close);

  document.getElementById('preset-default')?.addEventListener('click', () => {
    const def = getDefaultWorkerPermissions();
    document.querySelectorAll('[data-mod][data-action]').forEach(cb => {
      cb.checked = def[cb.dataset.mod]?.[cb.dataset.action] ?? false;
    });
  });

  document.getElementById('preset-full')?.addEventListener('click', () => {
    const full = getFullWorkerPermissions();
    document.querySelectorAll('[data-mod][data-action]').forEach(cb => {
      cb.checked = full[cb.dataset.mod]?.[cb.dataset.action] ?? false;
    });
  });

  document.getElementById('perm-save')?.addEventListener('click', async () => {
    const newPerms = {};
    document.querySelectorAll('[data-mod][data-action]').forEach(cb => {
      if (!newPerms[cb.dataset.mod]) newPerms[cb.dataset.mod] = {};
      newPerms[cb.dataset.mod][cb.dataset.action] = cb.checked;
    });

    const saveBtn = document.getElementById('perm-save');
    saveBtn.classList.add('is-loading');
    saveBtn.disabled = true;

    try {
      await updateMemberPermissions(member.id, newPerms);
      close();
      showToast({ type: 'success', title: 'Permissions updated' });
      const refreshed = await getFarmMembers(appState.currentFarmId);
      renderMembers(membersEl, refreshed, container);
    } catch (err) {
      saveBtn.classList.remove('is-loading');
      saveBtn.disabled = false;
      showToast({ type: 'error', title: 'Update failed', message: err?.message ?? 'Please try again.' });
    }
  });
}

function renderInvitations(el, invitations, membersEl, container) {
  if (invitations.length === 0) {
    el.innerHTML = '';
    return;
  }

  el.innerHTML = `
    <div class="card">
      <h2 class="card__title mb-4">Pending invitations</h2>
      <div style="display:flex;flex-direction:column;gap:var(--space-3);">
        ${invitations.map(inv => `
          <div style="display:flex;align-items:center;gap:var(--space-3);">
            <div style="flex:1;min-width:0;">
              <p class="text-sm font-medium text-primary truncate">${escHtml(inv.invited_email)}</p>
              <p class="text-xs text-tertiary">Invited as ${escHtml(inv.role)} · Expires ${formatDate(inv.expires_at)}</p>
            </div>
            <button class="btn btn--ghost btn--sm" data-copy-invite="${esc(inv.token)}" aria-label="Copy invite link">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <rect width="14" height="14" x="8" y="8" rx="2" ry="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/>
              </svg>
              Copy link
            </button>
            <button class="btn btn--ghost btn--icon btn--sm" data-revoke-invite="${esc(inv.id)}" aria-label="Revoke invitation">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="var(--danger)" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <line x1="18" x2="6" y1="6" y2="18"/><line x1="6" x2="18" y1="6" y2="18"/>
              </svg>
            </button>
          </div>
        `).join('')}
      </div>
    </div>
  `;

  el.querySelectorAll('[data-copy-invite]').forEach(btn => {
    btn.addEventListener('click', () => {
      const link = buildInviteLink(btn.dataset.copyInvite);
      navigator.clipboard.writeText(link).then(() => {
        btn.textContent = 'Copied!';
        setTimeout(() => { btn.innerHTML = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><rect width="14" height="14" x="8" y="8" rx="2" ry="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/></svg> Copy link`; }, 2000);
      });
    });
  });

  el.querySelectorAll('[data-revoke-invite]').forEach(btn => {
    btn.addEventListener('click', async () => {
      const ok = await confirmModal({ title: 'Revoke invitation', message: 'This will invalidate the invite link.', confirmLabel: 'Revoke', variant: 'danger' });
      if (!ok) return;
      try {
        await revokeInvitation(btn.dataset.revokeInvite);
        btn.closest('div[style]').remove();
        showToast({ type: 'success', title: 'Invitation revoked' });
      } catch (err) {
        showToast({ type: 'error', title: 'Could not revoke', message: err?.message ?? 'Please try again.' });
      }
    });
  });
}

function openInviteModal(invitationsEl, container) {
  const body = `
    <div style="display:flex;flex-direction:column;gap:var(--space-4);">
      <div class="form-group">
        <label for="inv-email">Email address <span style="color:var(--danger)">*</span></label>
        <input type="email" id="inv-email" class="input" placeholder="worker@example.com" autocomplete="email" />
        <p class="field-error" id="inv-email-err" hidden><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" x2="12" y1="8" y2="12"/><line x1="12" x2="12.01" y1="16" y2="16"/></svg><span></span></p>
      </div>
      <div class="alert-banner alert-banner--info">
        <svg class="alert-banner__icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <circle cx="12" cy="12" r="10"/><line x1="12" x2="12" y1="8" y2="8"/><line x1="12" x2="12" y1="12" y2="16"/>
        </svg>
        <p class="alert-banner__content text-sm">The invitation link is valid for 7 days. You can set permissions after they join.</p>
      </div>
    </div>
  `;

  const footer = `
    <button class="btn btn--ghost" id="inv-cancel">Cancel</button>
    <button class="btn btn--primary" id="inv-send">Send invitation</button>
  `;

  const { close } = openModal({ title: 'Invite a worker', body, footer });
  document.getElementById('inv-cancel')?.addEventListener('click', close);

  document.getElementById('inv-send')?.addEventListener('click', async () => {
    const emailEl  = document.getElementById('inv-email');
    const emailErr = document.getElementById('inv-email-err');
    const email    = emailEl.value.trim().toLowerCase();

    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      emailEl.classList.add('is-error');
      emailErr.querySelector('span').textContent = 'Enter a valid email address.';
      emailErr.hidden = false;
      return;
    }

    const saveBtn = document.getElementById('inv-send');
    saveBtn.classList.add('is-loading');
    saveBtn.disabled = true;

    try {
      const inv  = await createInvitation({ farmId: appState.currentFarmId, email, role: 'worker', permissions: getDefaultWorkerPermissions() });
      const link = buildInviteLink(inv.token);
      close();
      showToast({ type: 'success', title: 'Invitation created', message: 'Copy the link to share it.' });
      await navigator.clipboard.writeText(link).catch(() => {});
      const refreshed = await getPendingInvitations(appState.currentFarmId);
      const membersEl = container.querySelector('#members-section');
      renderInvitations(invitationsEl, refreshed, membersEl, container);
    } catch (err) {
      saveBtn.classList.remove('is-loading');
      saveBtn.disabled = false;
      showToast({ type: 'error', title: 'Invitation failed', message: err?.message ?? 'Please try again.' });
    }
  });
}

function renderDangerZone(el) {
  el.innerHTML = `
    <div class="card" style="border-color:rgba(var(--danger-rgb),0.3);">
      <h2 class="card__title mb-2" style="color:var(--danger);">Danger zone</h2>
      <p class="text-sm text-tertiary mb-4">These actions are permanent and cannot be undone.</p>
      <div style="display:flex;flex-direction:column;gap:var(--space-3);">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:var(--space-4);padding:var(--space-4);border:1px solid var(--border);border-radius:var(--radius-md);">
          <div>
            <p class="text-sm font-medium text-primary">Leave farm</p>
            <p class="text-xs text-tertiary">Remove yourself from this farm. You'll lose access immediately.</p>
          </div>
          <button class="btn btn--danger btn--sm" id="leave-farm-btn">Leave farm</button>
        </div>
      </div>
    </div>
  `;

  el.querySelector('#leave-farm-btn')?.addEventListener('click', async () => {
    const ok = await confirmModal({
      title: 'Leave farm', variant: 'danger', confirmLabel: 'Leave farm',
      message: `Are you sure you want to leave ${appState.currentFarm?.name || 'this farm'}? You'll lose all access.`,
    });
    if (!ok) return;
    try {
      const me = appState.farms.find(f => f.farm_id === appState.currentFarmId);
      if (me) await removeMember(me.id);
      const memberships = await getUserMemberships(appState.user.id);
      setFarms(memberships);
      if (memberships.length > 0) {
        setCurrentFarm(memberships[0].farm_id);
        renderSidebar();
        navigate('/dashboard', { replace: true });
      } else {
        navigate('/onboarding', { replace: true });
      }
    } catch (err) {
      showToast({ type: 'error', title: 'Could not leave farm', message: err?.message ?? 'Please try again.' });
    }
  });
}

function formatDate(d) {
  if (!d) return '—';
  return new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

function escHtml(s) { return String(s ?? '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#039;'); }
function esc(s)     { return String(s ?? '').replace(/"/g,'&quot;'); }
