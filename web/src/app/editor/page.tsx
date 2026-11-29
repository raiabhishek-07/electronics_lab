import type { Metadata } from "next";
import { WasmEditorHost } from "@/components/studio/WasmEditorHost";
import { SITE_CONFIG } from "@/config/site";
import { hasLocalWasmBinary } from "@/lib/engine/wasmStatus";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Circuit Studio",
  description: `Interactive breadboard, schematic, and PCB studio powered by ${SITE_CONFIG.companyName}.`,
};

interface EditorPageProps {
  searchParams: Promise<{ example?: string; project?: string }>;
}

export default async function EditorPage({ searchParams }: EditorPageProps) {
  const params = await searchParams;
  const parsedExample = params.example !== undefined ? Number(params.example) : 4;
  const initialExample =
    Number.isInteger(parsedExample) && parsedExample >= 0 && parsedExample <= 6 ? parsedExample : 4;

  const localWasmReady = hasLocalWasmBinary();

  return (
    <div className="flex h-[calc(100dvh-58px)] w-full flex-col overflow-hidden px-2.5 py-1.5">
      <WasmEditorHost
        localWasmReady={localWasmReady}
        initialExample={initialExample}
        initialProjectId={params.project}
      />
    </div>
  );
}
