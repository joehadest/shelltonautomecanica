export function normalizePlate(value: string): string {
  return value.toUpperCase().replace(/[^A-Z0-9]/g, "");
}
export function validPlate(value: string): boolean {
  return /^[A-Z]{3}[0-9][A-Z0-9][0-9]{2}$/.test(normalizePlate(value));
}
export function normalizeVin(value: string): string {
  return value.toUpperCase().replace(/[^A-Z0-9]/g, "");
}
export function validVin(value: string): boolean {
  return /^[A-HJ-NPR-Z0-9]{17}$/.test(normalizeVin(value));
}
export function localDate(date = new Date()): string {
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("-");
}
const workshopCalendar = new Intl.DateTimeFormat("sv-SE", {
  timeZone: "America/Sao_Paulo",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});
export function workshopDay(value: string | Date = new Date()): string {
  return workshopCalendar.format(new Date(value));
}
export function warrantyEnd(completed: string, days: number): string {
  const end = new Date(workshopDay(completed) + "T12:00:00Z");
  end.setUTCDate(end.getUTCDate() + days);
  return end.toISOString().slice(0, 10);
}
export function displayDate(value: string): string {
  return new Date(
    value.length === 10 ? value + "T12:00:00" : value,
  ).toLocaleDateString("pt-BR");
}
export function kmLabel(value: number | null): string {
  return value === null
    ? "Km não informado"
    : value.toLocaleString("pt-BR") + " km";
}
export function reminderDue(
  date: string | null,
  km: number | null,
  lastKm: number | null,
  today = workshopDay(),
): boolean {
  return Boolean(
    (date && date <= today) || (km !== null && lastKm !== null && lastKm >= km),
  );
}

export type ReminderState = "concluido" | "vencido" | "proximo" | "em_dia";

export interface ReminderSummary {
  state: ReminderState;
  label: string;
  detail: string;
  daysRemaining: number | null;
  kmRemaining: number | null;
  dueByDate: boolean;
  dueByKm: boolean;
}

export const OIL_INTERVAL_PRESETS = [
  {
    id: "mineral-6m-5k",
    label: "Mineral",
    shortLabel: "6 meses ou 5.000 km",
    months: 6,
    km: 5000,
  },
  {
    id: "semi-6m-7500",
    label: "Semissintético",
    shortLabel: "6 meses ou 7.500 km",
    months: 6,
    km: 7500,
  },
  {
    id: "sintetico-6m-10k",
    label: "Sintético",
    shortLabel: "6 meses ou 10.000 km",
    months: 6,
    km: 10000,
  },
  {
    id: "longa-12m-10k",
    label: "Longa duração",
    shortLabel: "12 meses ou 10.000 km",
    months: 12,
    km: 10000,
  },
] as const;

export function isOilServiceType(value: string): boolean {
  return /^troca de [oó]leo/i.test(value.trim());
}

export function formatOilReminderType(oilLabel: string): string {
  return `Troca de óleo · ${oilLabel}`;
}

export function diffDaysIso(targetDate: string, baseDate: string): number {
  const target = new Date(targetDate + "T12:00:00Z").getTime();
  const base = new Date(baseDate + "T12:00:00Z").getTime();
  return Math.round((target - base) / 86_400_000);
}

export function reminderSummary(
  reminder: {
    data_prevista: string | null;
    km_previsto: number | null;
    enviado?: boolean;
  },
  currentKm: number | null,
  today = workshopDay(),
): ReminderSummary {
  const daysRemaining = reminder.data_prevista
    ? diffDaysIso(reminder.data_prevista, today)
    : null;
  const kmRemaining =
    reminder.km_previsto !== null && currentKm !== null
      ? reminder.km_previsto - currentKm
      : null;

  const dueByDate = daysRemaining !== null && daysRemaining <= 0;
  const dueByKm = kmRemaining !== null && kmRemaining <= 0;

  if (reminder.enviado) {
    return {
      state: "concluido",
      label: "Contato realizado",
      detail: "Cliente avisado sobre o retorno.",
      daysRemaining,
      kmRemaining,
      dueByDate,
      dueByKm,
    };
  }

  const parts: string[] = [];
  if (daysRemaining !== null) {
    if (daysRemaining === 0) parts.push("Vence hoje");
    else if (daysRemaining < 0) {
      const abs = Math.abs(daysRemaining);
      parts.push(`Vencido há ${abs} ${abs === 1 ? "dia" : "dias"}`);
    } else if (daysRemaining <= 30) {
      parts.push(
        `Vence em ${daysRemaining} ${daysRemaining === 1 ? "dia" : "dias"}`,
      );
    } else {
      parts.push(`Em ${daysRemaining} dias`);
    }
  }
  if (kmRemaining !== null) {
    if (kmRemaining === 0) parts.push("Km atingido");
    else if (kmRemaining < 0) {
      parts.push(
        `Passou ${Math.abs(kmRemaining).toLocaleString("pt-BR")} km`,
      );
    } else {
      parts.push(`Faltam ${kmRemaining.toLocaleString("pt-BR")} km`);
    }
  }

  if (dueByDate || dueByKm) {
    return {
      state: "vencido",
      label: "Prazo atingido",
      detail: parts.join(" · ") || "Prazo atingido",
      daysRemaining,
      kmRemaining,
      dueByDate,
      dueByKm,
    };
  }

  const soonByDate = daysRemaining !== null && daysRemaining <= 30;
  const soonByKm = kmRemaining !== null && kmRemaining <= 1000;
  if (soonByDate || soonByKm) {
    return {
      state: "proximo",
      label: "Próximo",
      detail: parts.join(" · ") || "Próximo do vencimento",
      daysRemaining,
      kmRemaining,
      dueByDate,
      dueByKm,
    };
  }

  return {
    state: "em_dia",
    label: "Em dia",
    detail: parts.join(" · ") || "Acompanhamento ativo",
    daysRemaining,
    kmRemaining,
    dueByDate,
    dueByKm,
  };
}

