import { getBoardProfile } from "./boardProfiles";

export type DiagnosticSeverity = "error" | "warning" | "info";

/**
 * Unified diagnostic schema shared by local pre-flight checks (Sprint 3A)
 * and future `arduino-cli` JSON compiler output (Phase 7).
 */
export interface IdeDiagnostic {
  line: number;
  column: number;
  endColumn?: number;
  severity: DiagnosticSeverity;
  message: string;
  source: "seko-preflight" | "arduino-cli";
}

/**
 * Runs fast offline static checks on Arduino/ESP32 `.ino` sketches without requiring
 * a backend compiler.
 */
export function analyzeArduinoSketch(code: string, boardType?: string): IdeDiagnostic[] {
  const diagnostics: IdeDiagnostic[] = [];
  const profile = getBoardProfile(boardType);
  const lines = code.split(/\r?\n/);

  // 1. Verify setup() & loop() lifecycle entrypoints
  const stripped = code
    .replace(/\/\/[^\n]*/g, "")
    .replace(/\/\*[\s\S]*?\*\//g, "");

  if (!/\bvoid\s+setup\s*\(/.test(stripped)) {
    diagnostics.push({
      line: 1,
      column: 1,
      severity: "error",
      message: "Missing required `void setup()` function.",
      source: "seko-preflight",
    });
  }

  if (!/\bvoid\s+loop\s*\(/.test(stripped)) {
    diagnostics.push({
      line: 1,
      column: 1,
      severity: "error",
      message: "Missing required `void loop()` function.",
      source: "seko-preflight",
    });
  }

  // 2. Check balanced braces `{ }`
  let braceDepth = 0;
  let lastOpenLine = 1;
  lines.forEach((rawLine, idx) => {
    const lineNo = idx + 1;
    const clean = rawLine.replace(/\/\/.*$/, "").replace(/"(?:\\.|[^"\\])*"/g, "\"\"");
    for (let c = 0; c < clean.length; c++) {
      const ch = clean[c];
      if (ch === "{") {
        braceDepth++;
        lastOpenLine = lineNo;
      } else if (ch === "}") {
        braceDepth--;
        if (braceDepth < 0) {
          diagnostics.push({
            line: lineNo,
            column: c + 1,
            severity: "error",
            message: "Unexpected closing brace `}` without matching `{`.",
            source: "seko-preflight",
          });
          braceDepth = 0;
        }
      }
    }

    // 3. Warn if analogWrite() is called on a non-PWM Uno pin
    if (profile.boardType === "arduino_uno") {
      const awMatch = /\banalogWrite\s*\(\s*([0-9]+)\s*,/.exec(clean);
      if (awMatch && awMatch[1]) {
        const pinToken = awMatch[1];
        const pinInfo = profile.pins.find((p) => p.cppToken === pinToken);
        if (pinInfo && !pinInfo.supportsPwm) {
          diagnostics.push({
            line: lineNo,
            column: awMatch.index + 1,
            severity: "warning",
            message: `Pin ${pinToken} on Arduino Uno does not support hardware PWM (~3, ~5, ~6, ~9, ~10, ~11).`,
            source: "seko-preflight",
          });
        }
      }
    }
  });

  if (braceDepth > 0) {
    diagnostics.push({
      line: lastOpenLine,
      column: 1,
      severity: "error",
      message: "Unclosed `{` brace — missing matching `}`.",
      source: "seko-preflight",
    });
  }

  return diagnostics;
}
