import type { WorkerEnv } from "../alchemy.run.ts";

// The bindings alchemy.run.ts gives the Worker, for `env` from "cloudflare:workers".
declare global {
  namespace Cloudflare {
    interface Env extends WorkerEnv {}
  }
}
