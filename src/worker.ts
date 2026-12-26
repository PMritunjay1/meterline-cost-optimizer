import { audit } from './engine.ts';
import type { Report } from './engine.ts';
import { extract, maxDailyCalls } from './intake.ts';
import type { IntakeBinding } from './intake.ts';
import { reportCard } from './card.ts';
import { emailProvider, sendReportEmail } from './email.ts';
import type { EmailSettings } from './email.ts';
import { maxDescription, parseWorkload, record } from './schema.ts';
import { escapeHtml, money } from './view.ts';

type SqlValue = string | number | null;
type Statement = {
  bind(...values: SqlValue[]): Statement;
  first<T>(): Promise<T | null>;
  run(): Promise<unknown>;
};
export type Env = EmailSettings & {
  DB: { prepare(sql: string): Statement };
  ASSETS: { fetch(request: Request): Promise<Response> };
  AI?: IntakeBinding;
  METERLINE_BOOKING_URL?: string;
};

const reportId = /^[a-f0-9-]{36}$/;
const spendBands = ['', 'Under $500', '$500–$2,000', '$2,000–$10,000', '$10,000+'];
const headers = { 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer' };
const json = (data: unknown, status = 200) => Response.json(data, { status, headers: { ...headers, 'Cache-Control': 'no-store' } });
const error = (message: string, status = 400) => json({ error: message }, status);

class BodyError extends Error {
  readonly status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}
async function body(request: Request, maxBytes: number): Promise<unknown> {
  if (request.headers.get('Content-Type')?.split(';')[0] !== 'application/json') throw new BodyError('JSON required.', 415);
  if (!request.body) throw new BodyError('Request is empty.', 400);
  const reader = request.body.getReader();
  const decoder = new TextDecoder('utf-8', { fatal: true });
  let bytes = 0;
  let text = '';
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      bytes += value.length;
      if (bytes > maxBytes) {
        await reader.cancel();
        throw new BodyError('Request exceeds the size limit.', 413);
      }
      text += decoder.decode(value, { stream: true });
    }
    return JSON.parse(text + decoder.decode());
  } catch (cause) {
    if (cause instanceof BodyError) throw cause;
    throw new BodyError('Invalid JSON.', 400);
  }
}

async function reserve(env: Env, bucket: string, seconds: number, max: number) {
  const start = Math.floor(Date.now() / 1000 / seconds) * seconds;
  const row = await env.DB.prepare(
    'INSERT INTO quotas (bucket, window_start, count) VALUES (?, ?, 1) '
    + 'ON CONFLICT(bucket, window_start) DO UPDATE SET count = count + 1 WHERE count < ? RETURNING count',
  ).bind(bucket, start, max).first<{ count: number }>();
  if (seconds === 86400 && row?.count === 1) {
    await env.DB.prepare('DELETE FROM quotas WHERE window_start < ?').bind(start - 172800).run();
  }
  return Boolean(row);
}

async function ipKey(request: Request) {
  const ip = request.headers.get('CF-Connecting-IP') ?? 'local';
  const day = new Date().toISOString().slice(0, 10);
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(day + '/' + ip));
  return [...new Uint8Array(digest)].map(byte => byte.toString(16).padStart(2, '0')).join('');
}

async function getReport(env: Env, id: string) {
  if (!reportId.test(id)) return null;
  const row = await env.DB.prepare('SELECT snapshot FROM reports WHERE id = ?').bind(id).first<{ snapshot: string }>();
  return row ? JSON.parse(row.snapshot) as Report : null;
}

function booking(env: Env) {
  try {
    const url = new URL(env.METERLINE_BOOKING_URL ?? '');
    return url.protocol === 'https:' ? url.href : null;
  } catch {
    return null;
  }
}

async function lead(request: Request, env: Env, url: URL) {
  const data = await body(request, 4096);
  if (!record(data)) return error('Invalid contact details.');
  if (data.website) return error('Could not save this contact.');
  const id = typeof data.reportId === 'string' ? data.reportId : '';
  const email = typeof data.email === 'string' ? data.email.trim().toLowerCase() : '';
  const company = typeof data.company === 'string' ? data.company.trim() : '';
  const role = typeof data.role === 'string' ? data.role.trim() : '';
  const band = typeof data.spendBand === 'string' ? data.spendBand : '';
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
    || company.length > 100 || role.length > 100 || !spendBands.includes(band)) return error('Check the email and optional fields.');
  if (!await reserve(env, 'lead/' + await ipKey(request), 3600, 5)) return error('Too many contact requests. Try again later.', 429);
  if (!await reserve(env, 'lead/global', 86400, 90)) return error('Contact requests are paused for today. Your report link still works.', 429);
  const report = await getReport(env, id);
  if (!report) return error('Create a report before saving it.', 404);
  const alerts = data.alerts === true;
  const call = data.call === true && report.savings > 1000;
  const row = await env.DB.prepare(
    'INSERT INTO leads (report_id,email,company,role,spend_band,wants_alerts,wants_call,created_at) '
    + 'VALUES (?,?,?,?,?,?,?,?) ON CONFLICT(report_id,email) DO UPDATE SET company=excluded.company,role=excluded.role,'
    + 'spend_band=excluded.spend_band,wants_alerts=MAX(wants_alerts,excluded.wants_alerts),'
    + 'wants_call=MAX(wants_call,excluded.wants_call) RETURNING email_sent',
  ).bind(id, email, company, role, band, Number(alerts), Number(call), Date.now()).first<{ email_sent: number }>();
  const link = new URL('/r/' + id, url).href;
  if (row?.email_sent) return json({ saved: true, emailed: true, link });
  const provider = emailProvider(env);
  if (!provider) return json({ saved: true, emailed: false, link });
  try {
    if (await sendReportEmail(provider, id, email, link)) {
      await env.DB.prepare('UPDATE leads SET email_sent=1 WHERE report_id=? AND email=?').bind(id, email).run();
      return json({ saved: true, emailed: true, link });
    }
  } catch {
    // The lead and report already exist. A repeat save can retry delivery.
  }
  return json({ saved: true, emailed: false, link });
}

