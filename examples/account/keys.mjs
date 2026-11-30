import ZelAI from "../../dist/esm/index.js";

const client = new ZelAI({ apiKey: process.env.ZELAI_API_KEY });

const created = await client.account.keys.create({
  name: "example-ci-key",
  permission: "full",
  expiresAt: "2027-01-01",
});

console.log("Created key id:", created.id);
console.log("Plaintext key returned once:", Boolean(created.key));

const keys = await client.account.keys.list();
console.log("Keys:", keys);

if (created.id) {
  await client.account.keys.revoke(created.id);
  console.log("Revoked:", created.id);
  // await client.account.keys.delete(created.id);
}
