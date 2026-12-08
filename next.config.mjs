/** @type {import('next').NextConfig} */

// Where the agent API listens. It binds to 127.0.0.1 only; the browser never
// calls it directly — every /api/* request goes through this server.
const API_INTERNAL_URL = process.env.API_INTERNAL_URL ?? 'http://127.0.0.1:4000';

const nextConfig = {
  reactStrictMode: true,

  // The browser calls /api/* on this dashboard's own origin and Next forwards it
  // to the agent API. Same origin is what lets the httpOnly session cookie work,
  // and what makes the site reachable from other devices (e.g. via ngrok)
  // without exposing the API itself.
  async rewrites() {
    return [{ source: '/api/:path*', destination: `${API_INTERNAL_URL}/api/:path*` }];
  },

  // Let `next dev` serve its dev assets / HMR to pages opened through ngrok.
  allowedDevOrigins: ['*.ngrok-free.app', '*.ngrok-free.dev', '*.ngrok.app', '*.ngrok.dev'],
};

export default nextConfig;
