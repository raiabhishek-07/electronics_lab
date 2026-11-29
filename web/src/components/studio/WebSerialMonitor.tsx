"use client";

import { Cpu, FileUp, Plug, Send, Trash2, Unplug, UploadCloud, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { compileArduinoToHex } from "@/lib/usb/avrCompiler";
import { flashBinToEsp32 } from "@/lib/usb/esp32Flasher";
import { type FlashProgress, type FlashSerialPortLike, flashHexToArduinoUno } from "@/lib/usb/stk500Flasher";
import { useStudioStore } from "@/stores/useStudioStore";

interface SerialPortLike extends FlashSerialPortLike {
  open(options: { baudRate: number }): Promise<void>;
  close(): Promise<void>;
  readable: ReadableStream<Uint8Array> | null;
  writable: WritableStream<Uint8Array> | null;
}

interface NavigatorWithSerial {
  serial?: {
    requestPort(): Promise<SerialPortLike>;
  };
}

interface WebSerialMonitorProps {
  onClose: () => void;
}

/**
 * Browser-native USB Serial Monitor + STK500v1 Arduino Uno Flasher (`navigator.serial`).
 * Supports 100% client-side `.hex` flashing to ATmega328P Optiboot and optional local `arduino-cli` compilation.
 */
export function WebSerialMonitor({ onClose }: WebSerialMonitorProps) {
  const [tab, setTab] = useState<"upload" | "monitor">("upload");
  const [baudRate, setBaudRate] = useState<number>(115200);
  const [connected, setConnected] = useState<boolean>(false);
  const [log, setLog] = useState<string>("");
  const [txLine, setTxLine] = useState<string>("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [flashing, setFlashing] = useState<boolean>(false);
  const [flashProgress, setFlashProgress] = useState<FlashProgress | null>(null);
  const [baudMode, setBaudMode] = useState<"auto" | "115200" | "57600">("auto");
  const [flashLogs, setFlashLogs] = useState<string[]>([]);

  const graph = useStudioStore((s) => s.graph);
  const activeSourceFileId = useStudioStore((s) => s.activeSourceFileId);

  const portRef = useRef<SerialPortLike | null>(null);
  const readerRef = useRef<ReadableStreamDefaultReader<Uint8Array> | null>(null);
  const hexFileInputRef = useRef<HTMLInputElement | null>(null);

  const supported =
    typeof navigator !== "undefined" && Boolean((navigator as NavigatorWithSerial).serial);

  const activeSketch =
    graph?.sourceFiles.find((f) => f.id === activeSourceFileId) ??
    graph?.sourceFiles[0] ??
    null;

  async function disconnect() {
    try {
      await readerRef.current?.cancel();
      readerRef.current?.releaseLock();
    } catch {
      // Ignore stream teardown errors
    }
    readerRef.current = null;
    try {
      await portRef.current?.close();
    } catch {
      // Ignore port close errors
    }
    portRef.current = null;
    setConnected(false);
  }

  useEffect(() => {
    return () => {
      void disconnect();
    };
  }, []);

  async function connect() {
    setErrorMsg(null);
    const serial = (navigator as NavigatorWithSerial).serial;
    if (!serial) {
      setErrorMsg("WebSerial is only supported in Chrome, Edge, or Chromium-based browsers.");
      return;
    }

    try {
      const port = await serial.requestPort();
      await port.open({ baudRate });
      portRef.current = port;
      setConnected(true);

      const decoder = new TextDecoder();
      if (port.readable) {
        const reader = port.readable.getReader();
        readerRef.current = reader;
        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          if (value) {
            const text = decoder.decode(value, { stream: true });
            setLog((prev) => (prev + text).slice(-20000));
          }
        }
      }
    } catch (err) {
      if (err instanceof Error && err.name !== "NotFoundError") {
        setErrorMsg(err.message);
      }
      await disconnect();
    }
  }

  async function sendLine() {
    const port = portRef.current;
    if (!port?.writable || !txLine) return;
    const writer = port.writable.getWriter();
    try {
      await writer.write(new TextEncoder().encode(txLine + "\n"));
      setTxLine("");
    } finally {
      writer.releaseLock();
    }
  }

  async function flashHexText(hexText: string) {
    const serial = (navigator as NavigatorWithSerial).serial;
    if (!serial) {
      setErrorMsg("WebSerial is only supported in desktop Chrome or Edge.");
      return;
    }

    setErrorMsg(null);
    setFlashLogs([]);
    setFlashing(true);
    try {
      if (connected) {
        await disconnect();
      }
      const port = await serial.requestPort();
      await flashHexToArduinoUno(
        port,
        hexText,
        (progress) => {
          setFlashProgress(progress);
        },
        {
          baudMode,
          onLog: (line) => setFlashLogs((prev) => [...prev.slice(-30), line]),
        }
      );
    } catch (err) {
      if (err instanceof Error && err.name !== "NotFoundError") {
        setErrorMsg(err.message);
      }
    } finally {
      setFlashing(false);
    }
  }

  async function handleCompileAndUpload() {
    if (!activeSketch?.content.trim()) {
      setErrorMsg("No active Arduino sketch found. Add an Arduino Uno or open a sketch first.");
      return;
    }
    setErrorMsg(null);
    setFlashing(true);

    let compiledHex: string;
    try {
      setFlashProgress({
        phase: "reset",
        percent: 3,
        message: "Compiling sketch in browser to ATmega328P .hex...",
      });
      compiledHex = compileArduinoToHex(activeSketch.content).hex;
    } catch (err) {
      setFlashing(false);
      setFlashProgress(null);
      setErrorMsg(err instanceof Error ? err.message : "Browser AVR compilation failed.");
      return;
    }

    await flashHexText(compiledHex);
  }

  async function handleHexFileChosen(file: File | undefined) {
    if (!file) return;
    if (file.name.toLowerCase().endsWith(".bin")) {
      const serial = (navigator as NavigatorWithSerial).serial;
      if (!serial) {
        setErrorMsg("WebSerial is only supported in desktop Chrome or Edge.");
        return;
      }
      setErrorMsg(null);
      setFlashLogs([]);
      setFlashing(true);
      try {
        if (connected) await disconnect();
        const port = await serial.requestPort();
        const bytes = new Uint8Array(await file.arrayBuffer());
        await flashBinToEsp32(
          port,
          bytes,
          (progress) => setFlashProgress(progress),
          (line) => setFlashLogs((prev) => [...prev.slice(-30), line])
        );
      } catch (err) {
        if (err instanceof Error && err.name !== "NotFoundError") {
          setErrorMsg(err.message);
        }
      } finally {
        setFlashing(false);
      }
      return;
    }
    const hexText = await file.text();
    await flashHexText(hexText);
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="USB Upload and Serial Monitor"
    >
      <div
        className="flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border shadow-2xl"
        style={{ backgroundColor: "var(--surface)", borderColor: "var(--border)" }}
      >
        {/* Header */}
        <div
          className="flex items-center justify-between border-b px-5 py-3.5"
          style={{ borderColor: "var(--border)" }}
        >
          <div>
            <h2 className="text-base font-bold">USB Arduino Uno Upload &amp; Serial</h2>
            <p className="text-xs" style={{ color: "var(--text-muted)" }}>
              Direct browser WebSerial (`navigator.serial`) — STK500v1 Uno flasher &amp; Serial Monitor.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              void disconnect();
              onClose();
            }}
            aria-label="Close USB dialog"
            className="rounded-lg p-1.5 cursor-pointer"
            style={{ color: "var(--text-muted)" }}
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Mode Tabs */}
        <div
          className="flex items-center gap-2 border-b px-5 py-2"
          style={{ borderColor: "var(--border)", backgroundColor: "var(--surface-muted)" }}
        >
          <button
            type="button"
            onClick={() => setTab("upload")}
            className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer"
            style={{
              backgroundColor: tab === "upload" ? "var(--accent)" : "transparent",
              color: tab === "upload" ? "#ffffff" : "var(--text-muted)",
            }}
          >
            <UploadCloud className="h-3.5 w-3.5" />
            Upload to Arduino Uno
          </button>
          <button
            type="button"
            onClick={() => setTab("monitor")}
            className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer"
            style={{
              backgroundColor: tab === "monitor" ? "var(--accent)" : "transparent",
              color: tab === "monitor" ? "#ffffff" : "var(--text-muted)",
            }}
          >
            <Plug className="h-3.5 w-3.5" />
            Serial Monitor {connected ? "(Connected)" : ""}
          </button>
        </div>

        {!supported ? (
          <div className="m-4 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-600 dark:text-amber-300">
            WebSerial is unavailable in this browser. Open Seko Labs Circuit Studio in desktop Chrome or Edge to upload or monitor via USB.
          </div>
        ) : null}

        {errorMsg ? (
          <div className="mx-4 mt-3 rounded-xl border border-red-500/40 bg-red-500/10 p-3 text-xs text-red-600 dark:text-red-400">
            {errorMsg}
          </div>
        ) : null}

        {tab === "upload" ? (
          <div className="space-y-4 p-5 text-xs">
            {/* Option 1: 1-Click Compile & Upload via local arduino-cli */}
            <div
              className="rounded-xl border p-4"
              style={{ borderColor: "var(--border)", backgroundColor: "var(--surface-muted)" }}
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2 text-sm font-bold">
                    <Cpu className="h-4 w-4 text-sky-500" />
                    1-Click Compile &amp; Upload Current Sketch
                  </div>
                  <p className="mt-1 text-xs" style={{ color: "var(--text-muted)" }}>
                    100% browser-based ATmega328P compiler — compiles &ldquo;{activeSketch?.path ?? "sketch.ino"}&rdquo; directly to <code>.hex</code> and flashes via WebSerial with zero local tools.
                  </p>
                  <div className="mt-2 flex items-center gap-2">
                    <label htmlFor="uno-baud-mode" className="text-[11px] font-semibold" style={{ color: "var(--text-muted)" }}>
                      Bootloader Baud:
                    </label>
                    <select
                      id="uno-baud-mode"
                      value={baudMode}
                      disabled={flashing}
                      onChange={(e) => setBaudMode(e.target.value as "auto" | "115200" | "57600")}
                      className="rounded border px-2 py-0.5 text-[11px] font-medium"
                      style={{
                        borderColor: "var(--border)",
                        backgroundColor: "var(--surface)",
                        color: "var(--text)",
                      }}
                    >
                      <option value="auto">Auto (115200 → 57600)</option>
                      <option value="115200">115200 (Uno Optiboot)</option>
                      <option value="57600">57600 (Clone / Old Bootloader)</option>
                    </select>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={!supported || flashing || !activeSketch}
                  onClick={() => void handleCompileAndUpload()}
                  className="shrink-0 inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-40 cursor-pointer"
                >
                  <UploadCloud className="h-4 w-4" />
                  {flashing ? "Uploading..." : "Compile & Upload"}
                </button>
              </div>
            </div>

            {/* Option 2: Flash pre-compiled .hex directly in browser */}
            <div
              className="rounded-xl border p-4"
              style={{ borderColor: "var(--border)", backgroundColor: "var(--surface-muted)" }}
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2 text-sm font-bold">
                    <FileUp className="h-4 w-4 text-amber-500" />
                    Flash Compiled .hex (Uno) or .bin (ESP32) Directly
                  </div>
                  <p className="mt-1 text-xs" style={{ color: "var(--text-muted)" }}>
                    Select an Intel <code>.hex</code> (Arduino Uno) or <code>.bin</code> (ESP32 DevKitC) firmware image to flash directly via WebSerial.
                  </p>
                </div>
                <input
                  ref={hexFileInputRef}
                  type="file"
                  accept=".hex,.bin"
                  className="hidden"
                  onChange={(e) => {
                    void handleHexFileChosen(e.target.files?.[0]);
                    e.target.value = "";
                  }}
                />
                <button
                  type="button"
                  disabled={!supported || flashing}
                  onClick={() => hexFileInputRef.current?.click()}
                  className="shrink-0 inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold text-white disabled:opacity-40 cursor-pointer"
                  style={{ backgroundColor: "var(--accent)" }}
                >
                  <FileUp className="h-4 w-4" />
                  Choose .hex / .bin
                </button>
              </div>
            </div>

            {/* Live Progress Bar */}
            {flashProgress ? (
              <div
                className="rounded-xl border p-3.5"
                style={{ borderColor: "var(--border)", backgroundColor: "#0f1729", color: "#e2e8f0" }}
              >
                <div className="mb-1.5 flex items-center justify-between font-mono text-[11px]">
                  <span>{flashProgress.message}</span>
                  <span className="font-bold text-emerald-400">{flashProgress.percent}%</span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800">
                  <div
                    className="h-full rounded-full bg-emerald-500 transition-all"
                    style={{ width: `${flashProgress.percent}%` }}
                  />
                </div>
                {flashLogs.length > 0 ? (
                  <div className="mt-2 max-h-24 overflow-y-auto rounded bg-slate-950 p-2 font-mono text-[10px] leading-relaxed text-slate-300">
                    {flashLogs.map((l, i) => (
                      <div key={i}>{l}</div>
                    ))}
                  </div>
                ) : null}
              </div>
            ) : null}
          </div>
        ) : (
          <>
            <div
              className="flex flex-wrap items-center justify-between gap-2 border-b px-5 py-2.5"
              style={{ borderColor: "var(--border)", backgroundColor: "var(--surface-muted)" }}
            >
              <div className="flex items-center gap-2">
                <select
                  value={baudRate}
                  disabled={connected}
                  onChange={(e) => setBaudRate(Number(e.target.value))}
                  className="rounded-lg border px-2.5 py-1 text-xs font-medium"
                  style={{
                    borderColor: "var(--border)",
                    backgroundColor: "var(--surface)",
                    color: "var(--text)",
                  }}
                >
                  {[9600, 19200, 38400, 57600, 115200].map((b) => (
                    <option key={b} value={b}>
                      {b} baud
                    </option>
                  ))}
                </select>

                {connected ? (
                  <button
                    type="button"
                    onClick={() => void disconnect()}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-red-600 px-3 py-1.5 text-xs font-semibold text-white cursor-pointer"
                  >
                    <Unplug className="h-3.5 w-3.5" />
                    Disconnect
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={!supported}
                    onClick={() => void connect()}
                    className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-40 cursor-pointer"
                    style={{ backgroundColor: "var(--accent)" }}
                  >
                    <Plug className="h-3.5 w-3.5" />
                    Connect USB Device
                  </button>
                )}
              </div>

              <button
                type="button"
                onClick={() => setLog("")}
                className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-medium cursor-pointer"
                style={{ borderColor: "var(--border)", backgroundColor: "var(--surface)" }}
              >
                <Trash2 className="h-3.5 w-3.5" />
                Clear
              </button>
            </div>

            <pre
              className="m-4 h-64 flex-1 overflow-auto rounded-xl p-3 font-mono text-xs leading-relaxed"
              style={{ backgroundColor: "#0f1729", color: "#e4ecff" }}
            >
              {log || "Waiting for serial output…"}
            </pre>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                void sendLine();
              }}
              className="flex gap-2 border-t px-4 py-3"
              style={{ borderColor: "var(--border)" }}
            >
              <input
                type="text"
                value={txLine}
                disabled={!connected}
                onChange={(e) => setTxLine(e.target.value)}
                placeholder={connected ? "Send serial line…" : "Connect a board to send text"}
                className="flex-1 rounded-lg border px-3 py-1.5 text-xs"
                style={{
                  borderColor: "var(--border)",
                  backgroundColor: "var(--surface-muted)",
                  color: "var(--text)",
                }}
              />
              <button
                type="submit"
                disabled={!connected || !txLine}
                className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-40 cursor-pointer"
                style={{ backgroundColor: "var(--accent)" }}
              >
                <Send className="h-3.5 w-3.5" />
                Send
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  );
}
