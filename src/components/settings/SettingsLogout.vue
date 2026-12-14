<script setup>
import { ref, onBeforeUnmount } from 'vue'
import { useRouter } from 'vue-router'
import { supabase } from '@/services/supabase'

const emit = defineEmits(['logged-out'])

const router = useRouter()
const isConfirmOpen = ref(false)
const isLoggingOut = ref(false)
const errorMessage = ref('')

function openConfirm() {
  errorMessage.value = ''
  isConfirmOpen.value = true
}

function closeConfirm() {
  if (isLoggingOut.value) return
  isConfirmOpen.value = false
}

function clearAuthStorage() {
  try {
    localStorage.removeItem('access_token')
    localStorage.removeItem('refresh_token')
    localStorage.removeItem('scripter_username')
  } catch (err) {
    console.error('Failed to clear auth keys from localStorage:', err)
  }
}

async function handleLogout() {
  isLoggingOut.value = true
  errorMessage.value = ''

  try {
    const { error } = await supabase.auth.signOut()
    if (error) {
      throw error
    }

    clearAuthStorage()
    isConfirmOpen.value = false
    emit('logged-out')

    await router.replace({ name: 'login' })
  } catch (err) {
    errorMessage.value = err?.message || 'Could not log out. Please try again.'
  } finally {
    isLoggingOut.value = false
  }
}

function handleKeydown(e) {
  if (e.key === 'Escape' && isConfirmOpen.value) {
    closeConfirm()
  }
}

window.addEventListener('keydown', handleKeydown)
onBeforeUnmount(() => {
  window.removeEventListener('keydown', handleKeydown)
})
</script>

<template>
  <section
    aria-labelledby="settings-logout-heading"
    class="rounded-3xl bg-darkBgMid/75 border border-lightBlue/15 backdrop-blur-md p-5 sm:p-7 md:p-8 shadow-xl"
  >
    <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
      <div class="space-y-1 min-w-0">
        <p class="text-[11px] font-mono uppercase tracking-widest text-neonLime">
          Session
        </p>
        <h2
          id="settings-logout-heading"
          class="text-xl sm:text-2xl font-extrabold tracking-tight text-lightBlue"
        >
          Log Out
        </h2>
        <p class="text-xs sm:text-sm text-lightBlue/65 leading-relaxed">
          Sign out of your Scripter session on this device. Works for both email and Google sign-in.
        </p>
      </div>

      <button
        type="button"
        @click="openConfirm"
        class="w-full sm:w-auto px-5 py-2.5 sm:py-2 rounded-full text-xs font-bold bg-red-500/15 hover:bg-red-500/25 text-red-300 border border-red-400/35 transition-colors cursor-pointer shrink-0"
      >
        Log Out
      </button>
    </div>

    <p
      v-if="errorMessage"
      role="alert"
      class="mt-3 text-xs font-mono text-red-400"
    >
      {{ errorMessage }}
    </p>

    <Teleport to="body">
      <div
        v-if="isConfirmOpen"
        @click.self="closeConfirm"
        role="dialog"
        aria-modal="true"
        aria-labelledby="logout-modal-title"
        class="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
      >
        <div class="w-full max-w-sm rounded-3xl bg-darkBgMid border border-lightBlue/20 p-5 sm:p-6 shadow-2xl space-y-5">
          <div class="space-y-1.5">
            <h3 id="logout-modal-title" class="text-base sm:text-lg font-bold text-lightBlue">
              Are you sure you want to log out?
            </h3>
            <p class="text-xs text-lightBlue/70 leading-relaxed">
              This will end your current session and remove your saved access token from this browser.
            </p>
          </div>

          <div class="flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5 pt-1">
            <button
              type="button"
              @click="closeConfirm"
              :disabled="isLoggingOut"
              class="w-full sm:w-auto px-4 py-2.5 sm:py-2 rounded-2xl text-xs font-semibold text-lightBlue/80 hover:text-lightBlue bg-darkBgEnd border border-lightBlue/15 cursor-pointer disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="button"
              @click="handleLogout"
              :disabled="isLoggingOut"
              class="w-full sm:w-auto px-5 py-2.5 sm:py-2 rounded-2xl text-xs font-bold bg-red-500 text-white hover:brightness-110 transition-all cursor-pointer disabled:opacity-50"
            >
              {{ isLoggingOut ? 'Logging out...' : 'Yes, Log Out' }}
            </button>
          </div>
        </div>
      </div>
    </Teleport>
  </section>
</template>