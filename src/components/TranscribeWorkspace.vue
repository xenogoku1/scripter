<script setup>
import { ref, onMounted, onBeforeUnmount } from 'vue'
import api from '@/services/api'
import TranscriptDetails from '@/components/TranscriptDetails.vue'

defineProps({
  user: Object
})

/* ---------- Recording & Pause State ---------- */
const isRecording = ref(false)
const isPaused = ref(false)
const isStarting = ref(false)
const isTranscribing = ref(false)
const micError = ref('')
const uploadError = ref('')
const elapsed = ref(0) // seconds recorded

const audioFileInputRef = ref(null)
const pendingUploadTitle = ref('')
const MAX_UPLOAD_BYTES = 25 * 1024 * 1024 // 25 MB safety check

/* ---------- Draft & Saved Transcripts State ---------- */
const DRAFT_STORAGE_KEY = 'scripter_active_draft'
const transcriptSegments = ref({}) // { [chunkIndex]: { chunk_index, raw_text, cleaned_script, model_used, is_final } }
const activeRecordingSeconds = ref(0)

// Side panel drawer & real saved transcripts
const isDrawerOpen = ref(false)
const savedTranscripts = ref([])
const isLoadingTranscripts = ref(false)
const selectedTranscript = ref(null)

// 3-dots menu & delete state in drawer
const openMenuId = ref(null)
const deletingTranscriptId = ref(null)
const drawerError = ref('')

const toggleItemMenu = (id, event) => {
  event.stopPropagation()
  openMenuId.value = openMenuId.value === id ? null : id
}

const closeItemMenu = () => {
  openMenuId.value = null
}

const editingId = ref(null)
const renameValue = ref('')
const isRenaming = ref(false)
const vFocus = { mounted: (el) => { el.focus(); el.select() } }

const startRename = (item) => {
  openMenuId.value = null
  drawerError.value = ''
  editingId.value = item.id
  renameValue.value = item.title || ''
}

const cancelRename = () => {
  editingId.value = null
}

const saveRename = async (item) => {
  if (isRenaming.value) return
  const title = renameValue.value.trim()
  if (!title || title === item.title) return cancelRename()

  isRenaming.value = true
  drawerError.value = ''
  try {
    const res = await api.updateTranscript(item.id, { title })
    const updated = res?.data?.transcript
    if (!updated) throw new Error('Could not rename transcript.')
    handleTranscriptUpdated(updated)
    cancelRename()
  } catch (err) {
    drawerError.value = err?.response?.data?.detail || err?.message || 'Could not rename transcript.'
  } finally {
    isRenaming.value = false
  }
}

const handleOpenTranscript = (item) => {
  if (editingId.value === item.id) return
  openMenuId.value = null
  selectedTranscript.value = item
  isDrawerOpen.value = false

}

const handleDeleteTranscript = async (item, event) => {
  event?.stopPropagation()
  if (!item?.id || deletingTranscriptId.value) return

  openMenuId.value = null
  drawerError.value = ''
  deletingTranscriptId.value = item.id

  try {
    await api.deleteTranscript(item.id)
    savedTranscripts.value = savedTranscripts.value.filter((t) => t.id !== item.id)
    if (selectedTranscript.value?.id === item.id) {
      selectedTranscript.value = null
    }
  } catch (err) {
    console.error('Failed to delete transcript:', err)
    drawerError.value =
      err?.response?.data?.detail ||
      err?.message ||
      'Could not delete transcript.'
  } finally {
    deletingTranscriptId.value = null
  }
}

