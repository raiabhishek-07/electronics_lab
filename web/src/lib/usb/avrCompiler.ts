import { AvrAssembler } from "./avrAssembler";

interface PinHw {
  pinReg: number;
  ddrReg: number;
  portReg: number;
  bit: number;
  adcChannel?: number;
  pwmTimer?: { tccrA: number; tccrAVal: number; tccrB: number; tccrBVal: number; ocr: number };
}

const UNO_PIN_MAP: Record<number, PinHw> = {
  0: { pinReg: 0x09, ddrReg: 0x0a, portReg: 0x0b, bit: 0 },
  1: { pinReg: 0x09, ddrReg: 0x0a, portReg: 0x0b, bit: 1 },
  2: { pinReg: 0x09, ddrReg: 0x0a, portReg: 0x0b, bit: 2 },
  3: {
    pinReg: 0x09, ddrReg: 0x0a, portReg: 0x0b, bit: 3,
    pwmTimer: { tccrA: 0x00b0, tccrAVal: 0x23, tccrB: 0x00b1, tccrBVal: 0x04, ocr: 0x00b4 },
  },
  4: { pinReg: 0x09, ddrReg: 0x0a, portReg: 0x0b, bit: 4 },
  5: {
    pinReg: 0x09, ddrReg: 0x0a, portReg: 0x0b, bit: 5,
    pwmTimer: { tccrA: 0x0044, tccrAVal: 0x23, tccrB: 0x0045, tccrBVal: 0x03, ocr: 0x0048 },
  },
  6: {
    pinReg: 0x09, ddrReg: 0x0a, portReg: 0x0b, bit: 6,
    pwmTimer: { tccrA: 0x0044, tccrAVal: 0x83, tccrB: 0x0045, tccrBVal: 0x03, ocr: 0x0047 },
  },
  7: { pinReg: 0x09, ddrReg: 0x0a, portReg: 0x0b, bit: 7 },
  8: { pinReg: 0x03, ddrReg: 0x04, portReg: 0x05, bit: 0 },
  9: {
    pinReg: 0x03, ddrReg: 0x04, portReg: 0x05, bit: 1,
    pwmTimer: { tccrA: 0x0080, tccrAVal: 0x81, tccrB: 0x0081, tccrBVal: 0x03, ocr: 0x0088 },
  },
  10: {
    pinReg: 0x03, ddrReg: 0x04, portReg: 0x05, bit: 2,
    pwmTimer: { tccrA: 0x0080, tccrAVal: 0x21, tccrB: 0x0081, tccrBVal: 0x03, ocr: 0x008a },
  },
  11: {
    pinReg: 0x03, ddrReg: 0x04, portReg: 0x05, bit: 3,
    pwmTimer: { tccrA: 0x00b0, tccrAVal: 0x83, tccrB: 0x00b1, tccrBVal: 0x04, ocr: 0x00b3 },
  },
  12: { pinReg: 0x03, ddrReg: 0x04, portReg: 0x05, bit: 4 },
  13: { pinReg: 0x03, ddrReg: 0x04, portReg: 0x05, bit: 5 },
  14: { pinReg: 0x06, ddrReg: 0x07, portReg: 0x08, bit: 0, adcChannel: 0 },
  15: { pinReg: 0x06, ddrReg: 0x07, portReg: 0x08, bit: 1, adcChannel: 1 },
  16: { pinReg: 0x06, ddrReg: 0x07, portReg: 0x08, bit: 2, adcChannel: 2 },
  17: { pinReg: 0x06, ddrReg: 0x07, portReg: 0x08, bit: 3, adcChannel: 3 },
  18: { pinReg: 0x06, ddrReg: 0x07, portReg: 0x08, bit: 4, adcChannel: 4 },
  19: { pinReg: 0x06, ddrReg: 0x07, portReg: 0x08, bit: 5, adcChannel: 5 },
};

function stripComments(code: string): string {
  let out = "";
  let inStr = false;
  for (let i = 0; i < code.length; i++) {
    const ch = code[i]!;
    const next = code[i + 1];
    if (ch === "\"" && code[i - 1] !== "\\") {
      inStr = !inStr;
      out += ch;
    } else if (!inStr && ch === "/" && next === "/") {
      while (i < code.length && code[i] !== "\n") i++;
      out += "\n";
    } else if (!inStr && ch === "/" && next === "*") {
      i += 2;
      while (i < code.length && !(code[i] === "*" && code[i + 1] === "/")) i++;
      i++;
    } else {
      out += ch;
    }
  }
  return out;
}

function findMatchingDelim(src: string, openIdx: number, openCh: string, closeCh: string): number {
  let depth = 0;
  let inStr = false;
  for (let i = openIdx; i < src.length; i++) {
    const ch = src[i]!;
    if (ch === "\"" && src[i - 1] !== "\\") inStr = !inStr;
    if (inStr) continue;
    if (ch === openCh) depth++;
    else if (ch === closeCh) {
      depth--;
      if (depth === 0) return i;
    }
  }
  return src.length - 1;
}

