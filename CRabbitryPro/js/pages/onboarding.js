import { createFarm } from '../services/farms.service.js';
import { navigate } from '../router/router.js';
import { appState, setFarms, setCurrentFarm } from '../state/appState.js';
import { emit, EVENTS } from '../state/stateEvents.js';
import { getUserMemberships } from '../services/farm-members.service.js';
import { renderSidebar } from '../components/sidebar.js';
import { renderTopbar } from '../components/topbar.js';
import { showToast } from '../components/toast.js';
import { loadAlertsIntoState } from '../services/alerts.service.js';
import { loadNotificationsIntoState } from '../services/notifications.service.js';

let currentStep = 1;

export default function render(container) {
  currentStep = 1;
  container.innerHTML = buildHTML();
  wireEvents(container);
}

function buildHTML() {
  return `
    <div class="auth-layout" style="padding:var(--space-6);min-height:100svh;">
      <div style="width:100%;max-width:480px;">

        <div style="text-align:center;margin-bottom:var(--space-8);">
          <div style="display:inline-flex;align-items:center;gap:var(--space-2);margin-bottom:var(--space-6);">
            <div style="width:28px;height:28px;background:var(--accent);border-radius:var(--radius-sm);display:flex;align-items:center;justify-content:center;" aria-hidden="true">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#0F1117" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                <path d="M12 2a7 7 0 0 1 7 7c0 4-3 6-3 9H8c0-3-3-5-3-9a7 7 0 0 1 7-7z"/>
                <path d="M8 18h8"/><path d="M10 22h4"/>
              </svg>
            </div>
            <span style="font-size:var(--text-sm);font-weight:var(--weight-bold);color:var(--text-primary);">RabbitryPro</span>
          </div>
          <h1 style="font-size:var(--text-lg);font-weight:var(--weight-bold);letter-spacing:var(--tracking-tight);color:var(--text-primary);margin-bottom:var(--space-2);">
            Welcome, ${escapeHtml(firstName())}
          </h1>
          <p class="text-sm text-tertiary">Let's get your farm set up.</p>
        </div>

        <div id="step-indicators" style="display:flex;gap:var(--space-2);margin-bottom:var(--space-8);" role="list" aria-label="Setup steps">
          ${[1, 2].map(n => `
            <div
              role="listitem"
              style="flex:1;height:3px;border-radius:var(--radius-pill);background:${n === 1 ? 'var(--accent)' : 'var(--border)'};transition:background var(--duration-base) var(--ease-out);"
              data-step-bar="${n}"
              aria-label="Step ${n}"
            ></div>
          `).join('')}
        </div>

        <div id="step-1">
          <p style="font-size:var(--text-xs);font-weight:var(--weight-semi);letter-spacing:var(--tracking-wider);text-transform:uppercase;color:var(--text-tertiary);margin-bottom:var(--space-6);">Step 1 of 2</p>
          <h2 style="font-size:var(--text-md);font-weight:var(--weight-semi);color:var(--text-primary);margin-bottom:var(--space-2);">How are you joining?</h2>
          <p class="text-sm text-tertiary mb-6">Create a new farm or join an existing one you were invited to.</p>

          <div style="display:flex;flex-direction:column;gap:var(--space-3);">
            <button
              class="card card--interactive"
              id="choose-create"
              style="text-align:left;width:100%;border:none;cursor:pointer;"
              aria-pressed="false"
            >
              <div style="display:flex;align-items:flex-start;gap:var(--space-4);">
                <div style="width:40px;height:40px;background:var(--accent-subtle);border-radius:var(--radius-md);display:flex;align-items:center;justify-content:center;flex-shrink:0;">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="var(--accent)" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>
                    <polyline points="9 22 9 12 15 12 15 22"/>
                  </svg>
                </div>
                <div>
                  <p class="text-base font-semi text-primary">Create a new farm</p>
                  <p class="text-sm text-tertiary mt-1">You're the owner. Set up your farm from scratch.</p>
                </div>
              </div>
            </button>

            <button
              class="card card--interactive"
              id="choose-join"
              style="text-align:left;width:100%;border:none;cursor:pointer;"
              aria-pressed="false"
            >
              <div style="display:flex;align-items:flex-start;gap:var(--space-4);">
                <div style="width:40px;height:40px;background:var(--info-subtle);border-radius:var(--radius-md);display:flex;align-items:center;justify-content:center;flex-shrink:0;">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="var(--info)" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/>
                    <circle cx="9" cy="7" r="4"/>
                    <path d="M22 21v-2a4 4 0 0 0-3-3.87"/>
                    <path d="M16 3.13a4 4 0 0 1 0 7.75"/>
                  </svg>
                </div>
                <div>
                  <p class="text-base font-semi text-primary">Join an existing farm</p>
                  <p class="text-sm text-tertiary mt-1">You have an invite link or code from a farm owner.</p>
                </div>
              </div>
            </button>
          </div>
        </div>

        <div id="step-2-create" hidden>
          <p style="font-size:var(--text-xs);font-weight:var(--weight-semi);letter-spacing:var(--tracking-wider);text-transform:uppercase;color:var(--text-tertiary);margin-bottom:var(--space-6);">Step 2 of 2 — Create farm</p>
          <h2 style="font-size:var(--text-md);font-weight:var(--weight-semi);color:var(--text-primary);margin-bottom:var(--space-2);">Name your farm</h2>
          <p class="text-sm text-tertiary mb-6">You can always update this in settings later.</p>

          <div id="create-error" class="alert-banner alert-banner--danger mb-4" hidden>
            <svg class="alert-banner__icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <circle cx="12" cy="12" r="10"/><line x1="12" x2="12" y1="8" y2="12"/><line x1="12" x2="12.01" y1="16" y2="16"/>
            </svg>
            <p class="alert-banner__content" id="create-error-msg"></p>
          </div>

          <div class="form-group">
            <label for="farm-name">Farm name</label>
            <input
              type="text"
              id="farm-name"
              class="input"
              placeholder="Maple Hill Rabbitry"
              maxlength="80"
              aria-describedby="farm-name-error"
            />
            <p class="field-error" id="farm-name-error" hidden>
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><line x1="12" x2="12" y1="8" y2="12"/><line x1="12" x2="12.01" y1="16" y2="16"/></svg>
              <span></span>
            </p>
          </div>

          <div class="form-group mt-4">
            <label for="farm-location">Location <span class="text-tertiary" style="font-weight:400;">(optional)</span></label>
            <input
              type="text"
              id="farm-location"
              class="input"
              placeholder="Vermont, USA"
              maxlength="100"
            />
          </div>

          <div style="display:flex;gap:var(--space-3);margin-top:var(--space-8);">
            <button class="btn btn--ghost" id="back-from-create">Back</button>
            <button class="btn btn--primary flex-1" id="create-farm-btn" style="height:44px;">
              Create farm
            </button>
          </div>
        </div>

        <div id="step-2-join" hidden>
          <p style="font-size:var(--text-xs);font-weight:var(--weight-semi);letter-spacing:var(--tracking-wider);text-transform:uppercase;color:var(--text-tertiary);margin-bottom:var(--space-6);">Step 2 of 2 — Join farm</p>
          <h2 style="font-size:var(--text-md);font-weight:var(--weight-semi);color:var(--text-primary);margin-bottom:var(--space-2);">Use your invite link</h2>
          <p class="text-sm text-tertiary mb-6">Paste the full invitation link you received from the farm owner.</p>

          <div class="form-group">
            <label for="invite-link">Invite link</label>
            <input
              type="url"
              id="invite-link"
              class="input"
              placeholder="https://rabbitrypro.com/invite/..."
            />
            <p class="field-error" id="invite-link-error" hidden>
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><line x1="12" x2="12" y1="8" y2="12"/><line x1="12" x2="12.01" y1="16" y2="16"/></svg>
              <span></span>
            </p>
          </div>

          <div style="display:flex;gap:var(--space-3);margin-top:var(--space-8);">
            <button class="btn btn--ghost" id="back-from-join">Back</button>
            <button class="btn btn--primary flex-1" id="go-to-invite-btn" style="height:44px;">
              Open invite link
            </button>
          </div>
        </div>

      </div>
    </div>
  `;
}

