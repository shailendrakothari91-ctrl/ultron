import React, { useEffect, useRef } from "react";
import type { ModuleId, OrbState } from "../types";

export interface SatelliteNode {
  id: ModuleId | "brain" | "voice";
  label: string;
  color: string;
  angleOffset: number;
}

const SATELLITES: SatelliteNode[] = [
  { id: "brain", label: "GEMINI", color: "#a855f7", angleOffset: -Math.PI / 2 },
  { id: "voice", label: "ELEVENLABS", color: "#f43f5e", angleOffset: -Math.PI / 2 + (Math.PI * 2) / 10 },
  { id: "youtube", label: "YOUTUBE", color: "#ef4444", angleOffset: -Math.PI / 2 + (Math.PI * 4) / 10 },
  { id: "calendar", label: "CALENDAR", color: "#06b6d4", angleOffset: -Math.PI / 2 + (Math.PI * 6) / 10 },
  { id: "calls", label: "CALLS", color: "#10b981", angleOffset: -Math.PI / 2 + (Math.PI * 8) / 10 },
  { id: "stocks", label: "STOCKS", color: "#f59e0b", angleOffset: -Math.PI / 2 + (Math.PI * 10) / 10 },
  { id: "memory", label: "MEMORY", color: "#3b82f6", angleOffset: -Math.PI / 2 + (Math.PI * 12) / 10 },
  { id: "instagram", label: "INSTAGRAM", color: "#ec4899", angleOffset: -Math.PI / 2 + (Math.PI * 14) / 10 },
  { id: "indiamart", label: "INDIAMART", color: "#14b8a6", angleOffset: -Math.PI / 2 + (Math.PI * 16) / 10 },
  { id: "tradeindia", label: "TRADEINDIA", color: "#f97316", angleOffset: -Math.PI / 2 + (Math.PI * 18) / 10 },
];

interface OrbsCanvasProps {
  orbState: OrbState;
  audioLevel: number; // 0..1 combined mic / speech amplitude
  activeModule: ModuleId;
  pulsingNode?: string | null;
  onSelectModule: (mod: ModuleId) => void;
  onCoreClick: () => void;
}

interface Particle {
  angle: number;
  radius: number;
  speed: number;
  size: number;
  alpha: number;
  orbitTilt: number;
}

const STATE_PALETTE: Record<OrbState, { primary: string; secondary: string; glow: string }> = {
  idle: { primary: "#f43f5e", secondary: "#fb7185", glow: "rgba(244, 63, 94, 0.45)" },
  listening: { primary: "#06b6d4", secondary: "#22d3ee", glow: "rgba(6, 182, 212, 0.55)" },
  thinking: { primary: "#a855f7", secondary: "#f59e0b", glow: "rgba(168, 85, 247, 0.55)" },
  speaking: { primary: "#ff2e54", secondary: "#fb923c", glow: "rgba(255, 46, 84, 0.65)" },
  calling: { primary: "#10b981", secondary: "#34d399", glow: "rgba(16, 185, 129, 0.55)" },
};