function splitTopLevelArgs(raw: string): string[] {
  const args: string[] = [];
  let depth = 0;
  let inStr = false;
  let cur = "";
  for (let i = 0; i < raw.length; i++) {
    const ch = raw[i]!;
    if (ch === "\"" && raw[i - 1] !== "\\") {
      inStr = !inStr;
      cur += ch;
    } else if (!inStr && (ch === "(" || ch === "[")) {
      depth++;
      cur += ch;
    } else if (!inStr && (ch === ")" || ch === "]")) {
      depth--;
      cur += ch;
    } else if (!inStr && depth === 0 && ch === ",") {
      args.push(cur.trim());
      cur = "";
    } else {
      cur += ch;
    }
  }
  if (cur.trim().length > 0) args.push(cur.trim());
  return args;
}

type StmtNode =
  | { kind: "block"; stmts: StmtNode[] }
  | { kind: "if"; cond: string; thenBranch: StmtNode; elseBranch?: StmtNode }
  | { kind: "while"; cond: string; body: StmtNode }
  | { kind: "for"; init?: StmtNode; cond: string; step?: StmtNode; body: StmtNode }
  | { kind: "assign"; name: string; op: "=" | "+=" | "-=" | "++" | "--"; expr: string }
  | { kind: "call"; name: string; rawArgs: string[] }
  | { kind: "noop" };

function parseSingleStatement(raw: string): StmtNode {
  const stmt = raw.trim().replace(/;$/, "").trim();
  if (!stmt) return { kind: "noop" };

  const incM = /^([A-Za-z_]\w*)\s*(\+\+|--)$/.exec(stmt);
  if (incM) {
    return { kind: "assign", name: incM[1]!, op: incM[2] as "++" | "--", expr: "" };
  }

  const assignM =
    /^(?:(?:const\s+)?(?:int|long|float|bool|unsigned\s+long)\s+)?([A-Za-z_]\w*)\s*(\+=|-=|=)\s*(.+)$/.exec(
      stmt
    );
  if (assignM) {
    return {
      kind: "assign",
      name: assignM[1]!,
      op: assignM[2] as "=" | "+=" | "-=",
      expr: assignM[3]!,
    };
  }

  const callM = /^([A-Za-z_]\w*(?:\.[A-Za-z_]\w*)?)\s*\(([\s\S]*)\)$/.exec(stmt);
  if (callM) {
    return { kind: "call", name: callM[1]!, rawArgs: splitTopLevelArgs(callM[2]!) };
  }
  return { kind: "noop" };
}

function parseStatements(body: string): StmtNode[] {
  const out: StmtNode[] = [];
  let i = 0;
  const skipWs = () => {
    while (i < body.length && (/\s/.test(body[i]!) || body[i] === ";")) i++;
  };

  const parseOne = (): StmtNode => {
    skipWs();
    if (i >= body.length) return { kind: "noop" };
    if (body[i] === "{") {
      const close = findMatchingDelim(body, i, "{", "}");
      const inner = body.slice(i + 1, close);
      i = close + 1;
      return { kind: "block", stmts: parseStatements(inner) };
    }
    if (/^if\b/.test(body.slice(i)) && !/[A-Za-z0-9_]/.test(body[i + 2] ?? " ")) {
      const open = body.indexOf("(", i + 2);
      if (open >= 0) {
        const close = findMatchingDelim(body, open, "(", ")");
        const cond = body.slice(open + 1, close).trim();
        i = close + 1;
        const thenBranch = parseOne();
        skipWs();
        let elseBranch: StmtNode | undefined;
        if (/^else\b/.test(body.slice(i)) && !/[A-Za-z0-9_]/.test(body[i + 4] ?? " ")) {
          i += 4;
          elseBranch = parseOne();
        }
        return { kind: "if", cond, thenBranch, elseBranch };
      }
    }
    if (/^while\b/.test(body.slice(i)) && !/[A-Za-z0-9_]/.test(body[i + 5] ?? " ")) {
      const open = body.indexOf("(", i + 5);
      if (open >= 0) {
        const close = findMatchingDelim(body, open, "(", ")");
        const cond = body.slice(open + 1, close).trim();
        i = close + 1;
        return { kind: "while", cond, body: parseOne() };
      }
    }
    if (/^for\b/.test(body.slice(i)) && !/[A-Za-z0-9_]/.test(body[i + 3] ?? " ")) {
      const open = body.indexOf("(", i + 3);
      if (open >= 0) {
        const close = findMatchingDelim(body, open, "(", ")");
        const parts = body.slice(open + 1, close).split(";");
        i = close + 1;
        return {
          kind: "for",
          init: parts[0] ? parseSingleStatement(parts[0]) : undefined,
          cond: (parts[1] ?? "1").trim() || "1",
          step: parts[2] ? parseSingleStatement(parts[2]) : undefined,
          body: parseOne(),
        };
      }
    }

    const start = i;
    let inStr = false;
    let paren = 0;
    while (i < body.length) {
      const ch = body[i]!;
      if (ch === "\"" && body[i - 1] !== "\\") inStr = !inStr;
      if (!inStr) {
        if (ch === "(") paren++;
        else if (ch === ")") paren = Math.max(0, paren - 1);
        else if (ch === ";" && paren === 0) break;
      }
      i++;
    }
    const text = body.slice(start, i);
    if (body[i] === ";") i++;
    return parseSingleStatement(text);
  };

  while (i < body.length) {
    skipWs();
    if (i >= body.length) break;
    const node = parseOne();
    if (node.kind !== "noop") out.push(node);
  }
  return out;
}

