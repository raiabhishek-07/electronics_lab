import { z } from "zod";

// Disable Zod v4 JIT `new Function` compilation so strict production CSP never reports EvalError.
z.config({ jitless: true });

/**
 * Runtime Zod schemas and inferred TypeScript types for `.dez` project files
 * and `.dezpart` custom component definitions (format specification: engine/FILE_FORMAT.md).
 *
 * All schemas use `z.looseObject(...)` so unknown fields introduced by newer
 * engine versions are preserved rather than stripped or rejected.
 */

export const DEZ_FORMAT = "designElectronics" as const;
export const DEZ_PART_FORMAT = "designElectronics-part" as const;
export const DEZ_SUPPORTED_VERSION = 1;

/** Supported design views; coordinates are expressed in mils (1/1000 inch). */
export const dezViewSchema = z.enum(["breadboard", "schematic", "pcb"]);
export type DezView = z.infer<typeof dezViewSchema>;

/** 2D coordinate tuple `[x, y]` in mils. */
export const dezPointSchema = z.tuple([z.number(), z.number()]);
export type DezPoint = z.infer<typeof dezPointSchema>;

/** Per-view placement transform (`rot` in clockwise degrees, `flip` mirrors X). */
export const dezPlacementSchema = z.looseObject({
  at: dezPointSchema,
  rot: z.number().optional(),
  flip: z.boolean().optional(),
  hidden: z.boolean().optional(),
});

/** Single component instance placed inside a `.dez` project. */
export const dezPartInstSchema = z.looseObject({
  id: z.number().int(),
  type: z.string().min(1),
  label: z.string(),
  props: z.record(z.string(), z.string()).optional(),
  views: z.looseObject({
    breadboard: dezPlacementSchema.optional(),
    schematic: dezPlacementSchema.optional(),
    pcb: dezPlacementSchema.optional(),
  }),
  locked: z.boolean().optional(),
  code: z.string().optional(),
});

/** Pin endpoint reference attached to a wire or PCB trace. */
export const dezWireEndSchema = z.looseObject({
  part: z.number().int(),
  pin: z.string(),
});

/** Wire (breadboard/schematic) or copper trace (PCB). */
export const dezWireSchema = z.looseObject({
  id: z.number().int(),
  view: dezViewSchema,
  points: z.array(dezPointSchema).min(2),
  from: dezWireEndSchema.optional(),
  to: dezWireEndSchema.optional(),
  color: z.string().optional(),
  width: z.number().optional(),
  layer: z.enum(["top", "bottom"]).optional(),
  autorouted: z.boolean().optional(),
});

/** Sticky note annotation rendered on one canvas view. */
export const dezNoteSchema = z.looseObject({
  id: z.number().int(),
  view: dezViewSchema,
  at: dezPointSchema,
  size: dezPointSchema,
  text: z.string(),
});

/** PCB manufacturing design rules (trace width, clearance, via sizing in mils). */
export const dezRulesSchema = z.looseObject({
  traceWidth: z.number().optional(),
  clearance: z.number().optional(),
  viaPad: z.number().optional(),
  viaDrill: z.number().optional(),
});

/** Optional GitHub sync metadata stored inside a `.dez` file. */
export const dezGitLinkSchema = z.looseObject({
  repo: z.string(),
  path: z.string(),
  branch: z.string().optional(),
});

/** Single pin entry inside an embedded `.dez` part definition. */
export const dezPartPinSchema = z.looseObject({
  id: z.string(),
  name: z.string().optional(),
  breadboard: dezPointSchema.optional(),
  schematic: dezPointSchema.optional(),
  pcb: dezPointSchema.optional(),
  pad: z.number().optional(),
  drill: z.number().optional(),
});

/** Embedded 2D vector graphic primitive inside `.dez` part library definitions. */
export const dezGraphicPrimSchema = z.looseObject({
  k: z.string(),
  a: dezPointSchema.optional(),
  b: dezPointSchema.optional(),
  c: dezPointSchema.optional(),
  r: z.number().optional(),
  w: z.number().optional(),
  stroke: z.string().optional(),
  fill: z.string().optional(),
  pts: z.array(dezPointSchema).optional(),
  at: dezPointSchema.optional(),
  text: z.string().optional(),
  size: z.number().optional(),
  align: z.number().optional(),
  bold: z.boolean().optional(),
  tag: z.number().optional(),
});

/** Embedded part definition (self-contained so designs open offline). */
export const dezPartDefSchema = z.looseObject({
  type: z.string().min(1),
  title: z.string(),
  category: z.string().optional(),
  description: z.string().optional(),
  labelPrefix: z.string().optional(),
  views: z.array(dezViewSchema).optional(),
  isBreadboard: z.boolean().optional(),
  isBoard: z.boolean().optional(),
  netProp: z.string().optional(),
  properties: z.record(z.string(), z.string()).optional(),
  pins: z.array(dezPartPinSchema).optional(),
  buses: z.array(z.array(z.string())).optional(),
  graphics: z
    .looseObject({
      breadboard: z.array(dezGraphicPrimSchema).optional(),
      schematic: z.array(dezGraphicPrimSchema).optional(),
      pcb: z.array(dezGraphicPrimSchema).optional(),
    })
    .optional(),
  sim: z.string().optional(),
});

/** Top-level `.dez` project document schema. */
export const dezDocumentSchema = z.looseObject({
  format: z.literal(DEZ_FORMAT),
  version: z.number().int().min(1),
  app: z.string().optional(),
  uid: z.string().optional(),
  title: z.string().optional(),
  author: z.string().optional(),
  notes: z.string().optional(),
  saved: z.string().optional(),
  github: dezGitLinkSchema.optional(),
  rules: dezRulesSchema.optional(),
  nextId: z.number().int().optional(),
  parts: z.array(dezPartInstSchema),
  wires: z.array(dezWireSchema),
  notes_: z.array(dezNoteSchema).optional(),
  library: z.array(dezPartDefSchema).optional(),
});

/** Standalone `.dezpart` custom component file schema. */
export const dezPartFileSchema = z.looseObject({
  format: z.literal(DEZ_PART_FORMAT),
  version: z.number().int().min(1),
  part: dezPartDefSchema,
});

export type DezGraphicPrim = z.infer<typeof dezGraphicPrimSchema>;
export type DezPartInst = z.infer<typeof dezPartInstSchema>;
export type DezWire = z.infer<typeof dezWireSchema>;
export type DezNote = z.infer<typeof dezNoteSchema>;
export type DezPartDef = z.infer<typeof dezPartDefSchema>;
export type DezDocument = z.infer<typeof dezDocumentSchema>;
export type DezPartFile = z.infer<typeof dezPartFileSchema>;
