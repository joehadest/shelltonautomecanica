import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import type { ConfiguracaoEmpresa } from "./types";
import { resolveLogoForPdf } from "./empresa-logo";
import { maskCnpj } from "./masks";
import {
  type DocumentoDraft,
  type DocumentoItem,
  type DocumentoTipo,
  DOCUMENTO_TIPO_LABEL,
  buildWhatsAppShortMessage,
  calcularTotais,
  formatCurrency,
  formatPhoneDisplay,
  itemSubtotal,
} from "./documentos";

const RED: [number, number, number] = [203, 35, 56];
const INK: [number, number, number] = [32, 39, 43];
const MUTED: [number, number, number] = [103, 113, 119];
const LINE: [number, number, number] = [221, 226, 229];
const SOFT: [number, number, number] = [246, 248, 249];
const MARGIN = 16;
const CONTINUATION_TOP = 34;
const BOTTOM = 273;

export interface DocumentoPdfOptions {
  /** Optional deterministic assets/date for previews and offline generation. */
  issuedAt?: Date;
  logoDataUrl?: string | null;
}

function text(value: string): string {
  return value
    .replace(/[\u2010-\u2015\u2212]/g, "-")
    .replace(/\u00a0/g, " ")
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201c\u201d]/g, '"');
}
function money(value: number) {
  return text(formatCurrency(value));
}
function imageFormat(source: string): "PNG" | "JPEG" | "WEBP" {
  return /image\/jpe?g/i.test(source)
    ? "JPEG"
    : /image\/webp/i.test(source)
      ? "WEBP"
      : "PNG";
}
function placeImage(
  doc: jsPDF,
  source: string | null,
  x: number,
  y: number,
  width: number,
  height: number,
): boolean {
  if (!source) return false;
  try {
    const dimensions = doc.getImageProperties(source);
    const scale = Math.min(
      width / dimensions.width,
      height / dimensions.height,
    );
    const w = dimensions.width * scale,
      h = dimensions.height * scale;
    doc.addImage(
      source,
      imageFormat(source),
      x + (width - w) / 2,
      y + (height - h) / 2,
      w,
      h,
      undefined,
      "FAST",
    );
    return true;
  } catch {
    return false;
  }
}
function lines(
  doc: jsPDF,
  value: string,
  width: number,
  size: number,
  bold = false,
): string[] {
  doc.setFont("helvetica", bold ? "bold" : "normal");
  doc.setFontSize(size);
  return doc.splitTextToSize(text(value), width) as string[];
}
function label(
  doc: jsPDF,
  value: string,
  x: number,
  y: number,
  align: "left" | "right" = "left",
) {
  doc.setFont("helvetica", "bold");
  doc.setFontSize(7.2);
  doc.setTextColor(...MUTED);
  doc.text(value, x, y, { align });
}
function fitText(
  doc: jsPDF,
  value: string,
  x: number,
  y: number,
  width: number,
  size: number,
  align: "left" | "right" = "left",
) {
  doc.setFontSize(size);
  while (doc.getTextWidth(text(value)) > width && size > 7) {
    size -= 0.25;
    doc.setFontSize(size);
  }
  doc.text(text(value), x, y, { align });
}
function finalY(doc: jsPDF): number {
  return (
    (doc as jsPDF & { lastAutoTable?: { finalY: number } }).lastAutoTable
      ?.finalY ?? CONTINUATION_TOP
  );
}

