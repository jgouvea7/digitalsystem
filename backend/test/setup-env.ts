import { config } from 'dotenv';
import { resolve } from 'path';

config({ path: resolve(__dirname, '..', '.env'), quiet: true });

process.env.NODE_ENV = 'test';
process.env.DB_NAME = 'digitalsystem_test';
process.env.JWT_SECRET = 'test-secret';
process.env.JWT_EXPIRES_IN = '1h';
process.env.PAGSMILE_APP_ID = 'test-app';
process.env.PAGSMILE_SECURITY_KEY = 'test-security-key';
process.env.PAGSMILE_BASE_URL = 'http://pagsmile.test';
process.env.PAGSMILE_NOTIFY_URL = 'http://localhost:3000/payments/notification';
process.env.PAGSMILE_RECONCILE_DELAY_MS = '3600000';
process.env.PAGSMILE_TIMEZONE = 'UTC';
