import assert from 'node:assert/strict';
import test from 'node:test';
import { parseIntake, parseWorkload } from '../src/schema.ts';

const values = { model:'gpt-6-luna', requests:20000, input:700, output:110, task:'extraction',
  quality:'standard', prefix:0, batch:100 };
const result = (overrides = {}, inferred = ['prefix']) => ({lines:[{values:{...values,...overrides},inferred}]});

test('accepts a valid workload with review markers', () => {
  assert.deepEqual(parseIntake(result()), result().lines);
});
test('rejects unsupported model IDs, string numbers and out-of-range shares', () => {
  for (const invalid of [{model:'unknown'}, {requests:'20000'}, {requests:0}, {batch:101}, {input:1.5}]) {
    assert.equal(parseIntake(result(invalid)), null);
  }
});
test('rejects prompt-injected extra fields and invented inference keys', () => {
  assert.equal(parseIntake(result({secret:'never expose this'})), null);
  assert.equal(parseIntake(result({}, ['company'])), null);
  assert.equal(parseIntake(result({}, ['prefix','prefix'])), null);
});
test('rejects empty reports, context overflow and prototype properties as enums', () => {
  assert.equal(parseIntake({lines:[]}), null);
  assert.equal(parseWorkload(Array(9).fill(values)), null);
  assert.equal(parseWorkload([{...values, task:'__proto__'}]), null);
  assert.equal(parseWorkload([{...values, model:'openai/gpt-oss-20b', input:130000, output:2000}]), null);
});
