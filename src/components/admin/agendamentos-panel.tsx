"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  Check,
  X,
  Phone,
  Car,
  Wrench,
  Clock,
  Inbox,
  Trash2,
  Search,
  CalendarDays,
  List,
  CalendarCog,
  MessageCircle,
  Loader2,
  UserPlus,
  AlertCircle,
} from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { AdminActionMenu } from "@/components/admin/admin-action-menu";
import { useAdminConfirm } from "./use-admin-confirm";
import {
  useDB,
  useDBLoading,
  agendamentosApi,
  getFilaAtiva,
  getListaEspera,
} from "@/lib/store";
import { resolveAgenda } from "@/lib/agenda-defaults";
import { workshopDay } from "@/lib/recepcao/utils";
import { formatDateTime, cn } from "@/lib/utils";
import { AGENDAMENTO_STATUS_LABEL, type Agendamento } from "@/lib/types";

type TabFilter = "pendente" | "aprovado" | "em_espera" | "recusado" | "todos";
type ViewMode = "agenda" | "lista";

function normalizeText(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

function StatusBadge({ status }: { status: Agendamento["status"] }) {
  const map = {
    pendente: "warning",
    aprovado: "success",
    recusado: "danger",
    em_espera: "info",
  } as const;
  return (
    <Badge variant={map[status]}>{AGENDAMENTO_STATUS_LABEL[status]}</Badge>
  );
}

function appointmentDayKey(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "sem-data";
  return workshopDay(date);
}

function formatDayGroupLabel(dayKey: string, today: string): string {
  if (dayKey === "sem-data") return "Sem data definida";
  const tomorrowDate = new Date(today + "T12:00:00Z");
  tomorrowDate.setUTCDate(tomorrowDate.getUTCDate() + 1);
  const tomorrow = tomorrowDate.toISOString().slice(0, 10);

  const date = new Date(dayKey + "T12:00:00Z");
  const formatted = date.toLocaleDateString("pt-BR", {
    weekday: "long",
    day: "2-digit",
    month: "2-digit",
    timeZone: "UTC",
  });
  const cap = formatted.charAt(0).toUpperCase() + formatted.slice(1);
  if (dayKey === today) return `Hoje · ${cap}`;
  if (dayKey === tomorrow) return `Amanhã · ${cap}`;
  return cap;
}

function periodBadgeLabel(a: Agendamento): string {
  const date = new Date(a.data_hora);
  if (Number.isNaN(date.getTime())) return "Horário a confirmar";
  const hour = Number(
    date.toLocaleTimeString("pt-BR", {
      hour: "2-digit",
      hour12: false,
      timeZone: "America/Sao_Paulo",
    }),
  );
  const turno = hour < 12 ? "Manhã" : "Tarde";
  return a.horario_chegada ? `${turno} · ${a.horario_chegada}` : turno;
}

function clientWhatsAppLink(a: Agendamento): string | null {
  const digits = (a.telefone ?? "").replace(/\D/g, "");
  if (!/^\d{10,11}$/.test(digits)) return null;
  const msg = `Olá, ${a.cliente_nome}! Aqui é da Shellton Auto Mecânica sobre seu agendamento de ${a.servico_nome} (${a.modelo}).`;
  return `https://wa.me/55${digits}?text=${encodeURIComponent(msg)}`;
}

export function AgendamentosPanel() {
  const router = useRouter();
  const { confirm, confirmationDialog } = useAdminConfirm();
  const { agendamentos, fila, agendaConfig } = useDB();
  const loading = useDBLoading();

  const [tab, setTab] = useState<TabFilter>("pendente");
  const [viewMode, setViewMode] = useState<ViewMode>("agenda");
  const [query, setQuery] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);

  const ativos = getFilaAtiva(fila);
  const config = resolveAgenda(agendaConfig);
  const vagasLivres = Math.max(0, config.capacidade - ativos.length);
  const today = workshopDay();

  const counts = useMemo(() => {
    const pendente = agendamentos.filter((a) => a.status === "pendente").length;
    const aprovado = agendamentos.filter((a) => a.status === "aprovado").length;
    const em_espera = getListaEspera(agendamentos).length;
    const recusado = agendamentos.filter((a) => a.status === "recusado").length;
    return {
      pendente,
      aprovado,
      em_espera,
      recusado,
      todos: agendamentos.length,
    };
  }, [agendamentos]);

  const cleanQuery = normalizeText(query.trim());

  const filtered = useMemo(() => {
    const base =
      tab === "em_espera"
        ? getListaEspera(agendamentos)
        : tab === "todos"
          ? agendamentos
          : agendamentos.filter((a) => a.status === tab);

    const matching = cleanQuery
      ? base.filter((a) =>
          normalizeText(
            `${a.cliente_nome} ${a.telefone} ${a.modelo} ${a.placa} ${a.servico_nome} ${a.observacoes ?? ""}`,
          ).includes(cleanQuery),
        )
      : base;

    if (tab === "em_espera") return matching;

    return [...matching].sort((a, b) => {
      if (tab === "pendente" || tab === "aprovado") {
        // Upcoming dates first for easier agenda scanning
        return (
          new Date(a.data_hora).getTime() - new Date(b.data_hora).getTime()
        );
      }
      return (
        new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
      );
    });
  }, [agendamentos, tab, cleanQuery]);

  const groupedByDay = useMemo(() => {
    const map = new Map<string, Agendamento[]>();
    for (const item of filtered) {
      const key = appointmentDayKey(item.data_hora);
      const list = map.get(key) ?? [];
      list.push(item);
      map.set(key, list);
    }
    return Array.from(map.entries());
  }, [filtered]);

  async function aprovar(a: Agendamento) {
    if (busyId) return;
    setBusyId(a.id);
    try {
      await agendamentosApi.aprovar(a.id);
      toast.success(`${a.cliente_nome} aprovado!`, {
        description: "Veículo adicionado ao fim da fila ativa.",
      });
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Erro ao aprovar agendamento.",
      );
    } finally {
      setBusyId(null);
    }
  }

  async function promover(a: Agendamento) {
    if (busyId) return;
    setBusyId(a.id);
    try {
      await agendamentosApi.promoverEspera(a.id);
      toast.success(`${a.cliente_nome} promovido para a fila ativa!`);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Erro ao promover da espera.",
      );
    } finally {
      setBusyId(null);
    }
  }

  async function recusar(a: Agendamento) {
    if (busyId) return;
    setBusyId(a.id);
    try {
      await agendamentosApi.setStatus(a.id, "recusado");
      toast.info(`Agendamento de ${a.cliente_nome} recusado.`);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Erro ao recusar agendamento.",
      );
    } finally {
      setBusyId(null);
    }
  }

  async function remover(a: Agendamento) {
    if (busyId) return;
    const confirmed = await confirm({
      title: "Remover agendamento?",
      description: `O registro de ${a.cliente_nome} (${a.modelo}) será removido permanentemente do histórico.`,
    });
    if (!confirmed) return;
    setBusyId(a.id);
    try {
      await agendamentosApi.remove(a.id);
      toast.success("Agendamento removido.");
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Erro ao remover agendamento.",
      );
    } finally {
      setBusyId(null);
    }
  }

  function renderCard(a: Agendamento) {
    const isBusy = busyId === a.id;
    const waUrl = clientWhatsAppLink(a);
    const isPast =
      a.status === "pendente" && appointmentDayKey(a.data_hora) < today;

    return (
      <Card
        key={a.id}
        className={cn(
          "flex flex-col gap-4 p-5 transition-colors",
          a.status === "pendente" && "border-[var(--admin-warning-line)]",
          a.status === "em_espera" && "border-[var(--admin-info-line)]",
        )}
      >
        {/* Top row: Schedule time + status + overflow menu */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-md border border-border bg-[var(--admin-soft)] px-2.5 py-1 text-xs font-semibold text-foreground">
              <Clock className="size-3.5 text-primary" aria-hidden="true" />
              {viewMode === "agenda"
                ? periodBadgeLabel(a)
                : `${formatDateTime(a.data_hora)}${a.horario_chegada ? ` · ${a.horario_chegada}` : ""}`}
            </span>
            <StatusBadge status={a.status} />
            {a.status === "em_espera" && a.posicao_espera != null && (
              <Badge variant="secondary">#{a.posicao_espera} na espera</Badge>
            )}
            {isPast && <Badge variant="danger">Data anterior</Badge>}
          </div>

          <AdminActionMenu
            label={`Mais ações para ${a.cliente_nome}`}
            variant="ghost"
            disabled={isBusy}
            items={[
              ...(waUrl
                ? [
                    {
                      id: "whatsapp",
                      label: "Conversar no WhatsApp",
                      hint: a.telefone,
                      icon: MessageCircle,
                      onSelect: () => {
                        window.open(waUrl, "_blank", "noopener,noreferrer");
                      },
                    },
                  ]
                : []),
              {
                id: "remove",
                label: "Remover registro",
                icon: Trash2,
                destructive: true,
                separatorBefore: Boolean(waUrl),
                onSelect: () => void remover(a),
              },
            ]}
          />
        </div>

        {/* Client identity */}
        <div className="min-w-0 space-y-1">
          <h3 className="truncate text-base font-semibold text-foreground">
            {a.cliente_nome}
          </h3>
          <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <Phone className="size-3.5 shrink-0" aria-hidden="true" />
            <span>{a.telefone}</span>
          </p>
        </div>

        {/* Structured vehicle & service summary */}
        <div className="grid gap-2.5 rounded-xl border border-[var(--admin-border-soft)] bg-[var(--admin-soft)] p-3 text-sm sm:grid-cols-2">
          <div className="min-w-0">
            <span className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
              <Car className="size-3.5" aria-hidden="true" /> Veículo
            </span>
            <p className="mt-0.5 truncate font-medium text-foreground">
              {a.modelo}
              {a.placa && (
                <span className="ml-1.5 font-mono text-xs uppercase text-primary">
                  {a.placa}
                </span>
              )}
            </p>
          </div>
          <div className="min-w-0">
            <span className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
              <Wrench className="size-3.5" aria-hidden="true" /> Serviço
            </span>
            <p className="mt-0.5 truncate font-medium text-foreground">
              {a.servico_nome}
            </p>
          </div>
        </div>

        {a.observacoes && (
          <p className="rounded-lg border border-border bg-card px-3 py-2 text-xs leading-relaxed text-muted-foreground">
            “{a.observacoes}”
          </p>
        )}

        {/* Action bar only when decision is needed */}
        {a.status === "pendente" && (
          <div className="mt-auto flex flex-wrap gap-2.5 border-t border-[var(--admin-border-soft)] pt-3">
            <Button
              size="sm"
              className="min-h-10 flex-1"
              disabled={isBusy || vagasLivres <= 0}
              title={
                vagasLivres <= 0
                  ? `Pátio lotado (${ativos.length}/${config.capacidade}). Finalize um veículo na fila primeiro.`
                  : "Aprovar e enviar para a fila"
              }
              onClick={() => void aprovar(a)}
            >
              {isBusy ? <Loader2 className="animate-spin" /> : <Check />}
              {vagasLivres <= 0 ? "Pátio lotado" : "Aprovar"}
            </Button>
            <Button
              size="sm"
              variant="outline"
              className="min-h-10 flex-1"
              disabled={isBusy}
              onClick={() => void recusar(a)}
            >
              <X />
              Recusar
            </Button>
          </div>
        )}

        {a.status === "em_espera" && (
          <div className="mt-auto flex flex-wrap gap-2.5 border-t border-[var(--admin-border-soft)] pt-3">
            <Button
              size="sm"
              className="min-h-10 flex-1"
              disabled={isBusy || vagasLivres <= 0}
              onClick={() => void promover(a)}
            >
              {isBusy ? <Loader2 className="animate-spin" /> : <UserPlus />}
              {vagasLivres <= 0 ? "Sem vaga livre" : "Promover para fila"}
            </Button>
            <Button
              size="sm"
              variant="outline"
              className="min-h-10"
              disabled={isBusy}
              onClick={() => void recusar(a)}
            >
              <X />
              Recusar
            </Button>
          </div>
        )}
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {confirmationDialog}

      {/* Top Capacity & Shortcut Strip */}
      <Card className="flex flex-wrap items-center justify-between gap-4 p-4 sm:px-5">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
          <div className="flex items-center gap-2">
            <span
              className={cn(
                "size-2.5 rounded-full",
                vagasLivres > 0 ? "bg-[var(--admin-success-fg)]" : "bg-[var(--admin-danger-fg)]",
              )}
              aria-hidden="true"
            />
            <span className="text-muted-foreground">Ocupação do pátio:</span>
            <strong className="font-semibold text-foreground">
              {ativos.length}/{config.capacidade}
            </strong>
          </div>
          {vagasLivres > 0 ? (
            <Badge variant="success">
              {vagasLivres} {vagasLivres === 1 ? "vaga livre" : "vagas livres"}
            </Badge>
          ) : (
            <Badge variant="danger">
              <AlertCircle className="size-3.5" aria-hidden="true" />
              Pátio lotado — libere uma vaga na Fila
            </Badge>
          )}
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => router.push("/admin/dashboard?secao=agenda")}
        >
          <CalendarCog />
          Configurar vagas
        </Button>
      </Card>

      {/* Filter Tabs + Search + View Switcher */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div
          role="group"
          aria-label="Filtrar agendamentos por status"
          className="flex flex-wrap gap-1.5 rounded-xl border border-border bg-[var(--admin-soft)] p-1"
        >
          {(
            [
              ["pendente", `Pendentes (${counts.pendente})`],
              ["aprovado", `Confirmados (${counts.aprovado})`],
              ["em_espera", `Espera (${counts.em_espera})`],
              ["recusado", `Recusados (${counts.recusado})`],
              ["todos", `Todos (${counts.todos})`],
            ] as [TabFilter, string][]
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              aria-pressed={tab === key}
              onClick={() => setTab(key)}
              className={cn(
                "min-h-9 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors",
                tab === key
                  ? "bg-card text-primary shadow-xs"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative flex-1 sm:w-64 sm:flex-none">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <Input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cliente, placa ou serviço..."
              aria-label="Buscar agendamentos"
              className="pl-9 pr-8"
            />
            {query && (
              <button
                type="button"
                aria-label="Limpar busca"
                onClick={() => setQuery("")}
                className="absolute right-2 top-1/2 inline-flex size-6 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground hover:bg-secondary hover:text-foreground"
              >
                <X className="size-3.5" />
              </button>
            )}
          </div>

          <div
            role="group"
            aria-label="Modo de visualização"
            className="inline-flex rounded-lg border border-border bg-[var(--admin-soft)] p-1"
          >
            <button
              type="button"
              aria-pressed={viewMode === "agenda"}
              onClick={() => setViewMode("agenda")}
              title="Agrupar por data"
              className={cn(
                "inline-flex min-h-8 items-center gap-1.5 rounded-md px-2.5 text-xs font-semibold transition-colors",
                viewMode === "agenda"
                  ? "bg-card text-primary shadow-xs"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              <CalendarDays className="size-3.5" />
              Por data
            </button>
            <button
              type="button"
              aria-pressed={viewMode === "lista"}
              onClick={() => setViewMode("lista")}
              title="Lista contínua"
              className={cn(
                "inline-flex min-h-8 items-center gap-1.5 rounded-md px-2.5 text-xs font-semibold transition-colors",
                viewMode === "lista"
                  ? "bg-card text-primary shadow-xs"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              <List className="size-3.5" />
              Lista
            </button>
          </div>
        </div>
      </div>

      {/* Main Content Area */}
      {loading ? (
        <div
          className="grid gap-4 sm:grid-cols-2"
          role="status"
          aria-label="Carregando agendamentos"
        >
          {[0, 1, 2, 3].map((idx) => (
            <div
              key={idx}
              className="h-52 animate-pulse rounded-2xl border border-border bg-card"
            />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <Card className="flex flex-col items-center gap-3 border-dashed px-6 py-12 text-center hover:border-border">
          <span className="flex size-12 items-center justify-center rounded-2xl bg-[var(--admin-soft)] text-muted-foreground">
            <Inbox className="size-6" />
          </span>
          <div className="space-y-1">
            <p className="text-sm font-semibold text-foreground">
              {cleanQuery
                ? "Nenhum agendamento encontrado"
                : tab === "pendente"
                  ? "Nenhuma solicitação pendente"
                  : tab === "aprovado"
                    ? "Nenhum agendamento confirmado"
                    : tab === "em_espera"
                      ? "Lista de espera vazia"
                      : tab === "recusado"
                        ? "Nenhum agendamento recusado"
                        : "Nenhum agendamento registrado"}
            </p>
            <p className="text-xs text-muted-foreground">
              {cleanQuery
                ? "Tente buscar outro nome, placa ou limpar o filtro."
                : "Quando clientes agendarem pelo site, as solicitações aparecem aqui em tempo real."}
            </p>
          </div>
          {cleanQuery && (
            <Button variant="outline" size="sm" onClick={() => setQuery("")}>
              Limpar busca
            </Button>
          )}
        </Card>
      ) : viewMode === "agenda" ? (
        <div className="space-y-7">
          {groupedByDay.map(([dayKey, items]) => (
            <section key={dayKey} className="space-y-3">
              <div className="flex items-center justify-between gap-2 border-b border-border pb-2">
                <h2 className="flex items-center gap-2 text-sm font-semibold text-foreground">
                  <CalendarDays
                    className="size-4 text-primary"
                    aria-hidden="true"
                  />
                  {formatDayGroupLabel(dayKey, today)}
                </h2>
                <Badge variant="secondary">
                  {items.length}{" "}
                  {items.length === 1 ? "agendamento" : "agendamentos"}
                </Badge>
              </div>
              <div className="grid gap-4 md:grid-cols-2">
                {items.map((a) => renderCard(a))}
              </div>
            </section>
          ))}
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {filtered.map((a) => renderCard(a))}
        </div>
      )}
    </div>
  );
}
