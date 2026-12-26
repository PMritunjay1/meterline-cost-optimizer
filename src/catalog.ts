export const tasks = {
  chat: 'Chat',
  extraction: 'Classification / extraction',
  summary: 'Summarisation',
  code: 'Code generation',
  rag: 'RAG / Q&A',
  agent: 'Agentic / multi-step',
} as const;

export const qualities = {
  frontier: 'Must stay frontier',
  standard: 'Good enough is fine',
  budget: 'Cheapest that works',
} as const;

export type Task = keyof typeof tasks;
export type Quality = keyof typeof qualities;
export type Tier = 1 | 2 | 3;
export const tierNames = { 1: 'Small', 2: 'Balanced', 3: 'Frontier' };
export const providers = ['OpenAI', 'Anthropic', 'Google', 'Mistral', 'DeepSeek', 'Groq'] as const;
export type Provider = typeof providers[number];

type Rates = { input: number; output: number; read?: number; write?: number };
export type Model = {
  id: string; name: string; provider: Provider; rates: Rates; tiers: Record<Task, Tier>;
  context: number; maxOutput: number; minPrefix?: number;
  long?: { threshold: number; rates: Rates };
  batch?: 'stack' | 'separate'; tradeoff: string; preview?: true;
};

function tiers(chat: Tier, extraction: Tier, summary: Tier, code: Tier, rag: Tier, agent: Tier) {
  return { chat, extraction, summary, code, rag, agent };
}

function openai(id: string, name: string, input: number, output: number, read: number,
  quality: Record<Task, Tier>, tradeoff: string): Model {
  return {
    id, name, provider: 'OpenAI', tiers: quality, context: 1_050_000, maxOutput: 128_000,
    rates: { input, output, read, write: input * 1.25 }, batch: 'stack', minPrefix: 1024,
    long: { threshold: 272_000, rates: { input: input * 2, output: output * 1.5, read: read * 2, write: input * 2.5 } },
    tradeoff,
  };
}

function claude(id: string, name: string, input: number, output: number, read: number,
  quality: Record<Task, Tier>, tradeoff: string): Model {
  return {
    id, name, provider: 'Anthropic', rates: { input, output, read, write: input * 1.25 },
    tiers: quality, context: 1_000_000, maxOutput: 128_000, minPrefix: 512, batch: 'stack', tradeoff,
  };
}

const haiku = claude('claude-haiku-5-5', 'Claude Haiku 5.5', 0.1, 0.5, 0.01,
  tiers(1, 2, 1, 1, 1, 1), 'Validate unusual classifications against labelled examples.');
haiku.long = { threshold: 100_000, rates: { input: 0.5, output: 2.5, read: 0.05, write: 0.625 } };

