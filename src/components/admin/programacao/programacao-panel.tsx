"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import {
  AlertTriangle,
  ArrowRight,
  CalendarDays,
  CalendarPlus,
  ChevronLeft,
  ChevronRight,
  Plus,
  RefreshCw,
  Search,
  X,
} from "lucide-react";
import { useAdminConfirm } from "@/components/admin/use-admin-confirm";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  programacaoApi,
  ProgramacaoSetupError,
} from "@/lib/programacao/client";
import {
  PROGRAMACAO_STATUS_LABEL,
  PROGRAMACAO_STATUS_ORDER,
  type ProgramacaoInput,
  type ProgramacaoItem,
  type ProgramacaoStatus,
  type ProgramacaoTurno,
} from "@/lib/programacao/types";
import {
  addDays,
  buildDayInfo,
  formatShortDayLabel,
  formatWeekRangeLabel,
  getWeekContextLabel,
  getWeekDays,
  isValidIsoDate,
  matchesProgramacaoSearch,
  sortDayItems,
  startOfWeekMonday,
  todayIso,
} from "@/lib/programacao/utils";
import { ProgramacaoCard } from "./programacao-card";
import { ProgramacaoFormModal } from "./programacao-form-modal";
import { RescheduleModal } from "./reschedule-modal";
import styles from "./programacao.module.css";

type StatusFilter = "todos" | ProgramacaoStatus;

