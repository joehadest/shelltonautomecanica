export interface VariacaoTroca {
  id: string;
  label: string;
  meses: number;
  km: number;
  /** Rótulo completo salvo no lembrete (ex.: "Troca de óleo · Sintético"). */
  tituloLembrete: string;
  /** Nota curta opcional sobre quando usar esta variação. */
  detalhe?: string;
}

export interface TipoTroca {
  id: string;
  grupo:
    | "Óleo e lubrificantes"
    | "Filtros"
    | "Correias e motor"
    | "Freios e fluidos"
    | "Pneus e suspensão"
    | "Climatização e elétrica"
    | "Revisão geral";
  nome: string;
  /** ID da variação selecionada por padrão. */
  padraoId: string;
  /** Palavras-chave (sem acento, minúsculas) usadas para detecção automática e WhatsApp. */
  palavrasChave: string[];
  /** Mensagem personalizada de retorno ({modelo} é substituído pelo modelo do carro). */
  mensagemCliente: string;
  /** IDs correspondentes em SERVICOS_PRONTOS, quando existirem. */
  presetIds?: string[];
  variacoes: VariacaoTroca[];
}

export const GRUPOS_TROCA: TipoTroca["grupo"][] = [
  "Óleo e lubrificantes",
  "Filtros",
  "Correias e motor",
  "Freios e fluidos",
  "Pneus e suspensão",
  "Climatização e elétrica",
  "Revisão geral",
];

/** Atalhos exibidos como chips rápidos nos modais de troca. */
export const TROCAS_RAPIDAS_IDS = [
  "oleo-motor",
  "filtro-combustivel",
  "filtro-ar",
  "correia-dentada",
  "revisao",
] as const;

