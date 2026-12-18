"use client";

import { useRef, useState, type ChangeEvent } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  CalendarPlus,
  Check,
  Plus,
  Pencil,
  QrCode,
  History,
  Paperclip,
  Camera,
  Images,
  Download,
  ShieldCheck,
  Loader2,
  BellPlus,
  MessageCircle,
  UserRound,
  CarFront,
  ChevronRight,
  Wrench,
  Trash2,
  CheckCheck,
  UserCheck,
  Droplets,
} from "lucide-react";
import { useDB } from "@/lib/store";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import { AdminActionMenu } from "@/components/admin/admin-action-menu";
import { useAdminConfirm } from "@/components/admin/use-admin-confirm";
import { DocumentoModal } from "../documento-modal";
import { ProgramacaoFormModal } from "../programacao/programacao-form-modal";
import { VisitManagementDialog } from "./visit-management";
import { ReminderEditorModal } from "./reminder-editor-modal";
import { receptionApi } from "@/lib/recepcao/client";
import { programacaoApi } from "@/lib/programacao/client";
import {
  PROGRAMACAO_STATUS_LABEL,
  type ProgramacaoInput,
  type ProgramacaoItem,
} from "@/lib/programacao/types";
import {
  formatShortDayLabel,
  formatTurnoHorario,
  todayIso,
} from "@/lib/programacao/utils";
import { normalizePlateKey } from "@/lib/programacao/sync-helpers";
import { syncOsStatusToProgramacao } from "@/lib/programacao/sync";
import { downloadSticker } from "@/lib/recepcao/media";
import {
  displayDate,
  warrantyEnd,
  workshopDay,
  kmLabel,
  normalizePlate,
  pickPrimaryReminder,
  reminderSummary,
  whatsappUrl,
} from "@/lib/recepcao/utils";
import { mensagemRetornoServico } from "@/lib/recepcao/servicos";
import { formatCurrency } from "@/lib/documentos";
import {
  OS_STATUS,
  type Anexo,
  type ItemOS,
  type Lembrete,
  type OsStatus,
  type VeiculoDetalhe,
  type Visita,
} from "@/lib/recepcao/types";
import styles from "./recepcao.module.css";

