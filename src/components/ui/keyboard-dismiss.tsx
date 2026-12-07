"use client";

import { Keyboard } from "lucide-react";
import { cn } from "@/lib/utils";

export function KeyboardDismiss({ className }: { className?: string }) {
  return (
    <button
      type="button"
      className={cn("admin-keyboard-dismiss", className)}
      aria-label="Ocultar teclado"
      onPointerDown={(event) => event.preventDefault()}
      onClick={() => {
        const field = document.activeElement;
        if (field instanceof HTMLElement) field.blur();
      }}
    >
      <Keyboard size={17} aria-hidden="true" />
      Concluir
    </button>
  );
}
