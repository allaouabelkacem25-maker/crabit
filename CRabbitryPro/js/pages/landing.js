import { navigate } from '../router/router.js';

export default function render(container) {
  container.innerHTML = buildHTML();
  wireEvents(container);
}

function buildHTML() {
  return `
    <div class="landing-layout">

      <header class="landing-nav">
        <div style="display:flex;align-items:center;gap:var(--space-3);">
          <div style="width:28px;height:28px;background:var(--accent);border-radius:var(--radius-sm);display:flex;align-items:center;justify-content:center;" aria-hidden="true">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#0F1117" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
              <path d="M12 2a7 7 0 0 1 7 7c0 4-3 6-3 9H8c0-3-3-5-3-9a7 7 0 0 1 7-7z"/>
              <path d="M8 18h8"/><path d="M10 22h4"/>
            </svg>
          </div>
          <span style="font-size:var(--text-sm);font-weight:var(--weight-bold);letter-spacing:var(--tracking-snug);color:var(--text-primary);">RabbitryPro</span>
        </div>
        <div style="display:flex;align-items:center;gap:var(--space-3);">
          <a href="/login" data-link class="btn btn--ghost btn--sm">Sign in</a>
          <a href="/register" data-link class="btn btn--primary btn--sm">Get started</a>
        </div>
      </header>

      <section style="
        flex:1;
        display:grid;
        grid-template-columns:1fr;
        align-items:center;
        padding:var(--space-24) var(--space-6) var(--space-16);
        max-width:var(--content-max);
        margin-inline:auto;
        width:100%;
        gap:var(--space-16);
      ">
        <div style="max-width:720px;">
          <div style="display:inline-flex;align-items:center;gap:var(--space-2);background:var(--accent-subtle);border:1px solid rgba(var(--accent-rgb),0.2);border-radius:var(--radius-pill);padding:var(--space-1) var(--space-3);margin-bottom:var(--space-6);">
            <span style="width:6px;height:6px;background:var(--accent);border-radius:50%;"></span>
            <span style="font-size:var(--text-xs);font-weight:var(--weight-medium);color:var(--accent);letter-spacing:var(--tracking-wide);text-transform:uppercase;">Now in early access</span>
          </div>

          <h1 style="font-size:clamp(2.2rem,5vw,3.8rem);font-weight:var(--weight-bold);line-height:1.08;letter-spacing:-0.04em;color:var(--text-primary);margin-bottom:var(--space-6);">
            Manage your rabbit farm<br>
            <span style="color:var(--accent);">with precision.</span>
          </h1>

          <p style="font-size:var(--text-md);color:var(--text-secondary);line-height:var(--leading-normal);max-width:520px;margin-bottom:var(--space-8);">
            Track every rabbit, every breeding, every health event — from a single dashboard built for how farms actually work.
          </p>

          <div style="display:flex;align-items:center;gap:var(--space-3);flex-wrap:wrap;">
            <a href="/register" data-link class="btn btn--primary btn--lg">
              Start for free
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M5 12h14"/><path d="m12 5 7 7-7 7"/>
              </svg>
            </a>
            <a href="/login" data-link class="btn btn--secondary btn--lg">Sign in</a>
          </div>

          <div style="display:flex;align-items:center;gap:var(--space-6);margin-top:var(--space-8);">
            ${[
              ['No credit card', 'check-circle'],
              ['Free to start',  'check-circle'],
              ['Cancel anytime', 'check-circle'],
            ].map(([label, icon]) => `
              <div style="display:flex;align-items:center;gap:var(--space-2);">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="var(--accent)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/>
                </svg>
                <span style="font-size:var(--text-xs);color:var(--text-tertiary);">${label}</span>
              </div>
            `).join('')}
          </div>
        </div>
      </section>

      <section style="background:var(--bg-elevated);border-top:1px solid var(--border);border-bottom:1px solid var(--border);padding:var(--space-16) var(--space-6);">
        <div style="max-width:var(--content-max);margin-inline:auto;">
          <p style="font-size:var(--text-xs);font-weight:var(--weight-semi);letter-spacing:var(--tracking-wider);text-transform:uppercase;color:var(--text-disabled);text-align:center;margin-bottom:var(--space-12);">Everything your farm needs</p>
          <div class="grid-3" style="gap:var(--space-6);">
            ${FEATURES.map(f => buildFeatureCard(f)).join('')}
          </div>
        </div>
      </section>

      <section style="padding:var(--space-16) var(--space-6);">
        <div style="max-width:var(--content-max);margin-inline:auto;">
          <div class="stats-grid" style="gap:var(--space-6);">
            ${STATS.map(s => `
              <div style="text-align:center;padding:var(--space-6);">
                <p style="font-size:clamp(2rem,4vw,3rem);font-weight:var(--weight-bold);letter-spacing:var(--tracking-tight);color:var(--accent);line-height:1;">${s.value}</p>
                <p style="font-size:var(--text-sm);color:var(--text-tertiary);margin-top:var(--space-2);">${s.label}</p>
              </div>
            `).join('')}
          </div>
        </div>
      </section>

      <section style="background:var(--bg-elevated);border-top:1px solid var(--border);padding:var(--space-16) var(--space-6);">
        <div style="max-width:var(--content-max);margin-inline:auto;">
          <h2 style="font-size:clamp(1.4rem,3vw,2rem);font-weight:var(--weight-bold);letter-spacing:var(--tracking-tight);color:var(--text-primary);margin-bottom:var(--space-4);max-width:500px;">Built for how farms actually work</h2>
          <p style="color:var(--text-secondary);font-size:var(--text-base);margin-bottom:var(--space-12);max-width:480px;">From a single backyard operation to a multi-worker commercial rabbitry — RabbitryPro scales with you.</p>

          <div class="grid-2" style="gap:var(--space-6);">
            ${WORKFLOW_ITEMS.map(w => `
              <div style="display:flex;align-items:flex-start;gap:var(--space-4);">
                <div style="width:36px;height:36px;background:var(--accent-subtle);border-radius:var(--radius-md);display:flex;align-items:center;justify-content:center;flex-shrink:0;margin-top:2px;">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--accent)" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    ${w.icon}
                  </svg>
                </div>
                <div>
                  <p style="font-size:var(--text-sm);font-weight:var(--weight-semi);color:var(--text-primary);margin-bottom:var(--space-1);">${w.title}</p>
                  <p style="font-size:var(--text-sm);color:var(--text-tertiary);line-height:var(--leading-normal);max-width:none;">${w.body}</p>
                </div>
              </div>
            `).join('')}
          </div>
        </div>
      </section>

      <section style="padding:var(--space-16) var(--space-6);">
        <div style="max-width:560px;margin-inline:auto;text-align:center;">
          <h2 style="font-size:clamp(1.4rem,3vw,2rem);font-weight:var(--weight-bold);letter-spacing:var(--tracking-tight);color:var(--text-primary);margin-bottom:var(--space-4);">Ready to run a tighter farm?</h2>
          <p style="color:var(--text-secondary);font-size:var(--text-base);margin-bottom:var(--space-8);">Join rabbit farmers who've stopped tracking everything in spreadsheets.</p>
          <a href="/register" data-link class="btn btn--primary btn--lg" style="width:100%;max-width:280px;justify-content:center;">
            Create your free account
          </a>
        </div>
      </section>

      <footer style="border-top:1px solid var(--border);padding:var(--space-6);display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:var(--space-4);">
        <div style="display:flex;align-items:center;gap:var(--space-2);">
          <div style="width:20px;height:20px;background:var(--accent);border-radius:4px;display:flex;align-items:center;justify-content:center;" aria-hidden="true">
            <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="#0F1117" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
              <path d="M12 2a7 7 0 0 1 7 7c0 4-3 6-3 9H8c0-3-3-5-3-9a7 7 0 0 1 7-7z"/>
            </svg>
          </div>
          <span style="font-size:var(--text-xs);color:var(--text-tertiary);">© ${new Date().getFullYear()} RabbitryPro</span>
        </div>
        <p style="font-size:var(--text-xs);color:var(--text-disabled);">Built for rabbit farmers, by rabbit farmers.</p>
      </footer>

    </div>
  `;
}

