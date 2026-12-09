"use client";

import { useEffect, useState } from "react";
import { CarFront, Pencil, Trash2 } from "lucide-react";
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
  return (
    <section className={styles.panel} aria-label="Controle de veículos">
      <h2>Veículos da oficina</h2>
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
      {error ? (
        <div role="alert">
          <p>{error}</p>
          <Button
            variant="outline"
            onClick={() => {
              setError("");
              setAttempt((n) => n + 1);
            }}
          >
            Tentar novamente
          </Button>
        </div>
      ) : rows === null ? (
        <p role="status">Carregando veículos…</p>
      ) : (
        <>
          {rows.length === 0 && (
            <div className={styles.empty}>
              <CarFront />
              <p>
                {filter === "todos" && page === 0
                  ? "Nenhum veículo cadastrado."
                  : "Nenhum veículo nesta página."}
              </p>
            </div>
          )}
          <div className={styles.directory}>
            {rows.slice(0, pageSize).map((v) => (
              <article key={v.id} className={styles.directoryRow}>
                <div className={styles.cardTop}>
                  <div className={styles.cardIdentity}>
                    <span className={styles.plateBadge}>{v.placa}</span>
                    <span className={styles.status} data-status={v.status}>
                      {v.status ? OS_STATUS[v.status] : "Sem entrada"}
                    </span>
                  </div>
                  <div className={styles.cardIconActions}>
                    <Button
                      size="icon"
                      variant="ghost"
                      disabled={busy}
                      aria-label={"Editar " + v.modelo + " " + v.placa}
                      onClick={() => open(v.id, "edit")}
                    >
                      <Pencil />
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      disabled={busy}
                      aria-label={"Excluir " + v.modelo + " " + v.placa}
                      onClick={() => open(v.id, "delete")}
                    >
                      <Trash2 />
                    </Button>
                  </div>
                </div>
                <h3>{v.modelo}</h3>
                {v.cliente && <p className={styles.cardClient}>{v.cliente}</p>}
                {v.data && (
                  <p className={styles.hint}>
                    Entrada {displayDate(v.data)}
                    {v.saida_em && " · Saída " + displayDate(v.saida_em)} ·{" "}
                    {v.quantidade} {v.quantidade === 1 ? "visita" : "visitas"}
                  </p>
                )}
                {v.servicos && <p className={styles.cardServices}>{v.servicos}</p>}
                {v.retorno_garantia && (
                  <p>Retorno em garantia · {v.retorno_garantia}</p>
                )}
                {v.validade && v.validade >= today && (
                  <p className={styles.hint}>
                    Garantia até {displayDate(v.validade)}
                  </p>
                )}
                <div className={styles.directoryActions}>
                  <Button size="sm" disabled={busy} onClick={() => open(v.id)}>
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
            ))}
          </div>
          {(page > 0 || rows.length > pageSize) && (
            <nav
              aria-label="Páginas de veículos"
              className={styles.sectionHeading}
            >
              <Button
                variant="outline"
                disabled={page === 0}
                onClick={() => navigate({ filter, page: page - 1 })}
              >
                Anterior
              </Button>
              <span>Página {page + 1}</span>
              <Button
                variant="outline"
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
