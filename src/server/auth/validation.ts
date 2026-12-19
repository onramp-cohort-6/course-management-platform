import { z } from 'zod';

export const minimumPasswordLength = 15;
export const maximumPasswordLength = 128;

const email = z.string().trim().toLowerCase().max(254).email('Enter a valid email address.');
const password = z.string().max(maximumPasswordLength, `Use ${maximumPasswordLength} characters or fewer for your password.`);

export const credentialsSchema = z.object({ email, password: password.min(1) });

export const signupSchema = z.object({
  fullName: z.string().trim().min(1, 'Enter your full name.').max(100, 'Use 100 characters or fewer for your name.'),
  email,
  password: password.min(minimumPasswordLength, `Use at least ${minimumPasswordLength} characters for your password.`),
  inviteCode: z.string().trim().regex(/^[A-Za-z0-9_-]{32}$/, 'Enter a valid invite code.'),
});
