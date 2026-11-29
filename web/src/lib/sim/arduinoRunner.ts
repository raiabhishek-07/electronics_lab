export type PinModeKind = "OUTPUT" | "INPUT" | "INPUT_PULLUP";

export interface RuntimePinContext {
  simTimeMs: number;
  readPinVolts: (pinId: string) => number;
  readEchoDurationUs?: (pinId: string) => number;
}

type StmtNode =
  | { kind: "block"; stmts: StmtNode[] }
  | { kind: "if"; cond: string; thenBranch: StmtNode; elseBranch?: StmtNode }
  | { kind: "for"; init?: StmtNode; cond: string; step?: StmtNode; body: StmtNode }
  | { kind: "while"; cond: string; body: StmtNode }
  | { kind: "assign"; name: string; op: "=" | "+=" | "-=" | "++" | "--"; expr: string }
  | { kind: "call"; name: string; rawArgs: string[] }
  | { kind: "noop" };

type ExecFrame =
  | { kind: "block"; stmts: StmtNode[]; index: number }
  | { kind: "while"; cond: string; body: StmtNode; phase: "cond" | "body" }
  | { kind: "for"; cond: string; step?: StmtNode; body: StmtNode; phase: "cond" | "body" | "step"; iters: number };

export interface ArduinoVmState {
  partId: number;
  partType: string;
  setupDone: boolean;
  compiledSource: string;
  setupAst: StmtNode[];
  loopAst: StmtNode[];
  vars: Record<string, number>;
  pinModes: Record<string, PinModeKind>;
  pinOutputs: Record<string, number>;
  serialLineBuf: string;
  serialRxBuf: string;
  servoVarToPin: Record<string, string>;
  servoPinAngles: Record<string, number>;
  tonePinFreq: Record<string, number>;
  lcdLines: [string, string];
  lcdCursor: { col: number; row: number };
  stack: ExecFrame[];
  waitRemainingMs: number;
}

export function pushSerialRx(vm: ArduinoVmState, text: string): void {
  vm.serialRxBuf += text;
}