function extractFunctionBody(cleanedCode: string, fnName: string): string {
  const re = new RegExp(`void\\s+${fnName}\\s*\\([^)]*\\)\\s*\\{`);
  const m = re.exec(cleanedCode);
  if (!m) return "";
  const openIdx = m.index + m[0].length - 1;
  const closeIdx = findMatchingDelim(cleanedCode, openIdx, "{", "}");
  return cleanedCode.slice(openIdx + 1, closeIdx);
}

/**
 * Compiles standard / Blockly Arduino Uno `.ino` C++ directly into a hardware-ready
 * ATmega328P Intel `.hex` binary inside the browser — zero `arduino-cli` or local files required.
 */
export function compileArduinoToHex(code: string): { hex: string } {
  const cleaned = stripComments(code);
  const setupStmts = parseStatements(extractFunctionBody(cleaned, "setup"));
  const loopStmts = parseStatements(extractFunctionBody(cleaned, "loop"));

  const asm = new AvrAssembler();
  const constConsts: Record<string, number> = {
    HIGH: 1,
    LOW: 0,
    true: 1,
    false: 0,
    LED_BUILTIN: 13,
    A0: 14,
    A1: 15,
    A2: 16,
    A3: 17,
    A4: 18,
    A5: 19,
  };
  const servoPinByVar: Record<string, number> = {};

  // Top-level integer declarations & constants
  const varAddr = new Map<string, number>();
  const varInit = new Map<string, number>();
  let nextSram = 0x0100;
  const ensureVar = (name: string): number => {
    let addr = varAddr.get(name);
    if (addr === undefined) {
      addr = nextSram;
      nextSram += 2;
      varAddr.set(name, addr);
    }
    return addr;
  };

  const beforeSetup = cleaned.split(/\bvoid\s+(?:setup|loop)\s*\(/)[0] ?? "";
  for (const line of beforeSetup.split(";")) {
    const m = /^\s*(?:const\s+)?(?:int|long|unsigned\s+long|bool)\s+([A-Za-z_]\w*)\s*=\s*(-?\d+|A[0-5]|LED_BUILTIN|HIGH|LOW)\s*$/.exec(
      line
    );
    if (m) {
      const val = constConsts[m[2]!] ?? Number.parseInt(m[2]!, 10);
      if (line.includes("const")) {
        constConsts[m[1]!] = val;
      } else {
        ensureVar(m[1]!);
        varInit.set(m[1]!, val);
      }
    }
  }

  const resolveConstPin = (raw: string): number => {
    const t = raw.trim();
    if (t in constConsts) return constConsts[t]!;
    if (/^D[0-9]+$/i.test(t)) return Number.parseInt(t.slice(1), 10);
    const n = Number.parseInt(t, 10);
    if (Number.isFinite(n)) return n;
    throw new Error(
      `Built-in browser compiler requires constant pin numbers (got "${t}").`
    );
  };

  // Boot Vector -> main
  asm.jmp("main");

  // --- Built-in Runtime Subroutines ---
  // __delay_ms(r25:r24 = ms): 16 MHz -> 4000 iterations * 4 cycles = 16000 cycles = 1ms
  asm.label("__delay_ms");
  asm.label("__delay_outer");
  // Check r24 | r25 == 0
  asm.mov(16, 24);
  asm.or(16, 25);
  asm.breq("__delay_done");
  asm.ldi(18, 0xa0); // 4000 = 0x0FA0
  asm.ldi(19, 0x0f);
  asm.label("__delay_inner");
  asm.subi(18, 1);
  asm.sbci(19, 0);
  asm.brne("__delay_inner");
  asm.subi(24, 1);
  asm.sbci(25, 0);
  asm.rjmp("__delay_outer");
  asm.label("__delay_done");
  asm.ret();

  // __delay_us(r25:r24 = us): 16 MHz -> 16 cycles/us (~4 inner loops of 4 cycles)
  asm.label("__delay_us");
  asm.mov(16, 24);
  asm.or(16, 25);
  asm.breq("__delay_us_done");
  asm.nop();
  asm.nop();
  asm.nop();
  asm.nop();
  asm.nop();
  asm.nop();
  asm.nop();
  asm.nop();
  asm.nop();
  asm.nop();
  asm.subi(24, 1);
  asm.sbci(25, 0);
  asm.rjmp("__delay_us");
  asm.label("__delay_us_done");
  asm.ret();

  // __serial_putc(r24 = byte)
  asm.label("__serial_putc");
  asm.lds(16, 0x00c0); // UCSR0A
  asm.sbrc(16, 5); // UDRE0
  asm.rjmp("__serial_tx_ready");
  asm.rjmp("__serial_putc");
  asm.label("__serial_tx_ready");
  asm.sts(0x00c6, 24); // UDR0
  asm.ret();

  // __serial_puts(Z = r31:r30 flash byte addr)
  asm.label("__serial_puts");
  asm.lpmZPlus(24);
  asm.cpi(24, 0);
  asm.breq("__serial_puts_done");
  asm.rcall("__serial_putc");
  asm.rjmp("__serial_puts");
  asm.label("__serial_puts_done");
  asm.ret();

  // __serial_print_int(r25:r24 signed 16-bit int)
  asm.label("__serial_print_int");
  asm.sbrs(25, 7);
  asm.rjmp("__spi_pos");
  asm.push(24);
  asm.push(25);
  asm.ldi(24, 45); // '-'
  asm.rcall("__serial_putc");
  asm.pop(25);
  asm.pop(24);
  // Negate r25:r24 = 0 - r25:r24
  asm.clr(16);
  asm.clr(17);
  asm.sub(16, 24);
  asm.sbc(17, 25);
  asm.mov(24, 16);
  asm.mov(25, 17);
  asm.label("__spi_pos");
  // Convert to decimal digits pushed on stack (max 5 digits)
  asm.ldi(20, 0); // digit count
  asm.label("__spi_div10");
  // Divide r25:r24 by 10 -> quotient in r23:r22, remainder in r21
  asm.clr(22);
  asm.clr(23);
  asm.clr(21);
  asm.ldi(18, 16);
  asm.label("__spi_div_bit");
  asm.add(24, 24);
  asm.adc(25, 25);
  asm.adc(21, 21);
  asm.cpi(21, 10);
  asm.brlt("__spi_div_no_sub");
  asm.subi(21, 10);
  asm.ldi(16, 1);
  asm.add(24, 16); // shift in 1 bit
  asm.label("__spi_div_no_sub");
  asm.subi(18, 1);
  asm.brne("__spi_div_bit");
  // Now r25:r24 holds quotient, r21 holds remainder
  asm.subi(21, 256 - 48); // r21 += '0'
  asm.push(21);
  asm.subi(20, 255); // count++
  asm.mov(16, 24);
  asm.or(16, 25);
  asm.brne("__spi_div10");
  asm.label("__spi_emit_digits");
  asm.pop(24);
  asm.rcall("__serial_putc");
  asm.subi(20, 1);
  asm.brne("__spi_emit_digits");
  asm.ret();

  // __analog_read(r24 = channel 0..5) -> r25:r24 = 0..1023
  asm.label("__analog_read");
  asm.ldi(16, 0x40);
  asm.or(16, 24);
  asm.sts(0x007c, 16); // ADMUX = AVcc + channel
  asm.ldi(16, 0xc7); // ADEN | ADSC | /128
  asm.sts(0x007a, 16);
  asm.label("__adc_wait");
  asm.lds(16, 0x007a);
  asm.sbrc(16, 6); // ADSC
  asm.rjmp("__adc_wait");
  asm.lds(24, 0x0078); // ADCL
  asm.lds(25, 0x0079); // ADCH
  asm.ret();

  // --- Expression Codegen (result in r25:r24) ---
  const emitExpr = (exprRaw: string): void => {
    const expr = exprRaw.trim();
    if (!expr) {
      asm.clr(24);
      asm.clr(25);
      return;
    }

    // Check top-level binary operators by precedence: ==, !=, <, <=, >, >=, +, -
    const splitTopOp = (ops: string[]): { op: string; left: string; right: string } | null => {
      let depth = 0;
      let inStr = false;
      for (let idx = expr.length - 1; idx >= 0; idx--) {
        const ch = expr[idx]!;
        if (ch === "\"" && expr[idx - 1] !== "\\") inStr = !inStr;
        if (inStr) continue;
        if (ch === ")") depth++;
        else if (ch === "(") depth--;
        if (depth !== 0) continue;
        for (const op of ops) {
          if (expr.slice(idx - op.length + 1, idx + 1) === op && idx - op.length + 1 > 0) {
            return {
              op,
              left: expr.slice(0, idx - op.length + 1).trim(),
              right: expr.slice(idx + 1).trim(),
            };
          }
        }
      }
      return null;
    };

    const cmp = splitTopOp(["==", "!=", "<=", ">=", "<", ">"]);
    if (cmp) {
      emitExpr(cmp.left);
      asm.push(24);
      asm.push(25);
      emitExpr(cmp.right);
      asm.pop(19);
      asm.pop(18);
      // Compare r19:r18 (left) vs r25:r24 (right)
      const trueLbl = asm.freshLabel("CMP_T");
      const endLbl = asm.freshLabel("CMP_E");
      asm.cp(18, 24);
      asm.cpc(19, 25);
      if (cmp.op === "==") asm.breq(trueLbl);
      else if (cmp.op === "!=") asm.brne(trueLbl);
      else if (cmp.op === "<") asm.brlt(trueLbl);
      else if (cmp.op === ">=") asm.brge(trueLbl);
      else if (cmp.op === ">") {
        // right < left
        asm.cp(24, 18);
        asm.cpc(25, 19);
        asm.brlt(trueLbl);
      } else if (cmp.op === "<=") {
        // right >= left
        asm.cp(24, 18);
        asm.cpc(25, 19);
        asm.brge(trueLbl);
      }
      asm.clr(24);
      asm.clr(25);
      asm.rjmp(endLbl);
      asm.label(trueLbl);
      asm.ldi(24, 1);
      asm.clr(25);
      asm.label(endLbl);
      return;
    }

    const addSub = splitTopOp(["+", "-"]);
    if (addSub) {
      emitExpr(addSub.left);
      asm.push(24);
      asm.push(25);
      emitExpr(addSub.right);
      asm.pop(19);
      asm.pop(18);
      if (addSub.op === "+") {
        asm.add(18, 24);
        asm.adc(19, 25);
      } else {
        asm.sub(18, 24);
        asm.sbc(19, 25);
      }
      asm.mov(24, 18);
      asm.mov(25, 19);
      return;
    }

    // Parenthesized expression
    if (expr.startsWith("(") && findMatchingDelim(expr, 0, "(", ")") === expr.length - 1) {
      emitExpr(expr.slice(1, -1));
      return;
    }

    // digitalRead(pin)
    const drM = /^digitalRead\s*\((.+)\)$/.exec(expr);
    if (drM) {
      const pinNum = resolveConstPin(drM[1]!);
      const hw = UNO_PIN_MAP[pinNum];
      if (!hw) throw new Error(`Unsupported pin ${pinNum} in digitalRead().`);
      const hiLbl = asm.freshLabel("DR_HI");
      const endLbl = asm.freshLabel("DR_END");
      asm.sbic(hw.pinReg, hw.bit);
      asm.rjmp(hiLbl);
      asm.clr(24);
      asm.clr(25);
      asm.rjmp(endLbl);
      asm.label(hiLbl);
      asm.ldi(24, 1);
      asm.clr(25);
      asm.label(endLbl);
      return;
    }

    // analogRead(A0..A5)
    const arM = /^analogRead\s*\((.+)\)$/.exec(expr);
    if (arM) {
      const pinNum = resolveConstPin(arM[1]!);
      const hw = UNO_PIN_MAP[pinNum];
      if (!hw || hw.adcChannel === undefined) {
        throw new Error(`Pin ${arM[1]} is not an analog input (A0–A5).`);
      }
      asm.ldi(24, hw.adcChannel);
      asm.call("__analog_read");
      return;
    }

    // Serial.available()
    if (/^Serial\.available\s*\(\s*\)$/.test(expr)) {
      const availLbl = asm.freshLabel("SER_AV");
      const doneLbl = asm.freshLabel("SER_AV_E");
      asm.lds(16, 0x00c0); // UCSR0A
      asm.sbrc(16, 7); // RXC0
      asm.rjmp(availLbl);
      asm.clr(24);
      asm.clr(25);
      asm.rjmp(doneLbl);
      asm.label(availLbl);
      asm.ldi(24, 1);
      asm.clr(25);
      asm.label(doneLbl);
      return;
    }

    // Serial.read()
    if (/^Serial\.read\s*\(\s*\)$/.test(expr)) {
      const hasLbl = asm.freshLabel("SER_RD");
      const doneLbl = asm.freshLabel("SER_RD_E");
      asm.lds(16, 0x00c0); // UCSR0A
      asm.sbrc(16, 7); // RXC0
      asm.rjmp(hasLbl);
      asm.ldi(24, 0xff); // -1
      asm.ldi(25, 0xff);
      asm.rjmp(doneLbl);
      asm.label(hasLbl);
      asm.lds(24, 0x00c6); // UDR0
      asm.clr(25);
      asm.label(doneLbl);
      return;
    }

    // pulseIn(pin, HIGH) -> measures pulse width in ~us
    const piM = /^pulseIn\s*\((.+)\)$/.exec(expr);
    if (piM) {
      const args = splitTopLevelArgs(piM[1]!);
      const pinNum = resolveConstPin(args[0] ?? "7");
      const hw = UNO_PIN_MAP[pinNum];
      if (!hw) throw new Error(`Unsupported pin ${pinNum} in pulseIn().`);
      const waitHi = asm.freshLabel("PI_WH");
      const countLbl = asm.freshLabel("PI_CNT");
      const doneLbl = asm.freshLabel("PI_DONE");
      asm.cbi(hw.ddrReg, hw.bit);
      asm.clr(24);
      asm.clr(25);
      // Wait for rising edge (with bounded timeout in r20:r21)
      asm.ldi(20, 0xff);
      asm.ldi(21, 0x3f);
      asm.label(waitHi);
      asm.sbis(hw.pinReg, hw.bit);
      asm.rjmp(countLbl);
      asm.subi(20, 1);
      asm.sbci(21, 0);
      asm.brne(waitHi);
      asm.rjmp(doneLbl);
      // Count HIGH duration in ~2us ticks
      asm.label(countLbl);
      asm.sbic(hw.pinReg, hw.bit);
      asm.rjmp(doneLbl);
      asm.ldi(16, 2);
      asm.clr(17);
      asm.add(24, 16);
      asm.adc(25, 17);
      asm.nop();
      asm.nop();
      asm.rjmp(countLbl);
      asm.label(doneLbl);
      return;
    }

    // map(val, 0, 1023, 0, 255) -> fast >> 2 for standard ADC->PWM, or fallback
    const mapM = /^map\s*\((.+)\)$/.exec(expr);
    if (mapM) {
      const args = splitTopLevelArgs(mapM[1]!);
      emitExpr(args[0] ?? "0");
      if (args[2] === "1023" && args[4] === "255") {
        // Right shift 10-bit (r25:r24) by 2 -> divide by 4
        for (let s = 0; s < 2; s++) {
          // LSR r25, ROR r24
          asm.emit(0x9406 | (25 << 4));
          asm.emit(0x9407 | (24 << 4));
        }
      }
      return;
    }

    // Numeric / constant literal
    if (expr in constConsts) {
      const v = constConsts[expr]!;
      asm.ldi(24, v & 0xff);
      asm.ldi(25, (v >> 8) & 0xff);
      return;
    }
    if (/^-?\d+$/.test(expr)) {
      const v = Number.parseInt(expr, 10) & 0xffff;
      asm.ldi(24, v & 0xff);
      asm.ldi(25, (v >> 8) & 0xff);
      return;
    }

    // Variable lookup
    if (/^[A-Za-z_]\w*$/.test(expr)) {
      const addr = ensureVar(expr);
      asm.lds(24, addr);
      asm.lds(25, addr + 1);
      return;
    }

    asm.clr(24);
    asm.clr(25);
  };

  const emitStmt = (node: StmtNode): void => {
    if (node.kind === "noop") return;
    if (node.kind === "block") {
      for (const s of node.stmts) emitStmt(s);
      return;
    }
    if (node.kind === "assign") {
      const addr = ensureVar(node.name);
      if (node.op === "++" || node.op === "--") {
        asm.lds(24, addr);
        asm.lds(25, addr + 1);
        if (node.op === "++") {
          asm.ldi(16, 1);
          asm.clr(17);
          asm.add(24, 16);
          asm.adc(25, 17);
        } else {
          asm.subi(24, 1);
          asm.sbci(25, 0);
        }
        asm.sts(addr, 24);
        asm.sts(addr + 1, 25);
      } else {
        emitExpr(node.expr);
        if (node.op === "+=" || node.op === "-=") {
          asm.lds(18, addr);
          asm.lds(19, addr + 1);
          if (node.op === "+=") {
            asm.add(18, 24);
            asm.adc(19, 25);
          } else {
            asm.sub(18, 24);
            asm.sbc(19, 25);
          }
          asm.mov(24, 18);
          asm.mov(25, 19);
        }
        asm.sts(addr, 24);
        asm.sts(addr + 1, 25);
      }
      return;
    }
    if (node.kind === "if") {
      const elseLbl = asm.freshLabel("ELSE");
      const endLbl = asm.freshLabel("ENDIF");
      emitExpr(node.cond);
      asm.mov(16, 24);
      asm.or(16, 25);
      const skipLbl = asm.freshLabel("IF_GO");
      asm.brne(skipLbl);
      asm.jmp(elseLbl);
      asm.label(skipLbl);
      emitStmt(node.thenBranch);
      asm.jmp(endLbl);
      asm.label(elseLbl);
      if (node.elseBranch) emitStmt(node.elseBranch);
      asm.label(endLbl);
      return;
    }
    if (node.kind === "while") {
      const topLbl = asm.freshLabel("WHILE");
      const endLbl = asm.freshLabel("ENDW");
      asm.label(topLbl);
      emitExpr(node.cond);
      asm.mov(16, 24);
      asm.or(16, 25);
      const goLbl = asm.freshLabel("W_GO");
      asm.brne(goLbl);
      asm.jmp(endLbl);
      asm.label(goLbl);
      emitStmt(node.body);
      asm.jmp(topLbl);
      asm.label(endLbl);
      return;
    }
    if (node.kind === "for") {
      if (node.init) emitStmt(node.init);
      const topLbl = asm.freshLabel("FOR");
      const endLbl = asm.freshLabel("ENDF");
      asm.label(topLbl);
      emitExpr(node.cond);
      asm.mov(16, 24);
      asm.or(16, 25);
      const goLbl = asm.freshLabel("F_GO");
      asm.brne(goLbl);
      asm.jmp(endLbl);
      asm.label(goLbl);
      emitStmt(node.body);
      if (node.step) emitStmt(node.step);
      asm.jmp(topLbl);
      asm.label(endLbl);
      return;
    }
    if (node.kind === "call") {
      const { name, rawArgs } = node;
      if (name === "pinMode") {
        const pinNum = resolveConstPin(rawArgs[0] ?? "13");
        const hw = UNO_PIN_MAP[pinNum];
        if (!hw) throw new Error(`Unsupported pin ${pinNum} in pinMode().`);
        const mode = (rawArgs[1] ?? "INPUT").trim();
        if (mode === "OUTPUT") {
          asm.sbi(hw.ddrReg, hw.bit);
        } else if (mode === "INPUT_PULLUP") {
          asm.cbi(hw.ddrReg, hw.bit);
          asm.sbi(hw.portReg, hw.bit);
        } else {
          asm.cbi(hw.ddrReg, hw.bit);
          asm.cbi(hw.portReg, hw.bit);
        }
      } else if (name === "digitalWrite") {
        const pinNum = resolveConstPin(rawArgs[0] ?? "13");
        const hw = UNO_PIN_MAP[pinNum];
        if (!hw) throw new Error(`Unsupported pin ${pinNum} in digitalWrite().`);
        const valRaw = (rawArgs[1] ?? "LOW").trim();
        if (valRaw === "HIGH" || valRaw === "1") {
          asm.sbi(hw.portReg, hw.bit);
        } else if (valRaw === "LOW" || valRaw === "0") {
          asm.cbi(hw.portReg, hw.bit);
        } else {
          emitExpr(valRaw);
          const lowLbl = asm.freshLabel("DW_LO");
          const endLbl = asm.freshLabel("DW_END");
          asm.mov(16, 24);
          asm.or(16, 25);
          asm.breq(lowLbl);
          asm.sbi(hw.portReg, hw.bit);
          asm.rjmp(endLbl);
          asm.label(lowLbl);
          asm.cbi(hw.portReg, hw.bit);
          asm.label(endLbl);
        }
      } else if (name === "analogWrite") {
        const pinNum = resolveConstPin(rawArgs[0] ?? "9");
        const hw = UNO_PIN_MAP[pinNum];
        if (!hw?.pwmTimer) {
          throw new Error(`Pin ${pinNum} does not support hardware PWM (use 3, 5, 6, 9, 10, 11).`);
        }
        emitExpr(rawArgs[1] ?? "0");
        asm.sbi(hw.ddrReg, hw.bit);
        asm.lds(16, hw.pwmTimer.tccrA);
        asm.ldi(17, hw.pwmTimer.tccrAVal);
        asm.or(16, 17);
        asm.sts(hw.pwmTimer.tccrA, 16);
        asm.ldi(16, hw.pwmTimer.tccrBVal);
        asm.sts(hw.pwmTimer.tccrB, 16);
        asm.sts(hw.pwmTimer.ocr, 24);
      } else if (name === "delay") {
        emitExpr(rawArgs[0] ?? "1000");
        asm.call("__delay_ms");
      } else if (name === "delayMicroseconds") {
        emitExpr(rawArgs[0] ?? "10");
        asm.call("__delay_us");
      } else if (name === "tone") {
        const pinNum = resolveConstPin(rawArgs[0] ?? "8");
        const hw = UNO_PIN_MAP[pinNum];
        if (!hw) throw new Error(`Unsupported pin ${pinNum} in tone().`);
        const freq = Math.max(50, Math.min(8000, Number.parseInt((rawArgs[1] ?? "440").trim(), 10) || 440));
        const durMs = Math.max(20, Math.min(2000, Number.parseInt((rawArgs[2] ?? "120").trim(), 10) || 120));
        const halfPeriodUs = Math.max(60, Math.round(500_000 / freq));
        const cycles = Math.max(1, Math.round((durMs * 1000) / (halfPeriodUs * 2)));
        asm.sbi(hw.ddrReg, hw.bit);
        const loopLbl = asm.freshLabel("TONE");
        asm.ldi(22, cycles & 0xff);
        asm.ldi(23, (cycles >> 8) & 0xff);
        asm.label(loopLbl);
        asm.sbi(hw.portReg, hw.bit);
        asm.ldi(24, halfPeriodUs & 0xff);
        asm.ldi(25, (halfPeriodUs >> 8) & 0xff);
        asm.call("__delay_us");
        asm.cbi(hw.portReg, hw.bit);
        asm.ldi(24, halfPeriodUs & 0xff);
        asm.ldi(25, (halfPeriodUs >> 8) & 0xff);
        asm.call("__delay_us");
        asm.subi(22, 1);
        asm.sbci(23, 0);
        const doneLbl = asm.freshLabel("TONE_D");
        asm.breq(doneLbl);
        asm.jmp(loopLbl);
        asm.label(doneLbl);
      } else if (name === "noTone") {
        const pinNum = resolveConstPin(rawArgs[0] ?? "8");
        const hw = UNO_PIN_MAP[pinNum];
        if (hw) asm.cbi(hw.portReg, hw.bit);
      } else if (name.endsWith(".attach")) {
        const varName = name.slice(0, -".attach".length);
        const pinNum = resolveConstPin(rawArgs[0] ?? "9");
        const hw = UNO_PIN_MAP[pinNum];
        if (!hw) throw new Error(`Unsupported pin ${pinNum} in Servo.attach().`);
        servoPinByVar[varName] = pinNum;
        asm.sbi(hw.ddrReg, hw.bit);
      } else if (name.endsWith(".write")) {
        const varName = name.slice(0, -".write".length);
        const pinNum = servoPinByVar[varName] ?? 9;
        const hw = UNO_PIN_MAP[pinNum];
        if (!hw) throw new Error(`Unsupported pin ${pinNum} in Servo.write().`);
        const angle = Math.max(0, Math.min(180, Number.parseInt((rawArgs[0] ?? "90").trim(), 10) || 90));
        const pulseUs = Math.round(544 + (angle / 180) * 1856);
        asm.sbi(hw.ddrReg, hw.bit);
        const srvLbl = asm.freshLabel("SRV");
        asm.ldi(22, 10);
        asm.label(srvLbl);
        asm.sbi(hw.portReg, hw.bit);
        asm.ldi(24, pulseUs & 0xff);
        asm.ldi(25, (pulseUs >> 8) & 0xff);
        asm.call("__delay_us");
        asm.cbi(hw.portReg, hw.bit);
        asm.ldi(24, 18);
        asm.ldi(25, 0);
        asm.call("__delay_ms");
        asm.subi(22, 1);
        asm.brne(srvLbl);
      } else if (name === "Serial.begin") {
        const baud = Number.parseInt((rawArgs[0] ?? "9600").trim(), 10) || 9600;
        const ubrr = baud === 115200 ? 16 : 103;
        if (baud === 115200) {
          asm.ldi(16, 0x02); // U2X0
          asm.sts(0x00c0, 16);
        } else {
          asm.clr(16);
          asm.sts(0x00c0, 16);
        }
        asm.ldi(16, (ubrr >> 8) & 0xff);
        asm.sts(0x00c5, 16);
        asm.ldi(16, ubrr & 0xff);
        asm.sts(0x00c4, 16);
        asm.ldi(16, 0x18); // RXEN0 | TXEN0
        asm.sts(0x00c1, 16);
        asm.ldi(16, 0x06); // 8N1
        asm.sts(0x00c2, 16);
      } else if (name === "Serial.print" || name === "Serial.println") {
        const arg = (rawArgs[0] ?? "").trim();
        if (arg.startsWith("\"") && arg.endsWith("\"")) {
          const str = arg.slice(1, -1).replace(/\\n/g, "\n").replace(/\\r/g, "\r");
          const lbl = asm.internString(str);
          asm.ldiLabelLo(30, lbl);
          asm.ldiLabelHi(31, lbl);
          asm.call("__serial_puts");
        } else if (arg.length > 0) {
          emitExpr(arg);
          asm.call("__serial_print_int");
        }
        if (name === "Serial.println") {
          asm.ldi(24, 13);
          asm.call("__serial_putc");
          asm.ldi(24, 10);
          asm.call("__serial_putc");
        }
      }
    }
  };

  // --- Main Entrypoint ---
  asm.label("main");
  // Initialize stack pointer to RAMEND (0x08FF)
  asm.ldi(16, 0xff);
  asm.out_(0x3d, 16); // SPL
  asm.ldi(16, 0x08);
  asm.out_(0x3e, 16); // SPH

  // Initialize SRAM variables
  for (const [varName, addr] of varAddr.entries()) {
    const initVal = (varInit.get(varName) ?? 0) & 0xffff;
    asm.ldi(16, initVal & 0xff);
    asm.sts(addr, 16);
    asm.ldi(16, (initVal >> 8) & 0xff);
    asm.sts(addr + 1, 16);
  }

  for (const s of setupStmts) {
    emitStmt(s);
  }

  asm.label("main_loop");
  for (const s of loopStmts) {
    emitStmt(s);
  }
  asm.jmp("main_loop");

  return { hex: asm.toIntelHex() };
}
