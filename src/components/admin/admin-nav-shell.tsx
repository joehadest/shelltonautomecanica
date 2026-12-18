"use client";

import { useEffect, useRef, useState } from "react";
import {
  MoreHorizontal,
  X,
  ArrowUpRight,
  Plus,
  ShieldCheck,
  ChevronRight,
} from "lucide-react";
import { cn } from "@/lib/utils";
import {
  ADMIN_MOBILE_MORE,
  ADMIN_MOBILE_PRIMARY,
  ADMIN_NAV,
  isAdminMoreTab,
  type AdminTab,
} from "./admin-nav";

type BadgeMap = Partial<Record<AdminTab, number>>;
const groups: { label: string; items: AdminTab[] }[] = [
  {
    label: "Operação",
    items: ["visao", "recepcao", "agendamentos", "fila", "agenda"],
  },
  { label: "Gestão", items: ["documentos", "portfolio"] },
  { label: "Administração", items: ["estatisticas", "footer", "config"] },
];

export function AdminNavShell({
  tab,
  onTabChange,
  onNewVehicle,
  badges = {},
  children,
}: {
  tab: AdminTab;
  onTabChange: (tab: AdminTab) => void;
  onNewVehicle?: () => void;
  badges?: BadgeMap;
  children: React.ReactNode;
}) {
  const [moreOpen, setMoreOpen] = useState(false);
  const moreRef = useRef<HTMLDialogElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const moreActive = isAdminMoreTab(tab);
  useEffect(() => {
    const dialog = moreRef.current;
    if (!moreOpen || !dialog) return;
    dialog.showModal();
    const desktop = window.matchMedia("(min-width: 1024px)");
    const close = () => {
      if (desktop.matches) setMoreOpen(false);
    };
    desktop.addEventListener("change", close);
    return () => {
      desktop.removeEventListener("change", close);
      dialog.close();
    };
  }, [moreOpen]);
  useEffect(() => {
    contentRef.current?.scrollTo({ top: 0 });
  }, [tab]);
  function select(id: AdminTab) {
    onTabChange(id);
    setMoreOpen(false);
  }
  const active = ADMIN_NAV.find((item) => item.id === tab);
  const group = groups.find((group) => group.items.includes(tab));

  return (
    <div className="admin-frame">
      <aside className="admin-sidebar" aria-label="Seções do painel">
        <div className="admin-workspace-label">
          <span>S</span>
          <div>
            <strong>Shellton</strong>
            <small>Auto Mecânica</small>
          </div>
        </div>
        <button
          type="button"
          className="admin-new-service"
          onClick={() => {
            if (onNewVehicle) onNewVehicle();
            else select("recepcao");
          }}
        >
          <Plus size={17} /> Receber veículo <ArrowUpRight size={15} />
        </button>
        <nav className="admin-sidebar-nav">
          {groups.map((group) => (
            <div className="admin-nav-group" key={group.label}>
              <p>{group.label}</p>
              {group.items.map((id) => {
                const item = ADMIN_NAV.find((item) => item.id === id)!;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => select(id)}
                    aria-current={tab === id ? "page" : undefined}
                  >
                    <item.icon size={18} strokeWidth={1.7} />
                    <span>{item.label}</span>
                    {Boolean(badges[id]) && (
                      <small className="admin-nav-count">{badges[id]}</small>
                    )}
                  </button>
                );
              })}
            </div>
          ))}
        </nav>
        <div className="admin-sidebar-footer">
          <ShieldCheck size={17} />
          <div>
            <strong>Seu espaço de gestão</strong>
            <small>Acesso administrativo</small>
          </div>
        </div>
      </aside>
      <div ref={contentRef} className="admin-scroll admin-workspace">
        <div className="admin-page">
          <div
            className={cn(
              "admin-page-heading",
              tab === "documentos" && "admin-heading-compact",
            )}
          >
            <div>
              <p className="admin-breadcrumb">
                Oficina <ChevronRight size={12} /> {group?.label}
              </p>
              {tab !== "documentos" && (
                <>
                  <h1>{active?.label ?? "Painel"}</h1>
                  <p className="admin-page-description">
                    {active?.description}
                  </p>
                </>
              )}
            </div>
            <span className="admin-workspace-tag">
              <span /> Painel de gestão
            </span>
          </div>
          <div className="admin-panel-enter" key={tab}>
            {children}
          </div>
          <footer className="admin-page-footer">
            <span>Shellton Auto Mecânica</span>
            <span>Feito para o dia a dia da oficina.</span>
          </footer>
        </div>
      </div>
      <nav className="admin-bottom-nav" aria-label="Navegação principal">
        <div>
          {ADMIN_MOBILE_PRIMARY.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => select(item.id)}
              aria-current={tab === item.id ? "page" : undefined}
            >
              <span className="admin-mobile-icon">
                <item.icon size={20} strokeWidth={1.8} />
                {Boolean(badges[item.id]) && <small>{badges[item.id]}</small>}
              </span>
              <span>{item.shortLabel}</span>
            </button>
          ))}
          <button
            type="button"
            onClick={() => setMoreOpen(true)}
            aria-expanded={moreOpen}
            aria-label="Mais opções"
            className={moreActive || moreOpen ? "is-active" : undefined}
          >
            <MoreHorizontal size={21} />
            <span>Mais</span>
          </button>
        </div>
      </nav>
      <dialog
        ref={moreRef}
        className="admin-more-sheet"
        aria-labelledby="admin-more-title"
        onCancel={(event) => {
          event.preventDefault();
          setMoreOpen(false);
        }}
        onClick={(event) => {
          if (event.target !== event.currentTarget) return;
          const rect = event.currentTarget.getBoundingClientRect();
          if (event.clientY < rect.top || event.clientY > rect.bottom)
            setMoreOpen(false);
        }}
      >
        <div className="admin-sheet-grip" />
        <header>
          <div>
            <p className="admin-eyebrow">Seu workspace</p>
            <h2 id="admin-more-title">Todas as ferramentas</h2>
          </div>
          <button
            type="button"
            className="admin-close"
            onClick={() => setMoreOpen(false)}
            aria-label="Fechar"
          >
            <X size={20} />
          </button>
        </header>
        <div className="admin-more-grid">
          {ADMIN_MOBILE_MORE.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => select(item.id)}
              aria-current={tab === item.id ? "page" : undefined}
            >
              <item.icon size={21} strokeWidth={1.6} />
              <span>{item.label}</span>
              <ChevronRight size={15} />
            </button>
          ))}
        </div>
      </dialog>
    </div>
  );
}
