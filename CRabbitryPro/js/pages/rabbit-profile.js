import { getRabbit, updateRabbit, calculateAge } from '../services/rabbits.service.js';
import { getHealthLogs } from '../services/health.service.js';
import { getBreedings } from '../services/breedings.service.js';
import { generateQRCode, buildQRCard, wireQRDownload } from '../components/qrGenerator.js';
import { can, isOwner } from '../state/permissions.js';
import { showToast } from '../components/toast.js';
import { openModal, confirmModal } from '../components/modal.js';
import { showPageLoader, showErrorState } from '../components/loader.js';
import { navigate } from '../router/router.js';
import { updateTopbarBreadcrumb } from '../components/topbar.js';

export default async function render(container, params) {
  const { id } = params;
  updateTopbarBreadcrumb('rabbit-profile');
  showPageLoader(container);

  let rabbit;
  try {
    rabbit = await getRabbit(id);
  } catch {
    showErrorState(container, {
      message: 'Rabbit not found or you don\'t have access.',
      onRetry: () => navigate('/rabbits'),
    });
    return;
  }

  updateTopbarBreadcrumb('rabbit-profile', rabbit.name);

  const [healthRes, breedingRes] = await Promise.allSettled([
    getHealthLogs({ rabbitId: id, limit: 20 }),
    getBreedings({ rabbitId: id }),
  ]);

  const healthLogs = healthRes.status   === 'fulfilled' ? (healthRes.value ?? [])   : [];
  const breedings  = breedingRes.status === 'fulfilled' ? (breedingRes.value ?? []) : [];

  renderProfile(container, rabbit, healthLogs, breedings);
}

