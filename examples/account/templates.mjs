import ZelAI from "../../dist/esm/index.js";

const client = new ZelAI({ apiKey: process.env.ZELAI_API_KEY });

const template = await client.account.templates.create({
  name: "Support reply",
  description: "Short support response",
  instructions: "You are a helpful support agent.",
  template: "Answer this customer: {{message}}",
});

console.log("Created template:", template);

const templates = await client.account.templates.list();
console.log("Templates:", templates);
