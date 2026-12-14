/**
 * Controle centralizado de bloqueio de scroll do body para modais empilhados.
 * Evita que dois modais simultâneos (ex.: editor + confirmação de exclusão)
 * restaurem `overflow: hidden` permanentemente ao fechar fora de ordem.
 */
let activeModalCount = 0;
let previousBodyOverflow = "";

export function lockBodyScroll(): () => void {
  if (typeof document === "undefined") return () => {};
  if (activeModalCount === 0) {
    previousBodyOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
  }
  activeModalCount += 1;
  let released = false;
  return () => {
    if (released) return;
    released = true;
    activeModalCount = Math.max(0, activeModalCount - 1);
    if (activeModalCount === 0) {
      document.body.style.overflow = previousBodyOverflow;
    }
  };
}

export function safeShowModal(dialog: HTMLDialogElement | null) {
  if (!dialog || !dialog.isConnected || dialog.open) return;
  dialog.showModal();
}

export function safeCloseDialog(dialog: HTMLDialogElement | null) {
  if (!dialog || !dialog.open) return;
  dialog.close();
}

export function prefersReducedMotion(): boolean {
  if (typeof window === "undefined" || !window.matchMedia) return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}
