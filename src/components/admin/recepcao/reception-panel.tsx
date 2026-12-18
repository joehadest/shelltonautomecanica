"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Search,
  CarFront,
  Plus,
  ArrowRight,
  ArrowUpRight,
  CalendarDays,
  ChevronDown,
  ChevronUp,
  Clock3,
  Loader2,
  Droplets,
  User,
  X,
} from "lucide-react";
import { useDB } from "@/lib/store";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { receptionApi } from "@/lib/recepcao/client";
import { programacaoApi } from "@/lib/programacao/client";
import {
  PROGRAMACAO_STATUS_LABEL,
  type ProgramacaoItem,
} from "@/lib/programacao/types";
import {
  formatShortDayLabel,
  formatStoredPlaca,
  formatTurnoHorario,
  todayIso,
} from "@/lib/programacao/utils";
import { filterUpcomingScheduledArrivals } from "@/lib/programacao/sync-helpers";
import { syncVehicleEditToProgramacao } from "@/lib/programacao/sync";
import { prefersReducedMotion } from "@/lib/modal-lock";
import {
  displayDate,
  kmLabel,
  normalizePlate,
  reminderSummary,
  validPlate,
  workshopDay,
} from "@/lib/recepcao/utils";
import { type ResultadoBusca, type VeiculoDetalhe } from "@/lib/recepcao/types";
import {
  VehicleDirectory,
  type DirectoryAction,
  type DirectoryPosition,
} from "./vehicle-directory";
import { OilRemindersView } from "./oil-reminders-view";
import { PhotoReader } from "./photo-reader";
import { VehicleEditor } from "./vehicle-editor";
import { VisitEditor } from "./visit-editor";
import { VehicleDetail } from "./vehicle-detail";
import styles from "./recepcao.module.css";

export type ReceptionView = "veiculos" | "lembretes" | "busca";

