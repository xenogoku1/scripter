<script setup>
import { ref, watch, onBeforeUnmount } from 'vue'
import api from '@/services/api'

const props = defineProps({
  transcript: {
    type: Object,
    default: null
  },
  formatDuration: {
    type: Function,
    required: true
  },
  formatRelativeDate: {
    type: Function,
    required: true
  }
})

const emit = defineEmits(['close', 'updated'])

const currentTranscript = ref(null)
const showRaw = ref(false)
const isEditing = ref(false)
const editTitle = ref('')
const editText = ref('')
const isSaving = ref(false)
const statusMsg = ref('')
const errorMsg = ref('')

// Append recording state
const isAppending = ref(false)
const isProcessingAppend = ref(false)
const appendSeconds = ref(0)
let appendStream = null
let appendRecorder = null
let appendChunks = []
let appendTimer = 0

watch(
  () => props.transcript,
  (val) => {
    currentTranscript.value = val ? { ...val } : null
    if (!val) return
    showRaw.value = false
    isEditing.value = false
    editTitle.value = val.title || 'Untitled Transcript'
    editText.value = val.cleaned_text || ''
    statusMsg.value = ''
    errorMsg.value = ''
  },
  { immediate: true }
)

const stopAppendTracks = () => {
  if (appendStream) {
    appendStream.getTracks().forEach((t) => t.stop())
    appendStream = null
  }
  clearInterval(appendTimer)
  appendTimer = 0
}

const saveEdits = async () => {
  const target = currentTranscript.value
  if (!target || isSaving.value) return
  isSaving.value = true
  errorMsg.value = ''
  statusMsg.value = ''

  try {
    const res = await api.updateTranscript(target.id, {
      title: editTitle.value,
      cleaned_text: editText.value
    })
    const updated = res?.data?.transcript
    if (updated) {
      currentTranscript.value = updated
      emit('updated', updated)
      isEditing.value = false
      statusMsg.value = 'Saved changes.'
    }
  } catch (err) {
    console.error('Failed to update transcript:', err)
    errorMsg.value = 'Could not save changes.'
  } finally {
    isSaving.value = false
  }
}

const startAppendRecording = async () => {
  const target = currentTranscript.value
  if (!target || isAppending.value || isProcessingAppend.value) return
  errorMsg.value = ''
  statusMsg.value = ''

  try {
    appendStream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 }
    })
    appendChunks = []
    appendSeconds.value = 0

    const mimeOptions = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus']
    const mimeType = mimeOptions.find((m) => window.MediaRecorder && MediaRecorder.isTypeSupported(m)) || ''

    appendRecorder = new MediaRecorder(appendStream, mimeType ? { mimeType } : undefined)
    appendRecorder.ondataavailable = (e) => {
      if (e.data && e.data.size > 0) appendChunks.push(e.data)
    }

    appendRecorder.onstop = async () => {
      const recordedSec = appendSeconds.value
      const activeTarget = currentTranscript.value
      stopAppendTracks()

      if (!appendChunks.length || !activeTarget) {
        isAppending.value = false
        return
      }

      isProcessingAppend.value = true
      try {
        const blob = new Blob(appendChunks, { type: appendRecorder?.mimeType || mimeType })
        const ext = blob.type.includes('mp4') ? 'm4a' : blob.type.includes('ogg') ? 'ogg' : 'webm'
        const formData = new FormData()
        formData.append('audio_chunk', blob, `append_chunk.${ext}`)
        formData.append('session_id', activeTarget.session_id || activeTarget.id)
        formData.append('chunk_index', '0')
        formData.append('is_final', 'true')

        const transcribeRes = await api.transcribeChunk(formData)
        const data = transcribeRes?.data ?? transcribeRes

        const addedCleaned = (data?.cleaned_script || data?.raw_text || '').trim()
        const addedRaw = (data?.raw_text || '').trim()

        const nextCleaned = [activeTarget.cleaned_text, addedCleaned].filter(Boolean).join('\n\n')
        const nextRaw = [activeTarget.raw_text, addedRaw].filter(Boolean).join('\n\n')
        const nextDuration = (activeTarget.duration_seconds || 0) + recordedSec

        const updateRes = await api.updateTranscript(activeTarget.id, {
          cleaned_text: nextCleaned,
          raw_text: nextRaw,
          duration_seconds: nextDuration
        })

        const updated = updateRes?.data?.transcript
        if (updated) {
          currentTranscript.value = updated
          editText.value = updated.cleaned_text || ''
          emit('updated', updated)
          statusMsg.value = 'Added new recording to transcript.'
        }
      } catch (err) {
        console.error('Append recording failed:', err)
        errorMsg.value = 'Failed to transcribe or save added audio.'
      } finally {
        isProcessingAppend.value = false
        isAppending.value = false
      }
    }

    appendRecorder.start()
    isAppending.value = true
    appendTimer = setInterval(() => {
      appendSeconds.value += 1
    }, 1000)
  } catch (err) {
    stopAppendTracks()
    errorMsg.value = 'Microphone permission denied or unavailable.'
  }
}

