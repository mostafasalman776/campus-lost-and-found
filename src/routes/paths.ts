export const ROUTES = {
  home: '/',
  chat: '/chat',
  conversation: (id: string) => `/chat/${id}`,
  settings: '/settings',
  claims: '/claims',
  login: '/login',
  register: '/register',
  forgotPassword: '/forgot-password',
  resetPassword: '/reset-password',
  authCallback: '/auth/callback',
} as const
