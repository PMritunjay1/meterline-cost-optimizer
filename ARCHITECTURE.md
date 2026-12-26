# Architecture

```mermaid
flowchart LR
  Browser[TypeScript editor and deterministic cost engine]
  Browser --> Draft[Local storage]
  Browser -->|Optional description| Edge[Cloudflare Worker]
  Edge -->|Validate and reserve quota| D1[(D1)]
  Edge -->|Bounded extraction| LLM[OpenAI Responses API]
  LLM -->|Structured fields and inference markers| Edge
  Edge -->|Editable workload| Browser
  Browser -->|Publish validated workload| Edge
  Edge -->|Compute immutable snapshot| D1
  Edge -->|Email report link on request| Resend
  Public[Browser or social crawler] --> Edge
  Edge -->|Report HTML, JSON and dynamic PNG| Public
```

## Browser and server

Vanilla TypeScript lets the pricing calculation and validation modules run in both places, with a small browser payload and fast feedback. Native form elements give keyboard and mobile behaviour without a component framework. The Worker serves public URLs, handles the APIs, and binds to SQLite-backed D1. SQL migrations are versioned in the repo. The preview script uses Node SQLite to exercise the same Worker contract locally.

The description is sent only when the visitor asks to extract it. A strict output schema constrains field names and types, and application validation applies bounds, exact catalog IDs and model context limits. Extracted values enter the manual editor with inference labels. A separate calculate action runs the model rules and shows the report. Timeout, insufficient quota, refusals and invalid provider output all leave the editable form available. The description is kept in browser memory and excluded from local storage, D1 and request logging.

A shared snapshot is published on user action. The server validates the workload, recomputes the result and saves only report data under a randomly generated UUID. The public projection includes usage counts, model/provider, task/tier, cost and pricing date. Leads are a different table, queried only during save. Crawlable server-generated metadata includes an absolute image URL. PNG output is generated from the saved annual figure with a portable bitmap renderer. No email or company name enters the public snapshot.

## Calculations

A line starts at current standard input and output prices. A full switch must meet the quality floor and model limits. Where allowed, a routing proposal keeps the current model for ambiguous requests and sends a fixed, documented share to a smaller model. Compare candidate plans by final estimated cost. Attribute the chosen model allocation first, batch second and cache third. Batch and cache are separate pools on Groq and Mistral, with explicitly documented stack rates used for newer OpenAI, Anthropic and Gemini 4 models. Capacity is a separate 20% scenario. This produces a single set of deltas that sums to the estimated monthly savings. A higher quality requirement can increase the estimate.

## Abuse and spend

The Worker streams and caps JSON input at 16 KB for intake/reports and 4 KB for leads. Intake text is 3,000 characters max, and the complete encoded request is capped at 16,000 bytes. D1 atomically limits intake to four requests per IP per hour and 80 upstream attempts per UTC day globally. The application reserves an attempt before any upstream call, with no retries, tools or user-selected models. At deployment use a dedicated project key for this worker.

Using a padded envelope of 40,000 input tokens at $0.75/1M and 2,400 output tokens at $4.50/1M is $0.0408 per call. The padded input allowance is over twice the full request byte cap and includes room for provider framing. Up to 80 requests cost $3.264 per UTC day at that envelope. The current app makes a single standard-tier GPT-5.4 mini call and sets a nine-second upstream deadline. Failed database accounting disables the AI path. Keep the token bounds and model rate in sync when updating the provider. Lead email is limited to five requests per IP per hour and 90 globally per day. Resend deduplicates in-flight and retry email requests by report and address. A saved lead can be retried if delivery fails.

## 10,000 reports per day

Calculating in the browser and serving immutable public snapshots keeps report creation cheap. First instrument Worker latency, quota rejects, D1 reads/writes and email delivery. Put a CDN cache in front of the public report JSON and PNG, then move email to a queue with retries and delivery event reconciliation. Index and archive old reporting records according to an explicit retention policy. Keep the hard AI budget independent of manual volume. At 80 calls per day the manual path will serve almost all of a launch spike. Raise intake throughput only after measuring completion lift, with a cheaper extraction model or a larger authorized budget.
