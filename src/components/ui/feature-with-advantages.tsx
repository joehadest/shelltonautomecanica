import {
  Check,
  Cpu,
  ShieldCheck,
  Radio,
  Award,
  Receipt,
  Users,
  type LucideIcon,
} from "lucide-react";
import { SpotlightCard } from "@/components/ui/spotlight-card";
import { cn } from "@/lib/utils";

export interface FeatureItem {
  title: string;
  description: string;
  icon?: LucideIcon;
}

const DEFAULT_FEATURES: FeatureItem[] = [
  {
    icon: Cpu,
    title: "Diagnóstico computadorizado",
    description:
      "Scanner automotivo e equipamentos de última geração para identificar falhas com precisão.",
  },
  {
    icon: ShieldCheck,
    title: "Garantia em todos os serviços",
    description:
      "Confiança total: cada reparo é coberto por garantia e passa por checklist de qualidade.",
  },
  {
    icon: Radio,
    title: "Agendamento e fila ao vivo",
    description:
      "Marque online em minutos e acompanhe o status do seu carro em tempo real pelo celular.",
  },
  {
    icon: Award,
    title: "Peças de primeira linha",
    description:
      "Trabalhamos apenas com fornecedores confiáveis para durabilidade e segurança.",
  },
  {
    icon: Receipt,
    title: "Orçamento transparente",
    description:
      "Você aprova antes de qualquer serviço. Sem taxas escondidas nem surpresas na hora de pagar.",
  },
  {
    icon: Users,
    title: "Equipe especializada",
    description:
      "Mecânicos experientes que tratam cada veículo com o mesmo cuidado que dariam ao próprio.",
  },
];

interface FeatureWithAdvantagesProps {
  badge?: string;
  title?: string;
  subtitle?: string;
  items?: FeatureItem[];
  className?: string;
}

function FeatureWithAdvantages({
  badge = "Diferenciais",
  title = "Por que escolher a Shellton?",
  subtitle =
    "Mais do que consertar carros — entregamos confiança, transparência e um atendimento que respeita o seu tempo.",
  items = DEFAULT_FEATURES,
  className,
}: FeatureWithAdvantagesProps) {
  return (
    <section
      id="diferenciais"
      className={cn("workshop-advantages scroll-mt-24", className)}
    >
      <div className="workshop-wrap workshop-section">
        <p className="workshop-label">{badge}</p>

        <div className="workshop-heading mt-4">
          <h2>
            {title === "Por que escolher a Shellton?" ? (
              <>
                Por que escolher a<br />
                <em>Shellton?</em>
              </>
            ) : (
              title
            )}
          </h2>
          <p>{subtitle}</p>
        </div>

        <div className="ws-adv-grid">
          {items.map((item, i) => {
            const Icon = item.icon ?? Check;
            return (
              <SpotlightCard key={item.title} className="ws-adv-card">
                <div className="ws-adv-head">
                  <span className="ws-adv-icon">
                    <Icon className="size-5" strokeWidth={2} />
                  </span>
                  <span className="ws-service-index" aria-hidden="true">
                    {String(i + 1).padStart(2, "0")}
                  </span>
                </div>
                <div className="flex min-w-0 flex-col gap-2">
                  <h3 className="text-base font-bold leading-snug text-[#f4f6fa]">
                    {item.title}
                  </h3>
                  <p className="text-sm leading-relaxed text-muted-foreground">
                    {item.description}
                  </p>
                </div>
              </SpotlightCard>
            );
          })}
        </div>
      </div>
    </section>
  );
}

export { FeatureWithAdvantages, FeatureWithAdvantages as Feature };
