import assert from 'node:assert/strict';
import test from 'node:test';
import { audit, auditLine, estimateModel } from '../src/engine.ts';
import { modelById } from '../src/catalog.ts';

const line = { model: 'gpt-6.3-astra', requests: 1_000_000, input: 2000, output: 100,
  prefix: 0, batch: 0, task: 'agent', quality: 'frontier' };
const close = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-7, actual + ' vs ' + expected);

test('uses published input and output rates for the current monthly baseline', () => {
  close(auditLine(line).currentCost, 2000 * 8 + 100 * 40);
});
test('applies the OpenAI long context tier above the published threshold', () => {
  close(auditLine({ ...line, requests: 1000, input: 272001 }).currentCost, (272001 * 16 + 100 * 60) / 1000);
});
test('only returns frontier options when frontier is required', () => {
  const result = auditLine(line);
  assert.equal(result.options.length, 3);
  assert.ok(result.options.every(option => option.tier === 3));
  assert.equal(result.levers.routing, 0);
});
test('prices a separate batch pool on Groq without double-counting cached tokens', () => {
  const groq = estimateModel(modelById.get('openai/gpt-oss-20b'), {
    ...line, input:2000, prefix:75, batch:50, output:500, requests:1000
  });
  const list = (2000 * 0.17 + 500 * 0.36) / 1000;
  close(groq.list - groq.batch, list * 0.25);
  close(groq.batch - groq.optimized, 1500 * (0.17 - 0.085) * 0.8 * 0.5 / 1000);
});
test('charges writes and applies half-price batch cache rates for stackable OpenAI traffic', () => {
  const open = estimateModel(modelById.get('gpt-6-luna'), {
    ...line, input:2000, output:500, prefix:90, batch:50, requests:1000
  });
  close(open.list - open.batch, (2000 * 0.1 + 500 * 0.5) * 0.25 / 1000);
  close(open.batch - open.optimized, 1800 * (0.1 - (0.01 * 0.8 + 0.125 * 0.2)) * 0.75 / 1000);
});
test('routes predictable chat traffic when it beats the single-model plans', () => {
  const result = auditLine({ ...line, model:'mistral-5-flash', task:'chat', quality:'standard', input:100, output:100 });
  assert.equal(result.allocation.length, 2);
  assert.equal(result.allocation[1].share, 0.2);
  assert.ok(result.levers.routing > 0);
  assert.equal(result.levers.downgrade, 0);
});
test('excludes small-context candidates when input plus output exceed their context', () => {
  const result = auditLine({ ...line, input: 150000, output:5000, task:'extraction', quality:'budget' });
  assert.ok(result.options.every(option => option.provider !== 'Groq'));
});
test('reports actual incremental savings and keeps the capacity scenario separate', () => {
  const report = audit([line, { ...line, task:'extraction', quality:'budget', batch:50 }]);
  close(report.savings, report.current - report.optimized);
  close(report.annual, report.savings * 12);
  close(report.afterCommitment, report.optimized * 0.8);
  close(Object.values(report.levers).reduce((sum, amount) => sum + amount, 0), report.savings);
});
