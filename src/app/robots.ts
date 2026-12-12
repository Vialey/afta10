import type { MetadataRoute } from "next";

// The demo uses sample shops and pretend payments, so search engines are told to stay away.
// When the real site launches, set ALLOW_INDEXING=true on the host.
export default function robots(): MetadataRoute.Robots {
  if (process.env.ALLOW_INDEXING === "true") return { rules: { userAgent: "*", allow: "/" } };
  return { rules: { userAgent: "*", disallow: "/" } };
}
