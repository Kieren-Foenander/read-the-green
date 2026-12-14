import { bindings, defineConfig } from "cf/config";

export default defineConfig({
  worker: {
    name: "read-the-green",
    compatibilityDate: "2026-12-13",
    entrypoint: "@tanstack/react-start/server-entry",
    workersDev: true,
    previewUrls: false,
    observability: { enabled: true },
    assets: { runWorkerFirst: ["/api/*"] },
    env: {
      DB: bindings.d1({
        name: "read-the-green",
        id: "b0a2c85e-3876-4c48-b7bf-58d0e9a02650",
      }),
    },
  },
});
