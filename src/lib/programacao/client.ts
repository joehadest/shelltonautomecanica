"use client";

import type { RealtimeChannel } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/client";
import { onlyDigits, maskPlaca } from "@/lib/masks";
import type { OsStatus } from "@/lib/recepcao/types";
import type {
  ProgramacaoInput,
  ProgramacaoItem,
  ProgramacaoStatus,
  ProgramacaoTurno,
} from "./types";

const supabase = createClient();
const TABLE = "oficina_programacao";

/** Detecta automaticamente se a migration 20261214 (veiculo_id/os_id) já está aplicada no Supabase. */
let supportsLinkColumns = true;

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

export interface ReceptionOsSnapshot {
  id: string;
  veiculo_id: string;
  status: OsStatus;
  data: string;
  saida_em: string | null;
  observacoes?: string | null;
  itens?: { descricao: string }[];
}

export interface ReceptionSnapshot {
  vehiclesById: Record<string, KnownVehicle>;
  vehiclesByPlate: Record<string, KnownVehicle>;
  activeOsByVehicleId: Record<string, ReceptionOsSnapshot>;
  osById: Record<string, ReceptionOsSnapshot>;
}

export class ProgramacaoSetupError extends Error {}

function isMissingTableError(error: { message?: string; code?: string } | null) {
  if (!error) return false;
  const code = error.code ?? "";
  const msg = error.message ?? "";
  return (
    ["PGRST205", "42P01"].includes(code) ||
    msg.includes("Could not find the table") ||
    (msg.includes("schema cache") && msg.includes(TABLE))
  );
}

function isMissingLinkColumnError(
  error: { message?: string; code?: string } | null,
) {
  if (!error) return false;
  const code = error.code ?? "";
  const msg = error.message ?? "";
  return (
    code === "PGRST204" ||
    code === "42703" ||
    ((msg.includes("veiculo_id") || msg.includes("os_id")) &&
      (msg.includes("column") || msg.includes("schema cache")))
  );
}

