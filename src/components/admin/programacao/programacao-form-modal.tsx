"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import {
  CalendarPlus,
  CarFront,
  Check,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Plus,
  Save,
  Search,
  Sparkles,
  Wrench,
  X,
} from "lucide-react";
import { DocumentoModal } from "@/components/admin/documento-modal";
import { VehicleFields } from "@/components/admin/vehicle-fields";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { MaskedInput } from "@/components/ui/masked-input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useDB, getServicosAtivos } from "@/lib/store";
import { GRUPOS_SERVICO, SERVICOS_PRONTOS } from "@/lib/recepcao/servicos";
import type { VehicleSelection } from "@/lib/vehicle-catalog";
import { programacaoApi, type KnownVehicle } from "@/lib/programacao/client";
import {
  PROGRAMACAO_STATUS_LABEL,
  PROGRAMACAO_STATUS_ORDER,
  PROGRAMACAO_TURNO_OPTIONS,
  type ProgramacaoInput,
  type ProgramacaoItem,
  type ProgramacaoStatus,
  type ProgramacaoTurno,
} from "@/lib/programacao/types";
import {
  addDays,
  composeServiceSummary,
  formatKnownVehicleLabel,
  formatStoredPhone,
  formatStoredPlaca,
  isValidIsoDate,
  isValidTimeHHMM,
  normalizeSearchText,
  startOfWeekMonday,
  todayIso,
} from "@/lib/programacao/utils";
import styles from "./programacao.module.css";

interface ProgramacaoFormModalProps {
  open: boolean;
  onClose: () => void;
  initialDate: string;
  editingItem?: ProgramacaoItem | null;
  presetVehicle?: KnownVehicle | null;
  onSave: (input: ProgramacaoInput, editingId?: string) => Promise<void>;
}

type ServiceCatalogOption = {
  id: string;
  nome: string;
  grupo: string;
};

const SERVICES_PER_PAGE = 6;
const PORTFOLIO_GROUP = "Portfólio da oficina";

