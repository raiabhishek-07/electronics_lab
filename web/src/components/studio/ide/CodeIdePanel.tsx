"use client";

import { AlertTriangle, Blocks, CheckCircle2, Code2, Columns2, Cpu, FilePlus2 } from "lucide-react";
import { useMemo, useState } from "react";
import { BlocklyWorkspace } from "@/components/studio/ide/BlocklyWorkspace";
import { MonacoCodeEditor } from "@/components/studio/ide/MonacoCodeEditor";
import { isControllableBoardType } from "@/lib/ide/boardProfiles";
import { getBoardPinHints } from "@/lib/ide/circuitPinHints";
import { analyzeArduinoSketch } from "@/lib/ide/diagnostics";
import { type IdeMode, useStudioStore } from "@/stores/useStudioStore";

/**
 * Unified Seko Labs Code IDE combining:
 * - Visual Google Blockly Arduino/ESP32 programming
 * - Self-hosted Monaco C/C++ editor with live diagnostics & pin completions
 * - Bidirectional Sync (`Blocks` | `Split` | `Code`) + multi-file sketch tabs
 */
export function CodeIdePanel() {
  const graph = useStudioStore((s) => s.graph);
  const netlist = useStudioStore((s) => s.netlist);
  const ideMode = useStudioStore((s) => s.ideMode);
  const activeSourceFileId = useStudioStore((s) => s.activeSourceFileId);
  const blockWorkspaces = useStudioStore((s) => s.blockWorkspaces);

  const setIdeMode = useStudioStore((s) => s.setIdeMode);
  const selectSourceFile = useStudioStore((s) => s.selectSourceFile);
  const updateSourceFileContent = useStudioStore((s) => s.updateSourceFileContent);
  const addSourceFile = useStudioStore((s) => s.addSourceFile);

  const [newFilePrompt, setNewFilePrompt] = useState(false);
  const [newFileName, setNewFileName] = useState("helpers.h");

  const mcuParts = useMemo(
    () => (graph?.parts ?? []).filter((p) => isControllableBoardType(p.type)),
    [graph]
  );

  const activeSourceFile = useMemo(() => {
    const files = graph?.sourceFiles ?? [];
    return files.find((f) => f.id === activeSourceFileId) ?? files[0] ?? null;
  }, [activeSourceFileId, graph]);

  const activeMcu = useMemo(() => {
    if (activeSourceFile) {
      const owner = mcuParts.find((p) => p.id === activeSourceFile.partId);
      if (owner) return owner;
    }
    return mcuParts[0] ?? null;
  }, [activeSourceFile, mcuParts]);

  const pinHints = useMemo(
    () =>
      activeMcu
        ? getBoardPinHints(graph, netlist, activeMcu.id, activeMcu.type)
        : [],
    [activeMcu, graph, netlist]
  );

  const activeCode = useMemo(() => {
    if (!activeMcu) return "";
    if (ideMode !== "code" && blockWorkspaces[activeMcu.id]?.generatedCpp) {
      return blockWorkspaces[activeMcu.id]!.generatedCpp;
    }
    return activeSourceFile?.content ?? activeMcu.code ?? "";
  }, [activeMcu, activeSourceFile, blockWorkspaces, ideMode]);

  const diagnostics = useMemo(
    () => (activeMcu ? analyzeArduinoSketch(activeCode, activeMcu.type) : []),
    [activeCode, activeMcu]
  );

  const errorCount = diagnostics.filter((d) => d.severity === "error").length;
  const warnCount = diagnostics.filter((d) => d.severity === "warning").length;

  function handleSelectMcu(partId: number) {
    const targetFile = graph?.sourceFiles.find((f) => f.partId === partId);
    if (targetFile) {
      selectSourceFile(targetFile.id);
    }
  }

  function handleCreateFile() {
    if (!activeMcu) return;
    const name = newFileName.trim();
    if (!name) return;
    addSourceFile(
      activeMcu.id,
      name,
      name.endsWith(".h")
        ? `#pragma once\n\n// Helpers for ${activeMcu.label}\n`
        : `#include <Arduino.h>\n\n`
    );
    setNewFilePrompt(false);
    setNewFileName("helpers.h");
  }

  if (!activeMcu) {
    return (
      <div
        className="flex h-full flex-col items-center justify-center rounded-2xl border p-8 text-center"
        style={{ backgroundColor: "var(--surface)", borderColor: "var(--border)" }}
      >
        <Cpu className="h-9 w-9" style={{ color: "var(--text-muted)" }} />
        <p className="mt-3 text-sm font-semibold">No microcontroller in circuit yet</p>
        <p className="mt-1 max-w-sm text-xs" style={{ color: "var(--text-muted)" }}>
          Add an <strong>Arduino Uno (Rev3)</strong> or <strong>ESP32 DevKitC</strong> from the
          Components palette to program it with Blockly blocks or C++.
        </p>
      </div>
    );
  }

  return (
    <div
      className="flex h-full flex-col overflow-hidden rounded-2xl border"
      style={{ backgroundColor: "var(--surface)", borderColor: "var(--border)" }}
    >
      {/* Top IDE Bar: MCU Target, Mode Switcher (Blocks | Split | Code), Diagnostics */}
      <div
        className="flex flex-wrap items-center justify-between gap-2 border-b px-3 py-2"
        style={{ borderColor: "var(--border)", backgroundColor: "var(--surface-muted)" }}
      >
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5 text-xs font-semibold">
            <Cpu className="h-3.5 w-3.5" style={{ color: "var(--accent)" }} />
            {mcuParts.length > 1 ? (
              <select
                value={activeMcu.id}
                onChange={(e) => handleSelectMcu(Number(e.target.value))}
                aria-label="Target microcontroller"
                className="rounded-md border px-2 py-1 text-xs font-semibold"
                style={{
                  backgroundColor: "var(--surface)",
                  borderColor: "var(--border)",
                }}
              >
                {mcuParts.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.label} ({m.type === "esp32_devkit" ? "ESP32" : "Arduino Uno"})
                  </option>
                ))}
              </select>
            ) : (
              <span>
                {activeMcu.label} · {activeMcu.type === "esp32_devkit" ? "ESP32" : "Arduino Uno"}
              </span>
            )}
          </div>

          <div
            className="inline-flex rounded-lg border p-0.5"
            style={{ borderColor: "var(--border)", backgroundColor: "var(--surface)" }}
            role="group"
            aria-label="IDE Mode"
          >
            {(
              [
                { id: "blocks", label: "Blocks", icon: Blocks },
                { id: "split", label: "Split", icon: Columns2 },
                { id: "code", label: "C++", icon: Code2 },
              ] as const
            ).map((item) => {
              const Icon = item.icon;
              const active = ideMode === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setIdeMode(item.id as IdeMode)}
                  className="inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-semibold cursor-pointer"
                  style={{
                    backgroundColor: active ? "var(--accent)" : "transparent",
                    color: active ? "#fff" : "var(--text-muted)",
                  }}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {item.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Pre-flight Diagnostics Pill */}
        <div className="flex items-center gap-2 text-xs">
          {errorCount === 0 && warnCount === 0 ? (
            <span className="inline-flex items-center gap-1 rounded-md bg-emerald-500/15 px-2 py-0.5 font-medium text-emerald-600 dark:text-emerald-400">
              <CheckCircle2 className="h-3.5 w-3.5" />
              Ready to simulate
            </span>
          ) : (
            <span
              title={diagnostics.map((d) => `L${d.line}: ${d.message}`).join("\n")}
              className="inline-flex items-center gap-1 rounded-md bg-amber-500/15 px-2 py-0.5 font-medium text-amber-600 dark:text-amber-400"
            >
              <AlertTriangle className="h-3.5 w-3.5" />
              {errorCount > 0 ? `${errorCount} error` : `${warnCount} warning`}
            </span>
          )}
        </div>
      </div>

      {/* Multi-file tabs when editing raw C++ */}
      {ideMode === "code" ? (
        <div
          className="flex flex-wrap items-center gap-1.5 border-b px-3 py-1.5 text-xs"
          style={{ borderColor: "var(--border)" }}
        >
          {(graph?.sourceFiles ?? [])
            .filter((f) => f.partId === activeMcu.id || f.partId === 0)
            .map((file) => {
              const isCurr = activeSourceFile?.id === file.id;
              return (
                <button
                  key={file.id}
                  type="button"
                  onClick={() => selectSourceFile(file.id)}
                  className="rounded-md border px-2.5 py-1 font-mono text-[11px] font-semibold cursor-pointer"
                  style={{
                    borderColor: isCurr ? "var(--accent)" : "var(--border)",
                    backgroundColor: isCurr ? "var(--accent-soft)" : "var(--surface-muted)",
                  }}
                >
                  {file.path}
                </button>
              );
            })}

          {newFilePrompt ? (
            <div className="flex items-center gap-1">
              <input
                type="text"
                value={newFileName}
                onChange={(e) => setNewFileName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") handleCreateFile();
                  if (e.key === "Escape") setNewFilePrompt(false);
                }}
                placeholder="helpers.h"
                className="w-28 rounded border px-1.5 py-0.5 font-mono text-[11px]"
                style={{ borderColor: "var(--border)", backgroundColor: "var(--surface-muted)" }}
                autoFocus
              />
              <button
                type="button"
                onClick={handleCreateFile}
                className="rounded bg-sky-600 px-2 py-0.5 text-[11px] font-semibold text-white cursor-pointer"
              >
                Add
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setNewFilePrompt(true)}
              className="inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] cursor-pointer"
              style={{ borderColor: "var(--border)", color: "var(--text-muted)" }}
            >
              <FilePlus2 className="h-3 w-3" />
              New file
            </button>
          )}
        </div>
      ) : null}

      {/* Main Workspace Area */}
      <div className="min-h-0 flex-1">
        {ideMode === "blocks" ? (
          <BlocklyWorkspace mcuPartId={activeMcu.id} boardType={activeMcu.type} />
        ) : ideMode === "code" ? (
          <MonacoCodeEditor
            value={activeSourceFile?.content ?? activeCode}
            diagnostics={diagnostics}
            pinHints={pinHints}
            onChange={(nextCode) => {
              if (activeSourceFile) {
                updateSourceFileContent(activeSourceFile.id, nextCode);
              }
            }}
          />
        ) : (
          <div className="grid h-full min-h-[380px] grid-cols-1 lg:grid-cols-[1.15fr_0.85fr]">
            <div className="min-h-[320px] border-b lg:border-b-0 lg:border-r" style={{ borderColor: "var(--border)" }}>
              <BlocklyWorkspace mcuPartId={activeMcu.id} boardType={activeMcu.type} />
            </div>
            <div className="flex min-h-[320px] flex-col">
              <div
                className="flex items-center justify-between border-b px-3 py-1.5 text-[11px]"
                style={{ borderColor: "var(--border)", backgroundColor: "var(--surface-muted)", color: "var(--text-muted)" }}
              >
                <span className="font-mono font-semibold">Live Generated C++ (Read-Only)</span>
                <button
                  type="button"
                  onClick={() => setIdeMode("code")}
                  className="font-semibold hover:underline cursor-pointer"
                  style={{ color: "var(--accent)" }}
                >
                  Edit in C++ mode →
                </button>
              </div>
              <div className="min-h-0 flex-1">
                <MonacoCodeEditor
                  value={activeCode}
                  readOnly
                  diagnostics={diagnostics}
                  pinHints={pinHints}
                />
              </div>
            </div>
          </div>
        )}
      </div>

      {diagnostics.length > 0 ? (
        <div
          className="max-h-20 overflow-y-auto border-t px-3 py-1.5 font-mono text-[11px]"
          style={{ borderColor: "var(--border)", backgroundColor: "var(--surface-muted)" }}
        >
          {diagnostics.map((d, i) => (
            <div
              key={i}
              className={d.severity === "error" ? "text-red-500" : "text-amber-600 dark:text-amber-400"}
            >
              [{d.severity.toUpperCase()} L{d.line}:{d.column}] {d.message}
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}
