"use client";

import { useState } from "react";
import { toast } from "sonner";
import {
  ChevronUp,
  ChevronDown,
  Clock,
  Phone,
  Car,
  Wrench,
  UserPlus,
  Trash2,
  Loader2,
} from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { AdminActionMenu } from "@/components/admin/admin-action-menu";
import { useAdminConfirm } from "./use-admin-confirm";
import {
  useDB,
  agendamentosApi,
  getListaEspera,
  getFilaAtiva,
} from "@/lib/store";
import { resolveAgenda } from "@/lib/agenda-defaults";

export function WaitlistPanel() {
  const { confirm, confirmationDialog } = useAdminConfirm();
  const { agendamentos, fila, agendaConfig } = useDB();
  const [busyId, setBusyId] = useState<string | null>(null);
  const lista = getListaEspera(agendamentos);
  const ativos = getFilaAtiva(fila);
  const config = resolveAgenda(agendaConfig);
  const vagasLivres = Math.max(0, config.capacidade - ativos.length);

  async function promover(id: string, nome: string) {
    if (busyId) return;
    setBusyId(id);
    try {
      await agendamentosApi.promoverEspera(id);
      toast.success(`${nome} entrou no atendimento ativo!`);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Erro ao promover da espera.",
      );
    } finally {
      setBusyId(null);
    }
  }

  async function mover(id: string, dir: "up" | "down") {
    if (busyId) return;
    setBusyId(id);
    try {
      await agendamentosApi.moveEspera(id, dir);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Erro ao reordenar lista de espera.",
      );
    } finally {
      setBusyId(null);
    }
  }

  async function remover(id: string, nome: string) {
    if (busyId) return;
    if (
      !(await confirm({
        title: "Remover da lista de espera?",
        description: `${nome} sairá da lista de espera e o agendamento será marcado como recusado.`,
        confirmLabel: "Remover da espera",
      }))
    )
      return;
    setBusyId(id);
    try {
      await agendamentosApi.setStatus(id, "recusado");
      toast.success("Removido da lista de espera.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao remover.");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-4">
      {confirmationDialog}
      <p className="text-sm text-muted-foreground">
        Clientes que entraram na espera quando o pátio estava lotado. Ao
        finalizar um serviço na fila ativa, o próximo da lista é promovido
        automaticamente.
      </p>

      {lista.length === 0 ? (
        <Card className="flex flex-col items-center gap-3 border-dashed px-6 py-12 text-center hover:border-border">
          <span className="flex size-12 items-center justify-center rounded-2xl bg-[var(--admin-warning-bg)] text-[var(--admin-warning-fg)]">
            <Clock className="size-6" />
          </span>
          <div className="space-y-1">
            <p className="text-sm font-semibold text-foreground">
              Ninguém na lista de espera
            </p>
            <p className="text-xs text-muted-foreground">
              Quando o pátio lotar, novos pedidos entram aqui por ordem de
              chegada.
            </p>
          </div>
        </Card>
      ) : (
        <div className="space-y-3">
          {lista.map((a, idx) => {
            const isBusy = busyId === a.id;
            return (
              <Card
                key={a.id}
                className="border-[var(--admin-warning-line)] p-4 sm:p-5"
              >
                <div className="flex flex-col gap-4 lg:flex-row lg:items-center">
                  <div className="flex items-center gap-3">
                    <div className="flex flex-col">
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        className="h-8 w-8 min-h-8 min-w-8"
                        disabled={isBusy || idx === 0}
                        onClick={() => void mover(a.id, "up")}
                        aria-label="Subir na espera"
                        title="Subir prioridade"
                      >
                        <ChevronUp />
                      </Button>
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        className="h-8 w-8 min-h-8 min-w-8"
                        disabled={isBusy || idx === lista.length - 1}
                        onClick={() => void mover(a.id, "down")}
                        aria-label="Descer na espera"
                        title="Descer prioridade"
                      >
                        <ChevronDown />
                      </Button>
                    </div>
                    <span className="flex size-10 items-center justify-center rounded-xl border border-[var(--admin-warning-line)] bg-[var(--admin-warning-bg)] text-sm font-bold text-[var(--admin-warning-fg)]">
                      {a.posicao_espera ?? idx + 1}
                    </span>
                  </div>

                  <div className="min-w-0 flex-1 space-y-1.5 text-sm">
                    <p className="font-semibold text-foreground">
                      {a.cliente_nome}
                    </p>
                    <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                      <span className="inline-flex items-center gap-1.5">
                        <Phone className="size-3.5" aria-hidden="true" />
                        {a.telefone}
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <Car className="size-3.5" aria-hidden="true" />
                        {a.modelo}
                        {a.placa && (
                          <span className="font-mono uppercase text-primary">
                            · {a.placa}
                          </span>
                        )}
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <Wrench className="size-3.5" aria-hidden="true" />
                        {a.servico_nome}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <Button
                      type="button"
                      size="sm"
                      className="min-h-10 flex-1 lg:flex-none"
                      disabled={isBusy || vagasLivres <= 0}
                      title={
                        vagasLivres <= 0
                          ? "Sem vaga livre no pátio no momento"
                          : "Promover para a fila ativa"
                      }
                      onClick={() => void promover(a.id, a.cliente_nome)}
                    >
                      {isBusy ? (
                        <Loader2 className="animate-spin" />
                      ) : (
                        <UserPlus />
                      )}
                      {vagasLivres <= 0 ? "Sem vaga" : "Promover"}
                    </Button>
                    <AdminActionMenu
                      label={`Mais ações para ${a.cliente_nome}`}
                      variant="ghost"
                      disabled={isBusy}
                      items={[
                        {
                          id: "remove-waitlist",
                          label: "Remover da espera",
                          icon: Trash2,
                          destructive: true,
                          onSelect: () => void remover(a.id, a.cliente_nome),
                        },
                      ]}
                    />
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
