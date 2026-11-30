import { Guardrails } from "../../dist/esm/index.js";

const guardrails = new Guardrails({
  detectPII: true,
  piiAction: "sanitize",
});

const result = await guardrails.evaluate({
  endpoint: "/chat/completions",
  body: {
    model: "deepseek-v4.1-flash-free",
    messages: [{ role: "user", content: "My email is test@example.com and phone is +1 555 123 4567" }],
  },
});

console.log("Violations:", result.violations);
console.log("Sanitized body:", result.sanitized ?? result);
