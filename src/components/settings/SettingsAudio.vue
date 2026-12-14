<script setup>
import { ref, onMounted, onBeforeUnmount } from 'vue'

const MIC_DEVICE_ID_KEY = 'scripter_selected_mic_id'
const MIC_DEVICE_LABEL_KEY = 'scripter_selected_mic_label'

const microphones = ref([])
const selectedDeviceId = ref(localStorage.getItem(MIC_DEVICE_ID_KEY) || '')
const savedDeviceLabel = ref(localStorage.getItem(MIC_DEVICE_LABEL_KEY) || '')

const permissionState = ref('prompt') // 'granted' | 'denied' | 'prompt' | 'unsupported'
const isLoadingDevices = ref(false)
const isTestingMic = ref(false)
const micLevel = ref(0) // 0 - 100
const statusMessage = ref('')
const errorMessage = ref('')

let testStream = null
let audioContext = null
let analyserNode = null
let animationFrameId = null
let dataArray = null

function hasMediaSupport() {
  return Boolean(
    typeof navigator !== 'undefined' &&
      navigator.mediaDevices &&
      typeof navigator.mediaDevices.enumerateDevices === 'function'
  )
}

function setFeedback(msg, isError = false) {
  if (isError) {
    errorMessage.value = msg
    statusMessage.value = ''
  } else {
    statusMessage.value = msg
    errorMessage.value = ''
  }
}

function persistSelection(deviceId, label) {
  selectedDeviceId.value = deviceId || ''
  savedDeviceLabel.value = label || ''

  if (deviceId) {
    localStorage.setItem(MIC_DEVICE_ID_KEY, deviceId)
  } else {
    localStorage.removeItem(MIC_DEVICE_ID_KEY)
  }

  if (label) {
    localStorage.setItem(MIC_DEVICE_LABEL_KEY, label)
  } else {
    localStorage.removeItem(MIC_DEVICE_LABEL_KEY)
  }
}

async function queryPermissionStatus() {
  if (!navigator.permissions || typeof navigator.permissions.query !== 'function') {
    return
  }
  try {
    const status = await navigator.permissions.query({ name: 'microphone' })
    permissionState.value = status.state
    status.onchange = () => {
      permissionState.value = status.state
    }
  } catch {
    // Some browsers throw on querying 'microphone' permission; ignore safely
  }
}

async function refreshMicrophones() {
  if (!hasMediaSupport()) {
    permissionState.value = 'unsupported'
    setFeedback('Microphone detection is not supported in this browser.', true)
    return
  }

  isLoadingDevices.value = true
  errorMessage.value = ''

  try {
    const devices = await navigator.mediaDevices.enumerateDevices()
    const inputs = devices.filter((device) => device.kind === 'audioinput')
    microphones.value = inputs

    const hasLabeledDevice = inputs.some((d) => Boolean(d.label))
    if (hasLabeledDevice && permissionState.value !== 'granted') {
      permissionState.value = 'granted'
    }

    if (inputs.length > 0) {
      const matched = inputs.find((d) => d.deviceId === selectedDeviceId.value)
      if (matched) {
        const label = matched.label || `Microphone (${matched.deviceId.slice(0, 6)})`
        persistSelection(matched.deviceId, label)
      } else if (!selectedDeviceId.value) {
        const first = inputs[0]
        const label = first.label || 'System Default Microphone'
        persistSelection(first.deviceId, label)
      }
    }
  } catch (err) {
    setFeedback(err?.message || 'Could not list audio input devices.', true)
  } finally {
    isLoadingDevices.value = false
  }
}

async function requestMicAccess() {
  if (!hasMediaSupport() || typeof navigator.mediaDevices.getUserMedia !== 'function') {
    permissionState.value = 'unsupported'
    setFeedback('Microphone access is not supported in this browser.', true)
    return
  }

  isLoadingDevices.value = true
  errorMessage.value = ''
  statusMessage.value = ''

  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
    stream.getTracks().forEach((track) => track.stop())

    permissionState.value = 'granted'
    await refreshMicrophones()
    setFeedback('Microphone access granted and device list updated.')
  } catch (err) {
    if (err?.name === 'NotAllowedError' || err?.name === 'PermissionDeniedError') {
      permissionState.value = 'denied'
      setFeedback('Microphone permission was blocked. Allow mic access in browser settings.', true)
    } else if (err?.name === 'NotFoundError') {
      setFeedback('No microphone hardware was found on this device.', true)
    } else {
      setFeedback(err?.message || 'Could not access microphone.', true)
    }
  } finally {
    isLoadingDevices.value = false
  }
}

