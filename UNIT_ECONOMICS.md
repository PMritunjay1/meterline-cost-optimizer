# Unit economics

All numbers below are assumptions for fictional Meterline. They describe routed committed capacity, billed as recurring usage, plus onboarding costs. I use gross profit to judge channel payback and contract revenue to define ARR.

## Value of one customer

Assume a customer commits to $4,000 per month for one year. Year-one revenue and initial ARR are $48,000. At a 22% gross margin after upstream capacity and gateway infrastructure, gross profit is $880 per month or $10,560 per year. Reserve an additional $1,200 for one-time sales and onboarding effort. That leaves $9,360 gross contribution before acquisition spend. If margin falls to 12%, gross contribution falls to $4,560 per contract, so provider pricing and customer discount matter more than signup volume. Meterline’s illustrative 20% buyer discount alone provides no evidence that it can realise a 22% margin.

## Acquisition by channel

At a loaded $60 per hour and zero ad spend, use the 30-day targets in [GTM](GTM.md). These estimate acquisition effort upstream of a qualified call.

| Channel | Time | Cost | Reports | Cost per report | CAC at 0.8% report-to-customer |
|---|---:|---:|---:|---:|---:|
| Personal outreach | 12h | $720 | 25 | $28.80 | $3,600 |
| Practitioner communities | 15h | $900 | 35 | $25.71 | $3,214 |
| Technical launch and sharing | 10h | $600 | 25 | $24.00 | $3,000 |
| Meterline customer introductions | 8h | $480 | 15 | $32.00 | $4,000 |
| Total | 45h | $2,700 | 100 | $27.00 | $3,375 |

Add $0.10 per completed report as an infrastructure allowance, for an acquisition cost of $27.10 per report. At 4% report-to-booked-call conversion and 20% booked-call-to-customer conversion, 100 reports produce four booked calls and 0.8 expected customers. The resulting blended CAC is $27.10 ÷ 0.008 = $3,387.50, plus the $1,200 already reserved in the contribution calculation. Gross-profit payback is ($3,387.50 + $1,200) ÷ $880 = 5.2 months. One cohort will vary widely as these are fractional expectations.

With a $9,360 contribution ceiling, break-even report-to-customer conversion is $27.10 ÷ $9,360 = 0.29%. At a 20% sales close rate, report-to-booked-call conversion must reach 1.45%. At a 4% booking rate, the close rate must reach 7.24%. Track these ratios on completed customer workloads because example-only traffic has very different intent.

## Path to $1M ARR

At $48,000 ARR per account, 21 active contracts reach $1,008,000. Assume 24 total closes over 18 months with three churned or contracted below the target run-rate. At 20% booked-call-to-paid conversion, that requires 120 calls. At 4% report-to-call conversion, that requires 3,000 reports, or about 167 per month. If acquisition starts at 100 monthly completions, a plausible linear ramp is to end at about 235 per month. At launch the highest-leverage assumption to validate is whether savings-heavy engineering teams approve commitment terms. If commitments cluster at $2,000 monthly, the same ARR target requires 42 active accounts.
