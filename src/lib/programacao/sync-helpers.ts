import { SERVICOS_PRONTOS } from "@/lib/recepcao/servicos";
import type { OsStatus } from "@/lib/recepcao/types";
import type {
  ProgramacaoInput,
  ProgramacaoItem,
  ProgramacaoStatus,
} from "./types";
import {
  addDays,
  formatKnownVehicleLabel,
  normalizeSearchText,
  parseIsoDate,
  startOfWeekMonday,
} from "./utils";

export interface ParsedVisitServiceItem {
  tipo: "servico";
  descricao: string;
  garantiaDias: number;
}

/** Normaliza placa para comparação estrita entre Recepção (ABC1D23) e Programação (ABC-1234 / ABC1D23). */
export function normalizePlateKey(placa: string | null | undefined): string {
  return (placa ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "");
}

/**
 * Converte o resumo de serviços agendados na Programação Semanal
 * (ex.: "Troca de óleo + Pastilhas de freio — Cliente traz filtro")
 * em itens prontos e editáveis para a OS da Recepção.
 */
export function parseScheduledServicesToItems(
  servico: string,
): ParsedVisitServiceItem[] {
  const cleaned = servico.trim();
  if (!cleaned) {
    return [
      {
        tipo: "servico",
        descricao: "Atendimento agendado na Programação Semanal",
        garantiaDias: 0,
      },
    ];
  }

  // Separa notas após " — " e itens separados por " + " (formato gerado por composeServiceSummary)
  const [mainPart, ...noteParts] = cleaned.split(/\s+—\s+/);
  const rawSegments = mainPart
    .split(/\s+\+\s+/)
    .map((segment) => segment.trim())
    .filter(Boolean);

  const noteText = noteParts.join(" — ").trim();
  if (noteText) {
    rawSegments.push(noteText);
  }

  const segments = rawSegments.length > 0 ? rawSegments : [cleaned];

  const presetMap = new Map(
    SERVICOS_PRONTOS.map((preset) => [
      normalizeSearchText(preset.nome),
      preset,
    ]),
  );

  return segments.slice(0, 100).map((segment) => {
    const preset = presetMap.get(normalizeSearchText(segment));
    return {
      tipo: "servico" as const,
      descricao: (preset ? preset.descricao : segment).slice(0, 300),
      garantiaDias: preset ? preset.garantiaDias : 0,
    };
  });
}

function daysBetweenIso(a: string, b: string): number {
  const ms = Math.abs(parseIsoDate(a).getTime() - parseIsoDate(b).getTime());
  return Math.round(ms / (24 * 60 * 60 * 1000));
}

/**
 * Encontra o card ativo da Programação Semanal correspondente a uma nova entrada na Recepção.
 * Prioriza: 1) programacaoId explícito, 2) mesmo veiculo_id ou placa na mesma janela de ±7 dias.
 */
export function findMatchingProgramacaoForVisit(
  items: ProgramacaoItem[],
  params: {
    programacaoId?: string | null;
    veiculoId: string;
    placa: string;
    visitDate: string;
  },
): ProgramacaoItem | null {
  if (params.programacaoId) {
    const direct = items.find((item) => item.id === params.programacaoId);
    if (direct && direct.status !== "cancelado") return direct;
  }

  const plateKey = normalizePlateKey(params.placa);
  const candidates = items.filter((item) => {
    if (item.status === "cancelado" || item.status === "concluido") return false;
    // Se já está vinculado a outra OS diferente, não reutiliza
    if (item.os_id) return false;
    const sameVehicle = Boolean(item.veiculo_id && item.veiculo_id === params.veiculoId);
    const samePlate =
      Boolean(plateKey) && normalizePlateKey(item.placa) === plateKey;
    if (!sameVehicle && !samePlate) return false;
    return daysBetweenIso(item.data_prevista, params.visitDate) <= 7;
  });

  if (candidates.length === 0) return null;

  candidates.sort((a, b) => {
    const aDist = daysBetweenIso(a.data_prevista, params.visitDate);
    const bDist = daysBetweenIso(b.data_prevista, params.visitDate);
    if (aDist !== bDist) return aDist - bDist;
    return a.created_at.localeCompare(b.created_at);
  });

  return candidates[0];
}