export const TROCA_CATALOGO: TipoTroca[] = [
  {
    id: "oleo-motor",
    grupo: "Óleo e lubrificantes",
    nome: "Óleo do motor",
    padraoId: "sintetico-6m-10k",
    presetIds: ["oleo-motor"],
    palavrasChave: ["troca de oleo", "oleo do motor", "oleo motor"],
    mensagemCliente:
      "Já está na hora da troca de óleo do seu {modelo}. Podemos agendar o retorno?",
    variacoes: [
      {
        id: "mineral-6m-5k",
        label: "Mineral",
        meses: 6,
        km: 5000,
        tituloLembrete: "Troca de óleo · Mineral",
      },
      {
        id: "semi-6m-7500",
        label: "Semissintético",
        meses: 6,
        km: 7500,
        tituloLembrete: "Troca de óleo · Semissintético",
      },
      {
        id: "sintetico-6m-10k",
        label: "Sintético (6 meses)",
        meses: 6,
        km: 10000,
        tituloLembrete: "Troca de óleo · Sintético",
      },
      {
        id: "longa-12m-10k",
        label: "Sintético (12 meses)",
        meses: 12,
        km: 10000,
        tituloLembrete: "Troca de óleo · Longa duração",
      },
      {
        id: "severo-6m-5k",
        label: "Uso severo / turbo",
        meses: 6,
        km: 5000,
        tituloLembrete: "Troca de óleo · Uso severo",
      },
    ],
  },
  {
    id: "oleo-cambio",
    grupo: "Óleo e lubrificantes",
    nome: "Óleo do câmbio",
    padraoId: "cambio-auto-40k",
    presetIds: ["oleo-cambio"],
    palavrasChave: ["oleo do cambio", "oleo cambio", "fluido cambio", "cambio cvt"],
    mensagemCliente:
      "O óleo do câmbio do seu {modelo} está no prazo de troca. Podemos agendar?",
    variacoes: [
      {
        id: "cambio-auto-40k",
        label: "Automático (40.000 km)",
        meses: 24,
        km: 40000,
        tituloLembrete: "Óleo do câmbio · Automático",
      },
      {
        id: "cambio-auto-60k",
        label: "Automático (60.000 km)",
        meses: 36,
        km: 60000,
        tituloLembrete: "Óleo do câmbio · Longa vida",
      },
      {
        id: "cambio-cvt-40k",
        label: "Câmbio CVT",
        meses: 24,
        km: 40000,
        tituloLembrete: "Óleo do câmbio · CVT",
      },
      {
        id: "cambio-manual-50k",
        label: "Câmbio manual",
        meses: 36,
        km: 50000,
        tituloLembrete: "Óleo do câmbio · Manual",
      },
      {
        id: "cambio-dsg-60k",
        label: "DSG / Dupla embreagem",
        meses: 36,
        km: 60000,
        tituloLembrete: "Óleo do câmbio · DSG",
      },
    ],
  },
  {
    id: "oleo-direcao",
    grupo: "Óleo e lubrificantes",
    nome: "Óleo da direção",
    padraoId: "direcao-hidraulica",
    presetIds: ["oleo-direcao"],
    palavrasChave: ["oleo da direcao", "oleo direcao", "fluido direcao"],
    mensagemCliente:
      "Está no prazo de conferir e trocar o fluido da direção do seu {modelo}. Podemos agendar?",
    variacoes: [
      {
        id: "direcao-hidraulica",
        label: "Direção hidráulica",
        meses: 24,
        km: 40000,
        tituloLembrete: "Óleo da direção · Hidráulica",
      },
      {
        id: "direcao-eletro",
        label: "Eletro-hidráulica",
        meses: 36,
        km: 50000,
        tituloLembrete: "Óleo da direção · Eletro-hidráulica",
      },
    ],
  },
  {
    id: "filtro-combustivel",
    grupo: "Filtros",
    nome: "Filtro de combustível",
    padraoId: "combustivel-flex",
    presetIds: ["filtro-combustivel"],
    palavrasChave: ["filtro de combustivel", "filtro combustivel"],
    mensagemCliente:
      "O filtro de combustível do seu {modelo} está no prazo de troca. Podemos agendar o retorno?",
    variacoes: [
      {
        id: "combustivel-flex",
        label: "Flex / Etanol",
        meses: 6,
        km: 10000,
        tituloLembrete: "Filtro de combustível · Flex",
      },
      {
        id: "combustivel-gasolina",
        label: "Gasolina",
        meses: 12,
        km: 15000,
        tituloLembrete: "Filtro de combustível · Gasolina",
      },
      {
        id: "combustivel-diesel",
        label: "Diesel (com separador)",
        meses: 6,
        km: 10000,
        tituloLembrete: "Filtro de combustível · Diesel",
      },
      {
        id: "combustivel-20k",
        label: "Estendido (20.000 km)",
        meses: 12,
        km: 20000,
        tituloLembrete: "Filtro de combustível · 20.000 km",
      },
    ],
  },
  {
    id: "filtro-ar",
    grupo: "Filtros",
    nome: "Filtro de ar do motor",
    padraoId: "ar-urbano",
    presetIds: ["filtro-ar"],
    palavrasChave: ["filtro de ar", "filtro ar"],
    mensagemCliente:
      "O filtro de ar do motor do seu {modelo} já pode ser trocado. Podemos agendar?",
    variacoes: [
      {
        id: "ar-urbano",
        label: "Uso urbano (10.000 km)",
        meses: 12,
        km: 10000,
        tituloLembrete: "Filtro de ar · Urbano",
      },
      {
        id: "ar-rodoviario",
        label: "Uso rodoviário (15.000 km)",
        meses: 12,
        km: 15000,
        tituloLembrete: "Filtro de ar · Rodoviário",
      },
      {
        id: "ar-severo",
        label: "Estrada de terra / poeira",
        meses: 6,
        km: 5000,
        tituloLembrete: "Filtro de ar · Uso severo",
      },
    ],
  },
  {
    id: "filtro-cabine",
    grupo: "Filtros",
    nome: "Filtro de cabine (ar-cond.)",
    padraoId: "cabine-6m",
    presetIds: ["filtro-cabine"],
    palavrasChave: [
      "filtro de cabine",
      "filtro cabine",
      "filtro do ar-condicionado",
      "filtro ar condicionado",
    ],
    mensagemCliente:
      "O filtro de cabine do ar-condicionado do seu {modelo} já está no prazo de troca. Podemos agendar?",
    variacoes: [
      {
        id: "cabine-6m",
        label: "Padrão (6 meses)",
        meses: 6,
        km: 10000,
        tituloLembrete: "Filtro de cabine · 6 meses",
      },
      {
        id: "cabine-12m",
        label: "Padrão (12 meses)",
        meses: 12,
        km: 15000,
        tituloLembrete: "Filtro de cabine · 12 meses",
      },
      {
        id: "cabine-carvao",
        label: "Carvão ativado",
        meses: 12,
        km: 15000,
        tituloLembrete: "Filtro de cabine · Carvão ativado",
      },
    ],
  },
  {
    id: "correia-dentada",
    grupo: "Correias e motor",
    nome: "Correia dentada",
    padraoId: "dentada-60k",
    presetIds: ["correia-dentada"],
    palavrasChave: ["correia dentada", "kit dentada", "kit distribuicao"],
    mensagemCliente:
      "A correia dentada do seu {modelo} chegou ao prazo preventivo de troca. Podemos agendar a verificação?",
    variacoes: [
      {
        id: "dentada-40k",
        label: "Uso severo (40.000 km)",
        meses: 36,
        km: 40000,
        tituloLembrete: "Correia dentada · 40.000 km",
      },
      {
        id: "dentada-50k",
        label: "Padrão (50.000 km)",
        meses: 36,
        km: 50000,
        tituloLembrete: "Correia dentada · 50.000 km",
      },
      {
        id: "dentada-60k",
        label: "Padrão (60.000 km)",
        meses: 48,
        km: 60000,
        tituloLembrete: "Correia dentada · 60.000 km",
      },
      {
        id: "dentada-80k",
        label: "Longa vida (80.000 km)",
        meses: 60,
        km: 80000,
        tituloLembrete: "Correia dentada · 80.000 km",
      },
      {
        id: "dentada-banhada",
        label: "Banhada a óleo",
        meses: 48,
        km: 60000,
        tituloLembrete: "Correia dentada · Banhada a óleo",
      },
    ],
  },
  {
    id: "correia-acessorios",
    grupo: "Correias e motor",
    nome: "Correia de acessórios (Poly-V)",
    padraoId: "polyv-40k",
    presetIds: ["correia-acessorios"],
    palavrasChave: [
      "correia de acessorios",
      "correia acessorios",
      "correia poly",
      "correia do alternador",
    ],
    mensagemCliente:
      "A correia de acessórios do seu {modelo} está no prazo de verificação e troca. Podemos agendar?",
    variacoes: [
      {
        id: "polyv-30k",
        label: "Uso severo (30.000 km)",
        meses: 24,
        km: 30000,
        tituloLembrete: "Correia de acessórios · 30.000 km",
      },
      {
        id: "polyv-40k",
        label: "Padrão (40.000 km)",
        meses: 24,
        km: 40000,
        tituloLembrete: "Correia de acessórios · 40.000 km",
      },
      {
        id: "polyv-50k",
        label: "Estendida (50.000 km)",
        meses: 36,
        km: 50000,
        tituloLembrete: "Correia de acessórios · 50.000 km",
      },
    ],
  },
  {
    id: "velas",
    grupo: "Correias e motor",
    nome: "Velas de ignição",
    padraoId: "velas-30k",
    presetIds: ["velas", "cabos-vela"],
    palavrasChave: ["velas de ignicao", "troca das velas", "velas"],
    mensagemCliente:
      "As velas de ignição do seu {modelo} estão no prazo de revisão/troca. Podemos agendar?",
    variacoes: [
      {
        id: "velas-20k",
        label: "Convencional (20.000 km)",
        meses: 24,
        km: 20000,
        tituloLembrete: "Velas de ignição · Convencional",
      },
      {
        id: "velas-30k",
        label: "Padrão (30.000 km)",
        meses: 24,
        km: 30000,
        tituloLembrete: "Velas de ignição · 30.000 km",
      },
      {
        id: "velas-iridium",
        label: "Iridium / Platina",
        meses: 48,
        km: 60000,
        tituloLembrete: "Velas de ignição · Iridium/Platina",
      },
    ],
  },
  {
    id: "bicos",
    grupo: "Correias e motor",
    nome: "Limpeza de bicos e TBI",
    padraoId: "bicos-30k",
    presetIds: ["limpeza-bicos"],
    palavrasChave: ["limpeza de bicos", "bicos injetores", "corpo de borboleta", "tbi"],
    mensagemCliente:
      "Está no prazo da limpeza preventiva dos bicos injetores do seu {modelo}. Podemos agendar?",
    variacoes: [
      {
        id: "bicos-20k",
        label: "Uso urbano / etanol",
        meses: 12,
        km: 20000,
        tituloLembrete: "Limpeza de bicos · 20.000 km",
      },
      {
        id: "bicos-30k",
        label: "Preventiva (30.000 km)",
        meses: 24,
        km: 30000,
        tituloLembrete: "Limpeza de bicos · 30.000 km",
      },
    ],
  },
  {
    id: "fluido-freio",
    grupo: "Freios e fluidos",
    nome: "Fluido de freio",
    padraoId: "freio-dot4-24m",
    presetIds: ["fluido-freio"],
    palavrasChave: ["fluido de freio", "oleo de freio", "dot 4", "dot4"],
    mensagemCliente:
      "O fluido de freio do seu {modelo} chegou ao prazo de troca para manter a frenagem segura. Podemos agendar?",
    variacoes: [
      {
        id: "freio-dot4-12m",
        label: "DOT 4 (12 meses)",
        meses: 12,
        km: 20000,
        tituloLembrete: "Fluido de freio · DOT 4 12m",
      },
      {
        id: "freio-dot4-24m",
        label: "DOT 4 (24 meses)",
        meses: 24,
        km: 40000,
        tituloLembrete: "Fluido de freio · DOT 4 24m",
      },
      {
        id: "freio-dot51",
        label: "DOT 5.1 / performance",
        meses: 12,
        km: 20000,
        tituloLembrete: "Fluido de freio · DOT 5.1",
      },
    ],
  },
  {
    id: "revisao-freios",
    grupo: "Freios e fluidos",
    nome: "Freios (pastilhas e discos)",
    padraoId: "freios-20k",
    presetIds: ["pastilhas", "discos", "lonas"],
    palavrasChave: [
      "revisao dos freios",
      "revisao de freios",
      "pastilha",
      "disco de freio",
    ],
    mensagemCliente:
      "Já está no prazo de conferir os freios (pastilhas e discos) do seu {modelo}. Podemos agendar?",
    variacoes: [
      {
        id: "freios-10k",
        label: "Uso urbano intenso",
        meses: 6,
        km: 10000,
        tituloLembrete: "Revisão de freios · 10.000 km",
      },
      {
        id: "freios-20k",
        label: "Padrão (20.000 km)",
        meses: 12,
        km: 20000,
        tituloLembrete: "Revisão de freios · 20.000 km",
      },
      {
        id: "freios-traseiros",
        label: "Traseiros / lona",
        meses: 24,
        km: 40000,
        tituloLembrete: "Revisão de freios · Traseiros",
      },
    ],
  },
  {
    id: "aditivo-radiador",
    grupo: "Freios e fluidos",
    nome: "Aditivo do radiador / arrefecimento",
    padraoId: "aditivo-longlife",
    presetIds: ["aditivo"],
    palavrasChave: [
      "aditivo",
      "arrefecimento",
      "liquido de arrefecimento",
      "radiador",
    ],
    mensagemCliente:
      "O aditivo do sistema de arrefecimento do seu {modelo} está no prazo de troca. Podemos agendar?",
    variacoes: [
      {
        id: "aditivo-12m",
        label: "Inorgânico / concentrado",
        meses: 12,
        km: 20000,
        tituloLembrete: "Aditivo do radiador · 12 meses",
      },
      {
        id: "aditivo-longlife",
        label: "Orgânico Long Life",
        meses: 24,
        km: 40000,
        tituloLembrete: "Aditivo do radiador · Long Life",
      },
      {
        id: "aditivo-60k",
        label: "Híbrido estendido",
        meses: 36,
        km: 60000,
        tituloLembrete: "Aditivo do radiador · 60.000 km",
      },
    ],
  },
  {
    id: "pneus-rodizio",
    grupo: "Pneus e suspensão",
    nome: "Alinhamento, rodízio e suspensão",
    padraoId: "rodizio-10k",
    presetIds: ["rodizio", "alinhamento", "balanceamento", "geometria"],
    palavrasChave: [
      "rodizio",
      "alinhamento",
      "balanceamento",
      "suspensao",
      "geometria",
    ],
    mensagemCliente:
      "Está no prazo do rodízio e alinhamento dos pneus do seu {modelo}. Podemos agendar?",
    variacoes: [
      {
        id: "rodizio-5k",
        label: "Uso severo (5.000 km)",
        meses: 6,
        km: 5000,
        tituloLembrete: "Alinhamento e rodízio · 5.000 km",
      },
      {
        id: "rodizio-10k",
        label: "Padrão (10.000 km)",
        meses: 6,
        km: 10000,
        tituloLembrete: "Alinhamento e rodízio · 10.000 km",
      },
      {
        id: "suspensao-20k",
        label: "Revisão de suspensão",
        meses: 12,
        km: 20000,
        tituloLembrete: "Revisão de suspensão · 20.000 km",
      },
    ],
  },
  {
    id: "ar-condicionado",
    grupo: "Climatização e elétrica",
    nome: "Ar-condicionado (higienização)",
    padraoId: "ar-cond-12m",
    presetIds: ["higienizacao-ar", "gas-ar"],
    palavrasChave: ["higienizacao", "ar-condicionado", "ar condicionado", "gas do ar"],
    mensagemCliente:
      "Está no prazo da higienização do ar-condicionado do seu {modelo}. Podemos agendar?",
    variacoes: [
      {
        id: "ar-cond-6m",
        label: "Higienização (6 meses)",
        meses: 6,
        km: 10000,
        tituloLembrete: "Ar-condicionado · Higienização 6m",
      },
      {
        id: "ar-cond-12m",
        label: "Higienização (12 meses)",
        meses: 12,
        km: 15000,
        tituloLembrete: "Ar-condicionado · Higienização 12m",
      },
      {
        id: "ar-cond-completo",
        label: "Revisão / carga de gás",
        meses: 24,
        km: 30000,
        tituloLembrete: "Ar-condicionado · Revisão completa",
      },
    ],
  },
  {
    id: "bateria",
    grupo: "Climatização e elétrica",
    nome: "Bateria automotiva",
    padraoId: "bateria-24m",
    presetIds: ["bateria"],
    palavrasChave: ["bateria", "start-stop", "start stop"],
    mensagemCliente:
      "Está no prazo da revisão preventiva da bateria do seu {modelo}. Podemos agendar um teste rápido?",
    variacoes: [
      {
        id: "bateria-12m",
        label: "Teste preventivo (12m)",
        meses: 12,
        km: 20000,
        tituloLembrete: "Bateria · Teste preventivo",
      },
      {
        id: "bateria-24m",
        label: "Convencional (24 meses)",
        meses: 24,
        km: 40000,
        tituloLembrete: "Bateria · 24 meses",
      },
      {
        id: "bateria-agm",
        label: "AGM / Start-Stop (36m)",
        meses: 36,
        km: 60000,
        tituloLembrete: "Bateria · Start-Stop AGM",
      },
    ],
  },
  {
    id: "revisao",
    grupo: "Revisão geral",
    nome: "Revisão preventiva",
    padraoId: "revisao-6m-10k",
    presetIds: ["revisao"],
    palavrasChave: ["revisao preventiva", "revisao geral", "revisao"],
    mensagemCliente:
      "O seu {modelo} já está no prazo da revisão preventiva. Podemos agendar?",
    variacoes: [
      {
        id: "revisao-6m-10k",
        label: "6 meses / 10.000 km",
        meses: 6,
        km: 10000,
        tituloLembrete: "Revisão preventiva · 6m / 10.000 km",
      },
      {
        id: "revisao-12m-10k",
        label: "12 meses / 10.000 km",
        meses: 12,
        km: 10000,
        tituloLembrete: "Revisão preventiva · 12m / 10.000 km",
      },
      {
        id: "revisao-20k",
        label: "Revisão 20.000 km",
        meses: 12,
        km: 20000,
        tituloLembrete: "Revisão preventiva · 20.000 km",
      },
    ],
  },
];

