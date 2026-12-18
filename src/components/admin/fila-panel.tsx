"use client";

import { useState } from "react";
import { toast } from "sonner";
import {
  ChevronUp,
  ChevronDown,
  Flag,
  Car,
  History,
  Trash2,
  Clock,
  Loader2,
} from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { FilaStatusBadge } from "@/components/fila-status-badge";
import { WaitlistPanel } from "@/components/admin/waitlist-panel";
import { useAdminConfirm } from "./use-admin-confirm";
import {
  useDB,
  useDBLoading,
  filaApi,
  getFilaAtiva,
  getHistorico,
  getListaEspera,
} from "@/lib/store";
import { resolveAgenda } from "@/lib/agenda-defaults";
import { formatDateTime, cn } from "@/lib/utils";
import { FILA_STATUS_LABEL, type FilaStatus } from "@/lib/types";

type FilaTab = "ativa" | "espera" | "historico";

export function FilaPanel() {
  const { confirm, confirmationDialog } = useAdminConfirm();
  const { fila, agendamentos, agendaConfig } = useDB();
  const loading = useDBLoading();
  const [tab, setTab] = useState<FilaTab>("ativa");
  const [busyId, setBusyId] = useState<string | null>(null);

  const ativa = getFilaAtiva(fila);
  const espera = getListaEspera(agendamentos);
  const historico = getHistorico(fila);
  const config = resolveAgenda(agendaConfig);
  const vagasLivres = Math.max(0, config.capacidade - ativa.length);

  async function mudarStatus(id: string, status: FilaStatus) {
    if (busyId) return;
    setBusyId(id);
    try {
      await filaApi.setStatus(id, status);
      toast.success(`Status atualizado: ${FILA_STATUS_LABEL[status]}`);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Erro ao atualizar status.",
      );
    } finally {
      setBusyId(null);
    }
  }

  async function mover(id: string, dir: "up" | "down") {
    if (busyId) return;
    setBusyId(id);
    try {
      await filaApi.move(id, dir);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Erro ao reordenar fila.",
      );
    } finally {
      setBusyId(null);
    }
  }

  async function finalizar(nome: string, id: string) {
    if (busyId) return;
    if (
      !(await confirm({
        title: "Finalizar atendimento?",
        description: `O serviço de ${nome} será finalizado e o veículo sairá da fila ativa. O registro continuará no histórico.`,
        confirmLabel: "Finalizar atendimento",
        destructive: false,
      }))
    )
      return;
    setBusyId(id);
    try {
      await filaApi.finalizar(id);
      toast.success("Serviço finalizado e movido para o histórico.");
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Erro ao finalizar serviço.",
      );
    } finally {
      setBusyId(null);
    }
  }

  async function remover(id: string) {
    if (busyId) return;
    if (
      !(await confirm({
        title: "Remover registro?",
        description:
          "Este atendimento será removido do histórico. Essa ação é permanente.",
      }))
    )
      return;
    setBusyId(id);
    try {
      await filaApi.remove(id);
      toast.success("Registro removido.");
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Erro ao remover registro.",
      );
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-6">
      {confirmationDialog}

      {/* Unified Capacity Strip */}
      <Card className="flex flex-wrap items-center justify-between gap-4 p-4 sm:px-5">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
          <span className="text-muted-foreground">
            Ocupação do pátio:{" "}
            <strong className="font-semibold text-foreground">
              {ativa.length}/{config.capacidade}
            </strong>{" "}
            veículos em atendimento
          </span>
          <Badge variant={vagasLivres > 0 ? "success" : "danger"}>
            {vagasLivres > 0
              ? `${vagasLivres} ${vagasLivres === 1 ? "vaga livre" : "vagas livres"}`
              : "Pátio lotado"}
          </Badge>
        </div>
        {espera.length > 0 && tab !== "espera" && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setTab("espera")}
          >
            <Clock />
            Ver lista de espera ({espera.length})
          </Button>
        )}
      </Card>

      {/* Clean Segmented Tabs */}
      <div
        role="group"
        aria-label="Seções da fila virtual"
        className="inline-flex flex-wrap gap-1.5 rounded-xl border border-border bg-[var(--admin-soft)] p-1"
      >
        {(
          [
            ["ativa", `Fila ativa (${ativa.length})`],
            ["espera", `Lista de espera (${espera.length})`],
            ["historico", `Histórico (${historico.length})`],
          ] as [FilaTab, string][]
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            aria-pressed={tab === key}
            onClick={() => setTab(key)}
            className={cn(
              "min-h-10 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors",
              tab === key
                ? "bg-card text-primary shadow-xs"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            {label}
          </button>
        ))}
      </div>

      {loading ? (
        <div
          className="space-y-3"
          role="status"
          aria-label="Carregando fila virtual"
        >
          {[0, 1, 2].map((idx) => (
            <div
              key={idx}
              className="h-24 animate-pulse rounded-2xl border border-border bg-card"
            />
          ))}
        </div>
      ) : tab === "ativa" ? (
        ativa.length === 0 ? (
          <Card className="flex flex-col items-center gap-3 border-dashed px-6 py-12 text-center hover:border-border">
            <span className="flex size-12 items-center justify-center rounded-2xl bg-[var(--admin-soft)] text-muted-foreground">
              <Car className="size-6" />
            </span>
            <div className="space-y-1">
              <p className="text-sm font-semibold text-foreground">
                Nenhum veículo na fila ativa
              </p>
              <p className="text-xs text-muted-foreground">
                Aprove um agendamento ou promova alguém da lista de espera para
                começar.
              </p>
            </div>
          </Card>
        ) : (
          <div className="space-y-3">
            {ativa.map((item, idx) => {
              const isBusy = busyId === item.id;
              return (
                <Card key={item.id} className="p-4 sm:p-5">
                  <div className="flex flex-col gap-4 lg:flex-row lg:items-center">
                    <div className="flex items-center gap-3">
                      <div className="flex flex-col">
                        <Button
                          type="button"
                          size="icon"
                          variant="ghost"
                          className="h-8 w-8 min-h-8 min-w-8"
                          disabled={isBusy || idx === 0}
                          onClick={() => void mover(item.id, "up")}
                          aria-label="Subir prioridade"
                          title="Subir prioridade"
                        >
                          <ChevronUp />
                        </Button>
                        <Button
                          type="button"
                          size="icon"
                          variant="ghost"
                          className="h-8 w-8 min-h-8 min-w-8"
                          disabled={isBusy || idx === ativa.length - 1}
                          onClick={() => void mover(item.id, "down")}
                          aria-label="Descer prioridade"
                          title="Descer prioridade"
                        >
                          <ChevronDown />
                        </Button>
                      </div>
                      <span className="flex size-10 items-center justify-center rounded-xl border border-[var(--admin-danger-line)] bg-[var(--admin-danger-bg)] text-sm font-bold text-primary">
                        {item.posicao}
                      </span>
                    </div>

                    <div className="min-w-0 flex-1 space-y-1">
                      <p className="font-semibold text-foreground">
                        {item.cliente_nome}
                      </p>
                      <p className="text-sm text-muted-foreground">
                        {item.modelo} ·{" "}
                        <span className="font-mono text-xs uppercase text-primary">
                          {item.placa}
                        </span>{" "}
                        · {item.servico_nome}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5">
                      <Select
                        aria-label={`Status de ${item.cliente_nome}`}
                        disabled={isBusy}
                        value={item.status}
                        onChange={(e) =>
                          void mudarStatus(
                            item.id,
                            e.target.value as FilaStatus,
                          )
                        }
                        className="h-10 w-auto min-w-[180px] text-xs"
                      >
                        <option value="na_fila">Na fila</option>
                        <option value="em_manutencao">Em manutenção</option>
                        <option value="pronto">Pronto para retirada</option>
                      </Select>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={isBusy}
                        onClick={() =>
                          void finalizar(item.cliente_nome, item.id)
                        }
                      >
                        {isBusy ? (
                          <Loader2 className="animate-spin" />
                        ) : (
                          <Flag />
                        )}
                        Finalizar
                      </Button>
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>
        )
      ) : tab === "espera" ? (
        <WaitlistPanel />
      ) : historico.length === 0 ? (
        <Card className="flex flex-col items-center gap-3 border-dashed px-6 py-12 text-center hover:border-border">
          <span className="flex size-12 items-center justify-center rounded-2xl bg-[var(--admin-soft)] text-muted-foreground">
            <History className="size-6" />
          </span>
          <p className="text-sm text-muted-foreground">
            Nenhum serviço finalizado ainda.
          </p>
        </Card>
      ) : (
        <Card className="overflow-hidden p-0">
          <div className="divide-y divide-border">
            {historico.map((item) => (
              <div
                key={item.id}
                className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 transition-colors hover:bg-[var(--admin-soft)]"
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium text-foreground">
                    {item.cliente_nome}
                  </p>
                  <p className="truncate text-xs text-muted-foreground">
                    {item.modelo} · {item.servico_nome} · finalizado em{" "}
                    {formatDateTime(item.finalizado_em)}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <FilaStatusBadge status={item.status} />
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    disabled={busyId === item.id}
                    onClick={() => void remover(item.id)}
                    aria-label={`Remover registro de ${item.cliente_nome}`}
                    title="Remover do histórico"
                  >
                    <Trash2 className="text-muted-foreground" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
}
