<script setup>
const steps = [
  {
    step: 'STEP 01',
    title: 'Capture or Upload Audio',
    description:
      'Start a live recording session or upload an existing audio clip in the transcription or studio workspace.',
    detail: 'Segmented chunks + draft backup',
  },
  {
    step: 'STEP 02',
    title: 'Transcribe & Refine',
    description:
      'Convert speech to text and clean accidental fillers, stutters, and false starts while keeping intentional delivery.',
    detail: 'Raw + cleaned script views',
  },
  {
    step: 'STEP 03',
    title: 'Clean & Manage Tracks',
    description:
      'Polish studio audio with noise removal and enhancement, preview or download your MP3, and delete files when done.',
    detail: 'Saved history + storage control',
  },
]
</script>

<template>
  <section
    id="how-it-works"
    class="relative z-10 px-4 sm:px-6 py-16 sm:py-24 border-t border-lightBlue/10"
  >
    <div class="max-w-6xl mx-auto">
      <!-- Section Header -->
      <div class="max-w-2xl mb-12 sm:mb-14 space-y-3">
        
        <h2 class="text-3xl sm:text-4xl md:text-5xl font-extrabold tracking-tight text-lightBlue">
          How <span class="text-neonLime">Scripter</span> works.
        </h2>
        <p class="text-sm sm:text-base text-lightBlue/70 font-light leading-relaxed">
          A straightforward three-step loop designed for creators who record often, edit scripts fast, and keep audio tidy.
        </p>
      </div>

      <!-- 3-Step Flow -->
      <div class="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div
          v-for="item in steps"
          :key="item.step"
          class="rounded-3xl bg-darkBgMid/65 border border-lightBlue/15 hover:border-appBlue/60 backdrop-blur-md p-6 sm:p-7 flex flex-col justify-between shadow-xl transition-all duration-300"
        >
          <div class="space-y-4">
            <div class="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-neonLime/10 border border-neonLime/25 text-[11px] font-mono text-neonLime">
              <span>{{ item.step }}</span>
            </div>

            <h3 class="text-xl font-bold text-lightBlue">
              {{ item.title }}
            </h3>

            <p class="text-sm text-lightBlue/70 font-light leading-relaxed">
              {{ item.description }}
            </p>
          </div>

          <div class="mt-6 pt-4 border-t border-lightBlue/10 flex items-center justify-between text-[11px] font-mono text-lightBlue/55">
            <span>PIPELINE</span>
            <span class="text-lightBlue/85">{{ item.detail }}</span>
          </div>
        </div>
      </div>
    </div>
  </section>
</template>