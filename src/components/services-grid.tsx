"use client";

import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { useDB, getServicosAtivos, useDBLoading } from "@/lib/store";
import { getServiceIcon } from "@/lib/icons";


export function ServicesGrid() {
  const { servicos } = useDB();
  const loading = useDBLoading();
  const ativos = getServicosAtivos(servicos);

  if (loading) {
    return (
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 3xl:grid-cols-4">
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <div
            key={i}
            className="h-44 animate-pulse rounded-xl border border-border bg-card/60"
          />
        ))}
      </div>
    );
  }

  return (
    <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 3xl:grid-cols-4">
      {ativos.map((s) => {
        const Icon = getServiceIcon(s.icone);
        return (
          <article
            key={s.id}
            className="group relative flex flex-col border-t border-border py-6"
          >
            <div className="relative flex flex-1 flex-col">
              <div className="mb-5 inline-flex text-primary">
                <Icon className="size-7" />
              </div>
              <h3 className="mb-2 text-lg font-bold text-foreground">
                {s.titulo}
              </h3>
              <p className="flex-1 text-sm leading-relaxed text-muted-foreground">
                {s.descricao}
              </p>

              <Link
                href="/agendamento"
                className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-primary w-fit hover:underline"
              >
                Agendar
                <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" />
              </Link>
            </div>
          </article>
        );
      })}

      {ativos.length === 0 && (
        <p className="col-span-full text-center text-sm text-muted-foreground">
          Nenhum serviço cadastrado ainda.
        </p>
      )}
    </div>
  );
}
