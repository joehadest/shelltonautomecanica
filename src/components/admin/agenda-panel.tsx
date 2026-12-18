"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  Save,
  Car,
  Clock,
  CalendarDays,
  RotateCcw,
  CalendarClock,
  Loader2,
  AlertTriangle,
} from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { useDB, useDBLoading, agendaApi } from "@/lib/store";
import { resolveAgenda } from "@/lib/agenda-defaults";
import type { ConfiguracaoAgenda } from "@/lib/types";
import { cn } from "@/lib/utils";

type AgendaDraft = Omit<ConfiguracaoAgenda, "id" | "updated_at">;

const WEEKDAYS = [
  { value: 0, label: "Dom" },
  { value: 1, label: "Seg" },
  { value: 2, label: "Ter" },
  { value: 3, label: "Qua" },
  { value: 4, label: "Qui" },
  { value: 5, label: "Sex" },
  { value: 6, label: "Sáb" },
];

function toDraft(c: ConfiguracaoAgenda): AgendaDraft {
  return {
    capacidade: c.capacidade,
    entradas_por_periodo: c.entradas_por_periodo,
    manha_inicio: c.manha_inicio,
    manha_fim: c.manha_fim,
    tarde_inicio: c.tarde_inicio,
    tarde_fim: c.tarde_fim,
    semanas: c.semanas,
    dias_semana: [...c.dias_semana].sort((a, b) => a - b),
  };
}

function sameDraft(a: AgendaDraft, b: AgendaDraft) {
  return (
    a.capacidade === b.capacidade &&
    a.entradas_por_periodo === b.entradas_por_periodo &&
    a.manha_inicio === b.manha_inicio &&
    a.manha_fim === b.manha_fim &&
    a.tarde_inicio === b.tarde_inicio &&
    a.tarde_fim === b.tarde_fim &&
    a.semanas === b.semanas &&
    a.dias_semana.join(",") === b.dias_semana.join(",")
  );
}

function timeToMinutes(value: string): number {
  const [h, m] = value.split(":").map((n) => Number.parseInt(n, 10));
  if (Number.isNaN(h) || Number.isNaN(m)) return -1;
  return h * 60 + m;
}

function validateAgenda(
  draft: AgendaDraft,
  entradasInput: string,
  capacidadeInput: string,
): string | null {
  const entradas = Number.parseInt(entradasInput, 10);
  const capacidade = Number.parseInt(capacidadeInput, 10);
  if (Number.isNaN(entradas) || entradas < 1 || entradas > 10) {
    return "Entradas por período deve ser um número entre 1 e 10.";
  }
  if (Number.isNaN(capacidade) || capacidade < 1 || capacidade > 20) {
    return "Vagas no pátio deve ser um número entre 1 e 20.";
  }
  if (draft.dias_semana.length === 0) {
    return "Selecione ao menos um dia de atendimento.";
  }
  const mIni = timeToMinutes(draft.manha_inicio);
  const mFim = timeToMinutes(draft.manha_fim);
  const tIni = timeToMinutes(draft.tarde_inicio);
  const tFim = timeToMinutes(draft.tarde_fim);
  if (mIni < 0 || mFim < 0 || tIni < 0 || tFim < 0) {
    return "Informe horários válidos para os períodos da manhã e da tarde.";
  }
  if (mIni >= mFim) {
    return "No turno da manhã, o horário de fim deve ser maior que o de início.";
  }
  if (tIni >= tFim) {
    return "No turno da tarde, o horário de fim deve ser maior que o de início.";
  }
  if (mFim > tIni) {
    return "O turno da tarde deve começar após o encerramento do turno da manhã.";
  }
  return null;
}

