"use client";

import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { useDB, getServicosAtivos, useDBLoading } from "@/lib/store";
import { getServiceIcon } from "@/lib/icons";
import { SpotlightCard } from "@/components/ui/spotlight-card";

export function ServicesGrid() {
  const { servicos } = useDB();
  const loading = useDBLoading();
  const ativos = getServicosAtivos(servicos);

  if (loading) {
    return (
      <div className="ws-services-container">
        <div className="ws-services-grid" aria-busy="true">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <div
              key={i}
              className="h-56 animate-pulse rounded-2xl border border-white/[0.07] bg-white/[0.025]"
            />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="ws-services-container">
      <div className="ws-services-grid">
        {ativos.map((s, index) => {
          const Icon = getServiceIcon(s.icone);
          return (
            <SpotlightCard
              as="article"
              key={s.id}
              className="group ws-service-card"
            >
              <div className="ws-service-card-top">
                <span className="ws-service-icon">
                  <Icon className="size-6" strokeWidth={1.75} />
                </span>
                <span className="ws-service-index" aria-hidden="true">
                  {String(index + 1).padStart(2, "0")}
                </span>
              </div>

              <h3 className="ws-service-title">{s.titulo}</h3>
              <p className="ws-service-desc">{s.descricao}</p>

              <Link href="/agendamento" className="ws-service-cta">
                <span>Agendar este serviço</span>
                <ArrowUpRight className="size-4 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
              </Link>
            </SpotlightCard>
          );
        })}

        {ativos.length === 0 && (
          <p className="col-span-full py-8 text-center text-sm text-muted-foreground">
            Nenhum serviço cadastrado ainda.
          </p>
        )}
      </div>
    </div>
  );
}
