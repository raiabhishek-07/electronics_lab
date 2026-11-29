"use client";

import React, { useEffect, useRef, useSyncExternalStore } from "react";
import dynamic from "next/dynamic";
import Image from "next/image";
import Link from "next/link";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { ArrowRight, Cpu, Sparkles, Zap } from "lucide-react";

const AwakeningCanvas = dynamic(
  () => import("./AwakeningCanvas").then((m) => m.AwakeningCanvas),
  { ssr: false }
);

const subscribeReducedMotion = (cb: () => void) => {
  if (typeof window === "undefined") return () => {};
  const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
};

const getReducedMotion = () => {
  if (typeof window === "undefined") return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
};

interface AssemblyModule {
  id: string;
  label: string;
  role: string;
  src: string;
  /** Position on the 1000x560 motherboard stage (%) */
  left: string;
  top: string;
  /** Off-screen kinetic entry vector */
  fromX: number;
  fromY: number;
  fromRot: number;
  wirePath: string;
  wireColor: string;
}

const ASSEMBLY_MODULES: readonly AssemblyModule[] = [
  {
    id: "esp32",
    label: "ESP32 Wi-Fi + BLE",
    role: "IoT Core",
    src: "/components/esp32_devkit/breadboard.svg",
    left: "8%",
    top: "12%",
    fromX: -260,
    fromY: -180,
    fromRot: -18,
    wirePath: "M 420 265 L 300 265 L 250 155 L 175 155",
    wireColor: "#38bdf8",
  },
  {
    id: "ultrasonic",
    label: "HC-SR04 Ultrasonic",
    role: "Robotics Ranging",
    src: "/components/ultrasonic_hcsr04/breadboard.svg",
    left: "8%",
    top: "62%",
    fromX: -280,
    fromY: 160,
    fromRot: 14,
    wirePath: "M 420 305 L 310 305 L 260 395 L 185 395",
    wireColor: "#22d3ee",
  },
  {
    id: "dht11",
    label: "DHT11 Climate",
    role: "Smart Sensing",
    src: "/components/dht11/breadboard.svg",
    left: "39%",
    top: "6%",
    fromX: 0,
    fromY: -220,
    fromRot: -10,
    wirePath: "M 500 225 L 500 170 L 470 140 L 470 110",
    wireColor: "#34d399",
  },
  {
    id: "traffic",
    label: "Traffic Signal",
    role: "Visual Output",
    src: "/components/traffic_light/breadboard.svg",
    left: "41%",
    top: "69%",
    fromX: 0,
    fromY: 220,
    fromRot: 12,
    wirePath: "M 500 345 L 500 400 L 475 430 L 475 455",
    wireColor: "#fbbf24",
  },
  {
    id: "relay",
    label: "5V Relay Module",
    role: "Power Switching",
    src: "/components/relay_module/breadboard.svg",
    left: "73%",
    top: "14%",
    fromX: 260,
    fromY: -170,
    fromRot: 16,
    wirePath: "M 580 265 L 680 265 L 725 165 L 785 165",
    wireColor: "#f97316",
  },
  {
    id: "servo",
    label: "SG90 Micro Servo",
    role: "Actuation",
    src: "/components/servo/breadboard.svg",
    left: "73%",
    top: "62%",
    fromX: 280,
    fromY: 170,
    fromRot: -15,
    wirePath: "M 580 305 L 680 305 L 725 400 L 785 400",
    wireColor: "#a78bfa",
  },
];

