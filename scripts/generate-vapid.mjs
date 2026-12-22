import * as webpush from 'web-push';

const keys = webpush.generateVAPIDKeys();
console.log('# Dán các dòng sau vào .env.local hoặc Vercel Environment Variables:');
console.log(`NEXT_PUBLIC_VAPID_PUBLIC_KEY=${keys.publicKey}`);
console.log(`VAPID_PRIVATE_KEY=${keys.privateKey}`);
console.log('VAPID_SUBJECT=mailto:admin@community-task-hub.app');
