import ZelAI from "../../dist/esm/index.js";

const client = new ZelAI({ apiKey: process.env.ZELAI_API_KEY });
const credit = await client.account.credit({ limit: 20 });
console.log(credit);
