export type ServicoPronto = {
  id: string;
  grupo: string;
  nome: string;
  descricao: string;
  garantiaDias: number;
  lembrete?: { tipo: string; meses: number; km: number };
  mensagemCliente?: string;
};

export const GRUPOS_SERVICO = [
  "Manutenção",
  "Motor",
  "Freios",
  "Suspensão e direção",
  "Transmissão",
  "Arrefecimento",
  "Ar-condicionado",
  "Elétrica",
  "Pneus",
  "Escapamento",
] as const;

/** Textos prontos para a ordem de serviço de uma oficina leve. */
export const SERVICOS_PRONTOS: ServicoPronto[] = [
  {
    id: "oleo-motor",
    grupo: "Manutenção",
    nome: "Troca de óleo",
    descricao:
      "Realizada a troca do óleo do motor e do filtro de óleo. Nível conferido com o motor em temperatura de trabalho.",
    garantiaDias: 90,
    lembrete: { tipo: "Troca de óleo", meses: 6, km: 10000 },
    mensagemCliente:
      "Já está na hora da troca de óleo do seu {modelo}. Podemos agendar o retorno?",
  },
  {
    id: "filtro-ar",
    grupo: "Manutenção",
    nome: "Filtro de ar",
    descricao:
      "Substituído o filtro de ar do motor. Conferida a vedação da caixa do filtro.",
    garantiaDias: 90,
    lembrete: { tipo: "Troca do filtro de ar", meses: 12, km: 15000 },
    mensagemCliente:
      "O filtro de ar do seu {modelo} já pode ser trocado. Podemos agendar?",
  },
  {
    id: "filtro-combustivel",
    grupo: "Manutenção",
    nome: "Filtro de combustível",
    descricao:
      "Substituído o filtro de combustível. Verificada a ausência de vazamento após a partida.",
    garantiaDias: 90,
    lembrete: { tipo: "Troca do filtro de combustível", meses: 12, km: 15000 },
    mensagemCliente:
      "O filtro de combustível do seu {modelo} está no prazo de troca. Podemos agendar o retorno?",
  },
  {
    id: "filtro-cabine",
    grupo: "Manutenção",
    nome: "Filtro de cabine",
    descricao: "Substituído o filtro de ar da cabine.",
    garantiaDias: 90,
    lembrete: { tipo: "Troca do filtro de cabine", meses: 12, km: 15000 },
    mensagemCliente:
      "O filtro do ar-condicionado do seu {modelo} já pode ser trocado. Podemos agendar?",
  },
  {
    id: "revisao",
    grupo: "Manutenção",
    nome: "Revisão preventiva",
    descricao:
      "Revisão preventiva: conferidos óleo, filtros, fluidos, correias, freios, suspensão, luzes e pneus.",
    garantiaDias: 90,
    lembrete: { tipo: "Revisão preventiva", meses: 6, km: 10000 },
    mensagemCliente:
      "O seu {modelo} já está no prazo da revisão. Podemos agendar?",
  },
  {
    id: "checkup",
    grupo: "Manutenção",
    nome: "Check-up pré-viagem",
    descricao:
      "Check-up pré-viagem: conferidos fluidos, pneus, freios, luzes, palhetas e estepe.",
    garantiaDias: 30,
  },
  {
    id: "retentor-valvula",
    grupo: "Motor",
    nome: "Retentor de válvulas",
    descricao:
      "Substituídos os retentores de válvulas. Conferidos o nível de óleo e a ausência de fumaça após o teste.",
    garantiaDias: 90,
  },
  {
    id: "retentor-vira",
    grupo: "Motor",
    nome: "Retentor do virabrequim",
    descricao:
      "Substituído o retentor do virabrequim. Conferida a ausência de vazamento de óleo.",
    garantiaDias: 90,
  },
  {
    id: "junta-tampa",
    grupo: "Motor",
    nome: "Junta da tampa de válvulas",
    descricao:
      "Substituída a junta da tampa de válvulas. Conferida a vedação com o motor aquecido.",
    garantiaDias: 90,
  },
  {
    id: "junta-cabecote",
    grupo: "Motor",
    nome: "Junta do cabeçote",
    descricao:
      "Substituída a junta do cabeçote. Conferidos o aperto, o arrefecimento e a ausência de mistura de óleo com água.",
    garantiaDias: 90,
  },
  {
    id: "correia-dentada",
    grupo: "Motor",
    nome: "Correia dentada",
    descricao:
      "Substituídos a correia dentada, o tensor e a bomba d'água quando aplicável. Conferido o ponto do motor.",
    garantiaDias: 90,
    lembrete: { tipo: "Troca da correia dentada", meses: 48, km: 60000 },
    mensagemCliente:
      "A correia dentada do seu {modelo} está no prazo de troca. Podemos agendar?",
  },
  {
    id: "correia-acessorios",
    grupo: "Motor",
    nome: "Correia de acessórios",
    descricao:
      "Substituída a correia de acessórios. Conferidos o tensor e o alinhamento das polias.",
    garantiaDias: 90,
    lembrete: { tipo: "Troca da correia de acessórios", meses: 24, km: 40000 },
    mensagemCliente:
      "A correia de acessórios do seu {modelo} já pode ser trocada. Podemos agendar?",
  },
  {
    id: "velas",
    grupo: "Motor",
    nome: "Velas de ignição",
    descricao:
      "Substituídas as velas de ignição. Conferido o funcionamento em marcha lenta.",
    garantiaDias: 90,
    lembrete: { tipo: "Troca das velas", meses: 24, km: 30000 },
    mensagemCliente:
      "As velas do seu {modelo} estão no prazo de troca. Podemos agendar?",
  },
  {
    id: "bobina",
    grupo: "Motor",
    nome: "Bobina de ignição",
    descricao:
      "Substituída a bobina de ignição. Testado o funcionamento do motor.",
    garantiaDias: 90,
  },
  {
    id: "cabos-vela",
    grupo: "Motor",
    nome: "Cabos de vela",
    descricao: "Substituídos os cabos de vela. Conferida a centelha.",
    garantiaDias: 90,
  },
  {
    id: "limpeza-bicos",
    grupo: "Motor",
    nome: "Limpeza de bicos",
    descricao:
      "Realizada a limpeza dos bicos injetores e do corpo de borboleta. Conferida a marcha lenta.",
    garantiaDias: 90,
    lembrete: { tipo: "Limpeza de bicos", meses: 24, km: 30000 },
    mensagemCliente:
      "Os bicos do seu {modelo} já podem passar por uma nova limpeza. Podemos agendar?",
  },
  {
    id: "sonda",
    grupo: "Motor",
    nome: "Sonda lambda",
    descricao:
      "Substituída a sonda lambda. Apagada a luz de injeção após o teste.",
    garantiaDias: 90,
  },
  {
    id: "coxim-motor",
    grupo: "Motor",
    nome: "Coxim do motor",
    descricao:
      "Substituído o coxim do motor. Conferidos o alinhamento do conjunto e a ausência de vibração.",
    garantiaDias: 90,
  },
  {
    id: "oleo-cambio",
    grupo: "Transmissão",
    nome: "Óleo do câmbio",
    descricao: "Realizada a troca do óleo do câmbio. Nível conferido.",
    garantiaDias: 90,
    lembrete: { tipo: "Troca do óleo do câmbio", meses: 24, km: 40000 },
    mensagemCliente:
      "O óleo do câmbio do seu {modelo} está no prazo de troca. Podemos agendar?",
  },
  {
    id: "embreagem",
    grupo: "Transmissão",
    nome: "Kit de embreagem",
    descricao:
      "Substituído o kit de embreagem (platô, disco e rolamento). Conferido o acionamento do pedal.",
    garantiaDias: 90,
  },
  {
    id: "atuador-embreagem",
    grupo: "Transmissão",
    nome: "Atuador da embreagem",
    descricao:
      "Substituído o atuador da embreagem. Sistema sangrado e pedal conferido.",
    garantiaDias: 90,
  },
  {
    id: "homocinetica",
    grupo: "Transmissão",
    nome: "Homocinética",
    descricao:
      "Substituída a junta homocinética e a coifa. Aplicada graxa e conferido o torque da porca.",
    garantiaDias: 90,
  },
  {
    id: "coifa",
    grupo: "Transmissão",
    nome: "Coifa da homocinética",
    descricao:
      "Substituída a coifa da homocinética. Junta lubrificada e abraçadeiras conferidas.",
    garantiaDias: 90,
  },
  {
    id: "coxim-cambio",
    grupo: "Transmissão",
    nome: "Coxim do câmbio",
    descricao: "Substituído o coxim do câmbio. Conferida a posição do conjunto.",
    garantiaDias: 90,
  },
  {
    id: "pastilhas",
    grupo: "Freios",
    nome: "Pastilhas de freio",
    descricao:
      "Substituídas as pastilhas de freio. Conferidos disco, pinça e nível do fluido.",
    garantiaDias: 90,
    lembrete: { tipo: "Revisão dos freios", meses: 12, km: 20000 },
    mensagemCliente:
      "Os freios do seu {modelo} já podem passar por uma revisão. Podemos agendar?",
  },
  {
    id: "discos",
    grupo: "Freios",
    nome: "Discos de freio",
    descricao:
      "Substituídos os discos e as pastilhas de freio. Conferido o empeno e o acionamento.",
    garantiaDias: 90,
  },
  {
    id: "lonas",
    grupo: "Freios",
    nome: "Lonas de freio",
    descricao:
      "Substituídas as lonas de freio. Regulados o tambor e o freio de estacionamento.",
    garantiaDias: 90,
  },
  {
    id: "fluido-freio",
    grupo: "Freios",
    nome: "Fluido de freio",
    descricao:
      "Substituído o fluido de freio e realizada a sangria. Pedal conferido sem ar no circuito.",
    garantiaDias: 90,
    lembrete: { tipo: "Troca do fluido de freio", meses: 24, km: 40000 },
    mensagemCliente:
      "O fluido de freio do seu {modelo} está no prazo de troca. Podemos agendar?",
  },
  {
    id: "cilindro-roda",
    grupo: "Freios",
    nome: "Cilindro de roda",
    descricao:
      "Substituído o cilindro de roda. Circuito sangrado e conferida a ausência de vazamento.",
    garantiaDias: 90,
  },
  {
    id: "flexivel-freio",
    grupo: "Freios",
    nome: "Flexível de freio",
    descricao:
      "Substituído o flexível de freio. Circuito sangrado e conferida a vedação.",
    garantiaDias: 90,
  },
  {
    id: "freio-mao",
    grupo: "Freios",
    nome: "Freio de mão",
    descricao:
      "Regulado o freio de estacionamento. Conferido o curso da alavanca.",
    garantiaDias: 90,
  },
  {
    id: "amortecedor",
    grupo: "Suspensão e direção",
    nome: "Amortecedores",
    descricao:
      "Substituídos os amortecedores. Conferidos coxins, batentes e o aperto das fixações.",
    garantiaDias: 90,
  },
  {
    id: "bieleta",
    grupo: "Suspensão e direção",
    nome: "Bieletas",
    descricao: "Substituídas as bieletas da barra estabilizadora.",
    garantiaDias: 90,
  },
  {
    id: "bucha-bandeja",
    grupo: "Suspensão e direção",
    nome: "Buchas da bandeja",
    descricao:
      "Substituídas as buchas da bandeja. Recomendado alinhamento após o serviço.",
    garantiaDias: 90,
  },
  {
    id: "bandeja",
    grupo: "Suspensão e direção",
    nome: "Bandeja",
    descricao:
      "Substituída a bandeja da suspensão. Conferidos pivô e buchas. Recomendado alinhamento.",
    garantiaDias: 90,
  },
  {
    id: "pivo",
    grupo: "Suspensão e direção",
    nome: "Pivô",
    descricao:
      "Substituído o pivô da suspensão. Conferido o torque. Recomendado alinhamento.",
    garantiaDias: 90,
  },
  {
    id: "terminal",
    grupo: "Suspensão e direção",
    nome: "Terminal de direção",
    descricao:
      "Substituído o terminal de direção. Conferida a coifa. Recomendado alinhamento.",
    garantiaDias: 90,
  },
  {
    id: "axial",
    grupo: "Suspensão e direção",
    nome: "Axial de direção",
    descricao:
      "Substituído o axial da direção. Conferida a caixa. Recomendado alinhamento.",
    garantiaDias: 90,
  },
  {
    id: "rolamento",
    grupo: "Suspensão e direção",
    nome: "Rolamento de roda",
    descricao:
      "Substituído o rolamento de roda. Conferidos o ruído e a folga após o aperto.",
    garantiaDias: 90,
  },
  {
    id: "caixa-direcao",
    grupo: "Suspensão e direção",
    nome: "Caixa de direção",
    descricao:
      "Revisada a caixa de direção. Conferidos folga, vazamento e alinhamento.",
    garantiaDias: 90,
  },
  {
    id: "oleo-direcao",
    grupo: "Suspensão e direção",
    nome: "Óleo da direção",
    descricao:
      "Substituído o fluido da direção hidráulica. Conferida a ausência de vazamento e de ar no sistema.",
    garantiaDias: 90,
    lembrete: { tipo: "Óleo da direção · Hidráulica", meses: 24, km: 40000 },
    mensagemCliente:
      "O fluido da direção do seu {modelo} está no prazo de revisão/troca. Podemos agendar?",
  },
  {
    id: "bomba-agua",
    grupo: "Arrefecimento",
    nome: "Bomba d'água",
    descricao:
      "Substituída a bomba d'água. Sistema completado, sangrado e conferido em temperatura de trabalho.",
    garantiaDias: 90,
  },
  {
    id: "valvula-termo",
    grupo: "Arrefecimento",
    nome: "Válvula termostática",
    descricao:
      "Substituída a válvula termostática. Sistema sangrado e temperatura conferida.",
    garantiaDias: 90,
  },
  {
    id: "radiador",
    grupo: "Arrefecimento",
    nome: "Radiador",
    descricao:
      "Substituído o radiador. Sistema preenchido com aditivo, sangrado e testado sem vazamento.",
    garantiaDias: 90,
  },
  {
    id: "mangueira",
    grupo: "Arrefecimento",
    nome: "Mangueira do radiador",
    descricao:
      "Substituída a mangueira do arrefecimento. Conferidos abraçadeiras e vazamentos.",
    garantiaDias: 90,
  },
  {
    id: "aditivo",
    grupo: "Arrefecimento",
    nome: "Aditivo do radiador",
    descricao:
      "Substituído o líquido de arrefecimento. Sistema sangrado e nível conferido.",
    garantiaDias: 90,
    lembrete: { tipo: "Troca do aditivo", meses: 24, km: 40000 },
    mensagemCliente:
      "O aditivo do radiador do seu {modelo} está no prazo de troca. Podemos agendar?",
  },
  {
    id: "ventoinha",
    grupo: "Arrefecimento",
    nome: "Eletroventilador",
    descricao:
      "Revisado o eletroventilador. Conferido o acionamento ao atingir a temperatura.",
    garantiaDias: 90,
  },
  {
    id: "gas-ar",
    grupo: "Ar-condicionado",
    nome: "Carga de gás",
    descricao:
      "Realizada a carga de gás do ar-condicionado. Conferidos pressão e temperatura de saída.",
    garantiaDias: 90,
  },
  {
    id: "higienizacao-ar",
    grupo: "Ar-condicionado",
    nome: "Higienização do ar",
    descricao:
      "Higienizado o sistema de ar-condicionado e substituído o filtro de cabine.",
    garantiaDias: 90,
    lembrete: { tipo: "Higienização do ar-condicionado", meses: 12, km: 15000 },
    mensagemCliente:
      "O ar-condicionado do seu {modelo} já pode ser higienizado. Podemos agendar?",
  },
  {
    id: "compressor",
    grupo: "Ar-condicionado",
    nome: "Compressor",
    descricao:
      "Substituído o compressor do ar-condicionado. Sistema evacuado, carregado e testado.",
    garantiaDias: 90,
  },
  {
    id: "bateria",
    grupo: "Elétrica",
    nome: "Bateria",
    descricao:
      "Substituída a bateria. Conferidos terminais, fixação e tensão de carga.",
    garantiaDias: 90,
    lembrete: { tipo: "Bateria · 24 meses", meses: 24, km: 40000 },
    mensagemCliente:
      "Está no prazo da revisão preventiva da bateria do seu {modelo}. Podemos agendar um teste rápido?",
  },
  {
    id: "alternador",
    grupo: "Elétrica",
    nome: "Alternador",
    descricao:
      "Revisado o alternador. Conferida a tensão de carga com os consumidores ligados.",
    garantiaDias: 90,
  },
  {
    id: "motor-partida",
    grupo: "Elétrica",
    nome: "Motor de partida",
    descricao: "Revisado o motor de partida. Testada a partida do motor.",
    garantiaDias: 90,
  },
  {
    id: "diagnostico",
    grupo: "Elétrica",
    nome: "Diagnóstico eletrônico",
    descricao:
      "Realizado diagnóstico eletrônico. Falhas lidas, interpretadas e registradas no atendimento.",
    garantiaDias: 0,
  },
  {
    id: "sensor-abs",
    grupo: "Elétrica",
    nome: "Sensor do ABS",
    descricao:
      "Substituído o sensor do ABS. Luz do painel conferida após o teste.",
    garantiaDias: 90,
  },
  {
    id: "lampadas",
    grupo: "Elétrica",
    nome: "Lâmpadas",
    descricao: "Substituídas as lâmpadas informadas. Funcionamento conferido.",
    garantiaDias: 30,
  },
  {
    id: "alinhamento",
    grupo: "Pneus",
    nome: "Alinhamento",
    descricao:
      "Realizado o alinhamento da direção. Ângulos conferidos conforme a especificação do veículo.",
    garantiaDias: 30,
  },
  {
    id: "balanceamento",
    grupo: "Pneus",
    nome: "Balanceamento",
    descricao: "Realizado o balanceamento das rodas. Vibração conferida.",
    garantiaDias: 30,
  },
  {
    id: "rodizio",
    grupo: "Pneus",
    nome: "Rodízio de pneus",
    descricao:
      "Realizado o rodízio dos pneus e conferida a calibragem, inclusive o estepe.",
    garantiaDias: 0,
    lembrete: { tipo: "Rodízio de pneus", meses: 6, km: 10000 },
    mensagemCliente:
      "Os pneus do seu {modelo} já podem fazer o rodízio. Podemos agendar?",
  },
  {
    id: "pneu",
    grupo: "Pneus",
    nome: "Conserto de pneu",
    descricao:
      "Reparado o pneu. Conferidas a vedação e a calibragem antes da entrega.",
    garantiaDias: 30,
  },
  {
    id: "geometria",
    grupo: "Pneus",
    nome: "Geometria",
    descricao:
      "Realizadas a geometria e a conferência do alinhamento. Direção testada.",
    garantiaDias: 30,
  },
  {
    id: "silencioso",
    grupo: "Escapamento",
    nome: "Silencioso",
    descricao:
      "Substituído o silencioso. Conferidas as fixações e a ausência de vazamento de gases.",
    garantiaDias: 90,
  },
  {
    id: "flexivel-escape",
    grupo: "Escapamento",
    nome: "Flexível do escapamento",
    descricao:
      "Substituído o flexível do escapamento. Conferida a vedação dos gases.",
    garantiaDias: 90,
  },
  {
    id: "catalisador",
    grupo: "Escapamento",
    nome: "Catalisador",
    descricao:
      "Substituído o catalisador. Conferidos ruído, vedação e luz de injeção.",
    garantiaDias: 90,
  },
];

