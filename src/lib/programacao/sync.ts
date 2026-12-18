"use client";

import { receptionApi } from "@/lib/recepcao/client";
import type { OsStatus, VeiculoDetalhe } from "@/lib/recepcao/types";
import { normalizePlate, validPlate, workshopDay } from "@/lib/recepcao/utils";
import {
  programacaoApi,
  type ReceptionSnapshot,
} from "./client";
import {
  buildProgramacaoInputFromVisit,
  findLinkedProgramacaoForOs,
  findMatchingProgramacaoForVisit,
  mapOsStatusToProgramacao,
  mergeServiceText,
  normalizePlateKey,
  parseScheduledServicesToItems,
} from "./sync-helpers";
import type { ProgramacaoItem } from "./types";
import { formatKnownVehicleLabel, formatShortDayLabel } from "./utils";

export interface ProgramacaoReceptionLink {
  vehicleId: string;
  osId: string | null;
  osStatus: OsStatus | null;
}

/** Resolve o vínculo (veículo + OS ativa/vinculada) entre um card da Programação e o snapshot da Recepção. */
export function resolveReceptionLink(
  item: ProgramacaoItem,
  snapshot: ReceptionSnapshot,
): ProgramacaoReceptionLink | null {
  const plateKey = normalizePlateKey(item.placa);
  const vehicle =
    (item.veiculo_id ? snapshot.vehiclesById[item.veiculo_id] : undefined) ??
    (plateKey ? snapshot.vehiclesByPlate[plateKey] : undefined);

  const directOs = item.os_id ? snapshot.osById[item.os_id] : undefined;
  const activeOs = vehicle
    ? snapshot.activeOsByVehicleId[vehicle.id]
    : undefined;
  const resolvedOs = directOs ?? activeOs ?? null;

  const vehicleId = vehicle?.id ?? resolvedOs?.veiculo_id ?? item.veiculo_id ?? null;
  if (!vehicleId) return null;

  return {
    vehicleId,
    osId: resolvedOs?.id ?? item.os_id ?? null,
    osStatus: resolvedOs?.status ?? null,
  };
}

/**
 * Sincroniza uma nova entrada (OS) criada na Recepção com a Programação Semanal:
 * - Se já existe agendamento correspondente, atualiza para "na_oficina" (ou "concluido") e vincula os IDs.
 * - Caso contrário, se `createIfMissing` for verdadeiro, cria o card automaticamente na semana.
 */
export async function syncNewVisitToProgramacao(params: {
  vehicle: VeiculoDetalhe;
  osId: string;
  visitDate: string; // YYYY-MM-DD
  status: OsStatus;
  itemDescriptions: string[];
  observacoes?: string;
  programacaoId?: string | null;
  createIfMissing?: boolean;
}): Promise<{
  action: "linked" | "created" | "skipped";
  item?: ProgramacaoItem;
}> {
  try {
    const items = await programacaoApi.listAll();
    const matched = findMatchingProgramacaoForVisit(items, {
      programacaoId: params.programacaoId,
      veiculoId: params.vehicle.id,
      placa: params.vehicle.placa,
      visitDate: params.visitDate,
    });

    const targetStatus = mapOsStatusToProgramacao(params.status);

    if (matched) {
      const anonymized = Boolean(params.vehicle.cliente?.anonimizado_em);
      const updated = await programacaoApi.patch(matched.id, {
        status: targetStatus,
        veiculo_id: params.vehicle.id,
        os_id: params.osId,
        placa: params.vehicle.placa,
        telefone:
          matched.telefone ??
          (!anonymized ? (params.vehicle.cliente?.telefone ?? null) : null),
        servico: mergeServiceText(matched.servico, params.itemDescriptions),
      });
      return { action: "linked", item: updated };
    }

    if (params.createIfMissing === false) {
      return { action: "skipped" };
    }

    const input = buildProgramacaoInputFromVisit({
      veiculo: params.vehicle,
      osId: params.osId,
      visitDate: params.visitDate,
      status: params.status,
      itemDescriptions: params.itemDescriptions,
      observacoes: params.observacoes,
    });
    const created = await programacaoApi.create(input);
    return { action: "created", item: created };
  } catch {
    // Nunca impede o fluxo principal da Recepção caso a tabela de programação ainda não esteja instalada.
    return { action: "skipped" };
  }
}

