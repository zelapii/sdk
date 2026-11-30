import { createZelAIWorker, Guardrails, MemoryBanStore } from "../../dist/esm/index.js";

export default createZelAIWorker({
  basePath: "/v1",
  guardrails: new Guardrails({
    detectPromptInjection: true,
    injectionAction: "block",
  }),
  security: {
    banStore: new MemoryBanStore(),
    ipAccountBinding: true,
    loginRateLimit: { limit: 10, windowSeconds: 60, banAfter: 30, banSeconds: 3600 },
    signupRateLimit: { limit: 5, windowSeconds: 600, banAfter: 10, banSeconds: 86400 },
    apiRateLimit: { limit: 120, windowSeconds: 60, banAfter: 400, banSeconds: 3600 },
  },
  hooks: {
    identifyAccount: ({ request }) => request.headers.get("x-user-id") ?? undefined,
  },
});
