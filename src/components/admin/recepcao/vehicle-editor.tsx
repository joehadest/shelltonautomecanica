"use client";

import { useState } from "react";
import { Save, Loader2, UserRoundPlus, RotateCcw } from "lucide-react";
import { DocumentoModal } from "../documento-modal";
import { Input } from "@/components/ui/input";
import { MaskedInput } from "@/components/ui/masked-input";
import { Button } from "@/components/ui/button";
import { receptionApi } from "@/lib/recepcao/client";
import {
  normalizePlate,
  normalizeVin,
  validPlate,
  validVin,
} from "@/lib/recepcao/utils";
import type { VeiculoDetalhe, VeiculoForm } from "@/lib/recepcao/types";
import { PhotoReader } from "./photo-reader";
import styles from "./recepcao.module.css";

export function VehicleEditor({
  vehicle,
  plate = "",
  seed,
  onClose,
  onSaved,
}: {
  vehicle?: VeiculoDetalhe;
  plate?: string;
  seed?: Partial<VeiculoForm>;
  onClose: () => void;
  onSaved: (id: string, registerService?: boolean) => Promise<void>;
}) {
  const [form, setForm] = useState<VeiculoForm>(() => ({
    id: vehicle?.id,
    updated_at: vehicle?.updated_at,
    cliente_updated_at: vehicle?.cliente?.updated_at,
    trocar_proprietario: Boolean(vehicle?.cliente?.anonimizado_em),
    placa: vehicle?.placa ?? plate,
    modelo: vehicle?.modelo ?? "",
    telefone: vehicle?.cliente?.telefone ?? "",
    nome: vehicle?.cliente?.anonimizado_em
      ? ""
      : (vehicle?.cliente?.nome ?? ""),
    marca: vehicle?.marca ?? "",
    ano: vehicle?.ano?.toString() ?? "",
    cor: vehicle?.cor ?? "",
    chassi: vehicle?.chassi ?? "",
    consentimento_whatsapp: vehicle?.cliente?.consentimento_whatsapp ?? false,
    ...seed,
  }));
  const [expanded, setExpanded] = useState(Boolean(vehicle));
  const [registerService, setRegisterService] = useState(!vehicle);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  function update<K extends keyof VeiculoForm>(key: K, value: VeiculoForm[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  function undoOwnerChange() {
    if (!vehicle) return;
    setForm((current) => ({
      ...current,
      trocar_proprietario: false,
      nome: vehicle.cliente?.nome ?? "",
      telefone: vehicle.cliente?.telefone ?? "",
      consentimento_whatsapp: vehicle.cliente?.consentimento_whatsapp ?? false,
    }));
  }

  async function save(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    if (!validPlate(form.placa))
      return setError("Confira a placa. Use ABC1234 ou ABC1D23.");
    if (!form.modelo.trim()) return setError("Informe o modelo do veículo.");
    if (form.chassi && !validVin(form.chassi))
      return setError(
        "O chassi deve ter 17 caracteres, com letras e números válidos.",
      );
    const digits = form.telefone.replace(/\D/g, "");
    if (digits && !/^\d{10,11}$/.test(digits))
      return setError("Informe o telefone com DDD.");
    setBusy(true);
    try {
      const id = await receptionApi.saveVehicle(form);
      await onSaved(id, !vehicle && registerService);
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Não foi possível salvar o veículo.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <DocumentoModal
      eyebrow="Recepção da oficina"
      open
      onClose={() => {
        if (!busy) onClose();
      }}
      title={vehicle ? "Cadastro do veículo" : "Cadastro rápido"}
      description="Placa e modelo são suficientes para começar."
      footer={(close) => (
        <>
          <Button variant="outline" onClick={close} disabled={busy}>
            Cancelar
          </Button>
          <Button type="submit" form="vehicle-form" disabled={busy}>
            {busy ? <Loader2 className="animate-spin" /> : <Save />}
            {registerService ? "Salvar e registrar entrada" : "Salvar cadastro"}
          </Button>
        </>
      )}
    >
      <form id="vehicle-form" onSubmit={save} className={styles.form}>
        <fieldset disabled={busy} className={styles.form}>
          <div className={styles.twoColumns}>
            <label className={styles.field}>
              Placa *
              <Input
                required
                value={form.placa}
                maxLength={8}
                autoCapitalize="characters"
                autoComplete="off"
                spellCheck={false}
                enterKeyHint="next"
                onChange={(event) =>
                  update(
                    "placa",
                    normalizePlate(event.target.value).slice(0, 7),
                  )
                }
                placeholder="ABC1D23"
              />
            </label>
            <label className={styles.field}>
              Modelo *
              <Input
                required
                maxLength={160}
                value={form.modelo}
                onChange={(event) => update("modelo", event.target.value)}
                placeholder="Ex.: Gol 1.6"
                enterKeyHint="next"
              />
            </label>
          </div>

          <section className={styles.visitCard} aria-label="Dados do proprietário">
            <div className={styles.visitCardHeader}>
              <div className={styles.visitCardTitle}>
                <h4>Proprietário atual</h4>
              </div>
              {vehicle && !form.trocar_proprietario && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    update("trocar_proprietario", true);
                    update("nome", "");
                    update("telefone", "");
                    update("consentimento_whatsapp", false);
                  }}
                >
                  <UserRoundPlus /> Trocar dono
                </Button>
              )}
              {vehicle &&
                form.trocar_proprietario &&
                !vehicle.cliente?.anonimizado_em && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={undoOwnerChange}
                  >
                    <RotateCcw /> Manter anterior
                  </Button>
                )}
            </div>

            {vehicle && form.trocar_proprietario && (
              <p className={styles.alertText}>
                Novo proprietário — o histórico técnico do veículo será mantido.
              </p>
            )}

            <div className={styles.twoColumns}>
              <label className={styles.field}>
                Nome do cliente <span>opcional</span>
                <Input
                  maxLength={200}
                  autoComplete="name"
                  value={form.nome}
                  onChange={(event) => update("nome", event.target.value)}
                  placeholder="Pode completar depois"
                />
              </label>
              <label className={styles.field}>
                Telefone / WhatsApp <span>opcional</span>
                <MaskedInput
                  mask="phone"
                  type="tel"
                  autoComplete="tel-national"
                  value={form.telefone}
                  onValueChange={(value) => update("telefone", value)}
                  placeholder="(00) 00000-0000"
                />
              </label>
            </div>

            <label className={styles.check}>
              <input
                type="checkbox"
                checked={form.consentimento_whatsapp}
                onChange={(event) =>
                  update("consentimento_whatsapp", event.target.checked)
                }
              />
              <span>
                O cliente autorizou receber lembretes da oficina pelo WhatsApp.
              </span>
            </label>
          </section>

          {!vehicle && (
            <div className={styles.servicePrompt}>
              <label className={styles.check}>
                <input
                  type="checkbox"
                  checked={registerService}
                  onChange={(event) => setRegisterService(event.target.checked)}
                  aria-describedby="register-service-hint"
                />
                <span>Registrar entrada após o cadastro</span>
              </label>
              <p id="register-service-hint" className={styles.hint}>
                A próxima etapa registra os serviços e abre o atendimento na oficina.
              </p>
            </div>
          )}

          <button
            className={styles.textButton}
            type="button"
            aria-expanded={expanded}
            onClick={() => setExpanded((value) => !value)}
          >
            {expanded
              ? "Recolher dados opcionais (cor, marca, ano, chassi)"
              : "Completar dados opcionais (cor, marca, ano, chassi)"}
          </button>

          {expanded && (
            <div className={styles.visitCard}>
              <div className={styles.visitDetailsGrid}>
                <label className={styles.field}>
                  Marca
                  <Input
                    maxLength={100}
                    value={form.marca}
                    placeholder="Ex.: Volkswagen"
                    onChange={(event) => update("marca", event.target.value)}
                  />
                </label>
                <label className={styles.field}>
                  Cor
                  <Input
                    maxLength={60}
                    value={form.cor}
                    onChange={(event) => update("cor", event.target.value)}
                    placeholder="Ex.: Prata"
                  />
                </label>
                <label className={styles.field}>
                  Ano
                  <Input
                    type="number"
                    inputMode="numeric"
                    min={1900}
                    max={2200}
                    value={form.ano}
                    placeholder="Ex.: 2022"
                    onChange={(event) => update("ano", event.target.value)}
                  />
                </label>
              </div>
              <label className={styles.field}>
                Chassi / VIN <span>opcional</span>
                <Input
                  maxLength={17}
                  autoCapitalize="characters"
                  autoComplete="off"
                  spellCheck={false}
                  value={form.chassi}
                  onChange={(event) =>
                    update(
                      "chassi",
                      normalizeVin(event.target.value).slice(0, 17),
                    )
                  }
                  placeholder="17 caracteres"
                />
              </label>
              <PhotoReader
                kind="chassi"
                onRead={(value) => update("chassi", value)}
              />
            </div>
          )}
          {error && (
            <p role="alert" className={styles.error}>
              {error}
            </p>
          )}
        </fieldset>
      </form>
    </DocumentoModal>
  );
}
