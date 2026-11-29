"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Clock,
  Code2,
  GraduationCap,
  Lock,
  Unlock,
} from "lucide-react";
import { SITE_CONFIG } from "@/config/site";
import {
  COURSES,
  type ExperienceLevel,
  formatINR,
  getKitById,
} from "@/data/catalog";
import { useStudentStore } from "@/stores/useStudentStore";

const LEVELS: ReadonlyArray<"All Levels" | ExperienceLevel> = [
  "All Levels",
  "Beginner (10+)",
  "Intermediate",
  "Advanced",
];

export function CoursesDirectoryClient() {
  const [selectedLevel, setSelectedLevel] = useState<"All Levels" | ExperienceLevel>("All Levels");
  const unlockedCourseSlugs = useStudentStore((s) => s.unlockedCourseSlugs);
  const completedChapters = useStudentStore((s) => s.completedChapters);

  const filteredCourses = useMemo(() => {
    return COURSES.filter(
      (c) => selectedLevel === "All Levels" || c.level === selectedLevel
    );
  }, [selectedLevel]);

  return (
    <div className="mx-auto max-w-6xl space-y-10 px-4 py-10">
      {/* Hero Header */}
      <section
        className="rounded-3xl border p-6 sm:p-10"
        style={{
          borderColor: "var(--border)",
          background: "var(--gradient-courses)",
        }}
      >
        <div className="max-w-3xl space-y-3">
          <div
            className="inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-semibold"
            style={{
              borderColor: "var(--border)",
              backgroundColor: "var(--surface)",
              color: "var(--accent)",
            }}
          >
            <GraduationCap className="h-3.5 w-3.5" />
            {SITE_CONFIG.companyName} Learning Hub
          </div>
          <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">
            Structured Courses &amp; Chapter Plans
          </h1>
          <p className="text-sm leading-relaxed sm:text-base" style={{ color: "var(--text-muted)" }}>
            Choose a course by experience level. <strong>Chapter 1 of every course is free</strong>{" "}
            for everyone — pair your course with a physical SEKO LABS kit or try demo checkout in
            the Store to unlock every chapter.
          </p>
        </div>
      </section>

      {/* Experience Level Filter */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap gap-2" role="group" aria-label="Filter courses by level">
          {LEVELS.map((lvl) => {
            const active = selectedLevel === lvl;
            return (
              <button
                key={lvl}
                type="button"
                onClick={() => setSelectedLevel(lvl)}
                className="cursor-pointer rounded-xl border px-3.5 py-1.5 text-xs font-semibold transition-colors"
                style={{
                  borderColor: active ? "var(--accent)" : "var(--border)",
                  backgroundColor: active ? "var(--accent)" : "var(--surface)",
                  color: active ? "#ffffff" : "var(--text-muted)",
                }}
              >
                {lvl}
              </button>
            );
          })}
        </div>

        <Link
          href="/store"
          className="text-xs font-bold hover:underline"
          style={{ color: "var(--accent)" }}
        >
          Shop Hardware Kits in Store →
        </Link>
      </div>

      {/* Courses Grid */}
      <section className="grid gap-6 md:grid-cols-2">
        {filteredCourses.map((course) => {
          const kit = getKitById(course.pairedKitId);
          const isUnlocked = unlockedCourseSlugs.includes(course.slug);
          const doneCount = (completedChapters[course.slug] ?? []).length;
          const totalCount = course.chapters.length;
          const pct = Math.round((doneCount / totalCount) * 100);

          return (
            <article
              key={course.slug}
              className="flex flex-col justify-between rounded-2xl border p-6 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg"
              style={{
                borderColor: "var(--border)",
                backgroundColor: "var(--surface)",
                borderTopWidth: "3px",
                borderTopColor: course.accent,
              }}
            >
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span
                      className="rounded-full px-2.5 py-0.5 text-[11px] font-bold text-white"
                      style={{ backgroundColor: course.accent }}
                    >
                      {course.category}
                    </span>
                    <span
                      className="rounded-full border px-2.5 py-0.5 text-[11px] font-semibold"
                      style={{
                        borderColor: "var(--border)",
                        color: "var(--text-muted)",
                      }}
                    >
                      {course.level}
                    </span>
                  </div>

                  {isUnlocked ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-bold text-emerald-500">
                      <Unlock className="h-3 w-3" />
                      Full Course Unlocked
                    </span>
                  ) : (
                    <span
                      className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold"
                      style={{ backgroundColor: "var(--accent-soft)", color: "var(--accent)" }}
                    >
                      <BookOpen className="h-3 w-3" />
                      Chapter 1 Free
                    </span>
                  )}
                </div>

                <div>
                  <h2 className="text-xl font-bold">{course.title}</h2>
                  <p className="mt-1 text-xs font-medium" style={{ color: "var(--text-muted)" }}>
                    For: {course.audience}
                  </p>
                  <p className="mt-2 text-sm leading-relaxed" style={{ color: "var(--text-muted)" }}>
                    {course.summary}
                  </p>
                </div>

                <div
                  className="flex flex-wrap gap-4 text-xs font-medium"
                  style={{ color: "var(--text-muted)" }}
                >
                  <span className="inline-flex items-center gap-1.5">
                    <Clock className="h-3.5 w-3.5" style={{ color: course.accent }} />
                    {course.totalHours}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Code2 className="h-3.5 w-3.5" style={{ color: course.accent }} />
                    {course.codeLanguages}
                  </span>
                </div>

                {/* Chapter Plan Preview */}
                <div
                  className="rounded-xl border p-3.5"
                  style={{ borderColor: "var(--border)", backgroundColor: "var(--surface-muted)" }}
                >
                  <p className="mb-2 text-[11px] font-bold uppercase tracking-wider" style={{ color: "var(--text-muted)" }}>
                    Chapter Plan Highlights
                  </p>
                  <ul className="space-y-1.5 text-xs">
                    {course.chapters.slice(0, 3).map((ch) => (
                      <li key={ch.id} className="flex items-center justify-between gap-2">
                        <span className="truncate">
                          <strong>Ch {ch.number}:</strong> {ch.title}
                        </span>
                        {ch.isFreePreview ? (
                          <span className="shrink-0 text-[10px] font-bold text-emerald-500">FREE</span>
                        ) : !isUnlocked ? (
                          <Lock className="h-3 w-3 shrink-0" style={{ color: "var(--text-muted)" }} />
                        ) : (
                          <CheckCircle2 className="h-3 w-3 shrink-0 text-emerald-500" />
                        )}
                      </li>
                    ))}
                    <li className="text-[11px] font-medium" style={{ color: "var(--text-muted)" }}>
                      + {course.chapters.length - 3} more hands-on chapters &amp; capstone
                    </li>
                  </ul>
                </div>

                {/* Progress Bar */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs font-semibold">
                    <span>Your Progress</span>
                    <span>
                      {doneCount}/{totalCount} Chapters ({pct}%)
                    </span>
                  </div>
                  <div
                    className="h-2 w-full overflow-hidden rounded-full"
                    style={{ backgroundColor: "var(--surface-muted)" }}
                  >
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{
                        width: `${pct}%`,
                        backgroundColor: course.accent,
                      }}
                    />
                  </div>
                </div>
              </div>

              {/* Footer Actions */}
              <div
                className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t pt-4"
                style={{ borderColor: "var(--border)" }}
              >
                {kit && (
                  <Link
                    href="/store"
                    className="text-xs font-semibold hover:underline"
                    style={{ color: "var(--text-muted)" }}
                  >
                    Paired Kit: <strong style={{ color: "var(--text)" }}>{kit.name}</strong> (
                    {formatINR(kit.priceInr)})
                  </Link>
                )}

                <Link
                  href={`/courses/${course.slug}`}
                  className="inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold text-white transition-opacity hover:opacity-90"
                  style={{ backgroundColor: "var(--accent)" }}
                >
                  {doneCount > 0 ? "Continue Course" : "Open Chapter Plan"}
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </article>
          );
        })}
      </section>
    </div>
  );
}
