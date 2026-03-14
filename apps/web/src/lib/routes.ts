// Centralized route definitions
// The (dashboard) folder is a route group — it does NOT appear in URLs.

export const ROUTES = {
  // Auth
  signIn: '/sign-in',
  signUp: '/sign-up',
  onboarding: '/onboarding',
  invite: (token: string) => `/invite/${token}`,

  // Dashboard
  dashboard: '/dashboard',

  // Cycles
  cycles: '/cycles',
  cyclesNew: '/cycles/new',
  cycle: (id: string) => `/cycles/${id}`,

  // Templates
  templates: '/templates',
  template: (id: string) => `/templates/${id}`,

  // Compare
  compare: '/compare',
  compareSnapshot: (id: string) => `/compare?snapshot=${id}`,

  // Analytics
  analytics: '/analytics',

  // Users
  users: '/users',

  // Settings
  settings: '/settings',

  // Public
  respond: (token: string) => `/respond/${token}`,
} as const
