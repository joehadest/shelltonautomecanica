"use client";

import Image from "next/image";
import { useRef } from "react";
import { Cpu, ShieldCheck } from "lucide-react";

/**
 * Palco 3D interativo em CSS puro (`perspective` + `preserve-3d`).
 * Atualiza apenas CSS custom properties via ref (zero re-renders, 100% GPU).
 */
export function Hero3DStage() {
  const stageRef = useRef<HTMLDivElement>(null);

  function handlePointerMove(event: React.PointerEvent<HTMLDivElement>) {
    if (event.pointerType === "touch") return;
    if (
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }
    const el = stageRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const x = (event.clientX - rect.left) / rect.width;
    const y = (event.clientY - rect.top) / rect.height;
    const tiltY = (x - 0.5) * 14;
    const tiltX = (0.5 - y) * 12;

    el.style.setProperty("--tilt-x", `${tiltX.toFixed(2)}deg`);
    el.style.setProperty("--tilt-y", `${tiltY.toFixed(2)}deg`);
    el.style.setProperty("--glow-x", `${(x * 100).toFixed(1)}%`);
    el.style.setProperty("--glow-y", `${(y * 100).toFixed(1)}%`);
  }

  function handlePointerLeave() {
    const el = stageRef.current;
    if (!el) return;
    el.style.setProperty("--tilt-x", "0deg");
    el.style.setProperty("--tilt-y", "0deg");
    el.style.setProperty("--glow-x", "50%");
    el.style.setProperty("--glow-y", "50%");
  }

  return (
    <div
      ref={stageRef}
      className="ws-stage"
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
    >
      <div className="ws-stage-scene">
        <div className="ws-stage-glow" aria-hidden="true" />
        <div className="ws-stage-dial" aria-hidden="true" />
        <div className="ws-stage-ring" aria-hidden="true" />
        <div className="ws-stage-floor-shadow" aria-hidden="true" />

        <div className="ws-stage-brake-wrap">
          <Image
            src="/shellton-brake-3d.webp"
            alt="Conjunto de freio modelado em 3D com disco de aço perfurado e pinça vermelha Shellton"
            width={1400}
            height={1400}
            priority
            sizes="(max-width: 767px) 84vw, (max-width: 1023px) 60vw, 46vw"
            className="workshop-brake"
          />
        </div>

        <div className="ws-hud-chip ws-hud-chip-top" aria-hidden="true">
          <span className="ws-hud-icon">
            <Cpu size={15} />
          </span>
          <div>
            <strong>Scanner OBD-II</strong>
            <small>Diagnóstico preciso</small>
          </div>
        </div>

        <div className="ws-hud-chip ws-hud-chip-bottom" aria-hidden="true">
          <span className="ws-hud-icon">
            <ShieldCheck size={15} />
          </span>
          <div>
            <strong>Peças homologadas</strong>
            <small>Garantia em cada serviço</small>
          </div>
        </div>
      </div>
    </div>
  );
}