export function ScrollAssemblyStage() {
  const reducedMotion = useSyncExternalStore(subscribeReducedMotion, getReducedMotion, () => false);
  const sectionRef = useRef<HTMLElement>(null);
  const boardRef = useRef<HTMLDivElement>(null);
  const coreRef = useRef<HTMLDivElement>(null);
  const moduleRefs = useRef<Array<HTMLDivElement | null>>([]);
  const wireRefs = useRef<Array<SVGPathElement | null>>([]);
  const flowRefs = useRef<Array<SVGPathElement | null>>([]);
  const awakeningRef = useRef<HTMLDivElement>(null);
  const progressBarRef = useRef<HTMLDivElement>(null);
  const phaseLabelRef = useRef<HTMLSpanElement>(null);
  const scrollProgressRef = useRef<number>(reducedMotion ? 1 : 0);

  useEffect(() => {
    if (reducedMotion) {
      scrollProgressRef.current = 1;
      return;
    }

    gsap.registerPlugin(ScrollTrigger);

    const ctx = gsap.context(() => {
      const wires = wireRefs.current.filter((w): w is SVGPathElement => Boolean(w));
      const flows = flowRefs.current.filter((f): f is SVGPathElement => Boolean(f));
      const modules = moduleRefs.current.filter((m): m is HTMLDivElement => Boolean(m));

      // Initialize SVG stroke lengths for auto-drawing
      wires.forEach((path) => {
        const len = path.getTotalLength();
        gsap.set(path, { strokeDasharray: len, strokeDashoffset: len, opacity: 1 });
      });
      gsap.set(flows, { opacity: 0 });
      gsap.set(awakeningRef.current, { opacity: 0, scale: 0.9 });

      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: sectionRef.current,
          start: "top top",
          end: "+=1400",
          pin: true,
          scrub: 1.2,
          anticipatePin: 1,
          onUpdate: (self) => {
            const p = self.progress;
            scrollProgressRef.current = p;

            if (progressBarRef.current) {
              progressBarRef.current.style.transform = `scaleX(${p})`;
            }
            if (phaseLabelRef.current) {
              if (p < 0.42) {
                phaseLabelRef.current.textContent = "01 · Kinetic Hardware Assembly";
              } else if (p < 0.72) {
                phaseLabelRef.current.textContent = "02 · Auto-Drawing Circuit Traces";
              } else {
                phaseLabelRef.current.textContent = "03 · System Awakened & Online";
              }
            }
          },
        },
      });

      // Phase 1 (0 -> 0.42): Board + Central Arduino + 6 Peripheral Modules fly in
      tl.fromTo(
        boardRef.current,
        { scale: 0.88, opacity: 0.35 },
        { scale: 1, opacity: 1, duration: 0.25, ease: "power2.out" },
        0
      );

      tl.fromTo(
        coreRef.current,
        { scale: 0.65, y: -40, opacity: 0 },
        { scale: 1, y: 0, opacity: 1, duration: 0.3, ease: "back.out(1.2)" },
        0.04
      );

      modules.forEach((el, idx) => {
        const mod = ASSEMBLY_MODULES[idx]!;
        tl.fromTo(
          el,
          { x: mod.fromX, y: mod.fromY, rotation: mod.fromRot, scale: 0.75, opacity: 0 },
          {
            x: 0,
            y: 0,
            rotation: 0,
            scale: 1,
            opacity: 1,
            duration: 0.32,
            ease: "elastic.out(1,0.55)",
          },
          0.06 + idx * 0.045
        );
      });

      // Phase 2 (0.42 -> 0.72): Circuit wires draw themselves + energy flow ignites
      wires.forEach((path, idx) => {
        tl.to(
          path,
          { strokeDashoffset: 0, duration: 0.24, ease: "power2.inOut" },
          0.42 + idx * 0.025
        );
      });

      tl.to(flows, { opacity: 0.95, duration: 0.14, ease: "power1.inOut" }, 0.62);

      // Phase 3 (0.72 -> 1.0): 3D Seko-Bot Awakening & Bloom Power-On
      tl.to(
        awakeningRef.current,
        { opacity: 1, scale: 1, duration: 0.22, ease: "power2.out" },
        0.7
      );
    }, sectionRef);

    return () => ctx.revert();
  }, [reducedMotion]);

  return (
    <section
      ref={sectionRef}
      id="scrollytelling"
      aria-label="Interactive hardware assembly showcase"
      className="relative flex min-h-[680px] flex-col justify-center overflow-hidden border-y py-8 lg:min-h-screen"
      style={{
        borderColor: "var(--border)",
        background:
          "radial-gradient(ellipse at 50% 35%, var(--glow-cyan) 0%, transparent 42%), radial-gradient(ellipse at 20% 70%, var(--glow-purple) 0%, transparent 45%), radial-gradient(ellipse at 80% 80%, var(--glow-emerald) 0%, transparent 45%), var(--bg)",
      }}
    >
      <div className="mx-auto w-full max-w-6xl space-y-5 px-4">
        {/* Top HUD Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider" style={{ color: "var(--accent)" }}>
              <Zap className="h-3.5 w-3.5" />
              <span ref={phaseLabelRef}>
                {reducedMotion ? "03 · System Awakened & Online" : "01 · Kinetic Hardware Assembly"}
              </span>
            </div>
            <h2 className="text-2xl font-extrabold tracking-tight sm:text-3xl">
              From Loose Parts to an Intelligent System
            </h2>
          </div>

          <Link
            href="/editor"
            className="inline-flex items-center gap-2 rounded-xl border px-4 py-2 text-xs font-semibold transition-colors hover:border-[var(--accent)]"
            style={{ borderColor: "var(--border)", backgroundColor: "var(--surface)" }}
          >
            Build This Yourself in Studio
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        {/* Scroll Progress Bar */}
        <div
          className="h-1 w-full overflow-hidden rounded-full"
          style={{ backgroundColor: "var(--border)" }}
          aria-hidden="true"
        >
          <div
            ref={progressBarRef}
            className="h-full w-full origin-left rounded-full"
            style={{
              background: "linear-gradient(90deg, var(--accent), #22d3ee, #34d399)",
              transform: reducedMotion ? "scaleX(1)" : "scaleX(0)",
            }}
          />
        </div>

        {/* Main Motherboard + 3D Awakening Split Stage */}
        <div className="grid items-stretch gap-5 lg:grid-cols-12">
          {/* Left / Center: Motherboard Assembly + Auto-Drawing SVG Wires */}
          <div
            ref={boardRef}
            className="relative min-h-[430px] overflow-hidden rounded-3xl border shadow-2xl sm:min-h-[490px] lg:col-span-8"
            style={{
              borderColor: "var(--border)",
              backgroundColor: "var(--surface)",
              backgroundImage:
                "radial-gradient(circle at 1px 1px, var(--border) 1px, transparent 0)",
              backgroundSize: "22px 22px",
            }}
          >
            {/* Auto-Drawing SVG Circuit Layer */}
            <svg
              viewBox="0 0 1000 560"
              preserveAspectRatio="none"
              className="pointer-events-none absolute inset-0 h-full w-full"
              aria-hidden="true"
            >
              <defs>
                <filter id="wire-glow" x="-20%" y="-20%" width="140%" height="140%">
                  <feGaussianBlur stdDeviation="3.5" result="blur" />
                  <feMerge>
                    <feMergeNode in="blur" />
                    <feMergeNode in="SourceGraphic" />
                  </feMerge>
                </filter>
              </defs>

              {ASSEMBLY_MODULES.map((mod, idx) => (
                <g key={mod.id}>
                  {/* Base Auto-Drawing Copper/Neon Trace */}
                  <path
                    ref={(el) => {
                      wireRefs.current[idx] = el;
                    }}
                    d={mod.wirePath}
                    fill="none"
                    stroke={mod.wireColor}
                    strokeWidth="3.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    filter="url(#wire-glow)"
                  />
                  {/* Magical Flowing Energy Pulse */}
                  <path
                    ref={(el) => {
                      flowRefs.current[idx] = el;
                    }}
                    d={mod.wirePath}
                    fill="none"
                    stroke="#ffffff"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeDasharray="10 26"
                    className={reducedMotion ? "" : "animate-[dashFlow_1.4s_linear_infinite]"}
                  />
                </g>
              ))}
            </svg>

            {/* Central Arduino Uno Core */}
            <div
              ref={coreRef}
              className="absolute left-1/2 top-1/2 z-10 flex w-44 -translate-x-1/2 -translate-y-1/2 flex-col items-center rounded-2xl border p-3 shadow-xl sm:w-52"
              style={{
                borderColor: "var(--accent)",
                backgroundColor: "var(--surface-muted)",
                willChange: "transform, opacity",
              }}
            >
              <div className="mb-1 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider" style={{ color: "var(--accent)" }}>
                <Cpu className="h-3 w-3" />
                Seko Mainboard
              </div>
              <Image
                src="/components/arduino_uno/breadboard.svg"
                alt="Arduino Uno Rev3 Mainboard"
                width={180}
                height={130}
                unoptimized
                className="h-24 w-auto object-contain sm:h-28"
              />
            </div>

            {/* 6 Flying Peripheral Hardware Modules */}
            {ASSEMBLY_MODULES.map((mod, idx) => (
              <div
                key={mod.id}
                ref={(el) => {
                  moduleRefs.current[idx] = el;
                }}
                className="absolute z-10 flex w-28 flex-col items-center rounded-2xl border p-2 shadow-lg sm:w-36 sm:p-2.5"
                style={{
                  left: mod.left,
                  top: mod.top,
                  borderColor: "var(--border)",
                  backgroundColor: "var(--surface)",
                  willChange: "transform, opacity",
                }}
              >
                <Image
                  src={mod.src}
                  alt={mod.label}
                  width={90}
                  height={70}
                  unoptimized
                  className="h-12 w-auto object-contain sm:h-16"
                />
                <span className="mt-1 truncate text-[10px] font-bold sm:text-xs">{mod.label}</span>
                <span className="text-[9px] font-medium" style={{ color: "var(--text-muted)" }}>
                  {mod.role}
                </span>
              </div>
            ))}
          </div>

          {/* Right: 3D WebGL Awakening Stage (Seko-Bot + UnrealBloom) */}
          <div
            ref={awakeningRef}
            className="relative flex min-h-[340px] flex-col justify-between overflow-hidden rounded-3xl border p-4 shadow-2xl lg:col-span-4 lg:min-h-[490px]"
            style={{
              borderColor: "var(--border)",
              background:
                "radial-gradient(circle at 50% 42%, rgba(56,189,248,0.16), var(--surface) 75%)",
              willChange: "transform, opacity",
            }}
          >
            <div className="flex items-center justify-between">
              <span
                className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold"
                style={{ backgroundColor: "var(--accent-soft)", color: "var(--accent)" }}
              >
                <Sparkles className="h-3 w-3" />
                Seko-Bot 3D Core
              </span>
              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-emerald-500">
                <span className="h-2 w-2 rounded-full bg-emerald-500 shadow-[0_0_8px_#10b981]" />
                Bloom Active
              </span>
            </div>

            <div className="h-64 w-full flex-1 sm:h-80">
              <AwakeningCanvas scrollProgressRef={scrollProgressRef} reducedMotion={reducedMotion} />
            </div>

            <div
              className="rounded-2xl border p-3.5 text-xs"
              style={{ borderColor: "var(--border)", backgroundColor: "var(--surface-muted)" }}
            >
              <p className="font-bold">Awakening Sequence Complete</p>
              <p className="mt-1 leading-relaxed" style={{ color: "var(--text-muted)" }}>
                Wire sensors, program logic in Blockly or C++, and watch your hardware come alive.
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Keyframes for glowing energy flow along SVG paths */}
      <style jsx>{`
        @keyframes dashFlow {
          from {
            stroke-dashoffset: 72;
          }
          to {
            stroke-dashoffset: 0;
          }
        }
      `}</style>
    </section>
  );
}
