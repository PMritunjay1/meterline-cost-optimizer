# Pricing sources

Rates are global paid API text prices in USD per 1M tokens. Figures include billable reasoning tokens in output where applicable. Catalog checked 2026-12-26.

## OpenAI

- GPT-6.3 Astra: input $8 / output $40 / cache write $10 / cache read $0.40; over 272,000 input tokens $16 / $60 / $20 / $0.80 — [OpenAI pricing](https://developers.openai.com/api/docs/pricing) — checked 2026-12-26
- GPT-6.2 Sol: input $2 / output $10 / cache write $2.50 / cache read $0.10; over 272,000 input tokens $4 / $15 / $5 / $0.20 — [OpenAI pricing](https://developers.openai.com/api/docs/pricing) — checked 2026-12-26
- GPT-6 Luna: input $0.10 / output $0.50 / cache write $0.125 / cache read $0.01; over 272,000 input tokens $0.20 / $0.75 / $0.25 / $0.02 — [OpenAI pricing](https://developers.openai.com/api/docs/pricing) — checked 2026-12-26
- Batch: 50% of the corresponding rates including eligible cached input and writes. Modelled cache lifetime is 30 minutes and prefix minimum is 1,024 tokens — [pricing](https://developers.openai.com/api/docs/pricing), [cache rules](https://developers.openai.com/api/docs/guides/prompt-caching) — checked 2026-12-26

## Cloudflare Workers AI (intake only)

- Llama 3.3 70B Instruct FP8 Fast: 26,668 Neurons per 1M input tokens / 204,805 per 1M output tokens — [Workers AI pricing](https://developers.cloudflare.com/workers-ai/platform/pricing/) — checked 2026-12-26. The configured Free plan allows 10,000 Neurons per UTC day before rejecting additional requests.

## Anthropic

- Claude Fable 5.2: input $8 / output $40 / cache write $10 / cache read $0.20 — [Claude pricing](https://platform.claude.com/docs/en/about-claude/pricing) — checked 2026-12-26
- Claude Opus 5.6: input $4 / output $20 / cache write $5 / cache read $0.20 — [Claude pricing](https://platform.claude.com/docs/en/about-claude/pricing) — checked 2026-12-26
- Claude Sonnet 5.6: input $2 / output $10 / cache write $2.50 / cache read $0.10 — [Claude pricing](https://platform.claude.com/docs/en/about-claude/pricing) — checked 2026-12-26
- Claude Haiku 5.5: input $0.10 / output $0.50 / cache write $0.125 / cache read $0.01; over 100,000 input tokens $0.50 / $2.50 / $0.625 / $0.05 — [Claude pricing](https://platform.claude.com/docs/en/about-claude/pricing) — checked 2026-12-26
- Batch: 50% of the relevant rates with cache multipliers applied. Modelled writes are five-minute writes and the current models have a 512-token minimum — [pricing](https://platform.claude.com/docs/en/about-claude/pricing#batch-processing), [cache rules](https://platform.claude.com/docs/en/build-with-claude/prompt-caching) — checked 2026-12-26

## Google Gemini API

- Gemini 4 Carbon: input $4 / output $20 / cache read $0.20; batch input $2 / output $10 / read $0.10 — [Google pricing](https://aistudio.google.com/docs/pricing#gemini-4-carbon) — checked 2026-12-26
- Gemini 4 Neon: input $3 / output $15 / cache read $0.15; batch input $1.50 / output $7.50 / read $0.075 — [Google pricing](https://aistudio.google.com/docs/pricing#gemini-4-neon) — checked 2026-12-26
- Gemini 4 Hydrogen: input $1.50 / output $7.50 / cache read $0.075; batch input $0.75 / output $3.75 / read $0.0375 — [Google pricing](https://aistudio.google.com/docs/pricing#gemini-4-hydrogen) — checked 2026-12-26
- Gemini 3.1 Flash-Lite: input $0.25 / output $1.50; batch input $0.125 / output $0.75. The engine excludes explicit cache storage for this model because the form does not collect retention or cache reuse frequency — [Google pricing](https://aistudio.google.com/docs/pricing#gemini-3.1-flash-lite) — checked 2026-12-26
- Gemini 4 implicit caching: 4,096-token floor, zero write surcharge at snapshot date, 95% off cache hits across Standard and Batch. Google lists a write-price change starting 2027-01-12 — [Google caching](https://aistudio.google.com/docs/caching) — checked 2026-12-26

## Mistral

- Mistral Large 4: input $0.70 / output $2.10 / cache read $0.07 — [Mistral pricing](https://docs.mistral.ai/inference/pricing) — checked 2026-12-26
- Mistral 5 Flash: input $0.21 / output $0.60 / cache read $0.025 — [Mistral pricing](https://docs.mistral.ai/inference/pricing) — checked 2026-12-26
- Mistral 5 Nano: input $0.105 / output $0.30 / cache read $0.0125 — [Mistral pricing](https://docs.mistral.ai/inference/pricing) — checked 2026-12-26
- Batch: 50% off eligible requests. Modelled online cache writes use the standard input rate. Assumes distinct online-cache and offline-batch pools for conservative attribution — [batch](https://docs.mistral.ai/inference/batch-processing), [prompt caching](https://docs.mistral.ai/inference/conversations/advanced/prompt-caching) — checked 2026-12-26

## DeepSeek

- DeepSeek V4 Pro: peak input $1.32 / output $3.96 / cache read $0.044 — [DeepSeek pricing](https://api-docs.deepseek.com/quick_start/pricing/) — checked 2026-12-26
- DeepSeek V4.1 Flash (1214): peak input $0.30 / output $1.20 / cache read $0.006 — [DeepSeek pricing](https://api-docs.deepseek.com/quick_start/pricing/) — checked 2026-12-26
- Peak rates are a conservative default for an unspecified schedule. The official catalog has two distinct direct API models. Legacy aliases serve the same Flash model and are omitted. The app excludes off-peak optimisation and batch savings from this estimate — [DeepSeek models and rates](https://api-docs.deepseek.com/quick_start/pricing/), [cache notes](https://api-docs.deepseek.com/guides/kv_cache/) — checked 2026-12-26

## Groq

- GPT-OSS 120B: input $0.33 / output $0.71 / cache read $0.165 — [Groq models](https://console.groq.com/docs/models) — checked 2026-12-26
- GPT-OSS 20B: input $0.17 / output $0.36 / cache read $0.085 — [Groq models](https://console.groq.com/docs/models) — checked 2026-12-26
- Qwen 3.8 27B: input $0.80 / output $4.00, public preview — [Groq model card and prices](https://console.groq.com/docs/model/qwen/qwen3.8-27b) — checked 2026-12-26
- Both GPT-OSS models support 50% batch and 50% cached-input pricing. They cannot stack. The model uses a conservative 1,024-token threshold if the exact threshold is unspecified — [Groq batch](https://console.groq.com/docs/batch), [Groq caching](https://console.groq.com/docs/prompt-caching) — checked 2026-12-26

## Scenario assumptions

80% of qualifying repeated-prefix tokens are reads. The remaining 20% are writes at the provider write rate or regular input rate. Exact TTL, cache segmentation, model tokenisation, taxes, geography, search/embedding fees, retries, and migration costs can change your invoice. Meterline’s 20% is an assignment scenario applied to eligible post-optimization list-rate usage in the calculator, with full coverage assumed.
