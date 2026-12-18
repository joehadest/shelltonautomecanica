"use client";

import { useState } from "react";
import {
  BellPlus,
  ChevronDown,
  Gauge,
  Loader2,
  Save,
  Sparkles,
  TriangleAlert,
} from "lucide-react";
import { DocumentoModal } from "../documento-modal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { MaskedInput } from "@/components/ui/masked-input";
import {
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
  type TipoTroca,
  type VariacaoTroca,
} from "@/lib/recepcao/trocas";
import type { Lembrete } from "@/lib/recepcao/types";
import {
  displayDate,
  kmLabel,
  nextMaintenance,
  workshopDay,
} from "@/lib/recepcao/utils";
import { MaintenancePicker } from "./maintenance-picker";
import styles from "./recepcao.module.css";

export function ReminderEditorModal({
  vehicle,
  lastKm,
  reminder,
  onClose,
  onSaved,
}: {
  vehicle: { id: string; placa: string; modelo: string };
  lastKm: number | null;
  reminder?: Lembrete;
  onClose: () => void;
  onSaved: () => Promise<void>;
}) {
  const editing = Boolean(reminder);
  const today = workshopDay();
  const [requestId] = useState(() => reminder?.id ?? crypto.randomUUID());

  const detected = reminder ? detectarTrocaPorTexto(reminder.tipo) : null;
  const defaultType = detected?.tipo ?? getTipoTroca("oleo-motor");
  const defaultVar = detected?.variacao ?? getVariacaoPadrao(defaultType);

  const [selectedTypeId, setSelectedTypeId] = useState(defaultType.id);
  const [type, setType] = useState(reminder?.tipo ?? defaultVar.tituloLembrete);
  const [currentKm, setCurrentKm] = useState(() => numberToKmMask(lastKm));
  const [activeVariation, setActiveVariation] = useState<VariacaoTroca | null>(
    editing ? null : defaultVar,
  );
  const [manualOpen, setManualOpen] = useState(false);
  const [manualDate, setManualDate] = useState(reminder?.data_prevista ?? "");
  const [manualKm, setManualKm] = useState(() =>
    numberToKmMask(reminder?.km_previsto),
  );
  const [reopen, setReopen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const validCurrentKm = kmToNumber(currentKm);
  const calculated = activeVariation
    ? nextMaintenance(
        today,
        validCurrentKm,
        activeVariation.meses,
        activeVariation.km,
      )
    : null;
  const date = calculated ? calculated.date : manualDate;
  const targetKm = calculated ? maskKm(calculated.km) : manualKm;

  const parsedTargetKm = kmToNumber(targetKm);
  const pastDateWarning = Boolean(date && date < today);
  const lowerKmWarning =
    parsedTargetKm !== null &&
    validCurrentKm !== null &&
    parsedTargetKm <= validCurrentKm;

  function applySelection(tipo: TipoTroca, variacao: VariacaoTroca) {
    setSelectedTypeId(tipo.id);
    setType(variacao.tituloLembrete);
    setActiveVariation(variacao);
  }

  async function save(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    const cleanType = type.trim();
    if (!cleanType) {
      return setError("Informe o serviço do lembrete.");
    }
    const cleanTargetKm = kmToString(targetKm);
    if (!date && !cleanTargetKm) {
      return setError(
        "Escolha a variação da troca ou informe a data/km manualmente.",
      );
    }
    setBusy(true);
    try {
      const payload: Record<string, unknown> = {
        id: requestId,
        veiculo_id: vehicle.id,
        tipo: cleanType,
        data_prevista: date,
        km_previsto: cleanTargetKm,
      };
      if (editing) {
        if (reminder?.enviado && reopen) payload.enviado = false;
        await receptionApi.updateReminder(payload);
      } else {
        await receptionApi.reminder(payload);
      }
      await onSaved();
      onClose();
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Não foi possível salvar.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <DocumentoModal
      eyebrow="Trocas e revisões"
      open
      compactOnShortScreens
      onClose={() => {
        if (!busy) onClose();
      }}
      title={editing ? "Editar lembrete de troca" : "Programar troca / revisão"}
      description={`${vehicle.placa} · ${vehicle.modelo}`}
      footer={(close) => (
        <>
          <Button
            type="button"
            variant="outline"
            onClick={close}
            disabled={busy}
          >
            Cancelar
          </Button>
          <Button type="submit" form="reminder-form" disabled={busy}>
            {busy ? (
              <Loader2 className="animate-spin" />
            ) : editing ? (
              <Save />
            ) : (
              <BellPlus />
            )}
            {editing ? "Salvar alterações" : "Salvar lembrete"}
          </Button>
        </>
      )}
    >
      <form id="reminder-form" onSubmit={save}>
        <fieldset disabled={busy} className={styles.form}>
          {/* 1. Km atual do veículo */}
          <label className={styles.field}>
            <span className={styles.fieldTitleWithIcon}>
              <Gauge size={15} aria-hidden="true" />
              Quilometragem atual do veículo
            </span>
            <MaskedInput
              mask="km"
              value={currentKm}
              placeholder="Ex.: 48.200"
              onValueChange={(value) => {
                setCurrentKm(value);
                if (!activeVariation) {
                  const tipo = getTipoTroca(selectedTypeId);
                  setActiveVariation(getVariacaoPadrao(tipo));
                }
              }}
            />
            <span>
              {lastKm !== null
                ? `Último km registrado: ${kmLabel(lastKm)}. A próxima troca é calculada automaticamente.`
                : "Informe o km atual para calcular a quilometragem da próxima troca automaticamente."}
            </span>
          </label>

          {/* 2. Seletor completo de trocas e variações */}
          <MaintenancePicker
            idPrefix="reminder-modal"
            selectedTypeId={selectedTypeId}
            selectedVariationId={activeVariation?.id ?? null}
            onSelectType={applySelection}
            onSelectVariation={applySelection}
          />

          {/* 3. Resultado calculado automaticamente */}
          {(date || targetKm.trim()) && (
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
                    {date ? displayDate(date) : "Somente por km"}
                  </strong>
                </div>
                <div>
                  <small>Km previsto</small>
                  <strong>
                    {parsedTargetKm !== null
                      ? kmLabel(parsedTargetKm)
                      : "Informe o km acima"}
                  </strong>
                </div>
              </div>
              <p className={styles.autoResultNote}>
                Serviço: <strong>{type}</strong> · vence na primeira condição
                atingida.
              </p>
            </div>
          )}

          {(pastDateWarning || lowerKmWarning) && (
            <div className={styles.warning} role="status">
              <TriangleAlert size={18} aria-hidden="true" />
              <div>
                <strong>Atenção ao prazo</strong>
                <p>
                  {pastDateWarning &&
                    "A data prevista já passou — o lembrete entrará imediatamente como vencido. "}
                  {lowerKmWarning &&
                    "O km previsto é igual ou menor que o km atual informado."}
                </p>
              </div>
            </div>
          )}

          {/* Ajuste manual recolhido por padrão */}
          <div className={styles.manualDisclosure}>
            <button
              type="button"
              className={styles.manualToggle}
              aria-expanded={manualOpen}
              onClick={() => setManualOpen((value) => !value)}
            >
              <span>Personalizar nome, data ou km manualmente</span>
              <ChevronDown
                size={16}
                className={
                  manualOpen
                    ? "rotate-180 transition-transform"
                    : "transition-transform"
                }
              />
            </button>

            {manualOpen && (
              <div className={styles.manualBody}>
                <label className={styles.field}>
                  Nome do lembrete
                  <Input
                    required
                    maxLength={200}
                    value={type}
                    onChange={(event) => setType(event.target.value)}
                    placeholder="Ex.: Correia dentada · 60.000 km"
                  />
                </label>

                <div className={styles.twoColumns}>
                  <label className={styles.field}>
                    Data prevista
                    <Input
                      type="date"
                      value={date}
                      onChange={(event) => {
                        setManualDate(event.target.value);
                        setManualKm(targetKm);
                        setActiveVariation(null);
                      }}
                    />
                  </label>
                  <label className={styles.field}>
                    Km previsto
                    <MaskedInput
                      mask="km"
                      placeholder="Ex.: 58.200"
                      value={targetKm}
                      onValueChange={(value) => {
                        setManualDate(date);
                        setManualKm(value);
                        setActiveVariation(null);
                      }}
                    />
                  </label>
                </div>
              </div>
            )}
          </div>

          {editing && reminder?.enviado && (
            <label className={styles.check}>
              <input
                type="checkbox"
                checked={reopen}
                onChange={(event) => setReopen(event.target.checked)}
              />
              <span>Reabrir lembrete como pendente para novo aviso</span>
            </label>
          )}

          {error && (
            <p role="alert" className={styles.error}>
              {error}
            </p>
          )}
        </fieldset>
      </form>
    </DocumentoModal>
  );
}