export async function buildDocumentoPdf(
  draft: DocumentoDraft,
  empresa: ConfiguracaoEmpresa,
  options: DocumentoPdfOptions = {},
): Promise<jsPDF> {
  const doc = new jsPDF({ unit: "mm", format: "a4", compress: true });
  const logo =
    options.logoDataUrl === undefined
      ? await resolveLogoForPdf(empresa)
      : options.logoDataUrl;
  const date = options.issuedAt ?? new Date();
  const issued = date.toLocaleDateString("pt-BR", {
    timeZone: "America/Sao_Paulo",
  });
  const time = date.toLocaleTimeString("pt-BR", {
    timeZone: "America/Sao_Paulo",
    hour: "2-digit",
    minute: "2-digit",
  });
  const width = doc.internal.pageSize.getWidth();
  const right = width - MARGIN,
    contentWidth = width - MARGIN * 2;
  const totals = calcularTotais(draft);
  const services = draft.maoDeObra.filter((item) => item.descricao.trim());
  const products = draft.produtos.filter((item) => item.descricao.trim());
  const painted = new Set<number>();
  doc.setProperties({
    title: `${DOCUMENTO_TIPO_LABEL[draft.tipo]} - ${draft.clienteNome.trim() || "Cliente"}`,
    author: empresa.nome_fantasia,
    creator: "Shellton Workspace",
    subject: "Documento de atendimento da oficina",
  });
  doc.setCreationDate(date);

  function pageTop() {
    const page = doc.getCurrentPageInfo().pageNumber;
    if (painted.has(page)) return;
    painted.add(page);
    doc.setFillColor(...INK);
    doc.rect(0, 0, width, 2, "F");
    doc.setFillColor(...RED);
    doc.rect(0, 0, 56, 2, "F");
    if (page === 1) return;
    placeImage(doc, logo, MARGIN, 9, 16, 15);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(...INK);
    fitText(doc, empresa.nome_fantasia, MARGIN + 21, 15, 109, 9.5);
    label(doc, "CONTINUAÇÃO DO DOCUMENTO", MARGIN + 21, 21);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(...MUTED);
    fitText(doc, DOCUMENTO_TIPO_LABEL[draft.tipo], right, 16, 45, 9, "right");
    doc.setDrawColor(...LINE);
    doc.setLineWidth(0.25);
    doc.line(MARGIN, 28, right, 28);
  }
  function ensure(y: number, needed: number): number {
    if (y + needed <= BOTTOM) return y;
    doc.addPage();
    pageTop();
    return CONTINUATION_TOP;
  }
  function section(title: string, y: number, count?: number): number {
    y = ensure(y, 21);
    doc.setFillColor(...RED);
    doc.roundedRect(MARGIN, y - 3, 1.2, 4.5, 0.4, 0.4, "F");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(10);
    doc.setTextColor(...INK);
    doc.text(title, MARGIN + 4, y);
    if (count !== undefined) {
      doc.setFont("helvetica", "normal");
      doc.setFontSize(8);
      doc.setTextColor(...MUTED);
      doc.text(`${count} ${count === 1 ? "item" : "itens"}`, right, y, {
        align: "right",
      });
    }
    return y + 4;
  }

  pageTop();
  const hasLogo = placeImage(doc, logo, MARGIN, 12, 28, 25);
  const brandX = hasLogo ? MARGIN + 33 : MARGIN;
  const name = lines(
    doc,
    empresa.nome_fantasia.toUpperCase(),
    right - brandX - 37,
    12.5,
    true,
  );
  doc.setTextColor(...INK);
  doc.text(name, brandX, 17, { lineHeightFactor: 1.15 });
  const details = [
    empresa.razao_social,
    [
      empresa.cnpj.trim() ? `CNPJ ${maskCnpj(empresa.cnpj)}` : "",
      empresa.inscricao_estadual.trim()
        ? `IE ${empresa.inscricao_estadual}`
        : "",
    ]
      .filter(Boolean)
      .join("  |  "),
    [empresa.endereco, empresa.cidade_uf].filter(Boolean).join(" - "),
    [
      empresa.telefone.trim() ? formatPhoneDisplay(empresa.telefone) : "",
      empresa.email,
    ]
      .filter(Boolean)
      .join("  |  "),
  ]
    .filter((value) => value.trim())
    .flatMap((value) => lines(doc, value, right - brandX, 8));
  const detailsY = 17 + name.length * 5;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(...MUTED);
  doc.text(details, brandX, detailsY, { lineHeightFactor: 1.5 });
  label(doc, "EMITIDO EM", right, 13, "right");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.setTextColor(...INK);
  doc.text(issued, right, 19, { align: "right" });
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(...MUTED);
  doc.text(time, right, 24, { align: "right" });
  let y = Math.max(39, detailsY + details.length * 4.25) + 5;
  doc.setDrawColor(...LINE);
  doc.setLineWidth(0.3);
  doc.line(MARGIN, y, right, y);
  y += 11;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(23);
  doc.setTextColor(...INK);
  doc.text(DOCUMENTO_TIPO_LABEL[draft.tipo], MARGIN, y);
  y += 6;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(...MUTED);
  doc.text("DOCUMENTO INFORMATIVO  /  SEM VALOR FISCAL", MARGIN, y);
  y += 7;

  const gap = 5,
    customerW = (contentWidth - gap) * 0.57,
    vehicleW = contentWidth - gap - customerW;
  const customerName = lines(
    doc,
    draft.clienteNome.trim() || "Não informado",
    customerW - 10,
    10,
    true,
  );
  const customerDetails = [
    draft.cpfCnpj.trim() ? `CPF/CNPJ  ${draft.cpfCnpj.trim()}` : "",
    draft.telefone.trim()
      ? `WhatsApp  ${formatPhoneDisplay(draft.telefone)}`
      : "",
  ]
    .filter(Boolean)
    .flatMap((value) => lines(doc, value, customerW - 10, 8));
  const vehicleName = lines(
    doc,
    draft.modelo.trim() || "Não informado",
    vehicleW - 10,
    10,
    true,
  );
  const cardH = Math.max(
    26,
    15 + customerName.length * 4.2 + customerDetails.length * 3.7,
    21 + vehicleName.length * 4.2,
  );
  y = ensure(y, cardH + 4);
  for (const [x, w] of [
    [MARGIN, customerW],
    [MARGIN + customerW + gap, vehicleW],
  ]) {
    doc.setFillColor(...SOFT);
    doc.setDrawColor(...LINE);
    doc.setLineWidth(0.2);
    doc.roundedRect(x, y, w, cardH, 2, 2, "FD");
  }
  label(doc, "CLIENTE", MARGIN + 5, y + 6);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.setTextColor(...INK);
  doc.text(customerName, MARGIN + 5, y + 12, { lineHeightFactor: 1.2 });
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(...MUTED);
  doc.text(customerDetails, MARGIN + 5, y + 14 + customerName.length * 4.2, {
    lineHeightFactor: 1.3,
  });
  const vx = MARGIN + customerW + gap + 5;
  label(doc, "VEÍCULO", vx, y + 6);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.setTextColor(...INK);
  doc.text(vehicleName, vx, y + 12, { lineHeightFactor: 1.2 });
  doc.setFont("courier", "bold");
  doc.setFontSize(10);
  doc.setTextColor(...RED);
  doc.text(
    draft.placa.trim().toUpperCase() || "Placa não informada",
    vx,
    y + 16 + vehicleName.length * 4.2,
  );
  y += cardH + 9;

  function items(
    title: string,
    values: DocumentoItem[],
    start: number,
  ): number {
    // Keep the section title, table header and first row on the same page.
    const first = values[0];
    const firstRowLines = first
      ? Math.max(
          lines(doc, first.descricao.trim(), contentWidth - 82.2, 9).length,
          lines(doc, String(Math.max(0, first.quantidade)), 7.8, 9).length,
          lines(doc, money(Math.max(0, first.valorUnitario)), 25.8, 9).length,
          lines(doc, money(itemSubtotal(first)), 27.8, 9, true).length,
        )
      : 1;
    const firstRowHeight =
      firstRowLines * ((9 * 1.15) / doc.internal.scaleFactor) + 5.2;
    start = ensure(
      start,
      Math.min(BOTTOM - CONTINUATION_TOP, 4 + 8 + firstRowHeight + 1),
    );
    const top = section(title, start, values.length);
    autoTable(doc, {
      startY: top,
      head: [["DESCRIÇÃO", "QTD.", "VALOR UNIT.", "SUBTOTAL"]],
      body: values.length
        ? values.map((item) => [
            text(item.descricao.trim()),
            String(Math.max(0, item.quantidade)),
            money(Math.max(0, item.valorUnitario)),
            money(itemSubtotal(item)),
          ])
        : [["Nenhum item informado.", "", "", ""]],
      theme: "plain",
      styles: {
        font: "helvetica",
        fontSize: 9,
        cellPadding: 2.6,
        textColor: INK,
        lineColor: LINE,
        lineWidth: { bottom: 0.15 },
        valign: "middle",
        overflow: "linebreak",
      },
      headStyles: {
        fillColor: [236, 240, 242],
        textColor: MUTED,
        fontSize: 7,
        fontStyle: "bold",
        cellPadding: 2.4,
      },
      alternateRowStyles: { fillColor: [249, 250, 251] },
      columnStyles: {
        0: { cellWidth: contentWidth - 77 },
        1: { cellWidth: 13, halign: "center" },
        2: { cellWidth: 31, halign: "right" },
        3: { cellWidth: 33, halign: "right", fontStyle: "bold" },
      },
      margin: {
        left: MARGIN,
        right: MARGIN,
        top: CONTINUATION_TOP,
        bottom: 24,
      },
      rowPageBreak: "avoid",
      willDrawPage: pageTop,
    });
    return finalY(doc) + 8;
  }
  if (services.length || !products.length)
    y = items("Mão de obra e serviços", services, y);
  if (products.length) y = items("Peças e produtos", products, y);

  const summaryW = 81,
    summaryX = right - summaryW,
    noteW = contentWidth - summaryW - 7;
  const rows: [string, string][] = [
    ...(services.length
      ? [["Mão de obra", money(totals.subtotalMaoDeObra)] as [string, string]]
      : []),
    ...(products.length
      ? [
          ["Peças e produtos", money(totals.subtotalProdutos)] as [
            string,
            string,
          ],
        ]
      : []),
    ["Subtotal geral", money(totals.subtotal)],
    ...(totals.desconto > 0
      ? [["Desconto", `- ${money(totals.desconto)}`] as [string, string]]
      : []),
  ];
  const noteLines = lines(doc, draft.observacoes.trim(), noteW - 10, 9);
  const shortNote = Boolean(draft.observacoes.trim()) && noteLines.length <= 11;
  const summaryH = rows.length * 5.6 + 24;
  const closingH = Math.max(
    summaryH,
    shortNote ? noteLines.length * 4 + 16 : 30,
  );
  y = ensure(y, closingH);
  doc.setFillColor(...SOFT);
  doc.setDrawColor(...LINE);
  doc.setLineWidth(0.2);
  doc.roundedRect(summaryX, y, summaryW, summaryH, 2, 2, "FD");
  rows.forEach(([name, value], index) => {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    doc.setTextColor(...MUTED);
    doc.text(name, summaryX + 5, y + 7 + index * 5.6);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(...INK);
    fitText(doc, value, right - 5, y + 7 + index * 5.6, 42, 9, "right");
  });
  const totalY = y + rows.length * 5.6 + 4;
  doc.setDrawColor(...RED);
  doc.setLineWidth(0.65);
  doc.line(summaryX + 5, totalY, right - 5, totalY);
  label(doc, "TOTAL", summaryX + 5, totalY + 8);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(...RED);
  fitText(
    doc,
    money(totals.total),
    right - 5,
    totalY + 14,
    summaryW - 10,
    18,
    "right",
  );
  label(
    doc,
    shortNote ? "OBSERVAÇÕES" : "RESUMO DO ATENDIMENTO",
    MARGIN,
    y + 5,
  );
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(...MUTED);
  const leftCopy = shortNote
    ? noteLines
    : lines(
        doc,
        "Valores referentes aos serviços e produtos descritos neste documento.",
        noteW - 5,
        9,
      );
  doc.text(leftCopy, MARGIN, y + 12, { lineHeightFactor: 1.4 });
  y += closingH + 8;
  if (draft.observacoes.trim() && !shortNote) {
    y = ensure(y, 24);
    autoTable(doc, {
      startY: y,
      head: [["OBSERVAÇÕES"]],
      body: draft.observacoes
        .trim()
        .split(/\r?\n/)
        .map((line) => [text(line) || " "]),
      theme: "plain",
      styles: {
        fontSize: 9,
        textColor: MUTED,
        cellPadding: { top: 1.5, bottom: 1.5, left: 4, right: 4 },
        overflow: "linebreak",
        fillColor: SOFT,
      },
      headStyles: {
        textColor: INK,
        fontStyle: "bold",
        fontSize: 8,
        fillColor: SOFT,
        cellPadding: 4,
      },
      margin: {
        left: MARGIN,
        right: MARGIN,
        top: CONTINUATION_TOP,
        bottom: 24,
      },
      rowPageBreak: "avoid",
      willDrawPage: pageTop,
    });
    y = finalY(doc) + 8;
  }

  const signatureW = (contentWidth - 10) / 2;
  const customerSign = lines(
    doc,
    draft.clienteNome.trim() || "Cliente",
    signatureW - 4,
    8.5,
    true,
  );
  const companySign = lines(
    doc,
    empresa.nome_fantasia,
    signatureW - 4,
    8.5,
    true,
  );
  const responsible = lines(
    doc,
    empresa.assinatura_responsavel.trim() || "Responsável pela oficina",
    signatureW - 4,
    7.5,
  );
  const signH =
    33 +
    Math.max(
      customerSign.length * 3.7 + 4,
      companySign.length * 3.7 + responsible.length * 3.4,
    );
  y = ensure(y, signH);
  label(doc, "CONFERÊNCIA E ASSINATURAS", MARGIN, y + 3);
  const signLine = y + 24,
    rx = MARGIN + signatureW + 10;
  placeImage(
    doc,
    empresa.assinatura_base64,
    rx + 7,
    y + 6,
    signatureW - 14,
    16,
  );
  doc.setDrawColor(172, 181, 186);
  doc.setLineWidth(0.3);
  for (const x of [MARGIN, rx])
    doc.line(x + 2, signLine, x + signatureW - 2, signLine);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.5);
  doc.setTextColor(...INK);
  doc.text(customerSign, MARGIN + signatureW / 2, signLine + 5, {
    align: "center",
    lineHeightFactor: 1.2,
  });
  doc.text(companySign, rx + signatureW / 2, signLine + 5, {
    align: "center",
    lineHeightFactor: 1.2,
  });
  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.5);
  doc.setTextColor(...MUTED);
  doc.text(
    "Cliente",
    MARGIN + signatureW / 2,
    signLine + 5 + customerSign.length * 3.7,
    { align: "center" },
  );
  doc.text(
    responsible,
    rx + signatureW / 2,
    signLine + 5 + companySign.length * 3.7,
    { align: "center", lineHeightFactor: 1.2 },
  );

  const pageCount = doc.getNumberOfPages();
  for (let page = 1; page <= pageCount; page++) {
    doc.setPage(page);
    doc.setDrawColor(...LINE);
    doc.setLineWidth(0.25);
    doc.line(MARGIN, 280, right, 280);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(...MUTED);
    fitText(doc, empresa.nome_fantasia, MARGIN, 285, 115, 7.5);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7);
    doc.text("Documento informativo. Não substitui nota fiscal.", MARGIN, 289);
    doc.text(`${page} / ${pageCount}`, right, 289, { align: "right" });
  }
  return doc;
}

