import type { Metadata } from "next";
import { ProjectWorkspace } from "@/components/workspace/ProjectWorkspace";
import { SITE_CONFIG } from "@/config/site";
import { hasLocalWasmBinary } from "@/lib/engine/wasmStatus";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Workspace",
  description: `Manage, validate, inspect BOMs, and share .dez circuit designs in ${SITE_CONFIG.companyName} Workspace.`,
};

export default function ProjectsPage() {
  const localWasmReady = hasLocalWasmBinary();
  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <ProjectWorkspace localWasmReady={localWasmReady} />
    </div>
  );
}
