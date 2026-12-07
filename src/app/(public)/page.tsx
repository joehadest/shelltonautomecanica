import Image from "next/image";
import Link from "next/link";
import { ArrowDown, ArrowUpRight, Radio, ShieldCheck, ScanLine, Wrench } from "lucide-react";
import { HeroStats } from "@/components/hero-stats";
import { ServicesGrid } from "@/components/services-grid";
import { SobreDestaque } from "@/components/sobre-destaque";
import { FeatureWithAdvantages } from "@/components/ui/feature-with-advantages";

export default function HomePage() {
  return (
    <>
      <section className="workshop-hero">
        <div className="workshop-wrap workshop-hero-grid">
          <div className="workshop-intro">
            <p className="workshop-label">Shellton Auto Mecânica</p>
            <h1>Precisão em<br />cada <em>detalhe.</em></h1>
            <p className="workshop-lead">Seu carro merece cuidado de verdade. Diagnóstico preciso, manutenção completa e transparência do início ao fim.</p>
            <div className="workshop-actions">
              <Link href="/agendamento" className="workshop-book">Agendar serviço <ArrowUpRight size={19} /></Link>
              <Link href="/fila" className="workshop-live"><Radio size={17} /> Acompanhar fila</Link>
            </div>
            <div className="workshop-assurance"><ShieldCheck size={18} /><span>Você aprova o orçamento antes do serviço.</span></div>
          </div>
          <div className="workshop-sculpture">
            <div className="workshop-orbit" aria-hidden="true" />
            <Image src="/shellton-brake-3d.webp" alt="Conjunto de freio modelado em 3D com disco de aço perfurado e pinça vermelha Shellton" width={1400} height={1400} preload sizes="(max-width: 767px) 95vw, 55vw" className="workshop-brake" />
            <div className="workshop-model-caption"><span /> Engenharia em cada detalhe</div>
          </div>
        </div>
        <div className="workshop-wrap workshop-hero-bottom">
          <span>Confiança para seguir em frente.</span>
          <Link href="#servicos">Explore nossos serviços <ArrowDown size={15} /></Link>
        </div>
      </section>
      <div className="workshop-stats"><div className="workshop-wrap"><HeroStats /></div></div>
      <section id="servicos" className="workshop-services scroll-mt-20">
        <div className="workshop-wrap workshop-section">
          <p className="workshop-label">Especialidades</p>
          <div className="workshop-heading">
            <h2>Desempenho começa<br />com <em>cuidado.</em></h2>
            <p>Da revisão preventiva ao reparo de motor, a atenção que seu veículo precisa em um só lugar.</p>
          </div>
          <ServicesGrid />
        </div>
      </section>
      <section id="oficina" className="workshop-wrap workshop-section workshop-story scroll-mt-20">
        <div className="workshop-interior">
          <Image src="/shellton-hero-banner.png" alt="Interior da oficina com um veículo no elevador" fill sizes="(min-width: 800px) 45vw, 100vw" className="object-cover" />
          <span className="workshop-image-caption">Shellton Auto Mecânica</span>
        </div>
        <div>
          <p className="workshop-label">A oficina</p>
          <h2>Paixão por carros.<br /><em>Respeito por você.</em></h2>
          <p className="workshop-lead">Combinamos experiência e equipamentos modernos para encontrar a causa de cada problema. Cuidamos do seu carro com atenção, da primeira avaliação à entrega.</p>
          <div className="workshop-story-points">
            <span><ScanLine size={19} /> Diagnóstico preciso</span>
            <span><Wrench size={19} /> Equipe especializada</span>
          </div>
          <div className="mt-6"><SobreDestaque /></div>
        </div>
      </section>
      <FeatureWithAdvantages className="workshop-advantages" />
      <section className="workshop-final">
        <div className="workshop-wrap workshop-heading workshop-section">
          <div><p className="workshop-label">Seu próximo passo</p><h2>Seu carro em<br /><em>boas mãos.</em></h2></div>
          <div><p className="workshop-lead">Escolha o melhor horário para cuidar do seu veículo.</p><Link href="/agendamento" className="workshop-book">Agendar meu serviço <ArrowUpRight size={19} /></Link></div>
        </div>
      </section>
    </>
  );
}
