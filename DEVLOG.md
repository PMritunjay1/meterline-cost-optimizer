# Development log

## 2026-12-26

- Read the eight-page brief and mapped the submission form to its engineering, product, and verification requirements.
- Built the shared TypeScript pricing engine, workload editor, Worker API, D1 migration, public report renderer and PNG share image.
- Verified current API rates against providers’ own pricing tables. DeepSeek lists two distinct direct API models, so the catalog uses those two.
- Corrected the Node native TypeScript issue found by the first Worker test run and separated fixed-provider billing tests from model ranking tests.
- Verified 16 automated tests and ran manual Chrome checks for reload persistence, disabled AI fallback, calculations, public report metadata and mobile layout.
- Created the public GitHub repo and verified the GitHub Pages preview. Deployed a temporary Cloudflare Worker with D1 and verified that public links and their PNG cards work and that lead details stay private.
- Bundled the browser code, precomputed the sample preview, removed the stylesheet round trip, and deferred layout for lower sections. Three mobile Lighthouse runs on the resulting Cloudflare deployment scored 78, 99, and 98 for performance and 100 for accessibility and best practices on every run. Median scores were 98 / 100 / 100.
- Cloudflare requires the temporary deployment to be claimed to retain it. Live AI and email delivery await the provider credentials.
- Three customer conversations and a five-day Git history require real activity. Only work supported by the current evidence is recorded.
- After the no-paid-API constraint was confirmed, replaced OpenAI's API-key path with Cloudflare Workers AI on the Free plan. The app reserves at most 12 model attempts per UTC day. The initial temporary Worker accepted the binding but returned the manual fallback on an actual extraction request.
- Added Brevo Free as a verified-mailbox option for transactional delivery. The original Resend Free path remains available for a verified domain.
- Scheduled a local readiness run for December 27 at 7:30 PM IST to check the public repo, CI, distinct commit dates, and deployment. The run only checks status.
- Diagnosed the live AI fallback with a synthetic request. Workers AI returned a schema-valid empty array. Requiring at least one line and adding a representative example produced two correct, reviewable lines from a mixed ticket-tagging and support-chat description. Intake passed on the temporary Free Worker with no external AI API key.
