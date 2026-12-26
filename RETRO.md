# Retrospective

This describes the actual implementation session. Customer discovery, time spent by the applicant, and personal self-assessments require the applicant’s confirmation.

## 1. Hardest bug

The most revealing failure was in the test of cache and batch savings on Groq. The fixture asked for an optimal report and then assumed that the current Groq model would survive the model selection step. The output said the plan had switched to Mistral Nano. At first I suspected the batch multiplier, since the purpose of the test was to protect against applying a cache discount to already discounted Groq batch tokens. Reading the selected allocation showed that the engine was estimating a different vendor’s rates as intended. The open question was whether that behaviour had made a real billing bug invisible.

I separated a single-model estimate from the planner and made candidate ranking use the same estimator. The test can now fix the Groq model, allocate half the requests to batch, and compare the other half’s eligible cached prefix to a manual calculation. A corresponding OpenAI fixture verifies stackable rates and charges for cache writes. A separate report-level assertion checks that the chart still reconciles after selecting a new model. That made the distinction between a billing rule and a recommendation clear enough to debug. I also found that Node’s native TypeScript execution rejects constructor parameter properties. Explicit initialization restored the same preview and test entry point without a separate runtime.

## 2. Decision reversed

The initial design treated Google’s batch traffic as a separate pool for cache savings. The conservative default made sense for Groq: its documentation says the batch discount wins and cached tokens in batch receive no further reduction. I initially applied a similar rule to Google to avoid inflating savings where pricing was ambiguous. Google’s model-specific table changed that decision. It lists Neon at $3 input and $0.15 cached input for Standard, and $1.50 base input and $0.075 cached input in Batch. The price table and cache guide both support stacking for Gemini 4.

I updated the catalog to allow the two rates together for Gemini 4 and replaced a guessed 1,024-token cache floor with Google’s documented 4,096-token threshold. Groq still uses separate pools, and Mistral uses a deliberately conservative assumption where the snapshot did not establish a stacking rule. This reinforced that two providers can advertise the same 50% batch headline and still produce different estimates for identical traffic. The architecture now evaluates cache eligibility at the allocation level and records the source for each pricing rule. If the team adds a model with a different batch read ratio, the current multiplier is an approximation to revisit before onboarding it.

## 3. Intake prompt evolution

A tricky fixture is “Our support bot does around 40k GPT-4-class chats a month with a big system prompt. The overnight job tags 200k tickets.” A minimal extraction instruction leaves two issues unresolved. It can emit a model name absent from the catalog, and it can fill token counts as though the user supplied them. The first issue would send a valid-looking structure to a model lookup that cannot price it. The second invites a user to trust a guess suffixed with an exact dollar amount.

The shipped prompt includes exact supported identifiers, tells the model to split jobs, and requires an inference list alongside each structured line. Converting a weekly frequency to monthly volume also counts as inference. Both missing and approximate token values remain visible until the visitor edits them. I tested the validator with an unknown model ID, a numeric string, a fabricated response field and a repeated inference tag. I also checked that a disabled server key returns the visitor to editable manual entry. An early live test on Workers AI produced an empty lines array for a fully specified GPT-6 Luna chat workload. The provider could legally choose that output under the original schema, but the application could not use it. I changed the structured response to require at least one line, gave the model a complete example, and used a zero request count to signal that the input describes no recognizable workload. A second live test correctly returned separate ticket classification and chat workloads and identified which fields were inferred.

## 4. AI coding tools

ChatGPT Codex helped extract the brief, implement the workload editor and Worker, draft documentation and tests, verify provider sources, and run browser checks. The project uses Cloudflare Workers AI with an open-weight Llama model for its optional workload intake. I relied on provider pricing tables and executable tests for numeric decisions. Business assumptions in the go-to-market and unit economics sections are explicitly labelled. Customer conversations were left unverified because the coding tool cannot substitute for paying users.

One AI-generated mistake was treating the Groq overlap test as a full planner test that could safely assume the same model would win after optimization. The failing assertion showed exactly where the call took a different provider branch. Fixing the fixture meant testing the product’s actual single-model estimator, then adding independent report-level reconciliation. Another mistake was using constructor parameter-property syntax in a module executed directly by Node’s type stripping. Type checking accepted it, then the Worker test failed during import. Explicit status assignment fixed the portability problem. The useful role for AI here was quickly producing draft implementations and possible cases. The verification came from actual command output, browser interactions, and provider docs.

## 5. Self-assessment of the recorded build

| Dimension | Rating | Reason |
|---|---:|---|
| Discipline | 4/10 | There is a real dated log and commit history, but the recorded work occupies one day and the six-day cadence has not been met. |
| Code quality | 8/10 | The same typed pricing module runs in the browser and server, with arithmetic, schema and HTTP tests. |
| Design sense | 7/10 | The report makes the savings and assumptions easy to scan, while the form still asks for unfamiliar token estimates. |
| Problem-solving | 8/10 | The traffic allocation, price stacking and budget constraints each have testable rules and clear failure behaviour. |
| Product thinking | 6/10 | The share and lead flows reflect a budget-review workflow, but real customer interviews have not validated the assumptions. |

These scores put the strongest weight on what was demonstrated. The pricing logic has tests that compare the code to hand calculations, and the browser walkthrough verifies the path from a draft to a readable shared report. I rank discipline lower because a burst of commits, even with specific messages, cannot serve as evidence of five days of iteration. I would also lower the product-thinking score if prospective users could not estimate token counts or judged their volumes too sensitive to share. The difference between those two possibilities will matter more than adjusting the hero wording. A later review should also include a real provider call and transactional email delivered to a verified test inbox.
