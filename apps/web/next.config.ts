import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

// Where the Next.js server reaches Express. Never exposed to the browser:
// the browser always calls /api/* on the site's own origin.
const apiUrl = process.env.API_INTERNAL_URL ?? "http://localhost:4000";

const nextConfig: NextConfig = {
  transpilePackages: ["@phoenix/shared"],
  poweredByHeader: false,
  images: {
    remotePatterns: [{ protocol: "https", hostname: "res.cloudinary.com" }],
    // Only the library's own photos go through the optimizer (Cloudinary resizes its own).
    localPatterns: [{ pathname: "/images/**", search: "" }],
    qualities: [75],
    // The photos are swapped in place when the real set arrives, so don't cache them for long.
    minimumCacheTTL: 60 * 60 * 24,
  },
  async rewrites() {
    return [{ source: "/api/:path*", destination: `${apiUrl}/api/:path*` }];
  },
};

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

export default withNextIntl(nextConfig);
