<script setup>
import { ref } from 'vue'
import { useTheme } from '@/composables/useTheme'

defineProps({
  activeTab: String
})

defineEmits(['update:activeTab'])

const { currentTheme, setTheme } = useTheme()
const isThemeMenuOpen = ref(false)

const themes = [
  { id: 'default', name: 'Default Tech', color: '#8CFF00' },
  { id: 'crimson', name: 'Crimson Noir', color: '#C50337' },
  { id: 'midnight', name: 'Electric Midnight', color: '#00BBFF' },
  { id: 'slate', name: 'Slate Noir', color: '#ffffff' },
  { id: 'espresso', name: 'Gilded Espresso', color: '#FFEB97' },
  { id: 'emerald', name: 'Monestra Emerald', color: '#06D6A0' }
]

/* ---------- Logo feather barbs (the fine lines along the quill) ----------
   Built once from the shaft curve so we don't hand-write 36 lines. */
const barbPath = (() => {
  const P = [[38, 56], [52, 46], [70, 30], [86, 10]] // shaft bezier control points
  const N = 18
  let d = ''
  for (let k = 1; k <= N; k++) {
    const u = 0.05 + (k / (N + 1)) * 0.9
    const m = 1 - u
    const x = m ** 3 * P[0][0] + 3 * m * m * u * P[1][0] + 3 * m * u * u * P[2][0] + u ** 3 * P[3][0]
    const y = m ** 3 * P[0][1] + 3 * m * m * u * P[1][1] + 3 * m * u * u * P[2][1] + u ** 3 * P[3][1]
    let tx = 3 * m * m * (P[1][0] - P[0][0]) + 6 * m * u * (P[2][0] - P[1][0]) + 3 * u * u * (P[3][0] - P[2][0])
    let ty = 3 * m * m * (P[1][1] - P[0][1]) + 6 * m * u * (P[2][1] - P[1][1]) + 3 * u * u * (P[3][1] - P[2][1])
    const len = Math.hypot(tx, ty)
    tx /= len
    ty /= len
    const nx = -ty
    const ny = tx
    const w = 11 * Math.sin(Math.PI * Math.min(1, u * 1.05)) + 2 // barbs are longest mid-feather
    for (const s of [-1, 1]) {
      const ex = x + (nx * s * 0.9 + tx * 0.75) * w
      const ey = y + (ny * s * 0.9 + ty * 0.75) * w
      d += `M${x.toFixed(1)},${y.toFixed(1)}L${ex.toFixed(1)},${ey.toFixed(1)}`
    }
  }
  return d
})()
</script>

