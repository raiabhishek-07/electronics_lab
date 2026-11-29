"use client";

import * as Blockly from "blockly/core";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  ensureArduinoBlocksRegistered,
  setBlocklyPinOptionsResolver,
} from "@/lib/ide/blockly/blocks";
import { generateArduinoCppFromWorkspace } from "@/lib/ide/blockly/cppGenerator";
import {
  BLOCK_STARTER_TEMPLATES,
  type BlockStarterId,
} from "@/lib/ide/blockly/starterTemplates";
import { ARDUINO_BLOCKLY_TOOLBOX } from "@/lib/ide/blockly/toolbox";
import { getBoardPinHints, toBlocklyPinOptions } from "@/lib/ide/circuitPinHints";
import { useStudioStore } from "@/stores/useStudioStore";

interface BlocklyWorkspaceProps {
  mcuPartId: number;
  boardType: string;
}

/**
 * Interactive Google Blockly visual programming workspace bound to a specific
 * microcontroller in the active `CircuitGraph`. Generates live Arduino C++.
 */
export function BlocklyWorkspace({ mcuPartId, boardType }: BlocklyWorkspaceProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const workspaceRef = useRef<Blockly.WorkspaceSvg | null>(null);
  const hydratingRef = useRef(false);
  const [selectedTemplate, setSelectedTemplate] = useState<BlockStarterId>("blink");

  const graph = useStudioStore((s) => s.graph);
  const netlist = useStudioStore((s) => s.netlist);
  const savedEntry = useStudioStore((s) => s.blockWorkspaces[mcuPartId]);
  const updateBlockWorkspace = useStudioStore((s) => s.updateBlockWorkspace);

  const pinHints = useMemo(
    () => getBoardPinHints(graph, netlist, mcuPartId, boardType),
    [boardType, graph, mcuPartId, netlist]
  );

  // Keep dynamic dropdown menu connected to active breadboard/schematic wiring
  useEffect(() => {
    setBlocklyPinOptionsResolver((cap) => toBlocklyPinOptions(pinHints, cap));
  }, [pinHints]);

  // Inject Blockly workspace once per MCU selection
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    ensureArduinoBlocksRegistered();
    setBlocklyPinOptionsResolver((cap) => toBlocklyPinOptions(pinHints, cap));

    const workspace = Blockly.inject(el, {
      toolbox: ARDUINO_BLOCKLY_TOOLBOX,
      media: "/blockly-media/",
      grid: { spacing: 20, length: 3, colour: "#cbd5e1", snap: true },
      zoom: { controls: true, wheel: true, startScale: 0.82, maxScale: 1.8, minScale: 0.45 },
      trashcan: true,
      move: { scrollbars: true, drag: true, wheel: false },
    });
    workspaceRef.current = workspace;

    hydratingRef.current = true;
    try {
      const initialJson =
        savedEntry?.stateJson ?? BLOCK_STARTER_TEMPLATES[0]?.stateJson ?? null;
      if (initialJson) {
        Blockly.serialization.workspaces.load(initialJson, workspace);
      }
      const initialCpp = generateArduinoCppFromWorkspace(workspace);
      const stateJson = Blockly.serialization.workspaces.save(workspace);
      if (!savedEntry) {
        updateBlockWorkspace(mcuPartId, stateJson, initialCpp, false);
      }
    } finally {
      hydratingRef.current = false;
    }

    const listener = (event: Blockly.Events.Abstract) => {
      if (hydratingRef.current || event.isUiEvent) return;
      const stateJson = Blockly.serialization.workspaces.save(workspace);
      const cpp = generateArduinoCppFromWorkspace(workspace);
      updateBlockWorkspace(mcuPartId, stateJson, cpp, true);
    };
    workspace.addChangeListener(listener);

    const resizeObserver = new ResizeObserver(() => {
      Blockly.svgResize(workspace);
    });
    resizeObserver.observe(el);

    return () => {
      resizeObserver.disconnect();
      workspace.removeChangeListener(listener);
      workspace.dispose();
      workspaceRef.current = null;
    };
  }, [mcuPartId]); // eslint-disable-line react-hooks/exhaustive-deps

  function handleLoadTemplate(templateId: BlockStarterId) {
    setSelectedTemplate(templateId);
    const tpl = BLOCK_STARTER_TEMPLATES.find((t) => t.id === templateId);
    const ws = workspaceRef.current;
    if (!tpl || !ws) return;

    hydratingRef.current = true;
    try {
      ws.clear();
      Blockly.serialization.workspaces.load(tpl.stateJson, ws);
      const cpp = generateArduinoCppFromWorkspace(ws);
      const stateJson = Blockly.serialization.workspaces.save(ws);
      updateBlockWorkspace(mcuPartId, stateJson, cpp, true);
    } finally {
      hydratingRef.current = false;
    }
  }

  return (
    <div className="flex h-full flex-col overflow-hidden">
      <div
        className="flex flex-wrap items-center justify-between gap-2 border-b px-3 py-1.5 text-xs"
        style={{ borderColor: "var(--border)", backgroundColor: "var(--surface-muted)" }}
      >
        <span className="font-medium" style={{ color: "var(--text-muted)" }}>
          Drag hardware blocks to generate live Arduino C++
        </span>
        <div className="flex items-center gap-1.5">
          <label htmlFor="blockly-starter-select" className="text-[11px]" style={{ color: "var(--text-muted)" }}>
            Template:
          </label>
          <select
            id="blockly-starter-select"
            value={selectedTemplate}
            onChange={(e) => handleLoadTemplate(e.target.value as BlockStarterId)}
            className="rounded-md border px-2 py-0.5 text-xs font-medium"
            style={{
              backgroundColor: "var(--surface)",
              borderColor: "var(--border)",
              color: "var(--text)",
            }}
          >
            {BLOCK_STARTER_TEMPLATES.map((tpl) => (
              <option key={tpl.id} value={tpl.id}>
                {tpl.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div ref={containerRef} className="min-h-[380px] w-full flex-1 bg-white" />
    </div>
  );
}
