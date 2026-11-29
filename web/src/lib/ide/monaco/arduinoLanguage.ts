import type * as monacoNs from "monaco-editor";
import type { ResolvedBoardPinHint } from "@/lib/ide/circuitPinHints";

let registered = false;
let currentPinHints: ResolvedBoardPinHint[] = [];

export function updateMonacoPinHints(hints: ResolvedBoardPinHint[]): void {
  currentPinHints = hints;
}

const ARDUINO_API_SNIPPETS: ReadonlyArray<{
  label: string;
  insertText: string;
  detail: string;
  doc: string;
}> = [
  {
    label: "pinMode",
    insertText: "pinMode(${1:13}, ${2:OUTPUT});",
    detail: "void pinMode(uint8_t pin, uint8_t mode)",
    doc: "Configures the specified pin to behave as OUTPUT, INPUT, or INPUT_PULLUP.",
  },
  {
    label: "digitalWrite",
    insertText: "digitalWrite(${1:13}, ${2:HIGH});",
    detail: "void digitalWrite(uint8_t pin, uint8_t val)",
    doc: "Write a HIGH (5V / 3.3V) or LOW (0V) value to a digital pin.",
  },
  {
    label: "digitalRead",
    insertText: "digitalRead(${1:2})",
    detail: "int digitalRead(uint8_t pin)",
    doc: "Reads the value from a specified digital pin (HIGH or LOW).",
  },
  {
    label: "analogWrite",
    insertText: "analogWrite(${1:9}, ${2:128});",
    detail: "void analogWrite(uint8_t pin, int val)",
    doc: "Writes an analog PWM wave (0 to 255) to a PWM-capable pin.",
  },
  {
    label: "analogRead",
    insertText: "analogRead(${1:A0})",
    detail: "int analogRead(uint8_t pin)",
    doc: "Reads the analog voltage on an ADC pin (0-1023 on Uno, 0-4095 on ESP32).",
  },
  {
    label: "Serial.begin",
    insertText: "Serial.begin(${1:9600});",
    detail: "void Serial.begin(unsigned long baud)",
    doc: "Sets the data rate in bits per second (baud) for serial transmission.",
  },
  {
    label: "Serial.println",
    insertText: "Serial.println(${1:\"Hello\"});",
    detail: "size_t Serial.println(val)",
    doc: "Prints data to the serial port followed by a newline.",
  },
  {
    label: "delay",
    insertText: "delay(${1:500});",
    detail: "void delay(unsigned long ms)",
    doc: "Pauses the sketch for the amount of time (in milliseconds).",
  },
  {
    label: "millis",
    insertText: "millis()",
    detail: "unsigned long millis()",
    doc: "Returns the number of milliseconds since the board began running.",
  },
  {
    label: "map",
    insertText: "map(${1:val}, ${2:0}, ${3:1023}, ${4:0}, ${5:255})",
    detail: "long map(long value, fromLow, fromHigh, toLow, toHigh)",
    doc: "Re-maps a number from one range to another.",
  },
];

export function registerArduinoMonacoSupport(monaco: typeof monacoNs): void {
  if (registered) return;
  registered = true;

  monaco.languages.registerCompletionItemProvider("cpp", {
    provideCompletionItems: (model, position) => {
      const word = model.getWordUntilPosition(position);
      const range: monacoNs.IRange = {
        startLineNumber: position.lineNumber,
        endLineNumber: position.lineNumber,
        startColumn: word.startColumn,
        endColumn: word.endColumn,
      };

      const apiSuggestions: monacoNs.languages.CompletionItem[] = ARDUINO_API_SNIPPETS.map(
        (item) => ({
          label: item.label,
          kind: monaco.languages.CompletionItemKind.Function,
          insertText: item.insertText,
          insertTextRules: monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
          detail: item.detail,
          documentation: item.doc,
          range,
        })
      );

      const pinSuggestions: monacoNs.languages.CompletionItem[] = currentPinHints.map((hint) => ({
        label: hint.displayLabel,
        kind: monaco.languages.CompletionItemKind.Constant,
        insertText: hint.cppToken,
        detail: `Pin ${hint.pinId}`,
        documentation:
          hint.connectedDevices.length > 0
            ? `Connected to: ${hint.connectedDevices.join(", ")}`
            : `Board pin ${hint.pinId}`,
        range,
      }));

      return { suggestions: [...pinSuggestions, ...apiSuggestions] };
    },
  });

  monaco.languages.registerHoverProvider("cpp", {
    provideHover: (model, position) => {
      const word = model.getWordAtPosition(position);
      if (!word) return null;
      const apiMatch = ARDUINO_API_SNIPPETS.find((item) => item.label === word.word);
      if (!apiMatch) return null;
      return {
        contents: [
          { value: `\`\`\`cpp\n${apiMatch.detail}\n\`\`\`` },
          { value: apiMatch.doc },
        ],
      };
    },
  });
}
