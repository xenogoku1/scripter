<script setup>
import { ref, computed, watch, onMounted, onBeforeUnmount } from 'vue'
import api from '@/services/api'
import { supabase } from '@/services/supabase' 
import CleanedAudioModal from '@/components/CleanedAudioModal.vue'

defineProps({
  user: Object
})

const isRecording = ref(false)
const isPaused = ref(false)
const isStarting = ref(false)
const isEnhancing = ref(false)
const micError = ref('')
const uploadError = ref('')
const noiseRemoval = ref(true)
const audioEnhancer = ref(true)

const fileInputRef = ref(null)

// Side panel drawer state for cleaned audio clips only
const isDrawerOpen = ref(false)
const savedCleanedTracks = ref([])

// Modal state for auto-opening cleaned audio details
const isDetailsModalOpen = ref(false)
const activeCleanedTrack = ref(null)

/* ---------- Naming helper: e.g. "ebola.m4a" -> "ebola_cleaned" ---------- */
const buildCleanedBaseName = (rawName = 'studio_take') => {
  const cleanedRaw = String(rawName).trim() || 'studio_take'
  const withoutExt = cleanedRaw.replace(/\.[^/.]+$/, '') || 'studio_take'
  return withoutExt.endsWith('_cleaned') ? withoutExt : `${withoutExt}_cleaned`
}

const openCleanedTrackModal = (track) => {
  activeCleanedTrack.value = track
  isDetailsModalOpen.value = true
}

const handleTrackDeleted = (deletedPath) => {
  savedCleanedTracks.value = savedCleanedTracks.value.filter(
    (item) => item.storagePath !== deletedPath
  )
  if (activeCleanedTrack.value?.storagePath === deletedPath) {
    activeCleanedTrack.value = null
  }
}

/* ---------- Send single audio file/recording to /studio/enhance ---------- */
const submitForEnhancement = async (fileOrBlob, originalFilename) => {
  if (!fileOrBlob || isEnhancing.value) return
  uploadError.value = ''
  isEnhancing.value = true

  const cleanedName = buildCleanedBaseName(originalFilename)
  const formData = new FormData()
  formData.append('audio_file', fileOrBlob, originalFilename)
  formData.append('title', cleanedName)

  try {
    const { data } = await api.enhanceStudioAudio(formData)

    const cleanedItem = {
      id: data.production_uuid || `${Date.now()}`,
      title: cleanedName,
      cleanedName,
      downloadUrl: data.download_url,
      storagePath: data.storage_path,
      productionUuid: data.production_uuid,
      createdAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    }

    // Store ONLY the cleaned track (never store original audio)
    savedCleanedTracks.value.unshift(cleanedItem)
    openCleanedTrackModal(cleanedItem)
  } catch (err) {
    console.error('Studio enhancement error:', err)
    uploadError.value =
      err?.response?.data?.detail ||
      err?.message ||
      'Could not enhance audio.'
  } finally {
    isEnhancing.value = false
  }
}

const triggerFilePicker = () => {
  if (isEnhancing.value || isRecording.value) return
  fileInputRef.value?.click()
}

const handleFileSelected = async (event) => {
  const file = event.target.files?.[0]
  event.target.value = '' // allow picking the same file again later
  if (!file) return
  await submitForEnhancement(file, file.name)
}

/* ---------- Timer ---------- */
const elapsed = ref(0)
let timerId = 0
let startedAt = 0
let totalPausedMs = 0
let pauseStartedAt = 0

const timeLabel = computed(() => {
  const s = elapsed.value
  const h = String(Math.floor(s / 3600)).padStart(2, '0')
  const m = String(Math.floor((s % 3600) / 60)).padStart(2, '0')
  const sec = String(s % 60).padStart(2, '0')
  return `${h}:${m}:${sec}`
})

// Helper for dynamic ring styling to prevent template parser errors
const getRingStyle = (ring) => {
  const size = ring * 15 + 55
  return {
    width: `${size}%`,
    height: `${size}%`,
    animationDelay: `${ring * 0.4}s`
  }
}

