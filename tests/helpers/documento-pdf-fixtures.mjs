import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { runInNewContext } from "node:vm";
import { randomUUID } from "node:crypto";
import ts from "typescript";
const require = createRequire(import.meta.url);
function load(file, imports) {
  const { outputText } = ts.transpileModule(
    readFileSync(new URL(file, import.meta.url), "utf8"),
    {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2022,
      },
    },
  );
  const context = {
    exports: {},
    Date,
    Blob,
    File,
    URL,
    console,
    require: (name) => {
      if (!(name in imports)) throw Error("Unexpected PDF import: " + name);
      return imports[name];
    },
  };
  runInNewContext(outputText, context, { filename: file });
  return context.exports;
}
const masks = load("../../src/lib/masks.ts", {});
export const documentRules = load("../../src/lib/documentos.ts", {
  "@/lib/utils": { generateId: randomUUID },
  "@/lib/masks": masks,
});
export const logoDataUrl =
  "data:image/png;base64," +
  readFileSync(
    new URL("../../public/shellton-logo-pdf.png", import.meta.url),
  ).toString("base64");
export const pdf = load("../../src/lib/documento-pdf.ts", {
  jspdf: { default: require("jspdf").jsPDF },
  "jspdf-autotable": { default: require("jspdf-autotable").autoTable },
  "./empresa-logo": { resolveLogoForPdf: async () => logoDataUrl },
  "./masks": masks,
  "./documentos": documentRules,
});
export const demoEmpresa = {
  id: "demo",
  razao_social: "Shellton Auto Mecânica - Demonstração",
  nome_fantasia: "Shellton Auto Mecânica",
  cnpj: "00000000000100",
  inscricao_estadual: "",
  endereco: "Endereço ilustrativo, 100",
  cidade_uf: "São Paulo - SP",
  telefone: "",
  email: "oficina@example.com",
  logo_base64: null,
  assinatura_base64: null,
  assinatura_responsavel: "Responsável pela oficina",
  updated_at: "2026-12-07T12:00:00Z",
};
export function demoDraft(tipo = "orcamento") {
  return {
    tipo,
    clienteNome: "Cliente de Demonstração",
    cpfCnpj: "",
    telefone: "",
    modelo: "Volkswagen Gol 1.6 - 2018",
    placa: "ABC1D23",
    maoDeObra: [
      {
        id: "1",
        descricao: "Diagnóstico e inspeção preventiva",
        quantidade: 1,
        valorUnitario: 120,
      },
      {
        id: "2",
        descricao: "Substituição do óleo e do filtro do motor",
        quantidade: 1,
        valorUnitario: 95,
      },
    ],
    produtos: [
      {
        id: "3",
        descricao: "Óleo de motor 5W-30 (litro)",
        quantidade: 4,
        valorUnitario: 49.9,
      },
      {
        id: "4",
        descricao: "Filtro de óleo",
        quantidade: 1,
        valorUnitario: 39.9,
      },
    ],
    desconto: 24.5,
    observacoes:
      "Modelo demonstrativo. Dados fictícios.\nConferir os itens e os valores discriminados neste documento.",
  };
}
export const issuedAt = new Date("2026-12-07T13:30:00-03:00");

export function longDraft() {
  const draft = demoDraft();
  const items = (prefix, count) =>
    Array.from({ length: count }, (_, index) => ({
      id: `${prefix}-${index + 1}`,
      descricao: `${prefix}_${String(index + 1).padStart(3, "0")} - Inspeção detalhada do conjunto e conferência dos componentes utilizados neste atendimento demonstrativo.`,
      quantidade: index + 1,
      valorUnitario: 123.45,
    }));
  draft.clienteNome =
    "Cliente de Demonstração com Nome Completo para Conferência de Quebra de Linha";
  draft.modelo =
    "Volkswagen Gol 1.6 - versão demonstrativa com descrição completa do veículo";
  draft.maoDeObra = items("SERVICO", 28);
  draft.produtos = items("PRODUTO", 18);
  draft.observacoes = Array.from(
    { length: 32 },
    (_, index) =>
      `NOTA_${String(index + 1).padStart(3, "0")} - Observação demonstrativa para conferir paginação e legibilidade. Todos os dados deste documento são fictícios.`,
  ).join("\n");
  return draft;
}
