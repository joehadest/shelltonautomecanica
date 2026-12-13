import { onlyDigits, maskPhone, maskPlaca } from "@/lib/masks";
import {
  PROGRAMACAO_TURNO_LABEL,
  type ProgramacaoItem,
  type ProgramacaoTurno,
} from "./types";

const WORKSHOP_TIMEZONE = "America/Sao_Paulo";

const workshopIsoFormatter = new Intl.DateTimeFormat("sv-SE", {
  timeZone: WORKSHOP_TIMEZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

const MONTH_SHORT = [
  "jan",
  "fev",
  "mar",
  "abr",
  "mai",
  "jun",
  "jul",
  "ago",
  "set",
  "out",
  "nov",
  "dez",
];

const WEEKDAY_SHORT = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];

const WEEKDAY_LONG = [
  "Domingo",
  "Segunda-feira",
  "Terça-feira",
  "Quarta-feira",
  "Quinta-feira",
  "Sexta-feira",
  "Sábado",
];

export interface WeekDayInfo {
  iso: string;
  dayOfWeek: number; // 0=Dom .. 6=Sáb
  weekdayShort: string;
  weekdayLong: string;
  dayNumber: string;
  dayMonth: string;
  isToday: boolean;
  isPast: boolean;
}

/** Retorna a data de hoje (YYYY-MM-DD) no fuso da oficina (America/Sao_Paulo). */
export function todayIso(now: Date = new Date()): string {
  return workshopIsoFormatter.format(now);
}

/** Valida formato YYYY-MM-DD real de calendário. */
export function isValidIsoDate(value: string | null | undefined): value is string {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
  return (
    date.getUTCFullYear() === y &&
    date.getUTCMonth() === m - 1 &&
    date.getUTCDate() === d
  );
}

/** Converte YYYY-MM-DD para Date ao meio-dia UTC (evita saltos de fuso/DST). */
export function parseIsoDate(iso: string): Date {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
}

export function formatIsoDate(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, "0");
  const d = String(date.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function addDays(iso: string, days: number): string {
  const date = parseIsoDate(iso);
  date.setUTCDate(date.getUTCDate() + days);
  return formatIsoDate(date);
}

/** Retorna a Segunda-feira (YYYY-MM-DD) da semana contendo `iso`. */
export function startOfWeekMonday(iso: string): string {
  const date = parseIsoDate(iso);
  const dow = date.getUTCDay(); // 0=Dom, 1=Seg .. 6=Sáb
  const diff = dow === 0 ? -6 : 1 - dow;
  date.setUTCDate(date.getUTCDate() + diff);
  return formatIsoDate(date);
}

/** Retorna os 6 dias de trabalho (Segunda a Sábado) de uma semana. */
export function getWeekDays(
  mondayIso: string,
  today: string = todayIso(),
): WeekDayInfo[] {
  return Array.from({ length: 6 }, (_, index) => {
    const iso = addDays(mondayIso, index);
    return buildDayInfo(iso, today);
  });
}

export function buildDayInfo(
  iso: string,
  today: string = todayIso(),
): WeekDayInfo {
  const date = parseIsoDate(iso);
  const dow = date.getUTCDay();
  const day = String(date.getUTCDate()).padStart(2, "0");
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  return {
    iso,
    dayOfWeek: dow,
    weekdayShort: WEEKDAY_SHORT[dow],
    weekdayLong: WEEKDAY_LONG[dow],
    dayNumber: day,
    dayMonth: `${day}/${month}`,
    isToday: iso === today,
    isPast: iso < today,
  };
}

/** Ex.: "14 dez — 19 dez" ou "30 nov — 05 dez" ou "28 dez 2026 — 02 jan 2027". */
export function formatWeekRangeLabel(mondayIso: string): string {
  const saturdayIso = addDays(mondayIso, 5);
  const start = parseIsoDate(mondayIso);
  const end = parseIsoDate(saturdayIso);
  const sDay = String(start.getUTCDate()).padStart(2, "0");
  const eDay = String(end.getUTCDate()).padStart(2, "0");
  const sMonth = MONTH_SHORT[start.getUTCMonth()];
  const eMonth = MONTH_SHORT[end.getUTCMonth()];
  const sYear = start.getUTCFullYear();
  const eYear = end.getUTCFullYear();

  if (sYear !== eYear) {
    return `${sDay} ${sMonth} ${sYear} — ${eDay} ${eMonth} ${eYear}`;
  }
  if (sMonth === eMonth) {
    return `${sDay} a ${eDay} de ${eMonth} ${eYear}`;
  }
  return `${sDay} ${sMonth} — ${eDay} ${eMonth} ${eYear}`;
}

/** Ex.: "Seg, 14/12" */
export function formatShortDayLabel(iso: string): string {
  const info = buildDayInfo(iso);
  return `${info.weekdayShort}, ${info.dayMonth}`;
}

/** Ex.: "segunda-feira, 14/12" */
export function formatFullDayLabel(iso: string): string {
  const info = buildDayInfo(iso);
  return `${info.weekdayLong.toLowerCase()}, ${info.dayMonth}`;
}

/** Diferença em semanas inteiras entre duas segundas-feiras. */
export function diffWeeks(targetMonday: string, baseMonday: string): number {
  const ms =
    parseIsoDate(targetMonday).getTime() - parseIsoDate(baseMonday).getTime();
  return Math.round(ms / (7 * 24 * 60 * 60 * 1000));
}

export function getWeekContextLabel(
  mondayIso: string,
  today: string = todayIso(),
): string {
  const currentMonday = startOfWeekMonday(today);
  const delta = diffWeeks(mondayIso, currentMonday);
  if (delta === 0) return "Esta semana";
  if (delta === 1) return "Próxima semana";
  if (delta === -1) return "Semana anterior";
  if (delta > 1) return `Daqui a ${delta} semanas`;
  return `Há ${Math.abs(delta)} semanas`;
}

/** Converte turno + horário em rótulo limpo para exibição no card. */
export function formatTurnoHorario(
  turno: ProgramacaoTurno,
  horario: string | null | undefined,
): string {
  const hora = horario?.trim() || "";
  if (turno === "horario") {
    return hora ? `Às ${hora}` : "Horário marcado";
  }
  if (hora) {
    return `${PROGRAMACAO_TURNO_LABEL[turno]} · ${hora}`;
  }
  return PROGRAMACAO_TURNO_LABEL[turno];
}

function sortWeight(item: ProgramacaoItem): number {
  if (item.turno === "horario" && item.horario && /^\d{2}:\d{2}$/.test(item.horario)) {
    const [h, m] = item.horario.split(":").map(Number);
    return h * 60 + m;
  }
  if (item.turno === "manha") {
    if (item.horario && /^\d{2}:\d{2}$/.test(item.horario)) {
      const [h, m] = item.horario.split(":").map(Number);
      return h * 60 + m;
    }
    return 8 * 60;
  }
  if (item.turno === "tarde") {
    if (item.horario && /^\d{2}:\d{2}$/.test(item.horario)) {
      const [h, m] = item.horario.split(":").map(Number);
      return h * 60 + m;
    }
    return 13 * 60 + 30;
  }
  return 23 * 60 + 59; // dia_todo ao final do dia
}

export function sortDayItems(items: ProgramacaoItem[]): ProgramacaoItem[] {
  return [...items].sort((a, b) => {
    const aCanceled = a.status === "cancelado" ? 1 : 0;
    const bCanceled = b.status === "cancelado" ? 1 : 0;
    if (aCanceled !== bCanceled) return aCanceled - bCanceled;

    const wDiff = sortWeight(a) - sortWeight(b);
    if (wDiff !== 0) return wDiff;

    return a.created_at.localeCompare(b.created_at);
  });
}

export function normalizeSearchText(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

export function matchesProgramacaoSearch(
  item: ProgramacaoItem,
  rawQuery: string,
): boolean {
  const query = normalizeSearchText(rawQuery);
  if (!query) return true;

  const combined = normalizeSearchText(
    [
      item.cliente_nome,
      item.veiculo,
      item.placa ?? "",
      item.servico,
      item.telefone ?? "",
    ].join(" "),
  );
  const combinedCompact = combined.replace(/[^a-z0-9]/g, "");

  const tokens = query.split(/\s+/).filter(Boolean);
  return tokens.every((token) => {
    if (combined.includes(token)) return true;
    const compactToken = token.replace(/[^a-z0-9]/g, "");
    return compactToken.length >= 2 && combinedCompact.includes(compactToken);
  });
}

export function formatStoredPhone(phone: string | null | undefined): string {
  if (!phone) return "";
  const digits = onlyDigits(phone);
  return digits ? maskPhone(digits) : phone;
}

export function formatStoredPlaca(placa: string | null | undefined): string {
  if (!placa) return "";
  return maskPlaca(placa);
}

/** Monta link do WhatsApp com mensagem pronta de confirmação/lembrete. */
export function buildWhatsappUrl(item: ProgramacaoItem): string | null {
  const digits = onlyDigits(item.telefone ?? "");
  if (digits.length < 10 || digits.length > 11) return null;

  const firstName = item.cliente_nome.trim().split(/\s+/)[0] || "cliente";
  const plateSuffix = item.placa ? ` (${formatStoredPlaca(item.placa)})` : "";
  const dayLabel = formatFullDayLabel(item.data_prevista);
  const period = formatTurnoHorario(item.turno, item.horario).toLowerCase();

  let message: string;
  if (item.status === "concluido") {
    message = `Olá, ${firstName}! Aqui é da Shellton Auto Mecânica. O serviço no seu ${item.veiculo}${plateSuffix} já foi concluído e o veículo está pronto para retirada. Qualquer dúvida, estamos à disposição!`;
  } else if (item.status === "na_oficina") {
    message = `Olá, ${firstName}! Aqui é da Shellton Auto Mecânica. Estamos acompanhando o serviço no seu ${item.veiculo}${plateSuffix} (${item.servico}). Qualquer novidade avisamos por aqui!`;
  } else {
    message = `Olá, ${firstName}! Tudo bem? Aqui é da Shellton Auto Mecânica. Passando para confirmar o agendamento do seu ${item.veiculo}${plateSuffix} para ${dayLabel} (${period}) — ${item.servico}. Pode confirmar para a gente?`;
  }

  return `https://wa.me/55${digits}?text=${encodeURIComponent(message)}`;
}

/** Valida horário opcional HH:MM (00:00 a 23:59). */
export function isValidTimeHHMM(value: string): boolean {
  return /^([01][0-9]|2[0-3]):[0-5][0-9]$/.test(value.trim());
}

/** Formata o rótulo completo de um veículo puxado da Recepção. */
export function formatKnownVehicleLabel(input: {
  marca?: string | null;
  modelo: string;
  ano?: number | null;
  cor?: string | null;
}): string {
  const modelo = input.modelo.trim();
  const marca = input.marca?.trim() || "";
  const base =
    marca &&
    !normalizeSearchText(modelo).startsWith(normalizeSearchText(marca) + " ")
      ? `${marca} ${modelo}`
      : modelo;
  const extras = [
    input.ano ? String(input.ano) : "",
    input.cor?.trim() || "",
  ].filter(Boolean);
  return extras.length > 0 ? `${base} · ${extras.join(" · ")}` : base;
}

/** Combina serviços selecionados (chips) e observações livres em um texto limpo. */
export function composeServiceSummary(
  selectedServices: string[],
  notes: string,
): string {
  const cleanSelected = selectedServices
    .map((s) => s.trim())
    .filter(Boolean);
  const cleanNotes = notes.trim();
  if (cleanSelected.length === 0) return cleanNotes;
  const joined = cleanSelected.join(" + ");
  return cleanNotes ? `${joined} — ${cleanNotes}` : joined;
}
