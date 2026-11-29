"use client";

import React, { useEffect, useState } from "react";
import {
  ArrowLeft,
  CheckCircle2,
  Loader2,
  Play,
  RotateCcw,
  Sparkles,
  Square,
} from "lucide-react";
import { NativeStudioWorkspace } from "@/components/studio/NativeStudioWorkspace";
import type { Course, CourseChapter } from "@/data/catalog";
import {
  buildChapterStarterDoc,
  resolveChapterSolutionDoc,
} from "@/lib/courses/chapterLabBuilder";
import { studioStore, useStudioStore } from "@/stores/useStudioStore";

interface CourseLabStudioProps {
  readonly course: Course;
  readonly chapter: CourseChapter;
  readonly onBackToGuide?: () => void;
}

export function CourseLabStudio({ course, chapter, onBackToGuide }: CourseLabStudioProps) {
  const [solutionChapterId, setSolutionChapterId] = useState<string | null>(null);
  const [loadingSolution, setLoadingSolution] = useState(false);
  const solutionLoaded = solutionChapterId === chapter.id;

  const simulationState = useStudioStore((s) => s.simulationState);
  const startSimulation = useStudioStore((s) => s.startSimulation);
  const stopSimulation = useStudioStore((s) => s.stopSimulation);

  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, []);

  useEffect(() => {
    const starterDoc = buildChapterStarterDoc(course, chapter);
    studioStore.getState().stopSimulation();
    studioStore.getState().loadDezDocument(starterDoc, null);

    return () => {
      studioStore.getState().stopSimulation();
    };
  }, [course, chapter]);

  function handleResetBlank() {
    const starterDoc = buildChapterStarterDoc(course, chapter);
    stopSimulation();
    studioStore.getState().loadDezDocument(starterDoc, null);
    setSolutionChapterId(null);
  }

  async function handleCheckFinalCircuit() {
    setLoadingSolution(true);
    try {
      stopSimulation();
      const solutionDoc = await resolveChapterSolutionDoc(course, chapter);
      studioStore.getState().loadDezDocument(solutionDoc, null);
      startSimulation();
      setSolutionChapterId(chapter.id);
    } finally {
      setLoadingSolution(false);
    }
  }

  const isRunning = simulationState === "running";

  return (
    <div
      className="fixed inset-x-0 bottom-0 top-[57px] z-20 flex flex-col gap-1.5 overflow-hidden px-2.5 py-1.5"
      style={{ backgroundColor: "var(--bg)" }}
    >
      {/* Compact Single-Line Lab Action Bar */}
      <div
        className="flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3 py-1.5 shadow-sm"
        style={{
          borderColor: "var(--border)",
          backgroundColor: "var(--surface)",
        }}
      >
        <div className="flex min-w-0 items-center gap-2.5">
          {onBackToGuide && (
            <button
              type="button"
              onClick={onBackToGuide}
              className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors hover:border-[var(--accent)]"
              style={{
                borderColor: "var(--border)",
                backgroundColor: "var(--surface-muted)",
              }}
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Lesson Guide
            </button>
          )}
          <span className="truncate text-xs font-bold">
            Ch {chapter.number}: {chapter.title}
          </span>
          {solutionLoaded && (
            <span className="hidden items-center gap-1 rounded-full bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-500 sm:inline-flex">
              <CheckCircle2 className="h-3 w-3" />
              Final circuit simulating
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => (isRunning ? stopSimulation() : startSimulation())}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1 text-xs font-bold text-white transition-opacity hover:opacity-90"
            style={{ backgroundColor: isRunning ? "#ef4444" : "#10b981" }}
          >
            {isRunning ? (
              <>
                <Square className="h-3 w-3 fill-current" />
                Stop Simulation
              </>
            ) : (
              <>
                <Play className="h-3 w-3 fill-current" />
                Simulate
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleResetBlank}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors hover:border-[var(--accent)]"
            style={{
              borderColor: "var(--border)",
              backgroundColor: "var(--surface-muted)",
            }}
          >
            <RotateCcw className="h-3 w-3" />
            Reset Blank Lab
          </button>

          <button
            type="button"
            disabled={loadingSolution}
            onClick={() => void handleCheckFinalCircuit()}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1 text-xs font-bold text-white shadow-sm transition-opacity hover:opacity-90 disabled:opacity-60"
            style={{ backgroundColor: "var(--accent)" }}
          >
            {loadingSolution ? (
              <Loader2 className="h-3 w-3 animate-spin" />
            ) : (
              <Sparkles className="h-3 w-3" />
            )}
            Check Final Circuit
          </button>
        </div>
      </div>

      {/* Full-Height Cloned Circuit Studio Workspace (zero outer scroll) */}
      <div className="min-h-0 flex-1">
        <NativeStudioWorkspace fullHeight />
      </div>
    </div>
  );
}
