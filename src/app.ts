import { modelById, models, providers, qualities, tasks } from './catalog.ts';
import { audit } from './engine.ts';
import type { Report } from './engine.ts';
import { lineKeys, maxLines, parseIntake, parseWorkload, record } from './schema.ts';
import type { IntakeLine, Line, LineKey } from './schema.ts';
import { count, escapeHtml, money, reportHtml } from './view.ts';

const byId = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const sample: Line[] = [
  { model:'claude-opus-5-6', requests:400_000, input:3800, output:550, task:'chat', quality:'standard', prefix:65, batch:5 },
  { model:'gpt-6.2-sol', requests:900_000, input:900, output:110, task:'extraction', quality:'budget', prefix:20, batch:100 },
];
const emptyLine: Line = { model: 'gpt-6.3-astra', requests: 10000, input: 1200, output: 250,
  task: 'chat', quality: 'standard', prefix: 0, batch: 0 };
const storageKey = 'meterline.audit.draft.v1';
const staticPreview = document.querySelector('meta[name=static-preview]') !== null;
type Draft = { values: Record<LineKey, string>; inferred: LineKey[] };
const drafting = ({ values, inferred }: IntakeLine): Draft => ({
  values: Object.fromEntries(lineKeys.map(key => [key, String(values[key])])) as Draft['values'], inferred,
});
let drafts: Draft[] = [drafting({ values: emptyLine, inferred: [] })];
type ActiveReport = { report: Report; url?: string; id?: string; booking: string | null; publishing?: Promise<void> };
let active: ActiveReport | null = null;
let draftRevision = 0;
let booking: string | null = null;

function restore() {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(storageKey) ?? 'null');
    if (!Array.isArray(saved) || !saved.length || saved.length > maxLines) return;
    const valid = saved.every(item => record(item) && record(item.values) && lineKeys.every(key =>
      typeof (item.values as Record<string, unknown>)[key] === 'string') && Array.isArray(item.inferred)
      && item.inferred.every((key: LineKey) => lineKeys.includes(key)) && modelById.has(String(item.values.model)));
    if (valid) drafts = saved as Draft[];
  } catch {
    // Storage may be disabled. The current tab remains usable.
  }
}

function persist() {
  try {
    localStorage.setItem(storageKey, JSON.stringify(drafts));
  } catch {
    // The editor can still run without persistence.
  }
}

function option(value: string, label: string, selected: string) {
  return '<option value="' + escapeHtml(value) + '"' + (value === selected ? ' selected' : '') + '>' + escapeHtml(label) + '</option>';
}
function modelOptions(provider: string, chosen: string) {
  return models.filter(model => model.provider === provider).map(model => option(model.id, model.name, chosen)).join('');
}
const labels: Record<LineKey | 'provider', string> = {
  provider:'Provider', model:'Model', requests:'Requests / month', input:'Input tokens / request',
  output:'Output tokens / request', task:'Task', quality:'Quality requirement',
  prefix:'Repeated prefix (%)', batch:'Can wait 24 hours (%)',
};
const limits = { requests:1_000_000_000,input:1_050_000,output:1_000_000,prefix:100,batch:100 };

function fields(draft: Draft, index: number) {
  const { values, inferred } = draft;
  const provider = modelById.get(values.model)?.provider ?? 'OpenAI';
  function labelled(key: LineKey | 'provider', control: string) {
    return '<label for="line-' + index + '-' + key + '">' + labels[key] + '<span class="inferred"'
      + (inferred.includes(key as LineKey) ? '' : ' hidden') + '>Inferred</span>' + control + '</label>';
  }
  function select(key: LineKey | 'provider', options: string) {
    return labelled(key, '<select id="line-' + index + '-' + key + '" data-key="' + key + '">' + options + '</select>');
  }
  function numeric(key: keyof typeof limits) {
    const min = key === 'prefix' || key === 'batch' ? 0 : 1;
    return labelled(key, '<input type="number" inputmode="numeric" required step="1" min="' + min + '" max="' + limits[key]
      + '" id="line-' + index + '-' + key + '" data-key="' + key + '" value="' + escapeHtml(values[key]) + '">');
  }
  return `<section class="line" data-index="${index}" aria-labelledby="line-title-${index}">
    <div class="line-head"><h3 id="line-title-${index}">Workload ${index + 1}</h3>${drafts.length > 1
      ? '<button type="button" class="text-button remove" data-remove="' + index + '" aria-label="Remove workload ' + (index + 1) + '">Remove</button>' : ''}</div>
    <div class="fields">
      ${select('provider', providers.map(name => option(name, name, provider)).join(''))}
      ${select('model', modelOptions(provider, values.model))}
      <div class="numbers">${numeric('requests')}${numeric('input')}${numeric('output')}</div>
      ${select('task', Object.entries(tasks).map(([key,name]) => option(key,name,values.task)).join(''))}
      ${select('quality', Object.entries(qualities).map(([key,name]) => option(key,name,values.quality)).join(''))}
      ${numeric('prefix')}${numeric('batch')}
    </div>
  </section>`;
}

