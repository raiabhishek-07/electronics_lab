"use client";

import React, { useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
  Circle,
  Clock,
  Code2,
  Cpu,
  Lightbulb,
  Lock,
  Play,
  ShoppingBag,
  Sparkles,
  Wrench,
} from "lucide-react";
import { type Course, formatINR, getKitById } from "@/data/catalog";
import { useStudentStore } from "@/stores/useStudentStore";

const CourseLabStudio = dynamic(
  () => import("./CourseLabStudio").then((m) => m.CourseLabStudio),
  {
    ssr: false,
    loading: () => (
      <div
        className="flex min-h-[540px] items-center justify-center rounded-2xl border text-xs font-medium"
        style={{ borderColor: "var(--border)", color: "var(--text-muted)" }}
      >
        Loading Interactive Circuit Lab...
      </div>
    ),
  }
);

export function CourseChapterPlayer({ course }: { course: Course }) {
  const [activeChapterId, setActiveChapterId] = useState(course.chapters[0]?.id ?? "");
  const [activeTab, setActiveTab] = useState<"guide" | "lab">("guide");

  const unlockedCourseSlugs = useStudentStore((s) => s.unlockedCourseSlugs);
  const completedChaptersMap = useStudentStore((s) => s.completedChapters);
  const toggleChapterComplete = useStudentStore((s) => s.toggleChapterComplete);

  const isUnlocked = unlockedCourseSlugs.includes(course.slug);
  const completedIds = completedChaptersMap[course.slug] ?? [];
  const kit = getKitById(course.pairedKitId);

  const activeIndex = Math.max(
    0,
    course.chapters.findIndex((c) => c.id === activeChapterId)
  );
  const activeChapter = course.chapters[activeIndex] ?? course.chapters[0]!;
  const canViewActive = Boolean(activeChapter.isFreePreview || isUnlocked);
  const isChapterDone = completedIds.includes(activeChapter.id);
  const allCompleted = completedIds.length === course.chapters.length;
  const nextChapter = course.chapters[activeIndex + 1];

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8">
      {/* Breadcrumb & Course Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <Link
          href="/courses"
          className="inline-flex items-center gap-1.5 text-xs font-semibold hover:underline"
          style={{ color: "var(--text-muted)" }}
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          All Courses
        </Link>

        {kit && (
          <Link
            href="/store"
            className="inline-flex items-center gap-2 rounded-xl border px-3.5 py-1.5 text-xs font-semibold transition-colors hover:border-[var(--accent)]"
            style={{ borderColor: "var(--border)", backgroundColor: "var(--surface)" }}
          >
            <ShoppingBag className="h-3.5 w-3.5" style={{ color: course.accent }} />
            Paired Kit: {kit.name} ({formatINR(kit.priceInr)})
          </Link>
        )}
      </div>

      <section
        className="rounded-3xl border p-6"
        style={{
          borderColor: "var(--border)",
          background: "var(--gradient-courses)",
        }}
      >
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className="rounded-full px-2.5 py-0.5 text-[11px] font-bold text-white"
                style={{ backgroundColor: course.accent }}
              >
                {course.category}
              </span>
              <span
                className="rounded-full border px-2.5 py-0.5 text-[11px] font-semibold"
                style={{ borderColor: "var(--border)", backgroundColor: "var(--surface)" }}
              >
                {course.level}
              </span>
              <span className="text-xs font-medium" style={{ color: "var(--text-muted)" }}>
                {course.totalHours} · {course.codeLanguages}
              </span>
            </div>
            <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">
              {course.title}
            </h1>
            <p className="max-w-3xl text-sm" style={{ color: "var(--text-muted)" }}>
              {course.summary}
            </p>
          </div>

          <div
            className="min-w-[190px] rounded-2xl border p-3.5"
            style={{ borderColor: "var(--border)", backgroundColor: "var(--surface)" }}
          >
            <p className="text-[11px] font-bold uppercase tracking-wider" style={{ color: "var(--text-muted)" }}>
              Course Progress
            </p>
            <p className="mt-1 text-lg font-extrabold">
              {completedIds.length} / {course.chapters.length} Chapters
            </p>
            <div
              className="mt-2 h-1.5 w-full overflow-hidden rounded-full"
              style={{ backgroundColor: "var(--surface-muted)" }}
            >
              <div
                className="h-full rounded-full transition-all"
                style={{
                  width: `${Math.round((completedIds.length / course.chapters.length) * 100)}%`,
                  backgroundColor: course.accent,
                }}
              />
            </div>
          </div>
        </div>
      </section>

      {allCompleted && (
        <div
          className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border p-4"
          style={{
            borderColor: "#10b981",
            backgroundColor: "rgba(16,185,129,0.08)",
          }}
        >
          <div className="flex items-center gap-3">
            <Award className="h-6 w-6 text-emerald-500" />
            <div>
              <p className="text-sm font-bold text-emerald-500">
                Course Completed! Great work!
              </p>
              <p className="text-xs" style={{ color: "var(--text-muted)" }}>
                You finished all {course.chapters.length} chapters of {course.title}. Keep building
                your own custom circuits in Circuit Studio!
              </p>
            </div>
          </div>
          <Link
            href="/editor"
            className="rounded-xl bg-emerald-500 px-4 py-2 text-xs font-bold text-white hover:opacity-90"
          >
            Open Circuit Studio
          </Link>
        </div>
      )}

      {/* Main Split: Chapter Plan Sidebar + Active Chapter Content */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left Sidebar: Chapter Plan */}
        {!(activeTab === "lab" && canViewActive) && (
          <aside className="space-y-2 lg:col-span-4">
            <h2 className="px-1 text-xs font-bold uppercase tracking-wider" style={{ color: "var(--text-muted)" }}>
              Chapter Plan
            </h2>
            <div className="max-h-[760px] space-y-2 overflow-y-auto pr-1">
              {course.chapters.map((ch) => {
                const active = ch.id === activeChapter.id;
                const done = completedIds.includes(ch.id);
                const locked = !ch.isFreePreview && !isUnlocked;

                return (
                  <button
                    key={ch.id}
                    type="button"
                    onClick={() => {
                      setActiveChapterId(ch.id);
                      setActiveTab("guide");
                    }}
                    className="flex w-full cursor-pointer items-start gap-3 rounded-2xl border p-3.5 text-left transition-all"
                    style={{
                      borderColor: active ? course.accent : "var(--border)",
                      backgroundColor: active ? "var(--surface)" : "var(--surface-muted)",
                      boxShadow: active ? `0 0 0 1px ${course.accent}` : "none",
                    }}
                  >
                    <div className="mt-0.5 shrink-0">
                      {done ? (
                        <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                      ) : locked ? (
                        <Lock className="h-4 w-4" style={{ color: "var(--text-muted)" }} />
                      ) : (
                        <Circle className="h-4 w-4" style={{ color: course.accent }} />
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-bold" style={{ color: course.accent }}>
                          Chapter {ch.number}
                        </span>
                        {ch.isFreePreview ? (
                          <span className="rounded bg-emerald-500/10 px-1.5 py-0.5 text-[10px] font-bold text-emerald-500">
                            FREE
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[10px]" style={{ color: "var(--text-muted)" }}>
                            <Clock className="h-3 w-3" />
                            {ch.durationMinutes}m
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 text-xs font-bold leading-snug">{ch.title}</p>
                      {ch.module && (
                        <p className="mt-0.5 truncate text-[10px]" style={{ color: "var(--text-muted)" }}>
                          {ch.module}
                        </p>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </aside>
        )}

        {/* Right Main Area: Active Chapter */}
        <main
          className={`rounded-3xl border p-6 sm:p-8 ${
            activeTab === "lab" && canViewActive ? "lg:col-span-12" : "lg:col-span-8"
          }`}
          style={{ borderColor: "var(--border)", backgroundColor: "var(--surface)" }}
        >
          {!canViewActive ? (
            <div className="flex flex-col items-center justify-center space-y-5 py-14 text-center">
              <div
                className="flex h-14 w-14 items-center justify-center rounded-2xl"
                style={{ backgroundColor: "var(--accent-soft)", color: "var(--accent)" }}
              >
                <Lock className="h-7 w-7" />
              </div>
              <div className="max-w-md space-y-2">
                <h2 className="text-xl font-extrabold">
                  Chapter {activeChapter.number}: {activeChapter.title}
                </h2>
                <p className="text-sm leading-relaxed" style={{ color: "var(--text-muted)" }}>
                  Chapter 1 of every course is free. A confirmed physical kit order includes its
                  full course — or you can try demo checkout in the Store to unlock this course on
                  this device.
                </p>
              </div>
              <div className="flex flex-wrap justify-center gap-3">
                <Link
                  href="/store"
                  className="inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-bold text-white"
                  style={{ backgroundColor: "var(--accent)" }}
                >
                  <Sparkles className="h-4 w-4" />
                  Unlock in Store (Demo / WhatsApp)
                </Link>
                <button
                  type="button"
                  onClick={() => setActiveChapterId(course.chapters[0]!.id)}
                  className="cursor-pointer rounded-xl border px-4 py-2.5 text-sm font-semibold"
                  style={{ borderColor: "var(--border)" }}
                >
                  Back to Free Chapter 1
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-6">
              {/* Chapter Title & Studio Launch */}
              <div className="flex flex-wrap items-start justify-between gap-4 border-b pb-5" style={{ borderColor: "var(--border)" }}>
                <div className="space-y-1">
                  <div className="flex items-center gap-2 text-xs font-bold" style={{ color: course.accent }}>
                    <span>Chapter {activeChapter.number}</span>
                    <span>·</span>
                    <span>{activeChapter.durationMinutes} min</span>
                    {activeChapter.isFreePreview && (
                      <span className="rounded bg-emerald-500/10 px-2 py-0.5 text-[10px] text-emerald-500">
                        FREE PREVIEW
                      </span>
                    )}
                  </div>
                  <h2 className="text-2xl font-extrabold">{activeChapter.title}</h2>
                  <p className="text-sm" style={{ color: "var(--text-muted)" }}>
                    <strong>Goal:</strong> {activeChapter.objective}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setActiveTab("guide")}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-bold transition-colors"
                    style={{
                      borderColor: activeTab === "guide" ? "var(--accent)" : "var(--border)",
                      backgroundColor: activeTab === "guide" ? "var(--accent-soft)" : "var(--surface-muted)",
                      color: activeTab === "guide" ? "var(--accent)" : "var(--text)",
                    }}
                  >
                    <BookOpen className="h-3.5 w-3.5" />
                    Lesson Guide
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab("lab")}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold text-white shadow-sm transition-opacity hover:opacity-90"
                    style={{
                      backgroundColor: activeTab === "lab" ? course.accent : "var(--accent)",
                    }}
                  >
                    <Play className="h-3.5 w-3.5 fill-current" />
                    {activeTab === "lab" ? "Circuit Lab Active" : "Open Circuit Lab"}
                  </button>
                </div>
              </div>

              {activeTab === "lab" ? (
                <CourseLabStudio
                  course={course}
                  chapter={activeChapter}
                  onBackToGuide={() => setActiveTab("guide")}
                />
              ) : (
                <>

              {/* Components Needed */}
              <div className="max-h-[760px] space-y-2 overflow-y-auto pr-1">
                <h3 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider" style={{ color: "var(--text-muted)" }}>
                  <Cpu className="h-3.5 w-3.5" style={{ color: course.accent }} />
                  Components Needed
                </h3>
                <div className="flex flex-wrap gap-2">
                  {activeChapter.components.map((comp) => (
                    <span
                      key={comp}
                      className="rounded-lg border px-3 py-1 text-xs font-semibold"
                      style={{
                        borderColor: "var(--border)",
                        backgroundColor: "var(--surface-muted)",
                      }}
                    >
                      {comp}
                    </span>
                  ))}
                </div>
              </div>

              {/* Concept & Theory */}
              <div
                className="space-y-2 rounded-2xl border p-4"
                style={{ borderColor: "var(--border)", backgroundColor: "var(--surface-muted)" }}
              >
                <h3 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider" style={{ color: course.accent }}>
                  <Lightbulb className="h-3.5 w-3.5" />
                  How It Works
                </h3>
                <p className="text-sm leading-relaxed">{activeChapter.theory}</p>
                {activeChapter.schematicExplanation && (
                  <div className="mt-2 border-t pt-2.5 text-xs leading-relaxed" style={{ borderColor: "var(--border)", color: "var(--text-muted)" }}>
                    <strong style={{ color: "var(--text)" }}>Schematic Breakdown: </strong>
                    {activeChapter.schematicExplanation}
                  </div>
                )}
              </div>

              {/* Lab Procedure & Expected Answer */}
              {activeChapter.labSteps && activeChapter.labSteps.length > 0 && (
                <div
                  className="space-y-2.5 rounded-2xl border p-4"
                  style={{ borderColor: "var(--border)", backgroundColor: "var(--surface-muted)" }}
                >
                  <h3 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider" style={{ color: course.accent }}>
                    <Play className="h-3.5 w-3.5" />
                    Lab Procedure (Perform &amp; Measure)
                  </h3>
                  <ol className="list-decimal space-y-1.5 pl-4 text-xs leading-relaxed">
                    {activeChapter.labSteps.map((step, i) => (
                      <li key={i}>{step}</li>
                    ))}
                  </ol>
                  {activeChapter.expectedAnswer && (
                    <div
                      className="mt-2 rounded-xl border px-3.5 py-2.5 text-xs"
                      style={{
                        borderColor: "#10b981",
                        backgroundColor: "rgba(16,185,129,0.08)",
                      }}
                    >
                      <strong className="text-emerald-500">Expected Answer / Observation: </strong>
                      <span>{activeChapter.expectedAnswer}</span>
                    </div>
                  )}
                </div>
              )}

              {/* Wiring Table */}
              <div className="max-h-[760px] space-y-2 overflow-y-auto pr-1">
                <h3 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider" style={{ color: "var(--text-muted)" }}>
                  <Wrench className="h-3.5 w-3.5" style={{ color: course.accent }} />
                  Step-by-Step Wiring
                </h3>
                <div className="overflow-hidden rounded-2xl border" style={{ borderColor: "var(--border)" }}>
                  <table className="w-full text-left text-xs">
                    <thead style={{ backgroundColor: "var(--surface-muted)" }}>
                      <tr>
                        <th className="px-4 py-2.5 font-bold">From</th>
                        <th className="px-4 py-2.5 font-bold">To</th>
                        <th className="px-4 py-2.5 font-bold">Note</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y" style={{ borderColor: "var(--border)" }}>
                      {activeChapter.wiring.map((w, idx) => (
                        <tr key={idx}>
                          <td className="px-4 py-2.5 font-semibold">{w.from}</td>
                          <td className="px-4 py-2.5 font-semibold">{w.to}</td>
                          <td className="px-4 py-2.5" style={{ color: "var(--text-muted)" }}>
                            {w.note}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Code Walkthrough */}
              <div className="max-h-[760px] space-y-2 overflow-y-auto pr-1">
                <div className="flex items-center justify-between">
                  <h3 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider" style={{ color: "var(--text-muted)" }}>
                    <Code2 className="h-3.5 w-3.5" style={{ color: course.accent }} />
                    Starter Sketch — {activeChapter.codeTitle}
                  </h3>
                </div>
                <pre
                  className="overflow-x-auto rounded-2xl border p-4 font-mono text-xs leading-relaxed"
                  style={{
                    borderColor: "var(--border)",
                    backgroundColor: "var(--surface-muted)",
                  }}
                >
                  <code>{activeChapter.codeSnippet}</code>
                </pre>
              </div>

              {/* Hands-on Challenge */}
              <div
                className="rounded-2xl border p-4"
                style={{
                  borderColor: course.accent,
                  backgroundColor: "var(--accent-soft)",
                }}
              >
                <p className="text-xs font-bold uppercase tracking-wider" style={{ color: course.accent }}>
                  Hands-On Challenge
                </p>
                <p className="mt-1 text-sm font-medium">{activeChapter.challenge}</p>
              </div>
                </>
              )}

              {/* Completion & Next Chapter */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-5" style={{ borderColor: "var(--border)" }}>
                <button
                  type="button"
                  onClick={() => toggleChapterComplete(course.slug, activeChapter.id)}
                  className="inline-flex cursor-pointer items-center gap-2 rounded-xl border px-4 py-2.5 text-xs font-bold transition-colors"
                  style={{
                    borderColor: isChapterDone ? "#10b981" : "var(--border)",
                    backgroundColor: isChapterDone ? "rgba(16,185,129,0.12)" : "var(--surface-muted)",
                    color: isChapterDone ? "#10b981" : "var(--text)",
                  }}
                >
                  <CheckCircle2 className="h-4 w-4" />
                  {isChapterDone ? "Completed" : "Mark Chapter Complete"}
                </button>

                {nextChapter && (
                  <button
                    type="button"
                    onClick={() => {
                      setActiveChapterId(nextChapter.id);
                      setActiveTab("guide");
                    }}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-bold text-white"
                    style={{ backgroundColor: "var(--accent)" }}
                  >
                    Next: Chapter {nextChapter.number}
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
