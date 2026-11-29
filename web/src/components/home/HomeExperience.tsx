"use client";

import React from "react";
import Image from "next/image";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  ArrowRight,
  Bot,
  BrainCircuit,
  CircuitBoard,
  Cpu,
  GraduationCap,
  Play,
  Sparkles,
  Usb,
} from "lucide-react";
import { SITE_CONFIG } from "@/config/site";
import type { ExampleDesignMeta } from "@/lib/dez/examples";
import { HardwareMarquee } from "./HardwareMarquee";
import { ScrollAssemblyStage } from "./ScrollAssemblyStage";

const HARDWARE_KITS = [
  {
    id: "electronics",
    badge: "Electronics",
    level: "Beginner",
    accent: "#f59e0b",
    title: "Electronics Explorer Kit",
    tagline: "Master circuits from your first blinking LED to 555 timers and logic gates.",
    parts: ["Arduino Uno", "555 Timer", "Traffic Light", "Resistors & LEDs"],
    previewMain: "/components/arduino_uno/breadboard.svg",
    previewSub: "/components/traffic_light/breadboard.svg",
    href: "/editor?example=0",
  },
  {
    id: "robotics",
    badge: "Robotics",
    level: "Intermediate",
    accent: "#3b82f6",
    title: "Robotics & Motion Kit",
    tagline: "Build obstacle-avoiding rovers, servo arms, and relay-controlled machines.",
    parts: ["Arduino Nano", "Ultrasonic HC-SR04", "Servo & DC Motor", "Joystick & Relay"],
    previewMain: "/components/ultrasonic_hcsr04/breadboard.svg",
    previewSub: "/components/servo/breadboard.svg",
    href: "/editor?example=2",
  },
  {
    id: "iot",
    badge: "IoT",
    level: "Intermediate",
    accent: "#10b981",
    title: "IoT & Smart Home Kit",
    tagline: "Connect Wi-Fi microcontrollers to environmental, soil, and RFID sensors.",
    parts: ["ESP32 DevKitC", "ESP8266 NodeMCU", "DHT11 & Soil", "RFID RC522"],
    previewMain: "/components/esp32_devkit/breadboard.svg",
    previewSub: "/components/rfid_rc522/breadboard.svg",
    href: "/editor",
  },
  {
    id: "ai",
    badge: "AI & Edge",
    level: "Advanced",
    accent: "#8b5cf6",
    title: "AI & Smart Sensing Kit",
    tagline: "Combine multi-sensor fusion, sound, motion, and edge intelligence.",
    parts: ["ESP32 DevKitC", "PIR & Mic Sensor", "Flame & Touch", "16×2 LCD"],
    previewMain: "/components/pir_sensor/breadboard.svg",
    previewSub: "/components/mic_module/breadboard.svg",
    href: "/editor",
  },
] as const;

const LEARNING_TRACKS = [
  {
    icon: CircuitBoard,
    title: "Electronics",
    accent: "#f59e0b",
    desc: "Voltage dividers, diodes, transistors, 555 timers, and real-time circuit analysis.",
  },
  {
    icon: Bot,
    title: "Robotics",
    accent: "#3b82f6",
    desc: "Ultrasonic ranging, PWM servo kinematics, DC motor drivers, and relay switching.",
  },
  {
    icon: Cpu,
    title: "IoT & Automation",
    accent: "#10b981",
    desc: "ESP32 & ESP8266 nodes, smart irrigation, weather sensing, and RFID access control.",
  },
  {
    icon: BrainCircuit,
    title: "AI & Smart Systems",
    accent: "#8b5cf6",
    desc: "Sensor fusion, acoustic & motion triggers, threshold logic, and embedded TinyML.",
  },
] as const;