function stripAccents(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

export function formatIntervaloTroca(meses: number, km: number): string {
  const tempo =
    meses % 12 === 0 && meses >= 24
      ? `${meses / 12} anos`
      : `${meses} ${meses === 1 ? "mês" : "meses"}`;
  return `${tempo} ou ${km.toLocaleString("pt-BR")} km`;
}

export function getTipoTroca(id: string): TipoTroca {
  return TROCA_CATALOGO.find((item) => item.id === id) ?? TROCA_CATALOGO[0];
}

export function getVariacaoPadrao(tipo: TipoTroca): VariacaoTroca {
  return (
    tipo.variacoes.find((v) => v.id === tipo.padraoId) ?? tipo.variacoes[0]
  );
}

/** Localiza tipo de troca e variação correspondente a partir de um texto (ex.: descrição da OS ou tipo salvo). */
export function detectarTrocaPorTexto(
  texto: string,
): { tipo: TipoTroca; variacao: VariacaoTroca } | null {
  const alvo = stripAccents(texto).trim();
  if (!alvo) return null;

  for (const tipo of TROCA_CATALOGO) {
    const matchedVar = tipo.variacoes.find(
      (v) =>
        stripAccents(v.tituloLembrete) === alvo ||
        (alvo.includes(stripAccents(tipo.nome)) &&
          alvo.includes(stripAccents(v.label))),
    );
    if (matchedVar) return { tipo, variacao: matchedVar };
  }

  for (const tipo of TROCA_CATALOGO) {
    if (
      alvo.includes(stripAccents(tipo.nome)) ||
      tipo.palavrasChave.some((kw) => alvo.includes(kw))
    ) {
      const matchedVar =
        tipo.variacoes.find((v) => alvo.includes(stripAccents(v.label))) ??
        getVariacaoPadrao(tipo);
      return { tipo, variacao: matchedVar };
    }
  }

  return null;
}

/** Localiza tipo de troca a partir do ID de um preset de SERVICOS_PRONTOS. */
export function trocaPorPresetId(
  presetId: string,
): { tipo: TipoTroca; variacao: VariacaoTroca } | null {
  const tipo = TROCA_CATALOGO.find((item) =>
    item.presetIds?.includes(presetId),
  );
  if (!tipo) return null;
  return { tipo, variacao: getVariacaoPadrao(tipo) };
}
