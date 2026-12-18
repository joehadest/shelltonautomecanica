"use client";

import * as React from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  lockBodyScroll,
  prefersReducedMotion,
  safeCloseDialog,
  safeShowModal,
} from "@/lib/modal-lock";
import { KeyboardDismiss } from "@/components/ui/keyboard-dismiss";
import { useAdminTheme } from "@/components/admin/admin-theme";

const DIALOG_EXIT_MS = 180;

interface DialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  children: React.ReactNode;
}

const DialogLabels = React.createContext<{
  title: string;
  description: string;
} | null>(null);
const emptySubscribe = () => () => {};

function Dialog({ open, onOpenChange, children }: DialogProps) {
  const { theme } = useAdminTheme();
  const mounted = React.useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  );
  const ref = React.useRef<HTMLDialogElement>(null);
  const title = React.useId();
  const description = React.useId();
  const [prevOpen, setPrevOpen] = React.useState(open);
  const [rendered, setRendered] = React.useState(open);
  const [closing, setClosing] = React.useState(false);

  if (open !== prevOpen) {
    setPrevOpen(open);
    if (open) {
      setRendered(true);
      setClosing(false);
    } else if (rendered) {
      setClosing(true);
    }
  }

  React.useEffect(() => {
    if (!open && rendered && closing) {
      const delay = prefersReducedMotion() ? 0 : DIALOG_EXIT_MS;
      const timer = window.setTimeout(() => {
        safeCloseDialog(ref.current);
        setRendered(false);
        setClosing(false);
      }, delay);
      return () => window.clearTimeout(timer);
    }
  }, [open, rendered, closing]);

  React.useEffect(() => {
    const dialog = ref.current;
    if (!mounted || !rendered || !dialog) return;
    const unlock = lockBodyScroll();
    safeShowModal(dialog);
    return () => {
      safeCloseDialog(dialog);
      unlock();
    };
  }, [mounted, rendered]);

  if (!mounted || !rendered) return null;

  return createPortal(
    <DialogLabels.Provider value={{ title, description }}>
      <dialog
        ref={ref}
        data-closing={closing ? "true" : undefined}
        className="ui-dialog admin-theme"
        data-admin-theme={theme}
        aria-labelledby={title}
        aria-describedby={description}
        onCancel={(event) => {
          event.preventDefault();
          onOpenChange(false);
        }}
        onClick={(event) => {
          if (event.target === event.currentTarget) {
            onOpenChange(false);
          }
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
    <div className={cn("ui-dialog-content relative p-5 sm:p-7", className)}>
      <div className="ui-dialog-controls">
        <KeyboardDismiss />
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="admin-close flex size-11 cursor-pointer items-center justify-center rounded-xl text-muted-foreground transition-colors"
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

function DialogHeader({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "ui-dialog-header mb-6 flex flex-col space-y-2 pr-12",
        className,
      )}
      {...props}
    />
  );
}

function DialogTitle({
  className,
  ...props
}: React.HTMLAttributes<HTMLHeadingElement>) {
  const labels = React.useContext(DialogLabels);
  return (
    <h2
      id={labels?.title}
      className={cn(
        "text-lg font-semibold leading-snug tracking-tight",
        className,
      )}
      {...props}
    />
  );
}

function DialogDescription({
  className,
  ...props
}: React.HTMLAttributes<HTMLParagraphElement>) {
  const labels = React.useContext(DialogLabels);
  return (
    <p
      id={labels?.description}
      className={cn("text-sm leading-relaxed text-muted-foreground", className)}
      {...props}
    />
  );
}

export { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription };
