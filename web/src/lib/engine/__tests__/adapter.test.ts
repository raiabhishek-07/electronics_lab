import { describe, expect, it } from "vitest";
import { SITE_CONFIG } from "@/config/site";
import { localWasmAdapter, WasmIframeAdapter } from "../wasmIframeAdapter";

describe("Seko Labs Engine Adapter & Site Configuration", () => {
  it("exposes Seko Labs company branding in SITE_CONFIG", () => {
    expect(SITE_CONFIG.companyName).toBe("Seko Labs");
    expect(SITE_CONFIG.productName).toContain("Seko Labs");
    expect(SITE_CONFIG.navLinks.length).toBeGreaterThanOrEqual(4);
  });

  it("builds valid launch URLs for self-hosted app and embed modes", () => {
    expect(localWasmAdapter.buildLaunchUrl({ exampleIndex: 4, view: "breadboard", simulate: true })).toBe(
      "/wasm/app/index.html#example=4&view=breadboard&sim=1"
    );
    expect(
      localWasmAdapter.buildLaunchUrl({ encodedData: "xyz", view: "pcb", embed: true })
    ).toBe("/wasm/embed/index.html#d=xyz&view=pcb");
  });

  it("normalizes trailing slashes in adapter baseUrl", () => {
    const adapter = new WasmIframeAdapter("https://studio.sekolabs.com/wasm/");
    expect(adapter.buildLaunchUrl({ exampleIndex: 1 })).toBe(
      "https://studio.sekolabs.com/wasm/app/index.html#example=1"
    );
  });
});
