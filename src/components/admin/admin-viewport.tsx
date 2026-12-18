"use client";

import { useEffect } from "react";

const EDITABLE_SELECTOR =
  'input:not([type="checkbox"]):not([type="radio"]):not([type="file"]):not([type="button"]):not([type="submit"]), textarea, [contenteditable="true"]';

function revealField(focused: HTMLElement, scroller: HTMLElement) {
  const field = focused.getBoundingClientRect();
  const box = scroller.getBoundingClientRect();
  const padding = 16;
  if (field.bottom > box.bottom - padding) {
    scroller.scrollTop += field.bottom - box.bottom + padding;
  } else if (field.top < box.top + padding) {
    scroller.scrollTop -= box.top - field.top + padding;
  }
}

/**
 * Sincroniza o viewport do /admin apenas quando o teclado virtual está aberto.
 *
 * No iOS Safari em modo PWA (display: standalone com viewport-fit=cover),
 * aplicar visualViewport.height / offsetTop o tempo inteiro em containers
 * position: fixed desloca a hitbox da navbar e pode congelar toques ao
 * alternar ou retomar o app. Fora do modo teclado, o layout usa 100dvh nativo.
 */
export function AdminViewport() {
  useEffect(() => {
    const root = document.documentElement;
    const viewport = window.visualViewport;
    let fullHeight = window.innerHeight;
    let width = window.innerWidth;
    let frame = 0;
    let wasKeyboardOpen = false;

    function clearViewportVars() {
      root.style.removeProperty("--admin-viewport-height");
      root.style.removeProperty("--admin-viewport-top");
      root.dataset.adminKeyboard = "false";
    }

    function resetStaleScroll() {
      if (window.scrollY !== 0 || window.scrollX !== 0) {
        window.scrollTo(0, 0);
      }
    }

    function update() {
      // Leave browser pinch zoom available without resizing the application.
      if (viewport && Math.abs(viewport.scale - 1) > 0.05) return;

      const height = viewport?.height ?? window.innerHeight;
      const top = Math.max(0, viewport?.offsetTop ?? 0);

      if (Math.abs(window.innerWidth - width) > 80) {
        width = window.innerWidth;
        fullHeight = window.innerHeight;
      }
      fullHeight = Math.max(fullHeight, window.innerHeight, height);

      const focused = document.activeElement;
      const editing =
        focused instanceof HTMLElement && focused.matches(EDITABLE_SELECTOR);
      const keyboard = editing && fullHeight - height > 120;

      if (keyboard) {
        wasKeyboardOpen = true;
        root.style.setProperty("--admin-viewport-height", `${Math.round(height)}px`);
        root.style.setProperty("--admin-viewport-top", `${Math.round(top)}px`);
        root.dataset.adminKeyboard = "true";

        if (focused instanceof HTMLElement) {
          const scroller = focused.closest("[data-modal-body]");
          if (scroller instanceof HTMLElement) {
            requestAnimationFrame(() => revealField(focused, scroller));
          }
        }
      } else {
        clearViewportVars();
        if (wasKeyboardOpen) {
          wasKeyboardOpen = false;
          // No iOS, fechar o teclado pode deixar o window deslocado,
          // tirando a navbar fixa da área clicável.
          resetStaleScroll();
        }
      }
    }

    function scheduleUpdate() {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(update);
    }

    function handleResume() {
      fullHeight = window.innerHeight;
      width = window.innerWidth;
      wasKeyboardOpen = false;
      clearViewportVars();
      resetStaleScroll();
      // Recupera body.style.overflow se algum modal foi interrompido ao suspender o PWA.
      if (!document.querySelector("dialog[open]")) {
        document.body.style.overflow = "";
      }
      scheduleUpdate();
    }

    function handleVisibility() {
      if (document.visibilityState === "visible") {
        handleResume();
      }
    }

    clearViewportVars();
    viewport?.addEventListener("resize", scheduleUpdate);
    viewport?.addEventListener("scroll", scheduleUpdate);
    window.addEventListener("resize", scheduleUpdate);
    window.addEventListener("pageshow", handleResume);
    document.addEventListener("visibilitychange", handleVisibility);
    document.addEventListener("focusin", scheduleUpdate);
    document.addEventListener("focusout", scheduleUpdate);

    return () => {
      cancelAnimationFrame(frame);
      viewport?.removeEventListener("resize", scheduleUpdate);
      viewport?.removeEventListener("scroll", scheduleUpdate);
      window.removeEventListener("resize", scheduleUpdate);
      window.removeEventListener("pageshow", handleResume);
      document.removeEventListener("visibilitychange", handleVisibility);
      document.removeEventListener("focusin", scheduleUpdate);
      document.removeEventListener("focusout", scheduleUpdate);
      root.style.removeProperty("--admin-viewport-height");
      root.style.removeProperty("--admin-viewport-top");
      delete root.dataset.adminKeyboard;
    };
  }, []);

  return null;
}
