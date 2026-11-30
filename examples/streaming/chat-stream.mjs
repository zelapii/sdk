import ZelAI from "../../dist/esm/index.js";

const client = new ZelAI({ apiKey: process.env.ZELAI_API_KEY });

const stream = await client.chat.completions.create({
  model: process.env.ZELAI_MODEL || "deepseek-v4.1-flash-free",
  messages: [{ role: "user", content: "Write a short poem about clean APIs." }],
  stream: true,
});

for await (const chunk of stream) {
  process.stdout.write(chunk.choices?.[0]?.delta?.content ?? "");
}
process.stdout.write("\n");