const FEATURES = [
  {
    icon: '<path d="M20 8.84a10.56 10.56 0 0 0-2.09-5.02 1 1 0 0 0-1.66.17c-.2.42-.26.9-.17 1.37-.84-.22-1.64-.5-2.42-.83A14.9 14.9 0 0 0 12 4a14.9 14.9 0 0 0-2.66.53c-.78.33-1.58.61-2.42.83.09-.48.03-.95-.17-1.37a1 1 0 0 0-1.66-.17A10.56 10.56 0 0 0 3 8.84a7.5 7.5 0 0 0-.08 1c0 4.42 4.03 8 9 8h.17A7.5 7.5 0 0 0 21 9.84a7.5 7.5 0 0 0-.08-1h.08z"/>',
    title: 'Full rabbit registry',
    body:  'Track every rabbit with breed, gender, age, weight, lineage, and a scannable QR tag you can attach to any cage.',
  },
  {
    icon: '<circle cx="18" cy="18" r="3"/><circle cx="6" cy="6" r="3"/><path d="M6 21V9a9 9 0 0 0 9 9"/>',
    title: 'Breeding calendar',
    body:  'Schedule pairings, track expected kindling dates, and record litter outcomes in one place. Never miss a due date.',
  },
  {
    icon: '<path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/><path d="M3.22 12H9.5l1.5-3 2 4.5 1.5-3H21"/>',
    title: 'Health tracking',
    body:  'Log vaccinations, treatments, and illnesses per rabbit. Get alerts when checkups are due so nothing falls through the cracks.',
  },
  {
    icon: '<path d="M2 22 16 8"/><path d="M3.47 12.53 5 11l1.53 1.53a3.5 3.5 0 0 1 0 4.94L5 19l-1.53-1.53a3.5 3.5 0 0 1 0-4.94z"/><path d="M7.47 8.53 9 7l1.53 1.53a3.5 3.5 0 0 1 0 4.94L9 15l-1.53-1.53a3.5 3.5 0 0 1 0-4.94z"/>',
    title: 'Feed management',
    body:  'Log daily feedings per rabbit or farm-wide, track consumption by feed type, and see usage trends over time.',
  },
  {
    icon: '<circle cx="12" cy="12" r="10"/><path d="M16 8h-6a2 2 0 1 0 0 4h4a2 2 0 1 1 0 4H8"/><path d="M12 18V6"/>',
    title: 'Finance & profit',
    body:  'Track income from sales and expenses like feed, medication, and equipment. See your monthly profit at a glance.',
  },
  {
    icon: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
    title: 'Team & workers',
    body:  'Invite workers with role-based permissions. Control exactly what each person can view, log, or edit across your farm.',
  },
];

