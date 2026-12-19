import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';

const keyLength = 64;
const scryptOptions = { N: 2 ** 15, r: 8, p: 3, maxmem: 64 * 1024 * 1024 };
const dummyHash = `scrypt:${'0'.repeat(32)}:${'0'.repeat(keyLength * 2)}`;

function deriveKey(password: string, salt: Buffer): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scrypt(password, salt, keyLength, scryptOptions, (error, key) => {
      if (error) reject(error);
      else resolve(key);
    });
  });
}

export async function hashPassword(password: string) {
  const salt = randomBytes(16);
  const key = await deriveKey(password, salt);
  return `scrypt:${salt.toString('hex')}:${key.toString('hex')}`;
}

export async function verifyPassword(password: string, passwordHash?: string) {
  const storedHash = passwordHash && /^scrypt:[0-9a-f]{32}:[0-9a-f]{128}$/.test(passwordHash)
    ? passwordHash
    : null;
  const [, salt, hash] = (storedHash ?? dummyHash).split(':');
  const key = await deriveKey(password, Buffer.from(salt, 'hex'));
  const matches = timingSafeEqual(key, Buffer.from(hash, 'hex'));
  return storedHash !== null && matches;
}

export function digestInviteCode(code: string) {
  return createHash('sha256').update(code).digest('hex');
}
