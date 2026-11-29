import { createStore, useStore } from "zustand";
import { dezToCircuitGraph } from "@/lib/circuit/dezConverter";
import { solveCircuitNets } from "@/lib/circuit/netlist";
import { getPartWorldPins } from "@/lib/circuit/pinGeometry";
import { computePartBoxes, createWireRouter } from "@/lib/circuit/wireRouter";
import type { CircuitGraph, NetlistSolveResult, StudioViewMode } from "@/lib/circuit/types";
import { getComponentManifest, resolveEffectivePartDef } from "@/lib/components/registry";
import { manifestToDezPartDef } from "@/lib/components/types";
import { BrowserSimulationSession } from "@/lib/sim/simulationEngine";
import { EMPTY_SIM_SNAPSHOT, type SimulationSnapshot } from "@/lib/sim/types";
import type { DezDocument, DezPartDef, DezPartInst, DezPoint, DezView, DezWire } from "@/types/dez";

export type SimulationRunState = "idle" | "running" | "paused";
export type EditorToolMode = "select" | "wire";
export type IdeMode = "blocks" | "split" | "code";

export interface BlockWorkspaceEntry {
  partId: number;
  stateJson: Record<string, unknown>;
  generatedCpp: string;
}

export interface HoveredPinRef {
  partId: number;
  pinId: string;
}

export interface AddWireInput {
  view?: DezView;
  points: DezPoint[];
  from?: { part: number; pin: string };
  to?: { part: number; pin: string };
  color?: string;
}

export type StudioWorkspaceLayout = "circuit" | "split" | "ide";

export interface StudioState {
  activeProjectId: string | null;
  graph: CircuitGraph | null;
  netlist: NetlistSolveResult;
  activeView: StudioViewMode;
  toolMode: EditorToolMode;
  wireColor: string;
  selectedPartId: number | null;
  selectedWireId: number | null;
  hoveredPin: HoveredPinRef | null;
  highlightedNetId: string | null;
  activeSourceFileId: string | null;
  ideMode: IdeMode;
  workspaceLayout: StudioWorkspaceLayout;
  blockWorkspaces: Record<number, BlockWorkspaceEntry>;
  simulationState: SimulationRunState;
  simSnapshot: SimulationSnapshot;
  pressedPartIds: number[];
  dirty: boolean;
  undoStack: CircuitGraph[];
  redoStack: CircuitGraph[];

  loadDezDocument: (doc: DezDocument, projectId?: string | null) => void;
  loadGraph: (graph: CircuitGraph, projectId?: string | null) => void;
  newBlankDesign: () => void;
  setActiveView: (view: StudioViewMode) => void;
  setToolMode: (tool: EditorToolMode) => void;
  setWireColor: (color: string) => void;
  selectPart: (partId: number | null) => void;
  selectWire: (wireId: number | null) => void;
  hoverPin: (pin: HoveredPinRef | null) => void;
  highlightNet: (netId: string | null) => void;
  selectSourceFile: (fileId: string | null) => void;
  updateSourceFileContent: (fileId: string, content: string) => void;
  addSourceFile: (partId: number, fileName: string, initialContent?: string) => string | null;
  setIdeMode: (mode: IdeMode) => void;
  setWorkspaceLayout: (layout: StudioWorkspaceLayout) => void;
  updateBlockWorkspace: (partId: number, stateJson: Record<string, unknown>, generatedCpp: string, syncToSource?: boolean) => void;
  hydrateBlockPayload: (rawPayload: string | null) => void;
  serializeBlockPayload: () => string | null;
  setSimulationState: (state: SimulationRunState) => void;
  startSimulation: () => void;
  stopSimulation: () => void;
  tickSimulation: (dtMs: number) => void;
  togglePressedPart: (partId: number) => void;
  sendSerialInput: (partId: number | null, text: string) => void;

