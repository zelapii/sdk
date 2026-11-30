import { withRetry } from "../../dist/esm/index.js";

let attempts = 0;
const result = await withRetry(async () => {
  attempts += 1;
  if (attempts < 2) throw new Error("temporary failure");
  return "ok";
}, { attempts: 2, delayMs: 200 });

console.log({ attempts, result });