function renderProfile(container, rabbit, healthLogs, breedings) {
  const age      = calculateAge(rabbit.date_of_birth);
  const initials = rabbit.name.slice(0, 2).toUpperCase();
  const STATUS   = { active: 'accent', sold: 'neutral', deceased: 'danger', archived: 'neutral' };

  container.innerHTML = `
    <div class="page page-enter">
      <div class="page__header">
        <div class="page__header-left">
          <div style="display:flex;align-items:center;gap:var(--space-3);">
            <button class="btn btn--ghost btn--icon" id="back-btn" aria-label="Back to rabbits">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 18-6-6 6-6"/></svg>
            </button>
            <div>
              <div style="display:flex;align-items:center;gap:var(--space-2);margin-bottom:var(--space-1);">
                <h1 class="page__title">${escHtml(rabbit.name)}</h1>
                <span class="badge badge--${STATUS[rabbit.status] || 'neutral'}">${escHtml(rabbit.status)}</span>
              </div>
              <p class="page__subtitle">
                ${escHtml([rabbit.breed, rabbit.gender === 'male' ? 'Buck' : rabbit.gender === 'female' ? 'Doe' : null, age ? `${age} old` : null].filter(Boolean).join(' · '))}
              </p>
            </div>
          </div>
        </div>
        <div class="page__actions">
          ${can('rabbits', 'edit') ? `<button class="btn btn--secondary" id="edit-btn">Edit profile</button>` : ''}
          <button class="btn btn--ghost btn--icon" id="qr-btn" aria-label="Show QR code" title="QR code">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <rect width="5" height="5" x="3" y="3" rx="1"/><rect width="5" height="5" x="16" y="3" rx="1"/>
              <rect width="5" height="5" x="3" y="16" rx="1"/>
              <path d="M21 16h-3a2 2 0 0 0-2 2v3"/><path d="M21 21v.01"/><path d="M12 7v3a2 2 0 0 1-2 2H7"/>
              <path d="M3 12h.01"/><path d="M12 3h.01"/><path d="M12 16v.01"/><path d="M16 12h1"/>
              <path d="M21 12v.01"/><path d="M12 21v-1"/>
            </svg>
          </button>
        </div>
      </div>

      <div class="grid-7-5">
        <div style="display:flex;flex-direction:column;gap:var(--space-6);">

          <div class="card">
            <div class="card__header">
              <h2 class="card__title">Details</h2>
            </div>
            <div style="display:flex;align-items:flex-start;gap:var(--space-6);">
              <div style="flex-shrink:0;">
                ${rabbit.photo_url
                  ? `<img src="${esc(rabbit.photo_url)}" alt="${esc(rabbit.name)}" class="rabbit-avatar rabbit-avatar--xl" />`
                  : `<div class="rabbit-avatar rabbit-avatar--xl flex-center" style="background:var(--accent-subtle);font-size:var(--text-md);font-weight:var(--weight-bold);color:var(--accent);" aria-hidden="true">${escHtml(initials)}</div>`
                }
                ${can('rabbits', 'edit') ? `
                  <button class="btn btn--ghost btn--sm w-full mt-2" id="photo-btn" style="font-size:var(--text-xs);">
                    ${rabbit.photo_url ? 'Change photo' : 'Add photo'}
                  </button>
                  <input type="file" id="photo-input" accept="image/*" class="sr-only" aria-label="Upload rabbit photo" />
                ` : ''}
              </div>
              <div style="flex:1;display:grid;grid-template-columns:1fr 1fr;gap:var(--space-4);">
                ${buildDetailField('ID', rabbit.id.slice(0, 8).toUpperCase(), true)}
                ${buildDetailField('Breed', rabbit.breed)}
                ${buildDetailField('Gender', rabbit.gender === 'male' ? 'Buck' : rabbit.gender === 'female' ? 'Doe' : 'Unknown')}
                ${buildDetailField('Date of birth', formatDate(rabbit.date_of_birth))}
                ${buildDetailField('Age', age)}
                ${buildDetailField('Color', rabbit.color)}
                ${buildDetailField('Weight', rabbit.weight_kg ? `${rabbit.weight_kg} kg` : null)}
                ${buildDetailField('Added', formatDate(rabbit.created_at))}
              </div>
            </div>
            ${rabbit.notes ? `
              <div style="margin-top:var(--space-4);padding-top:var(--space-4);border-top:1px solid var(--border);">
                <p class="text-xs text-tertiary font-semi uppercase tracking-wide mb-2">Notes</p>
                <p class="text-sm text-secondary" style="line-height:var(--leading-normal);max-width:none;">${escHtml(rabbit.notes)}</p>
              </div>
            ` : ''}
          </div>

          <div class="card">
            <div class="card__header">
              <h2 class="card__title">Breeding history</h2>
              <a href="/breeding" data-link class="btn btn--ghost btn--sm text-tertiary">View all</a>
            </div>
            ${breedings.length === 0
              ? `<p class="text-sm text-tertiary">No breeding records for this rabbit.</p>`
              : `<div style="display:flex;flex-direction:column;gap:var(--space-3);">
                  ${breedings.slice(0, 5).map(b => buildBreedingItem(b, rabbit.id)).join('')}
                </div>`
            }
          </div>

        </div>

        <div>
          <div class="card">
            <div class="card__header">
              <h2 class="card__title">Health timeline</h2>
              <a href="/health" data-link class="btn btn--ghost btn--sm text-tertiary">View all</a>
            </div>
            ${healthLogs.length === 0
              ? `<p class="text-sm text-tertiary">No health records yet.</p>`
              : `<div style="display:flex;flex-direction:column;gap:0;position:relative;">
                  <div style="position:absolute;left:15px;top:0;bottom:0;width:1px;background:var(--border);z-index:0;" aria-hidden="true"></div>
                  ${healthLogs.slice(0, 10).map(buildHealthItem).join('')}
                </div>`
            }
          </div>
        </div>
      </div>
    </div>
  `;

  container.querySelector('#back-btn')?.addEventListener('click', () => navigate('/rabbits'));
  container.querySelector('#edit-btn')?.addEventListener('click', () => openEditModal(rabbit, container));
  container.querySelector('#qr-btn')?.addEventListener('click',  () => openQRModal(rabbit));

  const photoBtn   = container.querySelector('#photo-btn');
  const photoInput = container.querySelector('#photo-input');
  if (photoBtn && photoInput) {
    photoBtn.addEventListener('click', () => photoInput.click());
    photoInput.addEventListener('change', async () => {
      const file = photoInput.files?.[0];
      if (!file) return;
      photoBtn.textContent = 'Uploading…';
      photoBtn.disabled = true;
      try {
        const { uploadRabbitPhoto } = await import('../services/rabbits.service.js');
        const url = await uploadRabbitPhoto(rabbit.id, file);
        await updateRabbit(rabbit.id, { photoUrl: url });
        showToast({ type: 'success', title: 'Photo updated' });
        render(container, { id: rabbit.id });
      } catch (err) {
        showToast({ type: 'error', title: 'Upload failed', message: err?.message ?? 'Please try again.' });
        photoBtn.textContent = 'Add photo';
        photoBtn.disabled = false;
      }
    });
  }
}

function buildDetailField(label, value, mono = false) {
  return `
    <div>
      <p class="text-xs text-tertiary font-semi uppercase tracking-wide mb-1">${escHtml(label)}</p>
      <p class="text-sm ${mono ? 'font-mono text-accent' : 'text-primary'}">${escHtml(value || '—')}</p>
    </div>
  `;
}

