import ZelAI from "../../dist/esm/index.js";

const client = new ZelAI({ apiKey: process.env.ZELAI_API_KEY });

const completion = await client.chat.completions.create({
  model: process.env.ZELAI_MODEL || "deepseek-v4.1-flash-free",
  messages: [{ role: "user", content: "Explain ZelAI in one sentence." }],
});

console.log(completion.choices[0]?.message?.content);
