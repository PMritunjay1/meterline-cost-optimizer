# Development log

## 2026-12-26

- Read the eight-page brief and mapped the submission form to its engineering, product, and verification requirements.
- Built the shared TypeScript pricing engine, workload editor, Worker API, D1 migration, public report renderer and PNG share image.
- Verified current API rates against providers’ own pricing tables. DeepSeek lists two distinct direct API models, so the catalog uses those two.
- Corrected the Node native TypeScript issue found by the first Worker test run and separated fixed-provider billing tests from model ranking tests.
- Verified 16 automated tests and ran manual Chrome checks for reload persistence, disabled AI fallback, calculations, public report metadata and mobile layout.
- Created the public GitHub repo and wired GitHub Actions. The full Cloudflare deployment requires account access. The browser-only preview has a visible banner when built for GitHub Pages.
- Three customer conversations and a five-day Git history require real activity. Only work supported by the current evidence is recorded.
