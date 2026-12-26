import { qualities, tasks, tierNames } from './catalog.ts';
import { leverLabels } from './engine.ts';
import type { Lever, Report } from './engine.ts';

const currency = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD',
  minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const money = (value: number) => currency.format(Math.abs(value) < 0.005 ? 0 : value);
export const count = (value: number) => value.toLocaleString('en-US');
export const escapeHtml = (value: string) => value.replace(/[&<>"']/g, char =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char] ?? char);

function breakdown(report: Report) {
  const max = Math.max(1, ...Object.values(report.levers).map(Math.abs));
  return (Object.keys(leverLabels) as Lever[]).map(key => {
    const costDelta = report.levers[key];
    return '<div class="chart-row"><span>' + leverLabels[key] + '</span><span class="chart-track" aria-hidden="true"><i class="'
      + (costDelta < 0 ? 'negative' : '') + '" style="width:' + (100 * Math.abs(costDelta) / max).toFixed(2) + '%"></i></span><strong>'
      + money(costDelta) + '</strong></div>';
  }).join('');
}

function lineTable(entry: Report['entries'][number]) {
  if (!entry.options.length) return '<p>No catalog alternatives meet this line’s quality and token constraints.</p>';
  return '<div class="table-wrap"><table><thead><tr><th scope="col">Model option</th><th scope="col">Tier</th><th scope="col">List / mo</th><th scope="col">Est. / mo</th><th scope="col">Trade-off</th></tr></thead><tbody>'
    + entry.options.map(option => '<tr><td>' + escapeHtml(option.name) + '<br><small>' + escapeHtml(option.provider) + '</small></td><td>'
      + tierNames[option.tier] + '</td><td>' + money(option.list) + '</td><td>' + money(option.optimized) + '</td><td>'
      + escapeHtml(option.tradeoff) + '</td></tr>').join('') + '</tbody></table></div>';
}

function reportLines(report: Report) {
  return report.entries.map((entry, index) => {
    const line = entry.line;
    const allocation = entry.allocation.map(item => escapeHtml(item.name) + (item.share < 1 ? ' (' + Math.round(item.share * 100) + '%)' : '')).join(' + ');
    return '<article class="result-panel report-line"><header><div><h3>' + (index + 1) + '. ' + tasks[line.task] + '</h3><p>'
      + escapeHtml(entry.currentProvider) + ' · ' + escapeHtml(entry.current) + ' <strong>' + money(entry.currentCost) + '</strong> → '
      + allocation + ' <strong>' + money(entry.optimized) + '</strong> / mo</p></div><strong>'
      + money(Math.abs(entry.savings)) + (entry.savings < 0 ? ' more / mo' : ' saved / mo') + '</strong></header><p class="line-stats">'
      + count(line.requests) + ' requests / mo · ' + count(line.input) + ' in / ' + count(line.output)
      + ' out · ' + line.prefix + '% repeated prefix · ' + line.batch + '% batchable · ' + qualities[line.quality]
      + '</p><p>' + escapeHtml(entry.reason) + '</p>' + lineTable(entry) + '</article>';
  }).join('');
}

function leadForm(report: Report, booking: string | null) {
  const high = report.savings > 1000;
  const low = report.savings >= 0 && report.savings < 50;
  const title = high ? 'Talk to Meterline about capturing these savings' : low ? 'Get a note when prices drop for your stack' : 'Send this report to your inbox';
  const message = high ? 'Ask about routing and committed capacity for this workload.' : low
    ? 'Estimated savings are under $50 a month. Save the report and opt in for price updates.' :
    'Save a public report link by email. Contact details stay private.';
  const interest = high && !booking ? '<label class="check"><input type="checkbox" name="call"> Request a Meterline call</label>'
    : low ? '<label class="check"><input type="checkbox" name="alerts" checked> Keep me posted about price drops</label>' : '';
  return `<section class="lead ${high ? 'high' : ''}" id="save"><h3>${title}</h3><p>${message}</p>
    ${high && booking ? '<p><a class="button primary" href="' + escapeHtml(booking) + '">Book a Meterline call ↗</a></p>' : ''}
    <form id="lead-form"><div class="lead-fields">
      <label>Email<input name="email" type="email" maxlength="254" autocomplete="email" required></label>
      <label>Company (optional)<input name="company" maxlength="100" autocomplete="organization"></label>
      <label>Role (optional)<input name="role" maxlength="100" autocomplete="organization-title"></label>
      <label>Monthly spend (optional)<select name="spendBand"><option value="">Select a range</option><option>Under $500</option><option>$500–$2,000</option><option>$2,000–$10,000</option><option>$10,000+</option></select></label>
      <div class="trap" aria-hidden="true"><label>Leave empty<input tabindex="-1" name="website" autocomplete="off"></label></div>
    </div><div class="lead-actions"><button type="submit" class="button primary">Save and email report <span aria-hidden="true">→</span></button>${interest}</div>
    <p id="lead-status" class="status" role="status"></p></form></section>`;
}

export function reportHtml(report: Report, shared: boolean, booking: string | null, staticPreview = false) {
  const heading = shared ? 'h1' : 'h2';
  const saving = report.annual >= 0;
  const headline = saving ? 'Annual savings' : 'Annual cost increase';
  const core = report.savings >= 0 && report.savings < 50
    ? 'At this volume, the estimated savings are under $50 a month. A migration may cost more engineering time than it saves.'
    : 'Model tiers are a shortlist for evaluation. Check real task quality, latency and billable output before switching.';
  return `<header class="report-head"><div><p class="eyebrow"><span></span> ${shared ? 'SHARED REPORT' : 'AUDIT RESULTS'}</p>
    <${heading} id="report-title" tabindex="-1">Your savings report</${heading}>
    <p>${report.entries.length} workload ${report.entries.length === 1 ? 'line' : 'lines'} · USD · Rates checked ${escapeHtml(report.pricingDate)}</p></div>
    <div class="report-actions">${staticPreview ? '' : `<button type="button" class="button quiet" id="share">${shared ? 'Copy report link' : 'Create public link'} <span aria-hidden="true">↗</span></button>`}
    ${shared ? '<a href="/#workload" class="button primary">Start my audit →</a>' : '<a class="button quiet" href="#workload">Edit workload</a>'}</div></header>
    <p id="share-status" class="status" role="status"></p>
    <div class="metrics">
      <dl class="metric"><dt>Current monthly spend</dt><dd>${money(report.current)}</dd></dl>
      <dl class="metric"><dt>Optimized monthly spend</dt><dd>${money(report.optimized)}</dd></dl>
      <dl class="metric featured"><dt>${headline}</dt><dd>${money(Math.abs(report.annual))}</dd><small>${money(Math.abs(report.savings))} ${saving ? 'saved' : 'more'} each month</small></dl>
    </div>
    <div class="result-grid">
      <section class="result-panel"><h3>What changes the bill</h3><div class="chart" aria-label="Monthly cost reduction by lever">${breakdown(report)}</div>
      <p>Apply model switch or routing first, then batch, then cache. Estimates assume 80% prefix hits when eligible.</p></section>
      <section class="result-panel"><h3>Meterline committed capacity</h3><p>Illustrative flat 20% off the optimized estimate. It would add ${money(report.commitment)} in monthly savings for an estimated ${money(report.afterCommitment)} total per month.</p><p>${core}</p>${!staticPreview && report.savings > 1000 ? '<a class="button primary" href="#save">Talk to Meterline →</a>' : ''}</section>
    </div>
    <div class="report-lines">${reportLines(report)}</div>
    ${staticPreview ? '' : leadForm(report, booking)}`;
}
