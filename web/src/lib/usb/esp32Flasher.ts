import type { FlashProgress, FlashSerialPortLike } from "./stk500Flasher";

const SLIP_END = 0xc0;
const SLIP_ESC = 0xdb;
const SLIP_ESC_END = 0xdc;
const SLIP_ESC_ESC = 0xdd;

const ESP_SYNC_CMD = 0x08;
const ESP_FLASH_BEGIN = 0x02;
const ESP_FLASH_DATA = 0x03;
const ESP_FLASH_END = 0x04;

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export function encodeSlipFrame(payload: Uint8Array): Uint8Array {
  const out: number[] = [SLIP_END];
  for (const b of payload) {
    if (b === SLIP_END) {
      out.push(SLIP_ESC, SLIP_ESC_END);
    } else if (b === SLIP_ESC) {
      out.push(SLIP_ESC, SLIP_ESC_ESC);
    } else {
      out.push(b);
    }
  }
  out.push(SLIP_END);
  return new Uint8Array(out);
}

function buildEspCommand(opcode: number, data: Uint8Array, checksum = 0): Uint8Array {
  const pkt = new Uint8Array(8 + data.length);
  pkt[0] = 0x00; // direction: request
  pkt[1] = opcode;
  pkt[2] = data.length & 0xff;
  pkt[3] = (data.length >> 8) & 0xff;
  pkt[4] = checksum & 0xff;
  pkt[5] = (checksum >> 8) & 0xff;
  pkt[6] = (checksum >> 16) & 0xff;
  pkt[7] = (checksum >> 24) & 0xff;
  pkt.set(data, 8);
  return encodeSlipFrame(pkt);
}

function espChecksum(data: Uint8Array): number {
  let cs = 0xef;
  for (const b of data) {
    cs ^= b;
  }
  return cs;
}

/**
 * Pure-TypeScript WebSerial ESP32 ROM Bootloader SLIP flasher (`115200` baud).
 * Flashes compiled `.bin` firmware images directly to ESP32 DevKitC at `0x10000`.
 */
export async function flashBinToEsp32(
  port: FlashSerialPortLike,
  firmwareBin: Uint8Array,
  onProgress?: (progress: FlashProgress) => void,
  onLog?: (line: string) => void
): Promise<{ totalBytes: number; blockCount: number }> {
  if (firmwareBin.length === 0) {
    throw new Error("ESP32 firmware .bin file is empty.");
  }

  const blockSize = 1024;
  const blockCount = Math.ceil(firmwareBin.length / blockSize);

  onLog?.("[ESP32] Opening USB serial @ 115200 baud...");
  onProgress?.({
    phase: "reset",
    percent: 5,
    message: "Entering ESP32 ROM bootloader (DTR/RTS pulse)...",
  });

  await port.open({ baudRate: 115200 });
  if (!port.readable || !port.writable) {
    await port.close();
    throw new Error("Selected USB serial port is not readable/writable.");
  }

  const reader = port.readable.getReader();
  const writer = port.writable.getWriter();

  const readSome = async (timeoutMs = 300): Promise<Uint8Array> => {
    const res = await Promise.race([
      reader.read(),
      sleep(timeoutMs).then(() => ({ value: new Uint8Array(0), done: false })),
    ]);
    return res.value ?? new Uint8Array(0);
  };

  try {
    // Classic esptool auto-reset sequence: IO0=LOW (RTS=true), EN=LOW (DTR=false -> true)
    if (port.setSignals) {
      await port.setSignals({ dataTerminalReady: false, requestToSend: true });
      await sleep(100);
      await port.setSignals({ dataTerminalReady: true, requestToSend: false });
      await sleep(80);
      await port.setSignals({ dataTerminalReady: false, requestToSend: false });
      await sleep(50);
    }

    onProgress?.({
      phase: "sync",
      percent: 12,
      message: "Syncing with ESP32 ROM bootloader...",
    });

    const syncPayload = new Uint8Array(36);
    syncPayload[0] = 0x07;
    syncPayload[1] = 0x07;
    syncPayload[2] = 0x12;
    syncPayload[3] = 0x20;
    syncPayload.fill(0x55, 4);
    const syncFrame = buildEspCommand(ESP_SYNC_CMD, syncPayload);

    let synced = false;
    for (let attempt = 0; attempt < 10; attempt++) {
      await writer.write(syncFrame);
      const rx = await readSome(180);
      if (rx.length > 0) {
        synced = true;
        onLog?.(`[ESP32] Bootloader synced on attempt ${attempt + 1} (${rx.length} bytes RX).`);
        break;
      }
      await sleep(60);
    }
    if (!synced) {
      throw new Error(
        "Could not sync with ESP32 ROM bootloader. Hold the BOOT button on ESP32 DevKitC while clicking Flash."
      );
    }

    // FLASH_BEGIN: erase_size, num_blocks, block_size, offset (0x10000)
    const beginData = new Uint8Array(16);
    const view = new DataView(beginData.buffer);
    view.setUint32(0, firmwareBin.length, true);
    view.setUint32(4, blockCount, true);
    view.setUint32(8, blockSize, true);
    view.setUint32(12, 0x10000, true);
    await writer.write(buildEspCommand(ESP_FLASH_BEGIN, beginData));
    await readSome(400);

    for (let seq = 0; seq < blockCount; seq++) {
      const start = seq * blockSize;
      const slice = firmwareBin.subarray(start, Math.min(start + blockSize, firmwareBin.length));
      const padded = new Uint8Array(blockSize);
      padded.fill(0xff);
      padded.set(slice);

      const header = new Uint8Array(16 + blockSize);
      const hView = new DataView(header.buffer);
      hView.setUint32(0, blockSize, true);
      hView.setUint32(4, seq, true);
      hView.setUint32(8, 0, true);
      hView.setUint32(12, 0, true);
      header.set(padded, 16);

      await writer.write(buildEspCommand(ESP_FLASH_DATA, header, espChecksum(padded)));
      await readSome(250);

      const pct = 15 + Math.round(((seq + 1) / blockCount) * 80);
      onProgress?.({
        phase: "flashing",
        percent: pct,
        message: `Flashing ESP32 block ${seq + 1} / ${blockCount}...`,
      });
    }

    const endData = new Uint8Array(4);
    new DataView(endData.buffer).setUint32(0, 1, true); // reboot
    await writer.write(buildEspCommand(ESP_FLASH_END, endData));
    await readSome(150);

    onLog?.(`[ESP32] Flashed ${firmwareBin.length} bytes (${blockCount} blocks).`);
    onProgress?.({
      phase: "done",
      percent: 100,
      message: `Uploaded ${firmwareBin.length} bytes to ESP32 DevKitC!`,
    });

    return { totalBytes: firmwareBin.length, blockCount };
  } finally {
    try {
      writer.releaseLock();
    } catch {
      // Ignore
    }
    try {
      await reader.cancel();
      reader.releaseLock();
    } catch {
      // Ignore
    }
    try {
      await port.close();
    } catch {
      // Ignore
    }
  }
}
