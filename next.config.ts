import os from 'node:os';
import type { NextConfig } from 'next';

/**
 * Tự động thu thập mọi địa chỉ IPv4 mạng nội bộ / VPN (LAN, Wi-Fi, Radmin VPN, Tailscale...)
 * để Next.js 16 cho phép tải JS chunks & HMR khi truy cập dev server qua IP (ví dụ 26.84.160.173:3000).
 */
function getAllowedDevOrigins(): string[] {
  const origins = new Set<string>(['localhost', '127.0.0.1']);

  const interfaces = os.networkInterfaces();
  for (const list of Object.values(interfaces)) {
    for (const iface of list ?? []) {
      if (iface.family === 'IPv4' && iface.address) {
        origins.add(iface.address);
      }
    }
  }

  const extraFromEnv = process.env.ALLOWED_DEV_ORIGINS ?? '';
  for (const entry of extraFromEnv.split(',')) {
    const trimmed = entry.trim();
    if (trimmed) {
      origins.add(trimmed);
    }
  }

  return Array.from(origins);
}

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  allowedDevOrigins: getAllowedDevOrigins(),
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: '*.supabase.co',
      },
    ],
  },
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          {
            key: 'Permissions-Policy',
            value: 'camera=(), microphone=(), geolocation=()',
          },
        ],
      },
      {
        source: '/sw.js',
        headers: [
          {
            key: 'Content-Type',
            value: 'application/javascript; charset=utf-8',
          },
          {
            key: 'Cache-Control',
            value: 'no-cache, no-store, must-revalidate',
          },
          {
            key: 'Service-Worker-Allowed',
            value: '/',
          },
        ],
      },
    ];
  },
};

export default nextConfig;
