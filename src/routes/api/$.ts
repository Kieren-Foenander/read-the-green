import { createFileRoute } from "@tanstack/react-router";
import { handleApi } from "../../server/api";

export const Route = createFileRoute("/api/$")({
  server: {
    handlers: {
      ANY: async ({ request }) => {
        // Loaded on demand because the build prerenders the page in Node, which has no such module.
        const { env } = await import("cloudflare:workers");

        return handleApi(request, env);
      },
    },
  },
});
