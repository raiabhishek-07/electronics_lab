"use client";

import React, { useCallback, useEffect, useRef, useSyncExternalStore } from "react";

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

/**
 * Sections the robot recognises — it shows a speech bubble tip near each.
 * `selector` is a CSS selector the robot looks for on-screen.
 */
const GUIDE_ZONES: ReadonlyArray<{ selector: string; tip: string }> = [
  { selector: "#scrollytelling", tip: "Scroll to watch hardware assemble! 🔧" },
  { selector: "#kits", tip: "Pick a kit and start building! 📦" },
  { selector: "#courses", tip: "Courses from beginner to AI expert! 🎓" },
];

export function CursorBot() {
  const reducedMotion = useSyncExternalStore(subscribeReducedMotion, getReducedMotion, () => false);

  const botRef = useRef<HTMLDivElement>(null);
  const eyeLeftRef = useRef<HTMLDivElement>(null);
  const eyeRightRef = useRef<HTMLDivElement>(null);
  const mouthRef = useRef<HTMLDivElement>(null);
  const antennaRef = useRef<HTMLDivElement>(null);
  const leftArmRef = useRef<HTMLDivElement>(null);
  const rightArmRef = useRef<HTMLDivElement>(null);
  const bubbleRef = useRef<HTMLDivElement>(null);
  const bubbleTextRef = useRef<HTMLSpanElement>(null);

  /* Spring physics state — updated via rAF, never triggers React re-renders */
  const posRef = useRef({ x: -80, y: -80 });
  const velRef = useRef({ x: 0, y: 0 });
  const mouseRef = useRef({ x: -80, y: -80 });
  const clickFlashRef = useRef(0);
  const idleTimeRef = useRef(0);
  const lastFrameRef = useRef(0);
  const activeTipRef = useRef("");
  const bubbleTimerRef = useRef(0);

  /* Track mouse position */
  const onMouseMove = useCallback((e: MouseEvent) => {
    mouseRef.current.x = e.clientX;
    mouseRef.current.y = e.clientY;
    idleTimeRef.current = 0;
  }, []);

  const onMouseClick = useCallback(() => {
    clickFlashRef.current = 1;
  }, []);

  /* Touch support */
  const onTouchMove = useCallback((e: TouchEvent) => {
    const t = e.touches[0];
    if (!t) return;
    mouseRef.current.x = t.clientX;
    mouseRef.current.y = t.clientY;
    idleTimeRef.current = 0;
  }, []);

  useEffect(() => {
    if (reducedMotion) return;

    document.addEventListener("mousemove", onMouseMove, { passive: true });
    document.addEventListener("click", onMouseClick, { passive: true });
    document.addEventListener("touchmove", onTouchMove, { passive: true });

    let rafId: number;

    const tick = (now: number) => {
      const dt = Math.min((now - (lastFrameRef.current || now)) / 1000, 0.05);
      lastFrameRef.current = now;
      idleTimeRef.current += dt;

      const bot = botRef.current;
      if (!bot) {
        rafId = requestAnimationFrame(tick);
        return;
      }

      /* ---- Spring-follow physics ---- */
      const target = mouseRef.current;
      const pos = posRef.current;
      const vel = velRef.current;
      // Offset: bot sits 42px below-right of cursor
      const tx = target.x + 28;
      const ty = target.y + 28;
      const stiffness = 6.5;
      const damping = 4.2;
      const ax = stiffness * (tx - pos.x) - damping * vel.x;
      const ay = stiffness * (ty - pos.y) - damping * vel.y;
      vel.x += ax * dt;
      vel.y += ay * dt;
      pos.x += vel.x * dt;
      pos.y += vel.y * dt;

      // Clamp inside viewport
      pos.x = Math.max(0, Math.min(window.innerWidth - 68, pos.x));
      pos.y = Math.max(0, Math.min(window.innerHeight - 76, pos.y));

      /* ---- Apply transform ---- */
      const tiltX = Math.max(-18, Math.min(18, vel.x * 0.14));
      const scale = 1 + Math.min(0.08, Math.abs(vel.x + vel.y) * 0.0003);
      bot.style.transform = `translate3d(${pos.x}px,${pos.y}px,0) rotate(${tiltX}deg) scaleX(${vel.x > 2 ? -1 : 1}) scale(${scale})`;

      /* ---- Eye tracking: pupils follow cursor ---- */
      const dx = target.x - pos.x;
      const dy = target.y - pos.y;
      const dist = Math.sqrt(dx * dx + dy * dy);
      const ex = dist > 5 ? (dx / dist) * 2.8 : 0;
      const ey = dist > 5 ? (dy / dist) * 2.0 : 0;
      if (eyeLeftRef.current) eyeLeftRef.current.style.transform = `translate(${ex}px,${ey}px)`;
      if (eyeRightRef.current) eyeRightRef.current.style.transform = `translate(${ex}px,${ey}px)`;

      /* ---- Mouth expression ---- */
      if (mouthRef.current) {
        if (clickFlashRef.current > 0) {
          mouthRef.current.style.borderRadius = "50%";
          mouthRef.current.style.width = "8px";
          mouthRef.current.style.height = "8px";
        } else if (idleTimeRef.current > 3) {
          // Yawn when idle
          mouthRef.current.style.borderRadius = "50%";
          mouthRef.current.style.width = "7px";
          mouthRef.current.style.height = "5px";
        } else {
          mouthRef.current.style.borderRadius = "0 0 6px 6px";
          mouthRef.current.style.width = "10px";
          mouthRef.current.style.height = "4px";
        }
      }

      /* ---- Antenna bounce ---- */
      if (antennaRef.current) {
        const wobble = Math.sin(now * 0.005) * 4 + tiltX * 0.6;
        antennaRef.current.style.transform = `rotate(${wobble}deg)`;
      }

      /* ---- Arm wave (idle or click) ---- */
      if (leftArmRef.current) {
        const wave = idleTimeRef.current > 2.5 ? Math.sin(now * 0.008) * 25 : tiltX * 0.8;
        leftArmRef.current.style.transform = `rotate(${wave - 15}deg)`;
      }
      if (rightArmRef.current) {
        const wave = clickFlashRef.current > 0 ? -55 : tiltX * -0.6;
        rightArmRef.current.style.transform = `rotate(${wave + 15}deg)`;
      }

      /* ---- Click flash decay ---- */
      if (clickFlashRef.current > 0) {
        clickFlashRef.current = Math.max(0, clickFlashRef.current - dt * 3.5);
      }

      /* ---- Section guide bubbles ---- */
      bubbleTimerRef.current -= dt;
      if (bubbleTimerRef.current <= 0) {
        bubbleTimerRef.current = 1.2; // check every 1.2s
        let newTip = "";
        for (const zone of GUIDE_ZONES) {
          const el = document.querySelector(zone.selector);
          if (!el) continue;
          const rect = el.getBoundingClientRect();
          if (rect.top < window.innerHeight * 0.7 && rect.bottom > window.innerHeight * 0.15) {
            newTip = zone.tip;
            break;
          }
        }
        if (newTip !== activeTipRef.current) {
          activeTipRef.current = newTip;
          if (bubbleRef.current && bubbleTextRef.current) {
            if (newTip) {
              bubbleTextRef.current.textContent = newTip;
              bubbleRef.current.style.opacity = "1";
              bubbleRef.current.style.transform = "translateY(0) scale(1)";
            } else {
              bubbleRef.current.style.opacity = "0";
              bubbleRef.current.style.transform = "translateY(6px) scale(0.9)";
            }
          }
        }
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      document.removeEventListener("mousemove", onMouseMove);
      document.removeEventListener("click", onMouseClick);
      document.removeEventListener("touchmove", onTouchMove);
    };
  }, [reducedMotion, onMouseMove, onMouseClick, onTouchMove]);

  if (reducedMotion) return null;

  return (
    <div
      ref={botRef}
      className="pointer-events-none fixed left-0 top-0 z-[9999]"
      style={{ willChange: "transform" }}
      aria-hidden="true"
    >
      {/* Speech Bubble */}
      <div
        ref={bubbleRef}
        className="absolute -top-10 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-lg px-2.5 py-1 text-[10px] font-bold shadow-md transition-all duration-300"
        style={{
          backgroundColor: "var(--surface)",
          color: "var(--text)",
          border: "1.5px solid var(--accent)",
          opacity: 0,
          transform: "translateY(6px) scale(0.9)",
        }}
      >
        <span ref={bubbleTextRef} />
        {/* Bubble tail */}
        <div
          className="absolute -bottom-1 left-1/2 h-2 w-2 -translate-x-1/2 rotate-45"
          style={{ backgroundColor: "var(--surface)", borderRight: "1.5px solid var(--accent)", borderBottom: "1.5px solid var(--accent)" }}
        />
      </div>

      {/* Robot Body (pure CSS) */}
      <div className="relative h-[62px] w-[52px]">
        {/* Antenna */}
        <div
          ref={antennaRef}
          className="absolute -top-2.5 left-1/2 flex -translate-x-1/2 flex-col items-center"
          style={{ transformOrigin: "bottom center" }}
        >
          <div className="h-2.5 w-2.5 rounded-full bg-emerald-400 shadow-[0_0_8px_#34d399]" />
          <div className="h-3 w-[2px] bg-slate-400" />
        </div>

        {/* Head */}
        <div
          className="absolute left-1/2 top-1 h-[22px] w-[36px] -translate-x-1/2 rounded-t-xl rounded-b-lg"
          style={{ background: "linear-gradient(135deg, #38bdf8, #818cf8)" }}
        >
          {/* Eyes */}
          <div className="absolute left-[7px] top-[7px] flex h-[8px] w-[8px] items-center justify-center rounded-full bg-white">
            <div ref={eyeLeftRef} className="h-[4px] w-[4px] rounded-full bg-slate-900" />
          </div>
          <div className="absolute right-[7px] top-[7px] flex h-[8px] w-[8px] items-center justify-center rounded-full bg-white">
            <div ref={eyeRightRef} className="h-[4px] w-[4px] rounded-full bg-slate-900" />
          </div>
          {/* Mouth */}
          <div className="absolute bottom-[3px] left-1/2 -translate-x-1/2">
            <div
              ref={mouthRef}
              className="transition-all duration-150"
              style={{
                width: "10px",
                height: "4px",
                backgroundColor: "#1e293b",
                borderRadius: "0 0 6px 6px",
              }}
            />
          </div>
        </div>

        {/* Torso */}
        <div
          className="absolute left-1/2 top-[24px] h-[22px] w-[30px] -translate-x-1/2 rounded-lg"
          style={{ background: "linear-gradient(180deg, #1e293b, #0f172a)" }}
        >
          {/* Chest LED */}
          <div className="absolute left-1/2 top-[6px] h-[6px] w-[6px] -translate-x-1/2 rounded-full bg-sky-400 shadow-[0_0_6px_#38bdf8] animate-pulse" />
        </div>

        {/* Left Arm */}
        <div
          ref={leftArmRef}
          className="absolute left-[2px] top-[26px] h-[16px] w-[6px] rounded-full"
          style={{ background: "#64748b", transformOrigin: "top center" }}
        />
        {/* Right Arm */}
        <div
          ref={rightArmRef}
          className="absolute right-[2px] top-[26px] h-[16px] w-[6px] rounded-full"
          style={{ background: "#64748b", transformOrigin: "top center" }}
        />

        {/* Left Leg */}
        <div className="absolute bottom-[2px] left-[13px] h-[12px] w-[7px] rounded-b-md bg-slate-500" />
        {/* Right Leg */}
        <div className="absolute bottom-[2px] right-[13px] h-[12px] w-[7px] rounded-b-md bg-slate-500" />

        {/* Hover glow ring */}
        <div className="absolute -inset-2 rounded-full opacity-20 blur-md" style={{ background: "radial-gradient(circle, #38bdf8 0%, transparent 70%)" }} />
      </div>
    </div>
  );
}
