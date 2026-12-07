"use client";

import { useRouter } from "next/navigation";
import { AdminNavShell } from "@/components/admin/admin-nav-shell";
import { ReceptionPanel } from "./reception-panel";

export function ReceptionWorkspace({ vehicleId }: { vehicleId?: string }) {
  const router = useRouter();
  return (
    <AdminNavShell
      tab="recepcao"
      onTabChange={(tab) => {
        if (tab !== "recepcao") router.push("/admin/dashboard?secao=" + tab);
      }}
    >
      <ReceptionPanel initialVehicleId={vehicleId} />
    </AdminNavShell>
  );
}
