import { modelById, models, pricingDate, tierNames } from './catalog.ts';
import type { Model, Tier } from './catalog.ts';
import type { Line } from './schema.ts';

export const leverLabels = {
  downgrade: 'Model switch', routing: 'Routing', batch: 'Batch processing', caching: 'Prompt caching',
} as const;
export type Lever = keyof typeof leverLabels;
type Allocation = { model: Model; share: number };
type Plan = { allocations: Allocation[]; kind: 'keep' | 'switch' | 'route'; list: number; batch: number; optimized: number };
type Option = { name: string; provider: string; tier: Tier; list: number; optimized: number; tradeoff: string };
const floors = { frontier: 3, standard: 2, budget: 1 } as const;
const routingShares = { extraction: 0.4, chat: 0.2, summary: 0.25, code: 0, rag: 0, agent: 0 } as const;
const cacheHit = 0.8;

function ratesFor(model: Model, input: number) {
  return model.long && input > model.long.threshold ? model.long.rates : model.rates;
}

function candidateFits(model: Model, line: Line) {
  return line.input + line.output <= model.context && line.output <= model.maxOutput;
}

function estimate(line: Line, allocations: Allocation[], kind: Plan['kind']): Plan {
  const totals = { allocations, kind, list: 0, batch: 0, optimized: 0 };
  for (const { model, share } of allocations) {
    const rates = ratesFor(model, line.input);
    const scale = line.requests * share / 1_000_000;
    const list = line.input * rates.input + line.output * rates.output;
    const batchShare = model.batch ? line.batch / 100 : 0;
    const batch = list * (1 - batchShare * 0.5);
    const prefix = Math.floor(line.input * line.prefix / 100);
    const read = rates.read ?? rates.input;
    const write = rates.write ?? rates.input;
    const prefixDelta = prefix >= (model.minPrefix ?? Infinity)
      ? Math.max(0, prefix * (rates.input - (read * cacheHit + write * (1 - cacheHit)))) : 0;
    const cacheEligible = 1 - batchShare + (model.batch === 'stack' ? batchShare * 0.5 : 0);
    totals.list += list * scale;
    totals.batch += batch * scale;
    totals.optimized += (batch - prefixDelta * cacheEligible) * scale;
  }
  return totals;
}

export function estimateModel(model: Model, line: Line) {
  return estimate(line, [{ model, share: 1 }], 'keep');
}

export function auditLine(line: Line) {
  const current = modelById.get(line.model);
  if (!current) throw new Error('Unknown model');
  const baseline = estimateModel(current, line);
  const floor = floors[line.quality];
  const eligible = models.filter(model => candidateFits(model, line) && model.tiers[line.task] >= floor);
  const options: Option[] = eligible.map(model => {
    const plan = estimateModel(model, line);
    return { name: model.name, provider: model.provider, tier: model.tiers[line.task],
      list: plan.list, optimized: plan.optimized, tradeoff: model.tradeoff };
  }).sort((a, b) => a.optimized - b.optimized || a.list - b.list || a.name.localeCompare(b.name));
  const proposals = eligible.filter(model => model.id !== current.id)
    .map(model => estimate(line, [{ model, share: 1 }], 'switch'));
  if (current.tiers[line.task] >= floor) proposals.unshift(baseline);

  const routingShare = line.quality === 'frontier' ? 0 : routingShares[line.task];
  if (routingShare && current.tiers[line.task] >= floor) {
    for (const model of models) {
      if (model.id === current.id || !candidateFits(model, line) || model.tiers[line.task] > 2) continue;
      proposals.push(estimate(line, [{ model: current, share: 1 - routingShare }, { model, share: routingShare }], 'route'));
    }
  }
  proposals.sort((a, b) => a.optimized - b.optimized);
  const best = proposals[0];
  const qualificationGap = current.tiers[line.task] < floor;
  const chosen = best && (qualificationGap || best.optimized < baseline.optimized - 1e-9) ? best : baseline;
  const delta = baseline.list - chosen.list;
  const levers = {
    downgrade: chosen.kind === 'switch' ? delta : 0,
    routing: chosen.kind === 'route' ? delta : 0,
    batch: chosen.list - chosen.batch,
    caching: chosen.batch - chosen.optimized,
  };
  let reason = 'Keeping this model is the lowest estimated cost under the selected workload assumptions.';
  if (chosen.kind === 'switch') reason = 'This ' + tierNames[chosen.allocations[0].model.tiers[line.task]].toLowerCase() + ' model has the lowest estimated cost among evaluated plans that meet your quality floor.';
  if (chosen.kind === 'route') reason = 'Try routing ' + Math.round(routingShare * 100) + '% of predictable requests to the smaller model and keep the current model for ambiguous traffic.';
  if (qualificationGap) reason += best ? ' Your current model is below the requested tier.' : ' No catalog model meets both the requested tier and token limits.';
  return { line, current: current.name, currentProvider: current.provider, currentCost: baseline.list,
    optimized: chosen.optimized, savings: baseline.list - chosen.optimized, levers, reason, options: options.slice(0, 3),
    allocation: chosen.allocations.map(({ model, share }) => ({ name: model.name, provider: model.provider, share })),
  };
}

export type Report = ReturnType<typeof audit>;

export function audit(lines: Line[]) {
  const entries = lines.map(auditLine);
  const totals = { current: 0, optimized: 0, levers: { downgrade: 0, routing: 0, batch: 0, caching: 0 } };
  for (const entry of entries) {
    totals.current += entry.currentCost;
    totals.optimized += entry.optimized;
    for (const key of Object.keys(leverLabels) as Lever[]) totals.levers[key] += entry.levers[key];
  }
  const savings = totals.current - totals.optimized;
  const commitment = totals.optimized * 0.20;
  return { entries, ...totals, savings, annual: savings * 12, commitment, afterCommitment: totals.optimized - commitment, pricingDate };
}
