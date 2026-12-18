import Image from "next/image";
import Link from "next/link";
import {
  ArrowDown,
  ArrowUpRight,
  Radio,
  ShieldCheck,
  ScanLine,
  Wrench,
  CheckCircle2,
  Gauge,
} from "lucide-react";
import { Hero3DStage } from "@/components/hero-3d-stage";
import { HeroStats } from "@/components/hero-stats";
import { ServicesGrid } from "@/components/services-grid";
import { SobreDestaque } from "@/components/sobre-destaque";
import { FeatureWithAdvantages } from "@/components/ui/feature-with-advantages";

export default function HomePage() {
  return (
    <>
      {/* HERO AUTOMOTIVO + PALCO 3D */}
      <section className="workshop-hero">
        <div className="workshop-wrap workshop-hero-grid">
          <div className="workshop-intro">
            <div className="ws-hero-eyebrow">
              <span className="ws-live-dot" aria-hidden="true" />
              <span>Oficina Automotiva · Precisão &amp; Confiança</span>
            </div>

            <h1>
              Precisão em
              <br />
              cada <em>detalhe.</em>
            </h1>

            <p className="workshop-lead">
              Seu carro merece cuidado de verdade. Diagnóstico computadorizado,
              manutenção completa e transparência do início ao fim.
            </p>

            <div className="workshop-actions">
              <Link href="/agendamento" className="workshop-book">
                <span>Agendar serviço</span>
                <ArrowUpRight size={18} />
              </Link>
              <Link href="/fila" className="workshop-live">
                <Radio size={17} />
                <span>Acompanhar fila</span>
              </Link>
            </div>

            <div className="workshop-assurance">
              <span>
                <ShieldCheck size={16} />
                Orçamento aprovado antes do serviço
              </span>
              <span>
                <CheckCircle2 size={16} />
                Garantia real em cada reparo
              </span>
            </div>
          </div>

          <Hero3DStage />
        </div>

        <div className="workshop-wrap workshop-hero-bottom">
          <span>Engenharia automotiva aplicada ao dia a dia.</span>
          <Link href="#servicos">
            <span>Explorar especialidades</span>
            <ArrowDown size={15} />
          </Link>
        </div>
      </section>

      {/* CLUSTER DE INDICADORES */}
      <section className="workshop-stats" aria-label="Números da oficina">
        <div className="workshop-wrap">
          <HeroStats />
        </div>
      </section>

      {/* ESPECIALIDADES / SERVIÇOS */}
      <section id="servicos" className="workshop-services scroll-mt-24">
        <div className="workshop-wrap workshop-section">
          <p className="workshop-label">Especialidades</p>
          <div className="workshop-heading">
            <h2>
              Desempenho começa
              <br />
              com <em>cuidado.</em>
            </h2>
            <p>
              Da revisão preventiva ao reparo de motor, a atenção técnica que
              seu veículo precisa reunida em um só lugar.
            </p>
          </div>
          <ServicesGrid />
        </div>
      </section>

      {/* A OFICINA / SOBRE */}
      <section id="oficina" className="workshop-story-band scroll-mt-24">
        <div className="workshop-wrap workshop-section workshop-story">
          <div className="workshop-interior-frame ws-reveal">
            <div className="workshop-interior">
              <Image
                src="/shellton-hero-banner.png"
                alt="Interior da Shellton Auto Mecânica com veículo no elevador e iluminação técnica"
                fill
                sizes="(min-width: 1024px) 46vw, 94vw"
                className="object-cover"
              />
              <div className="workshop-image-caption">
                <span>Shellton Auto Mecânica</span>
                <span className="font-mono text-[10px] text-primary">
                  BOX · DIAGNÓSTICO
                </span>
              </div>
            </div>

            <div className="workshop-brand-seal" aria-hidden="true">
              <Image
                src="/shellton-logo-3d.webp"
                alt=""
                width={34}
                height={34}
                className="size-8 object-contain"
              />
              <div>
                <strong>Padrão técnico</strong>
                <small>Elevadores e scanner dedicados</small>
              </div>
            </div>
          </div>

          <div className="ws-reveal">
            <p className="workshop-label">A oficina</p>
            <h2>
              Paixão por carros.
              <br />
              <em>Respeito por você.</em>
            </h2>
            <p className="workshop-lead">
              Combinamos experiência prática e equipamentos modernos para
              encontrar a causa real de cada problema. Cuidamos do seu carro com
              critério técnico, da primeira avaliação à entrega.
            </p>

            <div className="workshop-story-points">
              <span>
                <ScanLine size={18} />
                Diagnóstico preciso
              </span>
              <span>
                <Wrench size={18} />
                Equipe especializada
              </span>
              <span>
                <Gauge size={18} />
                Checklist de entrega
              </span>
              <span>
                <ShieldCheck size={18} />
                Peças de procedência
              </span>
            </div>

            <div className="mt-6">
              <SobreDestaque />
            </div>
          </div>
        </div>
      </section>

      {/* DIFERENCIAIS */}
      <FeatureWithAdvantages />

      {/* BANNER CTA FINAL */}
      <section className="workshop-final" aria-label="Agendar atendimento">
        <div className="workshop-wrap">
          <div className="ws-cta-panel ws-reveal">
            <div className="ws-cta-bg" aria-hidden="true">
              <Image
                src="/shellton-cta-banner.png"
                alt=""
                fill
                sizes="92vw"
              />
            </div>

            <div className="ws-cta-content">
              <div>
                <p className="workshop-label">Seu próximo passo</p>
                <h2>
                  Seu carro em
                  <br />
                  <em>boas mãos.</em>
                </h2>
                <p className="workshop-lead">
                  Escolha o melhor dia e período para deixar seu veículo e
                  acompanhe o atendimento em tempo real.
                </p>
              </div>

              <div className="ws-cta-actions">
                <Link href="/agendamento" className="workshop-book">
                  <span>Agendar meu serviço</span>
                  <ArrowUpRight size={18} />
                </Link>
                <Link href="/fila" className="workshop-live">
                  <Radio size={17} />
                  <span>Ver fila ao vivo</span>
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