async function publicPage(url: URL, env: Env, id: string, report: Report | null) {
  const asset = await env.ASSETS.fetch(new Request(new URL('/', url)));
  if (!asset.ok) return asset;
  const html = await asset.text();
  const title = report ? 'LLM cost report · Meterline Audit' : 'Report unavailable · Meterline Audit';
  const description = report ? (report.annual >= 0 ? money(report.annual) + ' estimated annual savings' : money(-report.annual) + ' estimated annual cost increase') : 'This report link is unavailable.';
  const tags = report ? [
    ['og:type', 'website'], ['og:title', title], ['og:description', description], ['og:url', url.origin + '/r/' + id],
    ['og:image', url.origin + '/og/' + id + '.png'], ['og:image:width', '1200'], ['og:image:height', '630'],
    ['og:image:alt', description], ['twitter:card', 'summary_large_image'], ['twitter:title', title], ['twitter:description', description],
    ['twitter:image', url.origin + '/og/' + id + '.png'], ['twitter:image:alt', description],
  ].map(([key, value]) => '<meta ' + (key.startsWith('og:') ? 'property' : 'name') + '="' + key + '" content="' + escapeHtml(value) + '">').join('\n') : '';
  // Use a function replacement so currency strings cannot become substitution patterns.
  return new Response(html.replace(/<title>.*?<\/title>/, () => '<title>' + title + '</title>')
    .replace('<!-- REPORT_META -->', () => '<meta name="robots" content="noindex">' + tags), {
    status: report ? 200 : 404, headers: { ...headers, 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'public, max-age=120' },
  });
}

export default {
  async fetch(request: Request, env: Env) {
    const url = new URL(request.url);
    const path = url.pathname;
    try {
      if (request.method === 'POST' && path.startsWith('/api/')) {
        const origin = request.headers.get('Origin');
        if (origin && origin !== url.origin) return error('Request origin is invalid.', 403);
        if (path === '/api/intake') {
          const data = await body(request, 16_000);
          const description = record(data) && typeof data.description === 'string' ? data.description.trim() : '';
          if (description.length < 12 || description.length > maxDescription) return error('Describe a workload in 12–3,000 characters.');
          if (!env.AI) return error('AI intake is unavailable here. Use the manual fields below.', 503);
          if (!await reserve(env, 'intake/' + await ipKey(request), 3600, 4)) return error('AI intake is rate-limited. Use the manual fields below.', 429);
          if (!await reserve(env, 'intake/global', 86400, maxDailyCalls)) return error('Today’s AI allowance is used. Manual entry still works.', 429);
          try {
            const lines = await extract(description, env.AI);
            if (lines) return json({ lines });
            console.info('Workers AI intake returned data outside the workload schema');
          } catch (cause) {
            const name = cause instanceof Error ? cause.name : 'UnknownError';
            const message = cause instanceof Error ? cause.message : '';
            const category = /authoriz|permission|entitl|not enabled|not allowed/i.test(message) ? 'access'
              : /quota|limit|neurons/i.test(message) ? 'quota'
                : /schema|json mode/i.test(message) ? 'schema'
                  : /timed out/i.test(message) ? 'timeout' : 'other';
            console.info('Workers AI intake failed', { name, category });
            // No retries, so a failed or timed-out call cannot spend another reservation.
          }
          return error('AI could not read this workload. Enter the details below to continue.', 502);
        }
        if (path === '/api/reports') {
          const data = await body(request, 16_000);
          const lines = parseWorkload(record(data) ? data.lines : null);
          if (!lines) return error('Check the workload values and model limits.');
          if (!await reserve(env, 'reports/' + await ipKey(request), 3600, 20)) return error('Too many shared reports. Try again later.', 429);
          if (!await reserve(env, 'reports/global', 86400, 15_000)) return error('The daily share limit has been reached. You can still calculate savings.', 429);
          const id = crypto.randomUUID();
          const report = audit(lines);
          await env.DB.prepare('INSERT INTO reports (id,snapshot,created_at) VALUES (?,?,?)')
            .bind(id, JSON.stringify(report), Date.now()).run();
          return json({ id, url: new URL('/r/' + id, url).href, report, booking: booking(env) }, 201);
        }
        if (path === '/api/leads') return await lead(request, env, url);
      }
      if (request.method === 'GET') {
        if (path === '/api/config') return json({
          booking: booking(env), intakeConfigured: Boolean(env.AI),
          emailConfigured: Boolean(emailProvider(env)),
        });
        const match = path.match(/^\/(api\/reports|r|og)\/([^/]+)$/);
        if (match) {
          const id = match[2].replace(/\.png$/, '');
          const report = await getReport(env, id);
          if (match[1] === 'r') return await publicPage(url, env, id, report);
          if (!report) return error('Report unavailable.', 404);
          if (match[1] === 'og') return new Response(await reportCard(report.annual), { headers: {
            ...headers, 'Content-Type': 'image/png', 'Cache-Control': 'public, max-age=86400',
          } });
          return json({ id, report, url: new URL('/r/' + id, url).href, booking: booking(env) });
        }
      }
      if (path.startsWith('/api/')) return error('Endpoint unavailable.', 404);
      return env.ASSETS.fetch(request);
    } catch (cause) {
      if (cause instanceof BodyError) return error(cause.message, cause.status);
      return error('The service is temporarily unavailable. Your editor is still available.', 503);
    }
  },
};
