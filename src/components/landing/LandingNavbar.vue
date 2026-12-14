<script setup>
import { RouterLink } from 'vue-router'

defineProps({
  hasSession: {
    type: Boolean,
    default: false,
  },
})

const barbPath = [
  'M42 52 L34 45',
  'M47 48 L36 40',
  'M52 44 L40 35',
  'M57 39 L45 30',
  'M62 34 L50 25',
  'M67 29 L56 20',
  'M72 24 L62 16',
  'M45 54 L43 60',
  'M51 50 L50 57',
  'M57 45 L57 53',
  'M63 40 L64 49',
  'M69 34 L71 43',
  'M75 28 L78 36',
  'M80 21 L84 28',
].join(' ')
</script>

<template>
  <header class="sticky top-0 z-40 w-full px-4 pt-4">
    <div class="max-w-6xl mx-auto flex items-center justify-between gap-3">
      <!-- Extreme Left on Desktop: Brand + Feather SVG -->
      <a
        href="#top"
        class="hidden md:flex items-center gap-2.5 text-lightBlue font-bold text-sm tracking-tight shrink-0"
      >
        <span
          class="w-9 h-9 rounded-full bg-neonLime/15 border border-neonLime/30 flex items-center justify-center text-neonLime"
        >
          <!-- Scripter logo: feather quill + fountain pen nib + ink swirl (all colors follow the theme) -->
          <svg
            class="w-7 h-7 shrink-0"
            viewBox="10 4 84 88"
            fill="none"
            stroke-linecap="round"
            stroke-linejoin="round"
            style="filter: drop-shadow(0 0 5px color-mix(in srgb, var(--neon-lime) 50%, transparent))"
            aria-label="Scripter"
          >
            <defs>
              <linearGradient id="scNavFeatherDesktop" x1="0" y1="1" x2="1" y2="0">
                <stop offset="0%" style="stop-color: var(--app-blue)" />
                <stop offset="55%" style="stop-color: var(--neon-lime)" />
                <stop offset="100%" style="stop-color: var(--light-blue)" />
              </linearGradient>
              <linearGradient id="scNavNibDesktop" x1="0" y1="1" x2="1" y2="0">
                <stop offset="0%" style="stop-color: var(--light-blue)" />
                <stop offset="100%" style="stop-color: var(--app-blue)" />
              </linearGradient>
              <clipPath id="scNavClipDesktop">
                <path
                  d="M36 55 C30 47 30 39 35 32 L36 36 C38 31 42 26 47 21 L48 25 C54 17 62 12 72 10 L88 8 C86 20 80 32 70 42 C62 50 53 56 45 59 L42 56 C40 57 38 57 36 55 Z"
                />
              </clipPath>
            </defs>

            <path
              d="M36 55 C30 47 30 39 35 32 L36 36 C38 31 42 26 47 21 L48 25 C54 17 62 12 72 10 L88 8 C86 20 80 32 70 42 C62 50 53 56 45 59 L42 56 C40 57 38 57 36 55 Z"
              fill="url(#scNavFeatherDesktop)"
              fill-opacity="0.35"
              stroke="url(#scNavFeatherDesktop)"
              stroke-width="1.6"
            />
            <g clip-path="url(#scNavClipDesktop)">
              <path :d="barbPath" class="stroke-lightBlue" stroke-width="0.6" stroke-opacity="0.75" />
            </g>
            <path d="M38 56 C52 46 70 30 86 10" class="stroke-lightBlue" stroke-width="1.4" />
            <path
              d="M29 55.5 L31 53 L39 59 L37 61.5 Z"
              class="fill-neonLime stroke-neonLime"
              stroke-width="0.8"
              fill-opacity="0.5"
            />
            <path
              d="M31 55 L39 61 C34 72 26 80 16 86 L15.5 85 C15 78 17 70 20 64 Z"
              fill="url(#scNavNibDesktop)"
              fill-opacity="0.55"
              class="stroke-neonLime"
              stroke-width="1.3"
            />
            <circle cx="26" cy="69.5" r="2.6" class="stroke-lightBlue" stroke-width="1" />
            <path d="M26 72 L17.5 84" class="stroke-lightBlue" stroke-width="1" />
            <path
              d="M53 68.5 C44 67 39 71 42 75 C46 79 54 79 49 84 C44 87 32 85 22 84"
              class="stroke-neonLime"
              stroke-width="1.8"
            />
          </svg>
        </span>
        <span>Scripter</span>
      </a>

      <!-- Pill Nav (Left on Mobile, Centered on Desktop) -->
      <nav
        aria-label="Primary"
        class="flex items-center justify-between gap-4 sm:gap-6 px-4 sm:px-6 py-2.5 rounded-full bg-darkBgMid/75 border border-lightBlue/15 backdrop-blur-md shadow-xl"
      >
        <!-- Brand inside Pill on Mobile Only -->
        <a
          href="#top"
          class="flex md:hidden items-center gap-2.5 text-lightBlue font-bold text-sm tracking-tight shrink-0"
        >
          <span
            class="w-7 h-7 rounded-full bg-neonLime/15 border border-neonLime/30 flex items-center justify-center text-neonLime"
          >
            <svg
              class="w-6 h-6 shrink-0"
              viewBox="10 4 84 88"
              fill="none"
              stroke-linecap="round"
              stroke-linejoin="round"
              style="filter: drop-shadow(0 0 5px color-mix(in srgb, var(--neon-lime) 50%, transparent))"
              aria-label="Scripter"
            >
              <defs>
                <linearGradient id="scNavFeatherMobile" x1="0" y1="1" x2="1" y2="0">
                  <stop offset="0%" style="stop-color: var(--app-blue)" />
                  <stop offset="55%" style="stop-color: var(--neon-lime)" />
                  <stop offset="100%" style="stop-color: var(--light-blue)" />
                </linearGradient>
                <linearGradient id="scNavNibMobile" x1="0" y1="1" x2="1" y2="0">
                  <stop offset="0%" style="stop-color: var(--light-blue)" />
                  <stop offset="100%" style="stop-color: var(--app-blue)" />
                </linearGradient>
                <clipPath id="scNavClipMobile">
                  <path
                    d="M36 55 C30 47 30 39 35 32 L36 36 C38 31 42 26 47 21 L48 25 C54 17 62 12 72 10 L88 8 C86 20 80 32 70 42 C62 50 53 56 45 59 L42 56 C40 57 38 57 36 55 Z"
                  />
                </clipPath>
              </defs>

              <path
                d="M36 55 C30 47 30 39 35 32 L36 36 C38 31 42 26 47 21 L48 25 C54 17 62 12 72 10 L88 8 C86 20 80 32 70 42 C62 50 53 56 45 59 L42 56 C40 57 38 57 36 55 Z"
                fill="url(#scNavFeatherMobile)"
                fill-opacity="0.35"
                stroke="url(#scNavFeatherMobile)"
                stroke-width="1.6"
              />
              <g clip-path="url(#scNavClipMobile)">
                <path :d="barbPath" class="stroke-lightBlue" stroke-width="0.6" stroke-opacity="0.75" />
              </g>
              <path d="M38 56 C52 46 70 30 86 10" class="stroke-lightBlue" stroke-width="1.4" />
              <path
                d="M29 55.5 L31 53 L39 59 L37 61.5 Z"
                class="fill-neonLime stroke-neonLime"
                stroke-width="0.8"
                fill-opacity="0.5"
              />
              <path
                d="M31 55 L39 61 C34 72 26 80 16 86 L15.5 85 C15 78 17 70 20 64 Z"
                fill="url(#scNavNibMobile)"
                fill-opacity="0.55"
                class="stroke-neonLime"
                stroke-width="1.3"
              />
              <circle cx="26" cy="69.5" r="2.6" class="stroke-lightBlue" stroke-width="1" />
              <path d="M26 72 L17.5 84" class="stroke-lightBlue" stroke-width="1" />
              <path
                d="M53 68.5 C44 67 39 71 42 75 C46 79 54 79 49 84 C44 87 32 85 22 84"
                class="stroke-neonLime"
                stroke-width="1.8"
              />
            </svg>
          </span>
          <span>Scripter</span>
        </a>

        <!-- Desktop Section Links -->
        <div class="hidden md:flex items-center gap-6 text-xs font-medium text-lightBlue/70">
          <a href="#features" class="hover:text-neonLime transition-colors">Features</a>
          <a href="#how-it-works" class="hover:text-neonLime transition-colors">How It Works</a>
          <a href="#themes" class="hover:text-neonLime transition-colors">Themes</a>
        </div>
      </nav>

      <!-- Extreme Right: Auth Actions / Open Studio -->
      <div class="flex items-center gap-2 sm:gap-2.5 shrink-0">
        <template v-if="hasSession">
          <RouterLink
            to="/dashboard"
            class="px-4 sm:px-5 py-2.5 rounded-full text-xs font-bold bg-neonLime text-darkBgEnd hover:brightness-110 shadow-lg transition-all"
          >
            Open Studio
          </RouterLink>
        </template>
        <template v-else>
          <RouterLink
            to="/login"
            class="px-3.5 sm:px-4 py-2.5 rounded-full text-xs font-semibold text-lightBlue/85 hover:text-lightBlue bg-darkBgMid/70 hover:bg-darkBgMid border border-lightBlue/15 backdrop-blur-md transition-all"
          >
            Sign In
          </RouterLink>
          <RouterLink
            to="/register"
            class="px-4 sm:px-5 py-2.5 rounded-full text-xs font-bold bg-neonLime text-darkBgEnd hover:brightness-110 shadow-lg transition-all"
          >
            Sign Up
          </RouterLink>
        </template>
      </div>
    </div>
  </header>
</template>