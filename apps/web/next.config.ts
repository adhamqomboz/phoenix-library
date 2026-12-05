import type { NextConfig } from "next";

// Where the Next.js server reaches Express. Never exposed to the browser:
// the browser always calls /api/* on the site's own origin.
const apiUrl = process.env.API_INTERNAL_URL ?? "http://localhost:4000";

const nextConfig: NextConfig = {
  transpilePackages: ["@phoenix/shared"],
  poweredByHeader: false,
  async rewrites() {
    return [{ source: "/api/:path*", destination: `${apiUrl}/api/:path*` }];
  },
};

export default nextConfig;
