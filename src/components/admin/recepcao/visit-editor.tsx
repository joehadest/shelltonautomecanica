"use client";

import { useState } from "react";
import { Plus, Trash2, Save, Loader2, TriangleAlert } from "lucide-react";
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
  OS_STATUS,
  type ItemOS,
  type OsStatus,
  type VeiculoDetalhe,
} from "@/lib/recepcao/types";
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

export function VisitEditor({
  vehicle,
  completedService = false,
  warrantyItem = "",
  openVisitId,
  onClose,
  onSaved,
}: {
  vehicle: VeiculoDetalhe;
  completedService?: boolean;
  warrantyItem?: string;
  openVisitId?: string;
  onClose: () => void;
  onSaved: () => Promise<void>;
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
  const [notes, setNotes] = useState("");
  const [items, setItems] = useState<DraftItem[]>(() => [newItem()]);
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
      if (openVisitId)
        await receptionApi.addItems(vehicle.id, openVisitId, payload.itens);
      else if (origin) await receptionApi.warrantyReturn(payload, origin);
      else await receptionApi.createVisit(payload);
      await onSaved();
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
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={busy}>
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
      }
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
          <div className={styles.sectionHeading}>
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
              <Plus /> Adicionar item
            </Button>
          </div>
          {items.map((item, index) => (
            <div key={item.id} className={styles.item}>
              <div className={styles.sectionHeading}>
                <strong>Item {index + 1}</strong>
                <Button
                  type="button"
                  size="icon"
                  variant="ghost"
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
                {item.tipo === "servico"
                  ? completedService
                    ? "Serviço realizado"
                    : "Descrição do serviço"
                  : "Peça / produto utilizado"}
                <Textarea
                  required
                  maxLength={300}
                  rows={3}
                  autoCapitalize="sentences"
                  aria-label={
                    (item.tipo === "servico"
                      ? "Descrição do serviço "
                      : "Descrição da peça ") +
                    (index + 1)
                  }
                  value={item.descricao}
                  placeholder="Ex.: Troca de óleo e filtro"
                  onChange={(event) =>
                    updateItem(item.id, { descricao: event.target.value })
                  }
                />
              </label>
              <div className={styles.itemGrid}>
                <label className={styles.field}>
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
                  Valor (R$) <span>opcional · em branco = R$ 0,00</span>
                  <MaskedInput
                    mask="currency"
                    value={item.valor}
                    placeholder="0,00"
                    onValueChange={(value) =>
                      updateItem(item.id, { valor: value })
                    }
                  />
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
            </div>
          ))}
          {!openVisitId && (
            <>
              <div className={styles.twoColumns}>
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
                  Quilometragem{" "}
                  <span>opcional · última {kmLabel(lastKm || null)}</span>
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
                        onChange={(event) => setConfirmed(event.target.checked)}
                      />{" "}
                      Conferi e confirmo esta quilometragem.
                    </label>
                  </div>
                </div>
              )}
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
              <label className={styles.field}>
                Observações do atendimento <span>opcional</span>
                <Textarea
                  maxLength={5000}
                  value={notes}
                  onChange={(event) => setNotes(event.target.value)}
                  placeholder="Diagnóstico e informações do atendimento"
                />
              </label>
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
