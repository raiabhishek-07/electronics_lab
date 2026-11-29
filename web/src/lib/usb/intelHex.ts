export interface FlashPage {
  /** Byte address in ATmega328P flash (multiple of `pageSize`). */
  byteAddress: number;
  /** Word address (`byteAddress / 2`) expected by STK500 `LOAD_ADDRESS`. */
  wordAddress: number;
  /** Exact `pageSize` bytes (unused bytes padded with `0xFF`). */
  data: Uint8Array;
}

export interface ParsedIntelHex {
  totalBytes: number;
  pages: FlashPage[];
}

/**
 * Parses an Intel `.hex` file into contiguous flash pages for AVR microcontrollers
 * (default `pageSize = 128` bytes for ATmega328P / Arduino Uno).
 */
export function parseIntelHex(hexText: string, pageSize = 128, maxFlashBytes = 32256): ParsedIntelHex {
  const lines = hexText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  if (lines.length === 0) {
    throw new Error("Intel HEX file is empty.");
  }

  let upperAddress = 0;
  let maxEndAddr = 0;
  const sparseBytes = new Map<number, number>();
  let sawEof = false;

  for (let lineIdx = 0; lineIdx < lines.length; lineIdx++) {
    const line = lines[lineIdx]!;
    if (!line.startsWith(":")) {
      throw new Error(`Invalid Intel HEX record on line ${lineIdx + 1}: missing ':' prefix.`);
    }
    const raw = line.slice(1);
    if (raw.length < 10 || raw.length % 2 !== 0 || !/^[0-9a-fA-F]+$/.test(raw)) {
      throw new Error(`Malformed Intel HEX record on line ${lineIdx + 1}.`);
    }

    const byteCount = Number.parseInt(raw.slice(0, 2), 16);
    const addrHi = Number.parseInt(raw.slice(2, 4), 16);
    const addrLo = Number.parseInt(raw.slice(4, 6), 16);
    const recordType = Number.parseInt(raw.slice(6, 8), 16);
    const expectedHexLen = 8 + byteCount * 2 + 2;
    if (raw.length !== expectedHexLen) {
      throw new Error(`Record length mismatch on line ${lineIdx + 1}.`);
    }

    let checksumSum = byteCount + addrHi + addrLo + recordType;
    const payload = new Uint8Array(byteCount);
    for (let i = 0; i < byteCount; i++) {
      const b = Number.parseInt(raw.slice(8 + i * 2, 10 + i * 2), 16);
      payload[i] = b;
      checksumSum += b;
    }
    const fileChecksum = Number.parseInt(raw.slice(8 + byteCount * 2, 10 + byteCount * 2), 16);
    const computedChecksum = (-checksumSum) & 0xff;
    if (fileChecksum !== computedChecksum) {
      throw new Error(`Checksum mismatch on line ${lineIdx + 1}.`);
    }

    const offset = (addrHi << 8) | addrLo;
    if (recordType === 0x00) {
      for (let i = 0; i < byteCount; i++) {
        const absAddr = upperAddress + offset + i;
        if (absAddr >= maxFlashBytes) {
          throw new Error(
            `Sketch exceeds ATmega328P bootloader flash limit (${maxFlashBytes} bytes).`
          );
        }
        sparseBytes.set(absAddr, payload[i]!);
        if (absAddr + 1 > maxEndAddr) maxEndAddr = absAddr + 1;
      }
    } else if (recordType === 0x01) {
      sawEof = true;
      break;
    } else if (recordType === 0x02 && byteCount === 2) {
      upperAddress = ((payload[0]! << 8) | payload[1]!) << 4;
    } else if (recordType === 0x04 && byteCount === 2) {
      upperAddress = ((payload[0]! << 8) | payload[1]!) << 16;
    }
  }

  if (!sawEof) {
    throw new Error("Intel HEX file is missing EOF (:00000001FF) record.");
  }
  if (sparseBytes.size === 0) {
    throw new Error("Intel HEX file contains no program bytes.");
  }

  const pageMap = new Map<number, Uint8Array>();
  for (const [addr, val] of sparseBytes.entries()) {
    const pageBase = Math.floor(addr / pageSize) * pageSize;
    let buf = pageMap.get(pageBase);
    if (!buf) {
      buf = new Uint8Array(pageSize);
      buf.fill(0xff);
      pageMap.set(pageBase, buf);
    }
    buf[addr - pageBase] = val;
  }

  const pages: FlashPage[] = Array.from(pageMap.entries())
    .sort((a, b) => a[0] - b[0])
    .map(([byteAddress, data]) => ({
      byteAddress,
      wordAddress: byteAddress >> 1,
      data,
    }));

  return {
    totalBytes: sparseBytes.size,
    pages,
  };
}
