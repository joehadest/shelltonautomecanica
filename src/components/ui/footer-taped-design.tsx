"use client";

import Link from "next/link";
import { MapPin, Phone, Clock, AtSign, ArrowUpRight } from "lucide-react";
import { Logo } from "@/components/logo";
import type { FooterConfig } from "@/lib/types";

const NAV_LINKS = [
  { href: "/", label: "Início" },
  { href: "/#servicos", label: "Serviços" },
  { href: "/#oficina", label: "A oficina" },
  { href: "/fila", label: "Fila ao vivo" },
  { href: "/agendamento", label: "Agendar serviço" },
] as const;

interface FooterTapedDesignProps {
  config: FooterConfig;
}

export function FooterTapedDesign({ config }: FooterTapedDesignProps) {
  const currentYear = new Date().getFullYear();
  const telHref = `tel:${config.telefone.replace(/\D/g, "")}`;

  return (
    <footer className="ws-footer">
      <div className="workshop-wrap">
        <div className="ws-footer-shell">
          <div className="ws-footer-grid">
            {/* Marca + slogan */}
            <div className="flex flex-col items-start gap-4">
              <Link href="/" aria-label="Página inicial" className="group">
                <Logo className="[&_img]:transition-transform [&_img]:duration-300 [&_img]:group-hover:scale-105" />
              </Link>
              <p className="max-w-sm text-sm leading-relaxed text-muted-foreground">
                {config.slogan}
              </p>
              <a
                href={config.instagram_url || "#"}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.03] px-3.5 py-2 text-xs font-semibold text-[#dfe3ec] transition-colors hover:border-primary/45 hover:bg-primary/10 hover:text-white"
              >
                <AtSign className="size-4 text-primary" />
                <span>{config.instagram}</span>
                <ArrowUpRight className="size-3.5 opacity-70" />
              </a>
            </div>

            {/* Navegação */}
            <div>
              <h4 className="ws-footer-heading">Navegação</h4>
              <nav className="flex flex-col gap-2.5" aria-label="Rodapé">
                {NAV_LINKS.map((link) => (
                  <Link
                    key={link.href}
                    href={link.href}
                    className="w-fit text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
                  >
                    {link.label}
                  </Link>
                ))}
              </nav>
            </div>

            {/* Contato */}
            <div>
              <h4 className="ws-footer-heading">Contato e Horário</h4>
              <ul className="flex flex-col gap-3 text-sm text-muted-foreground">
                <li className="flex items-start gap-2.5">
                  <MapPin className="mt-0.5 size-4 shrink-0 text-primary" />
                  <span className="leading-relaxed">{config.endereco}</span>
                </li>
                <li className="flex items-center gap-2.5">
                  <Phone className="size-4 shrink-0 text-primary" />
                  <a
                    href={telHref}
                    className="font-semibold text-[#e6e9f0] transition-colors hover:text-primary"
                  >
                    {config.telefone}
                  </a>
                </li>
                <li className="flex items-start gap-2.5">
                  <Clock className="mt-0.5 size-4 shrink-0 text-primary" />
                  <span className="leading-relaxed">{config.horario}</span>
                </li>
              </ul>
            </div>
          </div>
        </div>

        {/* Barra inferior */}
        <div className="ws-footer-bottom">
          <div className="ws-footer-meta">
            <p>© {currentYear} Shellton Auto Mecânica. Todos os direitos reservados.</p>
            <span aria-hidden="true" className="hidden text-white/20 sm:inline">
              •
            </span>
            <p className="text-muted-foreground/80">{config.tagline}</p>
          </div>

          <Link
            href="/admin/login"
            className="text-xs text-muted-foreground/55 transition-colors hover:text-primary"
          >
            Painel administrativo
          </Link>
        </div>
      </div>
    </footer>
  );
}
