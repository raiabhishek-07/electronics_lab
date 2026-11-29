/**
 * Pure-TypeScript ATmega328P (Arduino Uno) 16-bit AVR machine-code assembler & Intel HEX emitter.
 * Zero local binaries or external compilers required.
 */

export interface AvrFixup {
  wordIndex: number;
  kind: "rjmp" | "rcall" | "brne" | "breq" | "brlt" | "brge" | "jmp" | "call" | "addr_lo" | "addr_hi";
  label: string;
  reg?: number;
}

export class AvrAssembler {
  private words: number[] = [];
  private labels = new Map<string, number>();
  private fixups: AvrFixup[] = [];
  private rodataBytes: number[] = [];
  private rodataLabels = new Map<string, number>();
  private labelCounter = 0;

  freshLabel(prefix = "L"): string {
    this.labelCounter++;
    return `${prefix}_${this.labelCounter}`;
  }

  here(): number {
    return this.words.length;
  }

  label(name: string): void {
    this.labels.set(name, this.words.length);
  }

  emit(word: number): void {
    this.words.push(word & 0xffff);
  }

  /** Interns a null-terminated ASCII string in program flash and returns its label. */
  internString(text: string): string {
    const lbl = this.freshLabel("STR");
    this.rodataLabels.set(lbl, this.rodataBytes.length);
    for (let i = 0; i < text.length; i++) {
      this.rodataBytes.push(text.charCodeAt(i) & 0xff);
    }
    this.rodataBytes.push(0);
    return lbl;
  }

  // --- Core AVR Instructions ---
  nop(): void {
    this.emit(0x0000);
  }

  ret(): void {
    this.emit(0x9508);
  }

  /** LDI Rd, K (Rd must be r16..r31). */
  ldi(rd: number, k: number): void {
    const d = (rd - 16) & 0x0f;
    const imm = k & 0xff;
    this.emit(0xe000 | ((imm & 0xf0) << 4) | (d << 4) | (imm & 0x0f));
  }

  /** LDI Rd, lo8/hi8(stringLabel * 2) for LPM Z+ byte addressing. */
  ldiLabelLo(rd: number, label: string): void {
    this.fixups.push({ wordIndex: this.words.length, kind: "addr_lo", label, reg: rd });
    this.emit(0xe000);
  }

  ldiLabelHi(rd: number, label: string): void {
    this.fixups.push({ wordIndex: this.words.length, kind: "addr_hi", label, reg: rd });
    this.emit(0xe000);
  }

  mov(rd: number, rr: number): void {
    this.emit(0x2c00 | ((rr & 0x10) << 5) | ((rd & 0x1f) << 4) | (rr & 0x0f));
  }

  add(rd: number, rr: number): void {
    this.emit(0x0c00 | ((rr & 0x10) << 5) | ((rd & 0x1f) << 4) | (rr & 0x0f));
  }

  adc(rd: number, rr: number): void {
    this.emit(0x1c00 | ((rr & 0x10) << 5) | ((rd & 0x1f) << 4) | (rr & 0x0f));
  }

  sub(rd: number, rr: number): void {
    this.emit(0x1800 | ((rr & 0x10) << 5) | ((rd & 0x1f) << 4) | (rr & 0x0f));
  }

  sbc(rd: number, rr: number): void {
    this.emit(0x0800 | ((rr & 0x10) << 5) | ((rd & 0x1f) << 4) | (rr & 0x0f));
  }

  /** SUBI Rd, K (Rd must be r16..r31). */
  subi(rd: number, k: number): void {
    const d = (rd - 16) & 0x0f;
    const imm = k & 0xff;
    this.emit(0x5000 | ((imm & 0xf0) << 4) | (d << 4) | (imm & 0x0f));
  }

  /** SBCI Rd, K (Rd must be r16..r31). */
  sbci(rd: number, k: number): void {
    const d = (rd - 16) & 0x0f;
    const imm = k & 0xff;
    this.emit(0x4000 | ((imm & 0xf0) << 4) | (d << 4) | (imm & 0x0f));
  }

  /** CPI Rd, K (Rd must be r16..r31). */
  cpi(rd: number, k: number): void {
    const d = (rd - 16) & 0x0f;
    const imm = k & 0xff;
    this.emit(0x3000 | ((imm & 0xf0) << 4) | (d << 4) | (imm & 0x0f));
  }

