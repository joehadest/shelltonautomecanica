"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { adminTabHref } from "@/components/admin/admin-nav";
import { AdminNavShell } from "@/components/admin/admin-nav-shell";
import { useDB, getListaEspera } from "@/lib/store";
import { ReceptionPanel, type ReceptionView } from "./reception-panel";

export function ReceptionWorkspace({
  vehicleId,
  initialView = "veiculos",
  openNewOnLoad = false,
}: {
  vehicleId?: string;
  initialView?: ReceptionView;
  openNewOnLoad?: boolean;
}) {
  const router = useRouter();
  const { agendamentos } = useDB();
  const [openNewSignal, setOpenNewSignal] = useState(openNewOnLoad ? 1 : 0);

  const pendentes = agendamentos.filter((a) => a.status === "pendente").length;
  const listaEspera = getListaEspera(agendamentos).length;

  return (
    <AdminNavShell
      tab="recepcao"
      badges={{ agendamentos: pendentes, fila: listaEspera }}
      onNewVehicle={() => setOpenNewSignal((n) => n + 1)}
      onTabChange={(tab) => {
        if (tab !== "recepcao") router.push(adminTabHref(tab));
      }}
    >
      <ReceptionPanel
        initialVehicleId={vehicleId}
        initialView={initialView}
        openNewSignal={openNewSignal}
      />
    </AdminNavShell>
  );
}
