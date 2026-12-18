"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import {
  ArrowUpRight,
  ArrowRight,
  Plus,
  CalendarClock,
  CarFront,
  Clock3,
  CheckCheck,
  Inbox,
  FileText,
  CalendarDays,
  CalendarRange,
  Activity,
  Wrench,
  Droplets,
} from "lucide-react";
import { adminTabHref, type AdminTab } from "./admin-nav";
import { Badge } from "@/components/ui/badge";
import { useDB, useDBLoading, getFilaAtiva, getListaEspera } from "@/lib/store";
import { resolveAgenda } from "@/lib/agenda-defaults";
import { formatDateTime } from "@/lib/utils";
import { FILA_STATUS_LABEL, AGENDAMENTO_STATUS_LABEL } from "@/lib/types";

export function OverviewPanel() {
  const router = useRouter();
  const { agendamentos, fila, agendaConfig } = useDB();
  const loading = useDBLoading();
  const pending = agendamentos.filter((a) => a.status === "pendente");
  const waiting = getListaEspera(agendamentos);
  const active = getFilaAtiva(fila);
  const config = resolveAgenda(agendaConfig);
  const free = Math.max(0, config.capacidade - active.length);
  const ready = active.filter((item) => item.status === "pronto");
  const occupancy =
    config.capacidade > 0
      ? Math.min(100, Math.round((active.length / config.capacidade) * 100))
      : 0;
  const recent = [...agendamentos]
    .sort(
      (a, b) =>
        new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
    )
    .slice(0, 5);
  const metrics = [
    {
      title: "Solicitações pendentes",
      value: pending.length,
      note: "Aguardando sua aprovação",
      icon: Inbox,
      section: "agendamentos" as AdminTab,
      tone: "red",
    },
    {
      title: "Veículos na fila",
      value: active.length,
      note: `${free} vaga${free === 1 ? " disponível" : "s disponíveis"} no pátio`,
      icon: CarFront,
      section: "fila" as AdminTab,
      tone: "neutral",
    },
    {
      title: "Lista de espera",
      value: waiting.length,
      note: "Aguardando liberação de vaga",
      icon: Clock3,
      section: "fila" as AdminTab,
      tone: "amber",
    },
    {
      title: "Prontos para retirada",
      value: ready.length,
      note: "Serviços concluídos na fila",
      icon: CheckCheck,
      section: "fila" as AdminTab,
      tone: "green",
    },
  ];
  const weekdays = Array.from({ length: 7 }, (_, index) => {
    const date = new Date();
    date.setDate(date.getDate() - 6 + index);
    const day = date.toLocaleDateString("en-CA", {
      timeZone: "America/Sao_Paulo",
    });
    return {
      label: date
        .toLocaleDateString("pt-BR", {
          weekday: "short",
          timeZone: "America/Sao_Paulo",
        })
        .replace(".", ""),
      date: date.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" }),
      count: agendamentos.filter(
        (a) =>
          new Date(a.created_at).toLocaleDateString("en-CA", {
            timeZone: "America/Sao_Paulo",
          }) === day,
      ).length,
    };
  });
  const max = Math.max(1, ...weekdays.map((day) => day.count));
  const totalWeek = weekdays.reduce((total, day) => total + day.count, 0);
  function go(section: AdminTab | "lembretes") {
    if (section === "lembretes") {
      router.push("/admin/dashboard/recepcao?aba=lembretes");
    } else {
      router.push(adminTabHref(section));
    }
  }
  return (
    <div className="workspace-overview">
      <section className="overview-welcome">
        <div className="overview-welcome-copy">
          <span className="overview-kicker">
            <span /> CONTROLE DA OPERAÇÃO
          </span>
          <h2>
            Sua oficina,
            <br />
            em movimento<span>.</span>
          </h2>
          <p>
            Do primeiro atendimento à entrega.
            <br />
            Tudo o que você precisa, no mesmo lugar.
          </p>
          <button type="button" onClick={() => go("recepcao")}>
            <Plus size={16} /> Receber veículo <ArrowUpRight size={16} />
          </button>
        </div>
        <div className="overview-welcome-art" aria-hidden="true">
          <div />
          <Image
            src="/shellton-brake-3d.webp"
            loading="eager"
            alt=""
            width={410}
            height={410}
          />
          <span>SHELLTON / AUTO MECÂNICA</span>
        </div>
        <div className="overview-capacity">
          <p>
            OCUPAÇÃO DO PÁTIO <CarFront size={16} />
          </p>
          <div className="overview-capacity-value">
            <strong>
              {active.length}
              <span>/{config.capacidade}</span>
            </strong>
            <span>veículos</span>
          </div>
          <div
            className="overview-meter"
            role="progressbar"
            aria-label="Ocupação do pátio"
            aria-valuenow={occupancy}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            <span style={{ width: occupancy + "%" }} />
          </div>
          <p className="overview-capacity-note">
            <span />
            {free} vaga{free === 1 ? " livre" : "s livres"}
          </p>
          <button type="button" onClick={() => go("agenda")}>
            Gerenciar capacidade <ArrowRight size={14} />
          </button>
        </div>
      </section>
      <div className="overview-metrics">
        {metrics.map((item) => (
          <button
            key={item.title}
            type="button"
            data-tone={item.tone}
            className="overview-metric"
            onClick={() => go(item.section)}
          >
            <div>
              <span>{item.title}</span>
              <item.icon size={17} />
            </div>
            <strong>{item.value.toString().padStart(2, "0")}</strong>
            <p>
              {item.note}
              <ArrowUpRight size={13} />
            </p>
          </button>
        ))}
      </div>
      <div className="overview-columns">
        <section className="overview-section">
          <header>
            <div>
              <span className="overview-section-icon">
                <CalendarClock size={18} />
              </span>
              <h3>Últimas solicitações</h3>
            </div>
            <button type="button" onClick={() => go("agendamentos")}>
              Ver todas <ArrowUpRight size={14} />
            </button>
          </header>
          {loading ? (
            <div className="overview-recent" role="status" aria-label="Carregando solicitações">
              {[0, 1, 2].map((idx) => (
                <div key={idx} className="h-14 animate-pulse rounded-lg bg-[var(--admin-soft)]" />
              ))}
            </div>
          ) : recent.length ? (
            <div className="overview-recent">
              {recent.map((item) => (
                <div key={item.id}>
                  <span className="overview-initial">
                    {item.cliente_nome.slice(0, 1).toUpperCase()}
                  </span>
                  <div>
                    <strong>{item.cliente_nome}</strong>
                    <p>{item.servico_nome}</p>
                  </div>
                  <div className="overview-row-meta">
                    <Badge
                      variant={
                        item.status === "pendente" ||
                        item.status === "em_espera"
                          ? "warning"
                          : item.status === "aprovado"
                            ? "success"
                            : "danger"
                      }
                    >
                      {AGENDAMENTO_STATUS_LABEL[item.status]}
                    </Badge>
                    <small>{formatDateTime(item.created_at)}</small>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="overview-empty">
              <Inbox size={28} />
              <strong>Por aqui, tudo tranquilo.</strong>
              <p>Novos pedidos de agendamento aparecerão aqui.</p>
            </div>
          )}
        </section>
        <section className="overview-section overview-week">
          <header>
            <div>
              <span className="overview-section-icon">
                <Activity size={18} />
              </span>
              <h3>Últimos 7 dias</h3>
            </div>
            <span className="overview-period">Agendamentos</span>
          </header>
          <div className="overview-week-total">
            <strong>{totalWeek}</strong>
            <span>solicitações recebidas</span>
          </div>
          <div
            className="overview-chart"
            role="img"
            aria-label={weekdays
              .map((day) => `${day.date}: ${day.count} solicitações`)
              .join("; ")}
          >
            {weekdays.map((day, index) => (
              <div key={day.date} title={`${day.date}: ${day.count}`}>
                <div>
                  <span
                    data-today={index === 6}
                    style={{
                      height: day.count
                        ? Math.max(7, (day.count / max) * 100) + "%"
                        : "3px",
                    }}
                  />
                </div>
                <small>{day.label}</small>
              </div>
            ))}
          </div>
        </section>
        <section className="overview-section">
          <header>
            <div>
              <span className="overview-section-icon">
                <Wrench size={18} />
              </span>
              <h3>No chão da oficina</h3>
            </div>
            <button type="button" onClick={() => go("fila")}>
              Abrir fila <ArrowUpRight size={14} />
            </button>
          </header>
          {loading ? (
            <div className="overview-recent" role="status" aria-label="Carregando fila">
              {[0, 1, 2].map((idx) => (
                <div key={idx} className="h-14 animate-pulse rounded-lg bg-[var(--admin-soft)]" />
              ))}
            </div>
          ) : active.length ? (
            <div className="overview-recent">
              {active.slice(0, 4).map((item, index) => (
                <div key={item.id}>
                  <span className="overview-position">
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  <div>
                    <strong>{item.modelo}</strong>
                    <p>{item.servico_nome}</p>
                  </div>
                  <Badge
                    variant={
                      item.status === "pronto"
                        ? "success"
                        : item.status === "em_manutencao"
                          ? "info"
                          : "secondary"
                    }
                  >
                    {FILA_STATUS_LABEL[item.status]}
                  </Badge>
                </div>
              ))}
            </div>
          ) : (
            <div className="overview-empty">
              <CarFront size={28} />
              <strong>O próximo atendimento começa aqui.</strong>
              <p>A fila mostra os veículos em atendimento.</p>
            </div>
          )}
        </section>
        <section className="overview-section overview-shortcuts">
          <header>
            <div>
              <span className="overview-section-icon">
                <ArrowUpRight size={18} />
              </span>
              <h3>Acesso rápido</h3>
            </div>
          </header>
          {[
            {
              icon: CarFront,
              label: "Recepção de veículos",
              text: "Cadastro, histórico e ordens de serviço",
              section: "recepcao" as AdminTab,
            },
            {
              icon: CalendarRange,
              label: "Programação semanal",
              text: "Caderno semanal de carros marcados por dia",
              section: "programacao" as AdminTab,
            },
            {
              icon: Droplets,
              label: "Trocas de óleo e lembretes",
              text: "Prazos vencidos, próximos retornos e avisos",
              section: "lembretes" as const,
            },
            {
              icon: FileText,
              label: "Documentos da oficina",
              text: "Orçamentos, recibos e notas de serviço",
              section: "documentos" as AdminTab,
            },
            {
              icon: CalendarDays,
              label: "Agenda e disponibilidade",
              text: "Dias, horários e capacidade de atendimento",
              section: "agenda" as AdminTab,
            },
          ].map((item) => (
            <button
              type="button"
              key={item.section}
              onClick={() => go(item.section)}
            >
              <span>
                <item.icon size={18} />
              </span>
              <div>
                <strong>{item.label}</strong>
                <small>{item.text}</small>
              </div>
              <ArrowUpRight size={15} />
            </button>
          ))}
        </section>
      </div>
    </div>
  );
}
