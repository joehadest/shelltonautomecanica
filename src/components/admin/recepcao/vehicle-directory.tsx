"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Calendar,
  CarFront,
  ChevronLeft,
  ChevronRight,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2,
  User,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { AdminActionMenu } from "@/components/admin/admin-action-menu";
import { receptionApi, ReceptionSetupError } from "@/lib/recepcao/client";
import {
  OS_STATUS,
  type FiltroVeiculos,
  type VeiculoLista,
} from "@/lib/recepcao/types";
import { displayDate, workshopDay } from "@/lib/recepcao/utils";
import styles from "./recepcao.module.css";

const filters: Record<FiltroVeiculos, string> = {
  todos: "Todos",
  oficina: "Na oficina",
  entregues: "Entregues",
  retornos: "Com retorno",
  garantia: "Com garantia",
};
const pageSize = 20;
export type DirectoryPosition = { filter: FiltroVeiculos; page: number };
export type DirectoryAction = "edit" | "delete" | "visit";

function normalizeText(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

export function VehicleDirectory({
  position,
  navigate,
  open,
  busy,
  onGoSearch,
  onNewVehicle,
}: {
  position: DirectoryPosition;
  navigate: (position: DirectoryPosition) => void;
  open: (id: string, action?: DirectoryAction) => void;
  busy: boolean;
  onGoSearch?: (term: string) => void;
  onNewVehicle?: () => void;
}) {
  const { filter, page } = position;
  const [rows, setRows] = useState<VeiculoLista[] | null>(null);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [quickFilter, setQuickFilter] = useState("");

  useEffect(() => {
    let current = true;
    receptionApi
      .list(filter, page * pageSize)
      .then((data) => {
        if (current) setRows(data);
      })
      .catch((cause) => {
        if (current)
          setError(
            cause instanceof ReceptionSetupError
              ? "Aplique as migrações da recepção no Supabase, incluindo 20261209_controle_recepcao.sql."
              : cause instanceof Error
                ? cause.message
                : "Não foi possível carregar os veículos.",
          );
      });
    return () => {
      current = false;
    };
  }, [filter, page, attempt]);

  const today = workshopDay();
  const visiblePage = useMemo(() => (rows ?? []).slice(0, pageSize), [rows]);
  const cleanQuery = normalizeText(quickFilter.trim());
  const filteredRows = useMemo(() => {
    if (!cleanQuery) return visiblePage;
    return visiblePage.filter((v) =>
      normalizeText(
        `${v.placa} ${v.modelo} ${v.cliente ?? ""} ${v.servicos ?? ""}`,
      ).includes(cleanQuery),
    );
  }, [visiblePage, cleanQuery]);

  return (
    <section
      className={styles.directorySection}
      aria-label="Controle de veículos"
    >
      <div className={styles.filterRow}>
        <div
          role="group"
          aria-label="Filtrar veículos"
          className={styles.filterChips}
        >
          {(Object.entries(filters) as [FiltroVeiculos, string][]).map(
            ([key, label]) => (
              <button
                type="button"
                key={key}
                className={styles.filterChip}
                aria-pressed={key === filter}
                onClick={() => navigate({ filter: key, page: 0 })}
              >
                {label}
              </button>
            ),
          )}
        </div>

        <div className={styles.filterTools}>
          <div className={styles.inlineSearch}>
            <Search size={16} aria-hidden="true" />
            <Input
              type="search"
              value={quickFilter}
              onChange={(event) => setQuickFilter(event.target.value)}
              placeholder="Filtrar placa, modelo ou cliente..."
              aria-label="Filtrar veículos exibidos"
            />
            {quickFilter && (
              <button
                type="button"
                aria-label="Limpar filtro"
                onClick={() => setQuickFilter("")}
              >
                <X size={15} />
              </button>
            )}
          </div>
          {rows !== null && !error && (
            <span className={styles.filterMeta}>
              <strong>{filteredRows.length}</strong>{" "}
              {filteredRows.length === 1 ? "veículo" : "veículos"}
              {!cleanQuery && rows.length > pageSize ? "+" : ""}
            </span>
          )}
        </div>
      </div>

      {error ? (
        <div role="alert" className={styles.errorBox}>
          <span>{error}</span>
          <Button
            size="sm"
            variant="outline"
            onClick={() => {
              setError("");
              setAttempt((n) => n + 1);
            }}
          >
            <RefreshCw size={14} />
            Tentar novamente
          </Button>
        </div>
      ) : rows === null ? (
        <div
          className={styles.loadingGrid}
          aria-busy="true"
          aria-label="Carregando veículos"
        >
          {Array.from({ length: 6 }, (_, index) => (
            <div key={index} className={styles.loadingSkeleton} />
          ))}
        </div>
      ) : filteredRows.length === 0 ? (
        <div className={styles.empty}>
          <CarFront size={28} />
          <h3>
            {cleanQuery
              ? "Nenhum veículo encontrado nesta página"
              : filter === "todos" && page === 0
                ? "Nenhum veículo cadastrado"
                : "Nenhum veículo neste filtro"}
          </h3>
          <p>
            {cleanQuery
              ? "Você pode buscar no cadastro completo pela placa, nome ou telefone."
              : filter === "todos" && page === 0
                ? "Cadastre o primeiro veículo para começar o histórico técnico da oficina."
                : "Troque o filtro acima ou navegue para outra página."}
          </p>
          <div className={styles.emptyActions}>
            {cleanQuery && onGoSearch && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => onGoSearch(quickFilter.trim())}
              >
                <Search size={15} /> Buscar em todo cadastro
              </Button>
            )}
            {!cleanQuery && filter === "todos" && page === 0 && onNewVehicle && (
              <Button size="sm" onClick={onNewVehicle}>
                <Plus size={15} /> Cadastrar veículo
              </Button>
            )}
          </div>
        </div>
      ) : (
        <>
          <div className={styles.directory}>
            {filteredRows.map((v) => {
              const hasActiveWarranty = Boolean(
                v.validade && v.validade >= today,
              );
              return (
                <article
                  key={v.id}
                  className={styles.directoryRow}
                  data-status={v.status ?? undefined}
                >
                  <div className={styles.cardTop}>
                    <div className={styles.cardIdentity}>
                      <span className={styles.plateBadge}>{v.placa}</span>
                      <span className={styles.status} data-status={v.status}>
                        {v.status ? OS_STATUS[v.status] : "Sem entrada"}
                      </span>
                    </div>
                    <AdminActionMenu
                      label={`Mais ações para ${v.modelo} ${v.placa}`}
                      variant="ghost"
                      disabled={busy}
                      items={[
                        {
                          id: "edit",
                          label: "Editar cadastro / placa",
                          icon: Pencil,
                          onSelect: () => open(v.id, "edit"),
                        },
                        {
                          id: "delete",
                          label: "Excluir veículo",
                          icon: Trash2,
                          destructive: true,
                          separatorBefore: true,
                          onSelect: () => open(v.id, "delete"),
                        },
                      ]}
                    />
                  </div>

                  <h3>{v.modelo}</h3>

                  {(v.cliente || v.data) && (
                    <div className={styles.cardClientRow}>
                      {v.cliente && (
                        <span>
                          <User size={13} aria-hidden="true" />
                          <strong>{v.cliente}</strong>
                        </span>
                      )}
                      {v.data && (
                        <span>
                          <Calendar size={12} aria-hidden="true" />
                          Entrada {displayDate(v.data)}
                          {v.saida_em && " · Saída " + displayDate(v.saida_em)}
                          {" · "}
                          {v.quantidade}{" "}
                          {v.quantidade === 1 ? "visita" : "visitas"}
                        </span>
                      )}
                    </div>
                  )}

                  {v.servicos && (
                    <p className={styles.cardServices} title={v.servicos}>
                      {v.servicos}
                    </p>
                  )}

                  {(v.retorno_garantia || hasActiveWarranty) && (
                    <div className={styles.cardBadgesRow}>
                      {v.retorno_garantia && (
                        <span className={styles.warrantyReturnPill}>
                          <ShieldCheck size={12} aria-hidden="true" />
                          Retorno em garantia · {v.retorno_garantia}
                        </span>
                      )}
                      {hasActiveWarranty && v.validade && (
                        <span className={styles.warrantyPill}>
                          <ShieldCheck size={12} aria-hidden="true" />
                          Garantia até {displayDate(v.validade)}
                        </span>
                      )}
                    </div>
                  )}

                  <div className={styles.directoryActions}>
                    <Button
                      size="sm"
                      disabled={busy}
                      onClick={() => open(v.id)}
                    >
                      Ver histórico
                    </Button>
                    {(!v.status || v.status === "entregue") && (
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={busy}
                        onClick={() => open(v.id, "visit")}
                      >
                        {v.status ? "Novo retorno" : "Registrar entrada"}
                      </Button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>

          {(page > 0 || rows.length > pageSize) && (
            <nav aria-label="Páginas de veículos" className={styles.pagerBar}>
              <Button
                size="sm"
                variant="outline"
                disabled={page === 0}
                onClick={() => navigate({ filter, page: page - 1 })}
              >
                <ChevronLeft size={16} />
                Anterior
              </Button>
              <span>Página {page + 1}</span>
              <Button
                size="sm"
                variant="outline"
                disabled={rows.length <= pageSize}
                onClick={() => navigate({ filter, page: page + 1 })}
              >
                Próxima
                <ChevronRight size={16} />
              </Button>
            </nav>
          )}
        </>
      )}
    </section>
  );
}