function buildHealthItem(log) {
  const TYPE_COLOR = { vaccination: 'accent', illness: 'danger', treatment: 'warning', checkup: 'info', other: 'neutral' };
  const color = TYPE_COLOR[log.type] || 'neutral';

  return `
    <div style="display:flex;align-items:flex-start;gap:var(--space-3);padding:var(--space-3) 0;position:relative;z-index:1;">
      <div style="width:30px;height:30px;border-radius:50%;background:var(--${color}-subtle,var(--bg-overlay));border:2px solid var(--${color},var(--border));display:flex;align-items:center;justify-content:center;flex-shrink:0;background:var(--bg-elevated);">
        <div style="width:8px;height:8px;border-radius:50%;background:var(--${color === 'neutral' ? 'text-tertiary' : color});"></div>
      </div>
      <div style="flex:1;padding-top:4px;">
        <div style="display:flex;align-items:center;gap:var(--space-2);margin-bottom:var(--space-1);">
          <span class="badge badge--${color === 'neutral' ? 'neutral' : color}" style="font-size:10px;">${escHtml(log.type)}</span>
          <span class="text-xs text-tertiary">${formatDate(log.date)}</span>
        </div>
        ${log.description ? `<p class="text-sm text-secondary" style="line-height:var(--leading-snug);max-width:none;">${escHtml(log.description)}</p>` : ''}
        ${log.medication  ? `<p class="text-xs text-tertiary mt-1">Medication: ${escHtml(log.medication)}</p>` : ''}
        ${log.next_checkup_date ? `<p class="text-xs text-accent mt-1">Next checkup: ${formatDate(log.next_checkup_date)}</p>` : ''}
      </div>
    </div>
  `;
}

function buildBreedingItem(b, rabbitId) {
  const role   = b.buck_id === rabbitId ? 'Buck' : 'Doe';
  const partner = b.buck_id === rabbitId ? b.doe : b.buck;
  const STATUS = { scheduled: 'warning', confirmed: 'info', kindled: 'accent', failed: 'danger' };

  return `
    <div style="display:flex;align-items:flex-start;gap:var(--space-3);padding:var(--space-3);background:var(--bg-overlay);border-radius:var(--radius-md);">
      <div style="flex:1;min-width:0;">
        <div style="display:flex;align-items:center;gap:var(--space-2);margin-bottom:var(--space-1);">
          <span class="badge badge--${STATUS[b.status] || 'neutral'}">${escHtml(b.status)}</span>
          <span class="text-xs text-tertiary">${formatDate(b.bred_on)}</span>
        </div>
        <p class="text-sm text-primary">
          ${escHtml(role)} paired with <strong>${escHtml(partner?.name || 'Unknown')}</strong>
        </p>
        ${b.status === 'kindled' && b.litter_count != null
          ? `<p class="text-xs text-tertiary mt-1">${b.litter_count} kits · ${b.survived_count ?? 0} survived</p>`
          : b.expected_kindling
          ? `<p class="text-xs text-tertiary mt-1">Expected kindling: ${formatDate(b.expected_kindling)}</p>`
          : ''
        }
      </div>
    </div>
  `;
}

async function openQRModal(rabbit) {
  const { close } = openModal({
    title:    `${rabbit.name} — QR Code`,
    subtitle: 'Scan to open this rabbit\'s profile',
    size:     'sm',
  });

  const body = document.getElementById('modal-body');
  if (!body) return;

  body.innerHTML = `
    <div style="display:flex;flex-direction:column;align-items:center;gap:var(--space-4);padding:var(--space-2) 0;">
      <div id="qr-placeholder" style="width:200px;height:200px;background:var(--bg-overlay);border-radius:var(--radius-md);display:flex;align-items:center;justify-content:center;">
        <div class="app-loader__spinner" aria-hidden="true"></div>
      </div>
      <div style="text-align:center;">
        <p class="text-base font-semi text-primary">${escHtml(rabbit.name)}</p>
        ${rabbit.breed ? `<p class="text-sm text-tertiary">${escHtml(rabbit.breed)}</p>` : ''}
        <p class="text-xs text-disabled font-mono mt-2">${escHtml(rabbit.id.slice(0, 8).toUpperCase())}</p>
      </div>
      <button class="btn btn--secondary btn--sm" id="qr-dl-btn" disabled>Download QR</button>
    </div>
  `;

  try {
    const { dataUrl } = await generateQRCode(rabbit.id);
    const placeholder = document.getElementById('qr-placeholder');
    if (placeholder) {
      placeholder.innerHTML = `<img src="${dataUrl}" alt="QR code for ${esc(rabbit.name)}" width="200" height="200" style="border-radius:var(--radius-md);image-rendering:pixelated;" />`;
    }
    const dlBtn = document.getElementById('qr-dl-btn');
    if (dlBtn) {
      dlBtn.disabled = false;
      dlBtn.addEventListener('click', () => {
        const a = document.createElement('a');
        a.href     = dataUrl;
        a.download = `${rabbit.name.toLowerCase().replace(/\s+/g, '-')}-qr.png`;
        a.click();
      });
    }
  } catch {
    showToast({ type: 'error', title: 'QR generation failed', message: 'Could not generate QR code.' });
    close();
  }
}