function wireEvents(container) {
  const step1          = container.querySelector('#step-1');
  const step2Create    = container.querySelector('#step-2-create');
  const step2Join      = container.querySelector('#step-2-join');
  const chooseCreate   = container.querySelector('#choose-create');
  const chooseJoin     = container.querySelector('#choose-join');
  const backFromCreate = container.querySelector('#back-from-create');
  const backFromJoin   = container.querySelector('#back-from-join');
  const createBtn      = container.querySelector('#create-farm-btn');
  const farmNameInput  = container.querySelector('#farm-name');
  const farmLocInput   = container.querySelector('#farm-location');
  const inviteInput    = container.querySelector('#invite-link');
  const goInviteBtn    = container.querySelector('#go-to-invite-btn');
  const createError    = container.querySelector('#create-error');
  const createErrMsg   = container.querySelector('#create-error-msg');

  chooseCreate.addEventListener('click', () => {
    step1.hidden       = true;
    step2Create.removeAttribute('hidden');
    updateStepBar(container, 2);
    farmNameInput.focus();
  });

  chooseJoin.addEventListener('click', () => {
    step1.hidden     = true;
    step2Join.removeAttribute('hidden');
    updateStepBar(container, 2);
    inviteInput.focus();
  });

  backFromCreate.addEventListener('click', () => {
    step2Create.hidden = true;
    step1.removeAttribute('hidden');
    updateStepBar(container, 1);
    createError.hidden = true;
  });

  backFromJoin.addEventListener('click', () => {
    step2Join.hidden = true;
    step1.removeAttribute('hidden');
    updateStepBar(container, 1);
  });

  farmNameInput.addEventListener('input', () => {
    const err = container.querySelector('#farm-name-error');
    farmNameInput.classList.remove('is-error');
    if (err) err.hidden = true;
  });

  createBtn.addEventListener('click', async () => {
    const name     = farmNameInput.value.trim();
    const location = farmLocInput.value.trim();
    createError.hidden = true;

    if (!name) {
      farmNameInput.classList.add('is-error');
      const err = container.querySelector('#farm-name-error');
      err.querySelector('span').textContent = 'Farm name is required.';
      err.hidden = false;
      farmNameInput.focus();
      return;
    }

    createBtn.classList.add('is-loading');
    createBtn.disabled      = true;
    backFromCreate.disabled = true;

    try {
      console.log('[onboarding] Step 1: calling createFarm');
      const farm = await createFarm({ name, location: location || null });
      console.log('[onboarding] Step 2: farm created', farm);

      console.log('[onboarding] Step 3: fetching memberships');
      const memberships = await getUserMemberships(appState.user.id);
      console.log('[onboarding] Step 4: memberships', memberships);

      setFarms(memberships);

      const newFarm = memberships.find(m => m.farm_id === farm.id);
      if (newFarm) {
        setCurrentFarm(newFarm.farm_id);
        console.log('[onboarding] Step 5: currentFarm set to', newFarm.farm_id);
      } else {
        console.warn('[onboarding] Step 5: no matching membership found, using farm.id directly');
        setCurrentFarm(farm.id);
      }

      console.log('[onboarding] Step 6: loading alerts and notifications');
      try {
        await Promise.all([
          loadAlertsIntoState(),
          loadNotificationsIntoState(),
        ]);
      } catch (sideloadErr) {
        console.warn('[onboarding] Step 6: alerts/notifications failed (non-fatal)', sideloadErr);
      }

      console.log('[onboarding] Step 7: rendering shell');
      const shell = document.getElementById('app-shell');
      if (shell) shell.removeAttribute('aria-hidden');
      renderSidebar();
      renderTopbar();

      emit(EVENTS.FARMS_LOADED, { farms: memberships });
      showToast({ type: 'success', title: `${name} created`, message: 'Your farm is ready.' });

      console.log('[onboarding] Step 8: navigating to dashboard');
      navigate('/dashboard', { replace: true });

    } catch (err) {
      console.error('[onboarding] Farm creation failed:', err);
      createErrMsg.textContent = err?.message ?? 'Failed to create farm. Please try again.';
      createError.hidden       = false;
      createBtn.classList.remove('is-loading');
      createBtn.disabled        = false;
      backFromCreate.disabled   = false;
    }
  });

  goInviteBtn.addEventListener('click', () => {
    const val = inviteInput.value.trim();
    const errEl = container.querySelector('#invite-link-error');

    if (!val) {
      inviteInput.classList.add('is-error');
      errEl.querySelector('span').textContent = 'Paste your invite link here.';
      errEl.hidden = false;
      return;
    }

    let token = null;
    try {
      const url   = new URL(val);
      const parts = url.pathname.split('/invite/');
      token = parts[1]?.split('/')[0] ?? null;
    } catch {
      token = null;
    }

    if (!token) {
      inviteInput.classList.add('is-error');
      errEl.querySelector('span').textContent = 'That doesn\'t look like a valid invite link.';
      errEl.hidden = false;
      return;
    }

    navigate(`/invite/${token}`);
  });
}

function updateStepBar(container, activeStep) {
  container.querySelectorAll('[data-step-bar]').forEach(bar => {
    const n = Number(bar.dataset.stepBar);
    bar.style.background = n <= activeStep ? 'var(--accent)' : 'var(--border)';
  });
}

function firstName() {
  const name = appState.user?.full_name || '';
  return name.split(' ')[0] || 'there';
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;')
    .replace(/>/g, '&gt;').replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}
