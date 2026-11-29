"use client";

import dynamic from "next/dynamic";

const CursorBot = dynamic(
  () => import("./CursorBot").then((m) => m.CursorBot),
  { ssr: false }
);

export function CursorBotLoader() {
  return <CursorBot />;
}