/* ---------- Audio graph (mic -> cleanup -> analyser + recorder) ---------- */
let audioStream = null
let audioCtx = null
let micSource = null
let analyser = null
let levelBuf = null
let recorderStream = null
let mimeType = ''

let mediaRecorder = null
let recordedChunks = []
let recordingFilename = ''

const pickMimeType = () => {
  const options = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus']
  return options.find((m) => window.MediaRecorder && MediaRecorder.isTypeSupported(m)) || ''
}

const teardownAudio = () => {
  if (audioStream) audioStream.getTracks().forEach((tr) => tr.stop())
  if (micSource) micSource.disconnect()
  if (audioCtx && audioCtx.state !== 'closed') audioCtx.close()
  audioStream = micSource = audioCtx = analyser = levelBuf = recorderStream = null
}

const buildAudioGraph = async () => {
  audioStream = await navigator.mediaDevices.getUserMedia({
    audio: {
      echoCancellation: noiseRemoval.value,
      noiseSuppression: noiseRemoval.value,
      autoGainControl: audioEnhancer.value,
      channelCount: 1
    }
  })

  audioCtx = new (window.AudioContext || window.webkitAudioContext)()
  if (audioCtx.state === 'suspended') await audioCtx.resume()

  micSource = audioCtx.createMediaStreamSource(audioStream)
  let node = micSource

  if (audioEnhancer.value) {
    const highpass = audioCtx.createBiquadFilter()
    highpass.type = 'highpass'
    highpass.frequency.value = 80

    const compressor = audioCtx.createDynamicsCompressor()
    compressor.threshold.value = -24
    compressor.knee.value = 20
    compressor.ratio.value = 3
    compressor.attack.value = 0.005
    compressor.release.value = 0.25

    const makeup = audioCtx.createGain()
    makeup.gain.value = 1.4

    node.connect(highpass)
    highpass.connect(compressor)
    compressor.connect(makeup)
    node = makeup
  }

  analyser = audioCtx.createAnalyser()
  analyser.fftSize = 1024
  levelBuf = new Uint8Array(analyser.fftSize)
  node.connect(analyser)

  const dest = audioCtx.createMediaStreamDestination()
  node.connect(dest)
  recorderStream = dest.stream
}

/* ---------- Single-stream studio recording ---------- */
const startSingleRecorder = () => {
  recordedChunks = []
  const rec = new MediaRecorder(recorderStream, mimeType ? { mimeType } : undefined)
  const resolvedMime = rec.mimeType || mimeType || 'audio/webm'
  const ext = resolvedMime.includes('mp4') ? 'm4a' : resolvedMime.includes('ogg') ? 'ogg' : 'webm'
  recordingFilename = `studio_recording_${Date.now()}.${ext}`

  rec.ondataavailable = (e) => {
    if (e.data && e.data.size > 0) recordedChunks.push(e.data)
  }

  rec.onstop = async () => {
    const blob = new Blob(recordedChunks, { type: resolvedMime })
    recordedChunks = []
    teardownAudio()
    if (blob.size > 0) {
      await submitForEnhancement(blob, recordingFilename)
    }
  }

  rec.start()
  mediaRecorder = rec
}

/* ---------- Start / stop / pause ---------- */
const startStudioRecording = async () => {
  if (isStarting.value || isEnhancing.value) return
  micError.value = ''
  uploadError.value = ''
  isStarting.value = true

  try {
    await buildAudioGraph()
    mimeType = pickMimeType()

    startedAt = Date.now()
    totalPausedMs = 0
    elapsed.value = 0
    startSingleRecorder()

    isRecording.value = true
    isPaused.value = false

    clearInterval(timerId)
    timerId = setInterval(() => {
      if (isPaused.value) return
      const recordedMs = Date.now() - startedAt - totalPausedMs
      elapsed.value = Math.floor(recordedMs / 1000)
    }, 250)
  } catch (err) {
    console.error('Studio recording error:', err)
    teardownAudio()
    micError.value =
      err && err.name === 'NotAllowedError'
        ? 'Microphone access was blocked. Allow it in your browser settings.'
        : err && err.name === 'NotFoundError'
          ? 'No microphone was found.'
          : err && err.name === 'NotSupportedError'
            ? 'This browser cannot record in a supported audio format.'
            : 'Could not start the microphone on this device.'
  } finally {
    isStarting.value = false
  }
}