function ReceptionVehiclePicker({
  vehicles,
  selectedId,
  onSelect,
}: {
  vehicles: KnownVehicle[];
  selectedId: string | null;
  onSelect: (vehicle: KnownVehicle) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const [query, setQuery] = useState("");

  const filtered = useMemo(() => {
    const q = normalizeSearchText(query);
    if (!q) return vehicles.slice(0, 6);
    const tokens = q.split(/\s+/).filter(Boolean);
    return vehicles
      .filter((v) => {
        const haystack = normalizeSearchText(
          `${v.placa} ${v.marca ?? ""} ${v.modelo} ${v.ano ?? ""} ${v.cor ?? ""} ${v.cliente_nome ?? ""} ${v.telefone ?? ""}`,
        );
        const compact = haystack.replace(/[^a-z0-9]/g, "");
        return tokens.every((token) => {
          if (haystack.includes(token)) return true;
          const ct = token.replace(/[^a-z0-9]/g, "");
          return ct.length >= 2 && compact.includes(ct);
        });
      })
      .slice(0, 8);
  }, [vehicles, query]);

  const selectedVehicle = selectedId
    ? vehicles.find((v) => v.id === selectedId)
    : null;

  return (
    <section
      className={styles.receptionBox}
      aria-label="Veículos já cadastrados na recepção"
    >
      <div className={styles.receptionHeader}>
        <div className={styles.receptionTitleGroup}>
          <span className={styles.sectionIcon}>
            <CarFront size={17} />
          </span>
          <div>
            <h4>Já é cliente da oficina?</h4>
            <p>
              {selectedVehicle
                ? `Preenchido com ${formatStoredPlaca(selectedVehicle.placa)} · ${selectedVehicle.modelo}`
                : `Selecione entre ${vehicles.length} ${vehicles.length === 1 ? "veículo cadastrado" : "veículos cadastrados"} na Recepção para preencher tudo em 1 clique.`}
            </p>
          </div>
        </div>
        <Button
          type="button"
          size="sm"
          variant={expanded ? "outline" : "default"}
          onClick={() => setExpanded((v) => !v)}
        >
          {expanded ? "Fechar lista" : selectedVehicle ? "Trocar veículo" : "Escolher da Recepção"}
        </Button>
      </div>

      {expanded && (
        <div className={styles.receptionBody}>
          <div className={styles.pickerSearchWrap}>
            <Search size={15} className={styles.pickerSearchIcon} />
            <Input
              type="search"
              className={styles.pickerSearchInput}
              placeholder="Buscar por placa, modelo ou nome do cliente..."
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
            {query && (
              <button
                type="button"
                className={styles.searchClear}
                aria-label="Limpar busca de veículos"
                onClick={() => setQuery("")}
              >
                <X size={14} />
              </button>
            )}
          </div>

          {filtered.length > 0 ? (
            <ul className={styles.receptionList}>
              {filtered.map((vehicle) => {
                const isSelected = vehicle.id === selectedId;
                return (
                  <li key={vehicle.id}>
                    <button
                      type="button"
                      className={styles.receptionItem}
                      data-selected={isSelected}
                      onClick={() => {
                        onSelect(vehicle);
                        setExpanded(false);
                      }}
                    >
                      <div className={styles.receptionItemMain}>
                        <span className={styles.plateTag}>
                          {formatStoredPlaca(vehicle.placa)}
                        </span>
                        <strong>{formatKnownVehicleLabel(vehicle)}</strong>
                      </div>
                      <div className={styles.receptionItemMeta}>
                        <span>{vehicle.cliente_nome || "Cliente sem nome"}</span>
                        {vehicle.telefone && (
                          <span>· {formatStoredPhone(vehicle.telefone)}</span>
                        )}
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className={styles.pickerEmpty}>
              Nenhum veículo encontrado na Recepção com esse termo. Use o
              catálogo abaixo.
            </p>
          )}
        </div>
      )}
    </section>
  );
}

function ServiceCatalogPicker({
  options,
  categories,
  selected,
  onToggle,
}: {
  options: ServiceCatalogOption[];
  categories: string[];
  selected: string[];
  onToggle: (serviceName: string) => void;
}) {
  const [query, setQuery] = useState("");
  const [group, setGroup] = useState("");
  const [page, setPage] = useState(0);
  const searchRef = useRef<HTMLInputElement>(null);

  const filtered = useMemo(() => {
    const q = normalizeSearchText(query);
    return options.filter((item) => {
      if (group && item.grupo !== group) return false;
      if (!q) return true;
      return (
        normalizeSearchText(item.nome).includes(q) ||
        normalizeSearchText(item.grupo).includes(q)
      );
    });
  }, [options, query, group]);

  const first = page * SERVICES_PER_PAGE;
  const end = Math.min(first + SERVICES_PER_PAGE, filtered.length);
  const pageItems = filtered.slice(first, end);

  return (
    <section
      className={styles.servicePicker}
      aria-labelledby="prog-services-picker-title"
    >
      <header className={styles.servicePickerHeader}>
        <span className={styles.sectionIcon}>
          <ClipboardList size={18} />
        </span>
        <div>
          <h4 id="prog-services-picker-title">Selecionar serviços prontos</h4>
          <p>
            Toque nos serviços para adicionar sem precisar digitar. Você pode
            escolher mais de um.
          </p>
        </div>
      </header>

      <div className={styles.servicePickerFilters}>
        <div className={styles.pickerSearchWrap}>
          <Search size={15} className={styles.pickerSearchIcon} />
          <Input
            ref={searchRef}
            type="search"
            className={styles.pickerSearchInput}
            placeholder="Ex.: óleo, correia, pastilha, revisão..."
            aria-label="Buscar serviço pronto"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setPage(0);
            }}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.nativeEvent.isComposing) {
                event.preventDefault();
                event.currentTarget.blur();
              }
            }}
          />
          {query && (
            <button
              type="button"
              className={styles.searchClear}
              aria-label="Limpar busca de serviços"
              onClick={() => {
                setQuery("");
                setPage(0);
                searchRef.current?.focus();
              }}
            >
              <X size={14} />
            </button>
          )}
        </div>

        <Select
          aria-label="Filtrar serviços por categoria"
          value={group}
          onChange={(event) => {
            setGroup(event.target.value);
            setPage(0);
          }}
        >
          <option value="">Todas as categorias</option>
          {categories.map((cat) => (
            <option key={cat} value={cat}>
              {cat}
            </option>
          ))}
        </Select>
      </div>

      {pageItems.length > 0 ? (
        <ul className={styles.serviceGrid}>
          {pageItems.map((option) => {
            const isSelected = selected.includes(option.nome);
            return (
              <li key={option.id}>
                <button
                  type="button"
                  className={styles.serviceOptionBtn}
                  aria-pressed={isSelected}
                  onClick={() => onToggle(option.nome)}
                >
                  <span className={styles.serviceOptionText}>
                    <strong>{option.nome}</strong>
                    <small>{option.grupo}</small>
                  </span>
                  <span className={styles.serviceOptionIcon} aria-hidden="true">
                    {isSelected ? <Check size={15} /> : <Plus size={15} />}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className={styles.pickerEmpty}>
          Nenhum serviço encontrado. Tente outro termo ou escreva no campo de
          observações abaixo.
        </p>
      )}

      <div className={styles.servicePickerFooter}>
        <span role="status">
          {filtered.length > 0
            ? `${first + 1}–${end} de ${filtered.length} serviços`
            : "0 serviços"}
        </span>
        {filtered.length > SERVICES_PER_PAGE && (
          <div className={styles.servicePager}>
            <button
              type="button"
              aria-label="Serviços anteriores"
              disabled={page === 0}
              onClick={() => setPage((p) => p - 1)}
            >
              <ChevronLeft size={16} />
            </button>
            <button
              type="button"
              aria-label="Próximos serviços"
              disabled={end >= filtered.length}
              onClick={() => setPage((p) => p + 1)}
            >
              <ChevronRight size={16} />
            </button>
          </div>
        )}
      </div>

      {selected.length > 0 && (
        <div className={styles.selectedServicesBar}>
          <span className={styles.selectedServicesLabel}>
            <Wrench size={13} />
            Selecionados ({selected.length}):
          </span>
          <div className={styles.selectedServicesChips}>
            {selected.map((name) => (
              <button
                key={name}
                type="button"
                className={styles.selectedServiceChip}
                onClick={() => onToggle(name)}
                title={`Remover ${name}`}
              >
                <span>{name}</span>
                <X size={13} />
              </button>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}

export function ProgramacaoFormModal({
  open,
  onClose,
  initialDate,
  editingItem,
  presetVehicle,
  onSave,
}: ProgramacaoFormModalProps) {
  const { servicos: portfolioServicos } = useDB();
  const [today] = useState(() => todayIso());
  const tomorrow = addDays(today, 1);
  const nextMonday = addDays(startOfWeekMonday(today), 7);

  const [dataPrevista, setDataPrevista] = useState(
    editingItem?.data_prevista ?? initialDate,
  );
  const [turno, setTurno] = useState<ProgramacaoTurno>(
    editingItem?.turno ?? "manha",
  );
  const [horario, setHorario] = useState(editingItem?.horario ?? "");
  const [veiculo, setVeiculo] = useState(
    editingItem?.veiculo ??
      (presetVehicle ? formatKnownVehicleLabel(presetVehicle) : ""),
  );
  const [vehicleSelection, setVehicleSelection] = useState<
    VehicleSelection | undefined
  >(undefined);
  const [vehicleFieldVersion, setVehicleFieldVersion] = useState(0);
  const [placa, setPlaca] = useState(
    formatStoredPlaca(editingItem?.placa ?? presetVehicle?.placa),
  );
  const [clienteNome, setClienteNome] = useState(
    editingItem?.cliente_nome ?? presetVehicle?.cliente_nome ?? "",
  );
  const [telefone, setTelefone] = useState(
    formatStoredPhone(editingItem?.telefone ?? presetVehicle?.telefone),
  );
  const [selectedServices, setSelectedServices] = useState<string[]>([]);
  const [servicoNotes, setServicoNotes] = useState(editingItem?.servico ?? "");
  const [status, setStatus] = useState<ProgramacaoStatus>(
    editingItem?.status ?? "agendado",
  );
  const [knownVehicles, setKnownVehicles] = useState<KnownVehicle[]>([]);
  const [selectedKnownId, setSelectedKnownId] = useState<string | null>(
    editingItem?.veiculo_id ?? presetVehicle?.id ?? null,
  );
  const [saving, setSaving] = useState(false);

  const isEditing = Boolean(editingItem);

  useEffect(() => {
    let active = true;
    void programacaoApi.listKnownVehicles().then((rows) => {
      if (active) setKnownVehicles(rows);
    });
    return () => {
      active = false;
    };
  }, []);

  // Une serviços do Portfólio da oficina + 60+ serviços prontos da Recepção
  const { serviceOptions, serviceCategories } = useMemo(() => {
    const ativos = getServicosAtivos(portfolioServicos);
    const seen = new Set<string>();
    const list: ServiceCatalogOption[] = [];

    for (const s of ativos) {
      const key = normalizeSearchText(s.titulo);
      if (!key || seen.has(key)) continue;
      seen.add(key);
      list.push({
        id: `portfolio-${s.id}`,
        nome: s.titulo.trim(),
        grupo: PORTFOLIO_GROUP,
      });
    }

    for (const preset of SERVICOS_PRONTOS) {
      const key = normalizeSearchText(preset.nome);
      if (seen.has(key)) continue;
      seen.add(key);
      list.push({
        id: `preset-${preset.id}`,
        nome: preset.nome,
        grupo: preset.grupo,
      });
    }

    const categories: string[] = [];
    if (ativos.length > 0) categories.push(PORTFOLIO_GROUP);
    categories.push(...GRUPOS_SERVICO);

    return { serviceOptions: list, serviceCategories: categories };
  }, [portfolioServicos]);

  function handleSelectKnownVehicle(vehicle: KnownVehicle) {
    setSelectedKnownId(vehicle.id);
    setVeiculo(formatKnownVehicleLabel(vehicle));
    setVehicleSelection(undefined);
    setVehicleFieldVersion((v) => v + 1);
    setPlaca(formatStoredPlaca(vehicle.placa));
    if (vehicle.cliente_nome) {
      setClienteNome(vehicle.cliente_nome);
    }
    if (vehicle.telefone) {
      setTelefone(formatStoredPhone(vehicle.telefone));
    }
    toast.success(`Veículo ${formatStoredPlaca(vehicle.placa)} carregado!`);
  }

  function handleToggleService(serviceName: string) {
    setSelectedServices((prev) =>
      prev.includes(serviceName)
        ? prev.filter((item) => item !== serviceName)
        : [...prev, serviceName],
    );
  }

  const finalServiceText = composeServiceSummary(
    selectedServices,
    servicoNotes,
  );

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();

    if (!isValidIsoDate(dataPrevista)) {
      toast.error("Informe uma data prevista válida.");
      return;
    }
    if (!veiculo.trim()) {
      toast.error("Selecione o veículo no catálogo ou informe manualmente.");
      return;
    }
    if (!clienteNome.trim()) {
      toast.error("Informe o nome do cliente.");
      return;
    }
    if (!finalServiceText) {
      toast.error("Selecione ao menos um serviço ou descreva o que será feito.");
      return;
    }
    if (turno === "horario" && !horario.trim()) {
      toast.error("Informe o horário específico (ex.: 08:30).");
      return;
    }
    if (horario.trim() && !isValidTimeHHMM(horario)) {
      toast.error("Horário inválido. Use o formato HH:MM (ex.: 08:30).");
      return;
    }

    setSaving(true);
    try {
      await onSave(
        {
          data_prevista: dataPrevista,
          turno,
          horario: horario.trim() || null,
          veiculo: veiculo.trim(),
          placa: placa.trim() || null,
          cliente_nome: clienteNome.trim(),
          telefone: telefone.trim() || null,
          servico: finalServiceText,
          status,
          veiculo_id: selectedKnownId,
          ...(editingItem?.os_id !== undefined
            ? { os_id: editingItem.os_id }
            : {}),
        },
        editingItem?.id,
      );
      onClose();
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Não foi possível salvar.",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <DocumentoModal
      open={open}
      onClose={onClose}
      wide
      compactOnShortScreens
      eyebrow="Programação semanal"
      title={isEditing ? "Editar agendamento" : "Agendar carro na semana"}
      description={
        isEditing
          ? "Atualize os dados do veículo, data ou serviço combinado."
          : "Selecione o veículo e os serviços sem precisar digitar tudo."
      }
      footer={(close) => (
        <>
          <Button
            type="button"
            variant="outline"
            onClick={close}
            disabled={saving}
          >
            Cancelar
          </Button>
          <Button type="submit" form="programacao-form" disabled={saving}>
            {isEditing ? <Save size={16} /> : <CalendarPlus size={16} />}
            {saving
              ? "Salvando..."
              : isEditing
                ? "Salvar alterações"
                : "Salvar na agenda"}
          </Button>
        </>
      )}
    >
      <form
        id="programacao-form"
        className={styles.modalForm}
        onSubmit={handleSubmit}
      >
        {/* 1. Data e turno */}
        <section className={styles.formSection}>
          <div className={styles.formRowTwo}>
            <div className={styles.field}>
              <Label htmlFor="prog-data">Data prevista *</Label>
              <Input
                id="prog-data"
                type="date"
                required
                value={dataPrevista}
                onChange={(event) => setDataPrevista(event.target.value)}
              />
              <div className={styles.quickDateChips}>
                <button
                  type="button"
                  className={styles.quickChip}
                  aria-pressed={dataPrevista === today}
                  onClick={() => setDataPrevista(today)}
                >
                  Hoje
                </button>
                <button
                  type="button"
                  className={styles.quickChip}
                  aria-pressed={dataPrevista === tomorrow}
                  onClick={() => setDataPrevista(tomorrow)}
                >
                  Amanhã
                </button>
                <button
                  type="button"
                  className={styles.quickChip}
                  aria-pressed={dataPrevista === nextMonday}
                  onClick={() => setDataPrevista(nextMonday)}
                >
                  Próxima segunda
                </button>
              </div>
            </div>

            <div className={styles.field}>
              <Label>
                Turno ou horário{" "}
                <span className={styles.optionalHint}>(opcional)</span>
              </Label>
              <div className={styles.turnoGrid}>
                {PROGRAMACAO_TURNO_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    className={styles.turnoOption}
                    aria-pressed={turno === opt.value}
                    onClick={() => {
                      setTurno(opt.value);
                      if (opt.value !== "horario" && !horario) {
                        setHorario("");
                      }
                    }}
                  >
                    <strong>{opt.label}</strong>
                    <small>{opt.hint}</small>
                  </button>
                ))}
              </div>
              {turno === "horario" && (
                <div className="mt-1 max-w-[180px]">
                  <Label htmlFor="prog-horario" className="sr-only">
                    Horário específico
                  </Label>
                  <MaskedInput
                    id="prog-horario"
                    mask="time"
                    placeholder="Ex.: 08:30"
                    value={horario}
                    onValueChange={setHorario}
                  />
                </div>
              )}
            </div>
          </div>
        </section>

        {/* 2. Puxar da Recepção (quando há veículos cadastrados) */}
        {knownVehicles.length > 0 && (
          <ReceptionVehiclePicker
            vehicles={knownVehicles}
            selectedId={selectedKnownId}
            onSelect={handleSelectKnownVehicle}
          />
        )}

        {/* 3. Veículo (Catálogo FIPE aberto por padrão, igual à página de Documentos) */}
        <section className={styles.formSection}>
          <div className={styles.formSectionTitle}>
            <span>Veículo *</span>
            {selectedKnownId && (
              <span className={styles.filledBadge}>
                <Sparkles size={12} />
                Puxado da Recepção
              </span>
            )}
          </div>
          <VehicleFields
            key={vehicleFieldVersion}
            value={veiculo}
            selection={vehicleSelection}
            onChange={(nextValue, nextSelection) => {
              setVeiculo(nextValue);
              setVehicleSelection(nextSelection);
              if (selectedKnownId) setSelectedKnownId(null);
            }}
          >
            <div className={styles.field}>
              <Label htmlFor="prog-placa">
                Placa <span className={styles.optionalHint}>(opcional)</span>
              </Label>
              <MaskedInput
                id="prog-placa"
                mask="placa"
                placeholder="ABC-1234 ou ABC1D23"
                value={placa}
                onValueChange={setPlaca}
              />
            </div>
          </VehicleFields>
        </section>

        {/* 4. Cliente e Status */}
        <section className={styles.formSection}>
          <div className={styles.formRowTwo}>
            <div className={styles.field}>
              <Label htmlFor="prog-cliente">Nome do cliente *</Label>
              <Input
                id="prog-cliente"
                required
                maxLength={160}
                placeholder="Ex.: Carlos Silva"
                value={clienteNome}
                onChange={(event) => setClienteNome(event.target.value)}
              />
            </div>

            <div className={styles.field}>
              <Label htmlFor="prog-telefone">
                WhatsApp / Telefone{" "}
                <span className={styles.optionalHint}>(opcional)</span>
              </Label>
              <MaskedInput
                id="prog-telefone"
                mask="phone"
                placeholder="(11) 98888-1234"
                value={telefone}
                onValueChange={setTelefone}
              />
            </div>
          </div>

          <div className={styles.field}>
            <Label>Status</Label>
            <div className={styles.quickDateChips}>
              {(isEditing
                ? PROGRAMACAO_STATUS_ORDER
                : (["agendado", "confirmado", "na_oficina"] as ProgramacaoStatus[])
              ).map((option) => (
                <button
                  key={option}
                  type="button"
                  className={styles.quickChip}
                  aria-pressed={status === option}
                  onClick={() => setStatus(option)}
                >
                  {PROGRAMACAO_STATUS_LABEL[option]}
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* 5. Serviços prontos + observações livres */}
        <ServiceCatalogPicker
          options={serviceOptions}
          categories={serviceCategories}
          selected={selectedServices}
          onToggle={handleToggleService}
        />

        <div className={styles.field}>
          <Label htmlFor="prog-servico">
            {selectedServices.length > 0 ? (
              <>
                Observações adicionais{" "}
                <span className={styles.optionalHint}>(opcional)</span>
              </>
            ) : (
              "Serviço a fazer / Observações *"
            )}
          </Label>
          <Textarea
            id="prog-servico"
            required={selectedServices.length === 0}
            rows={2}
            maxLength={2000}
            placeholder={
              selectedServices.length > 0
                ? "Opcional: ex.: cliente traz as peças, verificar barulho na dianteira..."
                : "Selecione os serviços acima ou escreva aqui o que será feito..."
            }
            value={servicoNotes}
            onChange={(event) => setServicoNotes(event.target.value)}
          />
          {selectedServices.length > 0 && (
            <p className={styles.servicePreview}>
              Será salvo como: <strong>{finalServiceText}</strong>
            </p>
          )}
        </div>
      </form>
    </DocumentoModal>
  );
}
