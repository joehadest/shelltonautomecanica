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
  today = localDate(),
): boolean {
  return Boolean(
    (date && date <= today) || (km !== null && lastKm !== null && lastKm >= km),
  );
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
  const base = new Date(date + "T12:00:00");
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
    km: km === null ? "" : String(km + intervalKm),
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
