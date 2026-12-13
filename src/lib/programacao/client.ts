"use client";

import type { RealtimeChannel } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/client";
import { onlyDigits, maskPlaca } from "@/lib/masks";
import type {
  ProgramacaoInput,
  ProgramacaoItem,
  ProgramacaoStatus,
  ProgramacaoTurno,
} from "./types";

const supabase = createClient();
const TABLE = "oficina_programacao";

export interface KnownVehicle {
  id: string;
  placa: string;
  modelo: string;
  marca: string | null;
  ano: number | null;
  cor: string | null;
  cliente_nome: string | null;
  telefone: string | null;
}

export class ProgramacaoSetupError extends Error {}

function isMissingTableError(error: { message?: string; code?: string } | null) {
  if (!error) return false;
  const code = error.code ?? "";
  const msg = error.message ?? "";
  return (
    ["PGRST205", "42P01"].includes(code) ||
    msg.includes("Could not find the table") ||
    msg.includes("schema cache")
  );
}

function handleError(error: { message: string; code?: string } | null): never | void {
  if (!error) return;
  if (isMissingTableError(error)) {
    throw new ProgramacaoSetupError(
      "A tabela da Programação Semanal ainda não foi criada no Supabase. Execute a migration db/migrations/20261213_programacao_semanal.sql no SQL Editor.",
    );
  }
  if (error.code === "42501") {
    throw new Error(
      "Sua conta não tem permissão para alterar a programação semanal. Confira a tabela oficina_operadores no Supabase.",
    );
  }
  throw new Error(error.message);
}

function sanitizePayload(input: ProgramacaoInput) {
  const placaLimpa = input.placa?.trim() ? maskPlaca(input.placa.trim()) : null;
  const telefoneDigitos = onlyDigits(input.telefone ?? "");
  const horarioLimpo = input.horario?.trim() ? input.horario.trim() : null;

  return {
    data_prevista: input.data_prevista,
    turno: input.turno,
    horario: horarioLimpo,
    veiculo: input.veiculo.trim(),
    placa: placaLimpa,
    cliente_nome: input.cliente_nome.trim(),
    telefone: telefoneDigitos || null,
    servico: input.servico.trim(),
    status: input.status ?? "agendado",
  };
}

export const programacaoApi = {
  /** Carrega todos os registros da programação ordenados por data prevista. */
  async listAll(): Promise<ProgramacaoItem[]> {
    const { data, error } = await supabase
      .from(TABLE)
      .select("*")
      .order("data_prevista", { ascending: true })
      .order("created_at", { ascending: true });
    handleError(error);
    return (data as ProgramacaoItem[]) ?? [];
  },

  async create(input: ProgramacaoInput): Promise<ProgramacaoItem> {
    const payload = sanitizePayload(input);
    const { data, error } = await supabase
      .from(TABLE)
      .insert(payload)
      .select("*")
      .single();
    handleError(error);
    return data as ProgramacaoItem;
  },

  async update(id: string, input: ProgramacaoInput): Promise<ProgramacaoItem> {
    const payload = sanitizePayload(input);
    const { data, error } = await supabase
      .from(TABLE)
      .update(payload)
      .eq("id", id)
      .select("*")
      .single();
    handleError(error);
    return data as ProgramacaoItem;
  },

  async setStatus(
    id: string,
    status: ProgramacaoStatus,
  ): Promise<ProgramacaoItem> {
    const { data, error } = await supabase
      .from(TABLE)
      .update({ status })
      .eq("id", id)
      .select("*")
      .single();
    handleError(error);
    return data as ProgramacaoItem;
  },

  async reschedule(
    id: string,
    patch: {
      data_prevista: string;
      turno?: ProgramacaoTurno;
      horario?: string | null;
    },
  ): Promise<ProgramacaoItem> {
    const updateData: Record<string, unknown> = {
      data_prevista: patch.data_prevista,
    };
    if (patch.turno !== undefined) {
      updateData.turno = patch.turno;
    }
    if (patch.horario !== undefined) {
      updateData.horario = patch.horario?.trim() ? patch.horario.trim() : null;
    }
    const { data, error } = await supabase
      .from(TABLE)
      .update(updateData)
      .eq("id", id)
      .select("*")
      .single();
    handleError(error);
    return data as ProgramacaoItem;
  },

  async remove(id: string): Promise<void> {
    const { error } = await supabase.from(TABLE).delete().eq("id", id);
    handleError(error);
  },

  /** Lista veículos já cadastrados na Recepção para preenchimento em 1 clique. */
  async listKnownVehicles(): Promise<KnownVehicle[]> {
    const { data, error } = await supabase
      .from("oficina_veiculos")
      .select(
        "id, placa, modelo, marca, ano, cor, cliente:oficina_clientes(nome, telefone, anonimizado_em)",
      )
      .order("updated_at", { ascending: false })
      .limit(150);

    if (error) {
      // Se o módulo de recepção ainda não estiver instalado ou sem permissão, apenas oculta o atalho.
      return [];
    }

    type RawRow = {
      id: string;
      placa: string;
      modelo: string;
      marca: string | null;
      ano: number | null;
      cor: string | null;
      cliente:
        | {
            nome: string | null;
            telefone: string | null;
            anonimizado_em: string | null;
          }
        | {
            nome: string | null;
            telefone: string | null;
            anonimizado_em: string | null;
          }[]
        | null;
    };

    return ((data as RawRow[] | null) ?? []).map((row) => {
      const cliente = Array.isArray(row.cliente)
        ? (row.cliente[0] ?? null)
        : row.cliente;
      const anonymized = Boolean(cliente?.anonimizado_em);
      return {
        id: row.id,
        placa: row.placa,
        modelo: row.modelo,
        marca: row.marca,
        ano: row.ano,
        cor: row.cor,
        cliente_nome: anonymized ? null : (cliente?.nome ?? null),
        telefone: anonymized ? null : (cliente?.telefone ?? null),
      };
    });
  },

  subscribe(onChange: () => void): () => void {
    const channel: RealtimeChannel = supabase
      .channel(`oficina-programacao-${Math.random().toString(36).slice(2, 8)}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: TABLE },
        () => onChange(),
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  },
};
