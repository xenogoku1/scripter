<script setup>
import { ref, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { useTheme } from '@/composables/useTheme'
import { supabase, getDisplayName } from '../services/supabase'

import Navbar from '@/components/Navbar.vue'
import TranscribeWorkspace from '@/components/TranscribeWorkspace.vue'
import StudioWorkspace from '@/components/StudioWorkspace.vue'
import SettingsWorkspace from '@/components/SettingsWorkspace.vue'

const { currentTheme } = useTheme()
const router = useRouter()
const activeTab = ref('transcribe')

const user = ref({ name: '' })
const ready = ref(false) // workspaces render only once we know the name (no "User" flash)

onMounted(async () => {
  try {
    // supabase-js has already handled the Google redirect / saved email session.
    const { data, error } = await supabase.auth.getSession()
    if (error) throw error

    if (!data.session) {
      router.replace('/login')
      return
    }

    const name = getDisplayName(data.session.user)
    user.value = { name }
    localStorage.setItem('scripter_username', name)
  } catch (error) {
    console.error('Dashboard authentication error:', error)
    router.replace('/login')
    return
  }

  ready.value = true
})
</script>

<template>
  <div class="relative min-h-screen flex flex-col justify-between overflow-hidden px-4 py-6 md:px-8">

    <!-- Floating Navbar Component -->
    <Navbar v-model:activeTab="activeTab" />

    <!-- Dynamic Workspace Views -->
    <template v-if="ready">
      <TranscribeWorkspace v-if="activeTab === 'transcribe'" :user="user" />
      <StudioWorkspace v-else-if="activeTab === 'recorder'" :user="user" />
      <SettingsWorkspace v-else-if="activeTab === 'settings'" :user="user" />
    </template>

    <!-- Workspace Footer -->
    <footer class="w-full max-w-4xl mx-auto text-center py-2 text-[11px] text-lightBlue/30">
      Scripter Workspace • Theme: <span class="text-neonLime capitalize">{{ currentTheme }}</span>
    </footer>

  </div>
</template>