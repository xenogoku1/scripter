import vue from "@vitejs/plugin-vue";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "vite";
import { fileURLToPath, URL } from "node:url";
import { VitePWA } from "vite-plugin-pwa";

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    tailwindcss(),
    vue(),
    VitePWA({
      registerType: "autoUpdate",
      includeAssets: ["favicon.ico", "logo.png"],
      manifest: {
        id: "/",
        name: "Scripter",
        short_name: "Scripter",
        description:
          "Voice-to-script transcription and studio audio workspace.",
        start_url: "/",
        scope: "/",
        display: "standalone",
        theme_color: "#171A1C",
        background_color: "#0B0C0E",
        icons: [
          {
            src: "/logo.png",
            sizes: "492x507",
            type: "image/png",
            purpose: "any",
          },
        ],
      },
      workbox: {
        cleanupOutdatedCaches: true,
        globPatterns: ["**/*.{js,css,html,ico,png,svg,woff2}"],
        navigateFallback: "/index.html",
        navigateFallbackDenylist: [/^\/api\//, /^\/auth\//],
        runtimeCaching: [
          {
            urlPattern: ({ url }) =>
              url.hostname.endsWith(".supabase.co") ||
              url.pathname.startsWith("/api/") ||
              url.pathname.startsWith("/auth/") ||
              /\.(mp3|aac|m4a|wav|ogg|webm)$/i.test(url.pathname),
            handler: "NetworkOnly",
          },
        ],
      },
      devOptions: {
        enabled: false,
      },
    }),
  ],
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
});