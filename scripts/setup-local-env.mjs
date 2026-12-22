import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import * as webpush from 'web-push';

const envPath = path.resolve(process.cwd(), '.env.local');

if (fs.existsSync(envPath)) {
  console.log('SKIP: .env.local already exists.');
  process.exit(0);
}

const vapid = webpush.generateVAPIDKeys();
const cronSecret = crypto.randomBytes(24).toString('hex');
const bootstrapSecret = 'CTH-BOOT-' + crypto.randomBytes(12).toString('hex').toUpperCase();
const bootstrapHash = crypto.createHash('sha256').update(bootstrapSecret, 'utf8').digest('hex');

const content = [
  '# Auto-generated local development config (gitignored)',
  'NEXT_PUBLIC_APP_URL=http://localhost:3000',
  'NEXT_PUBLIC_SUPABASE_URL=https://owzmhzlmubrlvzpdkttt.supabase.co',
  'NEXT_PUBLIC_SUPABASE_ANON_KEY=sb_publishable_dbqlzyCX4x6zlIP5PdeS7g_9qZy7Sal',
  'NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_dbqlzyCX4x6zlIP5PdeS7g_9qZy7Sal',
  '# Dien Secret Key cua ban tai day neu can test background cron service_role:',
  'SUPABASE_SERVICE_ROLE_KEY=',
  `ADMIN_BOOTSTRAP_SECRET=${bootstrapSecret}`,
  `NEXT_PUBLIC_VAPID_PUBLIC_KEY=${vapid.publicKey}`,
  `VAPID_PRIVATE_KEY=${vapid.privateKey}`,
  'VAPID_SUBJECT=mailto:admin@proptit-todohub.app',
  `CRON_SECRET=${cronSecret}`,
  '',
].join('\n');

fs.writeFileSync(envPath, content, { encoding: 'utf8', mode: 0o600 });
console.log(JSON.stringify({ created: true, bootstrapSecretSha256: bootstrapHash }));
