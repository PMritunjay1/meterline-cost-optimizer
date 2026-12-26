# Meterline Audit

Meterline Audit helps engineering leads estimate the API bill across several LLM workloads. It ranks model candidates within task-specific quality floors, shows the effect of batch, cache and routing, and creates a shareable report the team can review together.

[Public calculator preview](https://pmritunjay1.github.io/meterline-cost-optimizer/) · [Temporary Cloudflare deployment](https://meterline-token-audit.stream-dewberry.workers.dev/) · [Demo walkthrough](docs/demo.mp4) · [CI runs](https://github.com/PMritunjay1/meterline-cost-optimizer/actions/workflows/ci.yml)

The GitHub Pages preview runs the manual calculator in the browser. The temporary Cloudflare deployment expires unless claimed. Plain-English intake uses the Workers AI binding on a Cloudflare Free account. Report delivery can use Resend Free or Brevo Free.

Mobile Lighthouse on the temporary deployment reported median scores of 98 Performance, 100 Accessibility and 100 Best Practices across three runs.

## Screenshots

| Landing | Workload editor | Results |
|---|---|---|
| [![Landing and example estimate](docs/screenshots/landing.png)](docs/screenshots/landing.png) | [![Two editable workload lines](docs/screenshots/workload.png)](docs/screenshots/workload.png) | [![Itemized savings and model comparison](docs/screenshots/results.png)](docs/screenshots/results.png) |

[Live AI intake review](docs/screenshots/intake-reviewed.png) · [Model comparison](docs/screenshots/comparison.png) · [Public report](docs/screenshots/shared-report.png) · [Mobile landing](docs/screenshots/mobile.png)

## Quick start

Requires Node.js 24 and npm.

```sh
npm ci
npm run preview
```

Open http://127.0.0.1:4173 and choose **Load example** or enter a workload. The preview server uses a real local SQLite database for public reports and contact capture. Production uses Cloudflare D1. Manual calculation runs in the browser. The AI and email controls fall back gracefully when their keys are absent.

Run all CI commands:

```sh
npm run lint
npm run typecheck
npm test
npm run build
```

### Cloudflare deployment

Sign in to the Free account that should own the Worker. Deploy once to provision D1 automatically, then apply the migration. Workers AI uses the account's free quota through the Worker binding.

```sh
npx wrangler login
npm run deploy
npx wrangler d1 migrations apply DB --remote
```

If you own a verified domain in Resend Free, add its credentials:

```sh
npx wrangler secret put RESEND_API_KEY
npx wrangler secret put RESEND_FROM
```

If you have a verified sender mailbox in Brevo Free, add these instead:

```sh
npx wrangler secret put BREVO_API_KEY
npx wrangler secret put BREVO_FROM_EMAIL
```

Keep the sending account on its Free plan. Brevo documents rewriting the sender address for unauthenticated domains, including free mailbox providers. Verify your sender through its email confirmation before a delivery check. [Brevo sender setup](https://help.brevo.com/hc/en-us/articles/208836149-Create-a-new-sender-From-name-and-From-email) · [Brevo sender requirements](https://help.brevo.com/hc/en-us/articles/14925263522578-Comply-with-Gmail-Yahoo-and-Microsoft-s-requirements-for-email-senders)

| Name | Use |
|---|---|
| `DB` | Cloudflare D1 binding. Created from the Wrangler config and initialized with the SQL migration. |
| `AI` | Workers AI binding. The Cloudflare Free account enforces 10,000 Neurons per UTC day across the account. A separate provider key is unnecessary. |
| `RESEND_API_KEY` | Enables transactional report email. |
| `RESEND_FROM` | Sender on a verified domain, such as `Meterline Audit <reports@example.com>`. |
| `BREVO_API_KEY` | Alternative free transactional provider. Use only one provider's credential pair. |
| `BREVO_FROM_EMAIL` | Mailbox address verified in your Brevo sender settings. |
| `METERLINE_BOOKING_URL` | Optional HTTPS calendar URL. Without it, the high-savings form records a call request for follow-up. |

Use a local ignored `.dev.vars` for preview or Wrangler development. The Node preview has no Cloudflare AI binding. The GitHub Pages workflow publishes a clearly labelled browser-only calculator. [Cloudflare D1 setup](https://developers.cloudflare.com/d1/get-started/) · [Workers AI Free limits](https://developers.cloudflare.com/workers-ai/platform/pricing/) · [Resend Free plan](https://resend.com/pricing)

## Decisions

1. **Client-side arithmetic with a shared engine.** Visitors see results immediately. The Worker recomputes the same result from validated data before publishing it.
2. **Editable intake.** The model extracts fields and marks inferred values. A separate calculation action gives control back to the visitor before displaying a price.
3. **Task-specific tiers.** Research-backed tiers and model context limits narrow the comparison. A shortlist can still miss application-level quality, so every alternative shows a trade-off.
4. **Traffic-level attribution.** Evaluate a full switch and a routing alternative separately. Apply batch and cache to the chosen traffic allocation using the documented interaction for each provider.
5. **Explicit public snapshots.** The viewer gets a stable share link only after the user chooses to publish or email it. The email and company record is separate.

The cost figures are estimates based on the [dated price snapshot](PRICING_SOURCES.md). See [Architecture](ARCHITECTURE.md) for the quota design, [Model tiers](MODEL_TIERS.md) for the evaluation thresholds, and [Tests](TESTS.md) for verification coverage.
