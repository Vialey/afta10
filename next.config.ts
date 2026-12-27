import type { NextConfig } from "next";

const dev = process.env.NODE_ENV !== "production";
// Vercel's preview links add a feedback toolbar from vercel.live; allow it there only.
const preview = process.env.VERCEL_ENV === "preview";
const toolbar = preview ? " https://vercel.live" : "";

/**
 * Content security policy: the browser only runs the site's own code and only loads pictures, fonts and styles from the
 * places listed. If a harmful script were ever slipped into a page, browsers would refuse to run anything from elsewhere.
 * Next.js puts small inline scripts in each page, so 'unsafe-inline' stays for scripts until we add per-request nonces.
 */
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${dev ? " 'unsafe-eval'" : ""}${toolbar}`,
  `style-src 'self' 'unsafe-inline' https://fonts.googleapis.com${toolbar}`,
  `font-src 'self' https://fonts.gstatic.com${toolbar}`,
  `img-src 'self' data: blob:${toolbar}${preview ? " https://vercel.com" : ""}`,
  `connect-src 'self'${dev ? " ws:" : ""}${preview ? " https://vercel.live" : ""}`,
  `frame-src ${preview ? "https://vercel.live" : "'none'"}`,
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  ...(dev ? [] : ["upgrade-insecure-requests"]),
].join("; ");

// Basic safety headers sent with every page.
const securityHeaders = [
  { key: "Content-Security-Policy", value: csp },
  // Features Afta 10 doesn't use are switched off, so no page can ask for them.
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), usb=(), bluetooth=()" },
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
    return [
      { source: "/:path*", headers: securityHeaders },
      // The service worker must always be fetched fresh, so fixes reach phones straight away.
      { source: "/sw.js", headers: [{ key: "Cache-Control", value: "no-cache, no-store, must-revalidate" }, { key: "Service-Worker-Allowed", value: "/" }] },
    ];
  },
};

export default nextConfig;
