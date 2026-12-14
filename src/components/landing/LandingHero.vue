<script setup>
import { ref, onMounted, onBeforeUnmount } from 'vue'
import { RouterLink } from 'vue-router'

defineProps({
  hasSession: {
    type: Boolean,
    default: false,
  },
})

const heroRef = ref(null)
const particleCanvasRef = ref(null)
const ecgCanvasRef = ref(null)

// Fine barb lines clipped inside the feather quill along the shaft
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

let rafId = 0
let particles = []
const mouse = { x: -9999, y: -9999, active: false }

const handleMouseMove = (e) => {
  const el = heroRef.value
  if (!el) return
  const rect = el.getBoundingClientRect()
  mouse.x = e.clientX - rect.left
  mouse.y = e.clientY - rect.top
  mouse.active = true
}

const handleMouseLeave = () => {
  mouse.active = false
}

const readThemeColors = (el) => {
  const css = getComputedStyle(el)
  return {
    lime: css.getPropertyValue('--neon-lime').trim() || '#8CFF00',
    blue: css.getPropertyValue('--app-blue').trim() || '#00bbff',
    light: css.getPropertyValue('--light-blue').trim() || '#e0f6ff',
  }
}

/* ---------- Mouse-Reactive Glowing Particles ---------- */
const initParticles = (w, h) => {
  const count = Math.min(75, Math.max(28, Math.floor((w * h) / 16000)))
  particles = Array.from({ length: count }, (_, i) => ({
    x: Math.random() * w,
    y: Math.random() * h,
    vx: (Math.random() - 0.5) * 0.45,
    vy: (Math.random() - 0.5) * 0.45,
    radius: 1.6 + Math.random() * 2.4,
    tone: i % 3 === 0 ? 'lime' : i % 3 === 1 ? 'blue' : 'light',
    phase: Math.random() * Math.PI * 2,
  }))
}

const drawParticles = (now, colors) => {
  const canvas = particleCanvasRef.value
  if (!canvas) return

  const w = canvas.clientWidth
  const h = canvas.clientHeight
  const dpr = Math.min(window.devicePixelRatio || 1, 2)

  if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
    canvas.width = Math.round(w * dpr)
    canvas.height = Math.round(h * dpr)
    if (!particles.length) initParticles(w, h)
  }

  const ctx = canvas.getContext('2d')
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  ctx.clearRect(0, 0, w, h)

  const t = now / 1000
  const interactRadius = 150

  if (mouse.active) {
    const halo = ctx.createRadialGradient(mouse.x, mouse.y, 0, mouse.x, mouse.y, interactRadius)
    halo.addColorStop(0, `${colors.lime}22`)
    halo.addColorStop(0.5, `${colors.blue}10`)
    halo.addColorStop(1, 'transparent')
    ctx.fillStyle = halo
    ctx.beginPath()
    ctx.arc(mouse.x, mouse.y, interactRadius, 0, Math.PI * 2)
    ctx.fill()
  }

  for (let i = 0; i < particles.length; i++) {
    const p = particles[i]
    p.x += p.vx
    p.y += p.vy

    if (p.x < 0) p.x = w
    if (p.x > w) p.x = 0
    if (p.y < 0) p.y = h
    if (p.y > h) p.y = 0

    let boost = 0
    if (mouse.active) {
      const dx = p.x - mouse.x
      const dy = p.y - mouse.y
      const dist = Math.hypot(dx, dy)
      if (dist < interactRadius && dist > 0.001) {
        const force = 1 - dist / interactRadius
        boost = force
        p.x += (dx / dist) * force * 1.6
        p.y += (dy / dist) * force * 1.6
      }
    }

    const color =
      p.tone === 'lime' ? colors.lime : p.tone === 'blue' ? colors.blue : colors.light
    const pulse = 0.65 + 0.35 * Math.sin(t * 2 + p.phase)
    const r = p.radius * (1 + boost * 1.15)

    ctx.save()
    ctx.shadowBlur = 12 + boost * 18
    ctx.shadowColor = color
    ctx.globalAlpha = Math.min(1, (0.35 + boost * 0.65) * pulse)
    ctx.fillStyle = color
    ctx.beginPath()
    ctx.arc(p.x, p.y, r, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()

    if (mouse.active && boost > 0.15) {
      ctx.save()
      ctx.strokeStyle = colors.lime
      ctx.globalAlpha = boost * 0.28
      ctx.lineWidth = 1
      ctx.beginPath()
      ctx.moveTo(p.x, p.y)
      ctx.lineTo(mouse.x, mouse.y)
      ctx.stroke()
      ctx.restore()
    }
  }
}

