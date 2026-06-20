export async function generateQRCode(rabbitId, { size = 200, color = '#4ADE80', bg = '#1A1D27' } = {}) {
  const QRCode = await importQRCode();
  const url    = `${window.location.origin}/rabbits/${rabbitId}`;

  return new Promise((resolve, reject) => {
    QRCode.toDataURL(
      url,
      {
        width:            size,
        margin:           2,
        color: {
          dark:  color,
          light: bg,
        },
        errorCorrectionLevel: 'M',
      },
      (err, dataUrl) => {
        if (err) { reject(err); return; }
        resolve({ dataUrl, url });
      }
    );
  });
}

export async function renderQRCode(canvas, rabbitId, { size = 200, color = '#4ADE80', bg = '#1A1D27' } = {}) {
  const QRCode = await importQRCode();
  const url    = `${window.location.origin}/rabbits/${rabbitId}`;

  await QRCode.toCanvas(canvas, url, {
    width:  size,
    margin: 2,
    color: {
      dark:  color,
      light: bg,
    },
    errorCorrectionLevel: 'M',
  });

  return url;
}

export function buildQRCard(dataUrl, rabbit) {
  return `
    <div style="display:flex;flex-direction:column;align-items:center;gap:var(--space-4);padding:var(--space-6);background:var(--bg-elevated);border:1px solid var(--border);border-radius:var(--radius-lg);">
      <img
        src="${escapeAttr(dataUrl)}"
        alt="QR code for ${escapeAttr(rabbit.name)}"
        width="200"
        height="200"
        style="border-radius:var(--radius-md);image-rendering:pixelated;"
      />
      <div style="text-align:center;">
        <p class="text-base font-semi text-primary">${escapeHtml(rabbit.name)}</p>
        ${rabbit.breed ? `<p class="text-sm text-tertiary">${escapeHtml(rabbit.breed)}</p>` : ''}
        <p class="text-xs text-disabled font-mono" style="margin-top:var(--space-2);">${escapeHtml(rabbit.id.slice(0, 8).toUpperCase())}</p>
      </div>
      <button class="btn btn--secondary btn--sm" id="qr-download-btn" data-rabbit-name="${escapeAttr(rabbit.name)}">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
          <polyline points="7 10 12 15 17 10"/>
          <line x1="12" x2="12" y1="15" y2="3"/>
        </svg>
        Download QR
      </button>
    </div>
  `;
}

export function wireQRDownload(container, dataUrl, rabbitName) {
  const btn = container.querySelector('#qr-download-btn');
  if (!btn) return;

  btn.addEventListener('click', () => {
    const link    = document.createElement('a');
    link.href     = dataUrl;
    link.download = `${rabbitName.toLowerCase().replace(/\s+/g, '-')}-qr.png`;
    link.click();
  });
}

async function importQRCode() {
  const mod = await import('qrcode');
  return mod.default ?? mod;
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;')
    .replace(/>/g, '&gt;').replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function escapeAttr(str) {
  return String(str ?? '').replace(/"/g, '&quot;');
}