/** Sincroniza novos itens adicionados a uma OS aberta com o card vinculado da Programação Semanal. */
export async function syncAddedItemsToProgramacao(params: {
  vehicle: VeiculoDetalhe;
  osId: string;
  addedDescriptions: string[];
}): Promise<boolean> {
  if (params.addedDescriptions.length === 0) return false;
  try {
    const items = await programacaoApi.listAll();
    const linked = findLinkedProgramacaoForOs(items, {
      osId: params.osId,
      veiculoId: params.vehicle.id,
      placa: params.vehicle.placa,
    });
    if (!linked) return false;

    const merged = mergeServiceText(linked.servico, params.addedDescriptions);
    if (merged === linked.servico) return false;

    await programacaoApi.patch(linked.id, { servico: merged });
    return true;
  } catch {
    return false;
  }
}

/** Sincroniza mudanças de status na OS da Recepção (ex.: Registrar saída -> Concluído) com a Programação. */
export async function syncOsStatusToProgramacao(params: {
  osId: string;
  veiculoId: string;
  placa: string;
  nextStatus: OsStatus;
}): Promise<boolean> {
  try {
    const items = await programacaoApi.listAll();
    const linked = findLinkedProgramacaoForOs(items, {
      osId: params.osId,
      veiculoId: params.veiculoId,
      placa: params.placa,
    });
    if (!linked) return false;

    const targetStatus = mapOsStatusToProgramacao(params.nextStatus);
    if (linked.status === targetStatus && linked.os_id === params.osId) {
      return false;
    }

    await programacaoApi.patch(linked.id, {
      status: targetStatus,
      veiculo_id: params.veiculoId,
      os_id: params.osId,
    });
    return true;
  } catch {
    return false;
  }
}

/** Atualiza placa, modelo e contato em agendamentos ativos quando o cadastro do veículo muda na Recepção. */
export async function syncVehicleEditToProgramacao(
  vehicle: VeiculoDetalhe,
  previousPlate?: string,
): Promise<void> {
  try {
    const items = await programacaoApi.listAll();
    const newPlateKey = normalizePlateKey(vehicle.placa);
    const oldPlateKey = normalizePlateKey(previousPlate);
    const anonymized = Boolean(vehicle.cliente?.anonimizado_em);

    const targets = items.filter((item) => {
      if (item.status === "cancelado" || item.status === "concluido") {
        return false;
      }
      if (item.veiculo_id && item.veiculo_id === vehicle.id) return true;
      const itemPlate = normalizePlateKey(item.placa);
      return Boolean(
        itemPlate && (itemPlate === newPlateKey || itemPlate === oldPlateKey),
      );
    });

    const label = formatKnownVehicleLabel(vehicle).slice(0, 160);
    const clienteNome = !anonymized
      ? vehicle.cliente?.nome?.trim() || undefined
      : undefined;
    const telefone = !anonymized
      ? (vehicle.cliente?.telefone ?? null)
      : undefined;

    await Promise.all(
      targets.map((item) =>
        programacaoApi.patch(item.id, {
          veiculo_id: vehicle.id,
          veiculo: label,
          placa: vehicle.placa,
          ...(clienteNome ? { cliente_nome: clienteNome } : {}),
          ...(telefone !== undefined ? { telefone } : {}),
        }),
      ),
    );
  } catch {
    // Silencioso: nunca bloqueia a edição do cadastro do veículo.
  }
}

export type CheckInResult =
  | { status: "needs_plate" }
  | {
      status: "checked_in";
      vehicleId: string;
      osId: string;
      alreadyHadOpenOs: boolean;
      createdVehicle: boolean;
      updatedItem: ProgramacaoItem;
    };

/**
 * Dá entrada em um veículo da Programação Semanal direto na Recepção sem redigitar nada:
 * 1. Localiza veículo existente (por veiculo_id ou placa) ou cria o cadastro rápido.
 * 2. Reutiliza OS aberta se houver, ou cria a nova OS com os serviços agendados.
 * 3. Atualiza o card da Programação para "na_oficina" com os vínculos de veiculo_id e os_id.
 */