/* ---------- Hospital ECG / Sound Pulse Visual ---------- */
const samplePulse = (u) => {
  const pWave = 0.12 * Math.exp(-(((u - 0.16) / 0.025) ** 2))
  const qDip = -0.22 * Math.exp(-(((u - 0.245) / 0.01) ** 2))
  const rPeak = 1.0 * Math.exp(-(((u - 0.27) / 0.013) ** 2))
  const sDip = -0.38 * Math.exp(-(((u - 0.295) / 0.011) ** 2))
  const tWave = 0.24 * Math.exp(-(((u - 0.39) / 0.035) ** 2))

  const v1 = 0.42 * Math.exp(-(((u - 0.70) / 0.014) ** 2))
  const v2 = -0.28 * Math.exp(-(((u - 0.73) / 0.013) ** 2))
  const v3 = 0.58 * Math.exp(-(((u - 0.76) / 0.015) ** 2))
  const v4 = -0.18 * Math.exp(-(((u - 0.79) / 0.016) ** 2))

  return pWave + qDip + rPeak + sDip + tWave + v1 + v2 + v3 + v4
}

const drawEcg = (now, colors) => {
  const canvas = ecgCanvasRef.value
  if (!canvas) return

  const w = canvas.clientWidth
  const h = canvas.clientHeight
  const dpr = Math.min(window.devicePixelRatio || 1, 2)

  if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
    canvas.width = Math.round(w * dpr)
    canvas.height = Math.round(h * dpr)
  }

  const ctx = canvas.getContext('2d')
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  ctx.clearRect(0, 0, w, h)

  const midY = h * 0.54
  const amp = h * 0.34
  const sweep = (now / 2600) % 1

  ctx.save()
  ctx.strokeStyle = colors.light
  ctx.globalAlpha = 0.1
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(0, midY)
  ctx.lineTo(w, midY)
  ctx.stroke()
  ctx.restore()

  const steps = 240
  for (let s = 1; s <= steps; s++) {
    const u0 = (s - 1) / steps
    const u1 = s / steps

    let age = sweep - u1
    if (age < 0) age += 1

    const intensity = Math.max(0, 1 - age * 1.25)
    if (intensity <= 0.01) continue

    const x0 = u0 * w
    const y0 = midY - samplePulse(u0) * amp
    const x1 = u1 * w
    const y1 = midY - samplePulse(u1) * amp

    ctx.save()
    ctx.strokeStyle = intensity > 0.65 ? colors.lime : colors.blue
    ctx.shadowColor = colors.lime
    ctx.shadowBlur = intensity * 14
    ctx.globalAlpha = 0.12 + intensity * 0.88
    ctx.lineWidth = 1.4 + intensity * 1.6
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.moveTo(x0, y0)
    ctx.lineTo(x1, y1)
    ctx.stroke()
    ctx.restore()
  }

  const headX = sweep * w
  const headY = midY - samplePulse(sweep) * amp

  ctx.save()
  ctx.fillStyle = colors.light
  ctx.shadowColor = colors.lime
  ctx.shadowBlur = 20
  ctx.beginPath()
  ctx.arc(headX, headY, 4, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
}

const animate = (now) => {
  const host = heroRef.value || document.documentElement
  const colors = readThemeColors(host)
  drawParticles(now, colors)
  drawEcg(now, colors)
  rafId = requestAnimationFrame(animate)
}

onMounted(() => {
  const el = heroRef.value
  if (el) initParticles(el.clientWidth, el.clientHeight)

  const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  if (prefersReduced) {
    const colors = readThemeColors(el || document.documentElement)
    drawParticles(0, colors)
    drawEcg(900, colors)
    return
  }

  rafId = requestAnimationFrame(animate)
})

onBeforeUnmount(() => {
  cancelAnimationFrame(rafId)
})
</script>