const stopStudioRecording = () => {
  clearInterval(timerId)
  const rec = mediaRecorder
  mediaRecorder = null

  if (rec && rec.state !== 'inactive') {
    rec.stop() // onstop submits the single finished recording for enhancement
  } else {
    teardownAudio()
  }

  isRecording.value = false
  isPaused.value = false
  elapsed.value = 0
}

const toggleRecording = () => {
  if (!isRecording.value) startStudioRecording()
  else stopStudioRecording()
}

const togglePause = () => {
  if (!isRecording.value || !mediaRecorder) return

  if (isPaused.value) {
    totalPausedMs += Date.now() - pauseStartedAt
    if (mediaRecorder.state === 'paused') mediaRecorder.resume()
    isPaused.value = false
  } else {
    pauseStartedAt = Date.now()
    if (mediaRecorder.state === 'recording') mediaRecorder.pause()
    isPaused.value = true
  }
}

/* ---------- Processing wave (shown while enhancing) ---------- */
const waveRef = ref(null)

const drawWave = (now) => {
  const canvas = waveRef.value
  if (!canvas) return

  const w = canvas.clientWidth
  const h = canvas.clientHeight
  const dpr = Math.min(window.devicePixelRatio || 1, 2)
  if (canvas.width !== Math.round(w * dpr)) {
    canvas.width = Math.round(w * dpr)
    canvas.height = Math.round(h * dpr)
  }
  const ctx = canvas.getContext('2d')
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  ctx.clearRect(0, 0, w, h)

  // Theme colours are read every frame, so switching themes just works
  const css = getComputedStyle(canvas)
  const color = (name) => css.getPropertyValue(name).trim() || css.color
  const paint = ctx.createLinearGradient(0, 0, w, 0)
  paint.addColorStop(0, color('--app-blue'))
  paint.addColorStop(0.25, color('--neon-lime'))
  paint.addColorStop(0.5, color('--light-blue'))
  paint.addColorStop(0.75, color('--neon-lime'))
  paint.addColorStop(1, color('--app-blue'))

  const time = now / 1000
  ctx.globalCompositeOperation = 'lighter'
  ctx.strokeStyle = ctx.fillStyle = paint

  for (let i = 0; i < 36; i++) {
    const k = i / 35
    ctx.beginPath()
    for (let n = 0; n <= 160; n++) {
      const u = n / 160
      const envelope = Math.exp(-(((u - 0.5) / 0.23) ** 2)) // tall middle, flat ends
      const x = u * w
      const y =
        h / 2 +
        h * 0.42 * envelope *
          Math.sin(u * 22 - time * 3 + k * 2.4) *
          Math.sin(u * 9 + time * 1.7 + k * 3) +
        Math.sin(u * 30 + time * 2 + i) * 3
      if (n) ctx.lineTo(x, y)
      else ctx.moveTo(x, y)
      // dotted mesh layer
      if (i % 3 === 0) {
        ctx.globalAlpha = 0.6
        ctx.fillRect(x, h / 2 + (y - h / 2) * 1.2, 1.4, 1.4)
      }
    }
    ctx.globalAlpha = i % 9 === 0 ? 0.85 : 0.22
    ctx.lineWidth = i % 9 === 0 ? 1.4 : 0.7
    ctx.stroke()
  }
  ctx.globalAlpha = 1
}

// With reduced motion the loop is off, so draw one still frame
watch(isEnhancing, (on) => on && drawWave(0), { flush: 'post' })

/* ---------- Studio visualizer: orbital ribbons + radial spectrum ---------- */
const RIBBONS = 14
const POINTS = 90
const BARS = 72

