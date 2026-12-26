import type { Line } from './schema.ts';

export const sample: Line[] = [
  { model: 'claude-opus-5-6', requests: 400_000, input: 3800, output: 550, task: 'chat', quality: 'standard', prefix: 65, batch: 5 },
  { model: 'gpt-6.2-sol', requests: 900_000, input: 900, output: 110, task: 'extraction', quality: 'budget', prefix: 20, batch: 100 },
];