export function pickPrimaryReminder<
  T extends {
    id: string;
    tipo: string;
    data_prevista: string | null;
    km_previsto: number | null;
    enviado: boolean;
  },
>(reminders: T[], currentKm: number | null, today = workshopDay()): T | undefined {
  const pending = reminders.filter((item) => !item.enviado);
  if (pending.length <= 1) return pending[0];
  const rank: Record<ReminderState, number> = {
    vencido: 0,
    proximo: 1,
    em_dia: 2,
    concluido: 3,
  };
  return [...pending].sort((a, b) => {
    const sumA = reminderSummary(a, currentKm, today);
    const sumB = reminderSummary(b, currentKm, today);
    if (rank[sumA.state] !== rank[sumB.state]) {
      return rank[sumA.state] - rank[sumB.state];
    }
    const isOilA = /óleo|oleo/i.test(a.tipo) ? 0 : 1;
    const isOilB = /óleo|oleo/i.test(b.tipo) ? 0 : 1;
    if (isOilA !== isOilB) return isOilA - isOilB;
    if (a.data_prevista && b.data_prevista && a.data_prevista !== b.data_prevista) {
      return a.data_prevista.localeCompare(b.data_prevista);
    }
    if (a.data_prevista && !b.data_prevista) return -1;
    if (!a.data_prevista && b.data_prevista) return 1;
    return (a.km_previsto ?? Infinity) - (b.km_previsto ?? Infinity);
  })[0];
}
export function whatsappUrl(
  phone: string | null,
  consent: boolean,
  message: string,
): string | null {
  const digits = (phone ?? "").replace(/\D/g, "");
  return consent && /^\d{10,11}$/.test(digits)
    ? `https://wa.me/55${digits}?text=${encodeURIComponent(message)}`
    : null;
}
export function readVehicleQr(text: string, origin: string): string | null {
  try {
    const url = new URL(text);
    const id = url.searchParams.get("veiculo");
    return url.origin === origin &&
      url.pathname === "/admin/dashboard/recepcao" &&
      id &&
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)
      ? id
      : null;
  } catch {
    return null;
  }
}
export function extractPlate(text: string): string | null {
  const candidates = text
    .toUpperCase()
    .match(/\b[A-Z]{3}[ -]?[0-9][A-Z0-9][0-9]{2}\b/g);
  return candidates?.map(normalizePlate).find(validPlate) ?? null;
}
export function extractVin(text: string): string | null {
  return text.toUpperCase().match(/\b[A-HJ-NPR-Z0-9]{17}\b/)?.[0] ?? null;
}

export function nextMaintenance(
  date: string,
  km: number | null,
  months = 6,
  intervalKm = 10000,
) {
  const validKm =
    km !== null && Number.isFinite(km) && km >= 0
      ? String(Math.round(km) + intervalKm)
      : "";
  const base = new Date(date + "T12:00:00");
  if (!date || Number.isNaN(base.getTime())) {
    return { date: "", km: validKm };
  }
  const day = base.getDate();
  base.setDate(1);
  base.setMonth(base.getMonth() + months);
  const lastDay = new Date(
    base.getFullYear(),
    base.getMonth() + 1,
    0,
  ).getDate();
  base.setDate(Math.min(day, lastDay));
  return {
    date: localDate(base),
    km: validKm,
  };
}

export function safeAdminReturnPath(value: string | null): string {
  const fallback = "/admin/dashboard";
  if (!value) return fallback;
  try {
    const url = new URL(value, "https://admin.internal");
    return url.origin === "https://admin.internal" &&
      (url.pathname === fallback || url.pathname.startsWith(fallback + "/"))
      ? url.pathname + url.search
      : fallback;
  } catch {
    return fallback;
  }
}
