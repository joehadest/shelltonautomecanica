"use client";

import { useState } from "react";
import { Save, Loader2, UserRoundPlus } from "lucide-react";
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
  const [registerService, setRegisterService] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  function update<K extends keyof VeiculoForm>(key: K, value: VeiculoForm[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }
  async function save(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    if (!validPlate(form.placa))
      return setError("Confira a placa. Use ABC1234 ou ABC1D23.");
    if (form.chassi && !validVin(form.chassi))
      return setError(
        "O chassi deve ter 17 caracteres, com letras e números válidos.",
      );
    if (!/^\d{10,11}$/.test(form.telefone.replace(/\D/g, "")))
      return setError("Informe o telefone com DDD.");
    setBusy(true);
    try {
      const id = await receptionApi.saveVehicle(form);
      await onSaved(id, !vehicle && registerService);
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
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
      description="Placa, modelo e telefone são suficientes para começar."
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={busy}>
            Cancelar
          </Button>
          <Button type="submit" form="vehicle-form" disabled={busy}>
            {busy ? <Loader2 className="animate-spin" /> : <Save />}
            {registerService ? "Salvar e registrar serviço" : "Salvar cadastro"}
          </Button>
        </>
      }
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
          <label className={styles.field}>
            Telefone do cliente *
            <MaskedInput
              required
              mask="phone"
              type="tel"
              autoComplete="tel-national"
              value={form.telefone}
              onValueChange={(value) => update("telefone", value)}
              placeholder="(00) 00000-0000"
            />
          </label>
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
          {vehicle && (
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                update("trocar_proprietario", true);
                update("nome", "");
                update("telefone", "");
                update("consentimento_whatsapp", false);
              }}
            >
              <UserRoundPlus /> Informar outro proprietário
            </Button>
          )}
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
          {!vehicle && (
            <div className={styles.servicePrompt}>
              <label className={styles.check}>
                <input
                  type="checkbox"
                  checked={registerService}
                  onChange={(event) => setRegisterService(event.target.checked)}
                  aria-describedby="register-service-hint"
                />
                Registrar um serviço realizado neste carro
              </label>
              <p id="register-service-hint" className={styles.hint}>
                Após salvar o cadastro, anote o serviço, a data e o km para
                guardar no histórico.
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
              ? "Recolher dados opcionais"
              : "Completar dados opcionais"}
          </button>
          {expanded && (
            <div className={styles.form}>
              <div className={styles.twoColumns}>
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
                  Marca
                  <Input
                    maxLength={100}
                    value={form.marca}
                    onChange={(event) => update("marca", event.target.value)}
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
