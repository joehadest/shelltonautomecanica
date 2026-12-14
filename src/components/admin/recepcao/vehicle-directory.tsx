"use client";

import { useEffect, useState } from "react";
import {
  Calendar,
  CarFront,
  ChevronLeft,
  ChevronRight,
  Pencil,
  RefreshCw,
  ShieldCheck,
  Trash2,
  User,
} from "lucide-react";
import { Button } from "@/components/ui/button";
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

export function VehicleDirectory({
  position,
  navigate,
  open,
  busy,
}: {
  position: DirectoryPosition;
  navigate: (position: DirectoryPosition) => void;
  open: (id: string, action?: DirectoryAction) => void;
  busy: boolean;
}) {
  const { filter, page } = position;
  const [rows, setRows] = useState<VeiculoLista[] | null>(null);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);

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
  const visibleRows = rows ? rows.slice(0, pageSize) : [];

  return (
    <section className={styles.directorySection} aria-label="Controle de veículos">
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

        {rows !== null && !error && (
          <span className={styles.filterMeta}>
            <strong>{visibleRows.length}</strong>{" "}
            {visibleRows.length === 1 ? "veículo" : "veículos"}
            {rows.length > pageSize ? "+" : ""}
          </span>
        )}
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
        <div className={styles.loadingGrid} aria-busy="true" aria-label="Carregando veículos">
          {Array.from({ length: 6 }, (_, index) => (
            <div key={index} className={styles.loadingSkeleton} />
          ))}
        </div>
      ) : visibleRows.length === 0 ? (
        <div className={styles.empty}>
          <CarFront size={28} />
          <h3>
            {filter === "todos" && page === 0
              ? "Nenhum veículo cadastrado"
              : "Nenhum veículo encontrado"}
          </h3>
          <p>
            {filter === "todos" && page === 0
              ? "Use o botão Novo veículo acima para registrar a primeira entrada na oficina."
              : "Tente outro filtro ou volte para a página anterior."}
          </p>
        </div>
      ) : (
        <>
          <div className={styles.directory}>
            {visibleRows.map((v) => {
              const hasActiveWarranty = Boolean(v.validade && v.validade >= today);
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
                    <div className={styles.cardIconActions}>
                      <button
                        type="button"
                        className={styles.iconBtn}
                        disabled={busy}
                        aria-label={"Editar " + v.modelo + " " + v.placa}
                        title="Editar cadastro"
                        onClick={() => open(v.id, "edit")}
                      >
                        <Pencil size={15} />
                      </button>
                      <button
                        type="button"
                        className={`${styles.iconBtn} ${styles.iconBtnDanger}`}
                        disabled={busy}
                        aria-label={"Excluir " + v.modelo + " " + v.placa}
                        title="Excluir veículo"
                        onClick={() => open(v.id, "delete")}
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </div>

                  <h3>{v.modelo}</h3>

                  {(v.cliente || v.data) && (
                    <div className={styles.cardClientRow}>
                      {v.cliente && (
                        <span>
                          <User size={13} />
                          <strong>{v.cliente}</strong>
                        </span>
                      )}
                      {v.data && (
                        <span>
                          <Calendar size={12} />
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
                    <p className={styles.cardServices}>{v.servicos}</p>
                  )}

                  {(v.retorno_garantia || hasActiveWarranty) && (
                    <div className={styles.cardBadgesRow}>
                      {v.retorno_garantia && (
                        <span className={styles.warrantyReturnPill}>
                          <ShieldCheck size={12} />
                          Retorno em garantia · {v.retorno_garantia}
                        </span>
                      )}
                      {hasActiveWarranty && v.validade && (
                        <span className={styles.warrantyPill}>
                          <ShieldCheck size={12} />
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
                        {v.status ? "Registrar retorno" : "Registrar entrada"}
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