const formatDuration = (totalSeconds = 0) => {
  const s = Math.max(0, Math.floor(Number(totalSeconds) || 0))
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const sec = s % 60
  if (h > 0) {
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`
  }
  return `${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`
}

const formatRelativeDate = (dateInput) => {
  if (!dateInput) return ''
  const target = new Date(dateInput)
  if (Number.isNaN(target.getTime())) return ''

  const now = new Date()
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const startOfTarget = new Date(target.getFullYear(), target.getMonth(), target.getDate())
  const diffDays = Math.round((startOfToday - startOfTarget) / (1000 * 60 * 60 * 24))

  const timeFormatted = target.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })

  if (diffDays === 0) return `Today, ${timeFormatted}`
  if (diffDays === 1) return 'Yesterday'
  return target.toLocaleDateString([], { month: 'short', day: 'numeric' })
}

const timeLabel = () => formatDuration(elapsed.value)

/* ---------- LocalStorage Draft Helpers ---------- */
const saveDraftToLocalStorage = () => {
  try {
    const payload = {
      sessionId,
      updatedAt: Date.now(),
      segments: transcriptSegments.value
    }
    localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(payload))
  } catch (err) {
    console.error('Failed to save transcript draft to localStorage:', err)
  }
}

const loadDraftFromLocalStorage = () => {
  try {
    const raw = localStorage.getItem(DRAFT_STORAGE_KEY)
    if (!raw) return
    const parsed = JSON.parse(raw)
    if (parsed && parsed.segments && typeof parsed.segments === 'object') {
      transcriptSegments.value = parsed.segments
      if (parsed.sessionId) sessionId = parsed.sessionId
    }
  } catch (err) {
    console.error('Failed to read transcript draft from localStorage:', err)
  }
}

const clearDraftStorage = () => {
  try {
    localStorage.removeItem(DRAFT_STORAGE_KEY)
  } catch (err) {
    console.error('Failed to clear transcript draft from localStorage:', err)
  }
}

/* ---------- Supabase Transcripts Persistence ---------- */
const fetchSavedTranscripts = async () => {
  isLoadingTranscripts.value = true
  drawerError.value = ''
  try {
    const res = await api.getTranscripts()
    savedTranscripts.value = res?.data?.transcripts || []
  } catch (err) {
    console.error('Failed to load transcripts from Supabase:', err)
  } finally {
    isLoadingTranscripts.value = false
  }
}

const persistCompletedTranscript = async (durationSec, customTitle = '') => {
  const ordered = Object.values(transcriptSegments.value).sort((a, b) => a.chunk_index - b.chunk_index)
  const cleanedText = ordered
    .map((s) => (s.cleaned_script || s.raw_text || '').trim())
    .filter(Boolean)
    .join('\n\n')
  const rawText = ordered
    .map((s) => (s.raw_text || '').trim())
    .filter(Boolean)
    .join('\n\n')

  if (!cleanedText && !rawText) {
    transcriptSegments.value = {}
    pendingUploadTitle.value = ''
    clearDraftStorage()
    isTranscribing.value = false
    return
  }

  const nowLabel = new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
  const title = (customTitle || '').trim() || `Transcript · ${nowLabel}`

  try {
    const res = await api.createTranscript({
      session_id: sessionId,
      title,
      cleaned_text: cleanedText,
      raw_text: rawText,
      duration_seconds: durationSec
    })
    const created = res?.data?.transcript
    if (created) {
      savedTranscripts.value = [created, ...savedTranscripts.value]
      isDrawerOpen.value = false
      selectedTranscript.value = created
    }
  } catch (err) {
    console.error('Failed to save transcript to Supabase:', err)
    uploadError.value = 'Transcribed, but failed to save to Supabase.'
  } finally {
    transcriptSegments.value = {}
    pendingUploadTitle.value = ''
    clearDraftStorage()
    isTranscribing.value = false
  }
}

const handleTranscriptUpdated = (updated) => {
  savedTranscripts.value = savedTranscripts.value.map((item) =>
    item.id === updated.id ? updated : item
  )
  if (selectedTranscript.value?.id === updated.id) {
    selectedTranscript.value = updated
  }
}

/* ---------- Upload Existing Audio File ---------- */
const triggerAudioUpload = () => {
  if (isRecording.value || isTranscribing.value || isStarting.value) return
  audioFileInputRef.value?.click()
}

const estimateAudioDurationSeconds = (file) =>
  new Promise((resolve) => {
    try {
      const audio = document.createElement('audio')
      const url = URL.createObjectURL(file)
      audio.preload = 'metadata'
      audio.onloadedmetadata = () => {
        const dur = Number.isFinite(audio.duration) ? Math.round(audio.duration) : 0
        URL.revokeObjectURL(url)
        resolve(dur)
      }
      audio.onerror = () => {
        URL.revokeObjectURL(url)
        resolve(0)
      }
      audio.src = url
    } catch {
      resolve(0)
    }
  })

const handleAudioFileSelected = async (event) => {
  const file = event.target.files?.[0]
  event.target.value = ''
  if (!file) return

  micError.value = ''
  uploadError.value = ''

  if (file.size > MAX_UPLOAD_BYTES) {
    uploadError.value = 'Audio file is larger than 25 MB. Please choose a smaller clip.'
    return
  }

  // Reset any in-progress draft and start a fresh transcription session for the uploaded file
  transcriptSegments.value = {}
  clearDraftStorage()
  sessionId = window.crypto && crypto.randomUUID ? crypto.randomUUID() : String(Date.now())

  const baseTitle = file.name.replace(/\.[^/.]+$/, '').trim() || 'Uploaded Audio'
  pendingUploadTitle.value = baseTitle

  const durationSec = await estimateAudioDurationSeconds(file)
  activeRecordingSeconds.value = durationSec
  isTranscribing.value = true

  try {
    const formData = new FormData()
    formData.append('audio_chunk', file, file.name)
    formData.append('session_id', sessionId)
    formData.append('chunk_index', '0')
    formData.append('is_final', 'true')

    const response = await api.transcribeChunk(formData)
    const data = response?.data ?? response

    transcriptSegments.value = {
      0: {
        chunk_index: 0,
        raw_text: data?.raw_text || '',
        cleaned_script: data?.cleaned_script || '',
        model_used: data?.model_used || '',
        is_final: true
      }
    }

    await persistCompletedTranscript(activeRecordingSeconds.value, pendingUploadTitle.value)
  } catch (err) {
    console.error('Audio file transcription error:', err)
    uploadError.value =
      err?.response?.data?.detail ||
      err?.message ||
      'Could not transcribe uploaded audio.'
    isTranscribing.value = false
    pendingUploadTitle.value = ''
  }
}

/* ---------- Config ---------- */
const SEGMENT_MS = 5 * 60 * 1000 // a new self-contained audio file every 5 minutes

/* ---------- Audio Graph & MediaRecorder State ---------- */
let stream = null
let audioCtx = null
let source = null
let analyser = null
let timeData = null
let freqData = null
let recorderStream = null
let mimeType = ''

let mediaRecorder = null
let segmentIndex = 0
let segmentStartMs = 0
let sessionId = ''

let timerId = 0
let startedAt = 0
let totalPausedMs = 0
let pauseStartedAt = 0

const level = ref(0)
const pitch = ref(0)
const rec = ref(0)

const pickMimeType = () => {
  const options = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus']
  return options.find((m) => window.MediaRecorder && MediaRecorder.isTypeSupported(m)) || ''
}

const teardownAudio = () => {
  if (stream) stream.getTracks().forEach((tr) => tr.stop())
  if (source) source.disconnect()
  if (audioCtx && audioCtx.state !== 'closed') audioCtx.close()
  stream = audioCtx = source = analyser = timeData = freqData = recorderStream = null
}

const buildAudioGraph = async () => {
  stream = await navigator.mediaDevices.getUserMedia({
    audio: { 
      deviceId: { ideal: localStorage.getItem('scripter_selected_mic_id') || undefined },
      echoCancellation: true,
      noiseSuppression: true, 
      autoGainControl: true, 
      channelCount: 1 
    }
  })

  audioCtx = new (window.AudioContext || window.webkitAudioContext)()
  if (audioCtx.state === 'suspended') await audioCtx.resume()

  analyser = audioCtx.createAnalyser()
  analyser.fftSize = 1024
  analyser.smoothingTimeConstant = 0.5

  source = audioCtx.createMediaStreamSource(stream)
  source.connect(analyser)

  timeData = new Uint8Array(analyser.fftSize)
  freqData = new Uint8Array(analyser.frequencyBinCount)

  const dest = audioCtx.createMediaStreamDestination()
  source.connect(dest)
  recorderStream = dest.stream
}

/* ---------- Segmented Recording ---------- */
const beginSegment = (startMs) => {
  const recObj = new MediaRecorder(recorderStream, mimeType ? { mimeType } : undefined)
  recObj.meta = { index: segmentIndex++, final: false, chunks: [] }

  recObj.ondataavailable = (e) => {
    if (e.data && e.data.size > 0) recObj.meta.chunks.push(e.data)
  }

  recObj.onstop = () => {
    const { index, final, chunks } = recObj.meta
    if (chunks.length) {
      enqueueUpload(new Blob(chunks, { type: recObj.mimeType || mimeType }), index, final)
    } else if (final) {
      persistCompletedTranscript(activeRecordingSeconds.value, pendingUploadTitle.value)
      teardownAudio()
    }
  }

  recObj.start()
  mediaRecorder = recObj
  segmentStartMs = startMs
}

const rotateSegment = (recordedMs) => {
  const prev = mediaRecorder
  beginSegment(recordedMs)
  if (prev && prev.state !== 'inactive') prev.stop()
}

/* ---------- Upload Queue ---------- */
const uploadQueue = []
const failedChunks = []
let isUploading = false
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

const uploadAudioChunk = async ({ blob, index, final }) => {
  const ext = blob.type.includes('mp4') ? 'm4a' : blob.type.includes('ogg') ? 'ogg' : 'webm'
  const formData = new FormData()
  formData.append('audio_chunk', blob, `transcribe_chunk_${index}.${ext}`)
  formData.append('session_id', sessionId)
  formData.append('chunk_index', String(index))
  formData.append('is_final', String(final))

  const response = await api.transcribeChunk(formData)
  const data = response?.data ?? response

  if (data) {
    const idx = data.chunk_index ?? index
    transcriptSegments.value = {
      ...transcriptSegments.value,
      [idx]: {
        chunk_index: idx,
        raw_text: data.raw_text || '',
        cleaned_script: data.cleaned_script || '',
        model_used: data.model_used || '',
        is_final: Boolean(data.is_final ?? final)
      }
    }

    if (!final) {
      saveDraftToLocalStorage()
    }
  }
}

const processQueue = async () => {
  if (isUploading) return
  isUploading = true
  while (uploadQueue.length) {
    const item = uploadQueue[0]
    try {
      await uploadAudioChunk(item)
      uploadQueue.shift()
      if (item.final && uploadQueue.length === 0) {
        await persistCompletedTranscript(activeRecordingSeconds.value, pendingUploadTitle.value)
      }
    } catch (err) {
      item.tries++
      if (item.tries >= 3) {
        uploadQueue.shift()
        failedChunks.push(item)
        uploadError.value = `Part ${item.index + 1} upload failed.`
        isTranscribing.value = false
        console.error('Chunk upload error:', err)
      } else {
        await sleep(1500 * item.tries)
      }
    }
  }
  isUploading = false
}

const enqueueUpload = (blob, index, final) => {
  if (final) {
    isTranscribing.value = true
  }
  uploadQueue.push({ blob, index, final, tries: 0 })
  processQueue()
}

/* ---------- Recording Controls ---------- */
const toggleRecording = async () => {
  if (isStarting.value || isTranscribing.value) return
  micError.value = ''
  uploadError.value = ''

  if (!isRecording.value) {
    transcriptSegments.value = {}
    pendingUploadTitle.value = ''
    clearDraftStorage()
    activeRecordingSeconds.value = 0
    isTranscribing.value = false
    isStarting.value = true
    try {
      await buildAudioGraph()
      mimeType = pickMimeType()
      sessionId = window.crypto && crypto.randomUUID ? crypto.randomUUID() : String(Date.now())
      segmentIndex = 0

      isRecording.value = true
      isPaused.value = false
      startedAt = Date.now()
      totalPausedMs = 0
      elapsed.value = 0

      beginSegment(0)

      clearInterval(timerId)
      timerId = setInterval(() => {
        if (isPaused.value) return
        const recordedMs = Date.now() - startedAt - totalPausedMs
        const sec = Math.floor(recordedMs / 1000)
        elapsed.value = sec
        activeRecordingSeconds.value = sec
        if (recordedMs - segmentStartMs >= SEGMENT_MS) rotateSegment(recordedMs)
      }, 250)
    } catch (err) {
      teardownAudio()
      micError.value =
        err && err.name === 'NotAllowedError'
          ? 'Microphone access was blocked. Allow it in your browser settings.'
          : 'Could not start the microphone on this device.'
    } finally {
      isStarting.value = false
    }
  } else {
    clearInterval(timerId)
    const recObj = mediaRecorder
    mediaRecorder = null
    isTranscribing.value = true

    if (recObj && recObj.state !== 'inactive') {
      recObj.meta.final = true
      recObj.stop()
    } else {
      await persistCompletedTranscript(activeRecordingSeconds.value, pendingUploadTitle.value)
      teardownAudio()
    }

    isRecording.value = false
    isPaused.value = false
    elapsed.value = 0
  }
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

/* ---------- Mic Analysis Loop ---------- */
const analyse = () => {
  if (!analyser || isPaused.value) {
    level.value *= 0.9
    return
  }

  analyser.getByteTimeDomainData(timeData)
  let sum = 0
  for (let i = 0; i < timeData.length; i++) {
    const x = (timeData[i] - 128) / 128
    sum += x * x
  }
  const rms = Math.sqrt(sum / timeData.length)
  const target = Math.min(1, Math.max(0, (rms - 0.015) * 6))
  level.value += (target - level.value) * (target > level.value ? 0.45 : 0.1)

  if (target > 0.08) {
    analyser.getByteFrequencyData(freqData)
    const binHz = audioCtx.sampleRate / analyser.fftSize
    const lo = Math.floor(80 / binHz)
    const hi = Math.min(freqData.length, Math.ceil(4000 / binHz))
    let num = 0
    let den = 0
    for (let i = lo; i < hi; i++) {
      num += i * binHz * freqData[i]
      den += freqData[i]
    }
    if (den > 0) {
      const centroid = num / den
      const norm = Math.min(1, Math.max(0, Math.log2(centroid / 150) / Math.log2(2500 / 150)))
      pitch.value += (norm - pitch.value) * 0.08
    }
  }
}

/* ---------- Morphing wave strands ---------- */
const STRANDS = 14
const CORE = 9
const POINTS = 120
const strands = ref(Array.from({ length: STRANDS }, () => ''))

let raf = 0
let last = 0
let t = 0
let speed = 0.4

const buildPath = (t, i) => {
  const r0 = rec.value
  const lv = level.value
  const pt = pitch.value

  const p = i * (0.22 + r0 * 0.2)
  const gain = 1 + lv * 1.4
  const base = 52 + r0 * 14 + lv * 8
  const fan = (i - (STRANDS - 1) / 2) * 0.7 * r0 * (1 + lv)

  let d = ''
  for (let n = 0; n <= POINTS; n++) {
    const a = (n / POINTS) * Math.PI * 2
    const r =
      base +
      fan +
      gain *
      (7 * ((1 - pt) * Math.sin(4 * a + t + p) + pt * Math.sin(6 * a - t * 1.2 + p)) +
        5 * Math.sin(3 * a - t * 1.3 + p * 1.5) +
        4 * Math.sin(2 * a + t * 0.7 - p))
    d += `${n ? 'L' : 'M'}${(100 + r * Math.cos(a)).toFixed(1)},${(100 + r * Math.sin(a)).toFixed(1)}`
  }
  return d + 'Z'
}

/* ---------- Processing wave (shown after stop, while transcribing) ---------- */
const WAVES = 8
const WAVE_POINTS = 90
const waves = ref(Array.from({ length: WAVES }, () => ''))
const proc = ref(0)
let wt = 0

const buildWave = (t, i) => {
  const ph = i * 0.55
  const pulse = 1 + 0.18 * Math.sin(t * 3)
  const strandScale = i % 2 ? 1 : 0.8

  let d = ''
  for (let n = 0; n <= WAVE_POINTS; n++) {
    const u = n / WAVE_POINTS
    const x = u * 200
    const bell = Math.pow(Math.sin(Math.PI * u), 1.6)
    const pockets = 0.55 + 0.45 * Math.abs(Math.sin(u * 7 - t * 0.9 + i * 0.2))
    const amp = 36 * bell * pockets * pulse * strandScale

    const y =
      100 +
      amp *
      (0.6 * Math.sin(u * 22 - t * 2.2 + ph) +
        0.4 * Math.sin(u * 13 + t * 1.5 - ph * 1.3))

    d += `${n ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)}`
  }
  return d
}

const renderWave = () => {
  waves.value = waves.value.map((_, i) => buildWave(wt, i))
}

const render = () => {
  if (proc.value < 0.99) {
    strands.value = strands.value.map((_, i) => buildPath(t, i))
  }
  if (proc.value > 0.01) renderWave()
}

const frame = (now) => {
  const dt = Math.min((now - last) / 1000, 0.05)
  last = now

  analyse()
  rec.value += ((isRecording.value && !isPaused.value ? 1 : 0) - rec.value) * 0.05
  proc.value += ((isTranscribing.value ? 1 : 0) - proc.value) * 0.06

  const target = 0.4 + rec.value * 0.5 + level.value * 1.8
  speed += (target - speed) * 0.08
  t += dt * speed
  wt += dt * 1.3

  render()
  raf = requestAnimationFrame(frame)
}

onMounted(() => {
  loadDraftFromLocalStorage()
  fetchSavedTranscripts()
  render()
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
  last = performance.now()
  raf = requestAnimationFrame(frame)
})

onBeforeUnmount(() => {
  cancelAnimationFrame(raf)
  clearInterval(timerId)
  if (isRecording.value) {
    const recObj = mediaRecorder
    mediaRecorder = null
    if (recObj && recObj.state !== 'inactive') {
      recObj.meta.final = true
      recObj.stop()
    } else {
      teardownAudio()
    }
  } else {
    teardownAudio()
  }
})
</script>

<template>
  <div class="flex-1 flex flex-col justify-between items-center max-w-md mx-auto w-full py-6 px-4 relative">

    <!-- Hidden file input for uploading existing audio to transcribe -->
    <input ref="audioFileInputRef" type="file" accept="audio/*" class="hidden" @change="handleAudioFileSelected" />

    <!-- SIDE PANEL DRAWER FOR SAVED TRANSCRIPTS -->
    <Teleport to="body">
      <div v-if="isDrawerOpen" class="fixed inset-0 z-[100] flex h-dvh">
        <!-- Backdrop -->
        <div @click="isDrawerOpen = false; closeItemMenu()"
          class="absolute inset-0 bg-black/60 backdrop-blur-sm transition-opacity">
        </div>

        <!-- Drawer Content -->
        <div @click="closeItemMenu"
          class="relative w-80 max-w-full bg-darkBgMid border-r border-lightBlue/15 shadow-2xl p-5 flex flex-col z-10 h-full">
          <div class="flex items-center justify-between pb-4 border-b border-lightBlue/10">
            <h3 class="font-bold text-sm text-lightBlue flex items-center gap-2">
              <svg class="w-4 h-4 text-neonLime" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
                  d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
              </svg>
              Saved Transcripts
            </h3>
            <button @click="isDrawerOpen = false; closeItemMenu()"
              class="p-1 rounded-full text-lightBlue/60 hover:text-lightBlue hover:bg-white/5">
              <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>

          <p v-if="drawerError" class="text-[11px] text-red-400 pt-3">
            {{ drawerError }}
          </p>

          <!-- List of Transcripts -->
          <div class="flex-1 overflow-y-auto py-4 space-y-3">
            <p v-if="isLoadingTranscripts" class="text-xs text-lightBlue/50 text-center py-6">
              Loading transcripts...
            </p>
            <p v-else-if="!savedTranscripts.length" class="text-xs text-lightBlue/50 text-center py-6">
              No saved transcripts yet. Finish a recording or upload audio to save one here.
            </p>
            <div v-for="item in savedTranscripts" :key="item.id" @click="handleOpenTranscript(item)"
              class="relative p-3 bg-darkBgEnd/70 border border-lightBlue/10 rounded-xl hover:border-neonLime/40 transition-all cursor-pointer group">
              <div class="flex items-start justify-between gap-2 mb-1">

                <form v-if="editingId === item.id" @submit.prevent="saveRename(item)" @click.stop
                  class="flex-1 min-w-0 space-y-2">
                  <input v-model="renameValue" v-focus maxlength="100" @keydown.esc="cancelRename"
                    class="w-full rounded-md bg-darkBgMid border border-lightBlue/20 px-2 py-1 text-xs text-lightBlue focus:border-neonLime focus:outline-none" />
                  <div class="flex gap-3 text-[11px]">
                    <button type="submit" :disabled="isRenaming" class="text-neonLime disabled:opacity-50">Save</button>
                    <button type="button" @click="cancelRename" class="text-lightBlue/60">Cancel</button>
                  </div>
                </form>
                <h4 v-else
                  class="text-xs font-semibold text-lightBlue group-hover:text-neonLime transition-colors truncate pr-1">
                  {{ item.title }}
                </h4>

                <div class="flex items-center gap-1.5 shrink-0 relative">
                  <span class="text-[10px] font-mono text-neonLime">
                    {{ formatDuration(item.duration_seconds) }}
                  </span>

                  <!-- 3-Dots Menu Trigger -->
                  <button type="button" :disabled="deletingTranscriptId === item.id"
                    @click="toggleItemMenu(item.id, $event)"
                    class="p-1 rounded-md text-lightBlue/60 hover:text-lightBlue hover:bg-white/10 disabled:opacity-40 transition-colors"
                    title="Transcript options">
                    <svg class="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
                      <circle cx="12" cy="5" r="1.8" />
                      <circle cx="12" cy="12" r="1.8" />
                      <circle cx="12" cy="19" r="1.8" />
                    </svg>
                  </button>

                  <!-- Dropdown Menu -->
                  <div v-if="openMenuId === item.id" @click.stop
                    class="absolute right-0 top-7 z-20 w-32 bg-darkBgMid border border-lightBlue/15 rounded-lg shadow-xl py-1 text-left">
                    <button type="button" @click="startRename(item)"
                      class="w-full px-3 py-1.5 text-xs text-lightBlue hover:bg-white/5 flex items-center gap-2 transition-colors">
                      Rename
                    </button>
                    <button type="button" :disabled="deletingTranscriptId === item.id"
                      @click="handleDeleteTranscript(item, $event)"
                      class="w-full px-3 py-1.5 text-xs text-red-400 hover:bg-red-500/10 disabled:opacity-50 flex items-center gap-2 transition-colors">
                      {{ deletingTranscriptId === item.id ? 'Deleting...' : 'Delete' }}
                    </button>
                  </div>
                </div>
              </div>

              <p class="text-[11px] text-lightBlue/60 line-clamp-2 mb-2">
                {{ item.cleaned_text || item.raw_text }}
              </p>
              <span class="text-[9px] text-lightBlue/40">
                {{ formatRelativeDate(item.created_at) }}
              </span>
            </div>
          </div>
        </div>
      </div>
    </Teleport>

    <!-- SAVED TRANSCRIPT DETAIL VIEW -->
    <TranscriptDetails :transcript="selectedTranscript" :format-duration="formatDuration"
      :format-relative-date="formatRelativeDate" @close="selectedTranscript = null"
      @updated="handleTranscriptUpdated" />

    <!-- 1. TOP HEADER SECTION -->
    <div class="space-y-2 mb-6">
      <h1 class="text-3xl sm:text-4xl md:text-5xl font-extrabold text-lightBlue tracking-tight lg:pb-4">
        Hello, <span class="text-neonLime">{{ user?.name }}</span>
      </h1>
      <p class="text-xs sm:text-sm text-lightBlue/70 font-light">
        Record or upload audio for smart voice transcription.
      </p>
    </div>

    <!-- 2. MIDDLE: VOICE-REACTIVE GLOWING WAVE VISUALIZER -->
    <div class="relative w-full max-w-[358px] sm:max-w-[403px] aspect-square flex items-center justify-center my-auto">

      <!-- Ambient Glow Backdrop -->
      <div class="absolute inset-0 rounded-full filter blur-3xl bg-neonLime pointer-events-none" :style="{
        transform: `scale(${1 + rec * 0.25 + level * 0.35})`,
        opacity: (0.2 + rec * 0.12 + level * 0.25) * (1 - proc)
      }"></div>

      <!-- Multi-strand morphing ribbon ring (fades out after stop) -->
      <svg viewBox="0 0 200 200" class="absolute inset-0 w-full h-full overflow-visible pointer-events-none"
        :style="{ opacity: 1 - proc }">
        <defs>
          <linearGradient id="ringGrad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" style="stop-color: var(--light-blue); transition: stop-color 0.4s ease" />
            <stop offset="50%" style="stop-color: var(--neon-lime); transition: stop-color 0.4s ease" />
            <stop offset="100%" style="stop-color: var(--app-blue); transition: stop-color 0.4s ease" />
          </linearGradient>
          <filter id="glowSoft" x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation="5" />
          </filter>
        </defs>

        <g filter="url(#glowSoft)" opacity="0.85">
          <path v-for="(d, i) in strands" :key="'g' + i" :d="d" fill="none" stroke="url(#ringGrad)"
            :stroke-width="3 + rec * 1.5" :opacity="i < CORE ? 1 : rec" />
        </g>

        <g style="mix-blend-mode: screen">
          <path v-for="(d, i) in strands" :key="'s' + i" :d="d" fill="none" stroke="url(#ringGrad)"
            :stroke-width="i % 3 === 0 ? 1.1 : 0.6" :opacity="(0.35 + (i % 4) * 0.18) * (i < CORE ? 1 : rec)" />
        </g>
      </svg>

      <!-- Processing waveform (fades in after stop, while transcribing) -->
      <svg viewBox="0 0 200 200" class="absolute inset-0 w-full h-full overflow-visible pointer-events-none"
        :style="{ opacity: proc }">
        <defs>
          <linearGradient id="waveGrad" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="200" y2="0">
            <stop offset="0%" style="stop-color: var(--app-blue)" />
            <stop offset="50%" style="stop-color: var(--light-blue)" />
            <stop offset="100%" style="stop-color: var(--app-blue)" />
          </linearGradient>
          <filter id="waveGlow" x="-20%" y="-50%" width="140%" height="200%">
            <feGaussianBlur stdDeviation="4" />
          </filter>
        </defs>

        <g filter="url(#waveGlow)" opacity="0.8">
          <path v-for="(d, i) in waves" :key="'wg' + i" :d="d" fill="none" stroke="url(#waveGrad)" stroke-width="3" />
        </g>
        <g style="mix-blend-mode: screen">
          <path v-for="(d, i) in waves" :key="'ws' + i" :d="d" fill="none" stroke="url(#waveGrad)"
            :stroke-width="i % 3 === 0 ? 1.1 : 0.6" :opacity="0.4 + (i % 4) * 0.15" />
        </g>
      </svg>

      <!-- Timer above the playhead (after stop) -->
      <div class="absolute inset-x-0 top-[14%] flex justify-center pointer-events-none" :style="{ opacity: proc }">
        <p class="font-mono tabular-nums text-xs sm:text-sm text-neonLime tracking-widest">
          {{ formatDuration(activeRecordingSeconds) }}
        </p>
      </div>

      <!-- Center: capturing audio + timer -->
      <div :class="[
        'absolute inset-0 flex flex-col items-center justify-center pointer-events-none transition-opacity duration-500',
        isRecording ? 'opacity-100' : 'opacity-0'
      ]">
        <p class="flex items-center gap-2 text-lg sm:text-xl font-semibold text-lightBlue tracking-tight">
          <span :class="['w-2 h-2 rounded-full', isPaused ? 'bg-amber-400' : 'bg-neonLime animate-pulse']"></span>
          {{ isPaused ? 'Recording paused' : 'Capturing audio' }}
        </p>
        <p class="mt-1 font-mono tabular-nums text-sm sm:text-base text-neonLime tracking-widest">
          {{ timeLabel() }}
        </p>
      </div>

    </div>

    <!-- 3. BOTTOM: CONTROLS (HISTORY DRAWER BUTTON + UPLOAD AUDIO + LARGE MIC + PAUSE BUTTON) -->
    <div class="relative z-10 w-full pb-4 flex flex-col items-center">
      <p v-if="micError" class="text-xs text-red-400 text-center pb-3">{{ micError }}</p>
      <p v-if="uploadError" class="text-xs text-amber-400 text-center pb-3">{{ uploadError }}</p>
      <p v-if="isTranscribing" class="text-xs text-neonLime text-center pb-3">
        Transcribing & saving...
      </p>

      <div class="flex items-center gap-3 sm:gap-4">
        <!-- Left Side: History Drawer Toggle Button -->
        <button @click="isDrawerOpen = true"
          class="w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-darkBgMid/80 border border-lightBlue/15 hover:border-neonLime/50 text-lightBlue flex items-center justify-center shadow-xl transition-all hover:scale-105 group"
          title="View Saved Transcripts">
          <svg class="w-5 h-5 text-lightBlue/80 group-hover:text-neonLime transition-colors" fill="none"
            stroke="currentColor" viewBox="0 0 24 24" stroke-width="2">
            <path stroke-linecap="round" stroke-linejoin="round"
              d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
          </svg>
        </button>

        <!-- Upload Audio File Button -->
        <button type="button" @click="triggerAudioUpload" :disabled="isRecording || isTranscribing || isStarting"
          class="h-12 px-4 rounded-full bg-darkBgMid/80 border border-lightBlue/15 hover:border-neonLime/50 disabled:opacity-45 text-lightBlue text-xs font-semibold flex items-center gap-2 shadow-xl transition-all hover:scale-105 group"
          title="Upload an audio file to transcribe">
          <svg class="w-4 h-4 text-neonLime" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="2">
            <path stroke-linecap="round" stroke-linejoin="round"
              d="M4 16v2a2 2 0 002 2h12a2 2 0 002-2v-2M7 10l5-5m0 0l5 5m-5-5v12" />
          </svg>
          <span>Upload</span>
        </button>

        <!-- Center: Large Prominent Circular Mic / Stop Button -->
        <button @click="toggleRecording" :disabled="isStarting || isTranscribing" :class="[
          'w-20 h-20 rounded-full flex items-center justify-center shadow-2xl transition-all duration-300 group border disabled:opacity-60',
          isRecording
            ? 'bg-red-500 border-red-400 text-white shadow-red-500/40 scale-105'
            : 'bg-neonLime border-neonLime/50 text-darkBgEnd shadow-neonLime/20 hover:scale-105'
        ]" :title="isRecording ? 'Stop Recording' : 'Start Recording'">
          <svg class="w-8 h-8 transition-transform duration-200 group-hover:scale-110" fill="currentColor"
            viewBox="0 0 24 24">
            <path v-if="!isRecording"
              d="M12 14c1.66 0 3-1.34 3-3V5c0-1.66-1.34-3-3-3S9 3.34 9 5v6c0 1.66 1.34 3 3 3z" />
            <path v-if="!isRecording"
              d="M17 11c0 2.76-2.24 5-5 5s-5-2.24-5-5H5c0 3.53 2.61 6.43 6 6.92V21h2v-3.08c3.39-.49 6-3.39 6-6.92h-2z" />
            <rect v-if="isRecording" x="7" y="7" width="10" height="10" rx="2" />
          </svg>
        </button>

        <!-- Right Side: Pause / Resume Button (Only visible while recording) -->
        <button v-if="isRecording" @click="togglePause"
          class="w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-darkBgMid/80 border border-lightBlue/15 hover:border-amber-400 text-lightBlue flex items-center justify-center shadow-xl transition-all hover:scale-105 group"
          :title="isPaused ? 'Resume Recording' : 'Pause Recording'">
          <svg v-if="isPaused" class="w-5 h-5 text-amber-400" fill="currentColor" viewBox="0 0 24 24">
            <path d="M8 5v14l11-7z" />
          </svg>
          <svg v-else class="w-5 h-5 text-lightBlue/80 group-hover:text-amber-400" fill="currentColor"
            viewBox="0 0 24 24">
            <path d="M6 19h4V5H6v14zm8-14v14h4V5h-4z" />
          </svg>
        </button>
      </div>

      <p class="mt-3 text-xs tracking-widest uppercase font-semibold text-lightBlue/50">
        {{
          isTranscribing
            ? 'Processing audio...'
            : isRecording
              ? (isPaused ? 'Recording paused' : 'Recording active...')
              : 'Tap mic or upload audio to transcribe'
        }}
      </p>
    </div>

  </div>
</template>