"use client";

import { useEffect, useMemo, useState } from "react";
import {
  CarFront,
  Pencil,
  Plus,
  Search,
  ShieldCheck,
  Trash2,
  UserRound,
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
    <section className={styles.panel} aria-label="Controle de veículos">
      <div className={styles.panelTop}>
        <div>
          <h2>Veículos da oficina</h2>
          <p className={styles.hint}>
            Consulte o histórico, registre novas entradas ou acompanhe serviços em andamento.
          </p>
        </div>
      </div>

      <div className={styles.filterToolbar}>
        <div role="group" aria-label="Filtrar veículos" className={styles.tabs}>
          {(Object.entries(filters) as [FiltroVeiculos, string][]).map(
            ([key, label]) => (
              <button
                type="button"
                key={key}
                aria-pressed={key === filter}
                onClick={() => navigate({ filter: key, page: 0 })}
              >
                {label}
              </button>
            ),
          )}
        </div>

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
      </div>

      {error ? (
        <div className={styles.errorBox} role="alert">
          <p>{error}</p>
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              setError("");
              setAttempt((n) => n + 1);
            }}
          >
            Tentar novamente
          </Button>
        </div>
      ) : rows === null ? (
        <div
          className={styles.skeletonGrid}
          role="status"
          aria-label="Carregando veículos"
        >
          {[0, 1, 2, 3].map((idx) => (
            <div key={idx} className={styles.skeletonCard} />
          ))}
        </div>
      ) : (
        <>
          {filteredRows.length === 0 && (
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
                    <Search /> Buscar em todo cadastro
                  </Button>
                )}
                {!cleanQuery && filter === "todos" && page === 0 && onNewVehicle && (
                  <Button size="sm" onClick={onNewVehicle}>
                    <Plus /> Cadastrar veículo
                  </Button>
                )}
              </div>
            </div>
          )}

          {filteredRows.length > 0 && (
            <div className={styles.directory}>
              {filteredRows.map((v) => {
                const hasActiveWarranty = Boolean(
                  v.validade && v.validade >= today,
                );
                return (
                  <article key={v.id} className={styles.directoryRow}>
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

                    <div className={styles.cardMain}>
                      <h3>{v.modelo}</h3>
                      {v.cliente && (
                        <p className={styles.cardClient}>
                          <UserRound size={14} aria-hidden="true" />
                          <span>{v.cliente}</span>
                        </p>
                      )}
                    </div>

                    <div className={styles.cardMeta}>
                      {v.data ? (
                        <p className={styles.hint}>
                          Entrada {displayDate(v.data)}
                          {v.saida_em && ` · Saída ${displayDate(v.saida_em)}`} ·{" "}
                          {v.quantidade}{" "}
                          {v.quantidade === 1 ? "visita" : "visitas"}
                        </p>
                      ) : (
                        <p className={styles.hint}>
                          Cadastro pronto para a primeira entrada
                        </p>
                      )}
                      {v.servicos && (
                        <p className={styles.cardServices} title={v.servicos}>
                          {v.servicos}
                        </p>
                      )}
                    </div>

                    {(v.retorno_garantia || hasActiveWarranty) && (
                      <div className={styles.cardBadges}>
                        {v.retorno_garantia && (
                          <span className={styles.warrantyReturnPill}>
                            Retorno em garantia · {v.retorno_garantia}
                          </span>
                        )}
                        {hasActiveWarranty && v.validade && (
                          <span className={styles.warrantyPill}>
                            <ShieldCheck size={13} aria-hidden="true" />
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
          )}

          {(page > 0 || rows.length > pageSize) && (
            <nav
              aria-label="Páginas de veículos"
              className={styles.pager}
            >
              <Button
                variant="outline"
                size="sm"
                disabled={page === 0}
                onClick={() => navigate({ filter, page: page - 1 })}
              >
                Anterior
              </Button>
              <span>Página {page + 1}</span>
              <Button
                variant="outline"
                size="sm"
                disabled={rows.length <= pageSize}
                onClick={() => navigate({ filter, page: page + 1 })}
              >
                Próxima
              </Button>
            </nav>
          )}
        </>
      )}
    </section>
  );
}
