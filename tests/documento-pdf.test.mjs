import assert from "node:assert/strict";
import test from "node:test";
import {
  pdf,
  documentRules,
  demoDraft,
  demoEmpresa,
  issuedAt,
  logoDataUrl,
  longDraft,
} from "./helpers/documento-pdf-fixtures.mjs";

// Inspect the actual jsPDF page instructions before stream compression.
const pages = (doc) =>
  doc.internal.pages.slice(1).map((page) => page.join("\n"));

for (const tipo of documentRules.DOCUMENTO_TIPOS) {
  test(`${tipo}: documento comum cabe em A4 com valores e assinaturas`, async () => {
    const doc = await pdf.buildDocumentoPdf(demoDraft(tipo), demoEmpresa, {
      issuedAt,
    });
    const [page] = pages(doc);
    assert.equal(doc.getNumberOfPages(), 1);
    assert.ok(Math.abs(doc.internal.pageSize.getWidth() - 210) < 0.1);
    assert.ok(Math.abs(doc.internal.pageSize.getHeight() - 297) < 0.1);
    for (const value of [
      documentRules.DOCUMENTO_TIPO_LABEL[tipo],
      "07/12/2026",
      "13:30",
      "ABC1D23",
      "Cliente de Demonstração",
      "R$ 454,50",
      "- R$ 24,50",
      "R$ 430,00",
      "CONFERÊNCIA E ASSINATURAS",
      "Responsável pela oficina",
      "1 / 1",
    ])
      assert.ok(page.includes(`(${value}) Tj`), `Conteúdo ausente: ${value}`);
    assert.ok(
      page.includes("/I0 Do"),
      "A nova logo deve estar incorporada ao PDF",
    );
    assert.ok(doc.output("arraybuffer").byteLength > 1000);
  });
}

test("documento extenso preserva todos os itens e observações com rodapé e cabeçalho em cada página", async () => {
  const draft = longDraft();
  const doc = await pdf.buildDocumentoPdf(draft, demoEmpresa, { issuedAt });
  const outputPages = pages(doc);
  assert.ok(outputPages.length > 2);
  const content = outputPages.join("\n");
  for (const item of [...draft.maoDeObra, ...draft.produtos]) {
    assert.equal(content.split(item.descricao.split(" - ")[0]).length - 1, 1);
  }
  for (let i = 1; i <= 32; i++) {
    assert.ok(content.includes(`NOTA_${String(i).padStart(3, "0")}`));
  }
  outputPages.forEach((page, index) => {
    assert.ok(page.includes(`(${index + 1} / ${outputPages.length}) Tj`));
    assert.ok(page.includes("Não substitui nota fiscal."));
    assert.ok(page.includes("/I0 Do"));
    if (index > 0) assert.ok(page.includes("CONTINUAÇÃO DO DOCUMENTO"));
    if (
      page.includes("(Peças e produtos) Tj") &&
      page.includes("(18 itens) Tj")
    )
      assert.ok(
        page.includes("PRODUTO_001"),
        "Título da seção deve acompanhar seu primeiro item",
      );
  });
  const total = documentRules
    .formatCurrency(documentRules.calcularTotais(draft).total)
    .replace(/\u00a0/g, " ");
  assert.ok(content.includes(`(${total}) Tj`));
  assert.ok(outputPages.at(-1).includes("CONFERÊNCIA E ASSINATURAS"));
});

test("campos opcionais vazios e imagens inválidas não impedem a exportação", async () => {
  const draft = documentRules.createEmptyDraft();
  const doc = await pdf.buildDocumentoPdf(
    draft,
    {
      ...demoEmpresa,
      assinatura_base64: "data:image/png;base64,invalid",
    },
    { issuedAt, logoDataUrl: "data:image/png;base64,invalid" },
  );
  const content = pages(doc).join("\n");
  assert.equal(doc.getNumberOfPages(), 1);
  for (const value of [
    "Não informado",
    "Placa não informada",
    "Nenhum item informado.",
    "R$ 0,00",
  ])
    assert.ok(content.includes(value));
  assert.ok(!content.includes("/I0 Do"));
});

test("logo e assinatura preservam suas proporções ao serem incorporadas", async () => {
  const doc = await pdf.buildDocumentoPdf(
    demoDraft(),
    {
      ...demoEmpresa,
      assinatura_base64: logoDataUrl,
    },
    { issuedAt },
  );
  const placements = [
    ...pages(doc)
      .join("\n")
      .matchAll(/([\d.]+) 0 0 ([\d.]+) [\d.]+ [\d.]+ cm\s+\/I\d+ Do/g),
  ];
  assert.equal(placements.length, 2);
  for (const placement of placements)
    assert.ok(
      Math.abs(Number(placement[1]) / Number(placement[2]) - 1.2) < 0.001,
    );
});
