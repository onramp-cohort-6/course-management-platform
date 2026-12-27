import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { EmailContent } from './send-email';

function escapeHtml(value: string) {
  return value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
}

export async function buildAdminInvitation({ code, academyName, passwordSetupRequired, role }: {
  role: 'ADMIN' | 'INSTRUCTOR' | 'STUDENT';
  code: string;
  academyName: string;
  passwordSetupRequired: boolean;
}): Promise<EmailContent | null> {
  const url = URL.parse('/signup', process.env.APP_URL);
  if (!url || !['https:', 'http:'].includes(url.protocol) || url.username || url.password) return null;
  url.searchParams.set('invite', code);

  const label = { ADMIN: 'an Admin', INSTRUCTOR: 'an Instructor', STUDENT: 'a Student' }[role];
  const values = {
    action: role !== 'ADMIN' && passwordSetupRequired ? 'Create account' : passwordSetupRequired ? 'Set password' : 'Accept invitation',
    intro: `You’ve been invited to join ${academyName} as ${label}.`,
    nextStep: role !== 'ADMIN' && passwordSetupRequired
      ? 'Enter your name and set a password to create your account. If you already have an account, sign in to accept.'
      : passwordSetupRequired
      ? 'Set a password to activate your account. If you already have a password, sign in to accept.'
      : 'Sign in with your existing account to accept.',
    expiration: 'This single-use link expires 24 hours after the invitation was created.',
    signupUrl: url.href,
  };
  const template = await readFile(join(process.cwd(), 'src/server/email/templates/admin-invitation.html'), 'utf8');
  const html = template.replace(/\{\{(intro|nextStep|signupUrl|action|expiration)\}\}/g,
    (_, key: keyof typeof values) => escapeHtml(values[key]));

  return {
    subject: `Your invitation to become ${label}`,
    html,
  };
}
