import type { Metadata, Viewport } from "next";
import { AppSetup } from "@/components/AppInstall";
import { Footer } from "@/components/Footer";
import { Header } from "@/components/Header";
import { AppStoreProvider } from "@/store/AppStore";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Afta 10 · 24-hour market", template: "%s · Afta 10" },
  description: "Food, groceries, pharmacy items and phone credit from vendors open late in St. Vincent and the Grenadines.",
  // Keep the demo out of Google until launch (see robots.ts).
  robots: process.env.ALLOW_INDEXING === "true" ? undefined : { index: false, follow: false },
  appleWebApp: { capable: true, title: "Afta 10", statusBarStyle: "black" },
};

// Night blue for the phone's status bar and the installed app's title bar.
export const viewport: Viewport = { themeColor: "#0B1D3A" };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        {/* eslint-disable-next-line @next/next/no-page-custom-font */}
        <link
          href="https://fonts.googleapis.com/css2?family=Archivo:wght@600;700;800&family=Inter:wght@400;500;600;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="flex min-h-screen flex-col antialiased">
        <AppSetup />
        <AppStoreProvider>
          <Header />
          <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6">{children}</main>
          <Footer />
        </AppStoreProvider>
      </body>
    </html>
  );
}
