import type { Metadata } from "next";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { SITE_CONFIG } from "@/config/site";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_CONFIG.siteUrl),
  title: {
    default: `${SITE_CONFIG.productName} — Breadboard, Schematic & PCB Platform`,
    template: `%s · ${SITE_CONFIG.companyName}`,
  },
  description: SITE_CONFIG.description,
  icons: {
    icon: "/assets/logo.svg",
    apple: "/assets/apple-touch-icon.png",
  },
  openGraph: {
    title: SITE_CONFIG.productName,
    description: SITE_CONFIG.description,
    siteName: SITE_CONFIG.companyName,
    images: [{ url: "/assets/social-preview.png", width: 1200, height: 630 }],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="min-h-screen flex flex-col antialiased">
        <SiteHeader />
        <main className="flex-1">{children}</main>
        <SiteFooter />
      </body>
    </html>
  );
}
