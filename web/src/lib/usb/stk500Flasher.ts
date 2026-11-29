import { parseIntelHex } from "./intelHex";

export interface FlashSerialPortLike {
  open(options: { baudRate: number }): Promise<void>;
  close(): Promise<void>;
  setSignals?(signals: { dataTerminalReady?: boolean; requestToSend?: boolean }): Promise<void>;
  readable: ReadableStream<Uint8Array> | null;
  writable: WritableStream<Uint8Array> | null;
}

export interface FlashProgress {
  phase: "reset" | "sync" | "flashing" | "verifying" | "done";
  percent: number;
  message: string;
}

const STK_OK = 0x10;
const STK_INSYNC = 0x14;
const CRC_EOP = 0x20;
const STK_GET_SYNC = 0x30;
const STK_ENTER_PROGMODE = 0x50;
const STK_LEAVE_PROGMODE = 0x51;
const STK_LOAD_ADDRESS = 0x55;
const STK_PROG_PAGE = 0x64;

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Single-pump WebSerial byte reader.
 * Never starts overlapping `reader.read()` calls when timeouts occur.
 */
class Stk500StreamReader {
  private buffer: number[] = [];
  private reader: ReadableStreamDefaultReader<Uint8Array>;
  private closed = false;
  private notify: (() => void) | null = null;

  constructor(readable: ReadableStream<Uint8Array>) {
    this.reader = readable.getReader();
    void this.pump();
  }

  private async pump(): Promise<void> {
    try {
      while (!this.closed) {
        const { value, done } = await this.reader.read();
        if (done) break;
        if (value && value.length > 0) {
          for (const b of value) {
            this.buffer.push(b);
          }
          const cb = this.notify;
          this.notify = null;
          cb?.();
        }
      }
    } catch {
      // Stream cancelled/closed during teardown
    } finally {
      this.closed = true;
      const cb = this.notify;
      this.notify = null;
      cb?.();
    }
  }

  async readBytes(count: number, timeoutMs = 1000): Promise<Uint8Array> {
    const deadline = Date.now() + timeoutMs;
    while (this.buffer.length < count) {
      if (this.closed) {
        throw new Error(`Unexpected EOF while reading ${count} byte(s) from bootloader.`);
      }
      const remaining = deadline - Date.now();
      if (remaining <= 0) {
        throw new Error(`Timed out waiting for ${count} byte(s) from Arduino Uno bootloader.`);
      }
      await new Promise<void>((resolve) => {
        const timer = setTimeout(() => {
          this.notify = null;
          resolve();
        }, remaining);
        this.notify = () => {
          clearTimeout(timer);
          resolve();
        };
      });
    }
    return new Uint8Array(this.buffer.splice(0, count));
  }

  clear(): void {
    this.buffer.length = 0;
  }

  async release(): Promise<void> {
    this.closed = true;
    try {
      await this.reader.cancel();
    } catch {
      // Ignore cancel errors
    }
    try {
      this.reader.releaseLock();
    } catch {
      // Ignore release errors
    }
  }
}

async function sendAndExpectSync(
  writer: WritableStreamDefaultWriter<Uint8Array>,
  reader: Stk500StreamReader,
  packet: Uint8Array,
  timeoutMs = 800
): Promise<void> {
  await writer.write(packet);
  const resp = await reader.readBytes(2, timeoutMs);
  if (resp[0] !== STK_INSYNC || resp[1] !== STK_OK) {
    throw new Error(
      `Bootloader sync mismatch (got 0x${resp[0]?.toString(16)} 0x${resp[1]?.toString(16)}).`
    );
  }
}

export interface FlashOptions {
  baudMode?: "auto" | "115200" | "57600";
  onLog?: (line: string) => void;
}

