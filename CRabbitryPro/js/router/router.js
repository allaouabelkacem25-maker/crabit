import { findRoute } from './routes.js';
import { runGuards } from './guards.js';
import { appState } from '../state/appState.js';

const main        = () => document.getElementById('main-content');
const appShell    = () => document.getElementById('app-shell');
const appLoader   = () => document.getElementById('app-loader');

let currentRouteId  = null;
let isNavigating    = false;

export async function navigate(path, { replace = false } = {}) {
  if (isNavigating) return;
  const url = typeof path === 'string' ? path : path.toString();

  if (replace) {
    window.history.replaceState({}, '', url);
  } else {
    window.history.pushState({}, '', url);
  }

  await render(url);
}

export async function redirect(path) {
  return navigate(path, { replace: true });
}

export function getCurrentRouteId() {
  return currentRouteId;
}

export async function initRouter() {
  window.addEventListener('popstate', () => {
    render(window.location.pathname);
  });

  document.addEventListener('click', (e) => {
    const anchor = e.target.closest('a[data-link]');
    if (!anchor) return;
    const href = anchor.getAttribute('href');
    if (!href || href.startsWith('http') || href.startsWith('mailto')) return;
    e.preventDefault();
    navigate(href);
  });

  await render(window.location.pathname);
}

async function render(pathname) {
  if (isNavigating) return;
  isNavigating = true;

  try {
    const match = findRoute(pathname);

    if (!match) {
      await renderNotFound();
      return;
    }

    const { route, params } = match;

    if (!appState.isInitialized) {
      await waitForInit();
    }

    const guardResult = await runGuards(route.guards);
    if (guardResult?.redirect) {
      isNavigating = false;
      await redirect(guardResult.redirect);
      return;
    }

    setShellVisibility(route.shell);

    const mod = await route.import();
    const renderFn = mod.default ?? mod.render;

    if (typeof renderFn !== 'function') {
      console.error(`[router] Page module for "${route.id}" has no default export or render function.`);
      return;
    }

    const container = main();
    container.innerHTML = '';
    container.classList.remove('page-enter');

    await renderFn(container, params);

    void container.offsetWidth;
    container.classList.add('page-enter');

    currentRouteId = route.id;
    updateActiveNavItem(route.id);
    scrollToTop();

  } catch (err) {
    console.error('[router] Render error:', err);
    await renderError();
  } finally {
    isNavigating = false;
    hideAppLoader();
  }
}

function setShellVisibility(show) {
  const shell = appShell();
  if (!shell) return;
  if (show) {
    shell.removeAttribute('aria-hidden');
    shell.style.display = '';
    document.getElementById('main-content').style.marginLeft = '';
  } else {
    shell.setAttribute('aria-hidden', 'true');
    shell.style.display = 'none';
    document.getElementById('main-content').style.marginLeft = '0';
  }
}

function updateActiveNavItem(routeId) {
  document.querySelectorAll('.sidebar__nav-item').forEach(el => {
    el.classList.toggle('is-active', el.dataset.route === routeId);
  });
}

function scrollToTop() {
  window.scrollTo({ top: 0, behavior: 'instant' });
}

function hideAppLoader() {
  const loader = appLoader();
  if (!loader || loader.classList.contains('is-hidden')) return;
  loader.classList.add('is-hidden');
  setTimeout(() => {
    loader.setAttribute('hidden', '');
  }, 220);
}

function waitForInit() {
  return new Promise(resolve => {
    if (appState.isInitialized) {
      resolve();
      return;
    }
    const interval = setInterval(() => {
      if (appState.isInitialized) {
        clearInterval(interval);
        resolve();
      }
    }, 20);
  });
}

async function renderNotFound() {
  setShellVisibility(false);
  const container = main();
  container.innerHTML = `
    <div class="auth-layout">
      <div style="text-align:center; display:flex; flex-direction:column; align-items:center; gap:var(--space-4);">
        <p class="text-tertiary font-mono text-sm">404</p>
        <h1 class="text-lg font-semi text-primary">Page not found</h1>
        <p class="text-secondary text-sm">The page you're looking for doesn't exist or has been moved.</p>
        <a href="/dashboard" data-link class="btn btn--secondary mt-4">Back to dashboard</a>
      </div>
    </div>
  `;
}

async function renderError() {
  setShellVisibility(false);
  const container = main();
  container.innerHTML = `
    <div class="auth-layout">
      <div style="text-align:center; display:flex; flex-direction:column; align-items:center; gap:var(--space-4);">
        <p class="text-tertiary font-mono text-sm">Error</p>
        <h1 class="text-lg font-semi text-primary">Something went wrong</h1>
        <p class="text-secondary text-sm">An unexpected error occurred. Try reloading the page.</p>
        <button class="btn btn--secondary mt-4" onclick="window.location.reload()">Reload</button>
      </div>
    </div>
  `;
}
