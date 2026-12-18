"use client";

import type { HTMLAttributes, ReactNode } from "react";
import { cn } from "@/lib/utils";

interface SpotlightCardProps extends HTMLAttributes<HTMLElement> {
  as?: "article" | "div";
  children: ReactNode;
}

/**
 * Card com borda especular 1px e reflexo metálico seguindo o ponteiro via CSS vars.
 * Zero re-renders React: atualiza apenas --mx e --my diretamente no nó DOM.
 */
export function SpotlightCard({
  as = "div",
  className,
  children,
  onPointerMove,
  ...props
}: SpotlightCardProps) {
  function handleMove(event: React.PointerEvent<HTMLElement>) {
    if (event.pointerType !== "touch") {
      const rect = event.currentTarget.getBoundingClientRect();
      event.currentTarget.style.setProperty(
        "--mx",
        `${(event.clientX - rect.left).toFixed(1)}px`,
      );
      event.currentTarget.style.setProperty(
        "--my",
        `${(event.clientY - rect.top).toFixed(1)}px`,
      );
    }
    onPointerMove?.(event);
  }

  const Tag = as;

  return (
    <Tag
      className={cn("ws-spotlight-card ws-reveal", className)}
      onPointerMove={handleMove}
      {...props}
    >
      {children}
    </Tag>
  );
}
