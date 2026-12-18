"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Search,
  CarFront,
  Plus,
  ArrowUpRight,
  Clock3,
  Loader2,
  Droplets,
  X,
} from "lucide-react";
import { useDB } from "@/lib/store";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { receptionApi } from "@/lib/recepcao/client";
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
  const sequence = useRef(0);
  const openingSequence = useRef(0);
  const lastSignal = useRef(openNewSignal);

  useEffect(() => {
    void receptionApi.cleanupDeletedVehicleFiles().catch(() => {});
  }, []);

  // Load initial urgent oil/maintenance reminders badge count quietly
  useEffect(() => {
    let active = true;
    receptionApi
      .panel()
      .then((panel) => {
        if (!active) return;
        const today = workshopDay();
        const urgent = panel.lembretes.filter((item) => {
          const state = reminderSummary(item, item.ultimo_km, today).state;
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
      setLegacySeed(undefined);
      setEditor("new");
    }
  }, [openNewSignal]);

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
    await refresh(id);
    setWarrantyItem("");
    setEditor(registerService ? "visit" : null);
    toast.success("Cadastro salvo.");
  }

  async function savedQuickEdit() {
    setEditor(null);
    setQuickEdit(null);
    setDirectoryVersion((version) => version + 1);
    setRemindersVersion((version) => version + 1);
    toast.success("Cadastro salvo.");
  }

  async function savedVisit() {
    await refresh();
    setEditor(null);
    toast.success(
      editor === "service"
        ? "Serviço realizado salvo no histórico."
        : "Visita registrada no histórico.",
    );
  }

  function backToSearch() {
    setConfirmDeletion(false);
    setEditor(null);
    setSelected(null);
    setDirectoryVersion((version) => version + 1);
    setRemindersVersion((version) => version + 1);
    if (initialVehicleId)
      router.replace("/admin/dashboard/recepcao", { scroll: false });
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
        <VehicleDetail
          vehicle={selected}
          onEdit={() => setEditor("edit")}
          confirmDeletion={confirmDeletion}
          onVisit={(itemId) => {
            setWarrantyItem(itemId ?? "");
            setEditor("visit");
          }}
          onService={() => setEditor("service")}
          onChanged={refresh}
          onBack={backToSearch}
          onDeleted={() => vehicleDeleted(selected.id)}
        />
      ) : (
        <>
          <div className={styles.toolbar}>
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
                <CarFront size={16} aria-hidden="true" />
                Veículos
              </button>
              <button
                type="button"
                aria-pressed={view === "lembretes"}
                onClick={() => setView("lembretes")}
              >
                <Droplets size={16} aria-hidden="true" />
                Trocas e lembretes
                {urgentReminders > 0 && (
                  <span className={styles.urgentBadge}>{urgentReminders}</span>
                )}
              </button>
              <button
                type="button"
                aria-pressed={view === "busca"}
                onClick={() => setView("busca")}
              >
                <Search size={16} aria-hidden="true" />
                Buscar / QR
              </button>
            </div>
            <Button
              onClick={() => {
                setLegacySeed(undefined);
                setEditor("new");
              }}
            >
              <Plus /> Novo veículo
            </Button>
          </div>

          {view === "veiculos" && (
            <VehicleDirectory
              key={`${position.filter}-${position.page}-${directoryVersion}`}
              position={position}
              navigate={setPosition}
              open={openVehicle}
              busy={opening}
              onGoSearch={jumpToSearch}
              onNewVehicle={() => {
                setLegacySeed(undefined);
                setEditor("new");
              }}
            />
          )}

          {view === "lembretes" && (
            <OilRemindersView
              key={remindersVersion}
              onOpenVehicle={(id) => void openVehicle(id)}
              onEditVehicle={(id) => void openVehicle(id, "edit")}
              busyOpening={opening}
              onStatsChange={setUrgentReminders}
            />
          )}

          {view === "busca" && (
            <>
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
                                Encontrado pela placa anterior. A placa atual é{" "}
                                {vehicle.placa}.
                              </p>
                            )}
                          <div className={styles.sectionHeading}>
                            <div>
                              <span className={styles.plateBadge}>
                                {vehicle.placa}
                              </span>
                              <h3>
                                {vehicle.modelo}
                                {vehicle.cor && " · " + vehicle.cor}
                              </h3>
                            </div>
                            <CarFront size={24} className="text-primary" />
                          </div>
                          <p>
                            {vehicle.cliente?.nome || "Nome não informado"}
                            {vehicle.cliente?.telefone &&
                              " · " + vehicle.cliente.telefone}
                          </p>
                          <div className={styles.lastVisit}>
                            <Clock3 size={17} />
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
                            disabled={opening}
                            onClick={() => void openVehicle(vehicle.id)}
                          >
                            Abrir veículo <ArrowUpRight />
                          </Button>
                        </article>
                      ))}
                    </>
                  )}
                </div>
              )}
            </>
          )}
        </>
      )}

      {editor === "new" && (
        <VehicleEditor
          seed={legacySeed}
          plate={
            view === "busca" && mode === "placa" && validPlate(term) ? term : ""
          }
          onClose={() => setEditor(null)}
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
          key={editor}
          vehicle={selected}
          completedService={editor === "service"}
          openVisitId={
            editor === "service"
              ? selected.visitas.find((visit) => visit.status !== "entregue")
                  ?.id
              : undefined
          }
          warrantyItem={editor === "visit" ? warrantyItem : undefined}
          onClose={() => setEditor(null)}
          onSaved={savedVisit}
        />
      )}
    </div>
  );
}
