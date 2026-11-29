"use client";

import React, { Component, useMemo, useRef, useSyncExternalStore } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { Float, RoundedBox, Sparkles } from "@react-three/drei";
import { Bloom, EffectComposer } from "@react-three/postprocessing";
import * as THREE from "three";

interface AwakeningCanvasProps {
  scrollProgressRef: React.MutableRefObject<number>;
  reducedMotion: boolean;
}

class WebGLErrorBoundary extends Component<
  { fallback: React.ReactNode; children: React.ReactNode },
  { hasError: boolean }
> {
  constructor(props: { fallback: React.ReactNode; children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) return this.props.fallback;
    return this.props.children;
  }
}

function SekoBotScene({
  scrollProgressRef,
  reducedMotion,
}: {
  scrollProgressRef: React.MutableRefObject<number>;
  reducedMotion: boolean;
}) {
  const rootRef = useRef<THREE.Group>(null);
  const headRef = useRef<THREE.Group>(null);
  const leftEyeMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const rightEyeMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const antennaMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const coreMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const ledRefs = useRef<Array<THREE.MeshStandardMaterial | null>>([]);
  const ledPositions = useMemo<Array<[number, number, number]>>(
    () => [
      [-1.4, -0.95, 0.35],
      [-0.7, -0.95, 0.65],
      [0.7, -0.95, 0.65],
      [1.4, -0.95, 0.35],
    ],
    []
  );

  useFrame((state, delta) => {
    const progress = reducedMotion ? 1 : scrollProgressRef.current;
    // Activation ramps from 0 -> 1 between scroll 0.62 and 0.92
    const power = THREE.MathUtils.clamp((progress - 0.62) / 0.3, 0, 1);
    const t = state.clock.elapsedTime;

    if (rootRef.current) {
      const targetY = -0.15 + power * 0.25 + (reducedMotion ? 0 : Math.sin(t * 1.8) * 0.06 * power);
      rootRef.current.position.y = THREE.MathUtils.lerp(rootRef.current.position.y, targetY, Math.min(1, delta * 5));
      const targetRotY = (progress - 0.5) * 0.45 + (reducedMotion ? 0 : Math.sin(t * 0.7) * 0.12 * power);
      rootRef.current.rotation.y = THREE.MathUtils.lerp(rootRef.current.rotation.y, targetRotY, Math.min(1, delta * 4));
    }

    if (headRef.current) {
      const targetTilt = (1 - power) * 0.28 + (reducedMotion ? 0 : Math.sin(t * 1.3) * 0.04 * power);
      headRef.current.rotation.x = THREE.MathUtils.lerp(headRef.current.rotation.x, targetTilt, Math.min(1, delta * 5));
    }

    const eyeGlow = 0.15 + power * 4.2 + (reducedMotion ? 0 : Math.sin(t * 3.5) * 0.35 * power);
    if (leftEyeMatRef.current) leftEyeMatRef.current.emissiveIntensity = eyeGlow;
    if (rightEyeMatRef.current) rightEyeMatRef.current.emissiveIntensity = eyeGlow;

    const pulseGlow = 0.2 + power * 3.6 + (reducedMotion ? 0 : Math.sin(t * 4.2) * 0.7 * power);
    if (antennaMatRef.current) antennaMatRef.current.emissiveIntensity = pulseGlow;
    if (coreMatRef.current) coreMatRef.current.emissiveIntensity = 0.1 + power * 2.8;

    ledRefs.current.forEach((mat, idx) => {
      if (!mat) return;
      const wave = reducedMotion ? 1 : 0.65 + 0.35 * Math.sin(t * 4 - idx * 0.9);
      mat.emissiveIntensity = power * 3.5 * wave;
    });
  });

  return (
    <>
      <ambientLight intensity={0.45} />
      <directionalLight position={[4, 6, 5]} intensity={1.35} color="#ffffff" />
      <pointLight position={[-3, 2, 3]} intensity={1.2} color="#38bdf8" />
      <pointLight position={[3, -1, 2]} intensity={0.9} color="#818cf8" />

      <group ref={rootRef}>
        <Float speed={reducedMotion ? 0 : 2} rotationIntensity={reducedMotion ? 0 : 0.12} floatIntensity={reducedMotion ? 0 : 0.25}>
          {/* Torso / Motherboard Core */}
          <RoundedBox args={[1.35, 1.1, 0.78]} radius={0.14} smoothness={4} position={[0, -0.15, 0]}>
            <meshStandardMaterial color="#182235" metalness={0.65} roughness={0.28} />
          </RoundedBox>

          {/* Emissive Chest Core */}
          <mesh position={[0, -0.15, 0.41]}>
            <ringGeometry args={[0.16, 0.25, 32]} />
            <meshStandardMaterial
              ref={coreMatRef}
              color="#38bdf8"
              emissive="#38bdf8"
              emissiveIntensity={0.2}
              toneMapped={false}
            />
          </mesh>

          {/* Head */}
          <group ref={headRef} position={[0, 0.78, 0]}>
            <RoundedBox args={[1.18, 0.76, 0.72]} radius={0.16} smoothness={4}>
              <meshStandardMaterial color="#1e293b" metalness={0.55} roughness={0.25} />
            </RoundedBox>
            {/* Visor Plate */}
            <RoundedBox args={[0.92, 0.42, 0.08]} radius={0.08} smoothness={3} position={[0, 0.02, 0.35]}>
              <meshStandardMaterial color="#090d16" metalness={0.8} roughness={0.15} />
            </RoundedBox>
            {/* Left & Right Glowing Eyes */}
            <mesh position={[-0.22, 0.02, 0.4]}>
              <sphereGeometry args={[0.095, 20, 20]} />
              <meshStandardMaterial
                ref={leftEyeMatRef}
                color="#38bdf8"
                emissive="#38bdf8"
                emissiveIntensity={0.2}
                toneMapped={false}
              />
            </mesh>
            <mesh position={[0.22, 0.02, 0.4]}>
              <sphereGeometry args={[0.095, 20, 20]} />
              <meshStandardMaterial
                ref={rightEyeMatRef}
                color="#38bdf8"
                emissive="#38bdf8"
                emissiveIntensity={0.2}
                toneMapped={false}
              />
            </mesh>
            {/* Antenna */}
            <mesh position={[0, 0.48, 0]}>
              <cylinderGeometry args={[0.03, 0.04, 0.28, 12]} />
              <meshStandardMaterial color="#64748b" metalness={0.8} roughness={0.2} />
            </mesh>
            <mesh position={[0, 0.66, 0]}>
              <octahedronGeometry args={[0.11, 0]} />
              <meshStandardMaterial
                ref={antennaMatRef}
                color="#34d399"
                emissive="#10b981"
                emissiveIntensity={0.2}
                toneMapped={false}
              />
            </mesh>
          </group>

          {/* Left & Right Servo Arms */}
          <RoundedBox args={[0.24, 0.72, 0.24]} radius={0.08} smoothness={3} position={[-0.9, -0.18, 0]}>
            <meshStandardMaterial color="#334155" metalness={0.6} roughness={0.3} />
          </RoundedBox>
          <RoundedBox args={[0.24, 0.72, 0.24]} radius={0.08} smoothness={3} position={[0.9, -0.18, 0]}>
            <meshStandardMaterial color="#334155" metalness={0.6} roughness={0.3} />
          </RoundedBox>
        </Float>

        {/* Motherboard Base Ring & Status LEDs */}
        <mesh position={[0, -1.02, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[1.15, 1.55, 48]} />
          <meshStandardMaterial color="#1e293b" metalness={0.7} roughness={0.3} side={THREE.DoubleSide} />
        </mesh>

        {ledPositions.map((pos, i) => (
          <mesh key={i} position={pos}>
            <sphereGeometry args={[0.08, 16, 16]} />
            <meshStandardMaterial
              ref={(el) => {
                ledRefs.current[i] = el;
              }}
              color={i % 2 === 0 ? "#22c55e" : "#38bdf8"}
              emissive={i % 2 === 0 ? "#22c55e" : "#38bdf8"}
              emissiveIntensity={0.1}
              toneMapped={false}
            />
          </mesh>
        ))}

        {!reducedMotion && (
          <Sparkles count={28} scale={[4, 2.8, 3]} size={2.2} speed={0.45} color="#38bdf8" />
        )}
      </group>

      <EffectComposer multisampling={0}>
        <Bloom intensity={0.85} luminanceThreshold={1.0} luminanceSmoothing={0.25} mipmapBlur />
      </EffectComposer>
    </>
  );
}

function WebGLFallback() {
  return (
    <div
      className="flex h-full w-full flex-col items-center justify-center gap-3 rounded-2xl border p-6 text-center"
      style={{
        borderColor: "var(--border)",
        background: "radial-gradient(circle at center, rgba(31,111,229,0.18), var(--surface))",
      }}
    >
      <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-sky-500/20 shadow-[0_0_28px_rgba(56,189,248,0.45)]">
        <span className="h-5 w-5 rounded-full bg-emerald-400 shadow-[0_0_16px_#34d399]" />
      </div>
      <p className="text-sm font-bold">Seko-Bot System Online</p>
      <p className="max-w-xs text-xs" style={{ color: "var(--text-muted)" }}>
        Hardware initialized &amp; ready to simulate in Circuit Studio.
      </p>
    </div>
  );
}

const emptySubscribe = () => () => {};
function getWebGLSnapshot(): boolean {
  try {
    const canvas = document.createElement("canvas");
    return Boolean(canvas.getContext("webgl2") || canvas.getContext("webgl"));
  } catch {
    return false;
  }
}

export function AwakeningCanvas({ scrollProgressRef, reducedMotion }: AwakeningCanvasProps) {
  const webglReady = useSyncExternalStore(emptySubscribe, getWebGLSnapshot, () => false);

  if (!webglReady) {
    return <WebGLFallback />;
  }

  return (
    <WebGLErrorBoundary fallback={<WebGLFallback />}>
      <div className="h-full w-full" aria-hidden="true">
        <Canvas
          dpr={[1, 1.5]}
          camera={{ position: [0, 0.35, 4.3], fov: 42 }}
          gl={{ antialias: false, alpha: true, powerPreference: "high-performance" }}
        >
          <SekoBotScene scrollProgressRef={scrollProgressRef} reducedMotion={reducedMotion} />
        </Canvas>
      </div>
    </WebGLErrorBoundary>
  );
}
