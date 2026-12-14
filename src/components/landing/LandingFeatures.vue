<script setup>
const features = [
  {
    tag: '01 · TRANSCRIBE',
    title: 'Segmented Voice & File Transcription',
    description:
      'Record long sessions in automatic segments with local draft safety or upload existing audio files, then turn speech into structured scripts.',
    highlights: [
      'Chunked recording with local draft recovery',
      'Direct audio file upload for existing takes',
      'Saved transcript history ready to edit and export',
    ],
  },
  {
    tag: '02 · SCRIPT CLEANUP',
    title: 'Intentional Script Editing',
    description:
      'Strips accidental fillers, stutters, and false starts while keeping your natural rhythm, emphasis, and deliberate phrasing intact.',
    highlights: [
      'Removes accidental um/uh tics and false starts',
      'Preserves intentional repetition and delivery',
      'Formats text into clean, readable paragraphs',
    ],
  },
  {
    tag: '03 · AUDIO STUDIO',
    title: 'Background Noise & Vocal Polish',
    description:
      'Clean raw recordings or uploaded tracks with studio noise removal and audio enhancement, then preview, download, or manage files in storage.',
    highlights: [
      'Toggleable noise removal and audio enhancement',
      'Instant modal playback and MP3 download',
      'Direct storage cleanup when you no longer need a clip',
    ],
  },
]
</script>

<template>
  <section
    id="features"
    class="relative z-10 px-4 sm:px-6 py-16 sm:py-24 border-t border-lightBlue/10"
  >
    <div class="max-w-6xl mx-auto">
      <!-- Section Header -->
      <div class="max-w-2xl mb-12 sm:mb-14 space-y-3">
        <h2 class="text-3xl sm:text-4xl md:text-5xl font-extrabold tracking-tight text-lightBlue">
          Built for <span class="text-neonLime">clear scripts</span> and cleaner sound.
        </h2>
        <p class="text-sm sm:text-base text-lightBlue/70 font-light leading-relaxed">
          Move from raw voice capture to polished scripts and cleaned audio tracks without switching between disconnected tools.
        </p>
      </div>

      <!-- Responsive Feature Cards -->
      <div class="grid grid-cols-1 md:grid-cols-3 gap-6">
        <article
          v-for="item in features"
          :key="item.tag"
          class="group rounded-3xl bg-darkBgMid/70 border border-lightBlue/15 hover:border-neonLime/45 backdrop-blur-md p-6 sm:p-7 flex flex-col justify-between shadow-xl transition-all duration-300 hover:-translate-y-1"
        >
          <div class="space-y-4">
            <div class="flex items-center justify-between gap-2">
              <span class="text-[11px] font-mono tracking-wider text-neonLime/90">
                {{ item.tag }}
              </span>
              <span class="w-2 h-2 rounded-full bg-appBlue group-hover:bg-neonLime transition-colors"></span>
            </div>

            <h3 class="text-xl font-bold text-lightBlue group-hover:text-neonLime transition-colors">
              {{ item.title }}
            </h3>

            <p class="text-sm text-lightBlue/70 font-light leading-relaxed">
              {{ item.description }}
            </p>
          </div>

          <ul class="mt-6 pt-5 border-t border-lightBlue/10 space-y-2.5 text-xs text-lightBlue/80">
            <li
              v-for="point in item.highlights"
              :key="point"
              class="flex items-start gap-2.5"
            >
              <span class="mt-1.5 w-1.5 h-1.5 rounded-full bg-neonLime shrink-0"></span>
              <span>{{ point }}</span>
            </li>
          </ul>
        </article>
      </div>
    </div>
  </section>
</template>