import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import test from 'node:test';
import worker from '../src/worker.ts';
import { intakeModel, maxDailyCalls, outputCeiling } from '../src/intake.ts';

const migration = readFileSync(new URL('../migrations/0001_initial.sql', import.meta.url), 'utf8');
const origin = 'https://audit.example';
const workload = {model:'gpt-6.3-astra',requests:100000,input:2000,output:400,task:'extraction',quality:'budget',prefix:40,batch:100};

function setup() {
  const database = new DatabaseSync(':memory:');
  database.exec(migration);
  const env = {
    DB: { prepare(sql) { return {
      bind(...params) { return {
        async first() { return database.prepare(sql).get(...params) ?? null; },
        async run() { return database.prepare(sql).run(...params); },
      }; },
    }; } },
    ASSETS: { async fetch() { return new Response('<title>Landing</title><!-- REPORT_META -->'); } },
  };
  return { database, env, call(path, body, extra = {}) {
    return worker.fetch(new Request(origin + path, body === undefined ? undefined : { method:'POST',
      headers:{'Content-Type':'application/json', Origin:origin, ...extra}, body:JSON.stringify(body) }), env);
  } };
}

test('creates separate private leads and public snapshots with valid OG metadata and PNG', async () => {
  const { call, database } = setup();
  const created = await call('/api/reports', { lines:[{ ...workload, company:'secret', email:'private@example.com' }] });
  assert.equal(created.status, 201);
  const { id } = await created.json();
  const contact = await call('/api/leads', {reportId:id, email:'private@example.com', company:'secret', call:true});
  assert.equal(contact.status, 200);
  assert.equal((await contact.json()).emailed, false);
  assert.equal(database.prepare('SELECT company FROM leads').get().company, 'secret');
  const snapshot = await (await call('/api/reports/' + id)).text();
  assert.ok(!snapshot.includes('private@example.com') && !snapshot.includes('secret'));
  const html = await (await call('/r/' + id)).text();
  assert.match(html, /twitter:card/);
  assert.match(html, /og:image/);
  assert.match(html, /\$[\d,]+\.\d{2} estimated annual savings/);
  const image = await call('/og/' + id + '.png');
  assert.equal(image.headers.get('Content-Type'), 'image/png');
  const pixels = Buffer.from(await image.arrayBuffer());
  assert.equal(pixels.readUInt32BE(16), 1200);
  assert.equal(pixels.readUInt32BE(20), 630);
});
test('falls back when AI is disabled and rejects oversized or cross-origin payloads', async () => {
  const { call } = setup();
  assert.equal((await call('/api/intake', {description:'We use a chat API 20,000 times a month.'})).status, 503);
  assert.equal((await call('/api/intake', {description:'x'.repeat(20000)})).status, 413);
  assert.equal((await call('/api/reports', {lines:[workload]}, {Origin:'https://other.example'})).status, 403);
});
test('reserves the global daily LLM cap before calling a provider', async () => {
  const { call, database, env } = setup();
  let called = false;
  env.AI = { async run() { called = true; } };
  database.prepare('INSERT INTO quotas VALUES (?,?,?)').run('intake/global', Math.floor(Date.now()/86400000)*86400, maxDailyCalls);
  const response = await call('/api/intake', {description:'We use a chat API 20,000 times a month.'});
  assert.equal(response.status, 429);
  assert.match(await response.text(), /allowance/);
  assert.equal(called, false);
});
test('requests Workers AI JSON mode and validates reviewable output', async () => {
  const { call, env } = setup();
  for (const respond of [
    value => ({ response: value }),
    value => ({ response: JSON.stringify(value) }),
    value => ({ choices: [{ message: { content: JSON.stringify(value) } }] }),
  ]) {
    env.AI = { async run(model, input) {
      assert.equal(model, intakeModel);
      assert.equal(input.response_format.type, 'json_schema');
      assert.equal(input.max_tokens, outputCeiling);
      assert.equal(input.messages[1].role, 'user');
      return respond({ lines: [{ values: workload, inferred: ['input'] }] });
    } };
    const response = await call('/api/intake', {description:'We run GPT-6.3 Astra for ticket extraction.'});
    assert.equal(response.status, 200);
    assert.deepEqual((await response.json()).lines[0], { values: workload, inferred: ['input'] });
  }
  env.AI = { async run() { return { response: '{broken JSON' }; } };
  const invalid = await call('/api/intake', {description:'We run a support chat assistant in production.'});
  assert.equal(invalid.status, 502);
  assert.match(await invalid.text(), /Enter the details/);
});
test('enforces a contact rate limit and preserves existing private contacts', async () => {
  const { call, database } = setup();
  const {id} = await (await call('/api/reports',{lines:[workload]})).json();
  for (let index = 0; index < 5; index++) assert.equal((await call('/api/leads',{reportId:id,email:'a@example.com'})).status, 200);
  assert.equal((await call('/api/leads',{reportId:id,email:'b@example.com'})).status, 429);
  assert.equal(database.prepare('SELECT COUNT(*) AS count FROM leads').get().count, 1);
});
test('sends a single Brevo report email when a verified mailbox is configured', async t => {
  const { call, env } = setup();
  env.BREVO_API_KEY = 'test-key';
  env.BREVO_FROM_EMAIL = 'sender@example.com';
  const requests = [];
  t.mock.method(globalThis, 'fetch', async (input, options) => {
    requests.push({ input, options, payload: JSON.parse(options.body) });
    return Response.json({ messageId: 'test-id' }, { status: 201 });
  });
  const { id, url } = await (await call('/api/reports', { lines: [workload] })).json();
  const contact = { reportId: id, email: 'reader@example.com' };
  assert.equal((await (await call('/api/leads', contact)).json()).emailed, true);
  assert.equal((await (await call('/api/leads', contact)).json()).emailed, true);
  assert.equal(requests.length, 1);
  assert.equal(requests[0].input, 'https://api.brevo.com/v3/smtp/email');
  assert.equal(requests[0].options.headers['api-key'], 'test-key');
  assert.equal(requests[0].payload.sender.email, env.BREVO_FROM_EMAIL);
  assert.deepEqual(requests[0].payload.to, [{ email: contact.email }]);
  assert.ok(requests[0].payload.textContent.includes(url));
  assert.match(requests[0].payload.headers.IdempotencyKey, /^[\da-f]{8}-[\da-f]{4}-8[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/);
});
