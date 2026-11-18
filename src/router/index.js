import { createRouter, createWebHistory } from 'vue-router'
import { supabase } from '../services/supabase'

import LandingView from '../views/LandingView.vue'
import LoginView from '../views/LoginView.vue'
import RegisterView from '../views/RegisterView.vue'
import DashboardView from '../views/DashboardView.vue'

const routes = [
  { path: '/', name: 'landing', component: LandingView },
  { path: '/login', name: 'login', component: LoginView },
  { path: '/register', name: 'register', component: RegisterView },
  { path: '/dashboard', name: 'dashboard', component: DashboardView, meta: { requiresAuth: true } },
  {
    path: '/reset-password',
    name: 'reset-password',
    component: () => import('../views/ResetPasswordView.vue'),
  },
]

const router = createRouter({
  history: createWebHistory(),
  routes,
})

// Ask Supabase whether there is a real session.
// getSession() waits until supabase-js has finished reading the Google redirect
// (tokens in the URL), so coming back from Google no longer bounces to /login.
router.beforeEach(async (to) => {
  if (!to.meta.requiresAuth) return true

  const { data } = await supabase.auth.getSession()
  if (!data.session) return { name: 'login' }

  // supabase-js already saved the session and wiped the tokens from the address bar,
  // but the router would write the ORIGINAL url (with the tokens) straight back.
  // Redirect to the clean url so tokens never stay in the address bar or history.
  if (to.hash.includes('access_token') || 'code' in to.query) {
    const { code, ...query } = to.query
    return { path: to.path, query, hash: '', replace: true }
  }

  return true
})

export default router