export type EmailContent = {
  subject: string;
  idempotencyKey?: string;
} & ({ html: string; text?: never } | { text: string; html?: never });

export async function sendEmail(to: string, { idempotencyKey, subject, html, text }: EmailContent) {
  const { BREVO_API_KEY, BREVO_FROM_EMAIL, BREVO_FROM_NAME } = process.env;
  const apiKey = BREVO_API_KEY?.trim();
  const fromEmail = BREVO_FROM_EMAIL?.trim();
  if (!apiKey || !fromEmail) return 'not_configured' as const;

  try {
    const response = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: { 'api-key': apiKey, Accept: 'application/json', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        sender: { email: fromEmail, name: BREVO_FROM_NAME?.trim() || 'Course Workspace' },
        to: [{ email: to }],
        subject,
        ...(html !== undefined ? { htmlContent: html } : { textContent: text }),
        ...(idempotencyKey ? { headers: { idempotencyKey } } : {}),
      }),
      signal: AbortSignal.timeout(5000),
    });
    if (response.ok) return 'accepted' as const;

    const error: { code?: unknown; message?: unknown } | null = await response.json().catch(() => null);
    if (idempotencyKey && error?.code === 'duplicate_parameter' &&
        typeof error.message === 'string' && /email for the idempotency key has already been processed/i.test(error.message)) {
      return 'accepted' as const;
    }

    console.warn('Email rejected by Brevo:', response.status);
    if ([401, 402, 403].includes(response.status)) {
      return 'sender_forbidden' as const;
    }
  } catch {
    console.warn('Brevo email request failed.');
  }
  return 'failed' as const;
}
