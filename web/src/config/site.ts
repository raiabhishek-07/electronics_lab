/**
 * Centralized brand, navigation, metadata, and feature configuration for Seko Labs.
 *
 * Keeping product copy and navigation in one typed module ensures consistent
 * branding across pages, API responses, SEO metadata, and future white-label
 * or multi-tenant deployments.
 */

export interface NavLinkItem {
  readonly href: string;
  readonly label: string;
}

export const SITE_CONFIG = {
  companyName: "Seko Labs",
  productName: "Seko Labs — Kits, Courses & Circuit Studio",
  shortName: "Seko Labs",
  tagline: "Hands-On Hardware Kits, Courses & Browser Circuit Studio for Electronics, Robotics, IoT & AI",
  description:
    "Seko Labs provides hands-on hardware kits, structured courses, and a browser-based Circuit Studio to learn Electronics, Robotics, IoT, AI, and embedded systems.",
  copyrightYear: 2026,
  /**
   * Canonical base URL used for sitemap/robots generation.
   * Override via NEXT_PUBLIC_SITE_URL in production environments.
   */
  siteUrl: process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000",
  /**
   * WhatsApp business number (country code + digits, no '+' or spaces) for kit orders.
   * Override via NEXT_PUBLIC_WHATSAPP_NUMBER in production.
   */
  whatsappNumber: process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || "919999999999",
  navLinks: [
    { href: "/", label: "Platform" },
    { href: "/store", label: "Store" },
    { href: "/courses", label: "Courses" },
    { href: "/editor", label: "Circuit Studio" },
    { href: "/projects", label: "Workspace" },
    { href: "/docs", label: "Docs" },
  ] as readonly NavLinkItem[],
} as const;
