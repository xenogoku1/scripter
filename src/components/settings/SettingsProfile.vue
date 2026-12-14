<script setup>
import { ref, computed, onMounted, onBeforeUnmount } from 'vue'
import { supabase } from '@/services/supabase'

const AVATAR_BUCKET = 'avatars'
const MAX_AVATAR_BYTES = 2 * 1024 * 1024 // 2 MB
const ALLOWED_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp']

const user = ref(null)
const avatarUrl = ref('')
const usernameInput = ref('')
const pendingFile = ref(null)
const pendingPreviewUrl = ref('')
const fileInputRef = ref(null)

const isEditOpen = ref(false)
const isSaving = ref(false)
const isLightboxOpen = ref(false)
const statusMessage = ref('')
const errorMessage = ref('')
const modalErrorMessage = ref('')

const displayName = computed(() => {
  const meta = user.value?.user_metadata || {}
  const candidate =
    meta.username ||
    meta.full_name ||
    meta.display_name ||
    meta.name ||
    user.value?.email?.split('@')[0] ||
    'there'
  return String(candidate).trim() || 'there'
})

function clearPendingPreview() {
  if (pendingPreviewUrl.value) {
    URL.revokeObjectURL(pendingPreviewUrl.value)
    pendingPreviewUrl.value = ''
  }
  pendingFile.value = null
}

async function loadProfile() {
  errorMessage.value = ''
  const { data, error } = await supabase.auth.getUser()
  if (error || !data?.user) {
    errorMessage.value = 'Could not load user profile. Please sign in again.'
    return
  }

  user.value = data.user
  const meta = data.user.user_metadata || {}
  avatarUrl.value = meta.custom_avatar_url || meta.avatar_url || ''
  usernameInput.value = meta.username || meta.full_name || meta.display_name || ''
}

function openEditModal() {
  const meta = user.value?.user_metadata || {}
  usernameInput.value = meta.username || meta.full_name || meta.display_name || ''
  clearPendingPreview()
  modalErrorMessage.value = ''
  isEditOpen.value = true
}

function closeEditModal() {
  if (isSaving.value) return
  clearPendingPreview()
  modalErrorMessage.value = ''
  isEditOpen.value = false
}

function triggerFilePicker() {
  modalErrorMessage.value = ''
  fileInputRef.value?.click()
}

function handleFileSelected(event) {
  const file = event.target.files?.[0]
  event.target.value = ''

  if (!file) return

  if (!ALLOWED_MIME_TYPES.includes(file.type)) {
    modalErrorMessage.value = 'Only JPEG, PNG, or WebP images are allowed.'
    return
  }

  if (file.size > MAX_AVATAR_BYTES) {
    modalErrorMessage.value = 'File size must be 2 MB or less.'
    return
  }

  clearPendingPreview()
  modalErrorMessage.value = ''
  pendingFile.value = file
  pendingPreviewUrl.value = URL.createObjectURL(file)
}

async function saveProfileChanges() {
  const trimmedUsername = usernameInput.value.trim()
  if (!trimmedUsername) {
    modalErrorMessage.value = 'Username cannot be empty.'
    return
  }

  if (!user.value?.id) {
    modalErrorMessage.value = 'No active session found.'
    return
  }

  isSaving.value = true
  modalErrorMessage.value = ''
  errorMessage.value = ''
  statusMessage.value = ''

  try {
    let nextAvatarUrl = avatarUrl.value
    const updates = { username: trimmedUsername }

    if (pendingFile.value) {
      const extMap = {
        'image/jpeg': 'jpg',
        'image/png': 'png',
        'image/webp': 'webp',
      }
      const ext = extMap[pendingFile.value.type] || 'png'
      const filePath = `${user.value.id}/avatar-${Date.now()}.${ext}`

      const { error: uploadError } = await supabase.storage
        .from(AVATAR_BUCKET)
        .upload(filePath, pendingFile.value, {
          cacheControl: '3600',
          contentType: pendingFile.value.type,
          upsert: false,
        })

      if (uploadError) throw uploadError

      const { data: publicData } = supabase.storage
        .from(AVATAR_BUCKET)
        .getPublicUrl(filePath)

      nextAvatarUrl = publicData?.publicUrl || nextAvatarUrl
      updates.custom_avatar_url = nextAvatarUrl
    }

    const { data: updatedAuth, error: updateError } = await supabase.auth.updateUser({
      data: updates,
    })

    if (updateError) throw updateError

    user.value = updatedAuth?.user || user.value
    avatarUrl.value = nextAvatarUrl
    clearPendingPreview()
    isEditOpen.value = false
    statusMessage.value = 'Profile updated.'
  } catch (err) {
    modalErrorMessage.value = err?.message || 'Could not save profile changes.'
  } finally {
    isSaving.value = false
  }
}