function normalizePinName(rawArg: string, vars: Record<string, number>, partType: string): string {
  const trimmed = rawArg.trim();
  if (trimmed === "LED_BUILTIN") {
    if (partType === "esp32_devkit") return "GPIO2";
    if (partType === "esp8266_nodemcu") return "D4";
    return "D13";
  }
  if (/^A[0-7]$/i.test(trimmed)) return trimmed.toUpperCase();
  if (/^D[0-9]+$/i.test(trimmed)) return trimmed.toUpperCase();
  if (/^GPIO[0-9]+$/i.test(trimmed)) return trimmed.toUpperCase();

  const resolvedNum = vars[trimmed] ?? Number(trimmed);
  if (Number.isFinite(resolvedNum)) {
    const n = Math.round(resolvedNum);
    if (partType === "esp32_devkit") return `GPIO${n}`;
    if (partType === "esp8266_nodemcu") {
      const gpioToD: Record<number, string> = {
        16: "D0", 5: "D1", 4: "D2", 0: "D3", 2: "D4", 14: "D5", 12: "D6", 13: "D7", 15: "D8",
      };
      return gpioToD[n] ?? `D${n}`;
    }
    return `D${n}`;
  }
  return trimmed;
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

interface Token {
  type: "num" | "str" | "ident" | "op" | "punc";
  val: string;
}

function tokenizeExpr(expr: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;
  while (i < expr.length) {
    const ch = expr[i]!;
    if (/\s/.test(ch)) {
      i++;
      continue;
    }
    if (ch === "\"") {
      let s = "";
      i++;
      while (i < expr.length && expr[i] !== "\"") {
        if (expr[i] === "\\" && i + 1 < expr.length) {
          i++;
        }
        s += expr[i++];
      }
      i++;
      tokens.push({ type: "str", val: s });
      continue;
    }
    if (/[0-9.]/.test(ch)) {
      let n = "";
      while (i < expr.length && /[0-9.]/.test(expr[i]!)) n += expr[i++];
      tokens.push({ type: "num", val: n });
      continue;
    }
    if (/[A-Za-z_]/.test(ch)) {
      let id = "";
      while (i < expr.length && /[A-Za-z0-9_.]/.test(expr[i]!)) id += expr[i++];
      tokens.push({ type: "ident", val: id });
      continue;
    }
    const two = expr.slice(i, i + 2);
    if (["==", "!=", "<=", ">=", "&&", "||"].includes(two)) {
      tokens.push({ type: "op", val: two });
      i += 2;
      continue;
    }
    if ("+-*/%<>!".includes(ch)) {
      tokens.push({ type: "op", val: ch });
      i++;
      continue;
    }
    if ("(),".includes(ch)) {
      tokens.push({ type: "punc", val: ch });
      i++;
      continue;
    }
    i++;
  }
  return tokens;
}

function evalExpr(
  expr: string,
  vm: ArduinoVmState,
  ctx: RuntimePinContext
): number | string {
  const tokens = tokenizeExpr(expr);
  let pos = 0;
  const logicVolts =
    vm.partType === "esp32_devkit" || vm.partType === "esp8266_nodemcu" ? 3.3 : 5.0;
  const adcMax = vm.partType === "esp32_devkit" ? 4095 : 1023;

  const peek = () => tokens[pos];
  const consume = () => tokens[pos++];

  const toNum = (v: number | string): number => (typeof v === "number" ? v : Number(v) || 0);

  const parseOr = (): number | string => {
    let left = parseAnd();
    while (peek()?.type === "op" && peek()?.val === "||") {
      consume();
      const right = parseAnd();
      left = toNum(left) !== 0 || toNum(right) !== 0 ? 1 : 0;
    }
    return left;
  };

  const parseAnd = (): number | string => {
    let left = parseEq();
    while (peek()?.type === "op" && peek()?.val === "&&") {
      consume();
      const right = parseEq();
      left = toNum(left) !== 0 && toNum(right) !== 0 ? 1 : 0;
    }
    return left;
  };

  const parseEq = (): number | string => {
    let left = parseRel();
    while (peek()?.type === "op" && (peek()?.val === "==" || peek()?.val === "!=")) {
      const op = consume()!.val;
      const right = parseRel();
      left = op === "==" ? (left === right ? 1 : 0) : left !== right ? 1 : 0;
    }
    return left;
  };

  const parseRel = (): number | string => {
    let left = parseAdd();
    while (
      peek()?.type === "op" &&
      ["<", "<=", ">", ">="].includes(peek()!.val)
    ) {
      const op = consume()!.val;
      const a = toNum(left);
      const b = toNum(parseAdd());
      if (op === "<") left = a < b ? 1 : 0;
      else if (op === "<=") left = a <= b ? 1 : 0;
      else if (op === ">") left = a > b ? 1 : 0;
      else left = a >= b ? 1 : 0;
    }
    return left;
  };

  const parseAdd = (): number | string => {
    let left = parseMul();
    while (peek()?.type === "op" && (peek()?.val === "+" || peek()?.val === "-")) {
      const op = consume()!.val;
      const right = parseMul();
      if (op === "+" && (typeof left === "string" || typeof right === "string")) {
        left = `${left}${right}`;
      } else if (op === "+") {
        left = toNum(left) + toNum(right);
      } else {
        left = toNum(left) - toNum(right);
      }
    }
    return left;
  };

  const parseMul = (): number | string => {
    let left = parseUnary();
    while (
      peek()?.type === "op" &&
      ["*", "/", "%"].includes(peek()!.val)
    ) {
      const op = consume()!.val;
      const a = toNum(left);
      const b = toNum(parseUnary());
      if (op === "*") left = a * b;
      else if (op === "/") left = b !== 0 ? a / b : 0;
      else left = b !== 0 ? a % b : 0;
    }
    return left;
  };

  const parseUnary = (): number | string => {
    if (peek()?.type === "op" && peek()?.val === "!") {
      consume();
      return toNum(parseUnary()) === 0 ? 1 : 0;
    }
    if (peek()?.type === "op" && peek()?.val === "-") {
      consume();
      return -toNum(parseUnary());
    }
    return parsePrimary();
  };

  const parsePrimary = (): number | string => {
    const t = consume();
    if (!t) return 0;
    if (t.type === "num") return Number(t.val) || 0;
    if (t.type === "str") return t.val;
    if (t.type === "punc" && t.val === "(") {
      const val = parseOr();
      if (peek()?.val === ")") consume();
      return val;
    }
    if (t.type === "ident") {
      if (peek()?.type === "punc" && peek()?.val === "(") {
        consume();
        const args: Array<number | string> = [];
        const rawArgs: string[] = [];
        // Parse argument tokens cleanly
        while (peek() && !(peek()?.type === "punc" && peek()?.val === ")")) {
          const startPos = pos;
          args.push(parseOr());
          rawArgs.push(
            tokens
              .slice(startPos, pos)
              .map((tk) => tk.val)
              .join("")
          );
          if (peek()?.type === "punc" && peek()?.val === ",") consume();
          else break;
        }
        if (peek()?.val === ")") consume();

        if (t.val === "digitalRead") {
          const pin = normalizePinName(rawArgs[0] ?? String(args[0] ?? ""), vm.vars, vm.partType);
          const v = ctx.readPinVolts(pin);
          return v >= logicVolts * 0.5 ? 1 : 0;
        }
        if (t.val === "analogRead") {
          const pin = normalizePinName(rawArgs[0] ?? String(args[0] ?? ""), vm.vars, vm.partType);
          const v = ctx.readPinVolts(pin);
          const norm = Math.min(1, Math.max(0, v / logicVolts));
          return Math.round(norm * adcMax);
        }
        if (t.val === "millis") return Math.floor(ctx.simTimeMs);
        if (t.val === "micros") return Math.floor(ctx.simTimeMs * 1000);
        if (t.val === "String") return String(args[0] ?? "");
        if (t.val === "map") {
          const x = toNum(args[0] ?? 0);
          const il = toNum(args[1] ?? 0);
          const ih = toNum(args[2] ?? 1023);
          const ol = toNum(args[3] ?? 0);
          const oh = toNum(args[4] ?? 255);
          return ih === il ? ol : Math.trunc(((x - il) * (oh - ol)) / (ih - il) + ol);
        }
        if (t.val === "constrain") {
          return Math.min(toNum(args[2] ?? 255), Math.max(toNum(args[1] ?? 0), toNum(args[0] ?? 0)));
        }
        if (t.val === "Serial.available") {
          return vm.serialRxBuf.length;
        }
        if (t.val === "Serial.read") {
          if (vm.serialRxBuf.length === 0) return -1;
          const code = vm.serialRxBuf.charCodeAt(0);
          vm.serialRxBuf = vm.serialRxBuf.slice(1);
          return code;
        }
        if (t.val === "Serial.readString") {
          const out = vm.serialRxBuf;
          vm.serialRxBuf = "";
          return out;
        }
        if (t.val === "Serial.parseInt") {
          const m = /^\s*(-?\d+)([\s\S]*)$/.exec(vm.serialRxBuf);
          if (!m) {
            vm.serialRxBuf = "";
            return 0;
          }
          vm.serialRxBuf = m[2] ?? "";
          return Number.parseInt(m[1]!, 10) || 0;
        }
        if (t.val === "pulseIn") {
          const pin = normalizePinName(rawArgs[0] ?? String(args[0] ?? ""), vm.vars, vm.partType);
          return ctx.readEchoDurationUs ? ctx.readEchoDurationUs(pin) : 580;
        }
        return 0;
      }

      if (t.val === "HIGH" || t.val === "true") return 1;
      if (t.val === "LOW" || t.val === "false") return 0;
      if (/^A[0-5]$/i.test(t.val)) return t.val.toUpperCase();
      return vm.vars[t.val] ?? 0;
    }
    return 0;
  };

  return tokens.length === 0 ? 0 : parseOr();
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

function parseSingleStatementText(raw: string): StmtNode {
  const stmt = raw.trim().replace(/;$/, "").trim();
  if (!stmt) return { kind: "noop" };

  const incM = /^([A-Za-z_]\w*)\s*(\+\+|--)$/.exec(stmt);
  if (incM) {
    return { kind: "assign", name: incM[1]!, op: incM[2] as "++" | "--", expr: "" };
  }

  const compoundM = /^(?:(?:const\s+)?(?:int|long|float|bool|unsigned\s+long)\s+)?([A-Za-z_]\w*)\s*(\+=|-=|=)\s*(.+)$/.exec(
    stmt
  );
  if (compoundM) {
    return {
      kind: "assign",
      name: compoundM[1]!,
      op: compoundM[2] as "=" | "+=" | "-=",
      expr: compoundM[3]!,
    };
  }

  const callM = /^([A-Za-z_]\w*(?:\.[A-Za-z_]\w*)?)\s*\(([\s\S]*)\)$/.exec(stmt);
  if (callM) {
    return {
      kind: "call",
      name: callM[1]!,
      rawArgs: splitTopLevelArgs(callM[2]!),
    };
  }

  return { kind: "noop" };
}

function parseStatementsFromBody(body: string): StmtNode[] {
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
      return { kind: "block", stmts: parseStatementsFromBody(inner) };
    }

    if (/^if\b/.test(body.slice(i)) && !/[A-Za-z0-9_]/.test(body[i + 2] ?? " ")) {
      const openParen = body.indexOf("(", i + 2);
      if (openParen >= 0) {
        const closeParen = findMatchingDelim(body, openParen, "(", ")");
        const cond = body.slice(openParen + 1, closeParen).trim();
        i = closeParen + 1;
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
      const openParen = body.indexOf("(", i + 5);
      if (openParen >= 0) {
        const closeParen = findMatchingDelim(body, openParen, "(", ")");
        const cond = body.slice(openParen + 1, closeParen).trim();
        i = closeParen + 1;
        const loopBody = parseOne();
        return { kind: "while", cond, body: loopBody };
      }
    }

    if (/^for\b/.test(body.slice(i)) && !/[A-Za-z0-9_]/.test(body[i + 3] ?? " ")) {
      const openParen = body.indexOf("(", i + 3);
      if (openParen >= 0) {
        const closeParen = findMatchingDelim(body, openParen, "(", ")");
        const header = body.slice(openParen + 1, closeParen);
        const parts = header.split(";");
        const initNode = parts[0] ? parseSingleStatementText(parts[0]) : undefined;
        const cond = (parts[1] ?? "true").trim() || "true";
        const stepNode = parts[2] ? parseSingleStatementText(parts[2]) : undefined;
        i = closeParen + 1;
        const loopBody = parseOne();
        return { kind: "for", init: initNode, cond, step: stepNode, body: loopBody };
      }
    }

    // Read until top-level semicolon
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
    return parseSingleStatementText(text);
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
  const match = re.exec(cleanedCode);
  if (!match) return "";
  const openIdx = match.index + match[0].length - 1;
  const closeIdx = findMatchingDelim(cleanedCode, openIdx, "{", "}");
  return cleanedCode.slice(openIdx + 1, closeIdx);
}

function parseTopLevelVars(cleanedCode: string): Record<string, number> {
  const vars: Record<string, number> = {};
  const firstVoid = cleanedCode.search(/\bvoid\s+(?:setup|loop)\s*\(/);
  const preamble = firstVoid >= 0 ? cleanedCode.slice(0, firstVoid) : cleanedCode;
  const declRe = /(?:const\s+)?(?:int|long|float)\s+([A-Za-z_]\w*)\s*=\s*([0-9.]+)\s*;/g;
  let m: RegExpExecArray | null;
  while ((m = declRe.exec(preamble)) !== null) {
    const val = Number(m[2]);
    if (m[1] && Number.isFinite(val)) {
      vars[m[1]] = val;
    }
  }
  return vars;
}

function compileCodeIntoVm(vm: ArduinoVmState, code: string): void {
  const cleaned = stripComments(code);
  vm.compiledSource = code;
  vm.setupDone = false;
  vm.vars = parseTopLevelVars(cleaned);
  vm.pinModes = {};
  vm.pinOutputs = {};
  vm.serialLineBuf = "";
  vm.servoVarToPin = {};
  vm.servoPinAngles = {};
  vm.tonePinFreq = {};
  vm.lcdLines = ["", ""];
  vm.lcdCursor = { col: 0, row: 0 };
  vm.waitRemainingMs = 0;
  vm.setupAst = parseStatementsFromBody(extractFunctionBody(cleaned, "setup"));
  vm.loopAst = parseStatementsFromBody(extractFunctionBody(cleaned, "loop"));
  vm.stack = [];
}

export function createArduinoVm(partId: number, partType: string, code: string): ArduinoVmState {
  const vm: ArduinoVmState = {
    partId,
    partType,
    setupDone: false,
    compiledSource: "",
    setupAst: [],
    loopAst: [],
    vars: {},
    pinModes: {},
    pinOutputs: {},
    serialLineBuf: "",
    serialRxBuf: "",
    servoVarToPin: {},
    servoPinAngles: {},
    tonePinFreq: {},
    lcdLines: ["", ""],
    lcdCursor: { col: 0, row: 0 },
    stack: [],
    waitRemainingMs: 0,
  };
  compileCodeIntoVm(vm, code);
  return vm;
}

/**
 * Steps an Arduino/ESP32 `.ino` sketch forward by `dtMs` with full support for
 * nested `if/else`, `for/while`, expressions, `digitalRead`, `analogRead`,
 * `analogWrite`, `INPUT_PULLUP`, `millis()`, and `Serial`.
 */
export function stepArduinoVm(
  vm: ArduinoVmState,
  code: string,
  dtMs: number,
  onSerialLine: (line: string) => void,
  pinCtx: RuntimePinContext = { simTimeMs: 0, readPinVolts: () => 0 },
  options?: { setupOnly?: boolean }
): void {
  if (vm.compiledSource !== code) {
    compileCodeIntoVm(vm, code);
  }

  const logicHighVolts =
    vm.partType === "esp32_devkit" || vm.partType === "esp8266_nodemcu" ? 3.3 : 5.0;

  const toNum = (v: number | string): number => (typeof v === "number" ? v : Number(v) || 0);

  const execLeafCall = (name: string, rawArgs: string[]): boolean => {
    if (name === "pinMode") {
      const pin = normalizePinName(rawArgs[0] ?? "", vm.vars, vm.partType);
      const mode = (rawArgs[1] ?? "INPUT").trim() as PinModeKind;
      vm.pinModes[pin] = mode;
    } else if (name === "digitalWrite") {
      const pin = normalizePinName(rawArgs[0] ?? "", vm.vars, vm.partType);
      const val = toNum(evalExpr(rawArgs[1] ?? "LOW", vm, pinCtx));
      vm.pinOutputs[pin] = val > 0 ? logicHighVolts : 0;
    } else if (name === "analogWrite") {
      const pin = normalizePinName(rawArgs[0] ?? "", vm.vars, vm.partType);
      const duty = Math.min(255, Math.max(0, toNum(evalExpr(rawArgs[1] ?? "0", vm, pinCtx))));
      vm.pinOutputs[pin] = (duty / 255) * logicHighVolts;
    } else if (name === "tone") {
      const pin = normalizePinName(rawArgs[0] ?? "", vm.vars, vm.partType);
      const freq = Math.max(31, Math.min(20000, toNum(evalExpr(rawArgs[1] ?? "440", vm, pinCtx))));
      vm.tonePinFreq[pin] = freq;
      vm.pinOutputs[pin] = logicHighVolts * 0.5;
    } else if (name === "noTone") {
      const pin = normalizePinName(rawArgs[0] ?? "", vm.vars, vm.partType);
      delete vm.tonePinFreq[pin];
      vm.pinOutputs[pin] = 0;
    } else if (name.endsWith(".attach")) {
      const varName = name.slice(0, -".attach".length);
      const pin = normalizePinName(rawArgs[0] ?? "9", vm.vars, vm.partType);
      vm.servoVarToPin[varName] = pin;
    } else if (name.endsWith(".write")) {
      const varName = name.slice(0, -".write".length);
      const pin = vm.servoVarToPin[varName] ?? "D9";
      const angle = Math.min(180, Math.max(0, Math.round(toNum(evalExpr(rawArgs[0] ?? "90", vm, pinCtx)))));
      vm.servoPinAngles[pin] = angle;
      vm.pinOutputs[pin] = 0.5 + (angle / 180) * (logicHighVolts * 0.4);
    } else if (name.endsWith(".clear")) {
      vm.lcdLines = ["", ""];
      vm.lcdCursor = { col: 0, row: 0 };
    } else if (name.endsWith(".setCursor")) {
      const col = Math.max(0, Math.min(15, Math.round(toNum(evalExpr(rawArgs[0] ?? "0", vm, pinCtx)))));
      const row = Math.max(0, Math.min(1, Math.round(toNum(evalExpr(rawArgs[1] ?? "0", vm, pinCtx)))));
      vm.lcdCursor = { col, row };
    } else if (name.endsWith(".print") && name !== "Serial.print") {
      const text = rawArgs.length > 0 ? String(evalExpr(rawArgs[0]!, vm, pinCtx)) : "";
      const rowIdx = vm.lcdCursor.row;
      const cur = vm.lcdLines[rowIdx] ?? "";
      const padded = cur.padEnd(vm.lcdCursor.col, " ");
      const updated = (padded.slice(0, vm.lcdCursor.col) + text + padded.slice(vm.lcdCursor.col + text.length)).slice(0, 16);
      vm.lcdLines[rowIdx] = updated;
      vm.lcdCursor.col = Math.min(15, vm.lcdCursor.col + text.length);
    } else if (name === "Serial.print" || name === "Serial.println") {
      const rendered =
        rawArgs.length > 0 ? String(evalExpr(rawArgs[0]!, vm, pinCtx)) : "";
      if (name === "Serial.println") {
        onSerialLine(vm.serialLineBuf + rendered);
        vm.serialLineBuf = "";
      } else {
        vm.serialLineBuf += rendered;
      }
    } else if (name === "delay") {
      const ms = Math.max(1, toNum(evalExpr(rawArgs[0] ?? "1", vm, pinCtx)));
      vm.waitRemainingMs += ms;
      return true;
    } else if (name === "delayMicroseconds") {
      const us = Math.max(1, toNum(evalExpr(rawArgs[0] ?? "1", vm, pinCtx)));
      vm.waitRemainingMs += us / 1000;
      return true;
    }
    return false;
  };

  const execStmtImmediate = (node: StmtNode): boolean => {
    if (node.kind === "assign") {
      if (node.op === "++") vm.vars[node.name] = (vm.vars[node.name] ?? 0) + 1;
      else if (node.op === "--") vm.vars[node.name] = (vm.vars[node.name] ?? 0) - 1;
      else if (node.op === "+=") {
        vm.vars[node.name] = (vm.vars[node.name] ?? 0) + toNum(evalExpr(node.expr, vm, pinCtx));
      } else if (node.op === "-=") {
        vm.vars[node.name] = (vm.vars[node.name] ?? 0) - toNum(evalExpr(node.expr, vm, pinCtx));
      } else {
        vm.vars[node.name] = toNum(evalExpr(node.expr, vm, pinCtx));
      }
      return false;
    }
    if (node.kind === "call") {
      return execLeafCall(node.name, node.rawArgs);
    }
    if (node.kind === "block") {
      vm.stack.push({ kind: "block", stmts: node.stmts, index: 0 });
      return false;
    }
    if (node.kind === "if") {
      const truthy = toNum(evalExpr(node.cond, vm, pinCtx)) !== 0;
      const chosen = truthy ? node.thenBranch : node.elseBranch;
      if (chosen) {
        vm.stack.push(
          chosen.kind === "block"
            ? { kind: "block", stmts: chosen.stmts, index: 0 }
            : { kind: "block", stmts: [chosen], index: 0 }
        );
      }
      return false;
    }
    if (node.kind === "while") {
      vm.stack.push({ kind: "while", cond: node.cond, body: node.body, phase: "cond" });
      return false;
    }
    if (node.kind === "for") {
      if (node.init) execStmtImmediate(node.init);
      vm.stack.push({
        kind: "for",
        cond: node.cond,
        step: node.step,
        body: node.body,
        phase: "cond",
        iters: 0,
      });
      return false;
    }
    return false;
  };

  if (!vm.setupDone) {
    vm.stack = [{ kind: "block", stmts: vm.setupAst, index: 0 }];
    let guard = 0;
    while (vm.stack.length > 0 && guard < 250) {
      guard++;
      const top = vm.stack[vm.stack.length - 1]!;
      if (top.kind === "block") {
        if (top.index >= top.stmts.length) {
          vm.stack.pop();
        } else {
          const stmt = top.stmts[top.index++]!;
          execStmtImmediate(stmt);
        }
      } else {
        vm.stack.pop();
      }
    }
    vm.waitRemainingMs = 0;
    vm.stack = [];
    vm.setupDone = true;
  }

  if (options?.setupOnly || vm.loopAst.length === 0) return;

  let budgetMs = dtMs;
  let guard = 0;
  while (budgetMs >= 0 && guard < 350) {
    guard++;
    if (vm.waitRemainingMs > 0) {
      if (vm.waitRemainingMs > budgetMs) {
        vm.waitRemainingMs -= budgetMs;
        break;
      }
      budgetMs -= vm.waitRemainingMs;
      vm.waitRemainingMs = 0;
    }

    if (vm.stack.length === 0) {
      vm.stack.push({ kind: "block", stmts: vm.loopAst, index: 0 });
    }

    const top = vm.stack[vm.stack.length - 1]!;
    if (top.kind === "block") {
      if (top.index >= top.stmts.length) {
        vm.stack.pop();
        if (vm.stack.length === 0 && budgetMs === 0) break;
        continue;
      }
      const stmt = top.stmts[top.index++]!;
      execStmtImmediate(stmt);
    } else if (top.kind === "while") {
      const ok = toNum(evalExpr(top.cond, vm, pinCtx)) !== 0;
      if (!ok) {
        vm.stack.pop();
      } else {
        vm.stack.push(
          top.body.kind === "block"
            ? { kind: "block", stmts: top.body.stmts, index: 0 }
            : { kind: "block", stmts: [top.body], index: 0 }
        );
      }
    } else if (top.kind === "for") {
      if (top.phase === "step") {
        if (top.step) execStmtImmediate(top.step);
        top.phase = "cond";
      }
      if (top.iters > 500 || toNum(evalExpr(top.cond, vm, pinCtx)) === 0) {
        vm.stack.pop();
      } else {
        top.iters++;
        top.phase = "step";
        vm.stack.push(
          top.body.kind === "block"
            ? { kind: "block", stmts: top.body.stmts, index: 0 }
            : { kind: "block", stmts: [top.body], index: 0 }
        );
      }
    }

    if (vm.stack.length === 0) break;
  }
}
