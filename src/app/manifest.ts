import type { MetadataRoute } from "next";

// Tells phones how to install Afta 10 on the home screen: name, icons, colours, and that it opens full screen.
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Afta 10 · 24-hour market",
    short_name: "Afta 10",
    description: "Food, groceries, pharmacy items and phone credit from vendors open late in St. Vincent and the Grenadines.",
    start_url: "/?source=app",
    scope: "/",
    display: "standalone",
    background_color: "#0B1D3A",
    theme_color: "#0B1D3A",
    lang: "en",
    categories: ["food", "shopping"],
    icons: [
      { src: "/app/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/app/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/app/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "My orders", url: "/orders", icons: [{ src: "/app/icon-192.png", sizes: "192x192" }] },
      { name: "Shop orders", short_name: "Shop", url: "/vendor-account/orders", icons: [{ src: "/app/icon-192.png", sizes: "192x192" }] },
    ],
  };
}
