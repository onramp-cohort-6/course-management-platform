import { writeFileSync } from 'node:fs';
import { join } from 'node:path';

const fetch = globalThis.fetch;
globalThis.fetch = async (url, options) => {
  if (String(url) !== 'https://api.brevo.com/v3/smtp/email') return fetch(url, options);
  const message = JSON.parse(options.body);
  const email = message.to[0].email;
  if (!email.endsWith('@example.invalid')) throw new Error('Expected a test recipient');
  writeFileSync(join(process.env.TEST_MAILBOX, email), message.textContent ?? message.htmlContent);
  return new Response(null, { status: 201 });
};
