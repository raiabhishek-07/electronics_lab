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
  productName: "Seko Labs Circuit Studio",
  shortName: "Seko Labs",
  tagline: "Breadboard, Schematic & PCB Studio — Built for Browser-Speed Hardware Design",
  description:
    "Seko Labs Circuit Studio lets engineers, students, and hardware teams design breadboard circuits, linked schematics, and fab-ready PCBs with live transient simulation and Arduino sketch execution right in the browser.",
  copyrightYear: 2026,
  /**
   * Canonical base URL used for sitemap/robots generation.
   * Override via NEXT_PUBLIC_SITE_URL in production environments.
   */
  siteUrl: process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000",
  navLinks: [
    { href: "/", label: "Platform" },
    { href: "/editor", label: "Circuit Studio" },
    { href: "/projects", label: "Workspace" },
    { href: "/docs", label: "Docs" },
  ] as readonly NavLinkItem[],
} as const;
