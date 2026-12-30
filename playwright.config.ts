import { defineConfig } from '@playwright/test';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomBytes } from 'node:crypto';

const baseURL = 'http://127.0.0.1:3124';
process.env.TEST_MAILBOX ??= mkdtempSync(join(tmpdir(), 'invitation-test-'));

export default defineConfig({
  testDir: 'tests',
  workers: 1,
  timeout: 120000,
  expect: { timeout: 20000 },
  use: { baseURL, channel: process.env.PLAYWRIGHT_CHANNEL },
  webServer: {
    command: 'node --import ./tests/mailbox.mjs node_modules/next/dist/bin/next dev -H 127.0.0.1 -p 3124',
    url: baseURL + '/login',
    timeout: 180000,
    env: {
      INVITATION_TEST_SERVER: '1',
      STORAGE_BUCKET: 'test-attachments',
      STORAGE_REGION: 'us-east-1',
      STORAGE_ENDPOINT: 'http://127.0.0.1:3125',
      STORAGE_FORCE_PATH_STYLE: 'true',
      STORAGE_ACCESS_KEY_ID: 'test-only',
      STORAGE_SECRET_ACCESS_KEY: 'test-only',
      APP_URL: baseURL,
      AUTH_URL: baseURL,
      AUTH_SECRET: randomBytes(32).toString('hex'),
      BREVO_API_KEY: 'test-only',
      BREVO_FROM_EMAIL: 'test@example.invalid',
      TRUSTED_CLIENT_IP_HEADER: 'x-test-ip',
    },
  },
});
