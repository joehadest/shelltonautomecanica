"use client";

import { useRef, useState } from "react";
import {
  Check,
  CalendarDays,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Droplets,
  Loader2,
  Package,
  Plus,
  Save,
  Search,
  Sparkles,
  Trash2,
  TriangleAlert,
  Wrench,
  X,
} from "lucide-react";
import { DocumentoModal } from "../documento-modal";
import { Input } from "@/components/ui/input";
import { MaskedInput } from "@/components/ui/masked-input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import {
  currencyToNumber,
  kmToNumber,
  kmToString,
  maskKm,
  numberToKmMask,
} from "@/lib/masks";
import { receptionApi } from "@/lib/recepcao/client";
import {
  detectarTrocaPorTexto,
  getTipoTroca,
  getVariacaoPadrao,
  trocaPorPresetId,
  type TipoTroca,
  type VariacaoTroca,
} from "@/lib/recepcao/trocas";
import {
  displayDate,
  kmLabel,
  nextMaintenance,
  warrantyEnd,
  workshopDay,
} from "@/lib/recepcao/utils";
import {
  filtrarServicos,
  GRUPOS_SERVICO,
  SERVICOS_PRONTOS,
  type ServicoPronto,
} from "@/lib/recepcao/servicos";
import {
  OS_STATUS,
  type ItemOS,
  type OsStatus,
  type VeiculoDetalhe,
} from "@/lib/recepcao/types";
import { MaintenancePicker } from "./maintenance-picker";
import type { ProgramacaoItem } from "@/lib/programacao/types";
import { formatShortDayLabel } from "@/lib/programacao/utils";
import { parseScheduledServicesToItems } from "@/lib/programacao/sync-helpers";
import {
  syncAddedItemsToProgramacao,
  syncNewVisitToProgramacao,
} from "@/lib/programacao/sync";
import styles from "./recepcao.module.css";

type QueuedReminder = {
  id: string;
  tipoId: string;
  variacaoId: string | null;
  titulo: string;
  meses: number;
  intervalKm: number;
  manualDate?: string;
  manualKm?: string;
};

type DraftItem = {
  id: string;
  tipo: ItemOS["tipo"];
  descricao: string;
  valor: string;
  garantia: string;
};

const newItem = (): DraftItem => ({
  id: crypto.randomUUID(),
  tipo: "servico",
  descricao: "",
  valor: "",
  garantia: "0",
});

const PRESETS_PER_PAGE = 6;
const QUICK_PRESET_IDS = [
  "oleo-motor",
  "filtro-combustivel",
  "filtro-ar",
  "correia-dentada",
  "revisao",
];

