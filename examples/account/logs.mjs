import ZelAI from "../../dist/esm/index.js";

const client = new ZelAI({ apiKey: process.env.ZELAI_API_KEY });
const logs = await client.account.logs({
  days: 30,
  limit: 50,
  status: "all",
});
console.log(logs);
