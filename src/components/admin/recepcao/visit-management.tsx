"use client";

import { useId, useState, type FormEvent } from "react";
import { Loader2, Pencil, Save, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { MaskedInput } from "@/components/ui/masked-input";
import { Textarea } from "@/components/ui/textarea";
import { kmToString, numberToKmMask } from "@/lib/masks";
import { receptionApi, ReceptionSetupError } from "@/lib/recepcao/client";
import type { Visita } from "@/lib/recepcao/types";
import { displayDate, workshopDay } from "@/lib/recepcao/utils";
import { DocumentoModal } from "../documento-modal";
import styles from "./recepcao.module.css";

export function VisitManagement({
  visit,
  disabled,
  onChanged,
}: {
  visit: Visita;
  disabled: boolean;
  onChanged: () => Promise<void>;
}) {
  const [mode, setMode] = useState<"edit" | "delete" | null>(null);
  return (
    <>
      <div
        className={styles.visitManagement}
        role="group"
        aria-label="Gerenciar entrada"
      >
        <Button
          variant="outline"
          size="sm"
          disabled={disabled}
          onClick={() => setMode("edit")}
        >
          <Pencil /> Editar entrada
        </Button>
        <Button
          variant="outline"
          size="sm"
          disabled={disabled}
          onClick={() => setMode("delete")}
        >
          <Trash2 /> Excluir entrada
        </Button>
      </div>
      {mode && (
        <VisitManagementDialog
          visit={visit}
          deleting={mode === "delete"}
          onClose={() => setMode(null)}
          onChanged={onChanged}
        />
      )}
    </>
  );
}

export function VisitManagementDialog({
  visit,
  deleting,
  onClose,
  onChanged,
}: {
  visit: Visita;
  deleting: boolean;
  onClose: () => void;
  onChanged: () => Promise<void>;
}) {
  const formId = useId();
  const [original] = useState(visit);
  const originalEntry = workshopDay(original.data);
  const originalKm = numberToKmMask(original.km);
  const [entry, setEntry] = useState(originalEntry);
  const [exit, setExit] = useState(() =>
    original.saida_em ? workshopDay(original.saida_em) : "",
  );
  const [km, setKm] = useState(originalKm);
  const [notes, setNotes] = useState(original.observacoes ?? "");
  const [confirmKm, setConfirmKm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const today = workshopDay();
  const delivered = original.status === "entregue";

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setError("");
    setBusy(true);
    try {
      let message = "Entrada atualizada.";
      if (deleting) {
        const deleted = await receptionApi.deleteVisit(original);
        message = deleted
          ? "Entrada excluída do histórico."
          : "A entrada já foi removida.";
      } else {
        await receptionApi.editVisit(original, {
          entrada: entry,
          saida: exit,
          km: kmToString(km),
          observacoes: notes,
          kmConfirmado: confirmKm,
        });
      }
      toast.success(message);
      onClose();
      try {
        await onChanged();
      } catch {
        toast.error("Reabra o histórico para ver a alteração.");
      }
    } catch (failure) {
      setError(
        failure instanceof ReceptionSetupError
          ? "A gestão de entradas precisa ser ativada no Supabase."
          : failure instanceof Error
            ? failure.message
            : "Não foi possível alterar a entrada.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <DocumentoModal
      open
      compactOnShortScreens
      eyebrow="Histórico do veículo"
      title={deleting ? "Excluir entrada?" : "Editar entrada"}
      description={`OS ${original.id.slice(0, 8).toUpperCase()} · ${displayDate(originalEntry)}`}
      onClose={() => {
        if (!busy) onClose();
      }}
      footer={(close) => (
        <>
          <Button
            variant="outline"
            data-autofocus
            disabled={busy}
            onClick={close}
          >
            Cancelar
          </Button>
          <Button
            type="submit"
            form={formId}
            variant={deleting ? "destructive" : "default"}
            disabled={busy}
          >
            {busy ? (
              <Loader2 className="animate-spin" />
            ) : deleting ? (
              <Trash2 />
            ) : (
              <Save />
            )}
            {deleting ? "Excluir entrada" : "Salvar alterações"}
          </Button>
        </>
      )}
    >
      <form id={formId} onSubmit={save}>
        <fieldset className={styles.form} disabled={busy}>
          {deleting ? (
            <p className={styles.hint}>
              Esta ordem de serviço, seus itens e seus lembretes serão excluídos
              permanentemente. O veículo, as outras entradas e as fotos e
              documentos ficarão no cadastro.
            </p>
          ) : (
            <>
              <div className={styles.twoColumns}>
                <label className={styles.field}>
                  Data de entrada
                  <Input
                    type="date"
                    required
                    value={entry}
                    max={today}
                    readOnly={Boolean(original.garantia_origem)}
                    onChange={(event) => {
                      setEntry(event.target.value);
                      setConfirmKm(false);
                    }}
                  />
                  {original.garantia_origem && (
                    <span>Retorno vinculado à garantia original.</span>
                  )}
                </label>
                {delivered && (
                  <label className={styles.field}>
                    Data de saída
                    <Input
                      type="date"
                      value={exit}
                      min={entry}
                      max={today}
                      onChange={(event) => setExit(event.target.value)}
                    />
                  </label>
                )}
                <label className={styles.field}>
                  Quilometragem
                  <MaskedInput
                    mask="km"
                    value={km}
                    placeholder="Ex.: 48.200"
                    onValueChange={(value) => {
                      setKm(value);
                      setConfirmKm(false);
                    }}
                  />
                </label>
              </div>
              {km !== "" && (entry !== originalEntry || km !== originalKm) && (
                <label className={styles.check}>
                  <input
                    type="checkbox"
                    checked={confirmKm}
                    onChange={(event) => setConfirmKm(event.target.checked)}
                  />
                  Conferi o hodômetro caso o km seja menor que o de uma entrada
                  anterior.
                </label>
              )}
              <label className={styles.field}>
                Observações da entrada
                <Textarea
                  rows={4}
                  maxLength={5000}
                  value={notes}
                  onChange={(event) => setNotes(event.target.value)}
                />
              </label>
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
