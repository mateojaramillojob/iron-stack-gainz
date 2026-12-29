import { defineConfig } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";
import { componentTagger } from "lovable-tagger";
import { VitePWA } from "vite-plugin-pwa";

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => ({
  base: mode === "production" ? "/iron-stack-gainz/" : "/",
  server: {
    host: "::",
    port: 8080,
    hmr: {
      overlay: false,
    },
  },
  plugins: [
    react(),
    mode === "development" && componentTagger(),
    // Precaches the app shell and every exercise drawing, so the app opens and
    // a workout can be logged with no connection at all.
    VitePWA({
      registerType: "autoUpdate",
      includeAssets: ["favicon.ico", "apple-touch-icon.png"],
      workbox: {
        globPatterns: ["**/*.{js,css,html,ico,png,jpg,webp,svg,woff2}"],
        // The drawings push the precache past the 2 MB default.
        maximumFileSizeToCacheInBytes: 6 * 1024 * 1024,
        navigateFallback: "index.html",
      },
      manifest: {
        name: "Iron Stack",
        short_name: "Iron Stack",
        description: "Gym tracker with offline logging.",
        start_url: "/iron-stack-gainz/",
        scope: "/iron-stack-gainz/",
        display: "standalone",
        orientation: "portrait",
        background_color: "#EDEDED",
        theme_color: "#EDEDED",
        icons: [
          { src: "icon-192.png?v=2", sizes: "192x192", type: "image/png" },
          { src: "icon-512.png?v=2", sizes: "512x512", type: "image/png" },
          { src: "icon-maskable-512.png?v=2", sizes: "512x512", type: "image/png", purpose: "maskable" },
        ],
      },
    }),
  ].filter(Boolean),
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
}));
