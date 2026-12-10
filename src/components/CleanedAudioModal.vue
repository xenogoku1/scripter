<script setup>
import { ref, computed } from 'vue'
import { supabase } from '@/services/supabase' 

const props = defineProps({
  isOpen: {
    type: Boolean,
    default: false,
  },
  track: {
    type: Object,
    default: null,
    // Expected shape: { title, cleanedName, downloadUrl, storagePath, productionUuid }
  },
})

const emit = defineEmits(['close', 'deleted'])

const isDeleting = ref(false)
const deleteError = ref('')

const downloadFilename = computed(() => {
  const base = props.track?.cleanedName || 'audio_cleaned'
  return `${base}.mp3`
})

const handleDownload = async () => {
  if (!props.track?.downloadUrl) return
  try {
    const res = await fetch(props.track.downloadUrl)
    if (!res.ok) throw new Error('Failed to fetch audio file')
    const blob = await res.blob()
    const blobUrl = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = blobUrl
    link.download = downloadFilename.value
    document.body.appendChild(link)
    link.click()
    link.remove()
    setTimeout(() => URL.revokeObjectURL(blobUrl), 2000)
  } catch (err) {
    console.error('Download error:', err)
    // Fallback to direct link if fetch/CORS blocks blob download
    const link = document.createElement('a')
    link.href = props.track.downloadUrl
    link.download = downloadFilename.value
    link.target = '_blank'
    document.body.appendChild(link)
    link.click()
    link.remove()
  }
}

const handleDeleteFromStorage = async () => {
  if (!props.track?.storagePath || isDeleting.value) return
  isDeleting.value = true
  deleteError.value = ''

  try {
    const { error } = await supabase.storage
      .from('studio-audio')
      .remove([props.track.storagePath])

    if (error) throw error

    emit('deleted', props.track.storagePath)
    emit('close')
  } catch (err) {
    console.error('Storage delete error:', err)
    deleteError.value = err?.message || 'Could not delete audio from storage.'
  } finally {
    isDeleting.value = false
  }
}
</script>

<template>
  <div v-if="isOpen && track" class="fixed inset-0 z-50 flex items-center justify-center p-4">
    <div
      @click="emit('close')"
      class="absolute inset-0 bg-black/70 backdrop-blur-sm transition-opacity"
    ></div>

    <div
      class="relative z-10 w-full max-w-md bg-darkBgMid border border-lightBlue/15 rounded-2xl shadow-2xl p-6 text-left space-y-5"
    >
      <!-- Header -->
      <div class="flex items-start justify-between gap-3 border-b border-lightBlue/10 pb-4">
        <div>
          <span class="text-[10px] font-mono uppercase tracking-widest text-neonLime">
            Cleaned Audio Ready
          </span>
          <h3 class="text-lg font-bold text-lightBlue break-all mt-0.5">
            {{ track.cleanedName }}
          </h3>
        </div>
        <button
          @click="emit('close')"
          class="p-1.5 rounded-full text-lightBlue/60 hover:text-lightBlue hover:bg-white/5 transition-colors"
          title="Close"
        >
          <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      </div>

      <!-- Audio Player -->
      <div class="bg-darkBgEnd/80 border border-lightBlue/10 rounded-xl p-4 space-y-2">
        <audio
          :src="track.downloadUrl"
          controls
          autoplay
          class="w-full"
        ></audio>
        <p class="text-[11px] font-mono text-lightBlue/45 truncate">
          {{ track.storagePath }}
        </p>
      </div>

      <p v-if="deleteError" class="text-xs text-red-400">
        {{ deleteError }}
      </p>

      <!-- Actions -->
      <div class="flex items-center justify-between gap-3 pt-1">
        <button
          @click="handleDeleteFromStorage"
          :disabled="isDeleting"
          class="px-4 py-2.5 rounded-xl text-xs font-semibold border border-red-500/40 text-red-400 hover:bg-red-500/15 disabled:opacity-50 transition-colors"
        >
          {{ isDeleting ? 'Deleting...' : 'Delete from Storage' }}
        </button>

        <button
          @click="handleDownload"
          class="px-5 py-2.5 rounded-xl text-xs font-bold bg-neonLime text-darkBgEnd hover:brightness-110 transition-all"
        >
          Download MP3
        </button>
      </div>
    </div>
  </div>
</template>