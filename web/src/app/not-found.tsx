import Link from "next/link";
import { SITE_CONFIG } from "@/config/site";

/** Custom 404 page for unmatched routes. */
export default function NotFoundPage() {
  return (
    <div className="mx-auto flex max-w-xl flex-col items-center justify-center space-y-4 px-4 py-20 text-center">
      <span className="text-xs font-bold uppercase tracking-widest" style={{ color: "var(--accent)" }}>
        404 · Not Found
      </span>
      <h1 className="text-3xl font-extrabold">Page not found</h1>
      <p className="text-sm" style={{ color: "var(--text-muted)" }}>
        The page you requested does not exist on {SITE_CONFIG.productName}.
      </p>
      <div className="flex gap-3">
        <Link
          href="/"
          className="rounded-xl px-4 py-2 text-sm font-semibold text-white"
          style={{ backgroundColor: "var(--accent)" }}
        >
          Go Home
        </Link>
        <Link
          href="/editor"
          className="rounded-xl border px-4 py-2 text-sm font-semibold"
          style={{ borderColor: "var(--border)" }}
        >
          Open Studio
        </Link>
      </div>
    </div>
  );
}
