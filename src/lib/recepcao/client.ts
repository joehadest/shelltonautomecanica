"use client";

import { createClient } from "@/lib/supabase/client";
import type {
  Anexo,
  PainelRecepcao,
  FiltroVeiculos,
  VeiculoLista,
  ResultadoBusca,
  VeiculoDetalhe,
  VeiculoForm,
  Visita,
} from "./types";

const db = createClient();
export class ReceptionSetupError extends Error {}

function failure(error: { message: string; code?: string } | null) {
  if (!error) return;
  if (["PGRST202", "PGRST205", "42P01", "42883"].includes(error.code ?? "")) {
    throw new ReceptionSetupError(
      "O banco da recepção precisa ser instalado no Supabase.",
    );
  }
  if (error.code === "23505") {
    if (error.message.includes("chassi"))
      throw new Error("Este chassi já pertence a outro cadastro.");
    if (error.message.includes("uma_ativa"))
      throw new Error("Este veículo já tem um atendimento aberto.");
    throw new Error(
      "Esta placa já está cadastrada. Busque o veículo antes de continuar.",
    );
  }
  throw new Error(error.message);
}

async function rpc<T>(
  name: string,
  parameters: Record<string, unknown> = {},
): Promise<T> {
  const { data, error } = await db.rpc(name, parameters);
  failure(error);
  return data as T;
}
export const receptionApi = {
  list: (filter: FiltroVeiculos, offset: number) =>
    rpc<VeiculoLista[]>("oficina_listar_veiculos", {
      p_filtro: filter,
      p_inicio: offset,
    }),
  addItems: (
    vehicle: string,
    visit: string,
    items: Record<string, unknown>[],
  ) =>
    rpc<void>("oficina_adicionar_itens", {
      p_veiculo: vehicle,
      p_os: visit,
      p_itens: items,
    }),
  warrantyReturn: (data: Record<string, unknown>, item: string) =>
    rpc<string>("oficina_retorno_garantia", { p_dados: data, p_item: item }),
  panel: () => rpc<PainelRecepcao>("oficina_painel"),
  search: (term: string, mode: string) =>
    rpc<ResultadoBusca[]>("oficina_buscar", { p_termo: term, p_modo: mode }),
  importLegacy: (id: string) =>
    rpc<{ importados: number; ignorados: number }>("oficina_importar_fila", {
      p_id: id,
    }),
  detail: (id: string) => rpc<VeiculoDetalhe>("oficina_detalhe", { p_id: id }),
  saveVehicle: (data: VeiculoForm) =>
    rpc<string>("oficina_salvar_veiculo", { p_dados: data }),
  async deleteVehicle(id: string, updatedAt: string) {
    try {
      return await rpc<boolean>("oficina_excluir_veiculo", {
        p_id: id,
        p_atualizado_em: updatedAt,
      });
    } catch (error) {
      if (error instanceof ReceptionSetupError)
        throw new Error(
          "A exclusão de veículos precisa ser ativada no Supabase.",
        );
      throw error;
    }
  },
  async cleanupDeletedVehicleFiles(vehicleId?: string) {
    const paths = await rpc<string[]>("oficina_listar_arquivos_excluidos", {
      p_veiculo_id: vehicleId ?? null,
    });
    let done = true;
    for (let offset = 0; offset < paths.length; offset += 100) {
      const batch = paths.slice(offset, offset + 100);
      await db.storage.from("oficina-anexos").remove(batch);
      const removed = await rpc<boolean>("oficina_concluir_exclusao_arquivos", {
        p_caminhos: batch,
      });
      done &&= removed;
    }
    return done;
  },
  createVisit: (data: Record<string, unknown>) =>
    rpc<string>("oficina_criar_os", { p_dados: data }),
  editVisit(
    visit: Visita,
    input: {
      entrada: string;
      saida: string;
      km: string;
      observacoes: string;
      kmConfirmado: boolean;
    },
  ) {
    const cleanKm = input.km.replace(/\D/g, "");
    return rpc<void>("oficina_editar_entrada", {
      p_veiculo: visit.veiculo_id,
      p_os: visit.id,
      p_revisao: visit.gestao_revisao ?? 0,
      p_entrada: input.entrada,
      p_saida: input.saida || null,
      p_km: cleanKm === "" ? null : Number(cleanKm),
      p_observacoes: input.observacoes,
      p_km_confirmado: input.kmConfirmado,
    });
  },
  deleteVisit: (visit: Visita) =>
    rpc<boolean>("oficina_excluir_entrada", {
      p_veiculo: visit.veiculo_id,
      p_os: visit.id,
      p_revisao: visit.gestao_revisao ?? 0,
    }),
  async deleteService(vehicleId: string, visitId: string, itemId: string) {
    try {
      return await rpc<boolean>("oficina_excluir_servico", {
        p_veiculo_id: vehicleId,
        p_os_id: visitId,
        p_item_id: itemId,
      });
    } catch (error) {
      if (error instanceof ReceptionSetupError)
        throw new Error(
          "A exclusão de serviços precisa ser ativada no Supabase.",
        );
      throw error;
    }
  },
  status: (id: string, status: string) =>
    rpc<void>("oficina_status_os", { p_id: id, p_status: status }),
  reminder: (data: Record<string, unknown>) =>
    rpc<string>("oficina_salvar_lembrete", { p_dados: data }),
  async updateReminder(data: Record<string, unknown>) {
    try {
      return await rpc<void>("oficina_atualizar_lembrete", { p_dados: data });
    } catch (error) {
      if (error instanceof ReceptionSetupError) {
        throw new Error(
          "A edição de lembretes precisa ser ativada no Supabase (migração 20261218_gerenciar_lembretes.sql).",
        );
      }
      throw error;
    }
  },
  async deleteReminder(vehicleId: string, id: string) {
    try {
      return await rpc<boolean>("oficina_excluir_lembrete", {
        p_veiculo_id: vehicleId,
        p_id: id,
      });
    } catch (error) {
      if (error instanceof ReceptionSetupError) {
        throw new Error(
          "A exclusão de lembretes precisa ser ativada no Supabase (migração 20261218_gerenciar_lembretes.sql).",
        );
      }
      throw error;
    }
  },
  contact: (id: string) => rpc<void>("oficina_marcar_contato", { p_id: id }),
  async upload(
    vehicle: string,
    file: File,
    kind: Anexo["tipo"],
    visitId?: string,
  ) {
    const extensions: Record<string, string> = {
      "image/jpeg": "jpg",
      "image/png": "png",
      "image/webp": "webp",
      "application/pdf": "pdf",
    };
    if (!extensions[file.type] || file.size > 10 * 1024 * 1024 || !file.size) {
      throw new Error("Escolha uma imagem JPG, PNG, WebP ou PDF de até 10 MB.");
    }
    const id = crypto.randomUUID();
    const path = `${vehicle}/${id}.${extensions[file.type]}`;
    const { error } = await db.storage
      .from("oficina-anexos")
      .upload(path, file, { contentType: file.type, upsert: false });
    failure(error);
    try {
      await rpc("oficina_registrar_anexo", {
        p_dados: {
          id,
          veiculo_id: vehicle,
          os_id: visitId ?? null,
          tipo: kind,
          nome: file.name.slice(0, 255),
          caminho: path,
          mime: file.type,
        },
      });
    } catch (error) {
      await db.storage.from("oficina-anexos").remove([path]);
      throw error;
    }
  },
  async attachment(path: string) {
    const { data, error } = await db.storage
      .from("oficina-anexos")
      .createSignedUrl(path, 60);
    failure(error);
    if (!data) throw new Error("Não foi possível abrir o anexo.");
    return data.signedUrl;
  },
  async anonymize(clientId: string) {
    const paths = await rpc<string[]>("oficina_anonimizar_cliente", {
      p_id: clientId,
    });
    if (paths.length) {
      const { error } = await db.storage.from("oficina-anexos").remove(paths);
      if (error)
        throw new Error(
          "Cliente anonimizado. A remoção de anexos ficou pendente. Clique novamente em anonimizar para concluir.",
        );
    }
    await rpc("oficina_concluir_anonimizacao", { p_id: clientId });
  },
};
