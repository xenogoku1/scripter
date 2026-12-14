<script setup>
import { ref, onMounted } from 'vue'
import { supabase } from '@/services/supabase'
import { useTheme } from '@/composables/useTheme'
import LandingNavbar from '@/components/landing/LandingNavbar.vue'
import LandingHero from '@/components/landing/LandingHero.vue'
import LandingFeatures from '@/components/landing/LandingFeatures.vue'
import LandingHowItWorks from '@/components/landing/LandingHowItWorks.vue'
import LandingThemes from '@/components/landing/LandingThemes.vue'
import LandingFooter from '@/components/landing/LandingFooter.vue'

const { setTheme } = useTheme()
const hasSession = ref(false)

onMounted(async () => {
  const savedTheme = localStorage.getItem('scripter_theme') || 'default'
  setTheme(savedTheme)

  const { data } = await supabase.auth.getSession()
  hasSession.value = Boolean(data?.session)
})
</script>

<template>
  <div id="top" class="min-h-screen flex flex-col text-lightBlue overflow-x-clip">
    <LandingNavbar :has-session="hasSession" />

    <main class="flex-1 flex flex-col">
      <LandingHero :has-session="hasSession" />
      <LandingFeatures />
      <LandingHowItWorks />
      <LandingThemes />
    </main>

    <LandingFooter :has-session="hasSession" />
  </div>
</template>