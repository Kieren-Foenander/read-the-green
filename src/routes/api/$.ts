import { createFileRoute } from "@tanstack/react-router";
import { env } from "cloudflare:workers";
import { handleApi } from "../../server/api";

export const Route = createFileRoute("/api/$")({
  server: {
    handlers: {
      ANY: ({ request }) => handleApi(request, env),
    },
  },
});
