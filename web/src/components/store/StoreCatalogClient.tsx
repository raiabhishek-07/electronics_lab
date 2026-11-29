"use client";

import React, { useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  MessageCircle,
  Minus,
  Package,
  Plus,
  ShoppingBag,
  ShoppingCart,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { SITE_CONFIG } from "@/config/site";
import {
  type CatalogCategory,
  type ExperienceLevel,
  formatINR,
  getCourseBySlug,
  getKitById,
  KIT_PRODUCTS,
  type KitProduct,
} from "@/data/catalog";
import { useStudentStore } from "@/stores/useStudentStore";

const CATEGORIES: ReadonlyArray<"All" | CatalogCategory> = [
  "All",
  "Electronics",
  "Robotics",
  "IoT",
  "AI & Edge",
  "Sensor Packs",
];

const LEVELS: ReadonlyArray<"All Levels" | ExperienceLevel> = [
  "All Levels",
  "Beginner (10+)",
  "Intermediate",
  "Advanced",
];

function buildWhatsAppOrderUrl(
  items: ReadonlyArray<{ kit: KitProduct; quantity: number }>,
  subtotal: number
): string {
  const lines = items.map(
    ({ kit, quantity }) =>
      `• ${kit.name} × ${quantity} = ${formatINR(kit.priceInr * quantity)}`
  );
  const message = [
    `Hello ${SITE_CONFIG.companyName}, I would like to order:`,
    ...lines,
    `Subtotal: ${formatINR(subtotal)}`,
    "",
    "Please confirm kit availability, shipping charge, delivery estimate, and payment details.",
  ].join("\n");

  return `https://wa.me/${SITE_CONFIG.whatsappNumber}?text=${encodeURIComponent(message)}`;
}

export function StoreCatalogClient() {
  const [selectedCategory, setSelectedCategory] = useState<"All" | CatalogCategory>("All");
  const [selectedLevel, setSelectedLevel] = useState<"All Levels" | ExperienceLevel>("All Levels");
  const [inspectKit, setInspectKit] = useState<KitProduct | null>(null);
  const [cartOpen, setCartOpen] = useState(false);
  const [demoCompletedCourses, setDemoCompletedCourses] = useState<string[] | null>(null);

  const cart = useStudentStore((s) => s.cart);
  const unlockedKitIds = useStudentStore((s) => s.unlockedKitIds);
  const addToCart = useStudentStore((s) => s.addToCart);
  const updateQuantity = useStudentStore((s) => s.updateQuantity);
  const removeFromCart = useStudentStore((s) => s.removeFromCart);
  const completeDemoCheckout = useStudentStore((s) => s.completeDemoCheckout);

  const filteredKits = useMemo(() => {
    return KIT_PRODUCTS.filter((kit) => {
      const catMatch = selectedCategory === "All" || kit.category === selectedCategory;
      const lvlMatch = selectedLevel === "All Levels" || kit.level === selectedLevel;
      return catMatch && lvlMatch;
    });
  }, [selectedCategory, selectedLevel]);

  const cartDetails = useMemo(() => {
    return cart
      .map((item) => {
        const kit = getKitById(item.kitId);
        return kit ? { kit, quantity: item.quantity } : null;
      })
      .filter((x): x is { kit: KitProduct; quantity: number } => Boolean(x));
  }, [cart]);

  const totalItems = cartDetails.reduce((sum, x) => sum + x.quantity, 0);
  const subtotal = cartDetails.reduce((sum, x) => sum + x.kit.priceInr * x.quantity, 0);

  function handleAddToCart(kitId: string) {
    setDemoCompletedCourses(null);
    addToCart(kitId, 1);
    setCartOpen(true);
  }

  function handleDemoCheckout() {
    const unlocked = completeDemoCheckout();
    setDemoCompletedCourses(unlocked);
  }

  return (
    <div className="mx-auto max-w-6xl space-y-10 px-4 py-10">
      {/* Header Banner */}
      <section
        className="relative overflow-hidden rounded-3xl border p-6 sm:p-10"
        style={{
          borderColor: "var(--border)",
          background: "var(--gradient-hero)",
        }}
      >
        <div className="flex flex-wrap items-center justify-between gap-6">
          <div className="max-w-2xl space-y-3">
            <div
              className="inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-semibold"
              style={{
                borderColor: "var(--border)",
                backgroundColor: "var(--surface)",
                color: "var(--accent)",
              }}
            >
              <Package className="h-3.5 w-3.5" />
              {SITE_CONFIG.companyName} Hardware Store
            </div>
            <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">
              Hands-On Hardware Kits for Every Maker
            </h1>
            <p className="text-sm leading-relaxed sm:text-base" style={{ color: "var(--text-muted)" }}>
              Every core kit includes its complete step-by-step course. Preview{" "}
              <strong>Chapter 1 free</strong>, try our instant demo checkout on this device, or
              order your physical kit directly on WhatsApp.
            </p>
          </div>

          <button
            type="button"
            onClick={() => setCartOpen(true)}
            className="inline-flex cursor-pointer items-center gap-2.5 rounded-2xl border px-5 py-3 text-sm font-bold shadow-sm transition-all hover:border-[var(--accent)]"
            style={{
              borderColor: "var(--border)",
              backgroundColor: "var(--surface)",
            }}
          >
            <ShoppingCart className="h-4 w-4" style={{ color: "var(--accent)" }} />
            <span>Cart ({totalItems})</span>
            {subtotal > 0 && (
              <span
                className="rounded-lg px-2 py-0.5 text-xs font-bold text-white"
                style={{ backgroundColor: "var(--accent)" }}
              >
                {formatINR(subtotal)}
              </span>
            )}
          </button>
        </div>
      </section>

      {/* Filters */}
      <section className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap gap-2" role="group" aria-label="Filter by category">
          {CATEGORIES.map((cat) => {
            const active = selectedCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className="cursor-pointer rounded-xl border px-3.5 py-1.5 text-xs font-semibold transition-colors"
                style={{
                  borderColor: active ? "var(--accent)" : "var(--border)",
                  backgroundColor: active ? "var(--accent-soft)" : "var(--surface)",
                  color: active ? "var(--accent)" : "var(--text-muted)",
                }}
              >
                {cat}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap gap-2" role="group" aria-label="Filter by experience level">
          {LEVELS.map((lvl) => {
            const active = selectedLevel === lvl;
            return (
              <button
                key={lvl}
                type="button"
                onClick={() => setSelectedLevel(lvl)}
                className="cursor-pointer rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors"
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
      </section>

      {/* Kit Grid */}
      <section className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {filteredKits.map((kit) => {
          const isUnlocked = unlockedKitIds.includes(kit.id);
          const singleWaUrl = buildWhatsAppOrderUrl([{ kit, quantity: 1 }], kit.priceInr);

          return (
            <article
              key={kit.id}
              className="flex flex-col justify-between overflow-hidden rounded-2xl border transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg"
              style={{
                borderColor: "var(--border)",
                backgroundColor: "var(--surface)",
                borderTopWidth: "3px",
                borderTopColor: kit.accent,
              }}
            >
              <div>
                {/* Visual Preview */}
                <div
                  className="relative flex h-44 items-center justify-center gap-4 border-b p-4"
                  style={{
                    borderColor: "var(--border)",
                    backgroundColor: "var(--surface-muted)",
                  }}
                >
                  <span
                    className="absolute left-3 top-3 rounded-full px-2.5 py-0.5 text-[11px] font-bold text-white"
                    style={{ backgroundColor: kit.accent }}
                  >
                    {kit.category}
                  </span>
                  <span
                    className="absolute right-3 top-3 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold"
                    style={{
                      borderColor: "var(--border)",
                      backgroundColor: "var(--surface)",
                      color: "var(--text-muted)",
                    }}
                  >
                    {kit.level}
                  </span>

                  <Image
                    src={kit.previewMain}
                    alt={kit.name}
                    width={140}
                    height={110}
                    unoptimized
                    className="mt-4 h-28 w-auto object-contain"
                  />
                  <Image
                    src={kit.previewSub}
                    alt={`${kit.name} sensor`}
                    width={85}
                    height={85}
                    unoptimized
                    className="mt-6 h-20 w-auto object-contain"
                  />
                </div>

                {/* Details */}
                <div className="space-y-3 p-5">
                  <div className="flex items-start justify-between gap-3">
                    <h2 className="text-lg font-bold leading-snug">{kit.name}</h2>
                    <span className="shrink-0 text-lg font-extrabold" style={{ color: "var(--accent)" }}>
                      {formatINR(kit.priceInr)}
                    </span>
                  </div>

                  <p className="text-xs font-medium" style={{ color: "var(--text-muted)" }}>
                    Best for: {kit.audience}
                  </p>

                  <p className="text-xs leading-relaxed" style={{ color: "var(--text-muted)" }}>
                    {kit.tagline}
                  </p>

                  <ul className="space-y-1 pt-1">
                    {kit.highlights.map((h) => (
                      <li key={h} className="flex items-start gap-1.5 text-xs">
                        <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-500" />
                        <span>{h}</span>
                      </li>
                    ))}
                  </ul>

                  <div className="flex flex-wrap items-center gap-3 pt-1 text-xs font-semibold">
                    <button
                      type="button"
                      onClick={() => setInspectKit(kit)}
                      className="cursor-pointer hover:underline"
                      style={{ color: "var(--accent)" }}
                    >
                      What&apos;s inside ({kit.partsIncluded.length} items)
                    </button>
                    {kit.pairedCourseSlug && (
                      <Link
                        href={`/courses/${kit.pairedCourseSlug}`}
                        className="inline-flex items-center gap-1 hover:underline"
                        style={{ color: "var(--text-muted)" }}
                      >
                        <BookOpen className="h-3.5 w-3.5" />
                        {isUnlocked ? "Course Unlocked" : "Free Ch. 1 Preview"}
                      </Link>
                    )}
                  </div>
                </div>
              </div>

              {/* Card Actions */}
              <div
                className="flex flex-col gap-2 border-t p-4"
                style={{ borderColor: "var(--border)", backgroundColor: "var(--surface-muted)" }}
              >
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => handleAddToCart(kit.id)}
                    className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold text-white transition-opacity hover:opacity-90"
                    style={{ backgroundColor: "var(--accent)" }}
                  >
                    <ShoppingBag className="h-3.5 w-3.5" />
                    Add to Cart
                  </button>

                  <a
                    href={singleWaUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition-colors hover:border-emerald-500"
                    style={{
                      borderColor: "var(--border)",
                      backgroundColor: "var(--surface)",
                      color: "#10b981",
                    }}
                  >
                    <MessageCircle className="h-3.5 w-3.5" />
                    WhatsApp
                  </a>
                </div>
              </div>
            </article>
          );
        })}
      </section>

      {/* Kit Contents Modal */}
      {inspectKit && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label={`${inspectKit.name} contents`}
        >
          <div
            className="w-full max-w-lg rounded-2xl border p-6 shadow-2xl"
            style={{ borderColor: "var(--border)", backgroundColor: "var(--surface)" }}
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <span
                  className="inline-block rounded-full px-2.5 py-0.5 text-[11px] font-bold text-white"
                  style={{ backgroundColor: inspectKit.accent }}
                >
                  {inspectKit.category} · {inspectKit.level}
                </span>
                <h3 className="mt-2 text-xl font-bold">{inspectKit.name}</h3>
                <p className="text-sm font-bold" style={{ color: "var(--accent)" }}>
                  {formatINR(inspectKit.priceInr)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setInspectKit(null)}
                aria-label="Close kit details"
                className="cursor-pointer rounded-lg border p-1.5"
                style={{ borderColor: "var(--border)" }}
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-2">
              <h4 className="text-xs font-bold uppercase tracking-wider" style={{ color: "var(--text-muted)" }}>
                Components Inside the Box
              </h4>
              <ul className="divide-y rounded-xl border" style={{ borderColor: "var(--border)" }}>
                {inspectKit.partsIncluded.map((part) => (
                  <li
                    key={part.name}
                    className="flex items-center justify-between px-3.5 py-2 text-xs"
                    style={{ borderColor: "var(--border)" }}
                  >
                    <span className="font-medium">{part.name}</span>
                    <span
                      className="rounded-md px-2 py-0.5 font-bold"
                      style={{ backgroundColor: "var(--surface-muted)" }}
                    >
                      ×{part.qty}
                    </span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="mt-5 flex flex-wrap justify-end gap-2">
              {inspectKit.starterExampleIndex !== undefined && (
                <Link
                  href={`/editor?example=${inspectKit.starterExampleIndex}`}
                  className="rounded-xl border px-4 py-2 text-xs font-semibold"
                  style={{ borderColor: "var(--border)" }}
                >
                  Simulate in Circuit Studio
                </Link>
              )}
              <button
                type="button"
                onClick={() => {
                  const id = inspectKit.id;
                  setInspectKit(null);
                  handleAddToCart(id);
                }}
                className="cursor-pointer rounded-xl px-4 py-2 text-xs font-bold text-white"
                style={{ backgroundColor: "var(--accent)" }}
              >
                Add to Cart · {formatINR(inspectKit.priceInr)}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Slide-Over Cart Drawer */}
      {cartOpen && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-black/50 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label="Shopping cart"
        >
          <div
            className="flex h-full w-full max-w-md flex-col justify-between border-l p-6 shadow-2xl"
            style={{ borderColor: "var(--border)", backgroundColor: "var(--surface)" }}
          >
            <div className="flex items-center justify-between border-b pb-4" style={{ borderColor: "var(--border)" }}>
              <div className="flex items-center gap-2">
                <ShoppingCart className="h-5 w-5" style={{ color: "var(--accent)" }} />
                <h2 className="text-lg font-bold">Your SEKO LABS Cart</h2>
              </div>
              <button
                type="button"
                onClick={() => setCartOpen(false)}
                aria-label="Close cart"
                className="cursor-pointer rounded-lg border p-1.5"
                style={{ borderColor: "var(--border)" }}
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto py-4">
              {demoCompletedCourses !== null && (
                <div
                  className="space-y-3 rounded-2xl border p-4"
                  style={{
                    borderColor: "#10b981",
                    backgroundColor: "rgba(16,185,129,0.08)",
                  }}
                >
                  <div className="flex items-center gap-2 text-sm font-bold text-emerald-500">
                    <Sparkles className="h-4 w-4" />
                    Demo complete. Your course is ready on this device.
                  </div>
                  {demoCompletedCourses.length > 0 ? (
                    <div className="space-y-2">
                      {demoCompletedCourses.map((slug) => {
                        const course = getCourseBySlug(slug);
                        if (!course) return null;
                        return (
                          <Link
                            key={slug}
                            href={`/courses/${slug}`}
                            onClick={() => setCartOpen(false)}
                            className="flex items-center justify-between rounded-xl border px-3.5 py-2.5 text-xs font-bold transition-colors hover:border-emerald-500"
                            style={{
                              borderColor: "var(--border)",
                              backgroundColor: "var(--surface)",
                            }}
                          >
                            <span>Open {course.title}</span>
                            <ArrowRight className="h-3.5 w-3.5 text-emerald-500" />
                          </Link>
                        );
                      })}
                    </div>
                  ) : (
                    <Link
                      href="/courses"
                      onClick={() => setCartOpen(false)}
                      className="inline-flex items-center gap-1 text-xs font-bold text-emerald-500 hover:underline"
                    >
                      Browse All Courses <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  )}
                </div>
              )}

              {cartDetails.length === 0 ? (
                <div className="py-12 text-center text-sm" style={{ color: "var(--text-muted)" }}>
                  Your cart is empty. Add a hardware kit to try demo checkout or order via WhatsApp.
                </div>
              ) : (
                cartDetails.map(({ kit, quantity }) => (
                  <div
                    key={kit.id}
                    className="flex items-center justify-between gap-3 rounded-2xl border p-3.5"
                    style={{ borderColor: "var(--border)", backgroundColor: "var(--surface-muted)" }}
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-bold">{kit.name}</p>
                      <p className="text-xs font-semibold" style={{ color: "var(--accent)" }}>
                        {formatINR(kit.priceInr)} each
                      </p>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => updateQuantity(kit.id, quantity - 1)}
                        aria-label={`Decrease ${kit.name} quantity`}
                        className="cursor-pointer rounded-lg border p-1"
                        style={{ borderColor: "var(--border)", backgroundColor: "var(--surface)" }}
                      >
                        <Minus className="h-3 w-3" />
                      </button>
                      <span className="w-6 text-center text-xs font-bold">{quantity}</span>
                      <button
                        type="button"
                        onClick={() => updateQuantity(kit.id, quantity + 1)}
                        aria-label={`Increase ${kit.name} quantity`}
                        className="cursor-pointer rounded-lg border p-1"
                        style={{ borderColor: "var(--border)", backgroundColor: "var(--surface)" }}
                      >
                        <Plus className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => removeFromCart(kit.id)}
                        aria-label={`Remove ${kit.name}`}
                        className="ml-1 cursor-pointer rounded-lg p-1 text-rose-500 hover:bg-rose-500/10"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>

            {cartDetails.length > 0 && (
              <div className="space-y-3 border-t pt-4" style={{ borderColor: "var(--border)" }}>
                <div className="flex items-center justify-between text-sm font-bold">
                  <span>Subtotal</span>
                  <span className="text-lg" style={{ color: "var(--accent)" }}>
                    {formatINR(subtotal)}
                  </span>
                </div>

                <p className="text-[11px] leading-relaxed" style={{ color: "var(--text-muted)" }}>
                  Physical kit orders are confirmed on WhatsApp — {SITE_CONFIG.companyName} confirms
                  availability, shipping charge, delivery estimate, and payment details before you pay.
                </p>

                <div className="grid gap-2">
                  <button
                    type="button"
                    onClick={handleDemoCheckout}
                    className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold text-white transition-opacity hover:opacity-90"
                    style={{ backgroundColor: "var(--accent)" }}
                  >
                    <Sparkles className="h-4 w-4" />
                    Try demo checkout
                  </button>

                  <a
                    href={buildWhatsAppOrderUrl(cartDetails, subtotal)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-bold transition-colors hover:border-emerald-500"
                    style={{
                      borderColor: "var(--border)",
                      backgroundColor: "var(--surface-muted)",
                      color: "#10b981",
                    }}
                  >
                    <MessageCircle className="h-4 w-4" />
                    Order on WhatsApp
                  </a>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