function openLightbox() {
  if (!avatarUrl.value) return
  isLightboxOpen.value = true
}

function closeLightbox() {
  isLightboxOpen.value = false
}

function handleKeydown(e) {
  if (e.key === 'Escape') {
    if (isLightboxOpen.value) closeLightbox()
    else if (isEditOpen.value) closeEditModal()
  }
}

onMounted(() => {
  loadProfile()
  window.addEventListener('keydown', handleKeydown)
})

onBeforeUnmount(() => {
  clearPendingPreview()
  window.removeEventListener('keydown', handleKeydown)
})
</script>

<template>
  <section
    aria-labelledby="settings-profile-heading"
    class="rounded-3xl bg-darkBgMid/75 border border-lightBlue/15 backdrop-blur-md p-5 sm:p-7 shadow-xl overflow-hidden"
  >
    <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4 min-w-0">
      <!-- Left: Round PFP + Hello {Name} + Handle/Email -->
      <div class="flex items-center gap-4 sm:gap-5 min-w-0 w-full">
        <button
          type="button"
          @click="openLightbox"
          :disabled="!avatarUrl"
          :title="avatarUrl ? 'Click to view full image' : 'No profile picture set'"
          class="relative w-16 h-16 sm:w-20 sm:h-20 rounded-full overflow-hidden border-2 border-neonLime/50 bg-darkBgEnd flex items-center justify-center shrink-0 shadow-lg transition-transform duration-200 focus:outline-none focus:ring-2 focus:ring-neonLime"
          :class="avatarUrl ? 'cursor-pointer hover:scale-[1.03]' : 'cursor-default'"
        >
          <img
            v-if="avatarUrl"
            :src="avatarUrl"
            :alt="`${displayName}'s profile picture`"
            class="w-full h-full object-cover"
          />
          <span
            v-else
            class="text-xl sm:text-2xl font-extrabold text-neonLime select-none"
          >
            {{ displayName.charAt(0).toUpperCase() }}
          </span>
        </button>

        <div class="min-w-0 space-y-1">
          <h2
            id="settings-profile-heading"
            class="text-xl sm:text-2xl font-extrabold tracking-tight text-lightBlue truncate"
          >
            Hello <span class="text-neonLime">{{ displayName }}</span>
          </h2>
          <p class="text-xs font-mono text-lightBlue/65 truncate">
            @{{ displayName }}
          </p>
        </div>
      </div>

      <!-- Right: Edit Button with Pen SVG -->
      <button
        type="button"
        @click="openEditModal"
        class="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold bg-darkBgEnd/85 hover:bg-neonLime hover:text-darkBgEnd text-lightBlue border border-lightBlue/20 hover:border-neonLime transition-colors cursor-pointer shrink-0 self-start sm:self-auto"
      >
        <svg
          class="w-3.5 h-3.5"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
        >
          <path d="M12 20h9" />
          <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z" />
        </svg>
        <span>Edit</span>
      </button>
    </div>

    <p
      v-if="errorMessage"
      role="alert"
      class="mt-4 text-xs font-mono text-red-400"
    >
      {{ errorMessage }}
    </p>
    <p
      v-else-if="statusMessage"
      role="status"
      class="mt-4 text-xs font-mono text-neonLime"
    >
      {{ statusMessage }}
    </p>

    <!-- Edit Name & Profile Photo Modal -->
    <Teleport to="body">
      <div
        v-if="isEditOpen"
        @click.self="closeEditModal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="edit-profile-modal-title"
        class="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
      >
        <div class="w-full max-w-md rounded-3xl bg-darkBgMid border border-lightBlue/20 p-6 shadow-2xl space-y-6">
          <div class="flex items-center justify-between border-b border-lightBlue/10 pb-4">
            <h3 id="edit-profile-modal-title" class="text-base font-bold text-lightBlue">
              Edit name and photo
            </h3>
            <button
              type="button"
              @click="closeEditModal"
              :disabled="isSaving"
              class="text-xs font-mono text-lightBlue/65 hover:text-neonLime cursor-pointer"
            >
              ✕
            </button>
          </div>

          <form @submit.prevent="saveProfileChanges" class="space-y-5">
            <!-- Avatar Preview + Upload Trigger + Rules -->
            <div class="flex flex-col items-center text-center gap-3">
              <div class="w-24 h-24 rounded-full overflow-hidden border-2 border-neonLime/50 bg-darkBgEnd flex items-center justify-center shadow-lg">
                <img
                  v-if="pendingPreviewUrl || avatarUrl"
                  :src="pendingPreviewUrl || avatarUrl"
                  :alt="`${displayName} preview`"
                  class="w-full h-full object-cover"
                />
                <span v-else class="text-2xl font-extrabold text-neonLime">
                  {{ displayName.charAt(0).toUpperCase() }}
                </span>
              </div>

              <button
                type="button"
                @click="triggerFilePicker"
                class="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold bg-darkBgEnd hover:bg-neonLime hover:text-darkBgEnd text-lightBlue border border-lightBlue/20 hover:border-neonLime transition-colors cursor-pointer"
              >
                <svg
                  class="w-3.5 h-3.5"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                >
                  <path d="M12 20h9" />
                  <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z" />
                </svg>
                <span>{{ pendingFile ? 'Change Selected Photo' : 'Upload Photo' }}</span>
              </button>

              <p class="text-[11px] font-mono text-lightBlue/60 leading-relaxed">
                Accepted formats: <span class="text-lightBlue">JPEG, PNG, WebP</span> • Max file size: <span class="text-lightBlue">2 MB</span>
              </p>
              <p v-if="pendingFile" class="text-[11px] font-mono text-neonLime truncate max-w-full">
                Selected: {{ pendingFile.name }}
              </p>

              <input
                ref="fileInputRef"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                class="hidden"
                @change="handleFileSelected"
              />
            </div>

            <!-- Username Field -->
            <div class="space-y-1.5">
              <label
                for="edit-username-input"
                class="block text-xs font-mono uppercase tracking-wider text-lightBlue/75"
              >
                Username
              </label>
              <input
                id="edit-username-input"
                v-model="usernameInput"
                type="text"
                placeholder="Enter username"
                class="w-full rounded-2xl bg-darkBgEnd border border-lightBlue/15 focus:border-neonLime px-4 py-2.5 text-sm text-lightBlue placeholder:text-lightBlue/35 focus:outline-none transition-colors"
              />
            </div>

            <p
              v-if="modalErrorMessage"
              role="alert"
              class="text-xs font-mono text-red-400"
            >
              {{ modalErrorMessage }}
            </p>

            <div class="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                @click="closeEditModal"
                :disabled="isSaving"
                class="px-4 py-2 rounded-2xl text-xs font-semibold text-lightBlue/75 hover:text-lightBlue bg-darkBgEnd border border-lightBlue/15 cursor-pointer disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                :disabled="isSaving"
                class="px-5 py-2 rounded-2xl text-xs font-bold bg-neonLime text-darkBgEnd hover:brightness-110 transition-all cursor-pointer disabled:opacity-50"
              >
                {{ isSaving ? 'Saving...' : 'Save Changes' }}
              </button>
            </div>
          </form>
        </div>
      </div>
    </Teleport>

    <!-- Click-to-View Enlarged Avatar Lightbox (85%–90% Width) -->
    <Teleport to="body">
      <div
        v-if="isLightboxOpen && avatarUrl"
        @click.self="closeLightbox"
        role="dialog"
        aria-modal="true"
        :aria-label="`${displayName} profile picture preview`"
        class="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
      >
        <div class="relative w-[88vw] max-w-[90vw] max-h-[85vh] flex flex-col items-center gap-3">
          <div class="w-full flex items-center justify-between text-xs font-mono text-lightBlue/80">
            <span class="truncate">@{{ displayName }}</span>
            <button
              type="button"
              @click="closeLightbox"
              class="px-3 py-1 rounded-full bg-darkBgMid border border-lightBlue/20 hover:border-neonLime hover:text-neonLime transition-colors cursor-pointer"
            >
              Close ✕
            </button>
          </div>

          <img
            :src="avatarUrl"
            :alt="`${displayName} enlarged profile picture`"
            class="w-full max-h-[78vh] object-contain rounded-3xl border border-lightBlue/20 bg-darkBgEnd shadow-2xl"
          />
        </div>
      </div>
    </Teleport>
  </section>
</template>
