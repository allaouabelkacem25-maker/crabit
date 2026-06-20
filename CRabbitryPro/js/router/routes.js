export const ROUTES = [
  {
    path:     '/',
    id:       'landing',
    guards:   [],
    shell:    false,
    import:   () => import('../pages/landing.js'),
  },
  {
    path:     '/login',
    id:       'login',
    guards:   ['guest'],
    shell:    false,
    import:   () => import('../pages/login.js'),
  },
  {
    path:     '/register',
    id:       'register',
    guards:   ['guest'],
    shell:    false,
    import:   () => import('../pages/register.js'),
  },
  {
    path:     '/forgot-password',
    id:       'forgot-password',
    guards:   ['guest'],
    shell:    false,
    import:   () => import('../pages/forgot-password.js'),
  },
  {
    path:     '/reset-password',
    id:       'reset-password',
    guards:   [],
    shell:    false,
    import:   () => import('../pages/reset-password.js'),
  },
  {
    path:     '/verify-email',
    id:       'verify-email',
    guards:   [],
    shell:    false,
    import:   () => import('../pages/verify-email.js'),
  },
  {
    path:     '/invite/:token',
    id:       'invite',
    guards:   [],
    shell:    false,
    import:   () => import('../pages/invite.js'),
  },
  {
    path:     '/onboarding',
    id:       'onboarding',
    guards:   ['auth'],
    shell:    false,
    import:   () => import('../pages/onboarding.js'),
  },
  {
    path:     '/dashboard',
    id:       'dashboard',
    guards:   ['auth', 'farm'],
    shell:    true,
    import:   () => import('../pages/dashboard.js'),
  },
  {
    path:     '/rabbits',
    id:       'rabbits',
    guards:   ['auth', 'farm'],
    shell:    true,
    import:   () => import('../pages/rabbits.js'),
  },
  {
    path:     '/rabbits/:id',
    id:       'rabbit-profile',
    guards:   ['auth', 'farm'],
    shell:    true,
    import:   () => import('../pages/rabbit-profile.js'),
  },
  {
    path:     '/breeding',
    id:       'breeding',
    guards:   ['auth', 'farm'],
    shell:    true,
    import:   () => import('../pages/breeding.js'),
  },
  {
    path:     '/health',
    id:       'health',
    guards:   ['auth', 'farm'],
    shell:    true,
    import:   () => import('../pages/health.js'),
  },
  {
    path:     '/feeding',
    id:       'feeding',
    guards:   ['auth', 'farm'],
    shell:    true,
    import:   () => import('../pages/feeding.js'),
  },
  {
    path:     '/finance',
    id:       'finance',
    guards:   ['auth', 'farm', 'owner'],
    shell:    true,
    import:   () => import('../pages/finance.js'),
  },
  {
    path:     '/alerts',
    id:       'alerts',
    guards:   ['auth', 'farm'],
    shell:    true,
    import:   () => import('../pages/alerts.js'),
  },
  {
    path:     '/reports',
    id:       'reports',
    guards:   ['auth', 'farm'],
    shell:    true,
    import:   () => import('../pages/reports.js'),
  },
  {
    path:     '/settings/farm',
    id:       'settings-farm',
    guards:   ['auth', 'farm', 'owner'],
    shell:    true,
    import:   () => import('../pages/settings-farm.js'),
  },
  {
    path:     '/settings/account',
    id:       'settings-account',
    guards:   ['auth', 'farm'],
    shell:    true,
    import:   () => import('../pages/settings-account.js'),
  },
  {
    path:     '/admin',
    id:       'admin',
    guards:   ['auth', 'superAdmin'],
    shell:    true,
    import:   () => import('../pages/admin.js'),
  },
];

export function findRoute(pathname) {
  for (const route of ROUTES) {
    const match = matchPath(route.path, pathname);
    if (match) return { route, params: match };
  }
  return null;
}

function matchPath(pattern, pathname) {
  const patternParts  = pattern.split('/').filter(Boolean);
  const pathnameParts = pathname.split('/').filter(Boolean);

  if (patternParts.length !== pathnameParts.length) return null;

  const params = {};

  for (let i = 0; i < patternParts.length; i++) {
    const seg = patternParts[i];
    if (seg.startsWith(':')) {
      params[seg.slice(1)] = decodeURIComponent(pathnameParts[i]);
    } else if (seg !== pathnameParts[i]) {
      return null;
    }
  }

  return params;
}