function handleSelectChange(event) {
  const newId = event.target.value
  const matched = microphones.value.find((d) => d.deviceId === newId)
  const label = matched?.label || (newId ? 'Selected Microphone' : '')
  persistSelection(newId, label)
  setFeedback(label ? `Selected "${label}".` : 'Microphone selection cleared.')

  if (isTestingMic.value) {
    stopMicTest()
    startMicTest()
  }
}

function updateMeterLoop() {
  if (!analyserNode || !dataArray || !isTestingMic.value) return

  analyserNode.getByteTimeDomainData(dataArray)

  let sumSquares = 0
  for (let i = 0; i < dataArray.length; i++) {
    const normalized = (dataArray[i] - 128) / 128
    sumSquares += normalized * normalized
  }

  const rms = Math.sqrt(sumSquares / dataArray.length)
  const scaled = Math.min(100, Math.round(rms * 320))
  micLevel.value = scaled

  animationFrameId = requestAnimationFrame(updateMeterLoop)
}

async function startMicTest() {
  if (!hasMediaSupport() || typeof navigator.mediaDevices.getUserMedia !== 'function') {
    setFeedback('Live microphone test is not supported in this browser.', true)
    return
  }

  stopMicTest()
  errorMessage.value = ''
  statusMessage.value = ''

  const audioConstraint = selectedDeviceId.value
    ? { deviceId: { exact: selectedDeviceId.value } }
    : true

  try {
    testStream = await navigator.mediaDevices.getUserMedia({ audio: audioConstraint })
    permissionState.value = 'granted'

    const AudioCtx = window.AudioContext || window.webkitAudioContext
    audioContext = new AudioCtx()
    if (audioContext.state === 'suspended') {
      await audioContext.resume()
    }

    const source = audioContext.createMediaStreamSource(testStream)
    analyserNode = audioContext.createAnalyser()
    analyserNode.fftSize = 256
    dataArray = new Uint8Array(analyserNode.fftSize)
    source.connect(analyserNode)

    isTestingMic.value = true
    updateMeterLoop()
    await refreshMicrophones()
  } catch (err) {
    stopMicTest()
    if (err?.name === 'NotAllowedError' || err?.name === 'PermissionDeniedError') {
      permissionState.value = 'denied'
      setFeedback('Microphone permission denied.', true)
    } else {
      setFeedback(err?.message || 'Unable to start live microphone test.', true)
    }
  }
}

function stopMicTest() {
  isTestingMic.value = false
  micLevel.value = 0

  if (animationFrameId) {
    cancelAnimationFrame(animationFrameId)
    animationFrameId = null
  }

  if (testStream) {
    testStream.getTracks().forEach((track) => track.stop())
    testStream = null
  }

  if (audioContext) {
    audioContext.close().catch(() => {})
    audioContext = null
    analyserNode = null
    dataArray = null
  }
}

function toggleMicTest() {
  if (isTestingMic.value) {
    stopMicTest()
  } else {
    startMicTest()
  }
}

function handleDeviceChange() {
  refreshMicrophones()
}

onMounted(async () => {
  await queryPermissionStatus()
  await refreshMicrophones()

  if (hasMediaSupport() && typeof navigator.mediaDevices.addEventListener === 'function') {
    navigator.mediaDevices.addEventListener('devicechange', handleDeviceChange)
  }
})

onBeforeUnmount(() => {
  stopMicTest()
  if (hasMediaSupport() && typeof navigator.mediaDevices.removeEventListener === 'function') {
    navigator.mediaDevices.removeEventListener('devicechange', handleDeviceChange)
  }
})
</script>