export function ReceptionPanel({
  initialVehicleId,
  initialView = "veiculos",
  openNewSignal = 0,
}: {
  initialVehicleId?: string;
  initialView?: ReceptionView;
  openNewSignal?: number;
}) {
  const router = useRouter();
  const { fila } = useDB();
  const [legacySeed, setLegacySeed] = useState<
    Partial<import("@/lib/recepcao/types").VeiculoForm> | undefined
  >();
  const [position, setPosition] = useState<DirectoryPosition>({
    filter: "todos",
    page: 0,
  });
  const [confirmDeletion, setConfirmDeletion] = useState(false);
  const [warrantyItem, setWarrantyItem] = useState("");
  const [error, setError] = useState("");
  const [mode, setMode] = useState<"placa" | "cliente">("placa");
  const [term, setTerm] = useState("");
  const [results, setResults] = useState<ResultadoBusca[] | null>(null);
  const [searching, setSearching] = useState(false);
  const [selected, setSelected] = useState<VeiculoDetalhe | null>(null);
  const [quickEdit, setQuickEdit] = useState<VeiculoDetalhe | null>(null);
  const [directoryVersion, setDirectoryVersion] = useState(0);
  const [remindersVersion, setRemindersVersion] = useState(0);
  const [urgentReminders, setUrgentReminders] = useState<number>(0);
  const [opening, setOpening] = useState(false);
  const [editor, setEditor] = useState<
    "new" | "edit" | "visit" | "service" | null
  >(null);
  const [view, setView] = useState<ReceptionView>(initialView);
  const [leavingDetail, setLeavingDetail] = useState(false);
  const [returnedFromDetail, setReturnedFromDetail] = useState(false);
  const [scheduledItems, setScheduledItems] = useState<ProgramacaoItem[]>([]);
  const [scheduledExpanded, setScheduledExpanded] = useState(false);
  const [pendingScheduled, setPendingScheduled] =
    useState<ProgramacaoItem | null>(null);
  const [checkingInId, setCheckingInId] = useState<string | null>(null);
  const [today] = useState(() => todayIso());
  const sequence = useRef(0);
  const openingSequence = useRef(0);
  const lastSignal = useRef(openNewSignal);
  const backTimer = useRef<number | null>(null);

  const loadScheduled = useCallback(async () => {
    try {
      const data = await programacaoApi.listAll();
      setScheduledItems(data);
    } catch {
      // Silencioso caso a tabela de programação ainda não esteja instalada.
    }
  }, []);

  useEffect(() => {
    let active = true;
    void receptionApi.cleanupDeletedVehicleFiles().catch(() => {});
    const refreshScheduled = () => {
      void programacaoApi
        .listAll()
        .then((data) => {
          if (active) setScheduledItems(data);
        })
        .catch(() => {});
    };
    refreshScheduled();
    const unsubscribe = programacaoApi.subscribe(() => {
      refreshScheduled();
    });
    return () => {
      active = false;
      unsubscribe();
      if (backTimer.current !== null) {
        window.clearTimeout(backTimer.current);
      }
    };
  }, []);

  // Load initial urgent oil/maintenance reminders badge count quietly
  useEffect(() => {
    let active = true;
    receptionApi
      .panel()
      .then((panel) => {
        if (!active) return;
        const todayWorkshop = workshopDay();
        const urgent = panel.lembretes.filter((item) => {
          const state = reminderSummary(item, item.ultimo_km, todayWorkshop).state;
          return state === "vencido" || state === "proximo";
        }).length;
        setUrgentReminders(urgent);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [remindersVersion]);

  useEffect(() => {
    if (openNewSignal > lastSignal.current) {
      lastSignal.current = openNewSignal;
      setSelected(null);
      setPendingScheduled(null);
      setLegacySeed(undefined);
      setEditor("new");
    }
  }, [openNewSignal]);

  const upcomingArrivals = useMemo(
    () => filterUpcomingScheduledArrivals(scheduledItems, today),
    [scheduledItems, today],
  );
  const todayArrivalsCount = useMemo(
    () => upcomingArrivals.filter((item) => item.data_prevista === today).length,
    [upcomingArrivals, today],
  );
  useEffect(() => {
    if (!initialVehicleId) return;
    let mounted = true;
    receptionApi
      .detail(initialVehicleId)
      .then((data) => {
        if (mounted) setSelected(data);
      })
      .catch((cause) => {
        if (mounted)
          toast.error(
            cause instanceof Error ? cause.message : "Veículo não encontrado.",
          );
      });
    return () => {
      mounted = false;
    };
  }, [initialVehicleId]);

  const search = useCallback(
    async (value: string, searchMode: "placa" | "cliente") => {
      const request = ++sequence.current;
      setSearching(true);
      setError("");
      try {
        const data = await receptionApi.search(value, searchMode);
        if (request === sequence.current) setResults(data);
      } catch (cause) {
        if (request === sequence.current)
          setError(
            cause instanceof Error ? cause.message : "Não foi possível buscar.",
          );
      } finally {
        if (request === sequence.current) setSearching(false);
      }
    },
    [],
  );

  useEffect(() => {
    if (view !== "busca" || selected || mode !== "placa" || !validPlate(term))
      return;
    const timer = setTimeout(() => void search(term, mode), 350);
    return () => clearTimeout(timer);
  }, [term, mode, view, selected, search]);

  function changeTerm(value: string) {
    sequence.current++;
    setSearching(false);
    setResults(null);
    setTerm(mode === "placa" ? normalizePlate(value).slice(0, 7) : value);
  }

  function jumpToSearch(prefill: string) {
    const cleanPlate = normalizePlate(prefill);
    const looksLikePlate = validPlate(cleanPlate);
    setView("busca");
    setMode(looksLikePlate ? "placa" : "cliente");
    setTerm(looksLikePlate ? cleanPlate : prefill);
    setResults(null);
    if (prefill.trim().length >= 3) {
      void search(
        looksLikePlate ? cleanPlate : prefill,
        looksLikePlate ? "placa" : "cliente",
      );
    }
  }

  async function openVehicle(id: string, action?: DirectoryAction) {
    const request = ++openingSequence.current;
    setOpening(true);
    try {
      const data = await receptionApi.detail(id);
      if (request === openingSequence.current) {
        if (action === "edit") {
          setQuickEdit(data);
          setEditor("edit");
          return;
        }
        setSelected(data);
        setLeavingDetail(false);
        setReturnedFromDetail(false);
        setConfirmDeletion(action === "delete");
        setWarrantyItem("");
        if (action === "visit") {
          if (data.visitas.some((visit) => visit.status !== "entregue"))
            toast.info("Este veículo já tem uma entrada aberta.");
          else setEditor("visit");
        }
      }
    } catch (cause) {
      toast.error(
        cause instanceof Error
          ? cause.message
          : "Não foi possível abrir o veículo.",
      );
    } finally {
      if (request === openingSequence.current) setOpening(false);
    }
  }

  async function refresh(id = selected?.id) {
    setRemindersVersion((v) => v + 1);
    const vehicle = id ? await receptionApi.detail(id) : null;
    if (vehicle) {
      setSelected(vehicle);
      setResults(
        (current) =>
          current?.map((result) =>
            result.id === vehicle.id
              ? {
                  ...result,
                  ...vehicle,
                  ultima_visita: vehicle.visitas[0] ?? null,
                }
              : result,
          ) ?? null,
      );
    }
  }

  async function savedVehicle(id: string, registerService = false) {
    const previousPlate =
      editor === "edit" ? (quickEdit ?? selected)?.placa : undefined;
    const updated = await receptionApi.detail(id);
    setSelected(updated);
    setResults(
      (current) =>
        current?.map((result) =>
          result.id === updated.id
            ? {
                ...result,
                ...updated,
                ultima_visita: updated.visitas[0] ?? null,
              }
            : result,
        ) ?? null,
    );
    if (editor === "edit") {
      void syncVehicleEditToProgramacao(updated, previousPlate).then(() =>
        loadScheduled(),
      );
    }
    setWarrantyItem("");
    setEditor(registerService ? "visit" : null);
    if (!registerService) setPendingScheduled(null);
    toast.success("Cadastro salvo.");
  }
  async function savedQuickEdit(id: string) {
    const previousPlate = quickEdit?.placa;
    setEditor(null);
    setQuickEdit(null);
    setDirectoryVersion((version) => version + 1);
    setRemindersVersion((version) => version + 1);
    void receptionApi
      .detail(id)
      .then((updated) => syncVehicleEditToProgramacao(updated, previousPlate))
      .then(() => loadScheduled())
      .catch(() => {});
    toast.success("Cadastro salvo.");
  }

  async function savedVisit(syncAction?: "linked" | "created" | "skipped") {
    await refresh();
    await loadScheduled();
    setEditor(null);
    setPendingScheduled(null);
    setDirectoryVersion((version) => version + 1);
    if (editor === "service") {
      toast.success("Serviço realizado salvo no histórico.");
    } else if (syncAction === "linked") {
      toast.success(
        "Entrada salva e agendamento atualizado na Programação Semanal!",
      );
    } else if (syncAction === "created") {
      toast.success(
        "Entrada salva e sincronizada com a Programação Semanal!",
      );
    } else {
      toast.success("Visita registrada no histórico.");
    }
  }
  async function startFromScheduled(item: ProgramacaoItem) {
    if (checkingInId) return;
    setCheckingInId(item.id);
    try {
      let existing: VeiculoDetalhe | null = null;
      if (item.veiculo_id) {
        try {
          existing = await receptionApi.detail(item.veiculo_id);
        } catch {
          existing = null;
        }
      }
      const cleanPlate = normalizePlate(item.placa ?? "");
      if (!existing && validPlate(cleanPlate)) {
        try {
          const found = await receptionApi.search(cleanPlate, "placa");
          const exact = found.find(
            (r) =>
              r.correspondencia === "exata" || r.correspondencia === "anterior",
          );
          if (exact) {
            existing = await receptionApi.detail(exact.id);
          }
        } catch {
          existing = null;
        }
      }

      if (existing) {
        setSelected(existing);
        setLeavingDetail(false);
        setReturnedFromDetail(false);
        setConfirmDeletion(false);
        setWarrantyItem("");
        const openOs = existing.visitas.find((v) => v.status !== "entregue");
        if (openOs) {
          await programacaoApi.patch(item.id, {
            status: "na_oficina",
            veiculo_id: existing.id,
            os_id: openOs.id,
            placa: existing.placa,
          });
          await loadScheduled();
          toast.info(
            "Este veículo já tem uma OS aberta — agendamento vinculado como Na oficina.",
          );
        } else {
          setPendingScheduled(item);
          setEditor("visit");
        }
      } else {
        setPendingScheduled(item);
        setLegacySeed({
          placa: cleanPlate,
          modelo: item.veiculo.slice(0, 160),
          nome: item.cliente_nome.slice(0, 200),
          telefone: item.telefone ?? "",
        });
        setEditor("new");
      }
    } catch (cause) {
      toast.error(
        cause instanceof Error
          ? cause.message
          : "Não foi possível preparar a entrada do agendamento.",
      );
    } finally {
      setCheckingInId(null);
    }
  }

  function backToSearch() {
    setConfirmDeletion(false);
    setEditor(null);
    if (!selected || prefersReducedMotion()) {
      setLeavingDetail(false);
      setSelected(null);
      setReturnedFromDetail(true);
      setDirectoryVersion((version) => version + 1);
      setRemindersVersion((version) => version + 1);
      if (initialVehicleId)
        router.replace("/admin/dashboard/recepcao", { scroll: false });
      return;
    }
    setLeavingDetail(true);
    if (backTimer.current !== null) window.clearTimeout(backTimer.current);
    backTimer.current = window.setTimeout(() => {
      backTimer.current = null;
      setLeavingDetail(false);
      setSelected(null);
      setReturnedFromDetail(true);
      setDirectoryVersion((version) => version + 1);
      setRemindersVersion((version) => version + 1);
      if (initialVehicleId)
        router.replace("/admin/dashboard/recepcao", { scroll: false });
    }, 120);
  }

  function vehicleDeleted(id: string) {
    openingSequence.current++;
    sequence.current++;
    setSearching(false);
    setOpening(false);
    setResults(
      (current) => current?.filter((result) => result.id !== id) ?? null,
    );
    backToSearch();
  }

  const legacy =
    mode === "placa" && validPlate(term)
      ? fila
          .filter((item) => normalizePlate(item.placa) === normalizePlate(term))
          .sort((a, b) => b.created_at.localeCompare(a.created_at))[0]
      : undefined;

  return (
    <div className={styles.root}>
      {selected ? (
        <div
          key={`detail-${selected.id}`}
          className={styles.viewForward}
          data-leaving={leavingDetail ? "true" : undefined}
        >
          <VehicleDetail
            vehicle={selected}
            scheduledItems={scheduledItems}
            onEdit={() => setEditor("edit")}
            confirmDeletion={confirmDeletion}
            onVisit={(itemId) => {
              setPendingScheduled(null);
              setWarrantyItem(itemId ?? "");
              setEditor("visit");
            }}
            onStartScheduled={(item) => {
              setPendingScheduled(item);
              setWarrantyItem("");
              setEditor("visit");
            }}
            onScheduledCreated={(created) => {
              setScheduledItems((prev) => [...prev, created]);
            }}
            onService={() => setEditor("service")}
            onChanged={async () => {
              await refresh();
              await loadScheduled();
            }}
            onBack={backToSearch}
            onDeleted={() => {
              void loadScheduled();
              vehicleDeleted(selected.id);
            }}
          />
        </div>
      ) : (
        <div
          className={
            returnedFromDetail
              ? `${styles.viewWrapper} ${styles.viewBack}`
              : styles.viewWrapper
          }
        >
          <section className={styles.toolbar} aria-label="Navegação da recepção">
            <div className={styles.toolbarIdentity}>
              <span className={styles.vehicleIcon} aria-hidden="true">
                {view === "lembretes" ? (
                  <Droplets size={20} />
                ) : view === "busca" ? (
                  <Search size={20} />
                ) : (
                  <CarFront size={20} />
                )}
              </span>
              <div className={styles.toolbarTitleGroup}>
                <span className={styles.toolbarKicker}>
                  Controle da oficina
                </span>
                <h2>
                  {view === "veiculos"
                    ? "Veículos cadastrados"
                    : view === "lembretes"
                      ? "Trocas e lembretes"
                      : "Buscar cadastro ou QR"}
                </h2>
              </div>
            </div>
            <div className={styles.toolbarControls}>
              <div
                className={styles.tabs}
                role="group"
                aria-label="Áreas da recepção"
              >
                <button
                  type="button"
                  aria-pressed={view === "veiculos"}
                  onClick={() => setView("veiculos")}
                >
                  <CarFront size={15} aria-hidden="true" />
                  Veículos
                </button>
                <button
                  type="button"
                  aria-pressed={view === "lembretes"}
                  onClick={() => setView("lembretes")}
                >
                  <Droplets size={15} aria-hidden="true" />
                  Trocas e lembretes
                  {urgentReminders > 0 && (
                    <span className={styles.urgentBadge}>
                      {urgentReminders}
                    </span>
                  )}
                </button>
                <button
                  type="button"
                  aria-pressed={view === "busca"}
                  onClick={() => setView("busca")}
                >
                  <Search size={15} aria-hidden="true" />
                  Buscar / QR
                </button>
              </div>
              <Button
                className={styles.primaryCta}
                onClick={() => {
                  setPendingScheduled(null);
                  setLegacySeed(undefined);
                  setEditor("new");
                }}
              >
                <Plus size={17} /> Novo veículo
              </Button>
            </div>
          </section>
          {view === "veiculos" && upcomingArrivals.length > 0 && (
            <section
              className={styles.scheduledBanner}
              aria-label="Previstos na Programação Semanal"
            >
              <div className={styles.scheduledBannerTop}>
                <div className={styles.scheduledBannerTitle}>
                  <span className={styles.scheduledIcon} aria-hidden="true">
                    <CalendarDays size={18} />
                  </span>
                  <div>
                    <span className={styles.scheduledKicker}>
                      Sincronizado com a Programação Semanal
                      {todayArrivalsCount > 0
                        ? ` · ${todayArrivalsCount} para hoje`
                        : ""}
                    </span>
                    <h3>
                      {upcomingArrivals.length}{" "}
                      {upcomingArrivals.length === 1
                        ? "veículo previsto para dar entrada"
                        : "veículos previstos para dar entrada"}
                    </h3>
                  </div>
                </div>
                <div className={styles.scheduledBannerActions}>
                  <Link
                    href="/admin/dashboard/programacao"
                    className={styles.scheduledWeekLink}
                  >
                    Ver semana <ArrowRight size={14} />
                  </Link>
                  {upcomingArrivals.length > 2 && (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => setScheduledExpanded((v) => !v)}
                    >
                      {scheduledExpanded ? (
                        <>
                          Menos <ChevronUp size={14} />
                        </>
                      ) : (
                        <>
                          Ver todos ({upcomingArrivals.length}){" "}
                          <ChevronDown size={14} />
                        </>
                      )}
                    </Button>
                  )}
                </div>
              </div>
              <div className={styles.scheduledGrid}>
                {(scheduledExpanded
                  ? upcomingArrivals
                  : upcomingArrivals.slice(0, 2)
                ).map((item) => {
                  const isToday = item.data_prevista === today;
                  const formattedPlaca = formatStoredPlaca(item.placa);
                  const isBusy = checkingInId === item.id;
                  return (
                    <article
                      key={item.id}
                      className={styles.scheduledCard}
                      data-today={isToday}
                    >
                      <div className={styles.scheduledCardTop}>
                        <span
                          className={styles.scheduledDatePill}
                          data-today={isToday}
                        >
                          {isToday
                            ? "Hoje"
                            : formatShortDayLabel(item.data_prevista)}{" "}
                          · {formatTurnoHorario(item.turno, item.horario)}
                        </span>
                        <span className={styles.scheduledStatusPill}>
                          {PROGRAMACAO_STATUS_LABEL[item.status]}
                        </span>
                      </div>
                      <div className={styles.scheduledVehicleLine}>
                        <strong>{item.veiculo}</strong>
                        {formattedPlaca && (
                          <span className={styles.plateBadge}>
                            {formattedPlaca}
                          </span>
                        )}
                      </div>
                      <p className={styles.scheduledClientLine}>
                        <User size={12} /> {item.cliente_nome}
                      </p>
                      <p className={styles.scheduledServiceLine}>
                        {item.servico}
                      </p>
                      <Button
                        type="button"
                        size="sm"
                        disabled={Boolean(checkingInId)}
                        onClick={() => void startFromScheduled(item)}
                      >
                        {isBusy ? (
                          <Loader2 size={14} className="animate-spin" />
                        ) : (
                          <ArrowUpRight size={14} />
                        )}
                        Dar entrada
                      </Button>
                    </article>
                  );
                })}
              </div>
            </section>
          )}
          {view === "veiculos" && (
            <div key="tab-veiculos" className={styles.tabEnter}>
              <VehicleDirectory
                key={`${position.filter}-${position.page}-${directoryVersion}`}
                position={position}
                navigate={setPosition}
                open={openVehicle}
                busy={opening}
                onGoSearch={jumpToSearch}
                onNewVehicle={() => {
                  setPendingScheduled(null);
                  setLegacySeed(undefined);
                  setEditor("new");
                }}
              />
            </div>
          )}

          {view === "lembretes" && (
            <div key="tab-lembretes" className={styles.tabEnter}>
              <OilRemindersView
                key={remindersVersion}
                onOpenVehicle={(id) => void openVehicle(id)}
                onEditVehicle={(id) => void openVehicle(id, "edit")}
                busyOpening={opening}
                onStatsChange={setUrgentReminders}
              />
            </div>
          )}

          {view === "busca" && (
            <div key="tab-busca" className={styles.tabEnter}>
              <section className={styles.searchPanel}>
                <div className={styles.searchHeading}>
                  <div className={styles.vehicleIcon}>
                    <CarFront size={26} />
                  </div>
                  <div>
                    <p className={styles.eyebrow}>Recepção rápida</p>
                    <h2>Buscar cadastro ou escanear QR</h2>
                    <p>
                      Encontre um veículo pela placa, nome, telefone ou pela câmera.
                    </p>
                  </div>
                </div>
                <div className={styles.mode}>
                  <button
                    type="button"
                    aria-pressed={mode === "placa"}
                    onClick={() => {
                      setMode("placa");
                      changeTerm("");
                    }}
                  >
                    Placa
                  </button>
                  <button
                    type="button"
                    aria-pressed={mode === "cliente"}
                    onClick={() => {
                      setMode("cliente");
                      changeTerm("");
                    }}
                  >
                    Telefone ou nome
                  </button>
                </div>
                <form
                  className={styles.searchBox}
                  onSubmit={(event) => {
                    event.preventDefault();
                    if (term.trim().length >= 3) void search(term, mode);
                  }}
                >
                  <label htmlFor="reception-search" className={styles.srOnly}>
                    {mode === "placa"
                      ? "Placa do veículo"
                      : "Telefone ou nome do cliente"}
                  </label>
                  <Search size={22} aria-hidden="true" />
                  <Input
                    id="reception-search"
                    type="text"
                    inputMode={mode === "placa" ? "text" : "search"}
                    enterKeyHint="search"
                    autoCapitalize={mode === "placa" ? "characters" : "words"}
                    autoComplete="off"
                    spellCheck={false}
                    className={mode === "placa" ? styles.plateInput : ""}
                    maxLength={mode === "placa" ? 8 : 100}
                    value={term}
                    onChange={(event) => changeTerm(event.target.value)}
                    placeholder={
                      mode === "placa" ? "ABC1D23" : "Nome ou telefone com DDD"
                    }
                  />
                  {term && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label="Limpar busca"
                      onClick={() => changeTerm("")}
                    >
                      <X />
                    </Button>
                  )}
                  <Button
                    type="submit"
                    aria-label="Buscar veículo"
                    disabled={searching || term.trim().length < 3}
                  >
                    {searching ? (
                      <Loader2 className="animate-spin" />
                    ) : (
                      <ArrowUpRight />
                    )}
                    <span>Buscar</span>
                  </Button>
                </form>
                <div className={styles.captureRow}>
                  <PhotoReader
                    kind="placa"
                    onRead={(value) => {
                      sequence.current++;
                      setSearching(false);
                      setMode("placa");
                      setTerm(value);
                      setResults(null);
                    }}
                  />
                  <PhotoReader
                    kind="qr"
                    onRead={(id) => void openVehicle(id)}
                  />
                </div>
              </section>
              {searching && (
                <p className={styles.hint} role="status">
                  Buscando no cadastro…
                </p>
              )}
              {error && (
                <p className={styles.error} role="alert">
                  {error}
                </p>
              )}
              {opening && (
                <p role="status" className={styles.hint}>
                  Abrindo histórico…
                </p>
              )}
              {results && !searching && (
                <div className={styles.results} aria-live="polite">
                  {results.length === 0 ? (
                    <div className={styles.empty}>
                      <Search size={28} />
                      <h3>Cadastro não encontrado</h3>
                      <p>
                        Busque pelo telefone ou nome do cliente, ou faça o
                        cadastro rápido.
                      </p>
                      {legacy && (
                        <div className={styles.item}>
                          <strong>
                            Encontrado na fila anterior · {legacy.modelo}
                          </strong>
                          <p>
                            {legacy.cliente_nome} · {legacy.telefone}
                          </p>
                          <Button
                            variant="outline"
                            onClick={() => {
                              setLegacySeed({
                                placa: normalizePlate(legacy.placa),
                                modelo: legacy.modelo,
                                nome: legacy.cliente_nome,
                                telefone: legacy.telefone,
                              });
                              setEditor("new");
                            }}
                          >
                            Aproveitar dados anteriores
                          </Button>
                        </div>
                      )}
                      <Button
                        onClick={() => {
                          setLegacySeed(undefined);
                          setEditor("new");
                        }}
                      >
                        <Plus /> Cadastrar veículo
                      </Button>
                    </div>
                  ) : (
                    <>
                      <p className={styles.hint}>
                        {results.length === 30
                          ? "Até 30 resultados. Refine a busca para encontrar outros veículos."
                          : results.length +
                            " veículo(s) encontrado(s). Confira antes de continuar."}
                      </p>
                      <div className={styles.resultsGrid}>
                        {results.map((vehicle) => (
                          <article key={vehicle.id} className={styles.result}>
                            {vehicle.correspondencia === "parecida" &&
                              mode === "placa" && (
                                <p className={styles.alertText}>
                                  Você quis dizer {vehicle.placa}?
                                </p>
                              )}
                            {vehicle.correspondencia === "anterior" &&
                              mode === "placa" && (
                                <p className={styles.alertText}>
                                  Encontrado pela placa anterior. A placa atual
                                  é {vehicle.placa}.
                                </p>
                              )}
                            <div className={styles.sectionHeading}>
                              <div>
                                <span className={styles.plateBadge}>
                                  {vehicle.placa}
                                </span>
                                <h3 className="mt-2">
                                  {vehicle.modelo}
                                  {vehicle.cor && " · " + vehicle.cor}
                                </h3>
                              </div>
                              <CarFront size={22} className="text-primary" />
                            </div>
                            <p>
                              {vehicle.cliente?.nome || "Nome não informado"}
                              {vehicle.cliente?.telefone &&
                                " · " + vehicle.cliente.telefone}
                            </p>
                            <div className={styles.lastVisit}>
                              <Clock3 size={16} />
                              <span>
                                {vehicle.ultima_visita
                                  ? `Última visita em ${displayDate(vehicle.ultima_visita.data)} · ${kmLabel(vehicle.ultima_visita.km)}`
                                  : "Primeiro atendimento no histórico"}
                                {vehicle.ultima_visita &&
                                  vehicle.ultima_visita.itens.length > 0 && (
                                    <small>
                                      {vehicle.ultima_visita.itens
                                        .map((item) => item.descricao)
                                        .join(" · ")}
                                    </small>
                                  )}
                              </span>
                            </div>
                            <Button
                              size="sm"
                              disabled={opening}
                              onClick={() => void openVehicle(vehicle.id)}
                            >
                              Abrir veículo <ArrowUpRight size={15} />
                            </Button>
                          </article>
                        ))}
                      </div>
                    </>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {editor === "new" && (
        <VehicleEditor
          seed={legacySeed}
          plate={
            view === "busca" && mode === "placa" && validPlate(term) ? term : ""
          }
          onClose={() => {
            setEditor(null);
            setPendingScheduled(null);
          }}
          onSaved={savedVehicle}
        />
      )}
      {editor === "edit" && (quickEdit || selected) && (
        <VehicleEditor
          vehicle={quickEdit ?? selected!}
          onClose={() => {
            setEditor(null);
            setQuickEdit(null);
          }}
          onSaved={quickEdit ? savedQuickEdit : savedVehicle}
        />
      )}
      {(editor === "visit" || editor === "service") && selected && (
        <VisitEditor
          key={`${editor}-${pendingScheduled?.id ?? "none"}`}
          vehicle={selected}
          completedService={editor === "service"}
          openVisitId={
            editor === "service"
              ? selected.visitas.find((visit) => visit.status !== "entregue")
                  ?.id
              : undefined
          }
          scheduledSeed={editor === "visit" ? pendingScheduled : null}
          warrantyItem={editor === "visit" ? warrantyItem : undefined}
          onClose={() => {
            setEditor(null);
            setPendingScheduled(null);
          }}
          onSaved={savedVisit}
        />
      )}
    </div>
  );
}
