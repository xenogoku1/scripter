import { createClient } from '@supabase/supabase-js'

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY)

/**
 * Google sign-in / sign-up (same flow for both).
 * Runs straight from the browser: no backend round trip, so it redirects instantly.
 * supabase-js reads the tokens when Google sends the user back to /dashboard.
 */
export const signInWithGoogle = () =>
  supabase.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo: `${window.location.origin}/dashboard` },
  })

/** One place that decides what name to show for a user. */
export const getDisplayName = (user) => {
  const m = user?.user_metadata || {}
  return (
    m.username ||
    m.full_name ||
    m.name ||
    m.preferred_username ||
    user?.email?.split('@')[0] ||
    'User'
  )
}

/**
 * Keep the token copies in localStorage in sync for api.js.
 * IMPORTANT: no router calls in here. This callback must never throw,
 * because supabase-js re-throws callback errors out of setSession().
 */
supabase.auth.onAuthStateChange((event, session) => {
  try {
    if (session) {
      localStorage.setItem('access_token', session.access_token)
      localStorage.setItem('refresh_token', session.refresh_token)
    } else if (event === 'SIGNED_OUT') {
      localStorage.removeItem('access_token')
      localStorage.removeItem('refresh_token')
      localStorage.removeItem('scripter_username')
    }
  } catch (e) {
    console.error('Auth state sync error:', e)
  }
})