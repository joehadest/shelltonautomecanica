"use client";

import Link from "next/link";
import {
  ArrowUpRight,
  CalendarClock,
  CarFront,
  Check,
  ChevronDown,
  Clock,
  MessageCircle,
  Pencil,
  Phone,
  Trash2,
  User,
} from "lucide-react";
import { OS_STATUS } from "@/lib/recepcao/types";
import {
  PROGRAMACAO_STATUS_LABEL,
  PROGRAMACAO_STATUS_NEXT,
  PROGRAMACAO_STATUS_ORDER,
  type ProgramacaoItem,
  type ProgramacaoStatus,
} from "@/lib/programacao/types";
import type { ProgramacaoReceptionLink } from "@/lib/programacao/sync";
import {
  buildWhatsappUrl,
  formatStoredPhone,
  formatStoredPlaca,
  formatTurnoHorario,
} from "@/lib/programacao/utils";
import styles from "./programacao.module.css";

interface ProgramacaoCardProps {
  item: ProgramacaoItem;
  busy?: boolean;
  receptionLink?: ProgramacaoReceptionLink | null;
  onStatusChange: (item: ProgramacaoItem, status: ProgramacaoStatus) => void;
  onCheckInReception: (item: ProgramacaoItem) => void;
  onEdit: (item: ProgramacaoItem) => void;
  onReschedule: (item: ProgramacaoItem) => void;
  onDelete: (item: ProgramacaoItem) => void;
}

export function ProgramacaoCard({
  item,
  busy = false,
  receptionLink = null,
  onStatusChange,
  onCheckInReception,
  onEdit,
  onReschedule,
  onDelete,
}: ProgramacaoCardProps) {
  const nextStep = PROGRAMACAO_STATUS_NEXT[item.status];
  const whatsappUrl = buildWhatsappUrl(item);
  const formattedPhone = formatStoredPhone(item.telefone);
  const formattedPlaca = formatStoredPlaca(item.placa);

  const hasLinkedOs = Boolean(receptionLink?.osId);
  const canQuickCheckIn =
    item.status === "agendado" ||
    item.status === "confirmado" ||
    (item.status === "na_oficina" && !hasLinkedOs);

  return (
    <article className={styles.card} data-status={item.status}>
      <div className={styles.cardTop}>
        <span className={styles.timeBadge}>
          <Clock size={12} />
          {formatTurnoHorario(item.turno, item.horario)}
        </span>

        <div className={styles.statusSelectWrap}>
          <select
            aria-label={`Status de ${item.veiculo}`}
            className={styles.statusSelect}
            data-status={item.status}
            value={item.status}
            disabled={busy}
            onChange={(event) =>
              onStatusChange(item, event.target.value as ProgramacaoStatus)
            }
          >
            {PROGRAMACAO_STATUS_ORDER.map((statusOption) => (
              <option key={statusOption} value={statusOption}>
                {PROGRAMACAO_STATUS_LABEL[statusOption]}
              </option>
            ))}
          </select>
          <ChevronDown size={13} className={styles.statusChevron} />
        </div>
      </div>

      <div className={styles.vehicleBlock}>
        <h3 className={styles.vehicleTitle}>{item.veiculo}</h3>
        {formattedPlaca && (
          <span className={styles.plateTag}>{formattedPlaca}</span>
        )}
      </div>

      <div className={styles.clientRow}>
        <span>
          <User size={13} />
          <strong>{item.cliente_nome}</strong>
        </span>
        {formattedPhone && (
          <span>
            <Phone size={12} />
            {formattedPhone}
          </span>
        )}
      </div>

      <p className={styles.serviceBox}>{item.servico}</p>

      {receptionLink && (
        <Link
          href={`/admin/dashboard/recepcao?veiculo=${receptionLink.vehicleId}`}
          className={styles.receptionLinkBar}
          data-os-status={receptionLink.osStatus ?? "cadastrado"}
        >
          <CarFront size={13} />
          <span>
            {receptionLink.osStatus
              ? `Recepção · ${OS_STATUS[receptionLink.osStatus]}`
              : "Cadastrado na Recepção"}
          </span>
          <ArrowUpRight size={13} className={styles.receptionLinkArrow} />
        </Link>
      )}

      <div className={styles.cardActions}>
        <div className={styles.cardPrimaryActions}>
          {nextStep && (
            <button
              type="button"
              className={`${styles.miniBtn} ${styles.miniBtnAdvance}`}
              disabled={busy}
              onClick={() =>
                nextStep.status === "na_oficina"
                  ? onCheckInReception(item)
                  : onStatusChange(item, nextStep.status)
              }
            >
              <Check size={13} />
              {nextStep.status === "na_oficina"
                ? "Chegou · Recepção"
                : nextStep.label}
            </button>
          )}

          {canQuickCheckIn && nextStep?.status !== "na_oficina" && (
            <button
              type="button"
              className={`${styles.miniBtn} ${styles.miniBtnReception}`}
              disabled={busy}
              onClick={() => onCheckInReception(item)}
              title="Abrir ou vincular entrada na Recepção sem redigitar"
            >
              <CarFront size={13} />
              {item.status === "na_oficina" ? "Abrir OS" : "Dar entrada"}
            </button>
          )}

          <button
            type="button"
            className={styles.miniBtn}
            disabled={busy}
            onClick={() => onReschedule(item)}
          >
            <CalendarClock size={13} />
            Remarcar
          </button>

          {whatsappUrl && (
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className={`${styles.miniBtn} ${styles.miniBtnWhatsapp}`}
              title="Abrir conversa no WhatsApp com mensagem pronta"
            >
              <MessageCircle size={13} />
              WhatsApp
            </a>
          )}
        </div>

        <div className={styles.cardIconGroup}>
          <button
            type="button"
            className={styles.iconBtn}
            disabled={busy}
            onClick={() => onEdit(item)}
            aria-label={`Editar ${item.veiculo}`}
            title="Editar"
          >
            <Pencil size={15} />
          </button>
          <button
            type="button"
            className={`${styles.iconBtn} ${styles.iconBtnDanger}`}
            disabled={busy}
            onClick={() => onDelete(item)}
            aria-label={`Excluir ${item.veiculo}`}
            title="Excluir"
          >
            <Trash2 size={15} />
          </button>
        </div>
      </div>
    </article>
  );
}