function normalizeSearch(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

export function filtrarServicos(termo: string, grupo: string) {
  const tokens = normalizeSearch(termo).trim().split(/\s+/).filter(Boolean);
  return SERVICOS_PRONTOS.filter((item) => {
    if (grupo && item.grupo !== grupo) return false;
    if (tokens.length === 0) return true;
    const haystack = normalizeSearch(
      `${item.nome} ${item.grupo} ${item.descricao}`,
    );
    return tokens.every((token) => haystack.includes(token));
  });
}

export function mensagemRetornoServico(input: {
  tipo: string;
  nome?: string | null;
  modelo: string;
}) {
  const primeiro = input.nome?.trim().split(/\s+/)[0];
  const saudacao = primeiro ? `Olá, ${primeiro}!` : "Olá!";
  const alvo = normalizeSearch(input.tipo).trim();
  const baseAlvo = alvo.split("·")[0]?.trim() ?? alvo;
  const preset = SERVICOS_PRONTOS.find((item) => {
    const lembreteTipo = item.lembrete
      ? normalizeSearch(item.lembrete.tipo)
      : "";
    const lembreteBase = lembreteTipo.split("·")[0]?.trim() ?? lembreteTipo;
    const nome = normalizeSearch(item.nome);
    return (
      lembreteTipo === alvo ||
      lembreteBase === baseAlvo ||
      nome === alvo ||
      nome === baseAlvo ||
      (item.mensagemCliente &&
        baseAlvo.length >= 4 &&
        (lembreteTipo.includes(baseAlvo) ||
          baseAlvo.includes(nome) ||
          (item.id === "oleo-motor" && baseAlvo.startsWith("troca de oleo")) ||
          (item.id === "rodizio" &&
            (baseAlvo.includes("alinhamento") ||
              baseAlvo.includes("rodizio"))) ||
          (item.id === "higienizacao-ar" &&
            baseAlvo.includes("ar-condicionado")) ||
          (item.id === "pastilhas" && baseAlvo.includes("freios")) ||
          (item.id === "velas" && baseAlvo.includes("velas"))))
    );
  });
  const corpo = preset?.mensagemCliente
    ? preset.mensagemCliente.split("{modelo}").join(input.modelo)
    : `Podemos combinar o retorno para ${input.tipo.toLowerCase()} do seu ${input.modelo}?`;
  return `${saudacao} Aqui é da Shellton Auto Mecânica. ${corpo}`;
}
