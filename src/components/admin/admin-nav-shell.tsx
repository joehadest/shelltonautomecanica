"use client";

import { useCallback, useEffect, useRef, useState } from "react";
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
  lockBodyScroll,
  prefersReducedMotion,
  safeCloseDialog,
  safeShowModal,
} from "@/lib/modal-lock";
import {
  ADMIN_MOBILE_MORE,
  ADMIN_MOBILE_PRIMARY,
  ADMIN_NAV,
  isAdminMoreTab,
  type AdminTab,
} from "./admin-nav";

const SHEET_EXIT_MS = 180;
const PAGE_LEAVE_MS = 95;

type BadgeMap = Partial<Record<AdminTab, number>>;
const groups: { label: string; items: AdminTab[] }[] = [
  {
    label: "Operação",
    items: [
      "visao",
      "recepcao",
      "programacao",
      "agendamentos",
      "fila",
      "agenda",
    ],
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
  const [moreClosing, setMoreClosing] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [pendingTab, setPendingTab] = useState<AdminTab | null>(null);

  const moreRef = useRef<HTMLDialogElement>(null);
  const sheetTimerRef = useRef<number | null>(null);
  const navTimerRef = useRef<number | null>(null);
  const navFallbackTimerRef = useRef<number | null>(null);
  const contentRef = useRef<HTMLDivElement>(null);

  const displayTab = pendingTab ?? tab;
  const moreActive = isAdminMoreTab(displayTab);

  // Limpa o estado de transição quando a nova aba finalmente assumir
  if (pendingTab && pendingTab === tab) {
    setPendingTab(null);
    setLeaving(false);
  }

  const closeMoreAnimated = useCallback(() => {
    if (!moreOpen || moreClosing) return;
    if (prefersReducedMotion()) {
      safeCloseDialog(moreRef.current);
      setMoreOpen(false);
      setMoreClosing(false);
      return;
    }
    setMoreClosing(true);
    sheetTimerRef.current = window.setTimeout(() => {
      sheetTimerRef.current = null;
      safeCloseDialog(moreRef.current);
      setMoreOpen(false);
      setMoreClosing(false);
    }, SHEET_EXIT_MS);
  }, [moreOpen, moreClosing]);

  useEffect(() => {
    const dialog = moreRef.current;
    if (!moreOpen || !dialog) return;
    const unlock = lockBodyScroll();
    safeShowModal(dialog);
    const desktop = window.matchMedia("(min-width: 1024px)");
    const close = () => {
      if (desktop.matches) {
        safeCloseDialog(dialog);
        setMoreOpen(false);
        setMoreClosing(false);
      }
    };
    desktop.addEventListener("change", close);
    return () => {
      desktop.removeEventListener("change", close);
      if (sheetTimerRef.current !== null) {
        window.clearTimeout(sheetTimerRef.current);
        sheetTimerRef.current = null;
      }
      safeCloseDialog(dialog);
      unlock();
    };
  }, [moreOpen]);

  useEffect(() => {
    contentRef.current?.scrollTo({ top: 0 });
  }, [tab]);

  useEffect(() => {
    return () => {
      if (navTimerRef.current !== null) {
        window.clearTimeout(navTimerRef.current);
        navTimerRef.current = null;
      }
      if (navFallbackTimerRef.current !== null) {
        window.clearTimeout(navFallbackTimerRef.current);
        navFallbackTimerRef.current = null;
      }
    };
  }, []);

  function select(id: AdminTab) {
    // Fecha o dialog modal ANTES de navegar para evitar que o WebKit iOS
    // deixe a Top Layer / estado inert preso ao desmontar a rota no PWA.
    if (sheetTimerRef.current !== null) {
      window.clearTimeout(sheetTimerRef.current);
      sheetTimerRef.current = null;
    }
    safeCloseDialog(moreRef.current);
    setMoreOpen(false);
    setMoreClosing(false);

    if (id === tab) {
      setPendingTab(null);
      setLeaving(false);
      return;
    }

    if (navTimerRef.current !== null) {
      window.clearTimeout(navTimerRef.current);
      navTimerRef.current = null;
    }
    if (navFallbackTimerRef.current !== null) {
      window.clearTimeout(navFallbackTimerRef.current);
      navFallbackTimerRef.current = null;
    }

    if (prefersReducedMotion()) {
      onTabChange(id);
      return;
    }

    // Destaca o item clicado na navbar imediatamente e faz um fade-out rápido
    // antes de trocar para a nova tela (com entrada suave na chegada).
    setPendingTab(id);
    setLeaving(true);
    navTimerRef.current = window.setTimeout(() => {
      navTimerRef.current = null;
      onTabChange(id);
      // Caso a navegação seja cancelada ou permaneça na mesma rota, limpa estado
      navFallbackTimerRef.current = window.setTimeout(() => {
        navFallbackTimerRef.current = null;
        setLeaving(false);
        setPendingTab(null);
      }, 320);
    }, PAGE_LEAVE_MS);
  }

  const active = ADMIN_NAV.find((item) => item.id === tab);
  const group = groups.find((g) => g.items.includes(tab));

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
          {groups.map((grp) => (
            <div className="admin-nav-group" key={grp.label}>
              <p>{grp.label}</p>
              {grp.items.map((id) => {
                const item = ADMIN_NAV.find((nav) => nav.id === id)!;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => select(id)}
                    aria-current={displayTab === id ? "page" : undefined}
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
        <div className="admin-page" data-leaving={leaving ? "true" : undefined}>
          <div
            className={cn(
              "admin-page-heading admin-heading-enter",
              tab === "documentos" && "admin-heading-compact",
            )}
            key={`heading-${tab}`}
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
              aria-current={displayTab === item.id ? "page" : undefined}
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
            onClick={() => {
              setMoreClosing(false);
              setMoreOpen(true);
            }}
            aria-expanded={moreOpen}
            aria-label="Mais opções"
            className={moreActive || moreOpen ? "is-active" : undefined}
          >
            <MoreHorizontal size={21} />
            <span>Mais</span>
          </button>
        </div>
      </nav>
      {moreOpen && (
        <dialog
          ref={moreRef}
          data-closing={moreClosing ? "true" : undefined}
          className="admin-more-sheet"
          aria-labelledby="admin-more-title"
          onCancel={(event) => {
            event.preventDefault();
            closeMoreAnimated();
          }}
          onClick={(event) => {
            if (event.target === event.currentTarget) {
              closeMoreAnimated();
            }
          }}
        >
          <div className="admin-more-sheet-inner">
            <div className="admin-sheet-grip" />
            <header>
              <div>
                <p className="admin-eyebrow">Seu workspace</p>
                <h2 id="admin-more-title">Todas as ferramentas</h2>
              </div>
              <button
                type="button"
                className="admin-close"
                onClick={closeMoreAnimated}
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
                  aria-current={displayTab === item.id ? "page" : undefined}
                >
                  <item.icon size={21} strokeWidth={1.6} />
                  <span>{item.label}</span>
                  <ChevronRight size={15} />
                </button>
              ))}
            </div>
          </div>
        </dialog>
      )}
    </div>
  );
}
