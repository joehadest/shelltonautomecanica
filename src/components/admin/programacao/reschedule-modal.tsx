"use client";

import { useState } from "react";
import { toast } from "sonner";
import { CalendarClock } from "lucide-react";
import { DocumentoModal } from "@/components/admin/documento-modal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { MaskedInput } from "@/components/ui/masked-input";
import {
  PROGRAMACAO_TURNO_OPTIONS,
  type ProgramacaoItem,
  type ProgramacaoTurno,
} from "@/lib/programacao/types";
import {
  addDays,
  formatShortDayLabel,
  getWeekDays,
  isValidIsoDate,
  isValidTimeHHMM,
  startOfWeekMonday,
  todayIso,
} from "@/lib/programacao/utils";
import styles from "./programacao.module.css";

interface RescheduleModalProps {
  item: ProgramacaoItem | null;
  onClose: () => void;
  onConfirm: (
    id: string,
    patch: {
      data_prevista: string;
      turno: ProgramacaoTurno;
      horario: string | null;
    },
  ) => Promise<void>;
}

export function RescheduleModal({
  item,
  onClose,
  onConfirm,
}: RescheduleModalProps) {
  const [date, setDate] = useState(item?.data_prevista ?? todayIso());
  const [turno, setTurno] = useState<ProgramacaoTurno>(item?.turno ?? "manha");
  const [horario, setHorario] = useState(item?.horario ?? "");
  const [saving, setSaving] = useState(false);

  if (!item) return null;

  const today = todayIso();
  const thisMonday = startOfWeekMonday(today);
  const nextMonday = addDays(thisMonday, 7);
  const thisWeekDays = getWeekDays(thisMonday, today).filter(
    (d) => d.iso >= today,
  );
  const nextWeekDays = getWeekDays(nextMonday, today);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!item) return;
    if (!isValidIsoDate(date)) {
      toast.error("Escolha uma nova data válida.");
      return;
    }
    if (turno === "horario" && !horario.trim()) {
      toast.error("Informe o horário específico (ex.: 09:00).");
      return;
    }
    if (horario.trim() && !isValidTimeHHMM(horario)) {
      toast.error("Horário inválido. Use HH:MM.");
      return;
    }

    setSaving(true);
    try {
      await onConfirm(item.id, {
        data_prevista: date,
        turno,
        horario: turno === "horario" ? horario.trim() : null,
      });
      onClose();
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Erro ao remarcar agendamento.",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <DocumentoModal
      open
      onClose={onClose}
      eyebrow="Remarcar entrada"
      title="Mover carro para outra data"
      description="Escolha rapidamente um novo dia ou ajuste o turno."
      footer={(close) => (
        <>
          <Button
            type="button"
            variant="outline"
            onClick={close}
            disabled={saving}
          >
            Cancelar
          </Button>
          <Button type="submit" form="reschedule-form" disabled={saving}>
            <CalendarClock size={16} />
            {saving ? "Movendo..." : "Confirmar remarcação"}
          </Button>
        </>
      )}
    >
      <form
        id="reschedule-form"
        className={styles.modalForm}
        onSubmit={handleSubmit}
      >
        <div className={styles.rescheduleSummary}>
          <strong>
            {item.veiculo}
            {item.placa ? ` · ${item.placa}` : ""}
          </strong>
          <small>
            {item.cliente_nome} · Marcado atualmente em{" "}
            {formatShortDayLabel(item.data_prevista)}
          </small>
        </div>

        {thisWeekDays.length > 0 && (
          <div className={styles.rescheduleGroup}>
            <p className={styles.rescheduleGroupTitle}>Esta semana</p>
            <div className={styles.rescheduleChips}>
              {thisWeekDays.map((day) => (
                <button
                  key={day.iso}
                  type="button"
                  className={styles.quickChip}
                  aria-pressed={date === day.iso}
                  onClick={() => setDate(day.iso)}
                >
                  {day.isToday ? `Hoje (${day.dayMonth})` : `${day.weekdayShort}, ${day.dayMonth}`}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className={styles.rescheduleGroup}>
          <p className={styles.rescheduleGroupTitle}>Próxima semana</p>
          <div className={styles.rescheduleChips}>
            {nextWeekDays.map((day) => (
              <button
                key={day.iso}
                type="button"
                className={styles.quickChip}
                aria-pressed={date === day.iso}
                onClick={() => setDate(day.iso)}
              >
                {day.weekdayShort}, {day.dayMonth}
              </button>
            ))}
          </div>
        </div>

        <div className={styles.field}>
          <Label htmlFor="reschedule-date">Ou escolha outra data</Label>
          <Input
            id="reschedule-date"
            data-autofocus
            type="date"
            required
            value={date}
            onChange={(event) => setDate(event.target.value)}
          />
        </div>

        <div className={styles.field}>
          <Label>Turno / horário</Label>
          <div className={styles.quickDateChips}>
            {PROGRAMACAO_TURNO_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                className={styles.quickChip}
                aria-pressed={turno === opt.value}
                onClick={() => setTurno(opt.value)}
              >
                {opt.label}
              </button>
            ))}
          </div>
          {turno === "horario" && (
            <div className="mt-1 max-w-[180px]">
              <MaskedInput
                mask="time"
                placeholder="Ex.: 09:00"
                value={horario}
                onValueChange={setHorario}
              />
            </div>
          )}
        </div>
      </form>
    </DocumentoModal>
  );
}