  // Interactive 2D editing mutations (with undo/redo + live netlist recompute)
  addPart: (type: string, at: DezPoint, props?: Record<string, string>) => number | null;
  movePart: (partId: number, view: DezView, at: DezPoint) => void;
  rotatePart: (partId: number, view: DezView) => void;
  updatePartProp: (partId: number, key: string, value: string) => void;
  updatePartLabel: (partId: number, label: string) => void;
  deletePart: (partId: number) => void;
  addWire: (wire: AddWireInput) => number | null;
  updateWirePoints: (wireId: number, points: DezPoint[]) => void;
  neatWiring: () => void;
  deleteWire: (wireId: number) => void;
  undo: () => void;
  redo: () => void;

  markClean: () => void;
  reset: () => void;
}

const EMPTY_NETLIST: NetlistSolveResult = {
  nets: [],
  pinToNetId: {},
  wireToNetId: {},
};

const MAX_HISTORY = 40;

function nextPartLabel(parts: readonly DezPartInst[], prefix: string): string {
  let maxN = 0;
  for (const part of parts) {
    if (part.label.startsWith(prefix)) {
      const n = Number.parseInt(part.label.slice(prefix.length), 10);
      if (Number.isFinite(n) && n > maxN) {
        maxN = n;
      }
    }
  }
  return `${prefix}${maxN + 1}`;
}

function enrichLibraryForGraph(graph: CircuitGraph): CircuitGraph {
  const nextLibrary = { ...graph.library };
  for (const part of graph.parts) {
    const resolved = resolveEffectivePartDef(part.type, nextLibrary);
    if (resolved) {
      nextLibrary[part.type] = resolved;
    }
  }
  return { ...graph, library: nextLibrary };
}

function makeBlankGraph(): CircuitGraph {
  const bbManifest = getComponentManifest("breadboard");
  const bbPart: DezPartInst = {
    id: 1,
    type: "breadboard",
    label: "BB1",
    props: { size: "half+" },
    views: { breadboard: { at: [200, 200] } },
  };
  const library: Record<string, DezPartDef> = bbManifest
    ? { breadboard: manifestToDezPartDef(bbManifest) }
    : {};
  return {
    format: "seko-circuit-graph",
    version: 1,
    title: "Untitled Seko Circuit",
    notes: "",
    nextId: 2,
    parts: [bbPart],
    wires: [],
    library,
    sourceFiles: [],
    legacyMeta: { app: "Seko Labs Circuit Studio" },
  };
}