export function AgendaPanel() {
  const router = useRouter();
  const { agendaConfig } = useDB();
  const loading = useDBLoading();
  const resolved = resolveAgenda(agendaConfig);
  const [draft, setDraft] = useState<AgendaDraft>(() => toDraft(resolved));
  const [entradasText, setEntradasText] = useState(() =>
    String(resolved.entradas_por_periodo),
  );
  const [capacidadeText, setCapacidadeText] = useState(() =>
    String(resolved.capacidade),
  );
  const [syncedConfig, setSyncedConfig] = useState(agendaConfig);
  const [saving, setSaving] = useState(false);

  if (agendaConfig !== syncedConfig) {
    setSyncedConfig(agendaConfig);
    const next = toDraft(resolved);
    setDraft(next);
    setEntradasText(String(next.entradas_por_periodo));
    setCapacidadeText(String(next.capacidade));
  }

  function update<K extends keyof AgendaDraft>(key: K, value: AgendaDraft[K]) {
    setDraft((d) => ({ ...d, [key]: value }));
  }

  function toggleDia(value: number) {
    setDraft((d) => {
      const has = d.dias_semana.includes(value);
      const next = has
        ? d.dias_semana.filter((v) => v !== value)
        : [...d.dias_semana, value];
      return { ...d, dias_semana: next.sort((a, b) => a - b) };
    });
  }

  function discard() {
    const next = toDraft(resolved);
    setDraft(next);
    setEntradasText(String(next.entradas_por_periodo));
    setCapacidadeText(String(next.capacidade));
  }

  const current = toDraft(resolved);
  const normalizedDraft: AgendaDraft = {
    ...draft,
    entradas_por_periodo: Number.parseInt(entradasText, 10) || 0,
    capacidade: Number.parseInt(capacidadeText, 10) || 0,
  };
  const hasChanges = !sameDraft(normalizedDraft, current);
  const validationError = validateAgenda(
    normalizedDraft,
    entradasText,
    capacidadeText,
  );

  const selectedDaysLabel = WEEKDAYS.filter((d) =>
    draft.dias_semana.includes(d.value),
  )
    .map((d) => d.label)
    .join(", ");

  async function salvar() {
    if (validationError) {
      toast.error(validationError);
      return;
    }
    setSaving(true);
    try {
      await agendaApi.update(normalizedDraft);
      toast.success("Configuração da agenda salva!");
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Erro ao salvar.";
      toast.error(msg);
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <div
        className="grid gap-6 lg:grid-cols-2"
        role="status"
        aria-label="Carregando configuração da agenda"
      >
        <div className="h-52 animate-pulse rounded-2xl border border-border bg-card" />
        <div className="h-52 animate-pulse rounded-2xl border border-border bg-card" />
        <div className="h-56 animate-pulse rounded-2xl border border-border bg-card lg:col-span-2" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Live Overview Strip */}
      <Card className="p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="grid flex-1 gap-4 sm:grid-cols-3">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Capacidade ativa
              </p>
              <p className="mt-1 text-sm font-semibold text-foreground">
                {normalizedDraft.capacidade || "—"} vagas ·{" "}
                {normalizedDraft.entradas_por_periodo || "—"} entrada
                {normalizedDraft.entradas_por_periodo === 1 ? "" : "s"}/turno
              </p>
            </div>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Dias abertos ({draft.semanas}{" "}
                {draft.semanas === 1 ? "semana" : "semanas"})
              </p>
              <p className="mt-1 text-sm font-semibold text-foreground">
                {selectedDaysLabel || "Nenhum dia selecionado"}
              </p>
            </div>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Turnos de entrega
              </p>
              <p className="mt-1 text-sm font-semibold text-foreground">
                {draft.manha_inicio}–{draft.manha_fim} · {draft.tarde_inicio}–
                {draft.tarde_fim}
              </p>
            </div>
          </div>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => router.push("/admin/dashboard?secao=agendamentos")}
          >
            <CalendarClock />
            Ver agendamentos
          </Button>
        </div>
      </Card>

      {/* Balanced 2-column configuration layout */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Capacidade */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Car className="size-4 text-primary" />
              Capacidade da oficina
            </CardTitle>
            <CardDescription>
              Defina quantos veículos podem entrar por turno e permanecer no
              pátio simultaneamente.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-5 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="entradas">Entradas por turno</Label>
              <Input
                id="entradas"
                type="number"
                inputMode="numeric"
                min={1}
                max={10}
                value={entradasText}
                onChange={(e) => setEntradasText(e.target.value)}
              />
              <p className="text-xs leading-relaxed text-muted-foreground">
                Novos carros por manhã ou tarde (limite do elevador). Normalmente
                1.
              </p>
            </div>
            <div className="space-y-2">
              <Label htmlFor="capacidade">Vagas no pátio</Label>
              <Input
                id="capacidade"
                type="number"
                inputMode="numeric"
                min={1}
                max={20}
                value={capacidadeText}
                onChange={(e) => setCapacidadeText(e.target.value)}
              />
              <p className="text-xs leading-relaxed text-muted-foreground">
                Total de carros ao mesmo tempo na oficina. A vaga libera quando o
                carro fica pronto.
              </p>
            </div>
          </CardContent>
        </Card>

        {/* Dias e semanas */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <CalendarDays className="size-4 text-primary" />
              Dias e janela de agendamento
            </CardTitle>
            <CardDescription>
              Escolha os dias abertos e com quantas semanas de antecedência o
              cliente pode agendar.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="space-y-2">
              <Label>Dias da semana</Label>
              <div
                className="flex flex-wrap gap-2"
                role="group"
                aria-label="Dias de atendimento"
              >
                {WEEKDAYS.map((d) => {
                  const active = draft.dias_semana.includes(d.value);
                  return (
                    <button
                      key={d.value}
                      type="button"
                      aria-pressed={active}
                      onClick={() => toggleDia(d.value)}
                      className={cn(
                        "min-h-10 min-w-[54px] cursor-pointer rounded-lg border px-3.5 py-2 text-sm font-semibold transition-colors",
                        active
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-border bg-card text-muted-foreground hover:border-primary/50 hover:text-foreground",
                      )}
                    >
                      {d.label}
                    </button>
                  );
                })}
              </div>
            </div>
            <div className="space-y-2 sm:max-w-xs">
              <Label htmlFor="semanas">Semanas abertas no site</Label>
              <Select
                id="semanas"
                value={String(draft.semanas)}
                onChange={(e) => update("semanas", parseInt(e.target.value, 10))}
              >
                <option value="1">1 semana à frente</option>
                <option value="2">2 semanas à frente</option>
                <option value="3">3 semanas à frente</option>
                <option value="4">4 semanas à frente</option>
              </Select>
            </div>
          </CardContent>
        </Card>

        {/* Horários */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Clock className="size-4 text-primary" />
              Períodos de atendimento
            </CardTitle>
            <CardDescription>
              Horários em que o cliente pode deixar o veículo pela manhã ou à
              tarde. O intervalo entre os dois turnos funciona como pausa.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-5 md:grid-cols-2">
            <div className="space-y-3 rounded-xl border border-border bg-[var(--admin-soft)] p-4">
              <p className="text-sm font-semibold text-foreground">
                Turno da manhã
              </p>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="manha_inicio">Início</Label>
                  <Input
                    id="manha_inicio"
                    type="time"
                    value={draft.manha_inicio}
                    onChange={(e) => update("manha_inicio", e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="manha_fim">Fim</Label>
                  <Input
                    id="manha_fim"
                    type="time"
                    value={draft.manha_fim}
                    onChange={(e) => update("manha_fim", e.target.value)}
                  />
                </div>
              </div>
            </div>

            <div className="space-y-3 rounded-xl border border-border bg-[var(--admin-soft)] p-4">
              <p className="text-sm font-semibold text-foreground">
                Turno da tarde
              </p>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="tarde_inicio">Início</Label>
                  <Input
                    id="tarde_inicio"
                    type="time"
                    value={draft.tarde_inicio}
                    onChange={(e) => update("tarde_inicio", e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="tarde_fim">Fim</Label>
                  <Input
                    id="tarde_fim"
                    type="time"
                    value={draft.tarde_fim}
                    onChange={(e) => update("tarde_fim", e.target.value)}
                  />
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {validationError && (
        <div
          role="alert"
          className="flex items-center gap-2.5 rounded-xl border border-[var(--admin-danger-line)] bg-[var(--admin-danger-bg)] px-4 py-3 text-sm text-[var(--admin-danger-fg)]"
        >
          <AlertTriangle className="size-4 shrink-0" aria-hidden="true" />
          <span>{validationError}</span>
        </div>
      )}

      {/* Clean Footer Action Bar */}
      <Card className="flex flex-wrap items-center justify-between gap-4 p-4 sm:px-5">
        <p className="text-sm text-muted-foreground">
          {hasChanges
            ? "Você tem alterações ainda não salvas."
            : "Todas as configurações estão atualizadas."}
        </p>
        <div className="flex flex-wrap items-center gap-2.5">
          <Button
            type="button"
            variant="outline"
            onClick={discard}
            disabled={saving || !hasChanges}
          >
            <RotateCcw />
            Descartar
          </Button>
          <Button
            type="button"
            onClick={() => void salvar()}
            disabled={saving || !hasChanges || Boolean(validationError)}
          >
            {saving ? <Loader2 className="animate-spin" /> : <Save />}
            {saving ? "Salvando..." : "Salvar configuração"}
          </Button>
        </div>
      </Card>
    </div>
  );
}