function renderDrafts() {
  byId('lines').innerHTML = drafts.map(fields).join('');
  byId<HTMLButtonElement>('add').disabled = drafts.length === maxLines;
}

function changed() {
  draftRevision++;
  persist();
  byId('workload-status').textContent = active && !location.pathname.startsWith('/r/')
    ? 'The report below reflects your previous calculation. Calculate again to include these edits.' : '';
}

async function api(path: string, data?: unknown) {
  if (staticPreview) throw new Error('AI intake needs the server deployment. Use the manual fields below.');
  const response = await fetch(path, data === undefined ? undefined : {
    method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(data),
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error ?? 'Request failed.');
  return result;
}
const message = (cause: unknown, fallback: string) => cause instanceof Error && cause.message !== 'Failed to fetch' ? cause.message : fallback;

async function publish(current: ActiveReport | null) {
  if (!current || current.id) return;
  if (!current.publishing) {
    current.publishing = (async () => {
      const data = await api('/api/reports', { lines: current.report.entries.map(entry => entry.line) });
      current.id = data.id;
      current.url = data.url;
    })().finally(() => { delete current.publishing; });
  }
  await current.publishing;
}

function linkStatus(el: HTMLElement, message: string, url: string) {
  const link = document.createElement('a');
  link.href = url;
  link.textContent = 'Open report';
  el.replaceChildren(document.createTextNode(message + ' '), link);
}

function renderReport(shared = false) {
  if (!active) return;
  const results = byId('results');
  results.innerHTML = reportHtml(active.report, shared, active.booking, staticPreview);
  results.hidden = false;
  byId('report-title').focus({ preventScroll: true });
  if (!shared) results.scrollIntoView({ block:'start' });
  if (staticPreview) return;
  byId<HTMLButtonElement>('share').addEventListener('click', async event => {
    const button = event.currentTarget as HTMLButtonElement;
    const status = byId('share-status');
    const current = active;
    button.disabled = true;
    try {
      await publish(current);
      const url = current?.url;
      if (!url) return;
      try {
        await navigator.clipboard.writeText(url);
        linkStatus(status, 'Public link copied. It includes models, volumes and estimates.', url);
      } catch {
        linkStatus(status, 'Public link ready. Open it to copy the URL.', url);
      }
    } catch (cause) {
      status.textContent = message(cause, 'Could not create a public link. Try again.');
    } finally {
      button.disabled = false;
    }
  });
  byId<HTMLFormElement>('lead-form').addEventListener('submit', async event => {
    event.preventDefault();
    const form = event.currentTarget as HTMLFormElement;
    const button = form.querySelector<HTMLButtonElement>('button[type=submit]')!;
    const status = byId('lead-status');
    const current = active;
    button.disabled = true;
    try {
      await publish(current);
      const data = Object.fromEntries(new FormData(form));
      const result = await api('/api/leads', { ...data, reportId:current?.id, alerts:data.alerts === 'on', call:data.call === 'on' });
      linkStatus(status, result.emailed ? 'Saved. Check your inbox for the report link.' : 'Saved. Email delivery is unavailable. Use your report link.', result.link);
    } catch (cause) {
      status.textContent = message(cause, 'Could not save your report. Try again.');
    } finally {
      button.disabled = false;
    }
  });
}

function loadSample(showReport: boolean) {
  drafts = sample.map(values => drafting({ values, inferred: [] }));
  renderDrafts();
  changed();
  if (showReport) {
    active = { report: audit(sample), booking };
    byId('workload-status').textContent = '';
    renderReport();
  } else {
    byId('line-title-0').scrollIntoView({ block:'center' });
    byId<HTMLSelectElement>('line-0-provider').focus({ preventScroll:true });
  }
}

async function prepare() {
  const results = byId('results');
  const sharedId = location.pathname.match(/^\/r\/([^/]+)$/)?.[1];
  if (sharedId) {
    byId('editor').hidden = true;
    results.hidden = false;
    results.textContent = 'Loading report…';
    try {
      active = await api('/api/reports/' + encodeURIComponent(sharedId));
      renderReport(true);
    } catch {
      results.innerHTML = '<h1>Report unavailable</h1><p>This link could not be loaded.</p><a class="button primary" href="/#workload">Start a new audit →</a>';
    }
    return;
  }

  const overview = audit(sample);
  byId('sample-savings').textContent = money(overview.annual);
  byId('sample-current').textContent = money(overview.current);
  byId('sample-target').textContent = money(overview.optimized);
  const pct = Math.round(100 * overview.savings / overview.current);
  byId('sample-percent').textContent = '−' + pct + '%';
  document.querySelector<HTMLElement>('.hero-card')?.style.setProperty('--sample-pct', pct + '%');
  restore();
  renderDrafts();
  byId('sample').addEventListener('click', () => loadSample(true));
  byId('example').addEventListener('click', () => loadSample(false));
  byId('add').addEventListener('click', () => {
    drafts.push(drafting({ values: emptyLine, inferred: [] }));
    renderDrafts();
    changed();
    byId('line-' + (drafts.length - 1) + '-provider').focus();
  });
  byId('lines').addEventListener('click', event => {
    const button = (event.target as HTMLElement).closest<HTMLElement>('[data-remove]');
    if (!button) return;
    const index = Number(button.dataset.remove);
    drafts.splice(index, 1);
    renderDrafts();
    changed();
    byId('line-' + Math.min(index, drafts.length - 1) + '-provider').focus();
  });
  byId('lines').addEventListener('input', event => {
    const control = event.target as HTMLInputElement | HTMLSelectElement;
    const row = control.closest<HTMLElement>('[data-index]');
    const key = control.dataset.key as LineKey | 'provider';
    if (!row || !key) return;
    const draft = drafts[Number(row.dataset.index)];
    if (key === 'provider') {
      const model = models.find(item => item.provider === control.value);
      if (!model) return;
      const select = row.querySelector<HTMLSelectElement>('[data-key=model]')!;
      select.innerHTML = modelOptions(control.value, model.id);
      draft.values.model = model.id;
      draft.inferred = draft.inferred.filter(field => field !== 'model');
      const badge = select.parentElement?.querySelector<HTMLElement>('.inferred');
      if (badge) badge.hidden = true;
    } else {
      draft.values[key] = control.value;
      draft.inferred = draft.inferred.filter(field => field !== key);
      const badge = control.parentElement?.querySelector<HTMLElement>('.inferred');
      if (badge) badge.hidden = true;
    }
    control.setCustomValidity('');
    changed();
  });
  const description = byId<HTMLTextAreaElement>('description');
  description.addEventListener('input', () => { byId('count').textContent = count(description.value.length) + ' / 3,000'; });
  byId<HTMLFormElement>('intake-form').addEventListener('submit', async event => {
    event.preventDefault();
    const button = (event.currentTarget as HTMLFormElement).querySelector<HTMLButtonElement>('button')!;
    const status = byId('intake-status');
    const startedAt = draftRevision;
    button.disabled = true;
    status.textContent = 'Reading workload…';
    try {
      const result = await api('/api/intake', { description:description.value });
      const reviewed = parseIntake({ lines: result.lines });
      if (!reviewed) throw new Error('AI returned an invalid workload. Use the manual fields.');
      if (startedAt !== draftRevision) {
        status.textContent = 'Your manual edits were kept. Run extraction again to replace them.';
        return;
      }
      drafts = reviewed.map(drafting);
      renderDrafts();
      changed();
      status.textContent = 'Review the extracted fields before calculating. Estimated values are marked Inferred.';
      byId('line-0-provider').focus();
    } catch (cause) {
      status.textContent = message(cause, 'AI intake is unavailable. Use the manual fields.');
    } finally {
      button.disabled = false;
    }
  });
  byId<HTMLFormElement>('workload-form').addEventListener('submit', event => {
    event.preventDefault();
    const lines = parseWorkload(drafts.map(({ values }) => ({ ...values, requests:Number(values.requests), input:Number(values.input),
      output:Number(values.output), prefix:Number(values.prefix), batch:Number(values.batch) })));
    if (!lines) {
      byId('workload-status').textContent = 'Check the token limits. Input and output together must fit in each selected model’s context window.';
      return;
    }
    byId('workload-status').textContent = '';
    active = { report:audit(lines), booking };
    renderReport();
  });
  try {
    const config = await api('/api/config');
    booking = typeof config.booking === 'string' ? config.booking : null;
  } catch {
    // A booking destination is optional.
  }
}

void prepare();
