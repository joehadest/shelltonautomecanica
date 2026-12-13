"use client";

import { useRouter } from "next/navigation";
import { adminTabHref } from "@/components/admin/admin-nav";
import { AdminNavShell } from "@/components/admin/admin-nav-shell";
import { ReceptionPanel } from "./reception-panel";

export function ReceptionWorkspace({ vehicleId }: { vehicleId?: string }) {
  const router = useRouter();
  return (
    <AdminNavShell
      tab="recepcao"
      onTabChange={(tab) => {
        if (tab !== "recepcao") router.push(adminTabHref(tab));
      }}
    >
      <ReceptionPanel initialVehicleId={vehicleId} />
    </AdminNavShell>
  );
}