const STATS = [
  { value: '∞',   label: 'Rabbits per farm' },
  { value: '3',   label: 'Role levels' },
  { value: '100%', label: 'Data isolated per farm' },
  { value: '0',   label: 'Spreadsheets needed' },
];

const WORKFLOW_ITEMS = [
  {
    title: 'Start in under 5 minutes',
    body:  'Create your farm, add your first rabbit, and you\'re tracking. No training, no onboarding call.',
    icon:  '<circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>',
  },
  {
    title: 'Works offline',
    body:  'Log health events and feedings even without internet. Changes sync automatically when you reconnect.',
    icon:  '<line x1="1" x2="23" y1="1" y2="23"/><path d="M16.72 11.06A10.94 10.94 0 0 1 19 12.55"/><path d="M5 12.55a10.94 10.94 0 0 1 5.17-2.39"/><path d="M10.71 5.05A16 16 0 0 1 22.56 9"/><path d="M1.42 9a15.91 15.91 0 0 1 4.7-2.88"/><path d="M8.53 16.11a6 6 0 0 1 6.95 0"/><line x1="12" x2="12.01" y1="20" y2="20"/>',
  },
  {
    title: 'QR tags for every rabbit',
    body:  'Generate a scannable QR code for each rabbit. Print and attach to the cage — scan to pull up the full profile instantly.',
    icon:  '<rect width="5" height="5" x="3" y="3" rx="1"/><rect width="5" height="5" x="16" y="3" rx="1"/><rect width="5" height="5" x="3" y="16" rx="1"/><path d="M21 16h-3a2 2 0 0 0-2 2v3"/><path d="M21 21v.01"/><path d="M12 7v3a2 2 0 0 1-2 2H7"/><path d="M3 12h.01"/><path d="M12 3h.01"/><path d="M12 16v.01"/><path d="M16 12h1"/><path d="M21 12v.01"/><path d="M12 21v-1"/>',
  },
  {
    title: 'Alerts that actually matter',
    body:  'Get notified when a checkup is due, kindling is approaching, or a health log needs attention. No noise, just signal.',
    icon:  '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>',
  },
];

function buildFeatureCard(f) {
  return `
    <div class="card" style="gap:var(--space-4);display:flex;flex-direction:column;">
      <div style="width:36px;height:36px;background:var(--accent-subtle);border-radius:var(--radius-md);display:flex;align-items:center;justify-content:center;flex-shrink:0;">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--accent)" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          ${f.icon}
        </svg>
      </div>
      <div>
        <p style="font-size:var(--text-sm);font-weight:var(--weight-semi);color:var(--text-primary);margin-bottom:var(--space-2);">${f.title}</p>
        <p style="font-size:var(--text-sm);color:var(--text-tertiary);line-height:var(--leading-normal);max-width:none;">${f.body}</p>
      </div>
    </div>
  `;
}

function wireEvents(container) {
  container.querySelectorAll('[data-link]').forEach(el => {
    el.addEventListener('click', (e) => {
      e.preventDefault();
      const href = el.getAttribute('href');
      if (href) navigate(href);
    });
  });
}
