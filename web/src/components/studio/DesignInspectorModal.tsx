"use client";

import { Check, Copy, FileCode2, Layers, Network, X } from "lucide-react";
import { useMemo, useState } from "react";
import { solveCircuitNets } from "@/lib/circuit/netlist";
import { summarizeDezDocument } from "@/lib/dez/validator";
import type { DezDocument } from "@/types/dez";

interface DesignInspectorModalProps {
  doc: DezDocument;
  rawJson: string;
  shareUrl?: string;
  onClose: () => void;
}

/**
 * Modal dialog for inspecting a validated `.dez` project's Bill of Materials (BOM),
 * solved electrical Netlist, raw JSON payload, and compressed `#d=...` share URL.
 */
export function DesignInspectorModal({
  doc,
  rawJson,
  shareUrl,
  onClose,
}: DesignInspectorModalProps) {
  const [tab, setTab] = useState<"bom" | "nets" | "json">("bom");
  const [copied, setCopied] = useState(false);
  const summary = useMemo(() => summarizeDezDocument(doc), [doc]);
  const netlist = useMemo(() => solveCircuitNets(doc), [doc]);
  const activeNets = useMemo(
    () => netlist.nets.filter((net) => net.pins.length > 0 && (net.wireIds.length > 0 || net.isNamed || net.pins.length > 1)),
    [netlist]
  );

  async function copyShare() {
    if (!shareUrl) return;
    await navigator.clipboard.writeText(shareUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`Inspect ${summary.title}`}
    >
      <div
        className="flex max-h-[88vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border shadow-2xl"
        style={{ backgroundColor: "var(--surface)", borderColor: "var(--border)" }}
      >
        <div
          className="flex items-center justify-between border-b px-5 py-4"
          style={{ borderColor: "var(--border)" }}
        >
          <div>
            <h2 className="text-lg font-bold">{summary.title}</h2>
            <p className="text-xs" style={{ color: "var(--text-muted)" }}>
              {summary.partsCount} parts · {summary.wiresCount} wires · {activeNets.length} active nets ·{" "}
              {summary.notesCount} notes
              {summary.sketchesCount > 0 ? ` · ${summary.sketchesCount} Arduino sketch` : ""}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close inspector"
            className="rounded-lg p-1.5 hover:opacity-80 cursor-pointer"
            style={{ color: "var(--text-muted)" }}
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div
          className="flex items-center justify-between gap-3 border-b px-5 py-2.5"
          style={{ borderColor: "var(--border)", backgroundColor: "var(--surface-muted)" }}
        >
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setTab("bom")}
              className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer"
              style={{
                backgroundColor: tab === "bom" ? "var(--accent)" : "transparent",
                color: tab === "bom" ? "#fff" : "var(--text-muted)",
              }}
            >
              <Layers className="h-3.5 w-3.5" />
              Bill of Materials ({summary.bom.length})
            </button>
            <button
              type="button"
              onClick={() => setTab("nets")}
              className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer"
              style={{
                backgroundColor: tab === "nets" ? "var(--accent)" : "transparent",
                color: tab === "nets" ? "#fff" : "var(--text-muted)",
              }}
            >
              <Network className="h-3.5 w-3.5" />
              Netlist ({activeNets.length})
            </button>
            <button
              type="button"
              onClick={() => setTab("json")}
              className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer"
              style={{
                backgroundColor: tab === "json" ? "var(--accent)" : "transparent",
                color: tab === "json" ? "#fff" : "var(--text-muted)",
              }}
            >
              <FileCode2 className="h-3.5 w-3.5" />
              Raw .dez JSON
            </button>
          </div>

          {shareUrl ? (
            <button
              type="button"
              onClick={copyShare}
              className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold cursor-pointer"
              style={{ borderColor: "var(--border)", backgroundColor: "var(--surface)" }}
            >
              {copied ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? "Copied link" : "Copy #d= link"}
            </button>
          ) : null}
        </div>

        <div className="flex-1 overflow-auto p-5">
          {tab === "bom" ? (
            <div className="space-y-4">
              {doc.notes ? (
                <p
                  className="rounded-xl border p-3 text-sm"
                  style={{ borderColor: "var(--border)", backgroundColor: "var(--surface-muted)" }}
                >
                  {doc.notes}
                </p>
              ) : null}
              <div className="overflow-x-auto rounded-xl border" style={{ borderColor: "var(--border)" }}>
                <table className="w-full border-collapse text-left text-sm">
                  <thead>
                    <tr style={{ backgroundColor: "var(--surface-muted)" }}>
                      <th className="px-3 py-2 font-semibold">Qty</th>
                      <th className="px-3 py-2 font-semibold">Labels</th>
                      <th className="px-3 py-2 font-semibold">Part</th>
                      <th className="px-3 py-2 font-semibold">Properties</th>
                    </tr>
                  </thead>
                  <tbody>
                    {summary.bom.map((row) => (
                      <tr
                        key={`${row.type}-${row.labels.join(",")}`}
                        className="border-t"
                        style={{ borderColor: "var(--border)" }}
                      >
                        <td className="px-3 py-2 font-mono">{row.quantity}</td>
                        <td className="px-3 py-2 font-mono text-xs">{row.labels.join(", ")}</td>
                        <td className="px-3 py-2 font-medium">{row.title}</td>
                        <td className="px-3 py-2 text-xs" style={{ color: "var(--text-muted)" }}>
                          {row.summaryProps || "—"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : tab === "nets" ? (
            <div className="overflow-x-auto rounded-xl border" style={{ borderColor: "var(--border)" }}>
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr style={{ backgroundColor: "var(--surface-muted)" }}>
                    <th className="px-3 py-2 font-semibold">Net</th>
                    <th className="px-3 py-2 font-semibold">Connected Pins</th>
                    <th className="px-3 py-2 font-semibold">Wires</th>
                  </tr>
                </thead>
                <tbody>
                  {activeNets.length === 0 ? (
                    <tr>
                      <td colSpan={3} className="px-3 py-4 text-center text-xs" style={{ color: "var(--text-muted)" }}>
                        No interconnected nets detected yet.
                      </td>
                    </tr>
                  ) : (
                    activeNets.map((net) => (
                      <tr key={net.id} className="border-t" style={{ borderColor: "var(--border)" }}>
                        <td className="px-3 py-2 font-mono font-semibold">{net.name}</td>
                        <td className="px-3 py-2 font-mono text-xs">
                          {net.pins.map((p) => `${p.partLabel}.${p.pinId}`).join(", ")}
                        </td>
                        <td className="px-3 py-2 font-mono text-xs">{net.wireIds.length}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          ) : (
            <pre
              className="overflow-x-auto rounded-xl p-4 font-mono text-xs leading-relaxed"
              style={{ backgroundColor: "#0f1729", color: "#e4ecff" }}
            >
              {rawJson}
            </pre>
          )}
        </div>
      </div>
    </div>
  );
}
