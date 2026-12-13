import {
  LayoutDashboard,
  CarFront,
  CalendarClock,
  CalendarRange,
  ListOrdered,
  LayoutGrid,
  BarChart3,
  PanelBottom,
  Settings,
  CalendarCog,
  FileText,
  type LucideIcon,
} from "lucide-react";

export type AdminTab =
  | "visao"
  | "recepcao"
  | "programacao"
  | "agendamentos"
  | "fila"
  | "agenda"
  | "portfolio"
  | "estatisticas"
  | "footer"
  | "config"
  | "documentos";

export type AdminNavItem = {
  id: AdminTab;
  label: string;
  shortLabel: string;
  description: string;
  icon: LucideIcon;
  /** Itens principais no bottom nav mobile */
  mobilePrimary?: boolean;
};

export const ADMIN_NAV: AdminNavItem[] = [
  {
    id: "recepcao",
    label: "Recepção",
    description: "Identifique o veículo e acompanhe cada atendimento.",
    shortLabel: "Recepção",
    icon: CarFront,
    mobilePrimary: true,
  },
  {
    id: "programacao",
    label: "Programação semanal",
    description: "Caderno semanal de carros marcados por dia na oficina.",
    shortLabel: "Semana",
    icon: CalendarRange,
    mobilePrimary: true,
  },
  {
    id: "visao",
    label: "Visão geral",
    description: "Acompanhe os pedidos e a ocupação da oficina.",
    shortLabel: "Visão",
    icon: LayoutDashboard,
    mobilePrimary: true,
  },
  {
    id: "agendamentos",
    label: "Agendamentos",
    description: "Analise solicitações e confirme os próximos atendimentos.",
    shortLabel: "Agenda",
    icon: CalendarClock,
    mobilePrimary: true,
  },
  {
    id: "fila",
    label: "Fila virtual",
    description: "Atualize o andamento dos veículos em atendimento.",
    shortLabel: "Fila",
    icon: ListOrdered,
    mobilePrimary: true,
  },
  {
    id: "agenda",
    label: "Agenda e vagas",
    description: "Defina capacidade, dias e períodos de atendimento.",
    shortLabel: "Vagas",
    icon: CalendarCog,
  },
  {
    id: "portfolio",
    label: "Portfólio",
    description: "Organize os serviços disponíveis para agendamento.",
    shortLabel: "Serviços",
    icon: LayoutGrid,
  },
  {
    id: "documentos",
    label: "Documentos",
    description: "Prepare orçamentos, recibos e notas de serviço.",
    shortLabel: "Docs",
    icon: FileText,
  },
  {
    id: "estatisticas",
    label: "Números do site",
    description: "Atualize os indicadores exibidos no site.",
    shortLabel: "Números",
    icon: BarChart3,
  },
  {
    id: "footer",
    label: "Rodapé",
    description: "Mantenha os contatos e horários da oficina atualizados.",
    shortLabel: "Rodapé",
    icon: PanelBottom,
  },
  {
    id: "config",
    label: "Configurações",
    description: "Gerencie os alertas e as preferências deste dispositivo.",
    shortLabel: "Config",
    icon: Settings,
  },
];

export const ADMIN_MOBILE_PRIMARY = ADMIN_NAV.filter((t) => t.mobilePrimary);
export const ADMIN_MOBILE_MORE = ADMIN_NAV.filter((t) => !t.mobilePrimary);

export function isAdminMoreTab(tab: AdminTab) {
  return ADMIN_MOBILE_MORE.some((t) => t.id === tab);
}

export function adminTabHref(tab: AdminTab): string {
  if (tab === "recepcao") return "/admin/dashboard/recepcao";
  if (tab === "programacao") return "/admin/dashboard/programacao";
  return "/admin/dashboard?secao=" + tab;
}