const downloadTranscript = () => {
  const t = currentTranscript.value
  if (!t) return

  const text = showRaw.value ? t.raw_text : t.cleaned_text
  if (!text) {
    errorMsg.value = 'Nothing to download yet.'
    return
  }
  errorMsg.value = ''

  const safeName = (t.title || '').replace(/[\\/:*?"<>|]+/g, '').trim() || 'transcript'
  const url = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }))

  const link = document.createElement('a')
  link.href = url
  link.download = `${safeName}${showRaw.value ? ' (raw)' : ''}.txt`
  document.body.appendChild(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

const stopAppendRecording = () => {
  if (appendRecorder && appendRecorder.state !== 'inactive') {
    appendRecorder.stop()
  } else {
    stopAppendTracks()
    isAppending.value = false
  }
}

onBeforeUnmount(() => {
  stopAppendTracks()
})
</script>

<template>
  <div v-if="currentTranscript"
    class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm"
    @click.self="emit('close')">
    <div
      class="w-[90vw] lg:w-[80vw] max-h-[88vh] bg-darkBgMid border border-lightBlue/20 rounded-2xl shadow-2xl p-5 sm:p-6 flex flex-col text-lightBlue overflow-hidden">
      <!-- Header -->
      <div class="flex items-start justify-between gap-4 pb-4 border-b border-lightBlue/10">
        <div class="flex-1 min-w-0">
          <input v-if="isEditing" v-model="editTitle" type="text"
            class="w-full bg-darkBgEnd/80 border border-lightBlue/20 rounded-lg px-3 py-1.5 text-base sm:text-lg font-bold text-lightBlue focus:outline-none focus:border-neonLime" />
          <h2 v-else class="text-lg sm:text-xl font-extrabold text-lightBlue truncate">
            {{ currentTranscript.title || 'Untitled Transcript' }}
          </h2>
          <div class="flex flex-wrap items-center gap-3 mt-1 text-xs text-lightBlue/60">
            <span>{{ formatRelativeDate(currentTranscript.created_at) }}</span>
            <span class="font-mono text-neonLime">{{ formatDuration(currentTranscript.duration_seconds) }}</span>
          </div>
        </div>

        <button @click="emit('close')"
          class="p-2 rounded-full text-lightBlue/60 hover:text-lightBlue hover:bg-white/5 transition-colors"
          title="Close">
          <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      </div>

      <!-- Action Toolbar -->
      <div class="flex flex-wrap items-center justify-between gap-2 py-3 border-b border-lightBlue/10 text-xs">
        <div class="flex flex-wrap items-center gap-2">
          <!-- Preview Raw Text Toggle -->
          <button @click="showRaw = !showRaw" :disabled="isEditing"
            class="px-3 py-1.5 rounded-lg bg-darkBgEnd/80 border border-lightBlue/15 hover:border-neonLime/50 text-lightBlue/85 disabled:opacity-40 transition-colors">
            {{ showRaw ? 'View Cleaned Script' : 'Preview Raw Text' }}
          </button>

          <!-- Edit Toggle -->
          <button v-if="!isEditing" @click="isEditing = true"
            class="px-3 py-1.5 rounded-lg bg-darkBgEnd/80 border border-lightBlue/15 hover:border-neonLime/50 text-lightBlue/85 transition-colors">
            Edit Text
          </button>
          <template v-else>
            <button @click="saveEdits" :disabled="isSaving"
              class="px-3 py-1.5 rounded-lg bg-neonLime text-darkBgEnd font-semibold hover:opacity-90 disabled:opacity-50 transition-opacity">
              {{ isSaving ? 'Saving...' : 'Save Changes' }}
            </button>
            <button
              @click="isEditing = false; editTitle = currentTranscript.title; editText = currentTranscript.cleaned_text"
              class="px-3 py-1.5 rounded-lg bg-darkBgEnd/80 border border-lightBlue/15 text-lightBlue/70 hover:text-lightBlue">
              Cancel
            </button>
          </template>
        </div>

        <!-- Record More Mic Button -->
        <div class="flex items-center gap-2">
          <span v-if="isAppending" class="font-mono text-neonLime">
            +{{ formatDuration(appendSeconds) }}
          </span>
          <span v-if="isProcessingAppend" class="text-lightBlue/60">
            Transcribing...
          </span>
          <button v-if="!isAppending" @click="startAppendRecording" :disabled="isProcessingAppend || isEditing"
            class="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-darkBgEnd border border-neonLime/40 text-neonLime hover:bg-neonLime/10 disabled:opacity-40 transition-colors">
            <svg class="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
              <path d="M12 14c1.66 0 3-1.34 3-3V5c0-1.66-1.34-3-3-3S9 3.34 9 5v6c0 1.66 1.34 3 3 3z" />
              <path
                d="M17 11c0 2.76-2.24 5-5 5s-5-2.24-5-5H5c0 3.53 2.61 6.43 6 6.92V21h2v-3.08c3.39-.49 6-3.39 6-6.92h-2z" />
            </svg>
            Record to Add
          </button>
          <button v-else @click="stopAppendRecording"
            class="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-500 text-white font-semibold hover:bg-red-600 transition-colors">
            <svg class="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
              <rect x="6" y="6" width="12" height="12" rx="2" />
            </svg>
            Stop & Append
          </button>

          <button type="button" @click="downloadTranscript" :disabled="isEditing"
            class="px-3 py-1.5 rounded-lg bg-darkBgEnd/80 border border-lightBlue/15 hover:border-neonLime/50 text-lightBlue/85 disabled:opacity-40 transition-colors">
            Download .txt
          </button>
        </div>
      </div>

      <!-- Feedback messages -->
      <p v-if="errorMsg" class="text-xs text-red-400 pt-2">{{ errorMsg }}</p>
      <p v-if="statusMsg" class="text-xs text-neonLime pt-2">{{ statusMsg }}</p>

      <!-- Body -->
      <div class="flex-1 overflow-y-auto pt-4">
        <div v-if="isEditing" class="h-full">
          <textarea v-model="editText" rows="12"
            class="w-full h-full min-h-[240px] bg-darkBgEnd/80 border border-lightBlue/20 rounded-xl p-4 text-sm text-lightBlue leading-relaxed focus:outline-none focus:border-neonLime" />
        </div>
        <div v-else class="bg-darkBgEnd/60 border border-lightBlue/10 rounded-xl p-4 sm:p-5">
          <p class="text-[11px] uppercase tracking-wider font-semibold text-neonLime/80 mb-2">
            {{ showRaw ? 'Raw Whisper Transcript' : 'Cleaned Script' }}
          </p>
          <p class="text-sm text-lightBlue/90 whitespace-pre-line leading-relaxed">
            {{
              showRaw
                ? (currentTranscript.raw_text || 'No raw text available.')
                : (currentTranscript.cleaned_text || 'No cleaned transcript available.')
            }}
          </p>
        </div>
      </div>
    </div>
  </div>
</template>
