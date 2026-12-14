"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  lockBodyScroll,
  prefersReducedMotion,
  safeCloseDialog,
  safeShowModal,
} from "@/lib/modal-lock";
import { KeyboardDismiss } from "@/components/ui/keyboard-dismiss";
import styles from "./documentos.module.css";

const MODAL_EXIT_MS = 180;

const ModalCloseContext = createContext<(() => void) | null>(null);

/** Permite que botões internos (ex.: Cancelar) acionem a animação de saída do modal. */
export function useModalClose(fallback?: () => void) {
  const ctx = useContext(ModalCloseContext);
  return ctx ?? fallback ?? (() => {});
}

type DocumentoModalProps = {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  eyebrow?: string;
  children: ReactNode;
  footer?: ReactNode | ((close: () => void) => ReactNode);
  wide?: boolean;
  compactOnShortScreens?: boolean;
};

/** O dialog nativo mantém foco, Escape e conteúdo de fundo inativo, com entrada e saída animadas. */
export function DocumentoModal({
  open,
  onClose,
  title,
  description,
  eyebrow = "Documentos da oficina",
  children,
  footer,
  wide,
  compactOnShortScreens,
}: DocumentoModalProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const onCloseRef = useRef(onClose);
  const titleId = useId();
  const descriptionId = useId();
  const [prevOpen, setPrevOpen] = useState(open);
  const [rendered, setRendered] = useState(open);
  const [closingMode, setClosingMode] = useState<null | "user" | "prop">(null);
  const closing = closingMode !== null;

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  // Sincroniza renderização apenas quando a prop `open` muda de valor
  if (open !== prevOpen) {
    setPrevOpen(open);
    if (open) {
      setRendered(true);
      setClosingMode(null);
    } else if (rendered) {
      setClosingMode("prop");
    }
  }

  useEffect(() => {
    if (!rendered || !closingMode) return;
    const delay = prefersReducedMotion() ? 0 : MODAL_EXIT_MS;
    const timer = window.setTimeout(() => {
      safeCloseDialog(ref.current);
      setRendered(false);
      setClosingMode(null);
      if (closingMode === "user") {
        onCloseRef.current();
      }
    }, delay);
    return () => window.clearTimeout(timer);
  }, [rendered, closingMode]);

  useEffect(() => {
    const dialog = ref.current;
    if (!rendered || !dialog) return;
    const unlock = lockBodyScroll();
    safeShowModal(dialog);
    dialog.querySelector<HTMLElement>("[data-autofocus]")?.focus();
    return () => {
      safeCloseDialog(dialog);
      unlock();
    };
  }, [rendered]);

  const requestClose = useCallback(() => {
    setClosingMode((prev) => prev ?? "user");
  }, []);

  if (!rendered) return null;

  return (
    <ModalCloseContext.Provider value={requestClose}>
      <dialog
        ref={ref}
        data-closing={closing ? "true" : undefined}
        className={cn(
          styles.modal,
          "admin-modal",
          wide && styles.modalWide,
          compactOnShortScreens && styles.modalCompact,
        )}
        aria-labelledby={titleId}
        aria-describedby={description ? descriptionId : undefined}
        onCancel={(event) => {
          event.preventDefault();
          requestClose();
        }}
        onKeyDown={(event) => {
          if (event.key !== "Tab") return;
          const fields = Array.from(
            event.currentTarget.querySelectorAll<HTMLElement>(
              'button:not(:disabled), input:not(:disabled), textarea:not(:disabled), select:not(:disabled), a[href], [tabindex]:not([tabindex="-1"])',
            ),
          ).filter((field) => field.getClientRects().length > 0);
          const first = fields[0];
          const last = fields.at(-1);
          if (event.shiftKey && document.activeElement === first && last) {
            event.preventDefault();
            last.focus();
          } else if (
            !event.shiftKey &&
            document.activeElement === last &&
            first
          ) {
            event.preventDefault();
            first.focus();
          }
        }}
        onClick={(event) => {
          if (event.target === event.currentTarget) {
            requestClose();
          }
        }}
      >
        <div className={styles.modalFrame}>
          <header className={styles.modalHeader}>
            <div>
              <p className={styles.eyebrow}>{eyebrow}</p>
              <h2 id={titleId}>{title}</h2>
              {description && <p id={descriptionId}>{description}</p>}
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <KeyboardDismiss />
              <button
                type="button"
                onClick={requestClose}
                className={styles.closeButton}
                aria-label="Fechar modal"
              >
                <X size={20} />
              </button>
            </div>
          </header>
          <div className={styles.modalBody} data-modal-body>
            {children}
          </div>
          {footer && (
            <footer className={styles.modalFooter}>
              {typeof footer === "function" ? footer(requestClose) : footer}
            </footer>
          )}
        </div>
      </dialog>
    </ModalCloseContext.Provider>
  );
}
