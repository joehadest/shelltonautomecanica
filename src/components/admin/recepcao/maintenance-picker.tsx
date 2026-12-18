"use client";

import { Droplets, Wrench } from "lucide-react";
import { Select } from "@/components/ui/select";
import {
  formatIntervaloTroca,
  getTipoTroca,
  getVariacaoPadrao,
  GRUPOS_TROCA,
  TROCA_CATALOGO,
  TROCAS_RAPIDAS_IDS,
  type TipoTroca,
  type VariacaoTroca,
} from "@/lib/recepcao/trocas";
import styles from "./recepcao.module.css";

export function MaintenancePicker({
  selectedTypeId,
  selectedVariationId,
  onSelectType,
  onSelectVariation,
  idPrefix = "troca",
}: {
  selectedTypeId: string;
  selectedVariationId: string | null;
  onSelectType: (tipo: TipoTroca, variacaoPadrao: VariacaoTroca) => void;
  onSelectVariation: (tipo: TipoTroca, variacao: VariacaoTroca) => void;
  idPrefix?: string;
}) {
  const currentType = getTipoTroca(selectedTypeId);
  const quickTypes = TROCAS_RAPIDAS_IDS.map((id) => getTipoTroca(id));
  const isOil = currentType.id === "oleo-motor";

  return (
    <div className={styles.form}>
      {/* Seleção do tipo de troca / manutenção */}
      <div className={styles.field}>
        <label
          htmlFor={`${idPrefix}-tipo`}
          className={styles.fieldTitleWithIcon}
        >
          <Wrench size={15} aria-hidden="true" />
          Qual troca ou manutenção?
        </label>
        <div
          className={styles.chipRow}
          role="group"
          aria-label="Trocas mais frequentes"
        >
          {quickTypes.map((item) => (
            <button
              key={item.id}
              type="button"
              className={styles.chip}
              aria-pressed={currentType.id === item.id}
              onClick={() => onSelectType(item, getVariacaoPadrao(item))}
            >
              {item.nome}
            </button>
          ))}
        </div>
        <Select
          id={`${idPrefix}-tipo`}
          value={currentType.id}
          onChange={(event) => {
            const next = getTipoTroca(event.target.value);
            onSelectType(next, getVariacaoPadrao(next));
          }}
        >
          {GRUPOS_TROCA.map((grupo) => (
            <optgroup key={grupo} label={grupo}>
              {TROCA_CATALOGO.filter((item) => item.grupo === grupo).map(
                (item) => (
                  <option key={item.id} value={item.id}>
                    {item.nome}
                  </option>
                ),
              )}
            </optgroup>
          ))}
        </Select>
      </div>

      {/* Variações da troca escolhida */}
      <div className={styles.field}>
        <span className={styles.fieldTitleWithIcon}>
          <Droplets size={15} aria-hidden="true" />
          {isOil
            ? "Tipo do óleo (define data e km automaticamente)"
            : `Variação de ${currentType.nome.toLowerCase()} (define data e km)`}
        </span>
        <div
          className={styles.intervalGrid}
          role="group"
          aria-label={`Variações de ${currentType.nome}`}
        >
          {currentType.variacoes.map((variacao) => (
            <button
              key={variacao.id}
              type="button"
              className={styles.intervalOption}
              aria-pressed={selectedVariationId === variacao.id}
              onClick={() => onSelectVariation(currentType, variacao)}
            >
              <strong>{variacao.label}</strong>
              <small>{formatIntervaloTroca(variacao.meses, variacao.km)}</small>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