const ribbons = ref(Array.from({ length: RIBBONS }, () => ''))
const bars = ref('')
const ringDeg = ref(0)

let raf = 0
let last = 0
let t = 0
let speed = 0.35
let amp = 0.15
let level = 0

const buildRibbon = (t, i) => {
  const th = (i * Math.PI) / RIBBONS + t * 0.25
  const squash = 0.62 + 0.25 * Math.sin(t * 1.2 + i * 0.6)
  const R = 74 + 4 * Math.sin(t * 0.9 + i)
  const c = Math.cos(th)
  const s = Math.sin(th)
  let d = ''
  for (let n = 0; n <= POINTS; n++) {
    const a = (n / POINTS) * Math.PI * 2
    const wob = 1 + 0.06 * Math.sin(3 * a + t * 1.5 + i)
    const x = R * wob * Math.cos(a)
    const y = R * wob * squash * Math.sin(a)
    const px = 100 + x * c - y * s
    const py = 100 + x * s + y * c
    d += `${n ? 'L' : 'M'}${px.toFixed(1)},${py.toFixed(1)}`
  }
  return d + 'Z'
}

const buildBars = (t) => {
  const inner = 88
  let d = ''
  for (let k = 0; k < BARS; k++) {
    const a = (k / BARS) * Math.PI * 2
    const lv =
      Math.abs(Math.sin(k * 0.35 + t * 3) * Math.sin(k * 0.11 - t * 2.1)) * 0.7 +
      Math.abs(Math.sin(k * 1.7 + t * 5)) * 0.3
    const len = 2 + lv * amp * 13
    const cx = Math.cos(a)
    const sy = Math.sin(a)
    d += `M${(100 + cx * inner).toFixed(1)},${(100 + sy * inner).toFixed(1)}`
    d += `L${(100 + cx * (inner + len)).toFixed(1)},${(100 + sy * (inner + len)).toFixed(1)}`
  }
  return d
}

const readLevel = () => {
  if (!analyser || !levelBuf) {
    level *= 0.9
    return
  }
  analyser.getByteTimeDomainData(levelBuf)
  let sum = 0
  for (let i = 0; i < levelBuf.length; i++) {
    const x = (levelBuf[i] - 128) / 128
    sum += x * x
  }
  const rms = Math.sqrt(sum / levelBuf.length)
  const target = Math.min(1, Math.max(0, (rms - 0.015) * 6))
  level += (target - level) * (target > level ? 0.45 : 0.1)
}

const render = () => {
  ribbons.value = ribbons.value.map((_, i) => buildRibbon(t, i))
  bars.value = buildBars(t)
  ringDeg.value = -t * 18
}

const frame = (now) => {
  const dt = Math.min((now - last) / 1000, 0.05)
  last = now
  raf = requestAnimationFrame(frame)

  if (isEnhancing.value) {
    drawWave(now)
    return
  }

  readLevel()
  const live = isRecording.value && !isPaused.value
  const targetSpeed = live ? 0.8 + level * 1.4 : isRecording.value ? 0.08 : 0.35
  const targetAmp = live ? 0.2 + level * 0.9 : isRecording.value ? 0.05 : 0.15
  speed += (targetSpeed - speed) * 0.05
  amp += (targetAmp - amp) * 0.08
  t += dt * speed
  render()
}

onMounted(() => {
  render()
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
  last = performance.now()
  raf = requestAnimationFrame(frame)
})

onBeforeUnmount(() => {
  cancelAnimationFrame(raf)
  clearInterval(timerId)
  if (isRecording.value) stopStudioRecording()
  else teardownAudio()
})
</script>

