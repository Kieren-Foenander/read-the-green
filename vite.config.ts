import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import react from "@vitejs/plugin-react";
import reylo from "reylo/vite";
import { defineConfig } from "vite";
import { site } from "./src/site.ts";

// Alchemy adds its Cloudflare plugin when it serves or deploys the site. See alchemy.run.ts.
export default defineConfig({
  // Files served from the site root: web manifest, icons, service worker and _headers.
  publicDir: "assets/pwa",
  environments: {
    ssr: {
      build: {
        // Uploaded with the Worker, so its stack traces point at the source.
        sourcemap: true,
        rolldownOptions: { external: ["cloudflare:workers"] },
      },
    },
  },
  plugins: [
    reylo(),
    tanstackStart({
      prerender: {
        enabled: true,
        crawlLinks: false,
        // Writes about.html, which Cloudflare serves at /about without a redirect.
        autoSubfolderIndex: false,
      },
      // Both pages are prerendered and listed in /sitemap.xml.
      pages: [{ path: "/" }, { path: "/about" }],
      sitemap: { enabled: true, host: site },
    }),
    react(),
  ],
});
