import axios from 'axios'

// Grabs the URL from the environment file, defaults to localhost if not found
const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL ||
  (import.meta.env.DEV ? 'http://localhost:8000' : 'https://scripter-4hha.onrender.com')

const apiClient = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
})

apiClient.interceptors.request.use((config) => {
  const token = localStorage.getItem('access_token')
  if (token && !config.headers.Authorization) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

export default {
  register(userData) {
    return apiClient.post('/auth/register', userData)
  },
  login(credentials) {
    return apiClient.post('/auth/login', credentials)
  },
  getGoogleAuthUrl() {
    return apiClient.get('/auth/google')
  },
  forgotPassword(email) {
    return apiClient.post('/auth/forgot-password', { email })
  },
  transcribeChunk(formData) {
    return apiClient.post('/transcribe-chunk', formData, {
      headers: {
        'Content-Type': undefined,
      },
    })
  },
  enhanceStudioAudio(formData) {
    return apiClient.post('/studio/enhance', formData, {
      timeout: 240000, // 4 min to allow Auphonic polling on longer clips
      headers: {
        'Content-Type': undefined,
      },
    })
  },
  getTranscripts() {
    return apiClient.get('/transcripts')
  },
  createTranscript(payload) {
    return apiClient.post('/transcripts', payload)
  },
  updateTranscript(transcriptId, payload) {
    return apiClient.patch(`/transcripts/${transcriptId}`, payload)
  },
  deleteTranscript(transcriptId) {
    return apiClient.delete(`/transcripts/${transcriptId}`)
  },
}