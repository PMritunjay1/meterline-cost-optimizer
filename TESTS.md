# Tests

Run `npm ci` and `npm test` at the repo root. Node 24 runs the TypeScript modules directly. GitHub Actions also runs lint, type-checking, and the production build.

| File | Test | Coverage |
|---|---|---|
| tests/engine.test.mjs | Uses published input and output rates | Monthly list-rate baseline |
| tests/engine.test.mjs | Applies OpenAI long context tier | Full-request threshold billing |
| tests/engine.test.mjs | Only returns frontier options | Task quality floor and no Frontier routing |
| tests/engine.test.mjs | Prices a separate batch pool on Groq | Batch/cache non-stacking with exact hand math |
| tests/engine.test.mjs | Charges writes and applies half-price stack rates | OpenAI cache write and stacked batch rates |
| tests/engine.test.mjs | Routes predictable chat traffic | Routing wins only when cheaper, with allocation and chart checks |
| tests/engine.test.mjs | Excludes small-context candidates | Combined prompt and output fit |
| tests/engine.test.mjs | Reports actual incremental savings | Totals telescope and the capacity scenario stays separate |
| tests/schema.test.mjs | Accepts a valid workload | Structured intake and inference tags |
| tests/schema.test.mjs | Rejects bad IDs and bounds | No numeric coercion or invented model IDs |
| tests/schema.test.mjs | Rejects extra fields and invented inference keys | Strict shape and unique inference keys |
| tests/schema.test.mjs | Rejects empty and overflowing workloads | Line limits, context fit and enum hardening |
| tests/worker.test.mjs | Creates private leads and public snapshots | SQLite, exclusion of PII, social metadata and PNG header |
| tests/worker.test.mjs | Falls back and rejects large or cross-origin requests | API body cap and missing AI-binding fallback |
| tests/worker.test.mjs | Reserves global daily cap | Pre-exhausted database blocks upstream request |
| tests/worker.test.mjs | Requests Workers AI JSON mode and validates reviewable output | Schema, generation cap, object and string responses, invalid-response fallback |
| tests/worker.test.mjs | Enforces contact rate limits | Five writes per IP and duplicate-contact consistency |
| tests/worker.test.mjs | Sends a single Brevo report email | Verified sender payload, report link and stable idempotency key with a simulated provider |

Worker integration tests use isolated in-memory SQLite with the production migration. They exercise the actual handler with browser-style requests and require no provider credentials.

## Manual verification

Use the example to produce two report lines, edit the first workload, reload, and confirm the edit survives. Calculate, create the public link, and open it in an incognito window. Check the social-image URL returns a 1,200 × 630 PNG. Try manual entry in the local preview, then check a mixed workload with missing estimates on a deployment with the Workers AI binding. Use a verified sender and a test address to confirm the email reaches the inbox. Verify hosted Lighthouse separately from local measurements.

The temporary deployment passed the anonymous report and PNG checks, saved a synthetic lead in D1, and extracted two real-shaped workload lines through Workers AI Free. Transactional inbox delivery still needs a verified sender. See [DEVLOG](DEVLOG.md) for the deployed mobile Lighthouse measurements.