function VisitCard({
  visit,
  vehiclePlate,
  onChanged,
}: {
  visit: Visita;
  vehiclePlate: string;
  onChanged: () => Promise<void>;
}) {
  const [status, setStatus] = useState(visit.status);
  const [busy, setBusy] = useState(false);
  const [serviceToDelete, setServiceToDelete] = useState<ItemOS | null>(null);
  const [deleteError, setDeleteError] = useState("");
  const [manageMode, setManageMode] = useState<"edit" | "delete" | null>(null);

  async function save(nextStatus: OsStatus = status) {
    setBusy(true);
    try {
      await receptionApi.status(visit.id, nextStatus);
      const synced = await syncOsStatusToProgramacao({
        osId: visit.id,
        veiculoId: visit.veiculo_id,
        placa: vehiclePlate,
        nextStatus,
      });
      await onChanged();
      toast.success(
        nextStatus === "entregue"
          ? synced
            ? "Saída registrada e concluída na Programação Semanal."
            : "Saída registrada."
          : "Situação atualizada.",
      );
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Não foi possível atualizar.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function deleteService() {
    if (!serviceToDelete?.id || busy) return;
    setBusy(true);
    setDeleteError("");
    try {
      const deleted = await receptionApi.deleteService(
        visit.veiculo_id,
        visit.id,
        serviceToDelete.id,
      );
      try {
        await onChanged();
      } catch {
        toast.error("Reabra o histórico para conferir a atualização.");
      }
      setServiceToDelete(null);
      toast.success(
        deleted
          ? "Serviço excluído do histórico."
          : "O serviço já foi removido desta visita.",
      );
    } catch (error) {
      setDeleteError(
        error instanceof Error
          ? error.message
          : "Não foi possível excluir o serviço.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <article className={styles.visit}>
      <div className={styles.visitHeaderRow}>
        <div>
          <p className={styles.eyebrow}>OS · {visit.id.slice(0, 8)}</p>
          <h3>Entrada · {displayDate(visit.data)}</h3>
          <p className={styles.hint}>
            {visit.saida_em ? `Saída · ${displayDate(visit.saida_em)} · ` : ""}
            {visit.cliente?.nome || "Nome não informado"} · {kmLabel(visit.km)}
          </p>
        </div>
        <div className={styles.visitHeaderControls}>
          <span className={styles.status} data-status={visit.status}>
            {OS_STATUS[visit.status]}
          </span>
          <AdminActionMenu
            label={`Gerenciar OS ${visit.id.slice(0, 8)}`}
            variant="ghost"
            disabled={busy}
            items={[
              {
                id: "edit-visit",
                label: "Editar entrada",
                hint: "Data, km e observações",
                icon: Pencil,
                onSelect: () => setManageMode("edit"),
              },
              {
                id: "delete-visit",
                label: "Excluir entrada",
                icon: Trash2,
                destructive: true,
                separatorBefore: true,
                onSelect: () => setManageMode("delete"),
              },
            ]}
          />
        </div>
      </div>

      {visit.garantia_origem && (
        <p className={styles.alertText}>
          Retorno em garantia · {visit.garantia_origem.descricao} · OS original{" "}
          {visit.garantia_origem.os_id.slice(0, 8)}
        </p>
      )}
      {visit.km_confirmado && (
        <p className={styles.alertText}>
          Diferença de quilometragem conferida neste atendimento.
        </p>
      )}

      {visit.itens.length > 0 ? (
        <ul className={styles.itemList}>
          {visit.itens.map((item, index) => (
            <li key={item.id ?? index}>
              <div>
                <span className={styles.itemKindTag}>
                  {item.tipo === "peca" ? "Peça" : "Serviço"}
                </span>
                <strong>{item.descricao}</strong>
                {item.garantia_dias > 0 && (
                  <small>Garantia de {item.garantia_dias} dias</small>
                )}
              </div>
              <div className={styles.itemActions}>
                <span className={styles.itemValue}>
                  {formatCurrency(item.valor)}
                </span>
                {item.tipo === "servico" && item.id && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    disabled={busy}
                    title="Excluir serviço"
                    aria-label={`Excluir serviço ${item.descricao}`}
                    className={styles.deleteServiceBtn}
                    onClick={() => {
                      setDeleteError("");
                      setServiceToDelete(item);
                    }}
                  >
                    <Trash2 />
                  </Button>
                )}
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className={styles.hint}>
          Nenhum serviço ou peça registrado nesta visita.
        </p>
      )}

      {visit.observacoes && <p className={styles.notes}>{visit.observacoes}</p>}

      <div className={styles.total}>
        <span>Total da OS</span>
        <strong>
          {visit.valor === null
            ? "Valor não registrado"
            : formatCurrency(visit.valor)}
        </strong>
      </div>

      {visit.status !== "entregue" && (
        <div className={styles.statusForm}>
          <div className={styles.statusSelectGroup}>
            <label className={styles.field}>
              Situação do atendimento
              <Select
                value={status}
                onChange={(event) => setStatus(event.target.value as OsStatus)}
              >
                {Object.entries(OS_STATUS).map(([key, label]) => (
                  <option key={key} value={key}>
                    {label}
                  </option>
                ))}
              </Select>
            </label>
            <Button
              type="button"
              variant="outline"
              disabled={busy || status === visit.status}
              onClick={() => void save()}
            >
              {busy ? <Loader2 className="animate-spin" /> : <ChevronRight />}
              Salvar status
            </Button>
          </div>
          <Button
            type="button"
            disabled={busy}
            onClick={() => void save("entregue")}
          >
            <CheckCheck />
            Registrar saída
          </Button>
        </div>
      )}

      {manageMode && (
        <VisitManagementDialog
          visit={visit}
          deleting={manageMode === "delete"}
          onClose={() => setManageMode(null)}
          onChanged={onChanged}
        />
      )}

      {serviceToDelete && (
        <DocumentoModal
          open
          eyebrow="Histórico do veículo"
          title="Excluir serviço?"
          description={`Visita de ${displayDate(visit.data)} · ${kmLabel(visit.km)}`}
          onClose={() => {
            if (!busy) setServiceToDelete(null);
          }}
          footer={(close) => (
            <>
              <Button
                variant="outline"
                data-autofocus
                disabled={busy}
                onClick={close}
              >
                Cancelar
              </Button>
              <Button
                variant="destructive"
                disabled={busy}
                onClick={() => void deleteService()}
              >
                {busy ? <Loader2 className="animate-spin" /> : <Trash2 />}
                {busy ? "Excluindo…" : "Excluir serviço"}
              </Button>
            </>
          )}
        >
          <div className={styles.form}>
            <p className={styles.notes}>{serviceToDelete.descricao}</p>
            <p className={styles.hint}>
              A exclusão é permanente. A visita continua no histórico com a
              quilometragem e os demais itens. O total será recalculado.
            </p>
            {deleteError && (
              <p className={styles.error} role="alert">
                {deleteError}
              </p>
            )}
          </div>
        </DocumentoModal>
      )}
    </article>
  );
}


export function VehicleDetail({
  vehicle,
  scheduledItems = [],
  onBack,
  confirmDeletion = false,
  onEdit,
  onVisit,
  onStartScheduled,
  onScheduledCreated,
  onService,
  onChanged,
  onDeleted,
}: {
  vehicle: VeiculoDetalhe;
  scheduledItems?: ProgramacaoItem[];
  onBack: () => void;
  onEdit: () => void;
  confirmDeletion?: boolean;
  onVisit: (itemId?: string) => void;
  onStartScheduled?: (item: ProgramacaoItem) => void;
  onScheduledCreated?: (item: ProgramacaoItem) => void;
  onService: () => void;
  onChanged: () => Promise<void>;
  onDeleted: () => void;
}) {
  const { confirm, confirmationDialog } = useAdminConfirm();
  const { fila } = useDB();
  const legacyCount = fila.filter(
    (row) =>
      [vehicle.placa, ...vehicle.placas.map((item) => item.placa)].includes(
        normalizePlate(row.placa),
      ) &&
      !vehicle.visitas.some(
        (visit) => visit.origem_legado === "fila:" + row.id,
      ),
  ).length;

  const [section, setSection] = useState<"historico" | "anexos">("historico");
  const [modal, setModal] = useState<
    | "qr"
    | "privacidade"
    | "lembrete"
    | "fotos"
    | "excluir-veiculo"
    | "agendar-semana"
    | null
  >(confirmDeletion ? "excluir-veiculo" : null);
  const [editingReminder, setEditingReminder] = useState<Lembrete | undefined>(
    undefined,
  );
  const [stickerReminderId, setStickerReminderId] = useState<string>("");
  const vehiclePlateKey = normalizePlateKey(vehicle.placa);
  const vehicleScheduled = scheduledItems.filter(
    (item) =>
      item.status !== "cancelado" &&
      item.status !== "concluido" &&
      ((item.veiculo_id && item.veiculo_id === vehicle.id) ||
        (Boolean(vehiclePlateKey) &&
          normalizePlateKey(item.placa) === vehiclePlateKey)),
  );
  const presetKnownVehicle = {
    id: vehicle.id,
    placa: vehicle.placa,
    modelo: vehicle.modelo,
    marca: vehicle.marca,
    ano: vehicle.ano,
    cor: vehicle.cor,
    cliente_nome: vehicle.cliente?.anonimizado_em
      ? null
      : (vehicle.cliente?.nome ?? null),
    telefone: vehicle.cliente?.anonimizado_em
      ? null
      : (vehicle.cliente?.telefone ?? null),
  };
  async function handleScheduleFromDetail(input: ProgramacaoInput) {
    const created = await programacaoApi.create({
      ...input,
      veiculo_id: vehicle.id,
    });
    onScheduledCreated?.(created);
    toast.success(
      `${vehicle.modelo} agendado para ${formatShortDayLabel(created.data_prevista)} na Programação Semanal!`,
    );
  }
  const [kind, setKind] = useState<Anexo["tipo"]>("documento");
  const [busy, setBusy] = useState(false);
  const [reminderBusyId, setReminderBusyId] = useState<string | null>(null);
  const [vehicleDeleteError, setVehicleDeleteError] = useState("");
  const photoCamera = useRef<HTMLInputElement>(null);
  const photoGallery = useRef<HTMLInputElement>(null);

  const photos = vehicle.anexos.filter(
    (attachment) =>
      attachment.tipo === "entrada" && attachment.mime.startsWith("image/"),
  );
  const [preview, setPreview] = useState<{
    url: string;
    attachment: Anexo;
  } | null>(null);

  const active = vehicle.visitas.find((visit) => visit.status !== "entregue");
  const lastServiceVisit = vehicle.visitas.find(
    (visit) =>
      (visit.status === "pronto" || visit.status === "entregue") &&
      visit.itens.some((item) => item.tipo === "servico"),
  );
  const lastKm =
    vehicle.visitas.map((visit) => visit.km).find((km) => km !== null) ?? null;

  const today = workshopDay();
  const pendingReminders = vehicle.lembretes.filter((item) => !item.enviado);
  const defaultStickerReminder = pickPrimaryReminder(
    vehicle.lembretes,
    lastKm,
    today,
  );
  const activeStickerReminder =
    pendingReminders.find((item) => item.id === stickerReminderId) ??
    defaultStickerReminder;

  const sortedReminders = [...vehicle.lembretes].sort((a, b) => {
    const rank = { vencido: 0, proximo: 1, em_dia: 2, concluido: 3 } as const;
    const sumA = reminderSummary(a, lastKm, today);
    const sumB = reminderSummary(b, lastKm, today);
    if (rank[sumA.state] !== rank[sumB.state]) {
      return rank[sumA.state] - rank[sumB.state];
    }
    return (a.data_prevista ?? "9999-12-31").localeCompare(
      b.data_prevista ?? "9999-12-31",
    );
  });

  const warranties = vehicle.visitas.flatMap((visit) =>
    visit.concluida_em &&
    (visit.status === "pronto" || visit.status === "entregue")
      ? visit.itens.flatMap((item) => {
          const end = warrantyEnd(visit.concluida_em!, item.garantia_dias);
          return item.garantia_dias > 0 &&
            end >= today &&
            workshopDay(visit.concluida_em!) <= today
            ? [
                {
                  item,
                  end,
                  visit: visit.id,
                  delivered: visit.status === "entregue",
                },
              ]
            : [];
        })
      : [],
  );

  function openQrModal(reminderId?: string) {
    setStickerReminderId(reminderId ?? defaultStickerReminder?.id ?? "");
    setModal("qr");
  }

  async function upload(
    event: ChangeEvent<HTMLInputElement>,
    attachmentKind = kind,
  ) {
    const files = Array.from(event.target.files ?? []);
    event.target.value = "";
    if (!files.length || busy) return;
    if (
      attachmentKind === "entrada" &&
      files.some(
        (file) =>
          !["image/jpeg", "image/png", "image/webp"].includes(file.type),
      )
    ) {
      toast.error("Escolha fotos JPG, PNG ou WebP.");
      return;
    }
    if (files.some((file) => !file.size || file.size > 10 * 1024 * 1024)) {
      toast.error("Cada arquivo deve ter até 10 MB e não pode estar vazio.");
      return;
    }
    setBusy(true);
    let saved = 0;
    try {
      for (const file of files) {
        await receptionApi.upload(
          vehicle.id,
          file,
          attachmentKind,
          attachmentKind === "entrada" ? active?.id : undefined,
        );
        saved++;
      }
      toast.success(
        attachmentKind === "entrada"
          ? `${saved} foto${saved === 1 ? "" : "s"} do carro enviada${saved === 1 ? "" : "s"}.`
          : "Anexo guardado.",
      );
    } catch (error) {
      toast.error(
        (saved ? `${saved} arquivo(s) salvo(s). ` : "") +
          (error instanceof Error ? error.message : "Não foi possível anexar."),
      );
    } finally {
      if (saved) {
        try {
          await onChanged();
        } catch {
          toast.error(
            "Arquivos salvos. Reabra o cadastro para atualizar a lista.",
          );
        }
      }
      setBusy(false);
    }
  }

  async function openAttachment(attachment: Anexo) {
    setBusy(true);
    try {
      setPreview({
        url: await receptionApi.attachment(attachment.caminho),
        attachment,
      });
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Não foi possível abrir.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function anonymize() {
    if (!vehicle.cliente) return;
    setBusy(true);
    try {
      await receptionApi.anonymize(vehicle.cliente.id);
      setModal(null);
      toast.success("Cadastro do cliente anonimizado.");
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Não foi possível concluir.",
      );
    } finally {
      try {
        await onChanged();
      } catch {
        toast.error("Recarregue o cadastro para conferir a atualização.");
      }
      setBusy(false);
    }
  }

  async function deleteVehicle() {
    if (busy) return;
    setBusy(true);
    setVehicleDeleteError("");
    try {
      const deleted = await receptionApi.deleteVehicle(
        vehicle.id,
        vehicle.updated_at,
      );
      onDeleted();
      toast.success(
        deleted
          ? "Veículo excluído do histórico."
          : "O veículo já foi excluído.",
      );
      void receptionApi
        .cleanupDeletedVehicleFiles(vehicle.id)
        .catch(() => false)
        .then((done) => {
          if (!done)
            toast.warning(
              "A remoção dos arquivos será retomada ao reabrir a recepção.",
            );
        });
    } catch (error) {
      setVehicleDeleteError(
        error instanceof Error
          ? error.message
          : "Não foi possível excluir o veículo.",
      );
      setBusy(false);
    }
  }

  async function deleteReminder(item: Lembrete) {
    if (reminderBusyId) return;
    const ok = await confirm({
      title: "Excluir lembrete?",
      description: `O lembrete “${item.tipo}” será removido permanentemente deste veículo.`,
      confirmLabel: "Excluir lembrete",
    });
    if (!ok) return;
    setReminderBusyId(item.id);
    try {
      await receptionApi.deleteReminder(vehicle.id, item.id);
      await onChanged();
      toast.success("Lembrete excluído.");
    } catch (cause) {
      toast.error(
        cause instanceof Error
          ? cause.message
          : "Não foi possível excluir o lembrete.",
      );
    } finally {
      setReminderBusyId(null);
    }
  }

  return (
    <div className={styles.form}>
      {confirmationDialog}

      <button type="button" className={styles.back} onClick={onBack}>
        <ArrowLeft size={17} /> Voltar à recepção
      </button>

      <section className={styles.profile}>
        <div className={styles.profileHeader}>
          <div className={styles.profileTop}>
            <div className={styles.vehicleIcon}>
              <CarFront size={26} />
            </div>
            <div>
              <p className={styles.plateBadge}>{vehicle.placa}</p>
              <h2>{vehicle.modelo}</h2>
              <p>
                {[vehicle.marca, vehicle.ano, vehicle.cor]
                  .filter(Boolean)
                  .join(" · ") || "Dados complementares disponíveis no cadastro"}
              </p>
            </div>
          </div>

          <div className={styles.profileActionBar}>
            {!active ? (
              <Button onClick={() => onVisit()}>
                <Plus />
                {vehicle.visitas.length ? "Nova entrada" : "Registrar entrada"}
              </Button>
            ) : (
              <Button onClick={onService}>
                <Wrench /> Adicionar serviços à OS
              </Button>
            )}
            {!active && (
              <Button variant="outline" onClick={onService}>
                <Wrench /> Serviço realizado
              </Button>
            )}
            <Button variant="outline" onClick={() => setModal("fotos")}>
              <Camera /> Fotos ({photos.length})
            </Button>
            <AdminActionMenu
              label="Mais ações do veículo"
              triggerLabel="Mais"
              variant="outline"
              disabled={busy}
              items={[
                {
                  id: "schedule-week",
                  label: "Agendar na semana",
                  hint: "Programação Semanal",
                  icon: CalendarPlus,
                  onSelect: () => setModal("agendar-semana"),
                },
                {
                  id: "edit",
                  label: "Editar cadastro / placa",
                  hint: "Dados do carro e proprietário",
                  icon: Pencil,
                  onSelect: onEdit,
                },
                {
                  id: "qr",
                  label: "Adesivo QR de troca",
                  hint: "Etiqueta de próxima revisão",
                  icon: QrCode,
                  onSelect: () => openQrModal(),
                },
                ...(vehicle.cliente
                  ? [
                      {
                        id: "privacy",
                        label: vehicle.cliente.anonimizado_em
                          ? "Concluir remoção de anexos"
                          : "Privacidade do cliente",
                        hint: "Anonimização LGPD",
                        icon: ShieldCheck,
                        onSelect: () => setModal("privacidade"),
                      },
                    ]
                  : []),
                {
                  id: "delete",
                  label: "Excluir veículo",
                  icon: Trash2,
                  destructive: true,
                  separatorBefore: true,
                  onSelect: () => {
                    setVehicleDeleteError("");
                    setModal("excluir-veiculo");
                  },
                },
              ]}
            />
          </div>
        </div>

        <div className={styles.customer}>
          <UserRound size={18} />
          <div>
            <strong>
              {vehicle.cliente?.nome || "Nome do cliente não informado"}
            </strong>
            <p>{vehicle.cliente?.telefone || "Telefone não informado"}</p>
          </div>
          <span
            className={styles.consent}
            data-authorized={
              vehicle.cliente?.consentimento_whatsapp ? "true" : "false"
            }
          >
            {vehicle.cliente?.consentimento_whatsapp
              ? "WhatsApp autorizado"
              : "WhatsApp sem autorização"}
          </span>
        </div>

        <div className={styles.profileFacts}>
          <div className={styles.factTile}>
            <span>Última visita</span>
            <strong>
              {vehicle.visitas[0]
                ? displayDate(vehicle.visitas[0].data)
                : "Primeira visita"}
            </strong>
          </div>
          <div className={styles.factTile}>
            <span>Quilometragem registrada</span>
            <strong>{kmLabel(lastKm)}</strong>
          </div>
          <div className={styles.factTile}>
            <span>Histórico</span>
            <strong>
              {vehicle.visitas.length} atendimento
              {vehicle.visitas.length === 1 ? "" : "s"}
            </strong>
          </div>
        </div>
        {lastServiceVisit && (
          <div className={styles.serviceSummary}>
            <Wrench size={19} aria-hidden="true" />
            <div>
              <p className={styles.eyebrow}>Último serviço realizado</p>
              <strong>
                {lastServiceVisit.itens
                  .filter((item) => item.tipo === "servico")
                  .map((item) => item.descricao)
                  .join(" · ")}
              </strong>
              <p className={styles.hint}>
                {displayDate(lastServiceVisit.data)} ·{" "}
                {kmLabel(lastServiceVisit.km)}
              </p>
            </div>
          </div>
        )}
        {vehicle.placas.length > 0 && (
          <p className={styles.hint}>
            Placas anteriores ·{" "}
            {vehicle.placas.map((item) => item.placa).join(", ")}
          </p>
        )}
        {vehicleScheduled.length > 0 && (
          <div className={styles.scheduledVehicleBox}>
            <div className={styles.scheduledVehicleHeader}>
              <CalendarDays size={16} />
              <span>Programação Semanal</span>
            </div>
            <div className={styles.scheduledVehicleList}>
              {vehicleScheduled.map((item) => (
                <div key={item.id} className={styles.scheduledVehicleRow}>
                  <div className={styles.scheduledVehicleInfo}>
                    <strong>
                      {formatShortDayLabel(item.data_prevista)} ·{" "}
                      {formatTurnoHorario(item.turno, item.horario)} ·{" "}
                      {PROGRAMACAO_STATUS_LABEL[item.status]}
                    </strong>
                    <p>{item.servico}</p>
                  </div>
                  <div className={styles.scheduledVehicleActions}>
                    {!active &&
                      (item.status === "agendado" ||
                        item.status === "confirmado") &&
                      onStartScheduled && (
                        <Button
                          size="sm"
                          onClick={() => onStartScheduled(item)}
                        >
                          <Check size={14} /> Dar entrada
                        </Button>
                      )}
                    <Link
                      href={`/admin/dashboard/programacao?semana=${item.data_prevista}`}
                      className={styles.scheduledWeekLink}
                    >
                      Ver semana <ArrowRight size={13} />
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      {active && (
        <section className={styles.form} aria-label="Atendimento em aberto">
          <h3 className={styles.subHeading}>Atendimento em aberto</h3>
          <VisitCard
            key={active.id + active.status}
            visit={active}
            vehiclePlate={vehicle.placa}
            onChanged={onChanged}
          />
        </section>
      )}

      {warranties.length > 0 && (
        <section className={styles.warranty}>
          <ShieldCheck size={22} />
          <div className="flex-1 space-y-2">
            <h3>Garantias em vigor</h3>
            {warranties.map(({ item, end, visit, delivered }) => (
              <div
                className={styles.sectionHeading}
                key={item.id ?? visit + item.descricao}
              >
                <p>
                  <strong>{item.descricao}</strong> · até {displayDate(end)}
                </p>
                {!active && delivered && item.id && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => onVisit(item.id)}
                  >
                    Retorno em garantia
                  </Button>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Oil Change & Maintenance Reminders Panel */}
      <section className={styles.panel} aria-label="Próximas trocas e revisões">
        <div className={styles.panelTop}>
          <div className={styles.reminderPanelTitle}>
            <span className={styles.reminderPanelIcon}>
              <Droplets size={18} aria-hidden="true" />
            </span>
            <div>
              <h3>Próximas trocas e revisões</h3>
              <p className={styles.hint}>
                {pendingReminders.length > 0
                  ? `${pendingReminders.length} ${pendingReminders.length === 1 ? "lembrete ativo" : "lembretes ativos"} · conferido por data e km`
                  : "Acompanhe troca de óleo e manutenções preventivas."}
              </p>
            </div>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              setEditingReminder(undefined);
              setModal("lembrete");
            }}
          >
            <BellPlus /> Programar troca
          </Button>
        </div>

        {sortedReminders.length === 0 ? (
          <div className={styles.emptyCompact}>
            <p className={styles.hint}>
              Nenhuma troca ou revisão programada para este veículo.
            </p>
          </div>
        ) : (
          <div className={styles.reminderList}>
            {sortedReminders.map((item) => {
              const summary = reminderSummary(item, lastKm, today);
              const contact = whatsappUrl(
                vehicle.cliente?.telefone ?? null,
                vehicle.cliente?.consentimento_whatsapp ?? false,
                mensagemRetornoServico({
                  tipo: item.tipo,
                  nome: vehicle.cliente?.nome,
                  modelo: vehicle.modelo,
                }),
              );
              const isItemBusy = busy || reminderBusyId === item.id;
              return (
                <div
                  key={item.id}
                  className={styles.reminderRow}
                  data-state={summary.state}
                >
                  <div className={styles.reminderInfo}>
                    <div className={styles.reminderTitleLine}>
                      <strong>{item.tipo}</strong>
                      <span
                        className={styles.reminderBadge}
                        data-state={summary.state}
                      >
                        {summary.label}
                      </span>
                    </div>
                    <p className={styles.reminderTargets}>
                      {item.data_prevista
                        ? displayDate(item.data_prevista)
                        : "Prazo por km"}
                      {item.km_previsto !== null &&
                        " · " + kmLabel(item.km_previsto)}
                    </p>
                    <small
                      className={styles.oilDelta}
                      data-state={summary.state}
                    >
                      {summary.detail}
                    </small>
                  </div>

                  <div className={styles.reminderActions}>
                    {!item.enviado && contact && (
                      <>
                        <a
                          href={contact}
                          target="_blank"
                          rel="noopener noreferrer"
                          className={styles.contact}
                        >
                          <MessageCircle size={16} aria-hidden="true" />
                          WhatsApp
                        </a>
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={isItemBusy}
                          onClick={async () => {
                            setReminderBusyId(item.id);
                            try {
                              await receptionApi.contact(item.id);
                              await onChanged();
                              toast.success("Contato registrado.");
                            } catch (cause) {
                              toast.error(
                                cause instanceof Error
                                  ? cause.message
                                  : "Não foi possível registrar o contato.",
                              );
                            } finally {
                              setReminderBusyId(null);
                            }
                          }}
                        >
                          {reminderBusyId === item.id ? (
                            <Loader2 className="animate-spin" />
                          ) : (
                            <CheckCheck />
                          )}
                          Contato feito
                        </Button>
                      </>
                    )}
                    {!item.enviado && !contact && (
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={isItemBusy}
                        onClick={onEdit}
                        title="Informe telefone e autorização de WhatsApp no cadastro"
                      >
                        <UserCheck /> Autorizar WhatsApp
                      </Button>
                    )}
                    <AdminActionMenu
                      label={`Opções do lembrete ${item.tipo}`}
                      variant="ghost"
                      disabled={isItemBusy}
                      items={[
                        {
                          id: "edit-reminder",
                          label: item.enviado
                            ? "Editar ou reabrir"
                            : "Editar prazo / km",
                          icon: Pencil,
                          onSelect: () => {
                            setEditingReminder(item);
                            setModal("lembrete");
                          },
                        },
                        ...(!item.enviado
                          ? [
                              {
                                id: "qr-reminder",
                                label: "Gerar adesivo QR",
                                icon: QrCode,
                                onSelect: () => openQrModal(item.id),
                              },
                            ]
                          : []),
                        {
                          id: "delete-reminder",
                          label: "Excluir lembrete",
                          icon: Trash2,
                          destructive: true,
                          separatorBefore: true,
                          onSelect: () => void deleteReminder(item),
                        },
                      ]}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <div
        className={styles.tabs}
        role="group"
        aria-label="Informações do veículo"
      >
        <button
          type="button"
          aria-pressed={section === "historico"}
          onClick={() => setSection("historico")}
        >
          <History size={17} /> Histórico ({vehicle.visitas.length})
        </button>
        <button
          type="button"
          aria-pressed={section === "anexos"}
          onClick={() => setSection("anexos")}
        >
          <Paperclip size={17} /> Fotos e documentos ({vehicle.anexos.length})
        </button>
      </div>

      {section === "historico" && (
        <div key="sec-historico" className={`${styles.timeline} ${styles.tabEnter}`}>
          {legacyCount > 0 && (
            <div className={styles.item}>
              <strong>Há {legacyCount} registro(s) na fila anterior.</strong>
              <p className={styles.hint}>
                A importação confere placa, modelo e telefone. Registros sem
                identificação suficiente precisam de revisão.
              </p>
              <Button
                variant="outline"
                size="sm"
                disabled={busy}
                onClick={async () => {
                  setBusy(true);
                  try {
                    const result = await receptionApi.importLegacy(vehicle.id);
                    await onChanged();
                    toast.success(
                      result.importados + " atendimento(s) importado(s).",
                    );
                    if (result.ignorados)
                      toast.warning(
                        result.ignorados +
                          " registro(s) precisam de conferência de modelo ou telefone.",
                      );
                  } catch (error) {
                    toast.error(
                      error instanceof Error
                        ? error.message
                        : "Não foi possível importar.",
                    );
                  } finally {
                    setBusy(false);
                  }
                }}
              >
                {busy ? <Loader2 className="animate-spin" /> : <History />}
                Importar histórico anterior
              </Button>
            </div>
          )}
          {vehicle.visitas.length ? (
            vehicle.visitas.length === 1 && active ? (
              <p className={styles.hint}>
                Este é o primeiro atendimento do veículo (em aberto acima).
              </p>
            ) : (
              vehicle.visitas
                .filter((visit) => visit.id !== active?.id)
                .map((visit) => (
                  <VisitCard
                    key={visit.id + visit.status}
                    visit={visit}
                    vehiclePlate={vehicle.placa}
                    onChanged={onChanged}
                  />
                ))
            )
          ) : (
            <div className={styles.empty}>
              <History size={28} />
              <h3>O histórico começa no primeiro atendimento.</h3>
              <p>
                Anote o que foi feito no carro para consultar os serviços em
                cada retorno.
              </p>
              <Button onClick={() => onVisit()}>
                <Plus /> Registrar primeira entrada
              </Button>
            </div>
          )}
        </div>
      )}

      {section === "anexos" && (
        <section
          key="sec-anexos"
          className={`${styles.panel} ${styles.tabEnter}`}
        >
          <div>
            <h3>Fotos do carro, documentos e chassi</h3>
            <p className={styles.hint}>
              Imagens e PDFs de até 10 MB. As fotos do carro ficam no cadastro e
              também são vinculadas à OS quando há um atendimento aberto.
            </p>
          </div>
          <div className={styles.uploadRow}>
            <label className={styles.field}>
              Tipo de anexo
              <Select
                value={kind}
                onChange={(event) =>
                  setKind(event.target.value as Anexo["tipo"])
                }
              >
                <option value="documento">Documento / CRLV</option>
                <option value="chassi">Chassi</option>
                <option value="entrada">Foto do carro / entrada</option>
              </Select>
            </label>
            <label className={styles.fileButton}>
              <Camera size={18} /> Fotografar
              <input
                type="file"
                hidden
                accept="image/jpeg,image/png,image/webp"
                capture="environment"
                disabled={busy}
                onChange={(event) => void upload(event)}
              />
            </label>
            <label className={styles.fileButton}>
              <Paperclip size={18} /> Anexar arquivo
              <input
                type="file"
                hidden
                accept="image/jpeg,image/png,image/webp,application/pdf"
                disabled={busy}
                onChange={(event) => void upload(event)}
              />
            </label>
          </div>
          {busy && (
            <p role="status" className={styles.hint}>
              Processando anexo…
            </p>
          )}
          {vehicle.anexos.length === 0 ? (
            <p className={styles.hint}>Nenhum arquivo anexado ainda.</p>
          ) : (
            <div className={styles.attachments}>
              {vehicle.anexos.map((attachment) => (
                <button
                  key={attachment.id}
                  type="button"
                  disabled={busy}
                  onClick={() => void openAttachment(attachment)}
                >
                  <Paperclip size={18} />
                  <div>
                    <strong>{attachment.nome}</strong>
                    <small>
                      {attachment.tipo === "entrada"
                        ? "Foto do carro / entrada"
                        : attachment.tipo === "chassi"
                          ? "Chassi"
                          : "Documento"}
                    </small>
                  </div>
                  <ChevronRight size={17} />
                </button>
              ))}
            </div>
          )}
        </section>
      )}

      {modal === "fotos" && (
        <DocumentoModal
          eyebrow="Recepção da oficina"
          open
          title="Fotos do carro"
          description={`${vehicle.placa} · ${vehicle.modelo}`}
          onClose={() => {
            if (!busy) setModal(null);
          }}
          footer={(close) => (
            <Button
              variant="outline"
              disabled={busy}
              onClick={close}
            >
              Concluir
            </Button>
          )}
        >
          <div className={styles.form}>
            <p className={styles.hint}>
              Registre a frente, a traseira, as laterais ou detalhes do carro.
              Cada foto pode ter até 10 MB e fica guardada no cadastro privado.
            </p>
            <div className={styles.photoActions}>
              <Button
                disabled={busy}
                onClick={() => photoCamera.current?.click()}
              >
                <Camera /> Tirar foto
              </Button>
              <Button
                variant="outline"
                disabled={busy}
                onClick={() => photoGallery.current?.click()}
              >
                <Images /> Enviar da galeria
              </Button>
            </div>
            <input
              ref={photoCamera}
              type="file"
              hidden
              aria-label="Fotografar o carro"
              accept="image/jpeg,image/png,image/webp"
              capture="environment"
              disabled={busy}
              onChange={(event) => void upload(event, "entrada")}
            />
            <input
              ref={photoGallery}
              type="file"
              hidden
              multiple
              aria-label="Selecionar fotos do carro"
              accept="image/jpeg,image/png,image/webp"
              disabled={busy}
              onChange={(event) => void upload(event, "entrada")}
            />
            {busy && (
              <p className={styles.hint} role="status">
                Enviando fotos do carro…
              </p>
            )}
            <div className={styles.attachments}>
              {photos.map((photo) => (
                <button
                  key={photo.id}
                  type="button"
                  disabled={busy}
                  onClick={() => void openAttachment(photo)}
                >
                  <Camera size={18} />
                  <div>
                    <strong>{photo.nome}</strong>
                    <small>Toque para ver a foto</small>
                  </div>
                  <ChevronRight size={17} />
                </button>
              ))}
            </div>
            {!photos.length && !busy && (
              <p className={styles.hint}>
                Nenhuma foto do carro enviada ainda.
              </p>
            )}
          </div>
        </DocumentoModal>
      )}

      {modal === "lembrete" && (
        <ReminderEditorModal
          vehicle={vehicle}
          lastKm={lastKm}
          reminder={editingReminder}
          onClose={() => {
            setModal(null);
            setEditingReminder(undefined);
          }}
          onSaved={async () => {
            await onChanged();
            toast.success(
              editingReminder ? "Lembrete atualizado." : "Lembrete salvo.",
            );
          }}
        />
      )}

      {modal === "qr" && (
        <DocumentoModal
          eyebrow="Recepção da oficina"
          open
          onClose={() => setModal(null)}
          title="Adesivo de próxima troca"
          description="O QR identifica o veículo pelo seu ID fixo e abre o cadastro após o login."
          footer={
            <Button
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                try {
                  await downloadSticker(
                    vehicle,
                    activeStickerReminder?.data_prevista
                      ? displayDate(activeStickerReminder.data_prevista)
                      : "",
                    activeStickerReminder?.km_previsto?.toLocaleString(
                      "pt-BR",
                    ) ?? "",
                  );
                  toast.success("Adesivo PNG baixado.");
                } catch (error) {
                  toast.error(
                    error instanceof Error
                      ? error.message
                      : "Não foi possível gerar o adesivo.",
                  );
                } finally {
                  setBusy(false);
                }
              }}
            >
              {busy ? <Loader2 className="animate-spin" /> : <Download />}{" "}
              Baixar adesivo PNG
            </Button>
          }
        >
          <div className={styles.form}>
            {pendingReminders.length > 1 && (
              <label className={styles.field}>
                Lembrete impresso no adesivo
                <Select
                  value={activeStickerReminder?.id ?? ""}
                  onChange={(event) => setStickerReminderId(event.target.value)}
                >
                  {pendingReminders.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.tipo}
                      {item.data_prevista
                        ? ` · ${displayDate(item.data_prevista)}`
                        : ""}
                      {item.km_previsto !== null
                        ? ` · ${kmLabel(item.km_previsto)}`
                        : ""}
                    </option>
                  ))}
                </Select>
              </label>
            )}
            <div className={styles.sticker}>
              <strong>SHELLTON AUTO MECÂNICA</strong>
              <span>{vehicle.placa}</span>
              <p>{vehicle.modelo}</p>
              <hr />
              <p>{activeStickerReminder?.tipo || "Próxima troca / revisão"}</p>
              <strong>
                {activeStickerReminder?.data_prevista
                  ? displayDate(activeStickerReminder.data_prevista)
                  : "Data a definir"}
              </strong>
              <p>{kmLabel(activeStickerReminder?.km_previsto ?? null)}</p>
            </div>
          </div>
        </DocumentoModal>
      )}

      {modal === "excluir-veiculo" && (
        <DocumentoModal
          eyebrow="Histórico do veículo"
          open
          title="Excluir este veículo?"
          description={`${vehicle.placa} · ${vehicle.modelo}`}
          onClose={() => {
            if (!busy) setModal(null);
          }}
          footer={(close) => (
            <>
              <Button
                variant="outline"
                data-autofocus
                disabled={busy}
                onClick={close}
              >
                Cancelar
              </Button>
              <Button
                variant="destructive"
                disabled={busy}
                onClick={() => void deleteVehicle()}
              >
                {busy ? <Loader2 className="animate-spin" /> : <Trash2 />}
                {busy ? "Excluindo…" : "Excluir veículo"}
              </Button>
            </>
          )}
        >
          <div className={styles.form}>
            <p className={styles.hint}>
              O cadastro do veículo, as ordens de serviço, os lembretes e os
              arquivos vinculados serão removidos permanentemente. O cadastro do
              cliente e os outros veículos dele serão preservados.
            </p>
            {active && (
              <p className={styles.alertText}>
                Este veículo tem uma ordem de serviço aberta que também será
                excluída.
              </p>
            )}
            {vehicleDeleteError && (
              <p className={styles.error} role="alert">
                {vehicleDeleteError}
              </p>
            )}
          </div>
        </DocumentoModal>
      )}

      {modal === "privacidade" && (
        <DocumentoModal
          eyebrow="Recepção da oficina"
          open
          onClose={() => {
            if (!busy) setModal(null);
          }}
          title="Anonimizar cliente"
          description="Essa ação remove os dados pessoais deste cliente em todos os veículos vinculados."
          footer={(close) => (
            <>
              <Button
                variant="outline"
                disabled={busy}
                onClick={close}
              >
                Cancelar
              </Button>
              <Button
                variant="destructive"
                disabled={busy}
                onClick={() => void anonymize()}
              >
                {busy && <Loader2 className="animate-spin" />} Confirmar
                anonimização
              </Button>
            </>
          )}
        >
          <p className={styles.hint}>
            Nome, telefone, autorização de contato, observações das visitas e
            anexos associados serão removidos. A identificação do cliente passa
            a ser “Cliente anonimizado” no histórico técnico. Essa ação é
            permanente.
          </p>
        </DocumentoModal>
      )}
      {modal === "agendar-semana" && (
        <ProgramacaoFormModal
          open
          initialDate={todayIso()}
          presetVehicle={presetKnownVehicle}
          onClose={() => setModal(null)}
          onSave={handleScheduleFromDetail}
        />
      )}
      {preview && (
        <DocumentoModal
          eyebrow="Recepção da oficina"
          open
          wide
          title={preview.attachment.nome}
          onClose={() => setPreview(null)}
          footer={
            <a
              className={styles.contact}
              href={preview.url}
              target="_blank"
              rel="noopener noreferrer"
            >
              <Download size={17} /> Abrir arquivo
            </a>
          }
        >
          {preview.attachment.mime === "application/pdf" ? (
            <iframe
              className={styles.preview}
              src={preview.url}
              title={preview.attachment.nome}
            />
          ) : (
            // Signed links expire quickly and may point to any configured Storage host.
            // eslint-disable-next-line @next/next/no-img-element
            <img
              className={styles.preview}
              src={preview.url}
              alt={preview.attachment.nome}
            />
          )}
        </DocumentoModal>
      )}
    </div>
  );
}
