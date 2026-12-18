"use client";

import { useState } from "react";
import { ArrowUpRight, CarFront, Loader2 } from "lucide-react";
import { DocumentoModal } from "@/components/admin/documento-modal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { MaskedInput } from "@/components/ui/masked-input";
import { normalizePlate, validPlate } from "@/lib/recepcao/utils";
import type { ProgramacaoItem } from "@/lib/programacao/types";
import { formatShortDayLabel, formatStoredPlaca } from "@/lib/programacao/utils";
import styles from "./programacao.module.css";

interface CheckInModalProps {
  item: ProgramacaoItem;
  onClose: () => void;
  onConfirmReception: (input: { placa: string; km: string }) => Promise<void>;
  onMarkOnlyInShop: () => Promise<void>;
}

/**
 * Modal rápido aberto apenas quando um carro da Programação Semanal chega à oficina
 * mas ainda não tem placa válida cadastrada para criar a OS automática na Recepção.
 */
export function CheckInModal({
  item,
  onClose,
  onConfirmReception,
  onMarkOnlyInShop,
}: CheckInModalProps) {
  const [placa, setPlaca] = useState(formatStoredPlaca(item.placa));
  const [km, setKm] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    const clean = normalizePlate(placa);
    if (!validPlate(clean)) {
      setError("Informe uma placa brasileira válida (ABC1234 ou ABC1D23).");
      return;
    }
    setSaving(true);
    try {
      await onConfirmReception({ placa: clean, km: km.trim() });
      onClose();
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Não foi possível abrir a entrada na Recepção.",
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleSkipReception() {
    setSaving(true);
    setError("");
    try {
      await onMarkOnlyInShop();
      onClose();
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Não foi possível atualizar o status.",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <DocumentoModal
      open
      onClose={() => {
        if (!saving) onClose();
      }}
      eyebrow="Recepção sincronizada"
      title="Dar entrada na Recepção"
      description="Informe apenas a placa para abrir a OS automaticamente com os serviços já agendados."
      footer={(close) => (
        <>
          <Button
            type="button"
            variant="ghost"
            disabled={saving}
            onClick={() => void handleSkipReception()}
          >
            Só marcar Na oficina
          </Button>
          <Button
            type="button"
            variant="outline"
            disabled={saving}
            onClick={close}
          >
            Cancelar
          </Button>
          <Button type="submit" form="checkin-reception-form" disabled={saving}>
            {saving ? (
              <Loader2 size={15} className="animate-spin" />
            ) : (
              <ArrowUpRight size={15} />
            )}
            {saving ? "Abrindo OS..." : "Abrir entrada na Recepção"}
          </Button>
        </>
      )}
    >
      <form
        id="checkin-reception-form"
        className={styles.modalForm}
        onSubmit={handleSubmit}
      >
        <div className={styles.rescheduleSummary}>
          <strong className="flex items-center gap-2">
            <CarFront size={15} />
            {item.veiculo}
          </strong>
          <small>
            {item.cliente_nome} · Agendado para{" "}
            {formatShortDayLabel(item.data_prevista)}
          </small>
          <p className={styles.checkinServicePreview}>{item.servico}</p>
        </div>

        <div className={styles.formRowTwo}>
          <div className={styles.field}>
            <Label htmlFor="checkin-placa">Placa do veículo *</Label>
            <MaskedInput
              id="checkin-placa"
              data-autofocus
              mask="placa"
              required
              placeholder="ABC-1234 ou ABC1D23"
              value={placa}
              onValueChange={setPlaca}
            />
          </div>

          <div className={styles.field}>
            <Label htmlFor="checkin-km">
              Quilometragem{" "}
              <span className={styles.optionalHint}>(opcional)</span>
            </Label>
            <Input
              id="checkin-km"
              type="number"
              inputMode="numeric"
              min={0}
              max={2147483647}
              placeholder="Ex.: 54200"
              value={km}
              onChange={(event) => setKm(event.target.value)}
            />
          </div>
        </div>

        {error && (
          <p role="alert" className={styles.checkinError}>
            {error}
          </p>
        )}
      </form>
    </DocumentoModal>
  );
}