export async function checkInProgramacaoToRecepcao(
  item: ProgramacaoItem,
  overrides?: {
    placa?: string;
    km?: string;
    observacoes?: string;
  },
): Promise<CheckInResult> {
  const plateCandidate = normalizePlate(overrides?.placa ?? item.placa ?? "");

  let detail: VeiculoDetalhe | null = null;
  let createdVehicle = false;

  // 1. Tenta localizar veículo já cadastrado por ID
  if (item.veiculo_id) {
    try {
      detail = await receptionApi.detail(item.veiculo_id);
    } catch {
      detail = null;
    }
  }

  // 2. Tenta localizar pela placa exata (ou placa anterior)
  if (!detail && validPlate(plateCandidate)) {
    try {
      const results = await receptionApi.search(plateCandidate, "placa");
      const exact = results.find(
        (r) => r.correspondencia === "exata" || r.correspondencia === "anterior",
      );
      if (exact) {
        detail = await receptionApi.detail(exact.id);
      }
    } catch {
      detail = null;
    }
  }

  // 3. Se ainda não existe na Recepção, precisa de placa válida para cadastrar
  if (!detail) {
    if (!validPlate(plateCandidate)) {
      return { status: "needs_plate" };
    }
    const newVehicleId = await receptionApi.saveVehicle({
      placa: plateCandidate,
      modelo: item.veiculo.trim().slice(0, 160),
      nome: item.cliente_nome.trim().slice(0, 200),
      telefone: item.telefone ?? "",
      cor: "",
      marca: "",
      ano: "",
      chassi: "",
      consentimento_whatsapp: false,
    });
    detail = await receptionApi.detail(newVehicleId);
    createdVehicle = true;
  }

  // 4. Verifica se já existe OS aberta para este veículo (evita violar índice oficina_os_uma_ativa)
  const existingOpenOs = detail.visitas.find(
    (visit) => visit.status !== "entregue",
  );
  let osId: string;
  let alreadyHadOpenOs = false;

  if (existingOpenOs) {
    osId = existingOpenOs.id;
    alreadyHadOpenOs = true;
  } else {
    const today = workshopDay();
    const parsedItems = parseScheduledServicesToItems(item.servico);
    const noteBase = overrides?.observacoes?.trim()
      ? overrides.observacoes.trim()
      : `Agendado na Programação Semanal (${formatShortDayLabel(item.data_prevista)}).`;

    osId = await receptionApi.createVisit({
      id: crypto.randomUUID(),
      veiculo_id: detail.id,
      data: `${today}T12:00:00-03:00`,
      km: overrides?.km?.trim() || "",
      status: "na_oficina",
      observacoes: noteBase,
      km_confirmado: false,
      itens: parsedItems.map((entry) => ({
        id: crypto.randomUUID(),
        tipo: entry.tipo,
        descricao: entry.descricao,
        valor: 0,
        garantia_dias: entry.garantiaDias,
      })),
      lembrete: null,
    });
  }

  // 5. Atualiza o card da Programação Semanal com status "na_oficina" e vínculos
  const updatedItem = await programacaoApi.patch(item.id, {
    status: "na_oficina",
    placa: detail.placa,
    veiculo_id: detail.id,
    os_id: osId,
  });

  return {
    status: "checked_in",
    vehicleId: detail.id,
    osId,
    alreadyHadOpenOs,
    createdVehicle,
    updatedItem,
  };
}

/**
 * Ao concluir um card na Programação Semanal, também registra a saída (entregue)
 * da OS aberta vinculada na Recepção para manter ambas as páginas sincronizadas.
 */
export async function completeProgramacaoAndRecepcao(
  item: ProgramacaoItem,
  receptionLink?: ProgramacaoReceptionLink | null,
): Promise<{ updatedItem: ProgramacaoItem; closedOs: boolean }> {
  const updatedItem = await programacaoApi.setStatus(item.id, "concluido");
  let closedOs = false;

  const targetOsId = receptionLink?.osId ?? item.os_id ?? null;
  const isOpen =
    receptionLink?.osStatus !== undefined && receptionLink?.osStatus !== null
      ? receptionLink.osStatus !== "entregue"
      : Boolean(targetOsId);

  if (targetOsId && isOpen) {
    try {
      await receptionApi.status(targetOsId, "entregue");
      closedOs = true;
    } catch {
      // Se a OS já foi entregue ou excluída, mantém o card concluído sem erro.
    }
  }

  return { updatedItem, closedOs };
}
