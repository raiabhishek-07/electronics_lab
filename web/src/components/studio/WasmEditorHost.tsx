"use client";

import {
  Code2,
  Columns2,
  FolderPlus,
  LayoutPanelLeft,
  Play,
  Square,
  Upload,
  Usb,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { DesignInspectorModal } from "@/components/studio/DesignInspectorModal";
import { NativeStudioWorkspace } from "@/components/studio/NativeStudioWorkspace";
import { WebSerialMonitor } from "@/components/studio/WebSerialMonitor";
import { SITE_CONFIG } from "@/config/site";
import { circuitGraphToDez } from "@/lib/circuit/dezConverter";
import { decodeSharePayload, encodeSharePayload } from "@/lib/dez/codec";
import { EXAMPLE_DESIGNS, findExampleByIndex } from "@/lib/dez/examples";
import { parseDezDocument } from "@/lib/dez/validator";
import { localProjectStore } from "@/lib/storage/projectStore";
import { importProjectPayload } from "@/lib/storage/sekoArchive";
import { studioStore, useStudioStore } from "@/stores/useStudioStore";
import type { DezDocument } from "@/types/dez";

interface WasmEditorHostProps {
  /** Legacy prop preserved for route compatibility; unified studio runs natively in browser. */
  localWasmReady?: boolean;
  /** Default example index (0–6) loaded when no saved project or `#d=` hash is selected. */
  initialExample?: number;
  /** Optional IndexedDB project ID passed via `/editor?project=<id>`. */
  initialProjectId?: string;
}

/**
 * Seko Labs Unified Circuit Studio Host.
 *
 * Single cohesive studio architecture powered by:
 * - Konva 2D Breadboard Canvas (SVG hardware modules + rounded orthogonal wires)
 * - SVG Schematic View synced to the same `CircuitGraph` & Union-Find Netlist
 * - Pure-browser MNA Transient + Arduino Sketch Simulation
 * - Dexie IndexedDB local `.dez` / `.seko` project storage & WebSerial Hardware Monitor
 */
export function WasmEditorHost({
  localWasmReady = true,
  initialExample = 4,
  initialProjectId,
}: WasmEditorHostProps) {
  void localWasmReady;
  const [selectedExample, setSelectedExample] = useState<string>(String(initialExample));
  const [customTitle, setCustomTitle] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [serialOpen, setSerialOpen] = useState<boolean>(false);

  const [inspecting, setInspecting] = useState<{
    doc: DezDocument;
    rawJson: string;
    shareUrl?: string;
  } | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const simulationState = useStudioStore((s) => s.simulationState);
  const simSnapshot = useStudioStore((s) => s.simSnapshot);
  const workspaceLayout = useStudioStore((s) => s.workspaceLayout);
  const setWorkspaceLayout = useStudioStore((s) => s.setWorkspaceLayout);
  const startSimulation = useStudioStore((s) => s.startSimulation);
  const stopSimulation = useStudioStore((s) => s.stopSimulation);

  // Hydrate shared `#d=...` payload or saved IndexedDB project `/editor?project=<id>`
  useEffect(() => {
    let cancelled = false;

    async function hydrateInitialSource() {
      const hash = typeof window !== "undefined" ? window.location.hash : "";
      const hashMatch = /[#&]d=([^&]+)/.exec(hash);
      if (hashMatch && hashMatch[1]) {
        try {
          const decodedJson = await decodeSharePayload(hashMatch[1]);
          const parsed = parseDezDocument(decodedJson);
          if (parsed.ok && !cancelled) {
            studioStore.getState().loadDezDocument(parsed.data, null);
            setCustomTitle(parsed.data.title || "Shared Design");
            setSelectedExample("custom");
            setStatusMsg(`Loaded shared circuit "${parsed.data.title || "Untitled"}".`);
            return;
          }
        } catch {
          // Fall through cleanly if hash link is malformed
        }
      }

      if (initialProjectId) {
        const bundle = await localProjectStore.getBundle(initialProjectId);
        if (!bundle || cancelled) return;
        const parsed = parseDezDocument(bundle.rawJson);
        if (parsed.ok) {
          studioStore.getState().loadDezDocument(parsed.data, bundle.id);
          studioStore.getState().hydrateBlockPayload(bundle.blockWorkspaceXml);
          setCustomTitle(bundle.title);
          setSelectedExample("custom");
          setStatusMsg(`Loaded "${bundle.title}" from your ${SITE_CONFIG.companyName} Workspace.`);
        }
      }
    }

    void hydrateInitialSource();
    return () => {
      cancelled = true;
    };
  }, [initialProjectId]);

  // Hydrate selected starter example into Zustand store
  useEffect(() => {
    if (initialProjectId) return;
    if (selectedExample === "") {
      studioStore.getState().newBlankDesign();
      return;
    }
    if (selectedExample === "custom") return;

    const idx = Number(selectedExample);
    const meta = findExampleByIndex(idx);
    if (!meta) return;

    let cancelled = false;
    fetch(`/examples/${meta.fileName}`)
      .then((res) => (res.ok ? res.text() : Promise.reject(new Error("Failed to load example"))))
      .then((raw) => {
        if (cancelled) return;
        const parsed = parseDezDocument(raw);
        if (parsed.ok) {
          studioStore.getState().loadDezDocument(parsed.data, null);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setErrorMsg(err instanceof Error ? err.message : "Could not load starter example.");
        }
      });
    return () => {
      cancelled = true;
    };
  }, [initialProjectId, selectedExample]);

  async function resolveCurrentRawJson(): Promise<string> {
    const graph = studioStore.getState().graph;
    if (graph) {
      return JSON.stringify(circuitGraphToDez(graph), null, 2);
    }
    const idx = selectedExample === "" || selectedExample === "custom" ? 4 : Number(selectedExample);
    const meta = findExampleByIndex(idx);
    if (!meta) throw new Error(`Unknown starter design index (${idx})`);
    const res = await fetch(`/examples/${meta.fileName}`);
    if (!res.ok) throw new Error(`Could not fetch example (${res.status})`);
    return await res.text();
  }

  async function handleFileUpload(file: File | undefined) {
    if (!file) return;
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const imported = await importProjectPayload(await file.arrayBuffer());
      const parsed = parseDezDocument(imported.rawJson);
      if (!parsed.ok) {
        setErrorMsg(parsed.error);
        return;
      }
      const saved = await localProjectStore.save(imported.rawJson, undefined, {
        sourceFiles: imported.sourceFiles,
        blockWorkspaceXml: imported.blockWorkspaceXml,
      });
      studioStore.getState().loadDezDocument(parsed.data, saved.id);
      studioStore.getState().hydrateBlockPayload(imported.blockWorkspaceXml);
      setCustomTitle(saved.title);
      setSelectedExample("custom");
      setStatusMsg(`Imported & saved "${saved.title}" to Workspace.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to read .dez or .seko file.");
    }
  }

  async function handleInspectCurrent() {
    setErrorMsg(null);
    try {
      const raw = await resolveCurrentRawJson();
      const parsed = parseDezDocument(raw);
      if (!parsed.ok) {
        setErrorMsg(parsed.error);
        return;
      }
      const encoded = await encodeSharePayload(JSON.stringify(parsed.data));
      const shareUrl = `${window.location.origin}/editor#d=${encoded}`;
      setInspecting({ doc: parsed.data, rawJson: raw, shareUrl });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Unable to inspect design.");
    }
  }

  async function handleSaveToWorkspace() {
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const raw = await resolveCurrentRawJson();
      const state = studioStore.getState();
      const activeId = state.activeProjectId ?? initialProjectId;
      const saved = await localProjectStore.save(raw, activeId, {
        sourceFiles: state.graph?.sourceFiles,
        blockWorkspaceXml: state.serializeBlockPayload(),
      });
      state.markClean();
      setStatusMsg(`Saved "${saved.title}" to your local Workspace.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Save failed.");
    }
  }

  const isRunning = simulationState === "running";

  return (
    <div className="flex h-full min-h-0 flex-col gap-1.5">
      {/* Single Compact 48px Studio Topbar */}
      <div
        className="flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3 py-1.5 shadow-sm"
        style={{ backgroundColor: "var(--surface)", borderColor: "var(--border)" }}
      >
        <div className="flex flex-wrap items-center gap-2">
          <select
            id="studio-example"
            aria-label="Select circuit design"
            value={selectedExample}
            onChange={(e) => {
              stopSimulation();
              setSelectedExample(e.target.value);
              setStatusMsg(null);
              setErrorMsg(null);
            }}
            className="rounded-lg border px-2.5 py-1 text-xs font-semibold"
            style={{
              backgroundColor: "var(--surface-muted)",
              borderColor: "var(--border)",
              color: "var(--text)",
            }}
          >
            <option value="">New blank design</option>
            {customTitle ? <option value="custom">Loaded: {customTitle}</option> : null}
            {EXAMPLE_DESIGNS.map((ex) => (
              <option key={ex.index} value={String(ex.index)}>
                Example {ex.index}: {ex.title}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => (isRunning ? stopSimulation() : startSimulation())}
            className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1 text-xs font-semibold text-white transition-colors cursor-pointer"
            style={{ backgroundColor: isRunning ? "#dc2626" : "#059669" }}
          >
            {isRunning ? <Square className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
            {isRunning ? `Stop (${(simSnapshot.simTimeMs / 1000).toFixed(1)}s)` : "Simulate"}
          </button>
        </div>

        {/* Center Perspective Switcher */}
        <div
          className="inline-flex rounded-lg border p-0.5"
          style={{ borderColor: "var(--border)", backgroundColor: "var(--surface-muted)" }}
          role="group"
          aria-label="Workspace mode"
        >
          {(
            [
              { id: "circuit", label: "Circuit", icon: LayoutPanelLeft },
              { id: "split", label: "Split: Circuit + IDE", icon: Columns2 },
              { id: "ide", label: "Blocks & C++", icon: Code2 },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = workspaceLayout === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setWorkspaceLayout(item.id)}
                className="inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-semibold transition-colors cursor-pointer"
                style={{
                  backgroundColor: active ? "var(--accent)" : "transparent",
                  color: active ? "#ffffff" : "var(--text-muted)",
                }}
              >
                <Icon className="h-3.5 w-3.5" />
                {item.label}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <input
            ref={fileInputRef}
            type="file"
            accept=".dez,.seko,.zip,.json"
            className="hidden"
            onChange={(e) => {
              void handleFileUpload(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-semibold cursor-pointer"
            style={{ borderColor: "var(--border)", backgroundColor: "var(--surface)" }}
          >
            <Upload className="h-3.5 w-3.5" />
            Open
          </button>

          <button
            type="button"
            onClick={() => void handleSaveToWorkspace()}
            className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-semibold cursor-pointer"
            style={{ borderColor: "var(--border)", backgroundColor: "var(--surface)" }}
          >
            <FolderPlus className="h-3.5 w-3.5" />
            Save
          </button>

          <button
            type="button"
            onClick={() => void handleInspectCurrent()}
            className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-semibold cursor-pointer"
            style={{ borderColor: "var(--border)", backgroundColor: "var(--surface)" }}
          >
            <Code2 className="h-3.5 w-3.5" />
            BOM
          </button>

          <button
            type="button"
            onClick={() => setSerialOpen(true)}
            className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-semibold cursor-pointer"
            style={{ borderColor: "var(--border)", backgroundColor: "var(--surface)" }}
          >
            <Usb className="h-3.5 w-3.5" />
            Upload / USB
          </button>
        </div>
      </div>

      {statusMsg ? (
        <div
          className="rounded-xl border px-4 py-2.5 text-sm font-medium"
          style={{
            borderColor: "var(--accent)",
            backgroundColor: "var(--accent-soft)",
            color: "var(--accent)",
          }}
        >
          {statusMsg}
        </div>
      ) : null}

      {errorMsg ? (
        <div className="rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-2.5 text-sm text-red-600 dark:text-red-400">
          {errorMsg}
        </div>
      ) : null}

      {/* Single Unified Seko Labs Studio Workspace */}
      <div className="min-h-0 flex-1">
        <NativeStudioWorkspace fullHeight />
      </div>

      {inspecting ? (
        <DesignInspectorModal
          doc={inspecting.doc}
          rawJson={inspecting.rawJson}
          shareUrl={inspecting.shareUrl}
          onClose={() => setInspecting(null)}
        />
      ) : null}

      {serialOpen ? <WebSerialMonitor onClose={() => setSerialOpen(false)} /> : null}
    </div>
  );
}
