/** @type {import('next').NextConfig} */
const backend = process.env.BACKEND_URL; // e.g. http://<server-ip>:8787 (server-side only)

export default {
  reactStrictMode: true,
  poweredByHeader: false,
  // The browser calls /api/* on our own domain (HTTPS); Vercel forwards it to the backend.
  async rewrites() {
    return backend ? [{ source: "/api/:path*", destination: `${backend}/:path*` }] : [];
  },
};