export function HomeExperience({ examples }: { examples: readonly ExampleDesignMeta[] }) {
  return (
    <div className="space-y-16 pb-16">
      {/* 1. Hero Entrance */}
      <section
        className="relative mx-auto max-w-6xl px-4 pt-10 sm:pt-14"
        style={{ background: "var(--gradient-hero)", borderRadius: "0 0 2rem 2rem" }}
      >
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: "easeOut" }}
          className="mx-auto max-w-3xl space-y-6 text-center"
        >
          <div
            className="inline-flex items-center gap-2 rounded-full border px-3.5 py-1 text-xs font-semibold"
            style={{
              borderColor: "var(--border)",
              backgroundColor: "var(--accent-soft)",
              color: "var(--accent)",
            }}
          >
            <Sparkles className="h-3.5 w-3.5" />
            {SITE_CONFIG.companyName} · Kits, Courses &amp; Circuit Studio
          </div>

          <h1 className="text-4xl font-extrabold tracking-tight sm:text-6xl lg:leading-[1.06]">
            Build Real Hardware.{" "}
            <span
              style={{
                background: "linear-gradient(135deg, #38bdf8, #8b5cf6, #10b981)",
                WebkitBackgroundClip: "text",
                WebkitTextFillColor: "transparent",
                backgroundClip: "text",
              }}
            >
              Learn by Making.
            </span>
          </h1>

          <p className="mx-auto max-w-2xl text-base leading-relaxed sm:text-lg" style={{ color: "var(--text-muted)" }}>
            At <strong>{SITE_CONFIG.companyName}</strong>, we provide hands-on kits and guided
            courses to learn <strong>Electronics, Robotics, IoT, AI</strong>, and more — scroll to
            watch our hardware assemble, wire itself, and awaken in real time.
          </p>

          <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
            <Link
              href="/store"
              className="inline-flex items-center gap-2 rounded-xl px-6 py-3 text-sm font-semibold text-white shadow-md transition-opacity hover:opacity-90"
              style={{ backgroundColor: "var(--accent)" }}
            >
              Shop Hardware Kits
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/courses"
              className="inline-flex items-center gap-2 rounded-xl border px-6 py-3 text-sm font-semibold transition-colors hover:border-[var(--accent)]"
              style={{ borderColor: "var(--border)", backgroundColor: "var(--surface)" }}
            >
              Explore Courses
            </Link>
            <Link
              href="/editor"
              className="inline-flex items-center gap-2 rounded-xl border px-5 py-3 text-sm font-semibold transition-colors hover:border-[var(--accent)]"
              style={{ borderColor: "var(--border)", backgroundColor: "var(--surface)" }}
            >
              <Play className="h-4 w-4 fill-current" />
              Circuit Studio
            </Link>
          </div>

          <div
            className="flex flex-wrap items-center justify-center gap-6 pt-2 text-xs font-medium"
            style={{ color: "var(--text-muted)" }}
          >
            <span className="inline-flex items-center gap-1.5">
              <Cpu className="h-4 w-4" style={{ color: "var(--accent)" }} />
              Arduino, ESP32 &amp; ESP8266
            </span>
            <span className="inline-flex items-center gap-1.5">
              <GraduationCap className="h-4 w-4" style={{ color: "var(--accent)" }} />
              Project-First Courses
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Usb className="h-4 w-4" style={{ color: "var(--accent)" }} />
              100% Browser USB Flash
            </span>
          </div>
        </motion.div>
      </section>

      {/* 2. Core Scrollytelling: Kinetic Assembly -> Auto-Drawing Wires -> 3D Awakening */}
      <ScrollAssemblyStage />

      {/* 3. Fluid Directional Hardware Marquee */}
      <HardwareMarquee />

      {/* 4. Product Showcase: Seko Labs Kits */}
      <section
        id="kits"
        className="relative mx-auto max-w-6xl space-y-6 px-4"
        style={{ background: "var(--gradient-kits)", borderRadius: "2rem", padding: "2.5rem 1rem" }}
      >
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
              Hardware Kits Built to Spark Curiosity
            </h2>
            <p className="mt-1 text-sm" style={{ color: "var(--text-muted)" }}>
              Curated modules, guided courses, and instant virtual twins in Circuit Studio.
            </p>
          </div>
          <Link
            href="/store"
            className="text-sm font-semibold hover:underline"
            style={{ color: "var(--accent)" }}
          >
            Shop all kits in Store →
          </Link>
        </div>

        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {HARDWARE_KITS.map((kit, idx) => (
            <motion.div
              key={kit.id}
              initial={{ opacity: 0, y: 18 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.35, delay: idx * 0.06 }}
            >
              <Link
                href={kit.href}
                className="group flex h-full flex-col justify-between overflow-hidden rounded-2xl border transition-all duration-200 hover:-translate-y-1 hover:shadow-lg"
                style={{ borderColor: "var(--border)", backgroundColor: "var(--surface)", borderTopWidth: "3px", borderTopColor: kit.accent }}
              >
                <div>
                  <div
                    className="relative flex h-44 items-center justify-center gap-3 border-b p-4"
                    style={{
                      borderColor: "var(--border)",
                      backgroundColor: "var(--surface-muted)",
                    }}
                  >
                    <span
                      className="absolute left-3 top-3 rounded-full px-2.5 py-0.5 text-[11px] font-bold text-white"
                      style={{ backgroundColor: kit.accent }}
                    >
                      {kit.badge}
                    </span>
                    <span
                      className="absolute right-3 top-3 rounded-full border px-2 py-0.5 text-[10px] font-semibold"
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
                      alt={kit.title}
                      width={140}
                      height={120}
                      unoptimized
                      className="mt-4 h-28 w-auto object-contain transition-transform duration-300 group-hover:scale-105"
                    />
                    <Image
                      src={kit.previewSub}
                      alt={`${kit.title} module`}
                      width={90}
                      height={90}
                      unoptimized
                      className="mt-6 h-20 w-auto object-contain transition-transform duration-300 group-hover:scale-110"
                    />
                  </div>

                  <div className="space-y-2.5 p-5">
                    <h3 className="text-base font-bold group-hover:underline">{kit.title}</h3>
                    <p className="text-xs leading-relaxed" style={{ color: "var(--text-muted)" }}>
                      {kit.tagline}
                    </p>
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {kit.parts.map((part) => (
                        <span
                          key={part}
                          className="rounded-md px-2 py-0.5 text-[11px] font-medium"
                          style={{
                            backgroundColor: "var(--surface-muted)",
                            color: "var(--text-muted)",
                          }}
                        >
                          {part}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>

                <div
                  className="flex items-center justify-between border-t px-5 py-3 text-xs font-semibold"
                  style={{ borderColor: "var(--border)", color: "var(--accent)" }}
                >
                  <span>Try Kit in Studio</span>
                  <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" />
                </div>
              </Link>
            </motion.div>
          ))}
        </div>
      </section>

      {/* 5. Courses & Learning Tracks */}
      <section
        id="courses"
        className="relative mx-auto max-w-6xl space-y-6 px-4"
        style={{ background: "var(--gradient-courses)", borderRadius: "2rem", padding: "2.5rem 1rem" }}
      >
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
              Guided Courses Across Four Pillars
            </h2>
            <p className="mt-1 text-sm" style={{ color: "var(--text-muted)" }}>
              Go from zero experience to working prototypes with interactive lessons in Blockly &amp; C++.
            </p>
          </div>
          <Link
            href="/courses"
            className="text-sm font-semibold hover:underline"
            style={{ color: "var(--accent)" }}
          >
            View all courses &amp; chapter plans →
          </Link>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {LEARNING_TRACKS.map((track, idx) => {
            const Icon = track.icon;
            return (
              <motion.div
                key={track.title}
                initial={{ opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ duration: 0.35, delay: idx * 0.06 }}
                className="rounded-2xl border p-5"
                style={{ borderColor: "var(--border)", backgroundColor: "var(--surface)" }}
              >
                <div
                  className="mb-3 inline-flex h-10 w-10 items-center justify-center rounded-xl text-white"
                  style={{ backgroundColor: track.accent }}
                >
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="font-bold">{track.title}</h3>
                <p className="mt-1.5 text-xs leading-relaxed" style={{ color: "var(--text-muted)" }}>
                  {track.desc}
                </p>
              </motion.div>
            );
          })}
        </div>
      </section>

      {/* 6. Quick-Launch Starter Circuits */}
      <section className="mx-auto max-w-6xl space-y-5 px-4">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="text-2xl font-bold tracking-tight">Try a Live Circuit Right Now</h2>
            <p className="mt-1 text-sm" style={{ color: "var(--text-muted)" }}>
              Open any starter project directly in {SITE_CONFIG.companyName} Circuit Studio.
            </p>
          </div>
          <Link
            href="/projects"
            className="text-sm font-semibold hover:underline"
            style={{ color: "var(--accent)" }}
          >
            Open Workspace →
          </Link>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {examples.slice(0, 4).map((ex) => (
            <Link
              key={ex.index}
              href={`/editor?example=${ex.index}`}
              className="group rounded-2xl border p-4 transition-colors hover:border-[var(--accent)]"
              style={{ borderColor: "var(--border)", backgroundColor: "var(--surface)" }}
            >
              <h3 className="font-semibold group-hover:underline">{ex.title}</h3>
              <p className="mt-1.5 text-xs leading-relaxed" style={{ color: "var(--text-muted)" }}>
                {ex.summary}
              </p>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
