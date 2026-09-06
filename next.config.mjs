/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,

  // This dashboard is for one person on one laptop. Nothing here should ever be
  // deployed to a public host — it renders personal job-hunt data and talks to
  // an API bound to 127.0.0.1.
  env: {
    NEXT_PUBLIC_API_BASE: process.env.NEXT_PUBLIC_API_BASE ?? 'http://127.0.0.1:4000',
  },
};

export default nextConfig;
