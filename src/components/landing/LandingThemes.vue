<script setup>
import { useTheme } from '@/composables/useTheme'

const { currentTheme, setTheme } = useTheme()

const themes = [
  {
    id: 'default',
    name: 'Default Neon',
    mood: 'Sharp 135° tech contrast',
    start: '#222629',
    mid: '#171A1C',
    end: '#0B0C0E',
    accent: '#8CFF00',
    secondary: '#00bbff',
  },
  {
    id: 'crimson',
    name: 'Crimson Stage',
    mood: '160° dramatic curtain glow',
    start: '#1f080c',
    mid: '#100407',
    end: '#02060E',
    accent: '#fed7b8',
    secondary: '#C50337',
  },
  {
    id: 'midnight',
    name: 'Midnight Pulse',
    mood: '215° deep cosmic flow',
    start: '#0b1329',
    mid: '#040817',
    end: '#000221',
    accent: '#00BBFF',
    secondary: '#0356C5',
  },
  {
    id: 'slate',
    name: 'Slate Mono',
    mood: '180° clean architectural dark',
    start: '#222222',
    mid: '#141414',
    end: '#080808',
    accent: '#ffffff',
    secondary: '#6b7280',
  },
  {
    id: 'espresso',
    name: 'Espresso Warm',
    mood: '135° rich roasted warmth',
    start: '#2b1b0c',
    mid: '#1a1007',
    end: '#0d0804',
    accent: '#FFEB97',
    secondary: '#8c5821',
  },
  {
    id: 'emerald',
    name: 'Emerald Studio',
    mood: '170° grounded lush green',
    start: '#11332c',
    mid: '#08211b',
    end: '#051410',
    accent: '#06D6A0',
    secondary: '#0C4137',
  },
]
</script>

<template>
  <section
    id="themes"
    class="relative z-10 px-4 sm:px-6 py-16 sm:py-24 border-t border-lightBlue/10"
  >
    <div class="max-w-6xl mx-auto">
      <!-- Section Header -->
      <div class="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-12 sm:mb-14">
        <div class="max-w-2xl space-y-3">
          
          <h2 class="text-3xl sm:text-4xl md:text-5xl font-extrabold tracking-tight text-lightBlue">
            Pick a mood that fits <span class="text-neonLime">your session</span>.
          </h2>
          <p class="text-sm sm:text-base text-lightBlue/70 font-light leading-relaxed">
            Every theme updates the page gradient, canvas particles, waveforms, and accent tokens in real time and saves to your browser.
          </p>
        </div>

        <div class="text-xs font-mono text-lightBlue/65 shrink-0">
          ACTIVE: <span class="text-neonLime uppercase">{{ currentTheme }}</span>
        </div>
      </div>

      <!-- Theme Swatch Cards -->
      <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
        <button
          v-for="theme in themes"
          :key="theme.id"
          type="button"
          @click="setTheme(theme.id)"
          :aria-pressed="currentTheme === theme.id"
          :class="[
            'text-left rounded-3xl p-5 sm:p-6 backdrop-blur-md transition-all duration-300 border flex flex-col justify-between gap-5 cursor-pointer',
            currentTheme === theme.id
              ? 'bg-darkBgMid/90 border-neonLime shadow-xl shadow-neonLime/10 scale-[1.01]'
              : 'bg-darkBgMid/60 border-lightBlue/15 hover:border-lightBlue/35'
          ]"
        >
          <!-- Gradient & Accent Preview Strip -->
          <div
            class="h-20 w-full rounded-2xl border border-white/10 p-3.5 flex items-end justify-between relative overflow-hidden"
            :style="{
              background: `linear-gradient(135deg, ${theme.start} 0%, ${theme.mid} 55%, ${theme.end} 100%)`
            }"
          >
            <span
              class="text-[10px] font-mono uppercase tracking-wider px-2.5 py-1 rounded-full bg-black/45 text-white/90"
            >
              {{ theme.id }}
            </span>

            <div class="flex items-center gap-2">
              <span
                class="w-4 h-4 rounded-full border border-black/30 shadow"
                :style="{ backgroundColor: theme.secondary }"
              ></span>
              <span
                class="w-5 h-5 rounded-full border border-black/30 shadow"
                :style="{ backgroundColor: theme.accent }"
              ></span>
            </div>
          </div>

          <!-- Theme Title & Mood -->
          <div class="flex items-center justify-between gap-3">
            <div>
              <h3 class="text-base font-bold text-lightBlue">
                {{ theme.name }}
              </h3>
              <p class="text-xs text-lightBlue/60 mt-0.5">
                {{ theme.mood }}
              </p>
            </div>

            <span
              :class="[
                'text-[11px] font-mono px-3 py-1 rounded-full border shrink-0',
                currentTheme === theme.id
                  ? 'bg-neonLime text-darkBgEnd border-neonLime font-bold'
                  : 'text-lightBlue/65 border-lightBlue/15'
              ]"
            >
              {{ currentTheme === theme.id ? 'Selected' : 'Preview' }}
            </span>
          </div>
        </button>
      </div>
    </div>
  </section>
</template>