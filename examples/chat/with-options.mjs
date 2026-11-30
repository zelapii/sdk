import ZelAI from "../../dist/esm/index.js";

const client = new ZelAI({ apiKey: process.env.ZELAI_API_KEY });

const completion = await client.chat.completions.create(
  {
    model: process.env.ZELAI_MODEL || "deepseek-v4.1-flash-free",
    messages: [{ role: "user", content: "Give me 3 short API security tips." }],
    temperature: 0.2,
  },
  {
    timeoutMs: 15_000,
    headers: { "X-Trace-Id": "example-trace" },
  },
);

console.log(completion.choices[0]?.message?.content);
