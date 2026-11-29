export interface ChapterCircuitPartSpec {
  readonly type: string;
  readonly label: string;
  readonly props?: Record<string, string>;
  readonly at: [number, number];
}

export interface ChapterCircuitWireSpec {
  /** 0-based index into `parts` */
  readonly fromPart: number;
  readonly fromPin: string;
  readonly toPart: number;
  readonly toPin: string;
  readonly color: string;
}

export interface ChapterCircuitSpec {
  readonly starterType?: string;
  readonly parts: readonly ChapterCircuitPartSpec[];
  readonly wires: readonly ChapterCircuitWireSpec[];
}
