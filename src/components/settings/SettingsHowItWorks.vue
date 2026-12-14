<script setup>
import { ref } from 'vue'

const isExpanded = ref(false)

const sections = [
  {
    title: 'What Scripter Is',
    points: [
      'Turns spoken words into clean, ready-to-use writing instead of typing from scratch.',
      'Also lets you record cleaner audio when you just want a good voice recording.',
    ],
  },
  {
    title: 'Landing Page & Account Access',
    points: [
      'Welcome page explains what Scripter does and lets you sign up, log in, or jump straight into your workspace if already signed in.',
      'Sign up with your name, email, and passwordâ€”or continue with Google.',
      'Use Forgot Password to request a reset link by email.',
    ],
  },
  {
    title: 'Dashboard & Themes',
    points: [
      'Main workspace after login with three tabs: Transcribe, Studio, and Settings.',
      'Includes a theme switcher to change visual color moods without changing how the app works.',
    ],
  },
  {
    title: 'Transcribe',
    points: [
      'Press the microphone button and talkâ€”pause and resume anytime, or upload an audio file instead.',
      'Transcribes your voice and cleans it up by removing accidental "ums", stumbles, false starts, and repeated mistakes while keeping intentional emphasis, jokes, and style.',
      'Saved transcripts let you read the cleaned version, preview the original raw text, edit the title and text, and record more audio to append onto the same transcript.',
    ],
  },
  {
    title: 'Studio',
    points: [
      'Record a fresh audio clip in the browser or upload an existing audio file.',
      'Reduce background noise and improve sound quality, then listen to, download, or delete the cleaned audio.',
      'Keeps a list of cleaned tracks from your current session so you can reopen them.',
    ],
  },
  {
    title: 'Settings & In Short',
    points: [
      'Manage your profile: view your name and email, update your display name, and upload or click your profile picture to view it larger.',
      'In short: use Transcribe for clean written scripts from voice, Studio for cleaner audio recordings, and Settings for your profile.',
    ],
  },
]
</script>

<template>
  <section
    aria-labelledby="settings-how-it-works-heading"
    class="rounded-3xl bg-darkBgMid/75 border border-lightBlue/15 backdrop-blur-md shadow-xl overflow-hidden"
  >
    <button
      type="button"
      :aria-expanded="isExpanded"
      aria-controls="how-it-works-panel"
      @click="isExpanded = !isExpanded"
      class="w-full px-6 py-5 sm:px-8 flex items-center justify-between gap-4 text-left hover:bg-darkBgEnd/45 transition-colors cursor-pointer"
    >
      <div class="space-y-0.5">
        <p class="text-[11px] font-mono uppercase tracking-widest text-neonLime">
          Guide
        </p>
        <h2
          id="settings-how-it-works-heading"
          class="text-lg sm:text-xl font-extrabold tracking-tight text-lightBlue"
        >
          How It Works
        </h2>
      </div>

      <span
        class="inline-flex items-center gap-2 text-xs font-mono text-lightBlue/75 shrink-0"
      >
        <span>{{ isExpanded ? 'Hide' : 'Show' }}</span>
        <svg
          class="w-4 h-4 text-neonLime transition-transform duration-200"
          :class="{ 'rotate-180': isExpanded }"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
        >
          <polyline points="6 9 12 15 18 9" />
        </svg>
      </span>
    </button>

    <div
      v-if="isExpanded"
      id="how-it-works-panel"
      class="px-6 pb-6 sm:px-8 sm:pb-8 pt-2 border-t border-lightBlue/10 space-y-5"
    >
      <div
        v-for="block in sections"
        :key="block.title"
        class="rounded-2xl bg-darkBgEnd/75 border border-lightBlue/10 p-4 space-y-2"
      >
        <h3 class="text-sm font-bold text-neonLime">
          {{ block.title }}
        </h3>
        <ul class="space-y-1.5">
          <li
            v-for="point in block.points"
            :key="point"
            class="flex items-start gap-2 text-xs text-lightBlue/80 leading-relaxed"
          >
            <span class="text-neonLime font-mono mt-0.5">â€º</span>
            <span>{{ point }}</span>
          </li>
        </ul>
      </div>
    </div>
  </section>
</template>

