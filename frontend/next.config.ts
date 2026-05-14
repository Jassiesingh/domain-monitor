import path from "path";
import type { NextConfig } from "next";

const backendUrl =
  process.env.NEXT_PUBLIC_API_URL ??
  process.env.NEXT_PUBLIC_API_BASE_URL ??
  "http://127.0.0.1:3000";

const nextConfig: NextConfig = {
  turbopack: {
    root: path.join(__dirname),
  },
  async rewrites() {
    return [
      {
        source: "/api/auth/:path*",
        destination: `${backendUrl}/auth/:path*`,
      },
      {
        source: "/api/user/:path*",
        destination: `${backendUrl}/user/:path*`,
      },
      {
        source: "/api/monitors",
        destination: `${backendUrl}/monitors`,
      },
      {
        source: "/api/dashboard/summary",
        destination: `${backendUrl}/dashboard/summary`,
      },
      {
        source: "/api/monitor/:path*",
        destination: `${backendUrl}/monitor/:path*`,
      },
      {
        source: "/api/incidents",
        destination: `${backendUrl}/incidents`,
      },
      {
        source: "/api/incidents/:path*",
        destination: `${backendUrl}/incidents/:path*`,
      },
      {
        source: "/api/status/:path*",
        destination: `${backendUrl}/status/:path*`,
      },
      {
        source: "/api/health",
        destination: `${backendUrl}/health`,
      },
    ];
  },
};

export default nextConfig;
