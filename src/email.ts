import { record } from './schema.ts';

export type EmailSettings = {
  RESEND_API_KEY?: string;
  RESEND_FROM?: string;
  BREVO_API_KEY?: string;
  BREVO_FROM_EMAIL?: string;
};

export function emailProvider(settings: EmailSettings) {
  if (settings.RESEND_API_KEY && settings.RESEND_FROM) {
    return { name: 'resend' as const, key: settings.RESEND_API_KEY, from: settings.RESEND_FROM };
  }
  if (settings.BREVO_API_KEY && settings.BREVO_FROM_EMAIL) {
    return { name: 'brevo' as const, key: settings.BREVO_API_KEY, from: settings.BREVO_FROM_EMAIL };
  }
  return null;
}

export async function sendReportEmail(
  provider: NonNullable<ReturnType<typeof emailProvider>>, id: string, email: string, link: string,
) {
  const subject = 'Your Meterline Audit report';
  const text = 'Your workload report is ready: ' + link
    + '\n\nAnyone with this link can view the workload volumes and cost estimates. Your contact details stay private.';
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(id + '/' + email)));
  const signal = AbortSignal.timeout(7000);
  const baseHeaders = { 'Content-Type': 'application/json' };
  const hex = (bytes: Uint8Array) => [...bytes].map(byte => byte.toString(16).padStart(2, '0')).join('');
  if (provider.name === 'resend') {
    const sent = await fetch('https://api.resend.com/emails', {
      method: 'POST', headers: { ...baseHeaders, Authorization: 'Bearer ' + provider.key, 'Idempotency-Key': 'report/' + hex(hash) },
      body: JSON.stringify({ from: provider.from, to: [email], subject, text }),
      signal,
    });
    return sent.ok;
  }

  // Turn the stable report-recipient digest into a version 8 UUID for Brevo.
  hash[6] = (hash[6] & 0x0f) | 0x80;
  hash[8] = (hash[8] & 0x3f) | 0x80;
  const uuid = [hash.slice(0, 4), hash.slice(4, 6), hash.slice(6, 8), hash.slice(8, 10), hash.slice(10, 16)]
    .map(hex).join('-');
  const sent = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST', headers: { ...baseHeaders, 'api-key': provider.key },
    body: JSON.stringify({
      sender: { name: 'Meterline Audit', email: provider.from }, to: [{ email }],
      subject, textContent: text, headers: { IdempotencyKey: uuid },
    }),
    signal,
  });
  if (sent.ok) return true;
  if (sent.status !== 400 && sent.status !== 409) return false;
  const failure: unknown = await sent.json();
  return record(failure) && failure.code === 'duplicate_parameter' && typeof failure.message === 'string'
    && /idempotenc/i.test(failure.message);
}
