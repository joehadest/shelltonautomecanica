"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowUpRight,
  Bell,
  CheckCheck,
  Clock3,
  Droplets,
  Loader2,
  MessageCircle,
  Pencil,
  RefreshCw,
  Search,
  Trash2,
  UserCheck,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { AdminActionMenu } from "@/components/admin/admin-action-menu";
import { useAdminConfirm } from "@/components/admin/use-admin-confirm";
import { receptionApi, ReceptionSetupError } from "@/lib/recepcao/client";
import type { Lembrete, PainelRecepcao } from "@/lib/recepcao/types";
import { mensagemRetornoServico } from "@/lib/recepcao/servicos";
import {
  displayDate,
  kmLabel,
  reminderSummary,
  whatsappUrl,
  workshopDay,
} from "@/lib/recepcao/utils";
import { ReminderEditorModal } from "./reminder-editor-modal";
import styles from "./recepcao.module.css";

type ReminderFilter = "todos" | "vencidos" | "proximos" | "em_dia" | "retornos";

function normalizeText(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

export function OilRemindersView({
  onOpenVehicle,
  onEditVehicle,
  busyOpening,
  onStatsChange,
}: {
  onOpenVehicle: (id: string) => void;
  onEditVehicle: (id: string) => void;
  busyOpening: boolean;
  onStatsChange?: (urgentCount: number) => void;
}) {
  const { confirm, confirmationDialog } = useAdminConfirm();
  const [data, setData] = useState<PainelRecepcao | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState<ReminderFilter>("todos");
  const [query, setQuery] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [editing, setEditing] = useState<{
    reminder: Lembrete;
    vehicle: { id: string; placa: string; modelo: string };
    lastKm: number | null;
  } | null>(null);

  const loading = (data === null && !error) || refreshing;

  useEffect(() => {
    let active = true;
    receptionApi
      .panel()
      .then((panel) => {
        if (!active) return;
        setData(panel);
        setError("");
      })
      .catch((cause) => {
        if (!active) return;
        setError(
          cause instanceof ReceptionSetupError
            ? "Aplique as migrações da recepção no Supabase para acompanhar trocas e lembretes."
            : cause instanceof Error
              ? cause.message
              : "Não foi possível carregar os lembretes.",
        );
      });
    return () => {
      active = false;
    };
  }, []);

  const load = useCallback(async () => {
    setRefreshing(true);
    setError("");
    try {
      const panel = await receptionApi.panel();
      setData(panel);
    } catch (cause) {
      setError(
        cause instanceof ReceptionSetupError
          ? "Aplique as migrações da recepção no Supabase para acompanhar trocas e lembretes."
          : cause instanceof Error
            ? cause.message
            : "Não foi possível carregar os lembretes.",
      );
    } finally {
      setRefreshing(false);
    }
  }, []);

  const today = workshopDay();

  const enriched = useMemo(() => {
    if (!data) return [];
    const order = { vencido: 0, proximo: 1, em_dia: 2, concluido: 3 } as const;
    return data.lembretes
      .map((item) => ({
        item,
        summary: reminderSummary(item, item.ultimo_km, today),
      }))
      .sort((a, b) => {
        if (order[a.summary.state] !== order[b.summary.state]) {
          return order[a.summary.state] - order[b.summary.state];
        }
        const da = a.item.data_prevista ?? "9999-12-31";
        const db = b.item.data_prevista ?? "9999-12-31";
        return da.localeCompare(db);
      });
  }, [data, today]);

  const counts = useMemo(() => {
    const vencidos = enriched.filter((e) => e.summary.state === "vencido").length;
    const proximos = enriched.filter((e) => e.summary.state === "proximo").length;
    const emDia = enriched.filter((e) => e.summary.state === "em_dia").length;
    const retornos = data?.retornos.length ?? 0;
    return {
      todos: enriched.length,
      vencidos,
      proximos,
      emDia,
      retornos,
    };
  }, [enriched, data]);

  useEffect(() => {
    if (data && onStatsChange) {
      onStatsChange(counts.vencidos + counts.proximos);
    }
  }, [data, counts.vencidos, counts.proximos, onStatsChange]);

  const cleanQuery = normalizeText(query.trim());

  const filteredReminders = useMemo(() => {
    return enriched.filter(({ item, summary }) => {
      if (filter === "vencidos" && summary.state !== "vencido") return false;
      if (filter === "proximos" && summary.state !== "proximo") return false;
      if (filter === "em_dia" && summary.state !== "em_dia") return false;
      if (!cleanQuery) return true;
      const haystack = normalizeText(
        `${item.veiculo.placa} ${item.veiculo.modelo} ${item.cliente?.nome ?? ""} ${item.cliente?.telefone ?? ""} ${item.tipo}`,
      );
      return haystack.includes(cleanQuery);
    });
  }, [enriched, filter, cleanQuery]);

  const filteredReturns = useMemo(() => {
    const list = data?.retornos ?? [];
    if (!cleanQuery) return list;
    return list.filter((v) =>
      normalizeText(
        `${v.placa} ${v.modelo} ${v.cliente?.nome ?? ""} ${v.cliente?.telefone ?? ""}`,
      ).includes(cleanQuery),
    );
  }, [data, cleanQuery]);

  async function markContact(id: string) {
    if (busyId) return;
    setBusyId(id);
    try {
      await receptionApi.contact(id);
      await load();
      toast.success("Contato registrado como realizado.");
    } catch (cause) {
      toast.error(
        cause instanceof Error
          ? cause.message
          : "Não foi possível registrar o contato.",
      );
    } finally {
      setBusyId(null);
    }
  }

  async function removeReminder(vehicleId: string, id: string, label: string) {
    if (busyId) return;
    const ok = await confirm({
      title: "Excluir lembrete?",
      description: `O lembrete “${label}” será removido permanentemente do veículo.`,
      confirmLabel: "Excluir lembrete",
    });
    if (!ok) return;
    setBusyId(id);
    try {
      await receptionApi.deleteReminder(vehicleId, id);
      await load();
      toast.success("Lembrete excluído.");
    } catch (cause) {
      toast.error(
        cause instanceof Error
          ? cause.message
          : "Não foi possível excluir o lembrete.",
      );
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className={styles.oilSection}>
      {confirmationDialog}

      {/* KPI overview strip */}
      <div className={styles.oilSummaryGrid}>
        <button
          type="button"
          className={styles.oilStatCard}
          data-tone="danger"
          aria-pressed={filter === "vencidos"}
          onClick={() => setFilter("vencidos")}
        >
          <span>
            <AlertTriangle size={16} aria-hidden="true" /> Prazo atingido
          </span>
          <strong>{loading ? "—" : counts.vencidos}</strong>
          <small>Prontos para contato</small>
        </button>
        <button
          type="button"
          className={styles.oilStatCard}
          data-tone="warning"
          aria-pressed={filter === "proximos"}
          onClick={() => setFilter("proximos")}
        >
          <span>
            <Droplets size={16} aria-hidden="true" /> Próximos (30d / 1.000 km)
          </span>
          <strong>{loading ? "—" : counts.proximos}</strong>
          <small>Trocas se aproximando</small>
        </button>
        <button
          type="button"
          className={styles.oilStatCard}
          data-tone="neutral"
          aria-pressed={filter === "retornos"}
          onClick={() => setFilter("retornos")}
        >
          <span>
            <Clock3 size={16} aria-hidden="true" /> Sem visita há +6 meses
          </span>
          <strong>{loading ? "—" : counts.retornos}</strong>
          <small>Clientes para reativar</small>
        </button>
      </div>

      <section className={styles.panel} aria-label="Controle de trocas de óleo e revisões">
        <div className={styles.panelTop}>
          <div>
            <h2>Trocas de óleo e revisões</h2>
            <p className={styles.hint}>
              Acompanhe os prazos por data ou quilometragem e avise o cliente pelo WhatsApp.
            </p>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={loading}
            onClick={() => void load()}
          >
            <RefreshCw className={loading ? "animate-spin" : undefined} />
            Atualizar
          </Button>
        </div>

        <div className={styles.filterToolbar}>
          <div
            role="group"
            aria-label="Filtrar lembretes"
            className={styles.tabs}
          >
            {(
              [
                ["todos", `Pendentes (${counts.todos})`],
                ["vencidos", `Vencidos (${counts.vencidos})`],
                ["proximos", `Próximos (${counts.proximos})`],
                ["em_dia", `Em dia (${counts.emDia})`],
                ["retornos", `Sem visita +6m (${counts.retornos})`],
              ] as [ReminderFilter, string][]
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                aria-pressed={filter === key}
                onClick={() => setFilter(key)}
              >
                {label}
              </button>
            ))}
          </div>

          <div className={styles.inlineSearch}>
            <Search size={16} aria-hidden="true" />
            <Input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Filtrar por placa, cliente ou serviço..."
              aria-label="Filtrar lembretes"
            />
            {query && (
              <button
                type="button"
                aria-label="Limpar filtro"
                onClick={() => setQuery("")}
              >
                <X size={15} />
              </button>
            )}
          </div>
        </div>

        {error ? (
          <div className={styles.errorBox} role="alert">
            <p>{error}</p>
            <Button variant="outline" size="sm" onClick={() => void load()}>
              Tentar novamente
            </Button>
          </div>
        ) : loading ? (
          <div className={styles.skeletonGrid} role="status" aria-label="Carregando lembretes">
            {[0, 1, 2, 3].map((idx) => (
              <div key={idx} className={styles.skeletonCard} />
            ))}
          </div>
        ) : filter === "retornos" ? (
          filteredReturns.length === 0 ? (
            <div className={styles.empty}>
              <Clock3 size={28} />
              <h3>Nenhum veículo parado há mais de 6 meses</h3>
              <p>
                {cleanQuery
                  ? "Nenhum veículo corresponde à busca informada."
                  : "Todos os veículos atendidos visitaram a oficina recentemente."}
              </p>
            </div>
          ) : (
            <div className={styles.directory}>
              {filteredReturns.map((vehicle) => (
                <article key={vehicle.id} className={styles.directoryRow}>
                  <div className={styles.cardTop}>
                    <div className={styles.cardIdentity}>
                      <span className={styles.plateBadge}>{vehicle.placa}</span>
                      <span className={styles.status}>Sem visita +6m</span>
                    </div>
                  </div>
                  <h3>{vehicle.modelo}</h3>
                  <p className={styles.cardClient}>
                    {vehicle.cliente?.nome || "Nome não informado"}
                    {vehicle.cliente?.telefone
                      ? ` · ${vehicle.cliente.telefone}`
                      : ""}
                  </p>
                  <p className={styles.hint}>
                    Última visita em {displayDate(vehicle.ultima_data)}
                  </p>
                  <div className={styles.directoryActions}>
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={busyOpening}
                      onClick={() => onOpenVehicle(vehicle.id)}
                    >
                      Ver histórico <ArrowUpRight />
                    </Button>
                  </div>
                </article>
              ))}
            </div>
          )
        ) : filteredReminders.length === 0 ? (
          <div className={styles.empty}>
            <Bell size={28} />
            <h3>
              {cleanQuery
                ? "Nenhum lembrete encontrado"
                : filter === "vencidos"
                  ? "Nenhuma troca vencida"
                  : filter === "proximos"
                    ? "Nenhuma troca nos próximos 30 dias"
                    : "Nenhum lembrete pendente"}
            </h3>
            <p>
              {cleanQuery
                ? "Tente limpar a busca ou trocar o filtro acima."
                : "Os lembretes de troca de óleo e revisão cadastrados nas OS ou nos veículos aparecem aqui automaticamente."}
            </p>
            {cleanQuery && (
              <Button variant="outline" size="sm" onClick={() => setQuery("")}>
                Limpar busca
              </Button>
            )}
          </div>
        ) : (
          <div className={styles.oilGrid}>
            {filteredReminders.map(({ item, summary }) => {
              const contact = whatsappUrl(
                item.cliente?.telefone ?? null,
                item.cliente?.consentimento_whatsapp ?? false,
                mensagemRetornoServico({
                  tipo: item.tipo,
                  nome: item.cliente?.nome,
                  modelo: item.veiculo.modelo,
                }),
              );
              const isBusy = busyId === item.id;
              return (
                <article
                  key={item.id}
                  className={styles.oilCard}
                  data-state={summary.state}
                >
                  <div className={styles.cardTop}>
                    <div className={styles.cardIdentity}>
                      <span className={styles.plateBadge}>
                        {item.veiculo.placa}
                      </span>
                      <span
                        className={styles.reminderBadge}
                        data-state={summary.state}
                      >
                        {summary.label}
                      </span>
                    </div>
                    <AdminActionMenu
                      label={`Ações para ${item.tipo} de ${item.veiculo.placa}`}
                      variant="ghost"
                      disabled={isBusy || busyOpening}
                      items={[
                        {
                          id: "open",
                          label: "Abrir histórico do veículo",
                          icon: ArrowUpRight,
                          onSelect: () => onOpenVehicle(item.veiculo_id),
                        },
                        {
                          id: "edit",
                          label: "Editar prazo / km",
                          icon: Pencil,
                          onSelect: () =>
                            setEditing({
                              reminder: item,
                              vehicle: item.veiculo,
                              lastKm: item.ultimo_km,
                            }),
                        },
                        {
                          id: "delete",
                          label: "Excluir lembrete",
                          icon: Trash2,
                          destructive: true,
                          separatorBefore: true,
                          onSelect: () =>
                            void removeReminder(
                              item.veiculo_id,
                              item.id,
                              `${item.tipo} (${item.veiculo.placa})`,
                            ),
                        },
                      ]}
                    />
                  </div>

                  <div className={styles.oilCardBody}>
                    <button
                      type="button"
                      className={styles.oilVehicleLink}
                      disabled={busyOpening}
                      onClick={() => onOpenVehicle(item.veiculo_id)}
                    >
                      <strong>{item.tipo}</strong>
                      <span>
                        {item.veiculo.modelo}
                        {item.cliente?.nome ? ` · ${item.cliente.nome}` : ""}
                      </span>
                    </button>

                    <dl className={styles.oilMeta}>
                      <div>
                        <dt>Previsão</dt>
                        <dd>
                          {item.data_prevista
                            ? displayDate(item.data_prevista)
                            : "Por km"}
                          {item.km_previsto !== null
                            ? ` · ${kmLabel(item.km_previsto)}`
                            : ""}
                        </dd>
                      </div>
                      <div>
                        <dt>Último km</dt>
                        <dd>{kmLabel(item.ultimo_km)}</dd>
                      </div>
                    </dl>

                    <p className={styles.oilDelta} data-state={summary.state}>
                      {summary.detail}
                    </p>
                  </div>

                  <div className={styles.oilCardFooter}>
                    {contact ? (
                      <>
                        <a
                          href={contact}
                          target="_blank"
                          rel="noopener noreferrer"
                          className={styles.contact}
                        >
                          <MessageCircle size={16} aria-hidden="true" />
                          WhatsApp
                        </a>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          disabled={isBusy}
                          onClick={() => void markContact(item.id)}
                        >
                          {isBusy ? (
                            <Loader2 className="animate-spin" />
                          ) : (
                            <CheckCheck />
                          )}
                          Contato feito
                        </Button>
                      </>
                    ) : (
                      <div className={styles.oilNoConsent}>
                        <span>Sem WhatsApp autorizado</span>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          disabled={busyOpening}
                          onClick={() => onEditVehicle(item.veiculo_id)}
                        >
                          <UserCheck /> Autorizar
                        </Button>
                      </div>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {editing && (
        <ReminderEditorModal
          vehicle={editing.vehicle}
          lastKm={editing.lastKm}
          reminder={editing.reminder}
          onClose={() => setEditing(null)}
          onSaved={async () => {
            await load();
            toast.success("Lembrete atualizado.");
          }}
        />
      )}
    </div>
  );
}
