export type ProgramacaoStatus =
  | "agendado"
  | "confirmado"
  | "na_oficina"
  | "concluido"
  | "cancelado";

export type ProgramacaoTurno = "manha" | "tarde" | "dia_todo" | "horario";

export interface ProgramacaoItem {
  id: string;
  data_prevista: string; // YYYY-MM-DD
  turno: ProgramacaoTurno;
  horario: string | null; // HH:MM
  veiculo: string;
  placa: string | null;
  cliente_nome: string;
  telefone: string | null;
  servico: string;
  status: ProgramacaoStatus;
  veiculo_id?: string | null;
  os_id?: string | null;
  created_at: string;
  updated_at: string;
}

export interface ProgramacaoInput {
  data_prevista: string;
  turno: ProgramacaoTurno;
  horario?: string | null;
  veiculo: string;
  placa?: string | null;
  cliente_nome: string;
  telefone?: string | null;
  servico: string;
  status?: ProgramacaoStatus;
  veiculo_id?: string | null;
  os_id?: string | null;
}

export const PROGRAMACAO_STATUS_ORDER: ProgramacaoStatus[] = [
  "agendado",
  "confirmado",
  "na_oficina",
  "concluido",
  "cancelado",
];

export const PROGRAMACAO_STATUS_LABEL: Record<ProgramacaoStatus, string> = {
  agendado: "Agendado",
  confirmado: "Confirmado",
  na_oficina: "Na oficina",
  concluido: "Concluído",
  cancelado: "Cancelado",
};

export const PROGRAMACAO_STATUS_NEXT: Partial<
  Record<ProgramacaoStatus, { status: ProgramacaoStatus; label: string }>
> = {
  agendado: { status: "confirmado", label: "Confirmar" },
  confirmado: { status: "na_oficina", label: "Chegou" },
  na_oficina: { status: "concluido", label: "Concluir" },
};

export const PROGRAMACAO_TURNO_LABEL: Record<ProgramacaoTurno, string> = {
  manha: "Manhã",
  tarde: "Tarde",
  dia_todo: "Dia todo",
  horario: "Horário",
};

export const PROGRAMACAO_TURNO_OPTIONS: {
  value: ProgramacaoTurno;
  label: string;
  hint: string;
}[] = [
  { value: "manha", label: "Manhã", hint: "Entrega pela manhã" },
  { value: "tarde", label: "Tarde", hint: "Entrega à tarde" },
  { value: "dia_todo", label: "Dia todo", hint: "Sem horário fixo" },
  { value: "horario", label: "Horário", hint: "Hora marcada" },
];
