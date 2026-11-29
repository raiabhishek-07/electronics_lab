"use client";

import { loader } from "@monaco-editor/react";
import * as monaco from "monaco-editor";
import { registerArduinoMonacoSupport } from "./arduinoLanguage";

let initialized = false;

/**
 * Configures `@monaco-editor/react` to use the locally bundled `monaco-editor`
 * package with a self-origin Blob worker so zero external CDNs are requested
 * under strict `'self'` CSP.
 */
export function ensureSelfHostedMonaco(): typeof monaco {
  if (!initialized && typeof window !== "undefined") {
    initialized = true;
    const globalObj = window as unknown as {
      MonacoEnvironment?: {
        getWorker: () => Worker;
      };
    };

    if (!globalObj.MonacoEnvironment) {
      globalObj.MonacoEnvironment = {
        getWorker: () => {
          const workerSource = "self.onmessage = function() {};";
          const blob = new Blob([workerSource], { type: "application/javascript" });
          const url = URL.createObjectURL(blob);
          return new Worker(url);
        },
      };
    }

    loader.config({ monaco });
    registerArduinoMonacoSupport(monaco);
  }
  return monaco;
}