<template>
  <header class="w-full max-w-xl mx-auto z-50 px-2 pt-2">
    <nav class="relative flex items-center justify-between bg-darkBgMid/85 backdrop-blur-xl border border-lightBlue/10 rounded-full px-3 py-2 shadow-2xl">

      <!-- Left: Logo & Branding -->
      <div class="flex items-center space-x-2 pl-1">

        <!-- Scripter logo: feather quill + fountain pen nib + ink swirl (all colors follow the theme) -->
        <svg
          class="w-9 h-9 shrink-0"
          viewBox="10 4 84 88"
          fill="none"
          stroke-linecap="round"
          stroke-linejoin="round"
          style="filter: drop-shadow(0 0 5px color-mix(in srgb, var(--neon-lime) 50%, transparent))"
          aria-label="Scripter"
        >
          <defs>
            <linearGradient id="scLogoFeather" x1="0" y1="1" x2="1" y2="0">
              <stop offset="0%" style="stop-color: var(--app-blue)" />
              <stop offset="55%" style="stop-color: var(--neon-lime)" />
              <stop offset="100%" style="stop-color: var(--light-blue)" />
            </linearGradient>
            <linearGradient id="scLogoNib" x1="0" y1="1" x2="1" y2="0">
              <stop offset="0%" style="stop-color: var(--light-blue)" />
              <stop offset="100%" style="stop-color: var(--app-blue)" />
            </linearGradient>
            <clipPath id="scLogoClip">
              <path d="M36 55 C30 47 30 39 35 32 L36 36 C38 31 42 26 47 21 L48 25 C54 17 62 12 72 10 L88 8 C86 20 80 32 70 42 C62 50 53 56 45 59 L42 56 C40 57 38 57 36 55 Z" />
            </clipPath>
          </defs>

          <!-- feather body -->
          <path
            d="M36 55 C30 47 30 39 35 32 L36 36 C38 31 42 26 47 21 L48 25 C54 17 62 12 72 10 L88 8 C86 20 80 32 70 42 C62 50 53 56 45 59 L42 56 C40 57 38 57 36 55 Z"
            fill="url(#scLogoFeather)"
            fill-opacity="0.35"
            stroke="url(#scLogoFeather)"
            stroke-width="1.6"
          />

          <!-- fine barb lines, clipped to the feather -->
          <g clip-path="url(#scLogoClip)">
            <path :d="barbPath" class="stroke-lightBlue" stroke-width="0.6" stroke-opacity="0.75" />
          </g>

          <!-- center shaft -->
          <path d="M38 56 C52 46 70 30 86 10" class="stroke-lightBlue" stroke-width="1.4" />

          <!-- collar -->
          <path d="M29 55.5 L31 53 L39 59 L37 61.5 Z" class="fill-neonLime stroke-neonLime" stroke-width="0.8" fill-opacity="0.5" />

          <!-- nib -->
          <path
            d="M31 55 L39 61 C34 72 26 80 16 86 L15.5 85 C15 78 17 70 20 64 Z"
            fill="url(#scLogoNib)"
            fill-opacity="0.55"
            class="stroke-neonLime"
            stroke-width="1.3"
          />
          <!-- nib breather hole + slit -->
          <circle cx="26" cy="69.5" r="2.6" class="stroke-lightBlue" stroke-width="1" />
          <path d="M26 72 L17.5 84" class="stroke-lightBlue" stroke-width="1" />

          <!-- ink swirl -->
          <path
            d="M53 68.5 C44 67 39 71 42 75 C46 79 54 79 49 84 C44 87 32 85 22 84"
            class="stroke-neonLime"
            stroke-width="1.8"
          />
        </svg>

        <span class="font-bold text-sm tracking-wide text-lightBlue hidden sm:inline">scripter</span>
      </div>

      <!-- Center: Navigation Tabs -->
      <div class="flex items-center space-x-1 bg-darkBgEnd/60 rounded-full p-1 border border-lightBlue/5">
        <button 
          @click="$emit('update:activeTab', 'transcribe')"
          :class="[
            'flex items-center space-x-1 px-3 py-1 rounded-full text-xs font-medium transition-all duration-200',
            activeTab === 'transcribe' ? 'bg-neonLime text-darkBgEnd shadow-md font-semibold' : 'text-lightBlue/70 hover:text-lightBlue'
          ]"
        >
          <span>Transcribe</span>
        </button>

        <button 
          @click="$emit('update:activeTab', 'recorder')"
          :class="[
            'flex items-center space-x-1 px-3 py-1 rounded-full text-xs font-medium transition-all duration-200',
            activeTab === 'recorder' ? 'bg-neonLime text-darkBgEnd shadow-md font-semibold' : 'text-lightBlue/70 hover:text-lightBlue'
          ]"
        >
          <span>Studio</span>
        </button>

        <button 
          @click="$emit('update:activeTab', 'settings')"
          :class="[
            'flex items-center space-x-1 px-3 py-1 rounded-full text-xs font-medium transition-all duration-200',
            activeTab === 'settings' ? 'bg-neonLime text-darkBgEnd shadow-md font-semibold' : 'text-lightBlue/70 hover:text-lightBlue'
          ]"
        >
          <span>Settings</span>
        </button>
      </div>

      <!-- Right: Theme Switcher Dropdown (Properly contained) -->
      <div class="relative">
        <button 
          @click="isThemeMenuOpen = !isThemeMenuOpen" 
          class="p-2 rounded-full bg-darkBgEnd/80 border border-lightBlue/10 hover:border-neonLime/50 transition-all text-neonLime flex items-center justify-center"
          title="Switch Mood Theme"
        >
          <!-- Modern Color Palette Icon -->
          <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <circle cx="13.5" cy="6.5" r=".5" fill="currentColor"></circle>
            <circle cx="17.5" cy="10.5" r=".5" fill="currentColor"></circle>
            <circle cx="8.5" cy="7.5" r=".5" fill="currentColor"></circle>
            <circle cx="6.5" cy="12.5" r=".5" fill="currentColor"></circle>
            <path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.926 0 1.648-.746 1.648-1.688 0-.437-.18-.835-.437-1.125-.29-.289-.438-.652-.438-1.125a1.64 1.64 0 0 1 1.668-1.668h1.996c3.051 0 5.555-2.504 5.555-5.555C21.965 6.48 17.485 2 12 2z"></path>
          </svg>
        </button>

        <div 
          v-if="isThemeMenuOpen" 
          @click.outside="isThemeMenuOpen = false"
          class="absolute right-0 mt-2 w-44 bg-darkBgMid border border-lightBlue/15 rounded-2xl shadow-2xl p-2 z-[9999] space-y-1 backdrop-blur-xl"
        >
          <p class="text-[9px] uppercase font-bold tracking-wider text-lightBlue/40 px-3 py-1">Select Atmosphere</p>
          <button 
            v-for="t in themes" 
            :key="t.id"
            @click="setTheme(t.id); isThemeMenuOpen = false"
            :class="[
              'w-full flex items-center justify-between px-3 py-1.5 rounded-xl text-xs font-medium transition-all',
              currentTheme === t.id ? 'bg-neonLime/15 text-neonLime border border-neonLime/30' : 'text-lightBlue/80 hover:bg-darkBgEnd/50 hover:text-lightBlue'
            ]"
          >
            <span>{{ t.name }}</span>
            <span class="w-3 h-3 rounded-full border border-white/20" :style="{ backgroundColor: t.color }"></span>
          </button>
        </div>
      </div>

    </nav>
  </header>
</template>