function openEditModal(rabbit, container) {
  const body = `
    <div style="display:flex;flex-direction:column;gap:var(--space-4);">
      <div class="form-row">
        <div class="form-group">
          <label for="e-name">Name</label>
          <input type="text" id="e-name" class="input" value="${esc(rabbit.name)}" maxlength="60" />
        </div>
        <div class="form-group">
          <label for="e-breed">Breed</label>
          <input type="text" id="e-breed" class="input" value="${esc(rabbit.breed || '')}" />
        </div>
      </div>
      <div class="form-row">
        <div class="form-group">
          <label for="e-gender">Gender</label>
          <select id="e-gender" class="select">
            <option value="unknown" ${rabbit.gender === 'unknown' ? 'selected' : ''}>Unknown</option>
            <option value="male"    ${rabbit.gender === 'male'    ? 'selected' : ''}>Buck (male)</option>
            <option value="female"  ${rabbit.gender === 'female'  ? 'selected' : ''}>Doe (female)</option>
          </select>
        </div>
        <div class="form-group">
          <label for="e-dob">Date of birth</label>
          <input type="date" id="e-dob" class="input" value="${esc(rabbit.date_of_birth || '')}" max="${new Date().toISOString().split('T')[0]}" />
        </div>
      </div>
      <div class="form-row">
        <div class="form-group">
          <label for="e-color">Color</label>
          <input type="text" id="e-color" class="input" value="${esc(rabbit.color || '')}" />
        </div>
        <div class="form-group">
          <label for="e-weight">Weight (kg)</label>
          <input type="number" id="e-weight" class="input" value="${esc(String(rabbit.weight_kg ?? ''))}" min="0" max="20" step="0.01" />
        </div>
      </div>
      <div class="form-group">
        <label for="e-status">Status</label>
        <select id="e-status" class="select">
          <option value="active"   ${rabbit.status === 'active'   ? 'selected' : ''}>Active</option>
          <option value="sold"     ${rabbit.status === 'sold'     ? 'selected' : ''}>Sold</option>
          <option value="deceased" ${rabbit.status === 'deceased' ? 'selected' : ''}>Deceased</option>
          <option value="archived" ${rabbit.status === 'archived' ? 'selected' : ''}>Archived</option>
        </select>
      </div>
      <div class="form-group">
        <label for="e-notes">Notes</label>
        <textarea id="e-notes" class="input input--textarea" rows="3">${escHtml(rabbit.notes || '')}</textarea>
      </div>
    </div>
  `;

  const footer = `
    <button class="btn btn--ghost" id="e-cancel">Cancel</button>
    <button class="btn btn--primary" id="e-save">Save changes</button>
  `;

  const { close } = openModal({ title: 'Edit rabbit', body, footer });
  document.getElementById('e-cancel')?.addEventListener('click', close);

  document.getElementById('e-save')?.addEventListener('click', async () => {
    const saveBtn = document.getElementById('e-save');
    saveBtn.classList.add('is-loading');
    saveBtn.disabled = true;

    try {
      await updateRabbit(rabbit.id, {
        name:        document.getElementById('e-name').value.trim()    || rabbit.name,
        breed:       document.getElementById('e-breed').value.trim()   || null,
        gender:      document.getElementById('e-gender').value,
        dateOfBirth: document.getElementById('e-dob').value            || null,
        color:       document.getElementById('e-color').value.trim()   || null,
        weightKg:    parseFloat(document.getElementById('e-weight').value) || null,
        status:      document.getElementById('e-status').value,
        notes:       document.getElementById('e-notes').value.trim()   || null,
      });
      close();
      showToast({ type: 'success', title: 'Rabbit updated' });
      render(container, { id: rabbit.id });
    } catch (err) {
      saveBtn.classList.remove('is-loading');
      saveBtn.disabled = false;
      showToast({ type: 'error', title: 'Update failed', message: err?.message ?? 'Please try again.' });
    }
  });
}

function formatDate(d) {
  if (!d) return '—';
  return new Date(d).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
}

function escHtml(s) { return String(s ?? '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#039;'); }
function esc(s)     { return String(s ?? '').replace(/"/g, '&quot;'); }
