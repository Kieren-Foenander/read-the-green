import { cloudflare } from "@cloudflare/vite-plugin";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import react from "@vitejs/plugin-react";
import reylo from "reylo/vite";
import { defineConfig } from "vite";

export default defineConfig({
  // Files served from the site root: web manifest, icons, service worker and _headers.
  publicDir: "assets/pwa",
  // `cf deploy` uploads these, so Worker stack traces point at the source.
  environments: { ssr: { build: { sourcemap: true } } },
  plugins: [
    reylo(),
    cloudflare(),
    tanstackStart({ prerender: { enabled: true, crawlLinks: false } }),
    react(),
  ],
});
