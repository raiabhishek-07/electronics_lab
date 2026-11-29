/** Route transition loading state. */
export default function LoadingPage() {
  return (
    <div className="mx-auto max-w-6xl space-y-4 px-4 py-12">
      <div className="h-8 w-56 animate-pulse rounded-lg" style={{ backgroundColor: "var(--surface-muted)" }} />
      <div className="h-80 w-full animate-pulse rounded-2xl" style={{ backgroundColor: "var(--surface-muted)" }} />
    </div>
  );
}