<template>
  <section
    aria-labelledby="settings-audio-heading"
    class="flex w-full min-w-0 flex-col gap-5 rounded-3xl border border-lightBlue/15 bg-darkBgMid/75 p-5 shadow-xl backdrop-blur-md sm:gap-6 sm:p-7 lg:p-8"
  >
    <!-- Header -->
    <div class="flex flex-col gap-3.5 border-b border-lightBlue/10 pb-4 sm:flex-row sm:items-center sm:justify-between sm:gap-4 sm:pb-5">
      <div class="min-w-0 space-y-1">
        <p class="text-[11px] font-mono uppercase tracking-widest text-neonLime">Audio</p>
        <h2 id="settings-audio-heading" class="text-xl font-extrabold tracking-tight text-lightBlue sm:text-2xl">
          Microphone Settings
        </h2>
        <p class="text-xs text-lightBlue/65">
          Choose your input device for recording and transcription. Saved automatically to this browser.
        </p>
      </div>

      <button
        type="button"
        @click="requestMicAccess"
        :disabled="isLoadingDevices"
        class="inline-flex w-full shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-full border border-lightBlue/20 bg-darkBgEnd px-4 py-2 text-xs font-semibold text-lightBlue transition-colors hover:border-neonLime hover:bg-neonLime hover:text-darkBgEnd disabled:opacity-50 sm:w-auto"
      >
        <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z" />
          <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
          <line x1="12" x2="12" y1="19" y2="22" />
        </svg>
        <span>{{ permissionState === 'granted' ? 'Refresh Mics' : 'Allow Mic Access' }}</span>
      </button>
    </div>

    <!-- Microphone Dropdown -->
    <div class="flex min-w-0 flex-col gap-2">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <label for="scripter-mic-select" class="block text-xs font-mono uppercase tracking-wider text-lightBlue/75">
          Input Device
        </label>
        <span class="text-[11px] font-mono text-lightBlue/50">
          Status: <span class="text-neonLime">{{ permissionState }}</span>
        </span>
      </div>

      <select
        id="scripter-mic-select"
        :value="selectedDeviceId"
        @change="handleSelectChange"
        :disabled="microphones.length === 0"
        class="w-full min-w-0 max-w-full truncate rounded-2xl border border-lightBlue/15 bg-darkBgEnd px-4 py-3 text-sm text-lightBlue transition-colors focus:border-neonLime focus:outline-none disabled:opacity-50"
      >
        <option v-if="microphones.length === 0" value="">
          No microphones detected
        </option>
        <option v-for="(mic, index) in microphones" :key="mic.deviceId || index" :value="mic.deviceId">
          {{ mic.label || `Microphone ${index + 1}` }}
        </option>
      </select>

      <p v-if="savedDeviceLabel" class="min-w-0 break-words text-[11px] font-mono text-lightBlue/60">
        Saved device: <span class="text-neonLime">{{ savedDeviceLabel }}</span>
      </p>
    </div>

    <!-- Live Input Level Meter -->
    <div class="flex flex-col gap-3 rounded-2xl border border-lightBlue/10 bg-darkBgEnd/80 p-4 sm:p-5">
      <div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
        <div class="min-w-0 space-y-0.5">
          <p class="text-xs font-bold text-lightBlue">Live Input Level</p>
          <p class="text-[11px] font-mono text-lightBlue/60">
            {{ isTestingMic ? 'Speak into your mic to check signal strength' : 'Test your microphone before recording' }}
          </p>
        </div>

        <button
          type="button"
          @click="toggleMicTest"
          class="w-full shrink-0 cursor-pointer rounded-full px-4 py-2 text-xs font-bold transition-all sm:w-auto"
          :class="
            isTestingMic
              ? 'bg-red-500/20 text-red-300 border border-red-400/40 hover:bg-red-500/30'
              : 'bg-neonLime text-darkBgEnd hover:brightness-110'
          "
        >
          {{ isTestingMic ? 'Stop Test' : 'Test Mic' }}
        </button>
      </div>

      <div class="flex flex-col gap-1.5">
        <div
          role="progressbar"
          aria-label="Microphone input level"
          :aria-valuenow="micLevel"
          aria-valuemin="0"
          aria-valuemax="100"
          class="h-3 w-full overflow-hidden rounded-full border border-lightBlue/10 bg-darkBgMid p-0.5"
        >
          <div class="h-full rounded-full bg-neonLime transition-all duration-75" :style="{ width: `${micLevel}%` }" />
        </div>
        <div class="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-[10px] font-mono text-lightBlue/50">
          <span class="min-w-0">{{ isTestingMic ? `Signal: ${micLevel}%` : 'Meter idle' }}</span>
          <span class="min-w-0">{{ micLevel > 85 ? 'Clipping / High' : micLevel > 10 ? 'Voice detected' : 'Quiet' }}</span>
        </div>
      </div>
    </div>

    <p v-if="errorMessage" role="alert" class="text-xs font-mono text-red-400">{{ errorMessage }}</p>
    <p v-else-if="statusMessage" role="status" class="text-xs font-mono text-neonLime">{{ statusMessage }}</p>
  </section>
</template>