<template>
  <section
    ref="heroRef"
    @mousemove="handleMouseMove"
    @mouseleave="handleMouseLeave"
    class="relative flex-1 flex items-center overflow-hidden px-4 sm:px-6 py-14 sm:py-20 lg:py-24"
  >
    <!-- Full-Bleed Mouse-Reactive Particle Canvas -->
    <canvas
      ref="particleCanvasRef"
      aria-hidden="true"
      class="absolute inset-0 w-full h-full pointer-events-none"
    ></canvas>

    <!-- Ambient Radial Glow -->
    <div
      aria-hidden="true"
      class="pointer-events-none absolute -top-24 -left-24 w-80 h-80 sm:w-[28rem] sm:h-[28rem] rounded-full bg-neonLime/10 blur-3xl"
    ></div>

    <!-- Split Hero Content -->
    <div class="relative z-10 max-w-6xl mx-auto w-full grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-8 items-center">

      <!-- LEFT: Big Brand Title + Feather SVG + Subtext + CTAs (Slides Right -> Left) -->
      <div class="lg:col-span-7 text-left space-y-6 hero-slide-in">
        <!-- Brand Lockup: Large Feather SVG + Large Scripter Heading -->
        <div class="flex items-center gap-3.5 sm:gap-5">
          <!-- Scripter logo: feather quill + fountain pen nib + ink swirl -->
          <svg
            class="w-12 h-12 sm:w-14 sm:h-14 md:w-[4.5rem] md:h-[4.5rem] shrink-0"
            viewBox="10 4 84 88"
            fill="none"
            stroke-linecap="round"
            stroke-linejoin="round"
            style="filter: drop-shadow(0 0 8px color-mix(in srgb, var(--neon-lime) 50%, transparent))"
            aria-label="Scripter"
          >
            <defs>
              <linearGradient id="scHeroFeather" x1="0" y1="1" x2="1" y2="0">
                <stop offset="0%" style="stop-color: var(--app-blue)" />
                <stop offset="55%" style="stop-color: var(--neon-lime)" />
                <stop offset="100%" style="stop-color: var(--light-blue)" />
              </linearGradient>
              <linearGradient id="scHeroNib" x1="0" y1="1" x2="1" y2="0">
                <stop offset="0%" style="stop-color: var(--light-blue)" />
                <stop offset="100%" style="stop-color: var(--app-blue)" />
              </linearGradient>
              <clipPath id="scHeroClip">
                <path
                  d="M36 55 C30 47 30 39 35 32 L36 36 C38 31 42 26 47 21 L48 25 C54 17 62 12 72 10 L88 8 C86 20 80 32 70 42 C62 50 53 56 45 59 L42 56 C40 57 38 57 36 55 Z"
                />
              </clipPath>
            </defs>

            <!-- feather body -->
            <path
              d="M36 55 C30 47 30 39 35 32 L36 36 C38 31 42 26 47 21 L48 25 C54 17 62 12 72 10 L88 8 C86 20 80 32 70 42 C62 50 53 56 45 59 L42 56 C40 57 38 57 36 55 Z"
              fill="url(#scHeroFeather)"
              fill-opacity="0.35"
              stroke="url(#scHeroFeather)"
              stroke-width="1.6"
            />

            <!-- fine barb lines, clipped to the feather -->
            <g clip-path="url(#scHeroClip)">
              <path :d="barbPath" class="stroke-lightBlue" stroke-width="0.6" stroke-opacity="0.75" />
            </g>

            <!-- center shaft -->
            <path d="M38 56 C52 46 70 30 86 10" class="stroke-lightBlue" stroke-width="1.4" />

            <!-- collar -->
            <path
              d="M29 55.5 L31 53 L39 59 L37 61.5 Z"
              class="fill-neonLime stroke-neonLime"
              stroke-width="0.8"
              fill-opacity="0.5"
            />

            <!-- nib -->
            <path
              d="M31 55 L39 61 C34 72 26 80 16 86 L15.5 85 C15 78 17 70 20 64 Z"
              fill="url(#scHeroNib)"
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

          <h1
            class="text-5xl sm:text-6xl md:text-7xl font-black tracking-tight text-lightBlue leading-none"
          >
            Scripter
          </h1>
        </div>

        <!-- Supporting Headline & Copy -->
        <div class="space-y-3 max-w-xl hero-slide-in-delay">
          <p class="text-xl sm:text-2xl md:text-3xl font-bold text-lightBlue/95 leading-snug">
            Turn raw voice into <span class="text-neonLime">clean scripts</span> and studio-grade audio.
          </p>
          <p class="text-sm sm:text-base text-lightBlue/70 font-light leading-relaxed">
            Record long-form voice notes or upload existing audio for instant AI script cleanup,
            and polish your recordings with studio noise removal in seconds.
          </p>
        </div>

        <!-- CTA Row -->
        <div class="flex flex-wrap items-center gap-3 pt-1 hero-slide-in-delay-2">
          <RouterLink
            :to="hasSession ? '/dashboard' : '/register'"
            class="px-6 py-3 rounded-full text-sm font-bold bg-neonLime text-darkBgEnd hover:brightness-110 shadow-xl shadow-neonLime/20 transition-all hover:scale-[1.02]"
          >
            {{ hasSession ? 'Launch Workspace' : 'Start Recording Free' }}
          </RouterLink>

          <a
            href="#features"
            class="px-6 py-3 rounded-full text-sm font-semibold text-lightBlue bg-darkBgMid/75 hover:bg-darkBgMid border border-lightBlue/15 hover:border-neonLime/40 backdrop-blur-md transition-all"
          >
            Explore Features
          </a>
        </div>
      </div>

      <!-- RIGHT: Hospital-Style Sound Pulse / ECG Waveform Card -->
      <div class="lg:col-span-5 w-full">
        <div
          class="relative rounded-3xl bg-darkBgMid/65 border border-lightBlue/15 backdrop-blur-md p-5 sm:p-6 shadow-2xl overflow-hidden"
        >
          <!-- Subtle Grid Lines (Hospital Monitor Vibe) -->
          <div
            aria-hidden="true"
            class="absolute inset-0 opacity-[0.07] pointer-events-none"
            style="
              background-image:
                linear-gradient(to right, var(--light-blue) 1px, transparent 1px),
                linear-gradient(to bottom, var(--light-blue) 1px, transparent 1px);
              background-size: 24px 24px;
            "
          ></div>

          <!-- Top Monitor Status Row -->
          <div class="relative z-10 flex items-center justify-between text-[11px] font-mono text-lightBlue/60 mb-3">
            <span class="flex items-center gap-2 text-neonLime font-semibold">
              <span class="w-2 h-2 rounded-full bg-neonLime animate-ping"></span>
              LIVE AUDIO SIGNAL
            </span>
            <span>48 kHz · CLEAN</span>
          </div>

          <!-- Sweeping ECG / Sound Pulse Canvas -->
          <div class="relative z-10 w-full h-44 sm:h-52">
            <canvas
              ref="ecgCanvasRef"
              aria-label="Pulsing sound waveform monitor"
              class="w-full h-full block"
            ></canvas>
          </div>

          <!-- Bottom Telemetry Bar -->
          <div class="relative z-10 flex items-center justify-between pt-3 border-t border-lightBlue/10 text-[11px] font-mono text-lightBlue/50">
            <span>VOICE CAPTURE</span>
            <span class="text-lightBlue/80">NOISE FLOOR · -60 dB</span>
          </div>
        </div>
      </div>

    </div>
  </section>
</template>

<style scoped>
@keyframes slideFromRight {
  0% {
    opacity: 0;
    transform: translateX(44px);
  }
  100% {
    opacity: 1;
    transform: translateX(0);
  }
}

.hero-slide-in {
  animation: slideFromRight 0.75s cubic-bezier(0.22, 1, 0.36, 1) both;
}

.hero-slide-in-delay {
  animation: slideFromRight 0.75s cubic-bezier(0.22, 1, 0.36, 1) 0.12s both;
}

.hero-slide-in-delay-2 {
  animation: slideFromRight 0.75s cubic-bezier(0.22, 1, 0.36, 1) 0.24s both;
}

@media (prefers-reduced-motion: reduce) {
  .hero-slide-in,
  .hero-slide-in-delay,
  .hero-slide-in-delay-2 {
    animation: none;
    opacity: 1;
    transform: none;
  }
}
</style>