"use client";

import { useDB, getEstatisticasPorGrupo } from "@/lib/store";

export function SobreDestaque() {
  const { estatisticas } = useDB();
  const [destaque] = getEstatisticasPorGrupo(estatisticas, "sobre");

  if (!destaque) return null;

  return (
    <div className="ws-sobre-card">
      <p className="workshop-sobre-value">{destaque.valor}</p>
      <p className="text-sm leading-snug text-[#d4d8e2]">{destaque.rotulo}</p>
    </div>
  );
}
