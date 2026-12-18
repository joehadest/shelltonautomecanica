"use client";

import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { MoreHorizontal, MoreVertical, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAdminTheme } from "@/components/admin/admin-theme";
import { cn } from "@/lib/utils";

export interface AdminActionItem {
  id: string;
  label: string;
  hint?: string;
  icon?: LucideIcon;
  onSelect: () => void;
  destructive?: boolean;
  disabled?: boolean;
  separatorBefore?: boolean;
}

export function AdminActionMenu({
  items,
  label = "Mais ações",
  triggerLabel,
  align = "right",
  variant = "outline",
  size = "sm",
  iconStyle = "vertical",
  disabled = false,
  className,
}: {
  items: AdminActionItem[];
  label?: string;
  triggerLabel?: string;
  align?: "left" | "right";
  variant?: "outline" | "ghost" | "secondary";
  size?: "sm" | "default" | "icon";
  iconStyle?: "vertical" | "horizontal";
  disabled?: boolean;
  className?: string;
}) {
  const { theme } = useAdminTheme();
  const [open, setOpen] = useState(false);
  const [portalTarget, setPortalTarget] = useState<HTMLElement | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const menuId = useId();

  useLayoutEffect(() => {
    if (!open) return;
    const trigger = triggerRef.current;
    const popover = popoverRef.current;
    if (!trigger || !popover) return;

    const position = () => {
      const rect = trigger.getBoundingClientRect();
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const pad = 12;
      const gap = 6;
      const width = popover.offsetWidth;
      const height = popover.offsetHeight;

      let left = align === "left" ? rect.left : rect.right - width;
      left = Math.max(pad, Math.min(left, vw - width - pad));

      const spaceBelow = vh - rect.bottom - pad;
      const spaceAbove = rect.top - pad;
      const openUp = spaceBelow < height + gap && spaceAbove > spaceBelow;
      const top = openUp
        ? Math.max(pad, rect.top - height - gap)
        : Math.min(rect.bottom + gap, vh - height - pad);

      popover.style.left = `${Math.round(left)}px`;
      popover.style.top = `${Math.round(top)}px`;
      popover.style.visibility = "visible";
    };

    position();

    const closeOnScroll = (event: Event) => {
      if (popover.contains(event.target as Node)) return;
      setOpen(false);
    };
    window.addEventListener("resize", position);
    window.addEventListener("scroll", closeOnScroll, true);
    return () => {
      window.removeEventListener("resize", position);
      window.removeEventListener("scroll", closeOnScroll, true);
    };
  }, [open, align, portalTarget]);

  useEffect(() => {
    if (!open) return;
    function onPointerDown(event: PointerEvent) {
      const target = event.target as Node;
      if (
        rootRef.current?.contains(target) ||
        popoverRef.current?.contains(target)
      ) {
        return;
      }
      setOpen(false);
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        setOpen(false);
        triggerRef.current?.focus();
      }
    }
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const visibleItems = items.filter(Boolean);
  if (visibleItems.length === 0) return null;

  const TriggerIcon =
    iconStyle === "horizontal" ? MoreHorizontal : MoreVertical;

  function toggleMenu() {
    if (!open) {
      const target =
        triggerRef.current?.closest("dialog") ?? document.body;
      setPortalTarget(target);
      setOpen(true);
    } else {
      setOpen(false);
    }
  }

  return (
    <div ref={rootRef} className={cn("admin-action-menu", className)}>
      <Button
        ref={triggerRef}
        type="button"
        variant={variant}
        size={triggerLabel ? size : "icon"}
        disabled={disabled}
        aria-label={label}
        title={label}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        onClick={toggleMenu}
        className={cn(!triggerLabel && "size-10 min-h-10 min-w-10")}
      >
        <TriggerIcon className="size-4" aria-hidden="true" />
        {triggerLabel && <span>{triggerLabel}</span>}
      </Button>

      {open &&
        portalTarget &&
        createPortal(
          <div
            ref={popoverRef}
            id={menuId}
            role="menu"
            aria-label={label}
            data-align={align}
            data-admin-theme={theme}
            className="admin-theme admin-action-popover"
            style={{ visibility: "hidden" }}
          >
            {visibleItems.map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.id} role="none">
                  {item.separatorBefore && (
                    <div role="separator" className="admin-action-separator" />
                  )}
                  <button
                    type="button"
                    role="menuitem"
                    disabled={item.disabled}
                    data-destructive={item.destructive ? "true" : undefined}
                    className="admin-action-item"
                    onClick={() => {
                      setOpen(false);
                      item.onSelect();
                    }}
                  >
                    {Icon && (
                      <Icon className="size-4 shrink-0" aria-hidden="true" />
                    )}
                    <span className="admin-action-copy">
                      <strong>{item.label}</strong>
                      {item.hint && <small>{item.hint}</small>}
                    </span>
                  </button>
                </div>
              );
            })}
          </div>,
          portalTarget,
        )}
    </div>
  );
}
