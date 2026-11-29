"use client";

import {
  Archive,
  Download,
  ExternalLink,
  FileCode2,
  FolderOpen,
  Plus,
  Trash2,
  Upload,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { DesignInspectorModal } from "@/components/studio/DesignInspectorModal";
import { SITE_CONFIG } from "@/config/site";
import { encodeSharePayload } from "@/lib/dez/codec";
import { EXAMPLE_DESIGNS, findExampleByIndex } from "@/lib/dez/examples";
import { parseDezDocument } from "@/lib/dez/validator";
import { localProjectStore, type StoredProject } from "@/lib/storage/projectStore";
import type { DezDocument } from "@/types/dez";

interface ProjectWorkspaceProps {
  /** Whether local Emscripten `.wasm` binaries exist on disk. */
  localWasmReady?: boolean;
}

/**
 * Seko Labs Browser Workspace component.
 *
 * Manages offline `.dez` designs persisted via `ProjectRepository` (IndexedDB),
 * supports `.dez` file import/download, BOM inspection, and starter cloning.
 */
export function ProjectWorkspace({ localWasmReady = true }: ProjectWorkspaceProps) {
  void localWasmReady;
  const [projects, setProjects] = useState<StoredProject[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [inspecting, setInspecting] = useState<{
    doc: DezDocument;
    rawJson: string;
    shareUrl: string;
  } | null>(null);

  const fileRef = useRef<HTMLInputElement | null>(null);

  async function refresh() {
    try {
      const items = await localProjectStore.list();
      setProjects(items);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to load saved projects.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let cancelled = false;
    localProjectStore
      .list()
      .then((items) => {
        if (!cancelled) {
          setProjects(items);
          setLoading(false);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setErrorMsg(err instanceof Error ? err.message : "Failed to load saved projects.");
          setLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  async function handleUpload(file: File | undefined) {
    if (!file) return;
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const saved = await localProjectStore.importFile(file);
      setStatusMsg(`Imported "${saved.title}" into your ${SITE_CONFIG.companyName} Workspace.`);
      await refresh();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to import .dez or .seko file.");
    }
  }

  async function handleImportExample(index: number) {
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const ex = findExampleByIndex(index);
      if (!ex) throw new Error(`Unknown starter design index (${index})`);
      const res = await fetch(`/examples/${ex.fileName}`);
      if (!res.ok) throw new Error(`Failed to fetch example (${res.status})`);
      const text = await res.text();
      const saved = await localProjectStore.save(text);
      setStatusMsg(`Cloned "${saved.title}" into your workspace.`);
      await refresh();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Could not clone example.");
    }
  }

  async function handleDelete(id: string) {
    await localProjectStore.remove(id);
    setStatusMsg("Removed project from browser workspace.");
    await refresh();
  }

  async function handleInspect(proj: StoredProject) {
    const parsed = parseDezDocument(proj.rawJson);
    if (!parsed.ok) {
      setErrorMsg(parsed.error);
      return;
    }
    const encoded = await encodeSharePayload(JSON.stringify(parsed.data));
    const shareUrl = `${window.location.origin}/editor#d=${encoded}`;
    setInspecting({ doc: parsed.data, rawJson: proj.rawJson, shareUrl });
  }

  function handleDownload(proj: StoredProject) {
    const blob = new Blob([proj.rawJson], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${proj.title.replace(/[^a-z0-9_-]+/gi, "_") || "design"}.dez`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  }

  async function handleDownloadSeko(proj: StoredProject) {
    setErrorMsg(null);
    try {
      const blob = await localProjectStore.exportSekoBlob(proj.id);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${proj.title.replace(/[^a-z0-9_-]+/gi, "_") || "project"}.seko`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to export .seko project bundle.");
    }
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">{SITE_CONFIG.companyName} Workspace</h1>
          <p className="mt-1 text-sm" style={{ color: "var(--text-muted)" }}>
            Store, validate, inspect BOMs & netlists, and export `.dez` or `.seko` bundles offline in Dexie IndexedDB.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <input
            ref={fileRef}
            type="file"
            accept=".dez,.seko,.zip,.json"
            className="hidden"
            onChange={(e) => {
              void handleUpload(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold text-white cursor-pointer"
            style={{ backgroundColor: "var(--accent)" }}
          >
            <Upload className="h-4 w-4" />
            Import .dez / .seko
          </button>
        </div>
      </div>

      {statusMsg ? (
        <div
          className="rounded-xl border px-4 py-2.5 text-sm font-medium"
          style={{ borderColor: "var(--accent)", backgroundColor: "var(--accent-soft)", color: "var(--accent)" }}
        >
          {statusMsg}
        </div>
      ) : null}

      {errorMsg ? (
        <div className="rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-2.5 text-sm text-red-600 dark:text-red-400">
          {errorMsg}
        </div>
      ) : null}

      {/* Saved Projects */}
      <section className="space-y-3">
        <h2 className="text-base font-semibold">Saved Designs ({projects.length})</h2>
        {loading ? (
          <p className="text-sm" style={{ color: "var(--text-muted)" }}>
            Loading workspace…
          </p>
        ) : projects.length === 0 ? (
          <div
            className="rounded-2xl border border-dashed p-8 text-center"
            style={{ borderColor: "var(--border)", backgroundColor: "var(--surface)" }}
          >
            <FolderOpen className="mx-auto h-8 w-8" style={{ color: "var(--text-muted)" }} />
            <p className="mt-3 text-sm font-medium">No saved designs yet</p>
            <p className="mt-1 text-xs" style={{ color: "var(--text-muted)" }}>
              Import a `.dez` file or clone one of the starter examples below.
            </p>
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {projects.map((proj) => (
              <div
                key={proj.id}
                className="flex flex-col justify-between rounded-2xl border p-4 shadow-sm"
                style={{ borderColor: "var(--border)", backgroundColor: "var(--surface)" }}
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-semibold">{proj.title}</h3>
                    <span className="text-xs font-mono" style={{ color: "var(--text-muted)" }}>
                      {proj.partsCount} parts · {proj.wiresCount} wires · {proj.netsCount} nets
                      {proj.sourceFilesCount > 0 ? ` · ${proj.sourceFilesCount} sketch` : ""}
                    </span>
                  </div>
                  <p className="mt-1 text-xs" style={{ color: "var(--text-muted)" }}>
                    Updated {new Date(proj.updatedAt).toLocaleString()}
                  </p>
                </div>

                <div className="mt-4 flex flex-wrap items-center gap-2">
                  <Link
                    href={`/editor?project=${encodeURIComponent(proj.id)}`}
                    className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold text-white"
                    style={{ backgroundColor: "var(--accent)" }}
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    Open in Studio
                  </Link>
                  <button
                    type="button"
                    onClick={() => void handleInspect(proj)}
                    className="inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium cursor-pointer"
                    style={{ borderColor: "var(--border)" }}
                  >
                    <FileCode2 className="h-3.5 w-3.5" />
                    BOM / Nets
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDownload(proj)}
                    className="inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium cursor-pointer"
                    style={{ borderColor: "var(--border)" }}
                  >
                    <Download className="h-3.5 w-3.5" />
                    .dez
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDownloadSeko(proj)}
                    className="inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium cursor-pointer"
                    style={{ borderColor: "var(--border)" }}
                  >
                    <Archive className="h-3.5 w-3.5" />
                    .seko
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDelete(proj.id)}
                    aria-label={`Delete ${proj.title}`}
                    className="ml-auto inline-flex items-center rounded-lg p-1.5 text-red-500 hover:bg-red-500/10 cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Starter Examples */}
      <section className="space-y-3">
        <h2 className="text-base font-semibold">Built-in Starter Circuits</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {EXAMPLE_DESIGNS.map((ex) => (
            <div
              key={ex.index}
              className="flex flex-col justify-between rounded-2xl border p-4"
              style={{ borderColor: "var(--border)", backgroundColor: "var(--surface)" }}
            >
              <div>
                <h3 className="font-semibold">{ex.title}</h3>
                <p className="mt-1.5 text-xs leading-relaxed" style={{ color: "var(--text-muted)" }}>
                  {ex.summary}
                </p>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {ex.highlights.map((tag) => (
                    <span
                      key={tag}
                      className="rounded-md px-2 py-0.5 text-[11px] font-medium"
                      style={{ backgroundColor: "var(--surface-muted)", color: "var(--text-muted)" }}
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              </div>

              <div className="mt-4 flex items-center gap-2">
                <Link
                  href={`/editor?example=${ex.index}`}
                  className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold"
                  style={{ borderColor: "var(--border)" }}
                >
                  Open
                </Link>
                <button
                  type="button"
                  onClick={() => void handleImportExample(ex.index)}
                  className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer"
                  style={{ backgroundColor: "var(--accent-soft)", color: "var(--accent)" }}
                >
                  <Plus className="h-3.5 w-3.5" />
                  Clone to Workspace
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {inspecting ? (
        <DesignInspectorModal
          doc={inspecting.doc}
          rawJson={inspecting.rawJson}
          shareUrl={inspecting.shareUrl}
          onClose={() => setInspecting(null)}
        />
      ) : null}
    </div>
  );
}
