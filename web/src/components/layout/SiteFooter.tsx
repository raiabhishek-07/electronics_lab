"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { SITE_CONFIG } from "@/config/site";

/**
 * Global site footer with Seko Labs branding and primary route links.
 * Hidden on `/editor` so Circuit Studio occupies a full-viewport, non-scrolling workspace.
 */
export function SiteFooter() {
  const pathname = usePathname();
  if (pathname === "/editor") return null;

  return (
    <footer className="border-t py-8 text-sm" style={{ borderColor: "var(--border)", color: "var(--text-muted)" }}>
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4">
        <p>
          © {SITE_CONFIG.copyrightYear} {SITE_CONFIG.companyName} · {SITE_CONFIG.productName} · MIT Core Engine
        </p>
        <nav aria-label="Footer links" className="flex items-center gap-5">
          {SITE_CONFIG.navLinks.map((item) => (
            <Link key={item.href} href={item.href} className="hover:underline">
              {item.label}
            </Link>
          ))}
        </nav>
      </div>
    </footer>
  );
}
