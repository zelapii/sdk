import ZelAI from "../../dist/esm/index.js";

const client = new ZelAI({ apiKey: process.env.ZELAI_API_KEY });
const models = await client.models.list();
console.log(models.data?.slice(0, 10));
