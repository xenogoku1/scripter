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

const currentYear = new Date().getFullYear()
</script>

<template>
  <footer class="relative z-10 px-4 sm:px-6 pt-12 pb-10 border-t border-lightBlue/10 bg-darkBgEnd/45 backdrop-blur-md">
    <div class="max-w-6xl mx-auto flex flex-col gap-8">
      <!-- Top Row: Brand + Section Links + Auth/Studio Action -->
      <div class="flex flex-col md:flex-row md:items-center justify-between gap-6">
        <a href="#top" class="inline-flex items-center gap-3 text-lightBlue font-bold text-base tracking-tight w-fit">
          <svg
            class="w-8 h-8 shrink-0"
            viewBox="10 4 84 88"
            fill="none"
            stroke-linecap="round"
            stroke-linejoin="round"
            style="filter: drop-shadow(0 0 6px color-mix(in srgb, var(--neon-lime) 45%, transparent))"
            aria-label="Scripter"
          >
            <defs>
              <linearGradient id="scFooterFeather" x1="0" y1="1" x2="1" y2="0">
                <stop offset="0%" style="stop-color: var(--app-blue)" />
                <stop offset="55%" style="stop-color: var(--neon-lime)" />
                <stop offset="100%" style="stop-color: var(--light-blue)" />
              </linearGradient>
              <linearGradient id="scFooterNib" x1="0" y1="1" x2="1" y2="0">
                <stop offset="0%" style="stop-color: var(--light-blue)" />
                <stop offset="100%" style="stop-color: var(--app-blue)" />
              </linearGradient>
              <clipPath id="scFooterClip">
                <path
                  d="M36 55 C30 47 30 39 35 32 L36 36 C38 31 42 26 47 21 L48 25 C54 17 62 12 72 10 L88 8 C86 20 80 32 70 42 C62 50 53 56 45 59 L42 56 C40 57 38 57 36 55 Z"
                />
              </clipPath>
            </defs>

            <path
              d="M36 55 C30 47 30 39 35 32 L36 36 C38 31 42 26 47 21 L48 25 C54 17 62 12 72 10 L88 8 C86 20 80 32 70 42 C62 50 53 56 45 59 L42 56 C40 57 38 57 36 55 Z"
              fill="url(#scFooterFeather)"
              fill-opacity="0.35"
              stroke="url(#scFooterFeather)"
              stroke-width="1.6"
            />
            <g clip-path="url(#scFooterClip)">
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
              fill="url(#scFooterNib)"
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
          <span>Scripter</span>
        </a>

        <nav aria-label="Footer" class="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs font-medium text-lightBlue/70">
          <a href="#features" class="hover:text-neonLime transition-colors">Features</a>
          <a href="#how-it-works" class="hover:text-neonLime transition-colors">How It Works</a>
          <a href="#themes" class="hover:text-neonLime transition-colors">Themes</a>
          <RouterLink
            :to="hasSession ? '/dashboard' : '/login'"
            class="hover:text-neonLime transition-colors"
          >
            {{ hasSession ? 'Dashboard' : 'Sign In' }}
          </RouterLink>
        </nav>
      </div>

      <!-- Bottom Row: Copyright & Back to Top -->
      <div class="pt-6 border-t border-lightBlue/10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-[11px] font-mono text-lightBlue/50">
        <span>© {{ currentYear }} Scripter · Voice-to-script &amp; audio workspace</span>
        <a href="#top" class="text-lightBlue/70 hover:text-neonLime transition-colors">
          Back to top ↑
        </a>
      </div>
    </div>
  </footer>
</template>