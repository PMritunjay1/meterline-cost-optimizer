import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import test from 'node:test';
import worker from '../src/worker.ts';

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
  env.OPENAI_API_KEY = 'fake-test-key';
  database.prepare('INSERT INTO quotas VALUES (?,?,80)').run('intake/global', Math.floor(Date.now()/86400000)*86400);
  const response = await call('/api/intake', {description:'We use a chat API 20,000 times a month.'});
  assert.equal(response.status, 429);
  assert.match(await response.text(), /allowance/);
});
test('enforces a contact rate limit and preserves existing private contacts', async () => {
  const { call, database } = setup();
  const {id} = await (await call('/api/reports',{lines:[workload]})).json();
  for (let index = 0; index < 5; index++) assert.equal((await call('/api/leads',{reportId:id,email:'a@example.com'})).status, 200);
  assert.equal((await call('/api/leads',{reportId:id,email:'b@example.com'})).status, 429);
  assert.equal(database.prepare('SELECT COUNT(*) AS count FROM leads').get().count, 1);
});