export const models: readonly Model[] = [
  openai('gpt-6.3-astra', 'GPT-6.3 Astra', 8, 40, 0.4, tiers(3,3,3,3,3,3), 'High list price for routine traffic.'),
  openai('gpt-6.2-sol', 'GPT-6.2 Sol', 2, 10, 0.1, tiers(2,3,2,2,2,2), 'Test repository-wide changes and long agent runs.'),
  openai('gpt-6-luna', 'GPT-6 Luna', 0.1, 0.5, 0.01, tiers(1,2,1,1,1,1), 'Best for bounded tasks with explicit success criteria.'),
  claude('claude-fable-5-2', 'Claude Fable 5.2', 8, 40, 0.2, tiers(3,3,3,3,3,3), 'Highest Claude list price in this catalog.'),
  claude('claude-opus-5-6', 'Claude Opus 5.6', 4, 20, 0.2, tiers(3,3,3,3,3,3), 'Strong coding and agents, with a higher output price.'),
  claude('claude-sonnet-5-6', 'Claude Sonnet 5.6', 2, 10, 0.1, tiers(2,3,2,2,2,2), 'Evaluate long-horizon tool use before switching.'),
  haiku,
  { id:'gemini-4-carbon', name:'Gemini 4 Carbon', provider:'Google', rates:{input:4,output:20,read:0.2}, tiers:tiers(3,3,3,3,3,3), context:1_000_000,maxOutput:1_000_000,minPrefix:4096,batch:'stack',tradeoff:'Reasoning tokens count toward output spend.' },
  { id:'gemini-4-neon', name:'Gemini 4 Neon', provider:'Google', rates:{input:3,output:15,read:0.15}, tiers:tiers(2,3,2,2,2,2), context:1_000_000,maxOutput:1_000_000,minPrefix:4096,batch:'stack',tradeoff:'Reasoning depth can change token usage.' },
  { id:'gemini-4-hydrogen', name:'Gemini 4 Hydrogen', provider:'Google', rates:{input:1.5,output:7.5,read:0.075}, tiers:tiers(2,2,2,2,2,1), context:1_000_000,maxOutput:1_000_000,minPrefix:4096,batch:'stack',tradeoff:'Test reliability on longer tool chains.' },
  { id:'gemini-3.1-flash-lite', name:'Gemini 3.1 Flash-Lite', provider:'Google', rates:{input:0.25,output:1.5}, tiers:tiers(1,2,1,1,1,1), context:1_048_576,maxOutput:65_536,batch:'separate',tradeoff:'Low-latency processing at the expense of deeper reasoning.' },
  { id:'mistral-large-4', name:'Mistral Large 4', provider:'Mistral', rates:{input:0.7,output:2.1,read:0.07}, tiers:tiers(2,2,2,3,2,3),context:1_000_000,maxOutput:100_000,minPrefix:64,batch:'separate',preview:true,tradeoff:'Public preview. Check stability and availability.' },
  { id:'mistral-5-flash', name:'Mistral 5 Flash', provider:'Mistral', rates:{input:0.21,output:0.6,read:0.025}, tiers:tiers(2,2,2,2,2,2),context:1_000_000,maxOutput:256_000,minPrefix:64,batch:'separate',preview:true,tradeoff:'Public preview. Run a representative eval before routing traffic.' },
  { id:'mistral-5-nano', name:'Mistral 5 Nano', provider:'Mistral', rates:{input:0.105,output:0.3,read:0.0125}, tiers:tiers(1,2,1,1,1,1),context:1_000_000,maxOutput:256_000,minPrefix:64,batch:'separate',preview:true,tradeoff:'Public preview aimed at repetitive, latency-sensitive jobs.' },
  { id:'deepseek-v4-pro', name:'DeepSeek V4 Pro', provider:'DeepSeek', rates:{input:1.32,output:3.96,read:0.044},tiers:tiers(2,3,2,3,2,3),context:1_000_000,maxOutput:384_000,minPrefix:64,tradeoff:'Uses peak pricing. Thinking can increase billed output.' },
  { id:'deepseek-flash', name:'DeepSeek V4.1 Flash', provider:'DeepSeek', rates:{input:0.3,output:1.2,read:0.006},tiers:tiers(2,2,2,2,2,2),context:1_000_000,maxOutput:384_000,minPrefix:64,tradeoff:'Uses peak pricing. No documented batch rate modelled.' },
  { id:'openai/gpt-oss-120b',name:'GPT-OSS 120B',provider:'Groq',rates:{input:0.33,output:0.71,read:0.165},tiers:tiers(2,2,2,2,2,2),context:131_072,maxOutput:65_536,minPrefix:1024,batch:'separate',tradeoff:'Check context, tool behaviour and latency on Groq.' },
  { id:'qwen/qwen3.8-27b',name:'Qwen 3.8 27B',provider:'Groq',rates:{input:0.8,output:4},tiers:tiers(2,2,2,3,2,3),context:131_072,maxOutput:16_384,preview:true,tradeoff:'Public preview, with a smaller output limit on Groq.' },
  { id:'openai/gpt-oss-20b',name:'GPT-OSS 20B',provider:'Groq',rates:{input:0.17,output:0.36,read:0.085},tiers:tiers(1,2,1,1,1,1),context:131_072,maxOutput:65_536,minPrefix:1024,batch:'separate',tradeoff:'Suited to bounded tasks. Test ambiguous examples.' },
];

export const pricingDate = '2026-12-26';
export const modelById = new Map(models.map(model => [model.id, model]));
