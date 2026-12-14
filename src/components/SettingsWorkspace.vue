<script setup>
import SettingsProfile from '@/components/settings/SettingsProfile.vue'
import SettingsHowItWorks from '@/components/settings/SettingsHowItWorks.vue'
import SettingsAudio from '@/components/settings/SettingsAudio.vue'
import SettingsLogout from '@/components/settings/SettingsLogout.vue'
</script>

<template>
  <main class="w-full min-w-0 max-w-4xl mx-auto px-4 sm:px-6 py-8 space-y-6">
    <SettingsProfile />
    <SettingsHowItWorks />
    <SettingsAudio />
    <SettingsLogout />
  </main>
</template>