export function buildDocumentoFilename(draft: DocumentoDraft): string {
  const nomes: Record<DocumentoTipo, string> = {
    orcamento: "orcamento",
    recibo: "recibo",
    nota_servico: "nota-de-servico",
  };
  const tipo = nomes[draft.tipo];
  const nome =
    draft.clienteNome
      .trim()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-zA-Z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .toLowerCase()
      .slice(0, 30) || "cliente";
  const date = new Date().toISOString().slice(0, 10);
  return `shellton-${tipo}-${nome}-${date}.pdf`;
}

export async function downloadDocumentoPdf(
  draft: DocumentoDraft,
  empresa: ConfiguracaoEmpresa,
): Promise<void> {
  const doc = await buildDocumentoPdf(draft, empresa);
  doc.save(buildDocumentoFilename(draft));
}

export async function documentoPdfBlob(
  draft: DocumentoDraft,
  empresa: ConfiguracaoEmpresa,
): Promise<Blob> {
  const doc = await buildDocumentoPdf(draft, empresa);
  return doc.output("blob");
}

export async function shareDocumentoPdf(
  draft: DocumentoDraft,
  empresa: ConfiguracaoEmpresa,
): Promise<"shared" | "downloaded"> {
  const filename = buildDocumentoFilename(draft);
  const blob = await documentoPdfBlob(draft, empresa);
  const file = new File([blob], filename, { type: "application/pdf" });

  if (typeof navigator !== "undefined" && navigator.share) {
    const payload = {
      files: [file],
      title: DOCUMENTO_TIPO_LABEL[draft.tipo],
      text: buildWhatsAppShortMessage(draft),
    };
    if (navigator.canShare?.(payload)) {
      await navigator.share(payload);
      return "shared";
    }
  }

  await downloadDocumentoPdf(draft, empresa);
  return "downloaded";
}