export function createStudioStore() {
  const simSession = new BrowserSimulationSession();

  const commitGraph = (
    set: (partial: Partial<StudioState>) => void,
    get: () => StudioState,
    nextGraph: CircuitGraph,
    extra?: Partial<StudioState>
  ) => {
    const prev = get().graph;
    const enriched = enrichLibraryForGraph(nextGraph);
    const netlist = solveCircuitNets(enriched);
    const undoStack = prev ? [...get().undoStack.slice(-(MAX_HISTORY - 1)), prev] : get().undoStack;
    set({
      graph: enriched,
      netlist,
      dirty: true,
      undoStack,
      redoStack: [],
      ...extra,
    });
  };

  return createStore<StudioState>((set, get) => ({
    activeProjectId: null,
    graph: null,
    netlist: EMPTY_NETLIST,
    activeView: "breadboard",
    toolMode: "select",
    wireColor: "#28aa50",
    selectedPartId: null,
    selectedWireId: null,
    hoveredPin: null,
    highlightedNetId: null,
    activeSourceFileId: null,
    ideMode: "split",
    workspaceLayout: "circuit",
    blockWorkspaces: {},
    simulationState: "idle",
    simSnapshot: EMPTY_SIM_SNAPSHOT,
    pressedPartIds: [],
    dirty: false,
    undoStack: [],
    redoStack: [],

    loadDezDocument: (doc, projectId = null) => {
      const graph = dezToCircuitGraph(doc);
      get().loadGraph(graph, projectId);
    },

    loadGraph: (graph, projectId = null) => {
      simSession.reset();
      const enriched = enrichLibraryForGraph(graph);
      const netlist = solveCircuitNets(enriched);
      set({
        activeProjectId: projectId,
        graph: enriched,
        netlist,
        selectedPartId: null,
        selectedWireId: null,
        hoveredPin: null,
        highlightedNetId: null,
        activeSourceFileId: enriched.sourceFiles[0]?.id ?? null,
        ideMode: "split",
        blockWorkspaces: {},
        simulationState: "idle",
        simSnapshot: EMPTY_SIM_SNAPSHOT,
        pressedPartIds: [],
        dirty: false,
        undoStack: [],
        redoStack: [],
      });
    },

    newBlankDesign: () => {
      get().loadGraph(makeBlankGraph(), null);
    },

    setActiveView: (activeView) => set({ activeView }),
    setToolMode: (toolMode) => set({ toolMode }),
    setWireColor: (wireColor) => set({ wireColor }),
    selectPart: (selectedPartId) => set({ selectedPartId, selectedWireId: null }),
    selectWire: (selectedWireId) => set({ selectedWireId, selectedPartId: null }),

    hoverPin: (hoveredPin) => {
      if (!hoveredPin) {
        set({ hoveredPin: null, highlightedNetId: null });
        return;
      }
      const key = `${hoveredPin.partId}:${hoveredPin.pinId}`;
      const highlightedNetId = get().netlist.pinToNetId[key] ?? null;
      set({ hoveredPin, highlightedNetId });
    },

    highlightNet: (highlightedNetId) => set({ highlightedNetId }),
    selectSourceFile: (activeSourceFileId) => set({ activeSourceFileId }),

    updateSourceFileContent: (fileId, content) => {
      const graph = get().graph;
      if (!graph) return;
      const sourceFiles = graph.sourceFiles.map((file) =>
        file.id === fileId ? { ...file, content } : file
      );
      set({
        graph: { ...graph, sourceFiles },
        dirty: true,
      });
    },

    addSourceFile: (partId, fileName, initialContent = "") => {
      const graph = get().graph;
      if (!graph) return null;
      const cleanName = fileName.trim().replace(/[^a-z0-9._-]+/gi, "_");
      if (!cleanName) return null;
      const ext = cleanName.endsWith(".h") ? "h" : cleanName.endsWith(".cpp") ? "cpp" : "ino";
      const existing = graph.sourceFiles.find((f) => f.path === cleanName);
      if (existing) {
        set({ activeSourceFileId: existing.id });
        return existing.id;
      }
      const id = `src-${partId}-${Date.now()}`;
      const entry = {
        id,
        partId,
        path: cleanName,
        language: ext as "h" | "cpp" | "ino",
        content: initialContent,
      };
      set({
        graph: { ...graph, sourceFiles: [...graph.sourceFiles, entry] },
        activeSourceFileId: id,
        dirty: true,
      });
      return id;
    },

    setIdeMode: (ideMode) => set({ ideMode }),
    setWorkspaceLayout: (workspaceLayout) => set({ workspaceLayout }),

    updateBlockWorkspace: (partId, stateJson, generatedCpp, syncToSource = true) => {
      const curr = get().blockWorkspaces;
      const nextWorkspaces: Record<number, BlockWorkspaceEntry> = {
        ...curr,
        [partId]: { partId, stateJson, generatedCpp },
      };

      const graph = get().graph;
      if (syncToSource && graph && generatedCpp.trim().length > 0) {
        const hasMainFile = graph.sourceFiles.some(
          (f) => f.partId === partId && (f.language === "ino" || f.language === "cpp")
        );
        const sourceFiles = hasMainFile
          ? graph.sourceFiles.map((f) =>
              f.partId === partId && (f.language === "ino" || f.language === "cpp")
                ? { ...f, content: generatedCpp }
                : f
            )
          : [
              ...graph.sourceFiles,
              {
                id: `src-${partId}`,
                partId,
                path: `MCU_${partId}.ino`,
                language: "ino" as const,
                content: generatedCpp,
              },
            ];
        set({
          blockWorkspaces: nextWorkspaces,
          graph: { ...graph, sourceFiles },
          dirty: true,
        });
      } else {
        set({ blockWorkspaces: nextWorkspaces, dirty: true });
      }
    },

    hydrateBlockPayload: (rawPayload) => {
      if (!rawPayload) {
        set({ blockWorkspaces: {} });
        return;
      }
      try {
        const parsed = JSON.parse(rawPayload) as {
          ideMode?: IdeMode;
          blockWorkspaces?: Record<number, BlockWorkspaceEntry>;
        };
        if (parsed && typeof parsed === "object" && parsed.blockWorkspaces) {
          set({
            ideMode: parsed.ideMode ?? "split",
            blockWorkspaces: parsed.blockWorkspaces,
          });
        }
      } catch {
        // Legacy raw XML string: ignore safely
      }
    },

    serializeBlockPayload: () => {
      const { ideMode, blockWorkspaces } = get();
      if (Object.keys(blockWorkspaces).length === 0) return null;
      return JSON.stringify({ version: 1, ideMode, blockWorkspaces });
    },

    setSimulationState: (simulationState) => set({ simulationState }),

    startSimulation: () => {
      const { graph, netlist, pressedPartIds } = get();
      simSession.reset();
      if (!graph) {
        set({ simulationState: "running", simSnapshot: { ...EMPTY_SIM_SNAPSHOT, running: true } });
        return;
      }
      const initial = simSession.step(graph, netlist, 20, new Set(pressedPartIds));
      set({ simulationState: "running", simSnapshot: initial });
    },

    stopSimulation: () => {
      simSession.reset();
      set({ simulationState: "idle", simSnapshot: EMPTY_SIM_SNAPSHOT, pressedPartIds: [] });
    },

    tickSimulation: (dtMs) => {
      const { simulationState, graph, netlist, pressedPartIds } = get();
      if (simulationState !== "running" || !graph) return;
      const snapshot = simSession.step(graph, netlist, dtMs, new Set(pressedPartIds));
      set({ simSnapshot: snapshot });
    },

    togglePressedPart: (partId) => {
      const curr = get().pressedPartIds;
      const next = curr.includes(partId)
        ? curr.filter((id) => id !== partId)
        : [...curr, partId];
      set({ pressedPartIds: next });
      if (get().simulationState === "running") {
        get().tickSimulation(1);
      }
    },

    sendSerialInput: (partId, text) => {
      simSession.sendSerialInput(partId, text);
      if (get().simulationState === "running") {
        get().tickSimulation(5);
      }
    },

    addPart: (type, at, props) => {
      const curr = get().graph;
      if (!curr) return null;
      const manifest = getComponentManifest(type);
      const existingDef = curr.library[type];
      const prefix = manifest?.labelPrefix ?? existingDef?.labelPrefix ?? "U";
      const id = curr.nextId;
      const snapped: DezPoint = [Math.round(at[0] / 100) * 100, Math.round(at[1] / 100) * 100];
      const newPart: DezPartInst = {
        id,
        type,
        label: nextPartLabel(curr.parts, prefix),
        props: { ...(manifest?.properties ?? {}), ...(props ?? {}) },
        views: {
          breadboard: { at: snapped },
          ...(manifest?.isBreadboard ? {} : { schematic: { at: snapped } }),
        },
        ...(type === "arduino_uno" ||
        type === "arduino_nano" ||
        type === "esp32_devkit" ||
        type === "esp8266_nodemcu"
          ? {
              code: `// ${manifest?.name ?? type} Sketch\nvoid setup() {\n  pinMode(LED_BUILTIN, OUTPUT);\n}\n\nvoid loop() {\n  digitalWrite(LED_BUILTIN, HIGH);\n  delay(500);\n  digitalWrite(LED_BUILTIN, LOW);\n  delay(500);\n}\n`,
            }
          : {}),
      };

      const nextLibrary = { ...curr.library };
      if (!nextLibrary[type] && manifest) {
        nextLibrary[type] = manifestToDezPartDef(manifest);
      }

      const nextParts = manifest?.isBreadboard ? [newPart, ...curr.parts] : [...curr.parts, newPart];
      const nextSourceFiles =
        newPart.code !== undefined
          ? [
              ...curr.sourceFiles,
              {
                id: `src-${id}`,
                partId: id,
                path: `${newPart.label}.ino`,
                language: "ino" as const,
                content: newPart.code,
              },
            ]
          : curr.sourceFiles;

      commitGraph(
        set,
        get,
        {
          ...curr,
          nextId: id + 1,
          parts: nextParts,
          library: nextLibrary,
          sourceFiles: nextSourceFiles,
        },
        { selectedPartId: id, selectedWireId: null }
      );
      return id;
    },

    movePart: (partId, view, at) => {
      const curr = get().graph;
      if (!curr) return;
      const snapped: DezPoint = [Math.round(at[0] / 100) * 100, Math.round(at[1] / 100) * 100];
      const parts = curr.parts.map((part) => {
        if (part.id !== partId) return part;
        const prevView = part.views[view];
        return {
          ...part,
          views: {
            ...part.views,
            [view]: { ...prevView, at: snapped },
          },
        };
      });
      commitGraph(set, get, { ...curr, parts });
    },

    rotatePart: (partId, view) => {
      const curr = get().graph;
      if (!curr) return;
      const parts = curr.parts.map((part) => {
        if (part.id !== partId) return part;
        const prev = part.views[view];
        if (!prev) return part;
        const nextRot = ((prev.rot ?? 0) + 90) % 360;
        return {
          ...part,
          views: {
            ...part.views,
            [view]: { ...prev, rot: nextRot },
          },
        };
      });
      commitGraph(set, get, { ...curr, parts });
    },

    updatePartProp: (partId, key, value) => {
      const curr = get().graph;
      if (!curr) return;
      const parts = curr.parts.map((part) =>
        part.id === partId
          ? { ...part, props: { ...(part.props ?? {}), [key]: value } }
          : part
      );
      commitGraph(set, get, { ...curr, parts });
    },

    updatePartLabel: (partId, label) => {
      const curr = get().graph;
      if (!curr) return;
      const parts = curr.parts.map((part) => (part.id === partId ? { ...part, label } : part));
      commitGraph(set, get, { ...curr, parts });
    },

    deletePart: (partId) => {
      const curr = get().graph;
      if (!curr) return;
      const parts = curr.parts.filter((p) => p.id !== partId);
      const wires = curr.wires.filter((w) => w.from?.part !== partId && w.to?.part !== partId);
      const sourceFiles = curr.sourceFiles.filter((f) => f.partId !== partId);
      commitGraph(
        set,
        get,
        { ...curr, parts, wires, sourceFiles },
        { selectedPartId: null }
      );
    },

    addWire: (input) => {
      const curr = get().graph;
      if (!curr || input.points.length < 2) return null;
      const id = curr.nextId;
      const newWire: DezWire = {
        id,
        view: input.view ?? "breadboard",
        points: input.points,
        ...(input.from ? { from: input.from } : {}),
        ...(input.to ? { to: input.to } : {}),
        color: input.color ?? get().wireColor,
      };
      commitGraph(
        set,
        get,
        {
          ...curr,
          nextId: id + 1,
          wires: [...curr.wires, newWire],
        },
        { selectedWireId: id, selectedPartId: null }
      );
      return id;
    },

    updateWirePoints: (wireId, points) => {
      const curr = get().graph;
      if (!curr || points.length < 2) return;
      const wires = curr.wires.map((w) =>
        w.id === wireId ? { ...w, points } : w
      );
      commitGraph(set, get, { ...curr, wires }, { selectedWireId: wireId });
    },

    neatWiring: () => {
      const curr = get().graph;
      if (!curr || curr.wires.length === 0) return;

      const pinMap = new Map<string, DezPoint>();
      for (const part of curr.parts) {
        const def = resolveEffectivePartDef(part.type, curr.library);
        for (const wp of getPartWorldPins(part, def, "breadboard")) {
          pinMap.set(`${wp.partId}:${wp.pinId}`, wp.point);
        }
      }

      const layout = computePartBoxes(
        curr.parts.map((p) => ({
          id: p.id,
          type: p.type,
          at: p.views.breadboard?.at ?? [0, 0],
        }))
      );
      const route = createWireRouter(layout);

      let laneIdx = 0;

      const wires = curr.wires.map((wire) => {
        if (wire.view !== "breadboard") return wire;
        const p1 =
          (wire.from ? pinMap.get(`${wire.from.part}:${wire.from.pin}`) : undefined) ??
          wire.points[0];
        const p2 =
          (wire.to ? pinMap.get(`${wire.to.part}:${wire.to.pin}`) : undefined) ??
          wire.points[wire.points.length - 1];
        if (!p1 || !p2) return wire;

        const endPartIds = [wire.from?.part, wire.to?.part].filter((x): x is number => x !== undefined);
        const nextPts = route(p1, p2, laneIdx++, wire.color, endPartIds);
        return { ...wire, points: nextPts };
      });

      commitGraph(set, get, { ...curr, wires });
    },

    deleteWire: (wireId) => {
      const curr = get().graph;
      if (!curr) return;
      const wires = curr.wires.filter((w) => w.id !== wireId);
      commitGraph(set, get, { ...curr, wires }, { selectedWireId: null });
    },

    undo: () => {
      const { undoStack, redoStack, graph } = get();
      const prev = undoStack[undoStack.length - 1];
      if (!prev) return;
      const nextUndo = undoStack.slice(0, -1);
      const nextRedo = graph ? [graph, ...redoStack.slice(0, MAX_HISTORY - 1)] : redoStack;
      const netlist = solveCircuitNets(prev);
      set({
        graph: prev,
        netlist,
        undoStack: nextUndo,
        redoStack: nextRedo,
        dirty: true,
      });
    },

    redo: () => {
      const { undoStack, redoStack, graph } = get();
      const next = redoStack[0];
      if (!next) return;
      const nextRedo = redoStack.slice(1);
      const nextUndo = graph ? [...undoStack.slice(-(MAX_HISTORY - 1)), graph] : undoStack;
      const netlist = solveCircuitNets(next);
      set({
        graph: next,
        netlist,
        undoStack: nextUndo,
        redoStack: nextRedo,
        dirty: true,
      });
    },

    markClean: () => set({ dirty: false }),

    reset: () => {
      simSession.reset();
      set({
        activeProjectId: null,
        graph: null,
        netlist: EMPTY_NETLIST,
        activeView: "breadboard",
        toolMode: "select",
        wireColor: "#28aa50",
        selectedPartId: null,
        selectedWireId: null,
        hoveredPin: null,
        highlightedNetId: null,
        activeSourceFileId: null,
        ideMode: "split",
        workspaceLayout: "circuit",
        blockWorkspaces: {},
        simulationState: "idle",
        simSnapshot: EMPTY_SIM_SNAPSHOT,
        pressedPartIds: [],
        dirty: false,
        undoStack: [],
        redoStack: [],
      });
    },
  }));
}

export const studioStore = createStudioStore();

export function useStudioStore<T>(selector: (state: StudioState) => T): T {
  return useStore(studioStore, selector);
}
