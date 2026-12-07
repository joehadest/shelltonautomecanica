import type { Metadata } from "next";
import { ReceptionWorkspace } from "@/components/admin/recepcao/reception-workspace";

export const metadata: Metadata = { title: "Recepção" };

export default async function ReceptionPage({
  searchParams,
}: {
  searchParams: Promise<{ veiculo?: string | string[] }>;
}) {
  const params = await searchParams;
  const id =
    typeof params.veiculo === "string" &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      params.veiculo,
    )
      ? params.veiculo
      : undefined;
  return <ReceptionWorkspace vehicleId={id} />;
}
