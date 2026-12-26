import { modelById, qualities, tasks } from './catalog.ts';
import type { Quality, Task } from './catalog.ts';

export const maxLines = 8;
export const maxDescription = 3000;
export type Line = {
  model: string; requests: number; input: number; output: number;
  task: Task; quality: Quality; prefix: number; batch: number;
};
export const lineKeys = ['model', 'requests', 'input', 'output', 'task', 'quality', 'prefix', 'batch'] as const;
export type LineKey = typeof lineKeys[number];
export type IntakeLine = { values: Line; inferred: LineKey[] };

export function record(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function integer(value: unknown, min: number, max: number): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= min && value <= max;
}

export function parseLine(value: unknown): Line | null {
  if (!record(value)) return null;
  const { model, requests, input, output, task, quality, prefix, batch } = value;
  const selected = typeof model === 'string' ? modelById.get(model) : undefined;
  if (!selected || typeof model !== 'string' || !integer(requests, 1, 1_000_000_000)
    || !integer(input, 1, selected.context) || !integer(output, 1, selected.maxOutput)
    || input + output > selected.context || typeof task !== 'string' || !Object.hasOwn(tasks, task)
    || typeof quality !== 'string' || !Object.hasOwn(qualities, quality)
    || !integer(prefix, 0, 100) || !integer(batch, 0, 100)) return null;
  return { model, requests, input, output, task: task as Task, quality: quality as Quality, prefix, batch };
}

export function parseWorkload(value: unknown): Line[] | null {
  if (!Array.isArray(value) || !value.length || value.length > maxLines) return null;
  const lines = value.map(parseLine);
  return lines.every(line => line !== null) ? lines : null;
}

export function parseIntake(value: unknown): IntakeLine[] | null {
  if (!record(value) || Object.keys(value).length !== 1 || !Array.isArray(value.lines)
    || !value.lines.length || value.lines.length > maxLines) return null;
  const lines: IntakeLine[] = [];
  for (const item of value.lines) {
    if (!record(item) || Object.keys(item).length !== 2 || !record(item.values)
      || Object.keys(item.values).length !== lineKeys.length || !Array.isArray(item.inferred)) return null;
    const values = parseLine(item.values);
    const inferred: unknown[] = item.inferred;
    if (!values || !inferred.every(key => lineKeys.includes(key as LineKey))
      || new Set(inferred).size !== inferred.length) return null;
    lines.push({ values, inferred: inferred as LineKey[] });
  }
  return lines;
}

export const intakeSchema = {
  type: 'object', additionalProperties: false, required: ['lines'], properties: {
    lines: { type: 'array', minItems: 1, maxItems: maxLines, items: {
      type: 'object', additionalProperties: false, required: ['values', 'inferred'], properties: {
        values: { type: 'object', additionalProperties: false, required: lineKeys, properties: {
          model: { type: 'string', enum: [...modelById.keys()] },
          requests: { type: 'integer', minimum: 1, maximum: 1_000_000_000 },
          input: { type: 'integer', minimum: 1, maximum: 1_050_000 },
          output: { type: 'integer', minimum: 1, maximum: 1_000_000 },
          task: { type: 'string', enum: Object.keys(tasks) },
          quality: { type: 'string', enum: Object.keys(qualities) },
          prefix: { type: 'integer', minimum: 0, maximum: 100 },
          batch: { type: 'integer', minimum: 0, maximum: 100 },
        }},
        inferred: { type: 'array', maxItems: lineKeys.length, items: { type: 'string', enum: lineKeys } },
      },
    }},
  },
};
