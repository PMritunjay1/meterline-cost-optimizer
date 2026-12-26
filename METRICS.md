# Metrics

## North Star

Qualified capacity calls booked per week from an audit. A call qualifies when a real API-purchasing team confirms an active workload, an engineer or owner who can approve an evaluation, and roughly $1,000 or more in monthly spend-reduction potential. Deduplicate by team and count confirmed calendar events rather than clicks. This captures a near-term revenue opportunity and fits a calculator the same engineer may only need a few times per year.

## Three input metrics

1. **Qualified workload completions per week.** Count a manually entered or reviewed real workload with a report computed. Visits to the sample help evaluate onboarding and are tracked separately.
2. **Qualified-call booking rate.** Divide report-attributed confirmed bookings by high-savings, non-demo reports. Track offer impressions separately from confirmed bookings.
3. **Second-person public report opens per shared report.** Exclude creator sessions and known crawler requests. This estimates whether teammates or other operators engage with the audit after its author publishes it.

## Instrument first

Start with client-side and server-side events for landing view, workload started, intake outcome, workload calculated, link published, shared report opened and call offer clicked. Use a confirmation webhook to attribute booked calls. Keep pricing snapshot date, coarse savings bins, intake mode, entry count and referrer category. Avoid collecting raw descriptions, email addresses, quoted prompts or exact token inputs in analytics. Public snapshots and leads already have distinct storage purposes. I would add a clear measurement notice when implementing telemetry and keep first-party session identifiers short-lived. This spec describes planned instrumentation.

## Decision threshold

After 200 non-demo reports with at least 50 high-savings reports, fewer than two confirmed bookings from that high-savings group would trigger a review of the offer and buyer segment. Look at whether savings are tied to actual traffic constraints and whether recipients can trial a fixed set of requests without a commitment. If operators value internal estimates but repeatedly decline a purchasing conversation, test a short traffic-evaluation engagement and compare subsequent booking rates.
