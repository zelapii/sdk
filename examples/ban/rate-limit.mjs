import { BanManager, MemoryBanStore } from "../../dist/esm/index.js";

const bans = new BanManager({
  store: new MemoryBanStore(),
  loginRateLimit: { limit: 2, windowSeconds: 60, banAfter: 3, banSeconds: 3600 },
});

const ctx = { ip: "198.51.100.7", path: "/login", method: "POST" };
console.log(await bans.check(ctx));
console.log(await bans.check(ctx));
console.log(await bans.check(ctx)); // should be blocked/banned depending on policy
