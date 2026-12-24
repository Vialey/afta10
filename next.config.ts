import type { NextConfig } from "next";

// Basic safety headers sent with every page.
const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" }, // browsers must not guess file types
  { key: "X-Frame-Options", value: "DENY" }, // other sites cannot show Afta 10 inside a frame (stops click tricks)
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" }, // don't leak full page addresses to other sites
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" }, // always use https
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  serverExternalPackages: ["@libsql/client", "libsql"],
  // Ship the database migration files with the server, so previews can create their tables.
  outputFileTracingIncludes: { "/**": ["./drizzle/**/*"] },
  experimental: {
    // Product photos up to 5 MB, plus the rest of the form.
    serverActions: { bodySizeLimit: "6mb" },
  },
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default nextConfig;
