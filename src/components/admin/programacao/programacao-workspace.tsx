"use client";

import { useRouter } from "next/navigation";
import { adminTabHref } from "@/components/admin/admin-nav";
import { AdminNavShell } from "@/components/admin/admin-nav-shell";
import { ProgramacaoPanel } from "./programacao-panel";

export function ProgramacaoWorkspace({ initialWeek }: { initialWeek?: string }) {
  const router = useRouter();
  return (
    <AdminNavShell
      tab="programacao"
      onTabChange={(tab) => {
        if (tab !== "programacao") {
          router.push(adminTabHref(tab));
        }
      }}
    >
      <ProgramacaoPanel initialWeek={initialWeek} />
    </AdminNavShell>
  );
}
