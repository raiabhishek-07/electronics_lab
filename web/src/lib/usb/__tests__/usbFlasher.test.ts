import { describe, expect, it } from "vitest";
import { parseIntelHex } from "../intelHex";
import { flashHexToArduinoUno, type FlashSerialPortLike } from "../stk500Flasher";

function makeHexRecord(addr: number, bytes: number[]): string {
  const len = bytes.length;
  const hi = (addr >> 8) & 0xff;
  const lo = addr & 0xff;
  const sum = len + hi + lo + bytes.reduce((a, b) => a + b, 0);
  const cksum = (-sum) & 0xff;
  const hexByte = (n: number) => n.toString(16).toUpperCase().padStart(2, "0");
  return `:${hexByte(len)}${hexByte(hi)}${hexByte(lo)}00${bytes.map(hexByte).join("")}${hexByte(cksum)}`;
}

const SAMPLE_HEX = [
  makeHexRecord(0x0000, [0x0c, 0x94, 0x34, 0x00, 0x0c, 0x94, 0x4e, 0x00, 0x0c, 0x94, 0x4e, 0x00, 0x0c, 0x94, 0x4e, 0x00]),
  makeHexRecord(0x0010, [0x0c, 0x94, 0x4e, 0x00]),
  ":00000001FF",
].join("\n");

describe("Intel HEX Parser & WebSerial STK500v1 Flasher", () => {
  it("parses Intel .hex records into 128-byte ATmega328P pages with 0xFF padding", () => {
    const parsed = parseIntelHex(SAMPLE_HEX, 128, 32256);
    expect(parsed.totalBytes).toBe(20);
    expect(parsed.pages).toHaveLength(1);
    expect(parsed.pages[0]?.byteAddress).toBe(0);
    expect(parsed.pages[0]?.wordAddress).toBe(0);
    expect(parsed.pages[0]?.data.length).toBe(128);
    expect(parsed.pages[0]?.data[0]).toBe(0x0c);
    expect(parsed.pages[0]?.data[19]).toBe(0x00);
    expect(parsed.pages[0]?.data[20]).toBe(0xff);
  });

  it("rejects corrupted Intel .hex checksums", () => {
    const badHex = ":040010000C944E00AA\n:00000001FF";
    expect(() => parseIntelHex(badHex)).toThrow(/Checksum mismatch/i);
  });

  it("executes STK500v1 sync, load_address, prog_page, and leave_progmode over mocked WebSerial", async () => {
    const txPackets: Uint8Array[] = [];
    let rxController: ReadableStreamDefaultController<Uint8Array> | null = null;

    const readable = new ReadableStream<Uint8Array>({
      start(controller) {
        rxController = controller;
      },
    });

    const writable = new WritableStream<Uint8Array>({
      write(chunk) {
        txPackets.push(chunk);
        // Respond to every STK500 command with [STK_INSYNC (0x14), STK_OK (0x10)]
        rxController?.enqueue(new Uint8Array([0x14, 0x10]));
      },
    });

    const mockPort: FlashSerialPortLike = {
      async open() {},
      async close() {},
      async setSignals() {},
      readable,
      writable,
    };

    const progressUpdates: number[] = [];
    const logs: string[] = [];
    const result = await flashHexToArduinoUno(
      mockPort,
      SAMPLE_HEX,
      (p) => {
        progressUpdates.push(p.percent);
      },
      { baudMode: "115200", onLog: (line) => logs.push(line) }
    );

    expect(result.totalBytes).toBe(20);
    expect(result.pageCount).toBe(1);
    expect(progressUpdates[progressUpdates.length - 1]).toBe(100);
    expect(logs.some((l) => l.includes("Synced on attempt 1"))).toBe(true);
    // Sync (0x30), Enter Progmode (0x50), Load Addr (0x55), Prog Page (0x64), Leave Progmode (0x51)
    expect(txPackets.map((p) => p[0])).toEqual([0x30, 0x50, 0x55, 0x64, 0x51]);
  });
});