export function ProgramacaoPanel({ initialWeek }: { initialWeek?: string }) {
  const { confirm, confirmationDialog } = useAdminConfirm();

  const [today] = useState(() => todayIso());
  const currentMonday = startOfWeekMonday(today);
  const nextMonday = addDays(currentMonday, 7);

  const [weekMonday, setWeekMonday] = useState<string>(() =>
    isValidIsoDate(initialWeek)
      ? startOfWeekMonday(initialWeek)
      : currentMonday,
  );
  const [items, setItems] = useState<ProgramacaoItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [setupError, setSetupError] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("todos");
  const [busyId, setBusyId] = useState<string | null>(null);

  const [formModal, setFormModal] = useState<{
    initialDate: string;
    editingItem: ProgramacaoItem | null;
  } | null>(null);
  const [reschedulingItem, setReschedulingItem] =
    useState<ProgramacaoItem | null>(null);

  const fetchAll = useCallback(async () => {
    try {
      const data = await programacaoApi.listAll();
      setItems(data);
      setSetupError(null);
      setLoadError(null);
    } catch (error) {
      if (error instanceof ProgramacaoSetupError) {
        setSetupError(error.message);
        setLoadError(null);
      } else {
        setLoadError(
          error instanceof Error
            ? error.message
            : "Não foi possível carregar a programação semanal.",
        );
      }
    } finally {
      setLoading(false);
    }
  }, []);

  const handleRetry = useCallback(() => {
    setLoading(true);
    void fetchAll();
  }, [fetchAll]);

  useEffect(() => {
    let active = true;
    void programacaoApi
      .listAll()
      .then((data) => {
        if (!active) return;
        setItems(data);
        setSetupError(null);
        setLoadError(null);
      })
      .catch((error) => {
        if (!active) return;
        if (error instanceof ProgramacaoSetupError) {
          setSetupError(error.message);
          setLoadError(null);
        } else {
          setLoadError(
            error instanceof Error
              ? error.message
              : "Não foi possível carregar a programação semanal.",
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    const unsubscribe = programacaoApi.subscribe(() => {
      void fetchAll();
    });
    return () => {
      active = false;
      unsubscribe();
    };
  }, [fetchAll]);

  const weekDays = useMemo(
    () => getWeekDays(weekMonday, today),
    [weekMonday, today],
  );
  const weekSundayIso = useMemo(() => addDays(weekMonday, 6), [weekMonday]);
  const weekEndIso = weekSundayIso;

  // Itens da semana visível (segunda a domingo)
  const itemsInVisibleWeek = useMemo(
    () =>
      items.filter(
        (item) =>
          item.data_prevista >= weekMonday && item.data_prevista <= weekEndIso,
      ),
    [items, weekMonday, weekEndIso],
  );

  // Contagens por status na semana visível (antes do filtro de status, mas respeitando a busca)
  const weekSearchFiltered = useMemo(
    () =>
      itemsInVisibleWeek.filter((item) =>
        matchesProgramacaoSearch(item, searchQuery),
      ),
    [itemsInVisibleWeek, searchQuery],
  );

  const statusCounts = useMemo(() => {
    const counts: Record<StatusFilter, number> = {
      todos: weekSearchFiltered.length,
      agendado: 0,
      confirmado: 0,
      na_oficina: 0,
      concluido: 0,
      cancelado: 0,
    };
    for (const item of weekSearchFiltered) {
      counts[item.status] += 1;
    }
    return counts;
  }, [weekSearchFiltered]);

  // Itens finais exibidos na semana visível
  const visibleItems = useMemo(() => {
    if (statusFilter === "todos") return weekSearchFiltered;
    return weekSearchFiltered.filter((item) => item.status === statusFilter);
  }, [weekSearchFiltered, statusFilter]);

  const itemsByDay = useMemo(() => {
    const map = new Map<string, ProgramacaoItem[]>();
    for (const item of visibleItems) {
      const list = map.get(item.data_prevista) ?? [];
      list.push(item);
      map.set(item.data_prevista, list);
    }
    for (const [dayIso, list] of map.entries()) {
      map.set(dayIso, sortDayItems(list));
    }
    return map;
  }, [visibleItems]);

  const sundayItems = itemsByDay.get(weekSundayIso) ?? [];

  // Resumo da semana visível (sempre contando ativos não cancelados)
  const visibleWeekActiveCount = useMemo(
    () =>
      itemsInVisibleWeek.filter((item) => item.status !== "cancelado").length,
    [itemsInVisibleWeek],
  );
  const visibleWeekConfirmedOrInShop = useMemo(
    () =>
      itemsInVisibleWeek.filter(
        (item) =>
          item.status === "confirmado" || item.status === "na_oficina",
      ).length,
    [itemsInVisibleWeek],
  );

  // Alerta da próxima semana (sempre relativo à semana real atual)
  const nextWeekActive = useMemo(() => {
    const start = addDays(startOfWeekMonday(today), 7);
    const end = addDays(start, 6);
    return items
      .filter(
        (item) =>
          item.data_prevista >= start &&
          item.data_prevista <= end &&
          item.status !== "cancelado",
      )
      .sort((a, b) => a.data_prevista.localeCompare(b.data_prevista));
  }, [items, today]);

  // Quando o mecânico busca por nome/carro/placa, encontra também em OUTRAS semanas
  const matchesInOtherWeeks = useMemo(() => {
    const trimmed = searchQuery.trim();
    if (trimmed.length < 2) return [];
    return items
      .filter(
        (item) =>
          (item.data_prevista < weekMonday || item.data_prevista > weekEndIso) &&
          matchesProgramacaoSearch(item, trimmed) &&
          (statusFilter === "todos" || item.status === statusFilter),
      )
      .slice(0, 6);
  }, [items, searchQuery, statusFilter, weekMonday, weekEndIso]);

  const isViewingCurrentWeek = weekMonday === currentMonday;
  const isViewingNextWeek = weekMonday === nextMonday;
  const weekContextLabel = getWeekContextLabel(weekMonday, today);
  const weekRangeLabel = formatWeekRangeLabel(weekMonday);

  function openNewModal(dateIso?: string) {
    const fallbackDate =
      dateIso ??
      (isViewingCurrentWeek && today <= addDays(currentMonday, 5)
        ? today
        : weekMonday);
    setFormModal({ initialDate: fallbackDate, editingItem: null });
  }

  function openEditModal(item: ProgramacaoItem) {
    setFormModal({ initialDate: item.data_prevista, editingItem: item });
  }

  async function handleSaveForm(input: ProgramacaoInput, editingId?: string) {
    if (editingId) {
      const updated = await programacaoApi.update(editingId, input);
      setItems((prev) =>
        prev.map((item) => (item.id === editingId ? updated : item)),
      );
      toast.success("Agendamento atualizado!");
    } else {
      const created = await programacaoApi.create(input);
      setItems((prev) => [...prev, created]);
      const targetMonday = startOfWeekMonday(created.data_prevista);
      if (targetMonday !== weekMonday) {
        setWeekMonday(targetMonday);
      }
      toast.success(
        `${created.veiculo} agendado para ${formatShortDayLabel(created.data_prevista)}!`,
      );
    }
  }

  async function handleStatusChange(
    item: ProgramacaoItem,
    nextStatus: ProgramacaoStatus,
  ) {
    if (item.status === nextStatus) return;
    setBusyId(item.id);
    const previous = item.status;
    setItems((prev) =>
      prev.map((row) =>
        row.id === item.id ? { ...row, status: nextStatus } : row,
      ),
    );
    try {
      const updated = await programacaoApi.setStatus(item.id, nextStatus);
      setItems((prev) =>
        prev.map((row) => (row.id === item.id ? updated : row)),
      );
      toast.success(
        `${item.veiculo}: ${PROGRAMACAO_STATUS_LABEL[nextStatus]}`,
      );
    } catch (error) {
      setItems((prev) =>
        prev.map((row) =>
          row.id === item.id ? { ...row, status: previous } : row,
        ),
      );
      toast.error(
        error instanceof Error
          ? error.message
          : "Não foi possível alterar o status.",
      );
    } finally {
      setBusyId(null);
    }
  }

  async function handleReschedule(
    id: string,
    patch: {
      data_prevista: string;
      turno: ProgramacaoTurno;
      horario: string | null;
    },
  ) {
    setBusyId(id);
    try {
      const updated = await programacaoApi.reschedule(id, patch);
      setItems((prev) => prev.map((row) => (row.id === id ? updated : row)));
      const targetMonday = startOfWeekMonday(updated.data_prevista);
      if (targetMonday !== weekMonday) {
        setWeekMonday(targetMonday);
      }
      toast.success(
        `${updated.veiculo} remarcado para ${formatShortDayLabel(updated.data_prevista)}.`,
      );
    } finally {
      setBusyId(null);
    }
  }

  async function handleDelete(item: ProgramacaoItem) {
    const ok = await confirm({
      title: "Excluir agendamento da semana?",
      description: `O registro de ${item.veiculo} (${item.cliente_nome}) marcado para ${formatShortDayLabel(item.data_prevista)} será excluído permanentemente.`,
      confirmLabel: "Excluir",
      destructive: true,
    });
    if (!ok) return;

    setBusyId(item.id);
    try {
      await programacaoApi.remove(item.id);
      setItems((prev) => prev.filter((row) => row.id !== item.id));
      toast.success("Agendamento excluído.");
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Não foi possível excluir o agendamento.",
      );
    } finally {
      setBusyId(null);
    }
  }

  function scrollToDay(dayIso: string) {
    const element = document.getElementById(`prog-day-${dayIso}`);
    element?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  if (setupError) {
    return (
      <div className={styles.root}>
        <section className={styles.setupCard}>
          <AlertTriangle size={28} className="text-amber-400" />
          <h2>Configuração do banco pendente</h2>
          <p>{setupError}</p>
          <p>
            Arquivo da migration:{" "}
            <code>db/migrations/20261213_programacao_semanal.sql</code>
          </p>
          <Button variant="outline" onClick={handleRetry}>
            <RefreshCw size={16} />
            Verificar novamente
          </Button>
        </section>
      </div>
    );
  }

  return (
    <div className={styles.root}>
      {confirmationDialog}

      {/* Resumo / Alerta da próxima semana */}
      <section
        className={styles.nextWeekBanner}
        data-empty={nextWeekActive.length === 0}
        aria-label="Resumo da próxima semana"
      >
        <div className={styles.nextWeekInfo}>
          <span className={styles.nextWeekIcon}>
            <CalendarDays size={20} />
          </span>
          <div className={styles.nextWeekText}>
            <span className={styles.nextWeekKicker}>
              Próxima semana · {formatWeekRangeLabel(nextMonday)}
            </span>
            {nextWeekActive.length > 0 ? (
              <>
                <strong>
                  {nextWeekActive.length}{" "}
                  {nextWeekActive.length === 1
                    ? "carro já marcado"
                    : "carros já marcados"}{" "}
                  para a próxima semana
                </strong>
                <p>
                  {nextWeekActive
                    .slice(0, 3)
                    .map(
                      (item) =>
                        `${formatShortDayLabel(item.data_prevista)}: ${item.veiculo} (${item.cliente_nome})`,
                    )
                    .join(" · ")}
                  {nextWeekActive.length > 3
                    ? ` · +${nextWeekActive.length - 3} outros`
                    : ""}
                </p>
              </>
            ) : (
              <>
                <strong>Nenhum carro marcado para a próxima semana ainda</strong>
                <p>
                  Conforme combinar novos atendimentos, anote aqui para não
                  esquecer na virada da semana.
                </p>
              </>
            )}
          </div>
        </div>

        <div className={styles.nextWeekActions}>
          {isViewingNextWeek ? (
            <Button
              type="button"
              variant="outline"
              onClick={() => setWeekMonday(currentMonday)}
            >
              Voltar para esta semana
            </Button>
          ) : (
            <Button
              type="button"
              variant={nextWeekActive.length > 0 ? "default" : "outline"}
              onClick={() => setWeekMonday(nextMonday)}
            >
              Ver próxima semana
              <ArrowRight size={15} />
            </Button>
          )}
        </div>
      </section>

      {/* Barra de navegação semanal + CTA principal */}
      <section className={styles.toolbar} aria-label="Navegação de semanas">
        <div className={styles.weekIdentity}>
          <div className={styles.weekContextRow}>
            <span
              className={styles.weekContextBadge}
              data-current={isViewingCurrentWeek}
            >
              {weekContextLabel}
            </span>
            <span className={styles.weekSummaryStats}>
              <span>
                <strong>{visibleWeekActiveCount}</strong>{" "}
                {visibleWeekActiveCount === 1
                  ? "carro previsto"
                  : "carros previstos"}
              </span>
              {visibleWeekConfirmedOrInShop > 0 && (
                <span>
                  · <strong>{visibleWeekConfirmedOrInShop}</strong>{" "}
                  {visibleWeekConfirmedOrInShop === 1
                    ? "confirmado/na oficina"
                    : "confirmados/na oficina"}
                </span>
              )}
            </span>
          </div>
          <h2 className={styles.weekRangeTitle}>{weekRangeLabel}</h2>
        </div>

        <div className={styles.toolbarControls}>
          <div className={styles.navSegmented} role="group" aria-label="Trocar semana">
            <button
              type="button"
              onClick={() => setWeekMonday((prev) => addDays(prev, -7))}
              title="Semana anterior"
            >
              <ChevronLeft size={16} />
              <span>Anterior</span>
            </button>
            <button
              type="button"
              data-active={isViewingCurrentWeek}
              onClick={() => setWeekMonday(currentMonday)}
            >
              Esta semana
            </button>
            <button
              type="button"
              data-active={isViewingNextWeek}
              onClick={() => setWeekMonday((prev) => addDays(prev, 7))}
              title="Próxima semana"
            >
              <span>Próxima</span>
              <ChevronRight size={16} />
            </button>
          </div>

          <div className={styles.dateJumpWrap}>
            <label htmlFor="prog-jump-date" className="sr-only">
              Ir para uma data específica
            </label>
            <input
              id="prog-jump-date"
              type="date"
              className={styles.dateJumpInput}
              value={weekMonday}
              title="Ir para a semana desta data"
              onChange={(event) => {
                if (isValidIsoDate(event.target.value)) {
                  setWeekMonday(startOfWeekMonday(event.target.value));
                }
              }}
            />
          </div>

          <Button
            type="button"
            className={styles.primaryCta}
            onClick={() => openNewModal()}
          >
            <CalendarPlus size={17} />
            Agendar carro
          </Button>
        </div>
      </section>

      {/* Busca rápida e filtros de status */}
      <section className={styles.filterBar} aria-label="Busca e filtros">
        <div className={styles.searchWrap}>
          <Search size={16} className={styles.searchIcon} />
          <Input
            type="search"
            className={styles.searchInput}
            placeholder="Buscar cliente, veículo, placa ou serviço..."
            aria-label="Buscar agendamento por cliente, veículo ou placa"
            value={searchQuery}
            onChange={(event) => setSearchQuery(event.target.value)}
          />
          {searchQuery && (
            <button
              type="button"
              className={styles.searchClear}
              onClick={() => setSearchQuery("")}
              aria-label="Limpar busca"
            >
              <X size={15} />
            </button>
          )}
        </div>

        <div className={styles.statusFilters} role="group" aria-label="Filtrar por status">
          <button
            type="button"
            className={styles.statusChip}
            aria-pressed={statusFilter === "todos"}
            onClick={() => setStatusFilter("todos")}
          >
            <span>Todos</span>
            <small>{statusCounts.todos}</small>
          </button>
          {PROGRAMACAO_STATUS_ORDER.map((statusOption) => (
            <button
              key={statusOption}
              type="button"
              className={styles.statusChip}
              aria-pressed={statusFilter === statusOption}
              onClick={() =>
                setStatusFilter((prev) =>
                  prev === statusOption ? "todos" : statusOption,
                )
              }
            >
              <span>{PROGRAMACAO_STATUS_LABEL[statusOption]}</span>
              <small>{statusCounts[statusOption]}</small>
            </button>
          ))}
        </div>
      </section>

      {/* Resultados da busca encontrados em outras semanas */}
      {matchesInOtherWeeks.length > 0 && (
        <section className={styles.otherWeeksBox} aria-label="Encontrados em outras semanas">
          <div className={styles.otherWeeksHeader}>
            <span>
              Encontrado em outras semanas ({matchesInOtherWeeks.length})
            </span>
          </div>
          <div className={styles.otherWeeksList}>
            {matchesInOtherWeeks.map((match) => (
              <div key={match.id} className={styles.otherWeeksRow}>
                <div className={styles.otherWeeksRowInfo}>
                  <strong>
                    {formatShortDayLabel(match.data_prevista)} · {match.veiculo}
                    {match.placa ? ` (${match.placa})` : ""}
                  </strong>
                  <small>
                    {match.cliente_nome} · {PROGRAMACAO_STATUS_LABEL[match.status]} ·{" "}
                    {match.servico}
                  </small>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    setWeekMonday(startOfWeekMonday(match.data_prevista))
                  }
                >
                  Ir para semana
                  <ArrowRight size={14} />
                </Button>
              </div>
            ))}
          </div>
        </section>
      )}

      {loadError && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm">
          <span>{loadError}</span>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={handleRetry}
          >
            <RefreshCw size={14} />
            Tentar novamente
          </Button>
        </div>
      )}

      {/* Faixa rápida de dias no celular */}
      <nav
        className={styles.mobileDayStrip}
        aria-label="Ir rapidamente para um dia da semana"
      >
        {weekDays.map((day) => {
          const dayItems = itemsByDay.get(day.iso) ?? [];
          const activeCount = dayItems.filter(
            (i) => i.status !== "cancelado",
          ).length;
          return (
            <button
              key={day.iso}
              type="button"
              className={styles.mobileDayPill}
              data-today={day.isToday}
              data-has-items={activeCount > 0}
              onClick={() => scrollToDay(day.iso)}
            >
              <span>{day.weekdayShort}</span>
              <strong>{day.dayNumber}</strong>
              <small>{activeCount}</small>
            </button>
          );
        })}
      </nav>

      {/* Grade semanal Segunda a Sábado */}
      {loading ? (
        <div className={styles.loadingGrid} aria-busy="true">
          {Array.from({ length: 6 }, (_, index) => (
            <div key={index} className={styles.loadingSkeleton} />
          ))}
        </div>
      ) : (
        <div className={styles.weekGrid}>
          {weekDays.map((day) => {
            const dayItems = itemsByDay.get(day.iso) ?? [];
            const activeCount = dayItems.filter(
              (item) => item.status !== "cancelado",
            ).length;
            const canceledCount = dayItems.length - activeCount;

            return (
              <section
                key={day.iso}
                id={`prog-day-${day.iso}`}
                className={styles.dayColumn}
                data-today={day.isToday}
                aria-label={`${day.weekdayLong}, ${day.dayMonth}`}
              >
                <header className={styles.dayHeader}>
                  <div className={styles.dayTitleGroup}>
                    <div className={styles.dayDateBadge} aria-hidden="true">
                      <strong>{day.dayNumber}</strong>
                      <small>{day.weekdayShort}</small>
                    </div>
                    <div className={styles.dayTitleText}>
                      <div className={styles.dayNameRow}>
                        <h2>{day.weekdayLong}</h2>
                        {day.isToday && (
                          <span className={styles.todayPill}>Hoje</span>
                        )}
                      </div>
                      <span className={styles.dayCountText}>
                        {day.dayMonth} ·{" "}
                        {activeCount === 0
                          ? canceledCount > 0
                            ? `${canceledCount} cancelado${canceledCount > 1 ? "s" : ""}`
                            : "Livre"
                          : `${activeCount} ${activeCount === 1 ? "carro" : "carros"}`}
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    className={styles.dayAddBtn}
                    onClick={() => openNewModal(day.iso)}
                    aria-label={`Agendar carro em ${day.weekdayLong}, ${day.dayMonth}`}
                    title={`Agendar em ${day.weekdayShort}, ${day.dayMonth}`}
                  >
                    <Plus size={18} />
                  </button>
                </header>

                <div className={styles.dayBody}>
                  {dayItems.length === 0 ? (
                    <div className={styles.dayEmpty}>
                      <span>
                        {searchQuery || statusFilter !== "todos"
                          ? "Nenhum agendamento com este filtro."
                          : "Nenhum carro marcado."}
                      </span>
                      {!searchQuery && statusFilter === "todos" && (
                        <button
                          type="button"
                          onClick={() => openNewModal(day.iso)}
                        >
                          <Plus size={14} />
                          Marcar neste dia
                        </button>
                      )}
                    </div>
                  ) : (
                    dayItems.map((item) => (
                      <ProgramacaoCard
                        key={item.id}
                        item={item}
                        busy={busyId === item.id}
                        onStatusChange={handleStatusChange}
                        onEdit={openEditModal}
                        onReschedule={(row) => setReschedulingItem(row)}
                        onDelete={handleDelete}
                      />
                    ))
                  )}
                </div>
              </section>
            );
          })}
        </div>
      )}

      {/* Faixa extra de Domingo — exibida somente se houver carros agendados no domingo */}
      {sundayItems.length > 0 && (() => {
        const sunday = buildDayInfo(weekSundayIso, today);
        return (
          <section className={styles.sundaySection}>
            <header className={styles.dayHeader}>
              <div className={styles.dayTitleGroup}>
                <div className={styles.dayDateBadge}>
                  <strong>{sunday.dayNumber}</strong>
                  <small>{sunday.weekdayShort}</small>
                </div>
                <div className={styles.dayTitleText}>
                  <div className={styles.dayNameRow}>
                    <h2>{sunday.weekdayLong} (excepcional)</h2>
                    {sunday.isToday && (
                      <span className={styles.todayPill}>Hoje</span>
                    )}
                  </div>
                  <span className={styles.dayCountText}>
                    {sunday.dayMonth} · {sundayItems.length}{" "}
                    {sundayItems.length === 1 ? "registro" : "registros"}
                  </span>
                </div>
              </div>
              <button
                type="button"
                className={styles.dayAddBtn}
                onClick={() => openNewModal(sunday.iso)}
                aria-label={`Agendar carro em ${sunday.weekdayLong}, ${sunday.dayMonth}`}
              >
                <Plus size={18} />
              </button>
            </header>
            <div className={styles.sundayGrid}>
              {sundayItems.map((item) => (
                <ProgramacaoCard
                  key={item.id}
                  item={item}
                  busy={busyId === item.id}
                  onStatusChange={handleStatusChange}
                  onEdit={openEditModal}
                  onReschedule={(row) => setReschedulingItem(row)}
                  onDelete={handleDelete}
                />
              ))}
            </div>
          </section>
        );
      })()}

      {/* Modal de cadastro / edição */}
      {formModal && (
        <ProgramacaoFormModal
          key={formModal.editingItem?.id ?? `new-${formModal.initialDate}`}
          open
          onClose={() => setFormModal(null)}
          initialDate={formModal.initialDate}
          editingItem={formModal.editingItem}
          onSave={handleSaveForm}
        />
      )}

      {/* Modal de remarcação rápida */}
      {reschedulingItem && (
        <RescheduleModal
          key={reschedulingItem.id}
          item={reschedulingItem}
          onClose={() => setReschedulingItem(null)}
          onConfirm={handleReschedule}
        />
      )}
    </div>
  );
}