function ServicePresets({
  canAdd,
  onApply,
}: {
  canAdd: boolean;
  onApply: (preset: ServicoPronto) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const [query, setQuery] = useState("");
  const [group, setGroup] = useState("");
  const [page, setPage] = useState(0);
  const [latest, setLatest] = useState("");
  const searchInput = useRef<HTMLInputElement>(null);

  const quickPresets = QUICK_PRESET_IDS.map((id) =>
    SERVICOS_PRONTOS.find((item) => item.id === id),
  ).filter((item): item is ServicoPronto => Boolean(item));

  const presets = filtrarServicos(query, group);
  const first = page * PRESETS_PER_PAGE;
  const end = Math.min(first + PRESETS_PER_PAGE, presets.length);

  function updateQuery(value: string) {
    setQuery(value);
    setPage(0);
  }

  function pick(preset: ServicoPronto) {
    onApply(preset);
    setLatest(preset.nome);
  }

  return (
    <section className={styles.presets} aria-labelledby="visit-presets-title">
      <div className={styles.presetTopBar}>
        <div className={styles.presetHeader}>
          <div className={styles.presetIcon}>
            <ClipboardList size={18} aria-hidden="true" />
          </div>
          <div>
            <h4 id="visit-presets-title">Modelos prontos</h4>
            <p>Adicione uma descrição editável com um toque.</p>
          </div>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          aria-expanded={expanded}
          onClick={() => setExpanded((value) => !value)}
        >
          {expanded ? "Recolher catálogo" : `Ver todos (${SERVICOS_PRONTOS.length})`}
          <ChevronDown
            className={expanded ? "rotate-180 transition-transform" : "transition-transform"}
          />
        </Button>
      </div>

      {/* 4 most frequent quick presets always accessible without clutter */}
      <div className={styles.quickPresetRow} role="group" aria-label="Atalhos frequentes">
        {quickPresets.map((preset) => (
          <button
            key={preset.id}
            type="button"
            className={styles.chip}
            disabled={!canAdd}
            onClick={() => pick(preset)}
          >
            <Plus size={14} aria-hidden="true" />
            {preset.nome}
          </button>
        ))}
      </div>

      {expanded && (
        <>
          <div className={styles.presetFilters}>
            <div className={styles.field}>
              <label htmlFor="visit-preset-search">Buscar modelo</label>
              <div className={styles.presetSearch}>
                <Search size={17} aria-hidden="true" />
                <Input
                  ref={searchInput}
                  id="visit-preset-search"
                  type="search"
                  value={query}
                  maxLength={80}
                  autoComplete="off"
                  enterKeyHint="search"
                  placeholder="Ex.: oleo, retentor, pastilha"
                  onChange={(event) => updateQuery(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key !== "Enter" || event.nativeEvent.isComposing)
                      return;
                    event.preventDefault();
                    event.currentTarget.blur();
                  }}
                />
                {query && (
                  <button
                    type="button"
                    aria-label="Limpar busca de modelos"
                    onClick={() => {
                      updateQuery("");
                      searchInput.current?.focus();
                    }}
                  >
                    <X size={16} />
                  </button>
                )}
              </div>
            </div>
            <label className={styles.field}>
              Categoria
              <Select
                value={group}
                onChange={(event) => {
                  setGroup(event.target.value);
                  setPage(0);
                }}
              >
                <option value="">Todas as categorias</option>
                {GRUPOS_SERVICO.map((category) => (
                  <option key={category}>{category}</option>
                ))}
              </Select>
            </label>
          </div>

          {presets.length > 0 ? (
            <ul className={styles.presetList} id="visit-preset-results">
              {presets.slice(first, end).map((preset) => (
                <li key={preset.id}>
                  <button
                    type="button"
                    disabled={!canAdd}
                    onClick={() => pick(preset)}
                    aria-label={`Adicionar ${preset.nome}`}
                  >
                    <span className={styles.presetName}>
                      <strong>{preset.nome}</strong>
                      <small>{preset.grupo}</small>
                    </span>
                    <span className={styles.presetAdd}>
                      <Plus size={16} aria-hidden="true" />
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className={styles.presetEmpty} id="visit-preset-results">
              Nenhum modelo encontrado. Tente outro termo ou categoria.
            </p>
          )}

          <div className={styles.presetFooter}>
            <p role="status">
              {presets.length > 0
                ? `${first + 1}–${end} de ${presets.length} ${presets.length === 1 ? "modelo" : "modelos"}`
                : "0 modelos"}
            </p>
            {presets.length > PRESETS_PER_PAGE && (
              <div
                className={styles.presetPager}
                role="group"
                aria-label="Páginas de modelos"
              >
                <button
                  type="button"
                  aria-label="Modelos anteriores"
                  aria-controls="visit-preset-results"
                  disabled={page === 0}
                  onClick={() => setPage((previous) => previous - 1)}
                >
                  <ChevronLeft size={18} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  aria-label="Próximos modelos"
                  aria-controls="visit-preset-results"
                  disabled={end === presets.length}
                  onClick={() => setPage((previous) => previous + 1)}
                >
                  <ChevronRight size={18} aria-hidden="true" />
                </button>
              </div>
            )}
          </div>
        </>
      )}

      <div className={styles.presetFeedback} role="status">
        {latest && (
          <p className={styles.presetApplied}>
            <Check size={16} aria-hidden="true" />{" "}
            <span>Modelo adicionado · {latest}</span>
          </p>
        )}
      </div>
    </section>
  );
}

export function VisitEditor({
  vehicle,
  completedService = false,
  warrantyItem = "",
  openVisitId,
  scheduledSeed,
  onClose,
  onSaved,
}: {
  vehicle: VeiculoDetalhe;
  completedService?: boolean;
  warrantyItem?: string;
  openVisitId?: string;
  scheduledSeed?: ProgramacaoItem | null;
  onClose: () => void;
  onSaved: (syncAction?: "linked" | "created" | "skipped") => Promise<void>;
}) {
  const [id] = useState(() => crypto.randomUUID());
  const [reminderRequestId] = useState(() => crypto.randomUUID());
  const openVisit = openVisitId
    ? vehicle.visitas.find((visit) => visit.id === openVisitId)
    : undefined;
  const [date, setDate] = useState(() =>
    openVisit ? workshopDay(openVisit.data) : workshopDay(),
  );
  const [origin, setOrigin] = useState(warrantyItem);
  const coveredItems = vehicle.visitas.flatMap((visit) => {
    if (
      visit.status !== "entregue" ||
      !visit.concluida_em ||
      workshopDay(visit.saida_em ?? visit.concluida_em) > date ||
      workshopDay(visit.concluida_em) > date
    )
      return [];
    return visit.itens.flatMap((item) =>
      item.id &&
      item.garantia_dias > 0 &&
      warrantyEnd(visit.concluida_em!, item.garantia_dias) >= date
        ? [
            {
              id: item.id,
              label:
                item.descricao +
                " · OS " +
                visit.id.slice(0, 8) +
                " · " +
                displayDate(visit.data),
            },
          ]
        : [],
    );
  });

  const [km, setKm] = useState("");
  const [status, setStatus] = useState<OsStatus>(
    completedService ? "entregue" : "na_oficina",
  );
  const [notes, setNotes] = useState(() =>
    !openVisitId && scheduledSeed
      ? `Agendado na Programação Semanal (${formatShortDayLabel(scheduledSeed.data_prevista)}).`
      : "",
  );
  const [items, setItems] = useState<DraftItem[]>(() => {
    if (!openVisitId && scheduledSeed?.servico) {
      return parseScheduledServicesToItems(scheduledSeed.servico).map(
        (parsed) => ({
          id: crypto.randomUUID(),
          tipo: parsed.tipo,
          descricao: parsed.descricao,
          valor: "",
          garantia: String(parsed.garantiaDias),
        }),
      );
    }
    return [newItem()];
  });
  const [syncToSchedule, setSyncToSchedule] = useState(true);
  const [confirmed, setConfirmed] = useState(false);

  // Maintenance reminders state with derived automatic calculation for ALL replacement types
  const defaultTroca = getTipoTroca("oleo-motor");
  const defaultVariacao = getVariacaoPadrao(defaultTroca);
  const [remind, setRemind] = useState(false);
  const [reminderTouched, setReminderTouched] = useState(false);
  const [selectedTipoId, setSelectedTipoId] = useState(defaultTroca.id);
  const [reminderType, setReminderType] = useState(
    defaultVariacao.tituloLembrete,
  );
  const [activeVariation, setActiveVariation] = useState<VariacaoTroca | null>(
    defaultVariacao,
  );
  const [extraReminders, setExtraReminders] = useState<QueuedReminder[]>([]);
  const [openVisitKmInput, setOpenVisitKmInput] = useState("");
  const [manualReminderOpen, setManualReminderOpen] = useState(false);
  const [manualReminderDate, setManualReminderDate] = useState("");
  const [manualReminderKm, setManualReminderKm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const lastKm = Math.max(0, ...vehicle.visitas.map((visit) => visit.km ?? 0));
  const visitKmNumber = kmToNumber(km);
  const openVisitKm =
    kmToNumber(openVisitKmInput) ??
    openVisit?.km ??
    (lastKm > 0 ? lastKm : null);
  const validEffectiveKm = openVisitId ? openVisitKm : visitKmNumber;
  const lowerKm = !openVisitId && visitKmNumber !== null && visitKmNumber < lastKm;

  const computedReminder =
    remind && activeVariation
      ? nextMaintenance(
          date,
          validEffectiveKm,
          activeVariation.meses,
          activeVariation.km,
        )
      : null;
  const reminderDate = computedReminder
    ? computedReminder.date
    : manualReminderDate;
  const reminderKm = computedReminder
    ? maskKm(computedReminder.km)
    : manualReminderKm;
  const parsedReminderKm = kmToNumber(reminderKm);

  function resolveQueued(entry: QueuedReminder) {
    if (entry.variacaoId !== null) {
      const next = nextMaintenance(
        date,
        validEffectiveKm,
        entry.meses,
        entry.intervalKm,
      );
      return {
        date: next.date,
        km: next.km,
      };
    }
    return {
      date: entry.manualDate ?? "",
      km: kmToString(entry.manualKm ?? ""),
    };
  }

  function applyMaintenanceChoice(tipo: TipoTroca, variacao: VariacaoTroca) {
    setRemind(true);
    setSelectedTipoId(tipo.id);
    setReminderType(variacao.tituloLembrete);
    setActiveVariation(variacao);
  }

  function queueCurrentAndSelect(tipo: TipoTroca, variacao: VariacaoTroca) {
    if (!remind) {
      applyMaintenanceChoice(tipo, variacao);
      return;
    }
    // Same type already selected -> just keep active
    if (selectedTipoId === tipo.id) return;
    // Already in extra list -> skip duplicate
    if (extraReminders.some((entry) => entry.tipoId === tipo.id)) return;
    // Move current active reminder into queued list and activate the new one
    setExtraReminders((current) => [
      ...current,
      {
        id: crypto.randomUUID(),
        tipoId: selectedTipoId,
        variacaoId: activeVariation?.id ?? null,
        titulo: reminderType.trim() || getTipoTroca(selectedTipoId).nome,
        meses: activeVariation?.meses ?? 6,
        intervalKm: activeVariation?.km ?? 10000,
        manualDate: activeVariation ? undefined : manualReminderDate,
        manualKm: activeVariation ? undefined : manualReminderKm,
      },
    ]);
    applyMaintenanceChoice(tipo, variacao);
  }

  function addAnotherMaintenance() {
    if (!reminderType.trim()) return;
    const currentSnapshot: QueuedReminder = {
      id: crypto.randomUUID(),
      tipoId: selectedTipoId,
      variacaoId: activeVariation?.id ?? null,
      titulo: reminderType.trim(),
      meses: activeVariation?.meses ?? 6,
      intervalKm: activeVariation?.km ?? 10000,
      manualDate: activeVariation ? undefined : manualReminderDate,
      manualKm: activeVariation ? undefined : manualReminderKm,
    };
    const nextUsedIds = new Set([
      ...extraReminders.map((e) => e.tipoId),
      selectedTipoId,
    ]);
    const nextCandidate =
      [
        "filtro-combustivel",
        "filtro-ar",
        "filtro-cabine",
        "correia-dentada",
        "oleo-motor",
        "revisao",
      ]
        .map((candidateId) => getTipoTroca(candidateId))
        .find((item) => !nextUsedIds.has(item.id)) ?? getTipoTroca("revisao");

    setExtraReminders((current) => [...current, currentSnapshot]);
    applyMaintenanceChoice(nextCandidate, getVariacaoPadrao(nextCandidate));
  }

  function updateItem(itemId: string, patch: Partial<DraftItem>) {
    setItems((current) =>
      current.map((item) => (item.id === itemId ? { ...item, ...patch } : item)),
    );
    if (patch.descricao && !reminderTouched) {
      const detected = detectarTrocaPorTexto(patch.descricao);
      if (detected && !remind) {
        applyMaintenanceChoice(detected.tipo, detected.variacao);
      }
    }
  }

  function applyPreset(preset: ServicoPronto) {
    const filled = {
      tipo: "servico" as const,
      descricao: preset.descricao,
      garantia: String(preset.garantiaDias),
    };
    setItems((current) => {
      const empty = current.find((item) => !item.descricao.trim());
      if (empty) {
        return current.map((item) =>
          item.id === empty.id ? { ...item, ...filled } : item,
        );
      }
      if (current.length >= 100) return current;
      return [...current, { ...newItem(), ...filled }];
    });
    const matched = trocaPorPresetId(preset.id);
    if (matched) {
      queueCurrentAndSelect(matched.tipo, matched.variacao);
    } else if (preset.lembrete) {
      setRemind(true);
      setReminderType(preset.lembrete.tipo);
      setActiveVariation({
        id: preset.id,
        label: preset.nome,
        meses: preset.lembrete.meses,
        km: preset.lembrete.km,
        tituloLembrete: preset.lembrete.tipo,
      });
    }
  }

  async function save(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    if (items.some((item) => !item.descricao.trim()))
      return setError(
        "Descreva o serviço realizado ou a peça utilizada em cada item.",
      );
    if (lowerKm && !confirmed)
      return setError("Confira e confirme a diferença de quilometragem.");

    const cleanVisitKm = kmToString(km);
    const cleanReminderKm = kmToString(reminderKm);
    if (remind) {
      if (!reminderType.trim())
        return setError("Informe o serviço do lembrete da próxima troca.");
      if (!reminderDate && !cleanReminderKm)
        return setError("Informe a data ou quilometragem da próxima troca.");
    }
    if (origin && !coveredItems.some((item) => item.id === origin))
      return setError("Selecione um item coberto na data da entrada.");

    setBusy(true);
    try {
      const allReminders: {
        id: string;
        tipo: string;
        data_prevista: string;
        km_previsto: string;
      }[] = [];

      if (remind) {
        for (const entry of extraReminders) {
          const resolved = resolveQueued(entry);
          if (entry.titulo.trim() && (resolved.date || resolved.km)) {
            allReminders.push({
              id: entry.id,
              tipo: entry.titulo.trim(),
              data_prevista: resolved.date,
              km_previsto: resolved.km,
            });
          }
        }
        allReminders.push({
          id: reminderRequestId,
          tipo: reminderType.trim(),
          data_prevista: reminderDate,
          km_previsto: cleanReminderKm,
        });
      }

      const primaryReminder = allReminders[0] ?? null;
      const secondaryReminders = allReminders.slice(1);

      const payload = {
        id,
        veiculo_id: vehicle.id,
        data: date + "T12:00:00-03:00",
        km: cleanVisitKm,
        status,
        observacoes: notes,
        km_confirmado: lowerKm && confirmed,
        itens: items.map((item) => ({
          id: item.id,
          tipo: item.tipo,
          descricao: item.descricao.trim(),
          valor: currencyToNumber(item.valor),
          garantia_dias: Number(item.garantia || 0),
        })),
        lembrete: primaryReminder
          ? {
              tipo: primaryReminder.tipo,
              data_prevista: primaryReminder.data_prevista,
              km_previsto: primaryReminder.km_previsto,
            }
          : null,
      };
      let syncAction: "linked" | "created" | "skipped" = "skipped";
      if (openVisitId) {
        await receptionApi.addItems(vehicle.id, openVisitId, payload.itens);
        for (const rem of allReminders) {
          await receptionApi.reminder({
            id: rem.id,
            veiculo_id: vehicle.id,
            tipo: rem.tipo,
            data_prevista: rem.data_prevista,
            km_previsto: rem.km_previsto,
          });
        }
        await syncAddedItemsToProgramacao({
          vehicle,
          osId: openVisitId,
          addedDescriptions: payload.itens.map((item) => item.descricao),
        });
      } else {
        if (origin) await receptionApi.warrantyReturn(payload, origin);
        else await receptionApi.createVisit(payload);
        for (const rem of secondaryReminders) {
          await receptionApi.reminder({
            id: rem.id,
            veiculo_id: vehicle.id,
            tipo: rem.tipo,
            data_prevista: rem.data_prevista,
            km_previsto: rem.km_previsto,
          });
        }
        const syncResult = await syncNewVisitToProgramacao({
          vehicle,
          osId: id,
          visitDate: date,
          status,
          itemDescriptions: payload.itens.map((item) => item.descricao),
          observacoes: notes,
          programacaoId: scheduledSeed?.id ?? null,
          createIfMissing: syncToSchedule,
        });
        syncAction = syncResult.action;
      }
      await onSaved(syncAction);
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Não foi possível registrar a visita.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <DocumentoModal
      eyebrow="Recepção da oficina"
      open
      wide
      compactOnShortScreens
      onClose={() => {
        if (!busy) onClose();
      }}
      title={
        openVisitId
          ? "Adicionar serviços à OS"
          : completedService
            ? "Registrar serviço realizado"
            : origin
              ? "Retorno em garantia"
              : "Registrar entrada"
      }
      description={vehicle.placa + " · " + vehicle.modelo}
      footer={(close) => (
        <>
          <Button variant="outline" onClick={close} disabled={busy}>
            Cancelar
          </Button>
          <Button type="submit" form="visit-form" disabled={busy}>
            {busy ? <Loader2 className="animate-spin" /> : <Save />}
            {openVisitId
              ? "Adicionar à OS"
              : completedService
                ? "Salvar serviço no histórico"
                : "Salvar entrada"}
          </Button>
        </>
      )}
    >
      <form id="visit-form" onSubmit={save}>
        <fieldset disabled={busy} className={styles.form}>
          {/* Step 1: Dados da visita FIRST so km & date drive oil calculations cleanly */}
          {!openVisitId && (
            <section
              className={styles.visitCard}
              aria-labelledby="visit-details-title"
            >
              <div className={styles.visitCardHeader}>
                <span className={styles.visitCardIcon}>
                  <CalendarDays size={18} aria-hidden="true" />
                </span>
                <div className={styles.visitCardTitle}>
                  <h4 id="visit-details-title">1. Dados da visita</h4>
                </div>
              </div>

              {!completedService && (coveredItems.length > 0 || origin) && (
                <label className={styles.field}>
                  Motivo da entrada
                  <Select
                    value={origin}
                    onChange={(event) => setOrigin(event.target.value)}
                  >
                    <option value="">Atendimento normal</option>
                    {origin &&
                      !coveredItems.some((item) => item.id === origin) && (
                        <option value={origin} disabled>
                          Garantia fora do prazo nesta data
                        </option>
                      )}
                    {coveredItems.map((item) => (
                      <option key={item.id} value={item.id}>
                        Garantia · {item.label}
                      </option>
                    ))}
                  </Select>
                </label>
              )}

              {completedService && (
                <p className={styles.hint}>
                  O registro fica salvo como entregue no histórico permanente do veículo.
                </p>
              )}

              <div className={styles.visitDetailsGrid}>
                <label className={styles.field}>
                  Data da visita
                  <Input
                    required
                    type="date"
                    max={workshopDay()}
                    value={date}
                    onChange={(event) => setDate(event.target.value)}
                  />
                </label>
                <label className={styles.field}>
                  Quilometragem atual
                  <MaskedInput
                    mask="km"
                    value={km}
                    onValueChange={(value) => {
                      setKm(value);
                      setConfirmed(false);
                    }}
                    placeholder="Ex.: 48.200"
                  />
                  <span>
                    {lastKm
                      ? `Último registro: ${kmLabel(lastKm)}`
                      : "Opcional"}
                  </span>
                </label>
                <label className={styles.field}>
                  Situação
                  <Select
                    value={status}
                    onChange={(event) =>
                      setStatus(event.target.value as OsStatus)
                    }
                  >
                    {Object.entries(OS_STATUS).map(([key, label]) => (
                      <option key={key} value={key}>
                        {label}
                      </option>
                    ))}
                  </Select>
                </label>
              </div>

              {lowerKm && (
                <div className={styles.warning} role="alert">
                  <TriangleAlert size={20} />
                  <div>
                    <strong>Km menor que a última visita</strong>
                    <p>
                      O histórico registra {kmLabel(lastKm)}. Confira o
                      hodômetro antes de continuar.
                    </p>
                    <label className={styles.check}>
                      <input
                        type="checkbox"
                        checked={confirmed}
                        onChange={(event) =>
                          setConfirmed(event.target.checked)
                        }
                      />{" "}
                      <span>Conferi e confirmo esta quilometragem.</span>
                    </label>
                  </div>
                </div>
              )}

              <label className={`${styles.field} ${styles.visitNotes}`}>
                <span className={styles.visitFieldCaption}>
                  <strong>Observações do atendimento</strong>
                  <small>Opcional</small>
                </span>
                <Textarea
                  maxLength={5000}
                  rows={2}
                  className={styles.visitTextarea}
                  value={notes}
                  onChange={(event) => setNotes(event.target.value)}
                  placeholder="Diagnóstico, relatos do cliente ou anotações internas"
                />
              </label>
            </section>
          )}

          {/* Step 2: Serviços e peças */}
          <div className={styles.visitItemsHeading}>
            <h3>
              {openVisitId
                ? "Serviços e peças a adicionar"
                : completedService
                  ? "2. O que foi feito no carro?"
                  : "2. Serviços e peças"}
            </h3>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={items.length >= 100}
              onClick={() => setItems((current) => [...current, newItem()])}
            >
              <Plus /> Novo item
            </Button>
          </div>

          <ServicePresets
            canAdd={
              items.length < 100 || items.some((item) => !item.descricao.trim())
            }
            onApply={applyPreset}
          />

          {items.map((item, index) => (
            <section
              key={item.id}
              className={styles.visitCard}
              aria-labelledby={`visit-item-${item.id}`}
            >
              <div className={styles.visitCardHeader}>
                <span className={styles.visitCardIcon}>
                  {item.tipo === "servico" ? (
                    <Wrench size={17} aria-hidden="true" />
                  ) : (
                    <Package size={17} aria-hidden="true" />
                  )}
                </span>
                <div className={styles.visitCardTitle}>
                  <h4 id={`visit-item-${item.id}`}>
                    {item.tipo === "servico" ? "Serviço" : "Peça ou produto"}{" "}
                    <span>· Item {index + 1}</span>
                  </h4>
                </div>
                <Button
                  type="button"
                  size="icon"
                  variant="ghost"
                  className={styles.removeVisitItem}
                  aria-label={"Remover item " + (index + 1)}
                  title="Remover item"
                  disabled={items.length === 1}
                  onClick={() =>
                    setItems((current) =>
                      current.filter((value) => value.id !== item.id),
                    )
                  }
                >
                  <Trash2 />
                </Button>
              </div>
              <label className={styles.field}>
                <span className={styles.visitFieldCaption}>
                  <strong>
                    {item.tipo === "servico"
                      ? completedService
                        ? "Serviço realizado"
                        : "Descrição do serviço"
                      : "Peça ou produto utilizado"}
                  </strong>
                  <small aria-hidden="true">{item.descricao.length}/300</small>
                </span>
                <Textarea
                  required
                  maxLength={300}
                  rows={3}
                  className={styles.visitTextarea}
                  autoCapitalize="sentences"
                  aria-label={
                    (item.tipo === "servico"
                      ? "Descrição do serviço "
                      : "Descrição da peça ") +
                    (index + 1)
                  }
                  value={item.descricao}
                  placeholder={
                    item.tipo === "servico"
                      ? "Ex.: Troca de óleo e filtro"
                      : "Ex.: Filtro de óleo"
                  }
                  onChange={(event) =>
                    updateItem(item.id, { descricao: event.target.value })
                  }
                />
              </label>
              <div className={styles.visitItemFields}>
                <label className={`${styles.field} ${styles.visitItemType}`}>
                  Tipo
                  <Select
                    value={item.tipo}
                    onChange={(event) =>
                      updateItem(item.id, {
                        tipo: event.target.value as ItemOS["tipo"],
                      })
                    }
                  >
                    <option value="servico">Serviço</option>
                    <option value="peca">Peça / produto</option>
                  </Select>
                </label>
                <label className={styles.field}>
                  Valor (R$)
                  <MaskedInput
                    mask="currency"
                    value={item.valor}
                    placeholder="0,00"
                    onValueChange={(value) =>
                      updateItem(item.id, { valor: value })
                    }
                  />
                  <span>Opcional</span>
                </label>
                <label className={styles.field}>
                  Garantia (dias)
                  <Input
                    type="number"
                    inputMode="numeric"
                    min={0}
                    max={3650}
                    value={item.garantia}
                    onChange={(event) =>
                      updateItem(item.id, { garantia: event.target.value })
                    }
                  />
                </label>
              </div>
            </section>
          ))}

          {/* Sincronização com Programação Semanal */}
          {!openVisitId && (
            <div className={styles.servicePrompt}>
              <label className={styles.check}>
                <input
                  type="checkbox"
                  checked={syncToSchedule}
                  onChange={(event) => setSyncToSchedule(event.target.checked)}
                />
                <span>
                  {scheduledSeed
                    ? `Sincronizar com o agendamento de ${formatShortDayLabel(scheduledSeed.data_prevista)} na Programação Semanal`
                    : "Sincronizar automaticamente com a Programação Semanal"}
                </span>
              </label>
              <p className={styles.hint}>
                {scheduledSeed
                  ? "Os serviços agendados já foram preenchidos acima. Ao salvar, o card na semana muda automaticamente para Na oficina."
                  : "Atualiza um agendamento existente deste carro ou cria o card na semana sem precisar anotar duas vezes."}
              </p>
            </div>
          )}

          {/* Step 3: Próximas trocas automáticas (óleo, filtros, correias, tudo) */}
          <section className={styles.visitCard} aria-label="Programação de próximas trocas">
            <label className={styles.check}>
              <input
                type="checkbox"
                checked={remind}
                onChange={(event) => {
                  const checked = event.target.checked;
                  setReminderTouched(true);
                  setRemind(checked);
                  if (checked && !activeVariation && !manualReminderDate && !manualReminderKm) {
                    applyMaintenanceChoice(defaultTroca, defaultVariacao);
                  }
                }}
              />
              <span className={styles.reminderToggleLabel}>
                <Droplets size={16} aria-hidden="true" />
                <strong>Programar próxima troca automaticamente</strong>
              </span>
            </label>

            {remind && (
              <div className={styles.form}>
                {openVisitId && openVisit?.km === null && (
                  <label className={styles.field}>
                    Quilometragem atual do veículo
                    <MaskedInput
                      mask="km"
                      value={openVisitKmInput}
                      placeholder={
                        lastKm ? `Último: ${numberToKmMask(lastKm)}` : "Ex.: 48.200"
                      }
                      onValueChange={(value) => setOpenVisitKmInput(value)}
                    />
                  </label>
                )}

                {extraReminders.length > 0 && (
                  <div className={styles.queuedList} aria-label="Trocas já incluídas nesta visita">
                    <p className={styles.queuedTitle}>
                      Trocas já incluídas ({extraReminders.length})
                    </p>
                    {extraReminders.map((entry) => {
                      const resolved = resolveQueued(entry);
                      const kmNum = kmToNumber(resolved.km);
                      return (
                        <div key={entry.id} className={styles.queuedRow}>
                          <div>
                            <strong>{entry.titulo}</strong>
                            <small>
                              {resolved.date
                                ? displayDate(resolved.date)
                                : "Por km"}
                              {kmNum !== null ? ` · ${kmLabel(kmNum)}` : ""}
                            </small>
                          </div>
                          <button
                            type="button"
                            aria-label={`Remover ${entry.titulo}`}
                            onClick={() =>
                              setExtraReminders((current) =>
                                current.filter((item) => item.id !== entry.id),
                              )
                            }
                          >
                            <X size={15} />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
                <MaintenancePicker
                  idPrefix="visit-reminder"
                  selectedTypeId={selectedTipoId}
                  selectedVariationId={activeVariation?.id ?? null}
                  onSelectType={applyMaintenanceChoice}
                  onSelectVariation={applyMaintenanceChoice}
                />

                {(reminderDate || reminderKm.trim()) && (
                  <div className={styles.autoResultCard} aria-live="polite">
                    <div className={styles.autoResultTop}>
                      <Sparkles size={15} aria-hidden="true" />
                      <span>
                        {activeVariation
                          ? "Próxima troca calculada automaticamente"
                          : "Próxima troca personalizada"}
                      </span>
                    </div>
                    <div className={styles.autoResultValues}>
                      <div>
                        <small>Data prevista</small>
                        <strong>
                          {reminderDate
                            ? displayDate(reminderDate)
                            : "Somente por km"}
                        </strong>
                      </div>
                      <div>
                        <small>Km previsto</small>
                        <strong>
                          {parsedReminderKm !== null
                            ? kmLabel(parsedReminderKm)
                            : "Informe o km do veículo"}
                        </strong>
                      </div>
                    </div>
                    <p className={styles.autoResultNote}>
                      <strong>{reminderType}</strong> ·{" "}
                      {validEffectiveKm !== null
                        ? `calculado sobre ${kmLabel(validEffectiveKm)} · vence na primeira condição atingida.`
                        : "preencha o km na visita acima para calcular também a quilometragem."}
                    </p>
                  </div>
                )}

                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={addAnotherMaintenance}
                >
                  <Plus /> Incluir outra troca nesta visita
                </Button>

                <div className={styles.manualDisclosure}>
                  <button
                    type="button"
                    className={styles.manualToggle}
                    aria-expanded={manualReminderOpen}
                    onClick={() => setManualReminderOpen((value) => !value)}
                  >
                    <span>Personalizar nome, data ou km manualmente</span>
                    <ChevronDown
                      size={16}
                      className={
                        manualReminderOpen
                          ? "rotate-180 transition-transform"
                          : "transition-transform"
                      }
                    />
                  </button>

                  {manualReminderOpen && (
                    <div className={styles.manualBody}>
                      <label className={styles.field}>
                        Nome do lembrete
                        <Input
                          required
                          maxLength={200}
                          value={reminderType}
                          onChange={(event) =>
                            setReminderType(event.target.value)
                          }
                          placeholder="Ex.: Correia dentada · 60.000 km"
                        />
                      </label>
                      <div className={styles.twoColumns}>
                        <label className={styles.field}>
                          Data prevista
                          <Input
                            type="date"
                            value={reminderDate}
                            onChange={(event) => {
                              setManualReminderDate(event.target.value);
                              setManualReminderKm(reminderKm);
                              setActiveVariation(null);
                            }}
                          />
                        </label>
                        <label className={styles.field}>
                          Km previsto
                          <MaskedInput
                            mask="km"
                            placeholder="Ex.: 58.200"
                            value={reminderKm}
                            onValueChange={(value) => {
                              setManualReminderDate(reminderDate);
                              setManualReminderKm(value);
                              setActiveVariation(null);
                            }}
                          />
                        </label>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}
          </section>

          {error && (
            <p className={styles.error} role="alert">
              {error}
            </p>
          )}
        </fieldset>
      </form>
    </DocumentoModal>
  );
}
