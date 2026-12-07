import { mkdirSync, writeFileSync } from "node:fs";
import {
  pdf,
  documentRules,
  demoDraft,
  demoEmpresa,
  issuedAt,
  longDraft,
} from "../tests/helpers/documento-pdf-fixtures.mjs";

for (const directory of ["output/pdf", "tmp/pdfs"])
  mkdirSync(directory, { recursive: true });
for (const tipo of documentRules.DOCUMENTO_TIPOS) {
  const doc = await pdf.buildDocumentoPdf(demoDraft(tipo), demoEmpresa, {
    issuedAt,
  });
  const path = `output/pdf/shellton-${tipo}-demonstracao.pdf`;
  writeFileSync(path, Buffer.from(doc.output("arraybuffer")));
  console.log(`${path}: ${doc.getNumberOfPages()} página(s)`);
}
const long = await pdf.buildDocumentoPdf(longDraft(), demoEmpresa, {
  issuedAt,
});
writeFileSync(
  "tmp/pdfs/documento-extenso.pdf",
  Buffer.from(long.output("arraybuffer")),
);
console.log(`Documento extenso: ${long.getNumberOfPages()} página(s)`);