/** Encontra o card da Programação Semanal vinculado a uma OS existente na Recepção. */
export function findLinkedProgramacaoForOs(
  items: ProgramacaoItem[],
  params: {
    osId: string;
    veiculoId: string;
    placa: string;
  },
): ProgramacaoItem | null {
  const byOs = items.find(
    (item) => item.os_id === params.osId && item.status !== "cancelado",
  );
  if (byOs) return byOs;

  const plateKey = normalizePlateKey(params.placa);
  const candidates = items.filter((item) => {
    if (item.status === "cancelado" || item.status === "concluido") return false;
    if (item.os_id && item.os_id !== params.osId) return false;
    const sameVehicle = Boolean(item.veiculo_id && item.veiculo_id === params.veiculoId);
    const samePlate =
      Boolean(plateKey) && normalizePlateKey(item.placa) === plateKey;
    return sameVehicle || samePlate;
  });

  if (candidates.length === 0) return null;

  // Prioriza quem já está "na_oficina" e mais recente
  candidates.sort((a, b) => {
    const aInShop = a.status === "na_oficina" ? 0 : 1;
    const bInShop = b.status === "na_oficina" ? 0 : 1;
    if (aInShop !== bInShop) return aInShop - bInShop;
    return b.data_prevista.localeCompare(a.data_prevista);
  });

  return candidates[0];
}

/** Mapeia o status de uma OS da Recepção para o status correspondente na Programação Semanal. */
export function mapOsStatusToProgramacao(status: OsStatus): ProgramacaoStatus {
  return status === "entregue" ? "concluido" : "na_oficina";
}

/** Monta um novo item de Programação Semanal a partir de uma entrada registrada na Recepção. */
export function buildProgramacaoInputFromVisit(params: {
  veiculo: {
    id: string;
    placa: string;
    modelo: string;
    marca?: string | null;
    ano?: number | null;
    cor?: string | null;
    cliente?: {
      nome?: string | null;
      telefone?: string | null;
      anonimizado_em?: string | null;
    } | null;
  };
  osId: string;
  visitDate: string; // YYYY-MM-DD
  status: OsStatus;
  itemDescriptions: string[];
  observacoes?: string;
}): ProgramacaoInput {
  const anonymized = Boolean(params.veiculo.cliente?.anonimizado_em);
  const clienteNome =
    (!anonymized ? params.veiculo.cliente?.nome?.trim() : "") ||
    "Cliente na oficina";
  const telefone = !anonymized
    ? (params.veiculo.cliente?.telefone?.trim() ?? null)
    : null;

  const cleanItems = params.itemDescriptions
    .map((desc) => desc.trim())
    .filter(Boolean);
  const notes = params.observacoes?.trim() ?? "";
  let servico = cleanItems.join(" + ");
  if (notes) {
    servico = servico ? `${servico} — ${notes}` : notes;
  }
  if (!servico) {
    servico = "Entrada registrada na Recepção";
  }

  return {
    data_prevista: params.visitDate,
    turno: "dia_todo",
    horario: null,
    veiculo: formatKnownVehicleLabel(params.veiculo).slice(0, 160),
    placa: params.veiculo.placa,
    cliente_nome: clienteNome.slice(0, 160),
    telefone,
    servico: servico.slice(0, 2000),
    status: mapOsStatusToProgramacao(params.status),
    veiculo_id: params.veiculo.id,
    os_id: params.osId,
  };
}

/** Mescla novas descrições de serviço sem duplicar o que já consta no card da Programação. */
export function mergeServiceText(existing: string, added: string[]): string {
  const existingNorm = normalizeSearchText(existing);
  const fresh = added
    .map((s) => s.trim())
    .filter((s) => s && !existingNorm.includes(normalizeSearchText(s)));
  if (fresh.length === 0) return existing;
  const combined = existing.trim()
    ? `${existing.trim()} + ${fresh.join(" + ")}`
    : fresh.join(" + ");
  return combined.slice(0, 2000);
}

/**
 * Filtra agendamentos previstos (ainda não recebidos na oficina) da semana atual até +7 dias,
 * para exibição rápida no topo da Recepção com botão de "Dar entrada" em 1 clique.
 */
export function filterUpcomingScheduledArrivals(
  items: ProgramacaoItem[],
  today: string,
): ProgramacaoItem[] {
  const monday = startOfWeekMonday(today);
  const horizon = addDays(today, 7);

  return items
    .filter(
      (item) =>
        (item.status === "agendado" || item.status === "confirmado") &&
        !item.os_id &&
        item.data_prevista >= monday &&
        item.data_prevista <= horizon,
    )
    .sort((a, b) => {
      // Hoje aparece sempre primeiro, depois futuros próximos, depois atrasados da semana
      const aRank =
        a.data_prevista === today ? 0 : a.data_prevista > today ? 1 : 2;
      const bRank =
        b.data_prevista === today ? 0 : b.data_prevista > today ? 1 : 2;
      if (aRank !== bRank) return aRank - bRank;
      const dateDiff = a.data_prevista.localeCompare(b.data_prevista);
      if (dateDiff !== 0) return dateDiff;
      return a.created_at.localeCompare(b.created_at);
    });
}
