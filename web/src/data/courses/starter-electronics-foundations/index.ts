import { MODULE_1_TO_3_CHAPTERS, MODULE_1_TO_3_SOLUTIONS } from "./module1-3";
import { MODULE_4_TO_6_CHAPTERS, MODULE_4_TO_6_SOLUTIONS } from "./module4-6";
import type { ChapterCircuitSpec } from "./types";

export const STARTER_ELECTRONICS_CHAPTERS = [
  ...MODULE_1_TO_3_CHAPTERS,
  ...MODULE_4_TO_6_CHAPTERS,
] as const;

export const STARTER_ELECTRONICS_SOLUTIONS: Record<string, ChapterCircuitSpec> = {
  ...MODULE_1_TO_3_SOLUTIONS,
  ...MODULE_4_TO_6_SOLUTIONS,
};

export type { ChapterCircuitSpec, ChapterCircuitPartSpec, ChapterCircuitWireSpec } from "./types";
