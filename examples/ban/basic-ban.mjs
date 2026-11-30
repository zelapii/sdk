import { BanManager, MemoryBanStore } from "../../dist/esm/index.js";

const bans = new BanManager({ store: new MemoryBanStore() });

await bans.ban("ip", "203.0.113.10", "spam", "Blocked for spam activity");

const decision = await bans.check({
  ip: "203.0.113.10",
  path: "/v1/chat/completions",
  method: "POST",
});

console.log(decision.allowed);
console.log(decision.banned);
