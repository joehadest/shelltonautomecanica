"use client";

import * as React from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";
import { KeyboardDismiss } from "@/components/ui/keyboard-dismiss";

interface DialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  children: React.ReactNode;
}

const DialogLabels = React.createContext<{ title: string; description: string } | null>(null);
const emptySubscribe = () => () => {};

function Dialog({ open, onOpenChange, children }: DialogProps) {
  const mounted = React.useSyncExternalStore(emptySubscribe, () => true, () => false);
  const ref = React.useRef<HTMLDialogElement>(null);
  const title = React.useId();
  const description = React.useId();

  React.useEffect(() => {
    const dialog = ref.current;
    if (!mounted || !open || !dialog) return;
    const overflow = document.body.style.overflow;
    dialog.showModal();
    document.body.style.overflow = "hidden";
    return () => {
      dialog.close();
      document.body.style.overflow = overflow;
    };
  }, [mounted, open]);

  if (!mounted) return null;

  return createPortal(
    <DialogLabels.Provider value={{ title, description }}>
      <dialog
        ref={ref}
        className="ui-dialog"
        aria-labelledby={title}
        aria-describedby={description}
        onCancel={(event) => {
          event.preventDefault();
          onOpenChange(false);
        }}
        onClick={(event) => {
          if (event.target !== event.currentTarget) return;
          const rect = event.currentTarget.getBoundingClientRect();
          if (
            event.clientX < rect.left || event.clientX > rect.right ||
            event.clientY < rect.top || event.clientY > rect.bottom
          ) onOpenChange(false);
        }}
      >
        {children}
      </dialog>
    </DialogLabels.Provider>,
    document.body,
  );
}

function DialogContent({
  className,
  children,
  onClose,
}: {
  className?: string;
  children: React.ReactNode;
  onClose?: () => void;
}) {
  return (
    <div className={cn("relative bg-[#111318] p-5 sm:p-6", className)}>
      <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-primary/50 to-transparent" />
      <div className="ui-dialog-controls">
      <KeyboardDismiss />
      {onClose && (
        <button
          type="button"
          onClick={onClose}
          className="flex size-11 cursor-pointer items-center justify-center rounded-xl bg-[#171a21] text-muted-foreground transition-colors hover:bg-white/[0.06] hover:text-foreground"
          aria-label="Fechar"
        >
          <X className="size-5" />
        </button>
      )}
      </div>
      {children}
    </div>
  );
}

function DialogHeader({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("mb-5 flex flex-col space-y-2 pr-10", className)} {...props} />;
}

function DialogTitle({ className, ...props }: React.HTMLAttributes<HTMLHeadingElement>) {
  const labels = React.useContext(DialogLabels);
  return <h2 id={labels?.title} className={cn("text-lg font-semibold leading-snug tracking-tight", className)} {...props} />;
}

function DialogDescription({ className, ...props }: React.HTMLAttributes<HTMLParagraphElement>) {
  const labels = React.useContext(DialogLabels);
  return <p id={labels?.description} className={cn("text-sm leading-relaxed text-muted-foreground", className)} {...props} />;
}

export { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription };
