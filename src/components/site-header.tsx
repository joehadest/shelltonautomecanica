"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Menu, X, CalendarCheck, ArrowUpRight, Radio } from "lucide-react";
import { Logo } from "./logo";
import { cn } from "@/lib/utils";

const NAV = [
  { href: "/", label: "Início", section: "top" },
  { href: "/#servicos", label: "Serviços", section: "servicos" },
  { href: "/#oficina", label: "A oficina", section: "oficina" },
  { href: "/#diferenciais", label: "Diferenciais", section: "diferenciais" },
  { href: "/fila", label: "Fila ao vivo", section: null },
] as const;

export function SiteHeader() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [activeSection, setActiveSection] = useState<string>("top");

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 18);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (pathname !== "/") return;
    const ids = ["servicos", "oficina", "diferenciais"];
    const elements = ids
      .map((id) => document.getElementById(id))
      .filter((el): el is HTMLElement => Boolean(el));

    if (elements.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio);
        if (visible[0]?.target.id) {
          setActiveSection(visible[0].target.id);
        } else if (window.scrollY < 260) {
          setActiveSection("top");
        }
      },
      { rootMargin: "-30% 0px -55% 0px", threshold: [0.1, 0.35, 0.6] },
    );

    for (const el of elements) observer.observe(el);

    const onTopCheck = () => {
      if (window.scrollY < 220) setActiveSection("top");
    };
    window.addEventListener("scroll", onTopCheck, { passive: true });

    return () => {
      observer.disconnect();
      window.removeEventListener("scroll", onTopCheck);
    };
  }, [pathname]);

  const isActive = (item: (typeof NAV)[number]) => {
    if (item.href === "/fila") return pathname.startsWith("/fila");
    if (pathname !== "/") return false;
    if (item.section) return activeSection === item.section;
    return false;
  };

  return (
    <header className="ws-header" data-scrolled={scrolled}>
      <div className="ws-header-bar">
        <div className="ws-header-hairline" aria-hidden="true" />
        <div className="ws-header-inner">
          <Link
            onClick={() => setOpen(false)}
            href="/"
            aria-label="Página inicial"
            className="group min-w-0 shrink transition-transform active:scale-95"
          >
            <Logo className="flex [&_img]:size-11 sm:[&_img]:size-12 [&_img]:transition-transform [&_img]:duration-300 [&_img]:group-hover:scale-105" />
          </Link>

          <nav className="ws-nav-pill" aria-label="Navegação principal">
            {NAV.map((item) => {
              const active = isActive(item);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  data-active={active}
                  className="ws-nav-link"
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <div className="hidden items-center gap-2.5 md:flex">
            <Link
              href="/agendamento"
              className="workshop-book !min-h-10 !rounded-lg !px-4 !py-2 !text-[13px]"
            >
              <CalendarCheck size={15} />
              <span>Agendar serviço</span>
              <ArrowUpRight size={15} />
            </Link>
          </div>

          <button
            type="button"
            className="press-effect inline-flex size-11 items-center justify-center rounded-xl border border-white/10 bg-white/[0.04] text-foreground transition-colors hover:border-primary/40 hover:bg-white/[0.08] md:hidden"
            onClick={() => setOpen((v) => !v)}
            aria-label={open ? "Fechar menu" : "Abrir menu"}
            aria-expanded={open}
          >
            {open ? <X className="size-5" /> : <Menu className="size-5" />}
          </button>
        </div>

        {open && (
          <div className="animate-fade-in border-t border-white/10 bg-[#0b0d13]/95 backdrop-blur-2xl md:hidden">
            <nav
              className="mx-auto flex w-full flex-col gap-1.5 px-4 py-4"
              aria-label="Menu mobile"
            >
              {NAV.map((item) => {
                const active = isActive(item);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setOpen(false)}
                    className={cn(
                      "flex min-h-12 items-center justify-between rounded-xl px-4 py-2.5 text-sm font-medium transition-colors",
                      active
                        ? "border border-primary/35 bg-primary/15 text-white"
                        : "text-muted-foreground hover:bg-white/[0.05] hover:text-foreground",
                    )}
                  >
                    <span>{item.label}</span>
                    {item.href === "/fila" && (
                      <Radio className="size-4 text-primary" />
                    )}
                  </Link>
                );
              })}
              <Link
                href="/agendamento"
                onClick={() => setOpen(false)}
                className="workshop-book mt-2 w-full"
              >
                <CalendarCheck size={17} />
                Agendar serviço
                <ArrowUpRight size={16} />
              </Link>
            </nav>
          </div>
        )}
      </div>
    </header>
  );
}