  cp(rd: number, rr: number): void {
    this.emit(0x1400 | ((rr & 0x10) << 5) | ((rd & 0x1f) << 4) | (rr & 0x0f));
  }

  cpc(rd: number, rr: number): void {
    this.emit(0x0400 | ((rr & 0x10) << 5) | ((rd & 0x1f) << 4) | (rr & 0x0f));
  }

  and(rd: number, rr: number): void {
    this.emit(0x2000 | ((rr & 0x10) << 5) | ((rd & 0x1f) << 4) | (rr & 0x0f));
  }

  or(rd: number, rr: number): void {
    this.emit(0x2800 | ((rr & 0x10) << 5) | ((rd & 0x1f) << 4) | (rr & 0x0f));
  }

  /** MUL Rd, Rr -> result in r1:r0. */
  mul(rd: number, rr: number): void {
    this.emit(0x9c00 | ((rr & 0x10) << 5) | ((rd & 0x1f) << 4) | (rr & 0x0f));
  }

  clr(rd: number): void {
    this.emit(0x2400 | ((rd & 0x10) << 5) | ((rd & 0x1f) << 4) | (rd & 0x0f));
  }

  push(rd: number): void {
    this.emit(0x920f | ((rd & 0x1f) << 4));
  }

  pop(rd: number): void {
    this.emit(0x900f | ((rd & 0x1f) << 4));
  }

  /** LPM Rd, Z+ */
  lpmZPlus(rd: number): void {
    this.emit(0x9005 | ((rd & 0x1f) << 4));
  }

  /** IN Rd, A (A = 0x00..0x3F). */
  in_(rd: number, ioAddr: number): void {
    const a = ioAddr & 0x3f;
    this.emit(0xb000 | ((a & 0x30) << 5) | ((rd & 0x1f) << 4) | (a & 0x0f));
  }

  /** OUT A, Rr (A = 0x00..0x3F). */
  out_(ioAddr: number, rr: number): void {
    const a = ioAddr & 0x3f;
    this.emit(0xb800 | ((a & 0x30) << 5) | ((rr & 0x1f) << 4) | (a & 0x0f));
  }

  /** SBI A, b (A = 0x00..0x1F, b = 0..7). */
  sbi(ioAddr: number, bit: number): void {
    this.emit(0x9a00 | ((ioAddr & 0x1f) << 3) | (bit & 0x07));
  }

  /** CBI A, b (A = 0x00..0x1F, b = 0..7). */
  cbi(ioAddr: number, bit: number): void {
    this.emit(0x9800 | ((ioAddr & 0x1f) << 3) | (bit & 0x07));
  }

  /** SBIS A, b (A = 0x00..0x1F, b = 0..7). */
  sbis(ioAddr: number, bit: number): void {
    this.emit(0x9b00 | ((ioAddr & 0x1f) << 3) | (bit & 0x07));
  }

  /** SBIC A, b (A = 0x00..0x1F, b = 0..7). */
  sbic(ioAddr: number, bit: number): void {
    this.emit(0x9900 | ((ioAddr & 0x1f) << 3) | (bit & 0x07));
  }

  /** SBRS Rr, b */
  sbrs(rr: number, bit: number): void {
    this.emit(0xfe00 | ((rr & 0x1f) << 4) | (bit & 0x07));
  }

  /** SBRC Rr, b */
  sbrc(rr: number, bit: number): void {
    this.emit(0xfc00 | ((rr & 0x1f) << 4) | (bit & 0x07));
  }

  /** LDS Rd, addr16 (2 words). */
  lds(rd: number, addr: number): void {
    this.emit(0x9000 | ((rd & 0x1f) << 4));
    this.emit(addr & 0xffff);
  }

  /** STS addr16, Rr (2 words). */
  sts(addr: number, rr: number): void {
    this.emit(0x9200 | ((rr & 0x1f) << 4));
    this.emit(addr & 0xffff);
  }

  rjmp(label: string): void {
    this.fixups.push({ wordIndex: this.words.length, kind: "rjmp", label });
    this.emit(0xc000);
  }

  rcall(label: string): void {
    this.fixups.push({ wordIndex: this.words.length, kind: "rcall", label });
    this.emit(0xd000);
  }

  jmp(label: string): void {
    this.fixups.push({ wordIndex: this.words.length, kind: "jmp", label });
    this.emit(0x940c);
    this.emit(0x0000);
  }