<template>
  <div class="flex-1 flex flex-col items-center justify-center text-center max-w-2xl mx-auto my-auto py-8 relative">

    <!-- Hidden file input for uploading an audio file to /studio/enhance -->
    <input
      ref="fileInputRef"
      type="file"
      accept="audio/*"
      class="hidden"
      @change="handleFileSelected"
    />

    <!-- Auto-opening modal for cleaned audio playback, download, and deletion -->
    <CleanedAudioModal
      :is-open="isDetailsModalOpen"
      :track="activeCleanedTrack"
      @close="isDetailsModalOpen = false"
      @deleted="handleTrackDeleted"
    />

    <!-- SIDE PANEL DRAWER FOR CLEANED AUDIO TRACKS ONLY -->
    <div v-if="isDrawerOpen" class="fixed inset-0 z-50 flex">
      <div @click="isDrawerOpen = false" class="absolute inset-0 bg-black/60 backdrop-blur-sm transition-opacity"></div>

      <div class="relative w-80 max-w-full bg-darkBgMid border-r border-lightBlue/15 shadow-2xl p-5 flex flex-col z-10 h-full text-left">
        <div class="flex items-center justify-between pb-4 border-b border-lightBlue/10">
          <h3 class="font-bold text-sm text-lightBlue flex items-center gap-2">
            <svg class="w-4 h-4 text-neonLime" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10"></path>
            </svg>
            Cleaned Audio Tracks
          </h3>
          <button @click="isDrawerOpen = false" class="p-1 rounded-full text-lightBlue/60 hover:text-lightBlue hover:bg-white/5">
            <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"></path>
            </svg>
          </button>
        </div>

        <div class="flex-1 overflow-y-auto py-4 space-y-3">
          <p v-if="!savedCleanedTracks.length" class="text-xs text-lightBlue/45 py-6 text-center">
            No cleaned audio yet. Record or upload a clip to enhance it.
          </p>

          <div
            v-for="clip in savedCleanedTracks"
            :key="clip.id"
            @click="openCleanedTrackModal(clip); isDrawerOpen = false"
            class="p-3 bg-darkBgEnd/70 border border-lightBlue/10 rounded-xl hover:border-neonLime/40 transition-all cursor-pointer group"
          >
            <div class="flex items-center justify-between gap-2 mb-1">
              <h4 class="text-xs font-semibold text-lightBlue group-hover:text-neonLime transition-colors truncate">
                {{ clip.cleanedName }}
              </h4>
              <span class="text-[10px] font-mono text-neonLime shrink-0">MP3</span>
            </div>
            <div class="flex items-center justify-between mt-2 text-[9px] text-lightBlue/40">
              <span>{{ clip.createdAt }}</span>
              <span class="truncate max-w-[140px]">{{ clip.storagePath }}</span>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- Audio Studio Specific Header Text -->
    <div class="space-y-2 mb-6">
      <h1 class="text-3xl sm:text-4xl md:text-5xl font-extrabold text-lightBlue tracking-tight lg:pb-4">
        Hello, <span class="text-neonLime">{{ user?.name || 'Creator' }}</span>
      </h1>
      <p class="text-sm sm:text-base text-lightBlue/70 font-light">
        Record or upload studio audio with background noise removal.
      </p>
    </div>

    <!-- Studio Audio Enhancer Toggles (applied when a recording starts) -->
    <div class="flex items-center gap-4 mb-6 bg-darkBgMid/60 border border-lightBlue/10 rounded-full px-5 py-2 backdrop-blur-md">
      <label class="flex items-center space-x-2 text-xs text-lightBlue/80 cursor-pointer">
        <input type="checkbox" v-model="noiseRemoval" :disabled="isRecording || isEnhancing" class="rounded accent-neonLime bg-darkBgEnd border-lightBlue/20" />
        <span>Noise Removal</span>
      </label>
      <span class="text-lightBlue/20">|</span>
      <label class="flex items-center space-x-2 text-xs text-lightBlue/80 cursor-pointer">
        <input type="checkbox" v-model="audioEnhancer" :disabled="isRecording || isEnhancing" class="rounded accent-neonLime bg-darkBgEnd border-lightBlue/20" />
        <span>Audio Enhancer</span>
      </label>
    </div>

    <p v-if="micError" class="text-xs text-red-400 mb-4">{{ micError }}</p>
    <p v-if="uploadError" class="text-xs text-amber-400 mb-4">{{ uploadError }}</p>

    <!-- Recording timer -->
    <div
      :class="[
        'flex items-center gap-2 font-mono tabular-nums text-lg sm:text-xl tracking-widest transition-all duration-500 mb-2',
        isRecording ? 'text-neonLime opacity-100' : 'text-lightBlue/30 opacity-70'
      ]"
    >
      <span
        :class="[
          'w-2 h-2 rounded-full transition-colors duration-300',
          isRecording ? (isPaused ? 'bg-amber-400' : 'bg-red-500 animate-pulse') : 'bg-lightBlue/20'
        ]"
      ></span>
      {{ isPaused ? 'Paused — ' + timeLabel : timeLabel }}
    </div>

    <!-- Orbital Ribbon + Radial Spectrum Visualizer Container -->
    <div class="relative w-72 h-72 sm:w-96 sm:h-96 flex items-center justify-center my-2">

      <div
        :class="[
          'absolute inset-6 rounded-full filter blur-3xl bg-neonLime transition-all duration-700 pointer-events-none',
          (isRecording && !isPaused) || isEnhancing ? 'opacity-35 scale-110 animate-pulse' : 'opacity-15 scale-100'
        ]"
      ></div>

      <div
        v-for="ring in 3"
        :key="ring"
        :class="[
          'absolute rounded-full border border-neonLime/30 transition-opacity duration-700 pointer-events-none',
          isRecording && !isPaused ? 'animate-ping opacity-30' : 'opacity-0'
        ]"
        :style="getRingStyle(ring)"
      ></div>

      <!-- Processing wave: replaces the orb and mic while enhancing -->
      <canvas
        v-if="isEnhancing"
        ref="waveRef"
        aria-hidden="true"
        class="absolute top-0 h-full left-1/2 -translate-x-1/2 w-[94vw] max-w-2xl z-10 pointer-events-none"
      ></canvas>

      <svg v-show="!isEnhancing" viewBox="0 0 200 200" class="absolute inset-0 w-full h-full overflow-visible pointer-events-none">
        <defs>
          <linearGradient id="studioGrad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" style="stop-color: var(--light-blue); transition: stop-color 0.4s ease" />
            <stop offset="50%" style="stop-color: var(--neon-lime); transition: stop-color 0.4s ease" />
            <stop offset="100%" style="stop-color: var(--app-blue); transition: stop-color 0.4s ease" />
          </linearGradient>
          <filter id="studioGlow" x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation="4" />
          </filter>
        </defs>

        <g filter="url(#studioGlow)" opacity="0.8">
          <path
            v-for="(d, i) in ribbons"
            :key="'g' + i"
            :d="d"
            fill="none"
            stroke="url(#studioGrad)"
            stroke-width="2.5"
          />
        </g>

        <g style="mix-blend-mode: screen">
          <path
            v-for="(d, i) in ribbons"
            :key="'r' + i"
            :d="d"
            fill="none"
            stroke="url(#studioGrad)"
            :stroke-width="i % 2 === 0 ? 0.9 : 0.5"
            :opacity="0.45 + (i % 3) * 0.2"
          />
        </g>

        <circle
          cx="100" cy="100" r="84"
          fill="none"
          stroke="url(#studioGrad)"
          stroke-width="0.6"
          stroke-dasharray="1.5 5"
          stroke-linecap="round"
          opacity="0.7"
          :transform="'rotate(' + ringDeg + ' 100 100)'"
        />

        <path
          :d="bars"
          fill="none"
          stroke="url(#studioGrad)"
          stroke-width="1.6"
          stroke-linecap="round"
          opacity="0.95"
        />
      </svg>

      <!-- Center Studio Mic Button -->
      <button
        v-show="!isEnhancing"
        @click="toggleRecording"
        :disabled="isStarting || isEnhancing"
        :class="[
          'absolute z-20 w-20 h-20 sm:w-24 sm:h-24 rounded-full flex items-center justify-center transition-all duration-300 shadow-2xl group border disabled:opacity-60',
          isRecording
            ? 'bg-red-500 border-red-400 text-white shadow-red-500/40 scale-105' + (isPaused ? '' : ' animate-pulse')
            : 'bg-neonLime border-neonLime/50 text-darkBgEnd shadow-neonLime/20 hover:scale-110'
        ]"
        :title="isRecording ? 'Stop Recording' : 'Start Studio Recording'"
      >
        <svg class="w-8 h-8 sm:w-10 sm:h-10 transition-transform duration-200 group-hover:scale-110" fill="currentColor" viewBox="0 0 24 24">
          <path v-if="!isRecording" d="M12 14c1.66 0 3-1.34 3-3V5c0-1.66-1.34-3-3-3S9 3.34 9 5v6c0 1.66 1.34 3 3 3z"></path>
          <path v-if="!isRecording" d="M17 11c0 2.76-2.24 5-5 5s-5-2.24-5-5H5c0 3.53 2.61 6.43 6 6.92V21h2v-3.08c3.39-.49 6-3.39 6-6.92h-2z"></path>
          <rect v-if="isRecording" x="7" y="7" width="10" height="10" rx="2"></rect>
        </svg>
      </button>

    </div>

    <!-- BOTTOM CONTROLS -->
    <div class="relative z-30 flex items-center gap-4 mt-2">
      <!-- Left Side: Cleaned Tracks Drawer Toggle Button -->
      <button
        @click="isDrawerOpen = true"
        class="w-12 h-12 rounded-full bg-darkBgMid/80 border border-lightBlue/15 hover:border-neonLime/50 text-lightBlue flex items-center justify-center shadow-xl transition-all hover:scale-105 group"
        title="View Cleaned Audio Tracks"
      >
        <svg class="w-5 h-5 text-lightBlue/80 group-hover:text-neonLime transition-colors" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="2">
          <path stroke-linecap="round" stroke-linejoin="round" d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10"></path>
        </svg>
      </button>

      <!-- Center/Right: Upload Audio File Button -->
      <button
        @click="triggerFilePicker"
        :disabled="isRecording || isEnhancing"
        class="h-12 px-4 rounded-full bg-darkBgMid/80 border border-lightBlue/15 hover:border-neonLime/50 disabled:opacity-50 text-lightBlue text-xs font-semibold flex items-center gap-2 shadow-xl transition-all hover:scale-105 group"
        title="Upload Audio File to Clean"
      >
        <svg class="w-4 h-4 text-neonLime" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="2">
          <path stroke-linecap="round" stroke-linejoin="round" d="M4 16v2a2 2 0 002 2h12a2 2 0 002-2v-2M7 10l5-5m0 0l5 5m-5-5v12" />
        </svg>
        <span>Upload Audio</span>
      </button>

      <!-- Pause / Resume Button (Only visible while recording) -->
      <button
        v-if="isRecording"
        @click="togglePause"
        class="w-12 h-12 rounded-full bg-darkBgMid/80 border border-lightBlue/15 hover:border-amber-400 text-lightBlue flex items-center justify-center shadow-xl transition-all hover:scale-105 group"
        :title="isPaused ? 'Resume Recording' : 'Pause Recording'"
      >
        <svg v-if="isPaused" class="w-5 h-5 text-amber-400" fill="currentColor" viewBox="0 0 24 24">
          <path d="M8 5v14l11-7z"></path>
        </svg>
        <svg v-else class="w-5 h-5 text-lightBlue/80 group-hover:text-amber-400" fill="currentColor" viewBox="0 0 24 24">
          <path d="M6 19h4V5H6v14zm8-14v14h4V5h-4z"></path>
        </svg>
      </button>
    </div>

    <!-- Status Text -->
    <p class="mt-4 text-xs tracking-widest uppercase font-semibold text-lightBlue/50">
      {{
        isEnhancing
          ? 'Cleaning & enhancing studio audio...'
          : isRecording
            ? (isPaused ? 'Studio recording paused' : 'Studio recording active...')
            : 'Tap mic or upload audio to clean'
      }}
    </p>

  </div>
</template>