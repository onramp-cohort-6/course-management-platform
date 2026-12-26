import { createHmac, randomBytes, randomInt } from 'node:crypto';
import { prismaDb } from 'prisma/prismaDb';
import { sendEmail } from '../email/send-email';
import { reserveVerification, requesterKey, VerificationLimitReached } from './verification-limits';

const codeLifetime = 10 * 60_000;
const resendDelay = 60_000;
const maxAttempts = 5;

export function verificationHash(email: string, inviteCode: string, value: string) {
  const secret = process.env.AUTH_SECRET ?? process.env.NEXTAUTH_SECRET;
  if (!secret) throw new Error('Missing authentication secret');
  return createHmac('sha256', secret).update(JSON.stringify(['pending', email, inviteCode, value])).digest('hex');
}

export async function verifyInvitationEmail(inviteId: string, inviteCode: string, email: string, code?: string) {
  const now = new Date();
  const key = { inviteId, email };
  const checks = prismaDb.invitationVerification;
  if (code !== undefined) {
    const check = await checks.findUnique({ where: { inviteId_email: key } });
    if (!check || check.expiresAt <= now || check.attempts >= maxAttempts) {
      return { error: 'Request a new verification code.' };
    }
    const proof = randomBytes(32).toString('hex');
    const valid = /^\d{6}$/.test(code) && check.hash === verificationHash(email, inviteCode, code);
    const result = await checks.updateMany({
      where: { ...key, hash: check.hash, attempts: { lt: maxAttempts }, expiresAt: { gt: now } },
      data: valid ? { hash: verificationHash(email, inviteCode, proof) } : { attempts: { increment: 1 } },
    });
    return valid && result.count ? { proof } : { error: 'Invalid code. Try again or request a new code.' };
  }

  const digits = randomInt(1000000).toString().padStart(6, '0');
  const hash = verificationHash(email, inviteCode, digits);
  const requester = await requesterKey();
  const updated = await prismaDb.$transaction(async (tx) => {
    await tx.invitationVerification.deleteMany({
      where: { ...key, expiresAt: { lte: new Date(now.getTime() + codeLifetime - resendDelay) } },
    });
    const created = await tx.invitationVerification.createMany({
      data: { ...key, hash, expiresAt: new Date(now.getTime() + codeLifetime) },
      skipDuplicates: true,
    });
    if (created.count) await reserveVerification(tx, inviteId, requester, now);
    return created;
  }).catch((error) => {
    if (error instanceof VerificationLimitReached) return null;
    throw error;
  });
  if (!updated) return { error: 'Too many verification requests. Try again in 10 minutes.' };
  if (!updated.count) {
    return { codePending: true, error: 'Use the code already sent, or wait one minute before resending.' };
  }
  const delivery = await sendEmail(email, {
    subject: 'Verify your email for Course Workspace',
    text: `Your verification code is ${digits}. It expires in 10 minutes. If you did not request this code, ignore this email.`,
  });
  if (delivery === 'accepted') return { codePending: true };
  await checks.deleteMany({ where: { ...key, hash } });
  return { error: 'Could not send the verification code. Try again.' };
}
