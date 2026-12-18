import type { Metadata } from "next";
import { ReceptionWorkspace } from "@/components/admin/recepcao/reception-workspace";
import type { ReceptionView } from "@/components/admin/recepcao/reception-panel";

export const metadata: Metadata = { title: "Recepção" };

const VALID_VIEWS: ReceptionView[] = ["veiculos", "lembretes", "busca"];

export default async function ReceptionPage({
  searchParams,
}: {
  searchParams: Promise<{
    veiculo?: string | string[];
    aba?: string | string[];
    novo?: string | string[];
  }>;
}) {
  const params = await searchParams;
  const id =
    typeof params.veiculo === "string" &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      params.veiculo,
    )
      ? params.veiculo
      : undefined;
  const initialView: ReceptionView =
    typeof params.aba === "string" &&
    VALID_VIEWS.includes(params.aba as ReceptionView)
      ? (params.aba as ReceptionView)
      : "veiculos";
  const openNewOnLoad = params.novo === "1";

  return (
    <ReceptionWorkspace
      vehicleId={id}
      initialView={initialView}
      openNewOnLoad={openNewOnLoad}
    />
  );
}
