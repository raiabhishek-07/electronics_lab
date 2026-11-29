"use client";

import React, { useSyncExternalStore } from "react";
import Image from "next/image";
import { motion } from "framer-motion";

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

const ROW_TOP = [
  { name: "Arduino Uno Rev3", tag: "Microcontroller", src: "/components/arduino_uno/breadboard.svg" },
  { name: "ESP32 DevKitC", tag: "Wi-Fi + BLE", src: "/components/esp32_devkit/breadboard.svg" },
  { name: "ESP8266 NodeMCU", tag: "IoT Node", src: "/components/esp8266_nodemcu/breadboard.svg" },
  { name: "Arduino Nano", tag: "Compact MCU", src: "/components/arduino_nano/breadboard.svg" },
  { name: "RFID RC522", tag: "13.56MHz SPI", src: "/components/rfid_rc522/breadboard.svg" },
  { name: "2-Axis Joystick", tag: "Control", src: "/components/joystick/breadboard.svg" },
  { name: "5V Relay Module", tag: "Switching", src: "/components/relay_module/breadboard.svg" },
];

const ROW_BOTTOM = [
  { name: "Ultrasonic HC-SR04", tag: "Robotics", src: "/components/ultrasonic_hcsr04/breadboard.svg" },
  { name: "PIR Motion", tag: "Security", src: "/components/pir_sensor/breadboard.svg" },
  { name: "DHT11 Climate", tag: "IoT Sensor", src: "/components/dht11/breadboard.svg" },
  { name: "Flame Sensor", tag: "IR Detection", src: "/components/flame_sensor/breadboard.svg" },
  { name: "Mic Sound Module", tag: "Audio / AI", src: "/components/mic_module/breadboard.svg" },
  { name: "Soil Moisture", tag: "Smart Ag", src: "/components/soil_moisture/breadboard.svg" },
  { name: "Raindrop Sensor", tag: "Weather", src: "/components/rain_sensor/breadboard.svg" },
  { name: "Traffic Light", tag: "Optoelectronics", src: "/components/traffic_light/breadboard.svg" },
];

function MarqueeTrack({
  items,
  reverse = false,
  reducedMotion,
}: {
  items: ReadonlyArray<{ name: string; tag: string; src: string }>;
  reverse?: boolean;
  reducedMotion: boolean;
}) {
  const doubled = [...items, ...items];

  return (
    <div className="relative flex overflow-hidden [mask-image:linear-gradient(to_right,transparent,black_8%,black_92%,transparent)]">
      <motion.div
        className="flex shrink-0 gap-4 py-1"
        animate={
          reducedMotion
            ? undefined
            : {
                x: reverse ? ["-50%", "0%"] : ["0%", "-50%"],
              }
        }
        transition={
          reducedMotion
            ? undefined
            : {
                repeat: Infinity,
                ease: "linear",
                duration: 34,
              }
        }
        style={{ willChange: "transform" }}
      >
        {doubled.map((item, idx) => (
          <div
            key={`${item.name}-${idx}`}
            className="flex w-52 shrink-0 items-center gap-3 rounded-2xl border px-3.5 py-2.5 shadow-sm transition-transform duration-200 hover:-translate-y-0.5"
            style={{ borderColor: "var(--border)", backgroundColor: "var(--surface)" }}
          >
            <div
              className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl p-1.5"
              style={{ backgroundColor: "var(--surface-muted)" }}
            >
              <Image
                src={item.src}
                alt={item.name}
                width={48}
                height={48}
                unoptimized
                className="h-10 w-auto object-contain"
              />
            </div>
            <div className="min-w-0">
              <p className="truncate text-xs font-bold">{item.name}</p>
              <p className="truncate text-[10px] font-medium" style={{ color: "var(--text-muted)" }}>
                {item.tag}
              </p>
            </div>
          </div>
        ))}
      </motion.div>
    </div>
  );
}

export function HardwareMarquee() {
  const reducedMotion = useSyncExternalStore(subscribeReducedMotion, getReducedMotion, () => false);

  return (
    <section className="space-y-4 overflow-hidden py-4" aria-label="Hardware modules ecosystem">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-4">
        <p className="text-xs font-bold uppercase tracking-wider" style={{ color: "var(--text-muted)" }}>
          Included Across Seko Labs Kits &amp; Virtual Library
        </p>
        <span className="text-xs font-medium" style={{ color: "var(--accent)" }}>
          Controllers · Sensors · Actuators
        </span>
      </div>

      <MarqueeTrack items={ROW_TOP} reducedMotion={reducedMotion} />
      <MarqueeTrack items={ROW_BOTTOM} reverse reducedMotion={reducedMotion} />
    </section>
  );
}
