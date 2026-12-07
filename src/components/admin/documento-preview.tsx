import type { ConfiguracaoEmpresa } from "@/lib/types";
import { DEFAULT_LOGO_PATH } from "@/lib/empresa-logo";
import { maskCnpj } from "@/lib/masks";
import {
  type DocumentoDraft,
  type DocumentoItem,
  DOCUMENTO_TIPO_LABEL,
  calcularTotais,
  formatCurrency,
  formatPhoneDisplay,
  itemSubtotal,
} from "@/lib/documentos";
import styles from "./documentos.module.css";

function ItemTable({
  title,
  items,
  subtotal,
}: {
  title: string;
  items: DocumentoItem[];
  subtotal: number;
}) {
  const valid = items.filter((item) => item.descricao.trim());
  return (
    <section className={styles.paperSection}>
      <h3>{title}</h3>
      <div
        className={styles.tableScroll}
        tabIndex={0}
        role="region"
        aria-label={`Tabela de ${title.toLowerCase()}`}
      >
        <table>
          <caption className={styles.srOnly}>{title}</caption>
          <thead>
            <tr>
              <th scope="col">Descrição</th>
              <th scope="col">Qtd.</th>
              <th scope="col">Unitário</th>
              <th scope="col">Subtotal</th>
            </tr>
          </thead>
          <tbody>
            {valid.length ? (
              valid.map((item) => (
                <tr key={item.id}>
                  <td>{item.descricao}</td>
                  <td>{item.quantidade}</td>
                  <td>{formatCurrency(item.valorUnitario)}</td>
                  <td>{formatCurrency(itemSubtotal(item))}</td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={4}>Nenhum item informado.</td>
              </tr>
            )}
          </tbody>
          <tfoot>
            <tr>
              <td colSpan={3}>Subtotal</td>
              <td>{formatCurrency(subtotal)}</td>
            </tr>
          </tfoot>
        </table>
      </div>
    </section>
  );
}

export function DocumentoPreview({
  draft,
  empresa,
}: {
  draft: DocumentoDraft;
  empresa: ConfiguracaoEmpresa;
}) {
  const totals = calcularTotais(draft);
  return (
    <article className={styles.paper} aria-label="Prévia do documento">
      <header className={styles.paperHeader}>
        <div className={styles.paperBrand}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={empresa.logo_base64 || DEFAULT_LOGO_PATH}
            alt="Logo da oficina"
          />
          <div>
            <strong>{empresa.nome_fantasia.toUpperCase()}</strong>
            <p>{empresa.razao_social}</p>
            <p>
              CNPJ: {maskCnpj(empresa.cnpj)}
              {empresa.inscricao_estadual &&
                ` · IE: ${empresa.inscricao_estadual}`}
            </p>
            <p>
              {[empresa.endereco, empresa.cidade_uf]
                .filter(Boolean)
                .join(" — ")}
            </p>
            <p>
              {[
                empresa.telefone ? formatPhoneDisplay(empresa.telefone) : "",
                empresa.email,
              ]
                .filter(Boolean)
                .join(" · ")}
            </p>
          </div>
        </div>
      </header>
      <div className={styles.paperDocumentHeading}>
        <div>
          <h2 className={styles.paperTitle}>
            {DOCUMENTO_TIPO_LABEL[draft.tipo]}
          </h2>
          <p className={styles.paperNotice}>
            Documento informativo / sem valor fiscal
          </p>
        </div>
        <div className={styles.paperDate}>
          <span>EMITIDO EM</span>
          <strong>
            {new Date().toLocaleDateString("pt-BR", {
              timeZone: "America/Sao_Paulo",
            })}
          </strong>
        </div>
      </div>
      <div className={styles.paperClient}>
        <section>
          <small>CLIENTE</small>
          <strong>{draft.clienteNome.trim() || "Não informado"}</strong>
          {draft.cpfCnpj.trim() && <p>CPF/CNPJ {draft.cpfCnpj}</p>}
          {draft.telefone.trim() && (
            <p>WhatsApp {formatPhoneDisplay(draft.telefone)}</p>
          )}
        </section>
        <section>
          <small>VEÍCULO</small>
          <strong>{draft.modelo.trim() || "Não informado"}</strong>
          <p className={styles.paperPlate}>
            {draft.placa.trim().toUpperCase() || "Placa não informada"}
          </p>
        </section>
      </div>

      {(draft.maoDeObra.some((item) => item.descricao.trim()) ||
        !draft.produtos.some((item) => item.descricao.trim())) && (
        <ItemTable
          title="Mão de obra e serviços"
          items={draft.maoDeObra}
          subtotal={totals.subtotalMaoDeObra}
        />
      )}
      {draft.produtos.some((item) => item.descricao.trim()) && (
        <ItemTable
          title="Peças e produtos"
          items={draft.produtos}
          subtotal={totals.subtotalProdutos}
        />
      )}
      <div className={styles.paperClosing}>
        <section>
          <h3>
            {draft.observacoes.trim() ? "Observações" : "Resumo do atendimento"}
          </h3>
          <p className={styles.paperObservations}>
            {draft.observacoes.trim() ||
              "Valores referentes aos serviços e produtos descritos neste documento."}
          </p>
        </section>
        <div className={styles.paperTotals}>
          {draft.maoDeObra.some((item) => item.descricao.trim()) && (
            <div>
              <span>Mão de obra</span>
              <strong>{formatCurrency(totals.subtotalMaoDeObra)}</strong>
            </div>
          )}
          {draft.produtos.some((item) => item.descricao.trim()) && (
            <div>
              <span>Peças e produtos</span>
              <strong>{formatCurrency(totals.subtotalProdutos)}</strong>
            </div>
          )}
          <div>
            <span>Subtotal geral</span>
            <strong>{formatCurrency(totals.subtotal)}</strong>
          </div>
          {totals.desconto > 0 && (
            <div>
              <span>Desconto</span>
              <strong>- {formatCurrency(totals.desconto)}</strong>
            </div>
          )}
          <div className={styles.paperGrandTotal}>
            <span>TOTAL</span>
            <strong>{formatCurrency(totals.total)}</strong>
          </div>
        </div>
      </div>

      <section className={styles.paperSection}>
        <h3>Assinaturas</h3>
        <div className={styles.signatures}>
          <div className={styles.signature}>
            <div className={styles.signatureSpace}>Assinatura do cliente</div>
            <p>{draft.clienteNome.trim() || "Cliente"}</p>
            <small>Cliente</small>
          </div>
          <div className={styles.signature}>
            <div className={styles.signatureSpace}>
              {empresa.assinatura_base64 ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={empresa.assinatura_base64}
                  alt="Assinatura da empresa"
                />
              ) : (
                "Assinatura da oficina"
              )}
            </div>
            <p>{empresa.nome_fantasia}</p>
            <small>{empresa.assinatura_responsavel}</small>
          </div>
        </div>
      </section>
      <p className={styles.paperFooter}>
        Documento informativo. Não substitui nota fiscal.
      </p>
    </article>
  );
}
