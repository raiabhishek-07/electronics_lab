"use client";

import Editor, { type OnMount } from "@monaco-editor/react";
import type * as monacoNs from "monaco-editor";
import { useEffect, useMemo, useRef } from "react";
import type { ResolvedBoardPinHint } from "@/lib/ide/circuitPinHints";
import type { IdeDiagnostic } from "@/lib/ide/diagnostics";
import { updateMonacoPinHints } from "@/lib/ide/monaco/arduinoLanguage";
import { ensureSelfHostedMonaco } from "@/lib/ide/monaco/monacoSetup";

interface MonacoCodeEditorProps {
  value: string;
  language?: "cpp" | "c";
  readOnly?: boolean;
  diagnostics?: readonly IdeDiagnostic[];
  pinHints?: readonly ResolvedBoardPinHint[];
  onChange?: (value: string) => void;
}

/**
 * Self-hosted Monaco C/C++ code editor (`monaco-editor` bundled locally with zero CDN calls).
 * Renders live Arduino/ESP32 completions and pre-flight / compiler diagnostic markers.
 */
export function MonacoCodeEditor({
  value,
  language = "cpp",
  readOnly = false,
  diagnostics = [],
  pinHints = [],
  onChange,
}: MonacoCodeEditorProps) {
  const monacoRef = useRef<typeof monacoNs | null>(null);
  const editorRef = useRef<monacoNs.editor.IStandaloneCodeEditor | null>(null);

  const readyMonaco = useMemo(() => {
    if (typeof window === "undefined") return null;
    return ensureSelfHostedMonaco();
  }, []);

  useEffect(() => {
    updateMonacoPinHints([...pinHints]);
  }, [pinHints]);

  // Sync diagnostics onto editor model markers
  useEffect(() => {
    const monaco = monacoRef.current ?? readyMonaco;
    const model = editorRef.current?.getModel();
    if (!monaco || !model) return;

    const markers: monacoNs.editor.IMarkerData[] = diagnostics.map((d) => ({
      startLineNumber: Math.max(1, d.line),
      startColumn: Math.max(1, d.column),
      endLineNumber: Math.max(1, d.line),
      endColumn: Math.max(2, d.endColumn ?? d.column + 24),
      message: d.message,
      severity:
        d.severity === "error"
          ? monaco.MarkerSeverity.Error
          : d.severity === "warning"
            ? monaco.MarkerSeverity.Warning
            : monaco.MarkerSeverity.Info,
      source: d.source,
    }));

    monaco.editor.setModelMarkers(model, "seko-ide", markers);
  }, [diagnostics, readyMonaco, value]);

  const handleMount: OnMount = (editor, monaco) => {
    editorRef.current = editor;
    monacoRef.current = monaco as unknown as typeof monacoNs;
  };

  return (
    <div className="h-full min-h-[380px] w-full overflow-hidden bg-[#1e1e1e]">
      <Editor
        height="100%"
        language={language}
        theme="vs-dark"
        value={value}
        onMount={handleMount}
        onChange={(nextVal) => onChange?.(nextVal ?? "")}
        options={{
          readOnly,
          minimap: { enabled: false },
          fontSize: 12.5,
          lineHeight: 20,
          tabSize: 2,
          automaticLayout: true,
          scrollBeyondLastLine: false,
          wordWrap: "off",
          padding: { top: 10, bottom: 10 },
          renderValidationDecorations: "on",
        }}
      />
    </div>
  );
}