export const OrbsCanvas: React.FC<OrbsCanvasProps> = ({
  orbState,
  audioLevel,
  activeModule,
  pulsingNode,
  onSelectModule,
  onCoreClick,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stateRef = useRef({ orbState, audioLevel, activeModule, pulsingNode });
  stateRef.current = { orbState, audioLevel, activeModule, pulsingNode };

  const satPositionsRef = useRef<
    Array<{ id: SatelliteNode["id"]; x: number; y: number; r: number }>
  >([]);
  const corePosRef = useRef({ x: 0, y: 0, r: 80 });
  const hoveredIdRef = useRef<string | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const particles: Particle[] = Array.from({ length: 95 }, (_, i) => ({
      angle: (Math.PI * 2 * i) / 95 + Math.random() * 0.4,
      radius: 105 + Math.random() * 145,
      speed: (0.002 + Math.random() * 0.004) * (i % 2 === 0 ? 1 : -1),
      size: 1 + Math.random() * 2.1,
      alpha: 0.25 + Math.random() * 0.65,
      orbitTilt: 0.65 + Math.random() * 0.35,
    }));

    let animId = 0;
    let time = 0;
    let smoothAudio = 0;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.floor(rect.width * dpr));
      canvas.height = Math.max(1, Math.floor(rect.height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    window.addEventListener("resize", resize);

    const draw = () => {
      const rect = canvas.getBoundingClientRect();
      const w = rect.width;
      const h = rect.height;
      const cx = w / 2;
      const cy = h / 2;

      const { orbState: curState, audioLevel: rawLevel, activeModule: curMod, pulsingNode: pulseId } =
        stateRef.current;

      smoothAudio += (rawLevel - smoothAudio) * 0.22;
      const speedMult =
        curState === "thinking" ? 2.4 : curState === "speaking" ? 1.8 : curState === "listening" ? 1.45 : 1;
      time += 0.018 * speedMult;

      const palette = STATE_PALETTE[curState];
      const minDim = Math.min(w, h);
      const baseRadius = Math.max(54, Math.min(92, minDim * 0.17));
      const dynamicRadius = baseRadius * (1 + smoothAudio * 0.28 + Math.sin(time * 2.2) * 0.03);
      corePosRef.current = { x: cx, y: cy, r: dynamicRadius + 16 };

      ctx.clearRect(0, 0, w, h);

      // Ambient deep core halo
      const haloGrad = ctx.createRadialGradient(cx, cy, dynamicRadius * 0.2, cx, cy, minDim * 0.48);
      haloGrad.addColorStop(0, palette.glow);
      haloGrad.addColorStop(0.45, "rgba(15, 23, 42, 0.18)");
      haloGrad.addColorStop(1, "rgba(4, 5, 9, 0)");
      ctx.fillStyle = haloGrad;
      ctx.beginPath();
      ctx.arc(cx, cy, minDim * 0.48, 0, Math.PI * 2);
      ctx.fill();

      // Orbit ring track for satellites
      const orbitRx = Math.min(w * 0.39, minDim * 0.41);
      const orbitRy = Math.min(h * 0.37, minDim * 0.38);

      ctx.save();
      ctx.strokeStyle = "rgba(148, 163, 184, 0.12)";
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 8]);
      ctx.beginPath();
      ctx.ellipse(cx, cy, orbitRx, orbitRy, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      // Particles
      for (const p of particles) {
        p.angle += p.speed * (1 + smoothAudio * 2.5);
        const rPulse = p.radius * (minDim / 520) * (1 + smoothAudio * 0.15);
        const px = cx + Math.cos(p.angle) * rPulse;
        const py = cy + Math.sin(p.angle) * rPulse * p.orbitTilt;
        ctx.fillStyle =
          p.size > 2.2
            ? `${palette.secondary}${Math.round(p.alpha * 255)
                .toString(16)
                .padStart(2, "0")}`
            : `rgba(226, 232, 240, ${p.alpha * 0.65})`;
        ctx.beginPath();
        ctx.arc(px, py, p.size, 0, Math.PI * 2);
        ctx.fill();
      }

      // Three tilted 3D gyroscopic rings around core
      for (let ring = 0; ring < 3; ring++) {
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(time * (ring % 2 === 0 ? 0.45 : -0.35) + (ring * Math.PI) / 3);
        const rx = dynamicRadius * (1.28 + ring * 0.18);
        const ry = rx * (0.34 + 0.18 * Math.sin(time + ring));
        ctx.strokeStyle =
          ring === 0
            ? palette.primary
            : ring === 1
              ? "rgba(226, 232, 240, 0.25)"
              : palette.secondary;
        ctx.globalAlpha = ring === 1 ? 0.45 : 0.65;
        ctx.lineWidth = ring === 0 ? 1.8 : 1.1;
        ctx.beginPath();
        ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
        ctx.stroke();

        // Orbiting energy node on ring
        const nodeAngle = time * (1.8 - ring * 0.35) + ring * 2.1;
        const nx = Math.cos(nodeAngle) * rx;
        const ny = Math.sin(nodeAngle) * ry;
        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.arc(nx, ny, 2.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Audio-reactive radial harmonic spikes
      const spikeCount = 64;
      ctx.save();
      ctx.translate(cx, cy);
      for (let i = 0; i < spikeCount; i++) {
        const theta = (Math.PI * 2 * i) / spikeCount + time * 0.3;
        const wave =
          Math.sin(i * 0.45 + time * 5) * 0.5 +
          Math.cos(i * 0.25 - time * 3.5) * 0.5;
        const amp = (4 + smoothAudio * 36) * (0.45 + Math.abs(wave) * 0.75);
        const r1 = dynamicRadius * 0.98;
        const r2 = r1 + amp;
        ctx.strokeStyle = i % 2 === 0 ? palette.primary : palette.secondary;
        ctx.globalAlpha = 0.3 + smoothAudio * 0.55;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(Math.cos(theta) * r1, Math.sin(theta) * r1);
        ctx.lineTo(Math.cos(theta) * r2, Math.sin(theta) * r2);
        ctx.stroke();
      }
      ctx.restore();

      // Core plasma sphere
      const coreGrad = ctx.createRadialGradient(
        cx - dynamicRadius * 0.24,
        cy - dynamicRadius * 0.24,
        dynamicRadius * 0.08,
        cx,
        cy,
        dynamicRadius
      );
      coreGrad.addColorStop(0, "#ffffff");
      coreGrad.addColorStop(0.22, palette.secondary);
      coreGrad.addColorStop(0.62, palette.primary);
      coreGrad.addColorStop(1, "rgba(10, 12, 20, 0.96)");

      ctx.save();
      ctx.shadowColor = palette.primary;
      ctx.shadowBlur = 32 + smoothAudio * 40;
      ctx.fillStyle = coreGrad;
      ctx.beginPath();
      ctx.arc(cx, cy, dynamicRadius, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Inner Ultron geometric eye-slit / iris lattice
      ctx.save();
      ctx.translate(cx, cy);
      ctx.strokeStyle = "rgba(255, 255, 255, 0.35)";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(0, 0, dynamicRadius * 0.52, 0, Math.PI * 2);
      ctx.stroke();

      // Core inner pulse diamond
      const d = dynamicRadius * (0.24 + smoothAudio * 0.1);
      ctx.strokeStyle = "rgba(255, 255, 255, 0.75)";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(0, -d);
      ctx.lineTo(d * 1.1, 0);
      ctx.lineTo(0, d);
      ctx.lineTo(-d * 1.1, 0);
      ctx.closePath();
      ctx.stroke();
      ctx.restore();

      // Satellite Capability Orbs
      const satNodes: Array<{ id: SatelliteNode["id"]; x: number; y: number; r: number }> = [];
      SATELLITES.forEach((sat, idx) => {
        const theta = sat.angleOffset + time * 0.14;
        const sx = cx + Math.cos(theta) * orbitRx;
        const sy = cy + Math.sin(theta) * orbitRy;
        const isActive = sat.id === curMod || sat.id === pulseId;
        const isHover = hoveredIdRef.current === sat.id;
        const satR = isActive || isHover ? 22 : 17;

        satNodes.push({ id: sat.id, x: sx, y: sy, r: satR + 10 });

        // Neural tether beam from core to satellite
        ctx.save();
        const beamGrad = ctx.createLinearGradient(cx, cy, sx, sy);
        beamGrad.addColorStop(0, "rgba(255,255,255,0.03)");
        beamGrad.addColorStop(1, isActive ? `${sat.color}aa` : `${sat.color}33`);
        ctx.strokeStyle = beamGrad;
        ctx.lineWidth = isActive ? 2 : 1;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(sx, sy);
        ctx.stroke();

        // Traveling signal pulse along tether when active or pulsing
        if (isActive || curState === "thinking") {
          const tProg = (time * 1.5 + idx * 0.2) % 1;
          const px = cx + (sx - cx) * tProg;
          const py = cy + (sy - cy) * tProg;
          ctx.fillStyle = sat.color;
          ctx.beginPath();
          ctx.arc(px, py, 2.8, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();

        // Satellite orb glow & sphere
        ctx.save();
        ctx.shadowColor = sat.color;
        ctx.shadowBlur = isActive ? 24 : 12;
        const sg = ctx.createRadialGradient(sx - 5, sy - 5, 2, sx, sy, satR);
        sg.addColorStop(0, "#ffffff");
        sg.addColorStop(0.35, sat.color);
        sg.addColorStop(1, "#090d18");
        ctx.fillStyle = sg;
        ctx.beginPath();
        ctx.arc(sx, sy, satR, 0, Math.PI * 2);
        ctx.fill();

        if (isActive) {
          ctx.strokeStyle = "#ffffff";
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(sx, sy, satR + 5, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();

        // Label beneath satellite orb
        ctx.save();
        ctx.font = '600 10px "Orbitron", sans-serif';
        ctx.textAlign = "center";
        ctx.fillStyle = isActive ? "#ffffff" : "rgba(203, 213, 225, 0.78)";
        ctx.fillText(sat.label, sx, sy + satR + 14);
        ctx.restore();
      });

      satPositionsRef.current = satNodes;
      animId = requestAnimationFrame(draw);
    };

    animId = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener("resize", resize);
    };
  }, []);

  const hitTest = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const x = clientX - rect.left;
    const y = clientY - rect.top;

    for (const node of satPositionsRef.current) {
      const dx = x - node.x;
      const dy = y - node.y;
      if (dx * dx + dy * dy <= node.r * node.r) {
        return node.id;
      }
    }

    const c = corePosRef.current;
    const cdx = x - c.x;
    const cdy = y - c.y;
    if (cdx * cdx + cdy * cdy <= c.r * c.r) {
      return "core" as const;
    }
    return null;
  };

  const handleClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const hit = hitTest(e.clientX, e.clientY);
    if (!hit) return;
    if (hit === "core" || hit === "brain" || hit === "voice") {
      onCoreClick();
    } else {
      onSelectModule(hit);
    }
  };

  const handleMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const hit = hitTest(e.clientX, e.clientY);
    hoveredIdRef.current = hit;
    if (canvasRef.current) {
      canvasRef.current.style.cursor = hit ? "pointer" : "default";
    }
  };

  return (
    <canvas
      ref={canvasRef}
      onClick={handleClick}
      onMouseMove={handleMove}
      className="h-full w-full select-none"
      aria-label="Ultron Neural Orbs Interface"
    />
  );
};
