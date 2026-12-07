"use client";

import { useEffect } from "react";

/** Keep the admin and its top-layer dialogs inside the area above the keyboard. */
export function AdminViewport() {
  useEffect(() => {
    const root = document.documentElement;
    const viewport = window.visualViewport;
    let fullHeight = window.innerHeight;
    let width = window.innerWidth;
    let frame = 0;

    function update() {
      // Leave browser pinch zoom available without resizing the application.
      if (viewport && Math.abs(viewport.scale - 1) > 0.05) return;
      const height = viewport?.height ?? window.innerHeight;
      const top = viewport?.offsetTop ?? 0;
      if (Math.abs(window.innerWidth - width) > 80) {
        width = window.innerWidth;
        fullHeight = window.innerHeight;
      }
      fullHeight = Math.max(fullHeight, window.innerHeight, height);
      const focused = document.activeElement;
      const editing = focused instanceof HTMLElement && focused.matches(
        'input:not([type="checkbox"]):not([type="radio"]):not([type="file"]):not([type="button"]):not([type="submit"]), textarea, [contenteditable="true"]',
      );
      const keyboard = editing && fullHeight - height > 120;
      root.style.setProperty("--admin-viewport-height", `${height}px`);
      root.style.setProperty("--admin-viewport-top", `${top}px`);
      root.dataset.adminKeyboard = String(keyboard);

      if (keyboard && focused instanceof HTMLElement) {
        // Native scrolling also respects the smaller scrollport between modal
        // headers and footers, which can be much shorter than the viewport.
        focused.scrollIntoView({ block: "nearest", inline: "nearest" });
      }
    }

    function scheduleUpdate() {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(update);
    }

    update();
    viewport?.addEventListener("resize", scheduleUpdate);
    viewport?.addEventListener("scroll", scheduleUpdate);
    window.addEventListener("resize", scheduleUpdate);
    document.addEventListener("focusin", scheduleUpdate);
    document.addEventListener("focusout", scheduleUpdate);
    return () => {
      cancelAnimationFrame(frame);
      viewport?.removeEventListener("resize", scheduleUpdate);
      viewport?.removeEventListener("scroll", scheduleUpdate);
      window.removeEventListener("resize", scheduleUpdate);
      document.removeEventListener("focusin", scheduleUpdate);
      document.removeEventListener("focusout", scheduleUpdate);
      root.style.removeProperty("--admin-viewport-height");
      root.style.removeProperty("--admin-viewport-top");
      delete root.dataset.adminKeyboard;
    };
  }, []);

  return null;
}