  call(label: string): void {
    this.fixups.push({ wordIndex: this.words.length, kind: "call", label });
    this.emit(0x940e);
    this.emit(0x0000);
  }

  breq(label: string): void {
    this.fixups.push({ wordIndex: this.words.length, kind: "breq", label });
    this.emit(0xf001);
  }

  brne(label: string): void {
    this.fixups.push({ wordIndex: this.words.length, kind: "brne", label });
    this.emit(0xf401);
  }

  brlt(label: string): void {
    this.fixups.push({ wordIndex: this.words.length, kind: "brlt", label });
    this.emit(0xf004);
  }

  brge(label: string): void {
    this.fixups.push({ wordIndex: this.words.length, kind: "brge", label });
    this.emit(0xf404);
  }

  /** Resolves all labels & rodata offsets and emits a valid Intel `.hex` string. */
  toIntelHex(): string {
    // Pad rodata to even byte count and append as flash words
    if (this.rodataBytes.length % 2 !== 0) {
      this.rodataBytes.push(0);
    }
    const rodataWordStart = this.words.length;
    for (let i = 0; i < this.rodataBytes.length; i += 2) {
      const lo = this.rodataBytes[i] ?? 0;
      const hi = this.rodataBytes[i + 1] ?? 0;
      this.words.push((hi << 8) | lo);
    }

    for (const fix of this.fixups) {
      if (fix.kind === "addr_lo" || fix.kind === "addr_hi") {
        const roOffset = this.rodataLabels.get(fix.label);
        if (roOffset === undefined) throw new Error(`Unknown string label: ${fix.label}`);
        const byteAddr = rodataWordStart * 2 + roOffset;
        const imm = fix.kind === "addr_lo" ? byteAddr & 0xff : (byteAddr >> 8) & 0xff;
        const d = ((fix.reg ?? 16) - 16) & 0x0f;
        this.words[fix.wordIndex] = 0xe000 | ((imm & 0xf0) << 4) | (d << 4) | (imm & 0x0f);
        continue;
      }

      const targetWord = this.labels.get(fix.label);
      if (targetWord === undefined) {
        throw new Error(`Unresolved AVR label: ${fix.label}`);
      }

      if (fix.kind === "jmp" || fix.kind === "call") {
        this.words[fix.wordIndex + 1] = targetWord & 0xffff;
      } else if (fix.kind === "rjmp" || fix.kind === "rcall") {
        const rel = targetWord - (fix.wordIndex + 1);
        const base = fix.kind === "rjmp" ? 0xc000 : 0xd000;
        this.words[fix.wordIndex] = base | (rel & 0x0fff);
      } else {
        const rel = targetWord - (fix.wordIndex + 1);
        if (rel < -64 || rel > 63) {
          throw new Error(`Conditional branch out of range to ${fix.label} (${rel} words).`);
        }
        const k = rel & 0x7f;
        const base =
          fix.kind === "breq"
            ? 0xf001
            : fix.kind === "brne"
              ? 0xf401
              : fix.kind === "brlt"
                ? 0xf004
                : 0xf404;
        this.words[fix.wordIndex] = base | (k << 3);
      }
    }

    // Serialize words to 16-byte Intel HEX records (little-endian AVR flash)
    const rawBytes = new Uint8Array(this.words.length * 2);
    for (let i = 0; i < this.words.length; i++) {
      const w = this.words[i]!;
      rawBytes[i * 2] = w & 0xff;
      rawBytes[i * 2 + 1] = (w >> 8) & 0xff;
    }

    const lines: string[] = [];
    const hex2 = (v: number) => (v & 0xff).toString(16).toUpperCase().padStart(2, "0");

    for (let addr = 0; addr < rawBytes.length; addr += 16) {
      const chunk = rawBytes.subarray(addr, Math.min(addr + 16, rawBytes.length));
      const len = chunk.length;
      const hi = (addr >> 8) & 0xff;
      const lo = addr & 0xff;
      let sum = len + hi + lo;
      let hexData = "";
      for (const b of chunk) {
        sum += b;
        hexData += hex2(b);
      }
      const cksum = (-sum) & 0xff;
      lines.push(`:${hex2(len)}${hex2(hi)}${hex2(lo)}00${hexData}${hex2(cksum)}`);
    }
    lines.push(":00000001FF");
    return lines.join("\n");
  }
}
