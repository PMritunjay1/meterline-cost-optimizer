# Architecture

```mermaid
flowchart LR
  Browser[TypeScript editor and deterministic cost engine]
  Browser --> Draft[Local storage]
  Browser -->|Optional description| Edge[Cloudflare Worker]
  Edge -->|Validate and reserve quota| D1[(D1)]
  Edge -->|Bounded extraction| LLM[Cloudflare Workers AI]
  LLM -->|Structured fields and inference markers| Edge
  Edge -->|Editable workload| Browser
  Browser -->|Publish validated workload| Edge
  Edge -->|Compute immutable snapshot| D1
  Edge -->|Email report link on request| Mail[Resend or Brevo Free]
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

The Worker streams and caps JSON input at 16 KB for intake/reports and 4 KB for leads. Intake text is 3,000 characters max, and the complete encoded model request is capped at 12,000 bytes. D1 atomically limits intake to four requests per IP per hour and 12 upstream attempts per UTC day globally. The Worker uses a fixed Llama 3.3 model on Workers AI, requests schema-constrained JSON and caps generation at 1,200 tokens. It reserves the attempt first and sends one request without tools or retries.

At 26,668 Neurons per million input tokens and 204,805 per million output tokens, a padded envelope of 16,000 input tokens and 1,200 output tokens consumes at most about 673 Neurons per attempt at the published rates. Twelve attempts reserve an estimated envelope of 8,076 Neurons. This is below the Free account's hard limit of 10,000 Neurons per UTC day. Cloudflare refuses further free requests when account quota is exhausted. The Worker returns to manual input after nine seconds. The provider may finish a timed-out call, so the reservation stays used. Failed database accounting also leaves the manual path available. Lead email is limited to five requests per IP per hour and 90 globally per day. A stable provider idempotency key covers retries within the provider's retention window, and D1 records successful acceptance to avoid repeat delivery thereafter. A saved lead can be retried if delivery fails. [Workers AI pricing and quotas](https://developers.cloudflare.com/workers-ai/platform/pricing/)

## 10,000 reports per day

Calculating in the browser and serving immutable public snapshots keeps report creation cheap. First instrument Worker latency, quota rejects, D1 reads/writes and email delivery. Put a CDN cache in front of the public report JSON and PNG, then move email to a queue with retries and delivery event reconciliation. Index and archive old reporting records according to an explicit retention policy. Keep the hard AI budget independent of manual volume. At 12 calls per day the manual path will serve almost all of a launch spike. Raise intake throughput only after measuring completion lift and confirming the trade-offs of a lower-cost extraction model.
