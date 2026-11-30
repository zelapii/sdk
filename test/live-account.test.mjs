import test from 'node:test';
import assert from 'node:assert/strict';
import ZelAI from '../dist/esm/index.js';

const apiKey = process.env.ZELAI_API_KEY;
const shouldRun = Boolean(apiKey);

test('live: models list', { skip: !shouldRun && 'ZELAI_API_KEY not set' }, async () => {
  const client = new ZelAI({ apiKey });
  const models = await client.models.list();
  assert.ok(Array.isArray(models.data));
});

test('live: account credit', { skip: !shouldRun && 'ZELAI_API_KEY not set' }, async () => {
  const client = new ZelAI({ apiKey });
  const credit = await client.account.credit({ limit: 5 });
  assert.equal(typeof credit, 'object');
});

test('live: account keys list', { skip: !shouldRun && 'ZELAI_API_KEY not set' }, async () => {
  const client = new ZelAI({ apiKey });
  const keys = await client.account.keys.list();
  assert.equal(typeof keys, 'object');
});

test('live: account logs', { skip: !shouldRun && 'ZELAI_API_KEY not set' }, async () => {
  const client = new ZelAI({ apiKey });
  const logs = await client.account.logs({ days: 30, limit: 5, status: 'all' });
  assert.equal(typeof logs, 'object');
});

test('live: account templates list', { skip: !shouldRun && 'ZELAI_API_KEY not set' }, async () => {
  const client = new ZelAI({ apiKey });
  const templates = await client.account.templates.list();
  assert.equal(typeof templates, 'object');
});
