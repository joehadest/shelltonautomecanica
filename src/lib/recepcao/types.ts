export interface Cliente {
  id: string;
  nome: string | null;
  telefone: string | null;
  consentimento_whatsapp: boolean;
  consentimento_em: string | null;
  updated_at: string;
  anonimizado_em: string | null;
}
export interface Veiculo {
  id: string;
  placa: string;
  chassi: string | null;
  modelo: string;
  marca: string | null;
  ano: number | null;
  cor: string | null;
  cliente_atual_id: string | null;
  updated_at: string;
  created_at: string;
  cliente: Cliente | null;
}
export const OS_STATUS = {
  na_oficina: "Na oficina",
  em_servico: "Em serviço",
  aguardando_peca: "Aguardando peça",
  pronto: "Pronto para retirada",
  entregue: "Entregue",
} as const;
export type OsStatus = keyof typeof OS_STATUS;
export interface ItemOS {
  id?: string;
  tipo: "servico" | "peca";
  descricao: string;
  valor: number;
  garantia_dias: number;
}
export interface Visita {
  id: string;
  veiculo_id: string;
  cliente_id: string | null;
  cliente: Cliente | null;
  data: string;
  km: number | null;
  km_confirmado: boolean;
  status: OsStatus;
  observacoes: string | null;
  valor: number | null;
  saida_em?: string | null;
  gestao_revisao?: number;
  garantia_origem?: {
    os_id: string;
    item_id: string;
    descricao: string;
    validade: string;
  } | null;
  origem_legado?: string | null;
  concluida_em: string | null;
  itens: ItemOS[];
}
export type FiltroVeiculos =
  "todos" | "oficina" | "entregues" | "retornos" | "garantia";
export interface VeiculoLista {
  id: string;
  placa: string;
  modelo: string;
  cliente: string | null;
  status: OsStatus | null;
  data: string | null;
  saida_em: string | null;
  servicos: string | null;
  quantidade: number;
  validade: string | null;
  retorno_garantia: string | null;
}
export interface Lembrete {
  id: string;
  veiculo_id: string;
  os_id?: string | null;
  tipo: string;
  data_prevista: string | null;
  km_previsto: number | null;
  enviado: boolean;
  enviado_em?: string | null;
  created_at?: string;
}
export interface Anexo {
  id: string;
  tipo: "documento" | "chassi" | "entrada";
  nome: string;
  caminho: string;
  mime: string;
}
export interface VeiculoDetalhe extends Veiculo {
  visitas: Visita[];
  placas: { placa: string; ate: string }[];
  lembretes: Lembrete[];
  anexos: Anexo[];
}
export interface ResultadoBusca extends Veiculo {
  ultima_visita: Visita | null;
  correspondencia: "exata" | "anterior" | "parecida";
}
export interface PainelRecepcao {
  total_veiculos: number;
  ativos: (Visita & { veiculo: Veiculo })[];
  lembretes: (Lembrete & {
    veiculo: Veiculo;
    cliente: Cliente | null;
    ultimo_km: number | null;
  })[];
  retornos: (Veiculo & { ultima_data: string })[];
}
export interface VeiculoForm {
  cliente_updated_at?: string;
  trocar_proprietario?: boolean;
  id?: string;
  updated_at?: string;
  placa: string;
  modelo: string;
  telefone: string;
  nome: string;
  cor: string;
  marca: string;
  ano: string;
  chassi: string;
  consentimento_whatsapp: boolean;
}