async function attemptFlashAtBaud(
  port: FlashSerialPortLike,
  baudRate: number,
  pages: ReturnType<typeof parseIntelHex>["pages"],
  totalBytes: number,
  onProgress?: (progress: FlashProgress) => void,
  onLog?: (line: string) => void
): Promise<boolean> {
  onLog?.(`[USB] Opening serial port @ ${baudRate} baud...`);
  onProgress?.({
    phase: "reset",
    percent: 5,
    message: `Opening USB serial @ ${baudRate} baud and resetting Arduino...`,
  });

  await port.open({ baudRate });

  if (!port.readable || !port.writable) {
    await port.close();
    throw new Error("Selected USB serial port is not readable/writable.");
  }

  const reader = new Stk500StreamReader(port.readable);
  const writer = port.writable.getWriter();

  try {
    // Standard avrdude DTR/RTS reset pulse for ATmega328P 100nF reset capacitor
    if (port.setSignals) {
      onLog?.("[USB] Pulsing DTR/RTS low -> high to enter Optiboot...");
      await port.setSignals({ dataTerminalReady: false, requestToSend: false });
      await sleep(250);
      await port.setSignals({ dataTerminalReady: true, requestToSend: true });
      await sleep(50);
    }

    onProgress?.({
      phase: "sync",
      percent: 12,
      message: `Syncing with bootloader @ ${baudRate} baud...`,
    });

    let synced = false;
    for (let attempt = 0; attempt < 12; attempt++) {
      reader.clear();
      try {
        await sendAndExpectSync(writer, reader, new Uint8Array([STK_GET_SYNC, CRC_EOP]), 180);
        synced = true;
        onLog?.(`[STK500] Synced on attempt ${attempt + 1} @ ${baudRate} baud (0x14 0x10).`);
        break;
      } catch (err) {
        if (attempt === 0 || attempt === 11) {
          onLog?.(
            `[STK500] Attempt ${attempt + 1}/12 @ ${baudRate}: ${
              err instanceof Error ? err.message : "no response"
            }`
          );
        }
        await sleep(50);
      }
    }
    if (!synced) {
      onLog?.(`[STK500] Failed to sync @ ${baudRate} baud.`);
      return false;
    }

    await sendAndExpectSync(writer, reader, new Uint8Array([STK_ENTER_PROGMODE, CRC_EOP]));

    for (let i = 0; i < pages.length; i++) {
      const page = pages[i]!;
      const addrLo = page.wordAddress & 0xff;
      const addrHi = (page.wordAddress >> 8) & 0xff;
      await sendAndExpectSync(
        writer,
        reader,
        new Uint8Array([STK_LOAD_ADDRESS, addrLo, addrHi, CRC_EOP])
      );

      const lenHi = (page.data.length >> 8) & 0xff;
      const lenLo = page.data.length & 0xff;
      const progPacket = new Uint8Array(5 + page.data.length);
      progPacket[0] = STK_PROG_PAGE;
      progPacket[1] = lenHi;
      progPacket[2] = lenLo;
      progPacket[3] = 0x46; // 'F' = Flash memory
      progPacket.set(page.data, 4);
      progPacket[4 + page.data.length] = CRC_EOP;

      await sendAndExpectSync(writer, reader, progPacket, 1500);

      const pct = 15 + Math.round(((i + 1) / pages.length) * 80);
      onProgress?.({
        phase: "flashing",
        percent: pct,
        message: `Flashing page ${i + 1} / ${pages.length} (${totalBytes} bytes)...`,
      });
    }

    await sendAndExpectSync(writer, reader, new Uint8Array([STK_LEAVE_PROGMODE, CRC_EOP]));
    onLog?.(`[STK500] Left progmode cleanly. Flashed ${totalBytes} bytes (${pages.length} pages).`);

    onProgress?.({
      phase: "done",
      percent: 100,
      message: `Uploaded ${totalBytes} bytes (${pages.length} pages) to Arduino Uno!`,
    });

    return true;
  } finally {
    try {
      writer.releaseLock();
    } catch {
      // Ignore lock release errors
    }
    await reader.release();
    try {
      await port.close();
    } catch {
      // Ignore close errors
    }
  }
}

/**
 * Flashes an Intel `.hex` image to a physical Arduino Uno / Nano clone over WebSerial (`STK500v1`).
 * Automatically tries `115200` baud (Optiboot) and falls back to `57600` baud (Old Bootloader).
 */
export async function flashHexToArduinoUno(
  port: FlashSerialPortLike,
  hexText: string,
  onProgress?: (progress: FlashProgress) => void,
  options?: FlashOptions
): Promise<{ totalBytes: number; pageCount: number }> {
  const parsed = parseIntelHex(hexText, 128, 32256);
  const baudMode = options?.baudMode ?? "auto";
  const bauds =
    baudMode === "115200" ? [115200] : baudMode === "57600" ? [57600] : [115200, 57600];

  for (const baud of bauds) {
    const ok = await attemptFlashAtBaud(
      port,
      baud,
      parsed.pages,
      parsed.totalBytes,
      onProgress,
      options?.onLog
    );
    if (ok) {
      return {
        totalBytes: parsed.totalBytes,
        pageCount: parsed.pages.length,
      };
    }
  }

  throw new Error(
    `Could not sync with Arduino bootloader (${bauds.join(" / ")} baud). Close Arduino IDE Serial Monitor, check USB cable, or press the board RESET button right before clicking Compile & Upload.`
  );
}
