"use client";

import Link from "next/link";
import { useEffect } from "react";

interface ErrorPageProps {
  error: Error & { digest?: string };
  reset: () => void;
}

/**
 * Structured client error reporting hook.
 * Extend this function to forward exceptions to a telemetry endpoint in production.
 */
function reportClientError(error: Error & { digest?: string }): void {
  const payload = {
    source: "seko-labs-web",
    message: error.message,
    digest: error.digest ?? null,
    timestamp: new Date().toISOString(),
  };
  console.error("[SekoLabsError]", JSON.stringify(payload));
}

/**
 * Production route-level error boundary preventing unhandled exceptions from
 * crashing the entire Seko Labs application shell.
 */
export default function GlobalError({ error, reset }: ErrorPageProps) {
  useEffect(() => {
    reportClientError(error);
  }, [error]);

  return (
    <div className="mx-auto flex max-w-xl flex-col items-center justify-center space-y-4 px-4 py-20 text-center">
      <h1 className="text-2xl font-bold">Something went wrong</h1>
      <p className="text-sm" style={{ color: "var(--text-muted)" }}>
        {error.message || "An unexpected error occurred while rendering this page."}
      </p>
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={reset}
          className="rounded-xl px-4 py-2 text-sm font-semibold text-white cursor-pointer"
          style={{ backgroundColor: "var(--accent)" }}
        >
          Try again
        </button>
        <Link
          href="/"
          className="rounded-xl border px-4 py-2 text-sm font-semibold"
          style={{ borderColor: "var(--border)" }}
        >
          Back to Home
        </Link>
      </div>
    </div>
  );
}