function handleError(
  error: { message: string; code?: string } | null,
): never | void {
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

function normalizePlateKey(value: string | null | undefined): string {
  return (value ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "");
}

function stripLinkColumns<T extends Record<string, unknown>>(payload: T): T {
  const clone = { ...payload };
  delete clone.veiculo_id;
  delete clone.os_id;
  return clone;
}

function sanitizePayload(input: ProgramacaoInput): Record<string, unknown> {
  const placaLimpa = input.placa?.trim() ? maskPlaca(input.placa.trim()) : null;
  const telefoneDigitos = onlyDigits(input.telefone ?? "");
  const horarioLimpo = input.horario?.trim() ? input.horario.trim() : null;

  const payload: Record<string, unknown> = {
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

  if (supportsLinkColumns) {
    if (input.veiculo_id !== undefined) {
      payload.veiculo_id = input.veiculo_id || null;
    }
    if (input.os_id !== undefined) {
      payload.os_id = input.os_id || null;
    }
  }

  return payload;
}

async function insertWithFallback(
  payload: Record<string, unknown>,
): Promise<ProgramacaoItem> {
  const attempt = await supabase
    .from(TABLE)
    .insert(payload)
    .select("*")
    .single();
  if (attempt.error && isMissingLinkColumnError(attempt.error)) {
    supportsLinkColumns = false;
    const retry = await supabase
      .from(TABLE)
      .insert(stripLinkColumns(payload))
      .select("*")
      .single();
    handleError(retry.error);
    return retry.data as ProgramacaoItem;
  }
  handleError(attempt.error);
  return attempt.data as ProgramacaoItem;
}

async function updateWithFallback(
  id: string,
  payload: Record<string, unknown>,
): Promise<ProgramacaoItem> {
  const attempt = await supabase
    .from(TABLE)
    .update(payload)
    .eq("id", id)
    .select("*")
    .single();
  if (attempt.error && isMissingLinkColumnError(attempt.error)) {
    supportsLinkColumns = false;
    const stripped = stripLinkColumns(payload);
    if (Object.keys(stripped).length === 0) {
      const current = await supabase
        .from(TABLE)
        .select("*")
        .eq("id", id)
        .single();
      handleError(current.error);
      return current.data as ProgramacaoItem;
    }
    const retry = await supabase
      .from(TABLE)
      .update(stripped)
      .eq("id", id)
      .select("*")
      .single();
    handleError(retry.error);
    return retry.data as ProgramacaoItem;
  }
  handleError(attempt.error);
  return attempt.data as ProgramacaoItem;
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
    return insertWithFallback(payload);
  },

  async update(id: string, input: ProgramacaoInput): Promise<ProgramacaoItem> {
    const payload = sanitizePayload(input);
    return updateWithFallback(id, payload);
  },

  async patch(
    id: string,
    partial: Partial<ProgramacaoInput>,
  ): Promise<ProgramacaoItem> {
    const updateData: Record<string, unknown> = {};
    if (partial.data_prevista !== undefined) {
      updateData.data_prevista = partial.data_prevista;
    }
    if (partial.turno !== undefined) {
      updateData.turno = partial.turno;
    }
    if (partial.horario !== undefined) {
      updateData.horario = partial.horario?.trim()
        ? partial.horario.trim()
        : null;
    }
    if (partial.veiculo !== undefined) {
      updateData.veiculo = partial.veiculo.trim();
    }
    if (partial.placa !== undefined) {
      updateData.placa = partial.placa?.trim()
        ? maskPlaca(partial.placa.trim())
        : null;
    }
    if (partial.cliente_nome !== undefined) {
      updateData.cliente_nome = partial.cliente_nome.trim();
    }
    if (partial.telefone !== undefined) {
      const digits = onlyDigits(partial.telefone ?? "");
      updateData.telefone = digits || null;
    }
    if (partial.servico !== undefined) {
      updateData.servico = partial.servico.trim();
    }
    if (partial.status !== undefined) {
      updateData.status = partial.status;
    }
    if (supportsLinkColumns) {
      if (partial.veiculo_id !== undefined) {
        updateData.veiculo_id = partial.veiculo_id || null;
      }
      if (partial.os_id !== undefined) {
        updateData.os_id = partial.os_id || null;
      }
    }
    return updateWithFallback(id, updateData);
  },

  async setStatus(
    id: string,
    status: ProgramacaoStatus,
  ): Promise<ProgramacaoItem> {
    return updateWithFallback(id, { status });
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
    return updateWithFallback(id, updateData);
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
      .limit(200);

    if (error) {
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

  /** Carrega mapa leve de veículos e OS recentes da Recepção para status sincronizado na Programação. */
  async listReceptionSnapshot(): Promise<ReceptionSnapshot> {
    const empty: ReceptionSnapshot = {
      vehiclesById: {},
      vehiclesByPlate: {},
      activeOsByVehicleId: {},
      osById: {},
    };

    const [vehicles, osRes] = await Promise.all([
      this.listKnownVehicles(),
      supabase
        .from("oficina_os")
        .select(
          "id, veiculo_id, status, data, saida_em, observacoes, itens:oficina_os_itens(descricao)",
        )
        .order("data", { ascending: false })
        .limit(200),
    ]);

    for (const v of vehicles) {
      empty.vehiclesById[v.id] = v;
      const key = normalizePlateKey(v.placa);
      if (key) empty.vehiclesByPlate[key] = v;
    }

    if (!osRes.error && Array.isArray(osRes.data)) {
      for (const row of osRes.data as ReceptionOsSnapshot[]) {
        empty.osById[row.id] = row;
        if (row.status !== "entregue" && !empty.activeOsByVehicleId[row.veiculo_id]) {
          empty.activeOsByVehicleId[row.veiculo_id] = row;
        }
      }
    }

    return empty;
  },

  subscribe(
    onChange: () => void,
    options?: { includeOs?: boolean },
  ): () => void {
    let channel: RealtimeChannel = supabase
      .channel(`oficina-programacao-${Math.random().toString(36).slice(2, 8)}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: TABLE },
        () => onChange(),
      );

    if (options?.includeOs) {
      channel = channel.on(
        "postgres_changes",
        { event: "*", schema: "public", table: "oficina_os" },
        () => onChange(),
      );
    }

    channel.subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  },
};
