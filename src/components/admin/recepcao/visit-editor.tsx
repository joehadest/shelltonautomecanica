"use client";

import { useRef, useState } from "react";
import {
  Check,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Loader2,
  Package,
  Plus,
  Save,
  Search,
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
import { currencyToNumber } from "@/lib/masks";
import { receptionApi } from "@/lib/recepcao/client";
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
  type ServicoPronto,
} from "@/lib/recepcao/servicos";
import {
  OS_STATUS,
  type ItemOS,
  type OsStatus,
  type VeiculoDetalhe,
} from "@/lib/recepcao/types";
import type { ProgramacaoItem } from "@/lib/programacao/types";
import { formatShortDayLabel } from "@/lib/programacao/utils";
import { parseScheduledServicesToItems } from "@/lib/programacao/sync-helpers";
import {
  syncAddedItemsToProgramacao,
  syncNewVisitToProgramacao,
} from "@/lib/programacao/sync";
import styles from "./recepcao.module.css";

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

function ServicePresets({
  canAdd,
  onApply,
}: {
  canAdd: boolean;
  onApply: (preset: ServicoPronto) => void;
}) {
  const [query, setQuery] = useState("");
  const [group, setGroup] = useState("");
  const [page, setPage] = useState(0);
  const [latest, setLatest] = useState("");
  const searchInput = useRef<HTMLInputElement>(null);
  const presets = filtrarServicos(query, group);
  const first = page * PRESETS_PER_PAGE;
  const end = Math.min(first + PRESETS_PER_PAGE, presets.length);

  function updateQuery(value: string) {
    setQuery(value);
    setPage(0);
  }

  return (
    <section className={styles.presets} aria-labelledby="visit-presets-title">
      <header className={styles.presetHeader}>
        <div className={styles.presetIcon}>
          <ClipboardList size={21} aria-hidden="true" />
        </div>
        <div>
          <h4 id="visit-presets-title">Mensagens prontas</h4>
          <p>Escolha um modelo para adicionar uma descrição editável à OS.</p>
        </div>
      </header>
      <div className={styles.presetFilters}>
        <div className={styles.field}>
          <label htmlFor="visit-preset-search">Buscar modelo</label>
          <div className={styles.presetSearch}>
            <Search size={18} aria-hidden="true" />
            <Input
              ref={searchInput}
              id="visit-preset-search"
              type="search"
              value={query}
              maxLength={80}
              autoComplete="off"
              enterKeyHint="search"
              placeholder="Ex.: óleo, retentor, pastilha"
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
                <X size={17} />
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
                onClick={() => {
                  onApply(preset);
                  setLatest(preset.nome);
                }}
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
  const [date, setDate] = useState(() => workshopDay());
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
  const [remind, setRemind] = useState(false);
  const [reminderDate, setReminderDate] = useState("");
  const [reminderKm, setReminderKm] = useState("");
  const [reminderType, setReminderType] = useState("Troca de óleo");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const lastKm = Math.max(0, ...vehicle.visitas.map((visit) => visit.km ?? 0));
  const lowerKm = km !== "" && Number(km) < lastKm;
  function updateItem(id: string, patch: Partial<DraftItem>) {
    setItems((current) =>
      current.map((item) => (item.id === id ? { ...item, ...patch } : item)),
    );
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
    if (preset.lembrete && !openVisitId) {
      const next = nextMaintenance(
        date,
        km === "" ? null : Number(km),
        preset.lembrete.meses,
        preset.lembrete.km,
      );
      setRemind(true);
      setReminderType(preset.lembrete.tipo);
      setReminderDate(next.date);
      setReminderKm(next.km);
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
    if (remind && !reminderDate && !reminderKm)
      return setError("Informe a data ou quilometragem da próxima troca.");
    if (origin && !coveredItems.some((item) => item.id === origin))
      return setError("Selecione um item coberto na data da entrada.");
    setBusy(true);
    try {
      const payload = {
        id,
        veiculo_id: vehicle.id,
        data: date + "T12:00:00-03:00",
        km,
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
        lembrete: remind
          ? {
              tipo: reminderType,
              data_prevista: reminderDate,
              km_previsto: reminderKm,
            }
          : null,
      };
      let syncAction: "linked" | "created" | "skipped" = "skipped";
      if (openVisitId) {
        await receptionApi.addItems(vehicle.id, openVisitId, payload.itens);
        await syncAddedItemsToProgramacao({
          vehicle,
          osId: openVisitId,
          addedDescriptions: payload.itens.map((item) => item.descricao),
        });
      } else {
        if (origin) await receptionApi.warrantyReturn(payload, origin);
        else await receptionApi.createVisit(payload);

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
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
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
          {!completedService && (coveredItems.length > 0 || origin) && (
            <label className={styles.field}>
              Motivo da entrada
              <Select
                value={origin}
                onChange={(event) => setOrigin(event.target.value)}
              >
                <option value="">Atendimento normal</option>
                {origin && !coveredItems.some((item) => item.id === origin) && (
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
          {completedService && !openVisitId && (
            <p className={styles.hint}>
              Anote o que foi feito no carro. O registro fica vinculado a esta
              visita, mesmo se o veículo mudar de dono. Por padrão, o
              atendimento será salvo como entregue.
            </p>
          )}
          <div className={styles.visitItemsHeading}>
            <h3>
              {completedService
                ? "O que foi feito no carro?"
                : "Serviços e peças"}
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
                    <Wrench size={18} aria-hidden="true" />
                  ) : (
                    <Package size={18} aria-hidden="true" />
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
          {!openVisitId && (
            <>
              <section
                className={styles.visitCard}
                aria-labelledby="visit-details-title"
              >
                <div className={styles.visitCardHeader}>
                  <span className={styles.visitCardIcon}>
                    <CalendarDays size={18} aria-hidden="true" />
                  </span>
                  <div className={styles.visitCardTitle}>
                    <h4 id="visit-details-title">Dados da visita</h4>
                  </div>
                </div>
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
                    Quilometragem
                    <Input
                      type="number"
                      inputMode="numeric"
                      min={0}
                      max={2147483647}
                      step={1}
                      value={km}
                      onChange={(event) => {
                        setKm(event.target.value);
                        setConfirmed(false);
                      }}
                      placeholder="Ex.: 48200"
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
                        Conferi e confirmo esta quilometragem.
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
                    rows={3}
                    className={styles.visitTextarea}
                    value={notes}
                    onChange={(event) => setNotes(event.target.value)}
                    placeholder="Diagnóstico e informações do atendimento"
                  />
                </label>
              </section>
              <div className={styles.servicePrompt}>
                <label className={styles.check}>
                  <input
                    type="checkbox"
                    checked={syncToSchedule}
                    onChange={(event) =>
                      setSyncToSchedule(event.target.checked)
                    }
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
              <label className={styles.check}>
                <input
                  type="checkbox"
                  checked={remind}
                  onChange={(event) => setRemind(event.target.checked)}
                />{" "}
                Programar próxima troca ou revisão
              </label>
              {remind && (
                <div className={styles.item}>
                  <label className={styles.field}>
                    Lembrete
                    <Input
                      required
                      maxLength={200}
                      value={reminderType}
                      onChange={(event) => setReminderType(event.target.value)}
                    />
                  </label>
                  <div className={styles.twoColumns}>
                    <label className={styles.field}>
                      Data prevista
                      <Input
                        type="date"
                        value={reminderDate}
                        onChange={(event) =>
                          setReminderDate(event.target.value)
                        }
                      />
                    </label>
                    <label className={styles.field}>
                      Km previsto
                      <Input
                        type="number"
                        inputMode="numeric"
                        min={0}
                        max={2147483647}
                        value={reminderKm}
                        onChange={(event) => setReminderKm(event.target.value)}
                      />
                    </label>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    disabled={!date}
                    onClick={() => {
                      const next = nextMaintenance(
                        date,
                        km === "" ? null : Number(km),
                      );
                      setReminderDate(next.date);
                      setReminderKm(next.km);
                    }}
                  >
                    Preencher 6 meses / 10.000 km
                  </Button>
                  <p className={styles.hint}>
                    Defina os limites conforme o veículo e o produto utilizado.
                    O lembrete vence na primeira condição atingida.
                  </p>
                </div>
              )}
            </>
          )}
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
