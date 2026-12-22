import type { NextConfig } from "next";

const API_BASE = process.env.API_URL ?? 'http://127.0.0.1:3001/api/v1';

const nextConfig: NextConfig = {
  allowedDevOrigins: ['127.0.0.1', 'localhost'],
  images: {
    remotePatterns: [
      { protocol: 'http', hostname: 'localhost', port: '9000' },
      { protocol: 'http', hostname: '127.0.0.1', port: '9000' },
      { protocol: 'https', hostname: '**.amazonaws.com' },
      { protocol: 'https', hostname: '**.petspot.app' },
    ],
  },
  async rewrites() {
    return [
      {
        source: '/api/pets',
        destination: `${API_BASE}/pets`,
      },
      {
        source: '/api/pets/:path*',
        destination: `${API_BASE}/pets/:path*`,
      },
      {
        source: '/api/breeds',
        destination: `${API_BASE}/breeds`,
      },
      {
        source: '/api/breeds/:path*',
        destination: `${API_BASE}/breeds/:path*`,
      },
      {
        // /api/auth/me is a simple proxy — no cookie logic needed
        source: '/api/auth/me',
        destination: `${API_BASE}/users/me`,
      },
      // NOTE: All other /api/auth/* paths (login, logout, signup, e2e-login, google)
      // are intentionally NOT rewritten here. They are served by their own
      // src/app/api/auth/*/route.ts handlers which manage httpOnly cookie logic.
      // The wildcard /api/auth/:path* rewrite was removed because it bypassed
      // those handlers and stripped custom headers (x-e2e-token).
      {
        source: '/api/social',
        destination: `${API_BASE}/social`,
      },
      {
        source: '/api/social/:path*',
        destination: `${API_BASE}/social/:path*`,
      },
    ];
  },
};

export default nextConfig;
