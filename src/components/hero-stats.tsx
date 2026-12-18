"use client";

import { useDB, getEstatisticasPorGrupo, useDBLoading } from "@/lib/store";

export function HeroStats() {
  const { estatisticas } = useDB();
  const loading = useDBLoading();
  const stats = getEstatisticasPorGrupo(estatisticas, "hero");

  if (loading) {
    return (
      <div className="ws-cluster" aria-busy="true">
        {[0, 1, 2, 3].map((i) => (
          <div
            key={i}
            className="h-24 animate-pulse rounded-[14px] border border-white/[0.07] bg-white/[0.03]"
          />
        ))}
      </div>
    );
  }

  if (stats.length === 0) return null;

  return (
    <div className="ws-cluster">
      {stats.map((stat, index) => (
        <div key={stat.id} className="ws-cluster-cell">
          <span className="ws-cluster-index" aria-hidden="true">
            {String(index + 1).padStart(2, "0")}
          </span>
          <p className="workshop-cluster-value">{stat.valor}</p>
          <p className="ws-cluster-label">{stat.rotulo}</p>
        </div>
      ))}
    </div>
  );
}
