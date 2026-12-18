import type { Metadata } from "next";
import { ProgramacaoWorkspace } from "@/components/admin/programacao/programacao-workspace";
import { isValidIsoDate } from "@/lib/programacao/utils";

export const metadata: Metadata = { title: "Programação semanal" };

export default async function ProgramacaoPage({
  searchParams,
}: {
  searchParams: Promise<{ semana?: string | string[] }>;
}) {
  const params = await searchParams;
  const raw = typeof params.semana === "string" ? params.semana : undefined;
  const initialWeek = isValidIsoDate(raw) ? raw : undefined;
  return <ProgramacaoWorkspace initialWeek={initialWeek} />;
}
