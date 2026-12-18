"use client";

import { useState } from "react";
import { toast } from "sonner";
import {
  Plus,
  Pencil,
  Trash2,
  Eye,
  EyeOff,
  Clock,
  Loader2,
} from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { AdminActionMenu } from "@/components/admin/admin-action-menu";
import { useAdminConfirm } from "./use-admin-confirm";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useDB, useDBLoading, servicosApi } from "@/lib/store";
import { SERVICE_ICON_OPTIONS, getServiceIcon } from "@/lib/icons";
import { DURACAO_OPCOES, duracaoLabel } from "@/lib/agenda";
import type { Servico } from "@/lib/types";

interface FormState {
  titulo: string;
  descricao: string;
  icone: string;
  ordem: number;
  ativo: boolean;
  duracao_periodos: number;
}

const EMPTY: FormState = {
  titulo: "",
  descricao: "",
  icone: "Wrench",
  ordem: 1,
  ativo: true,
  duracao_periodos: 2,
};

export function PortfolioPanel() {
  const { confirm, confirmationDialog } = useAdminConfirm();
  const { servicos } = useDB();
  const loading = useDBLoading();
  const ordenados = [...servicos].sort((a, b) => a.ordem - b.ordem);

  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Servico | null>(null);
  const [form, setForm] = useState<FormState>(EMPTY);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  function update<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  function openNew() {
    setEditing(null);
    setForm({ ...EMPTY, ordem: ordenados.length + 1 });
    setOpen(true);
  }

  function openEdit(s: Servico) {
    setEditing(s);
    setForm({
      titulo: s.titulo,
      descricao: s.descricao,
      icone: s.icone,
      ordem: s.ordem,
      ativo: s.ativo,
      duracao_periodos: s.duracao_periodos ?? 2,
    });
    setOpen(true);
  }

  async function salvar(e: React.FormEvent) {
    e.preventDefault();
    if (saving) return;
    if (!form.titulo.trim() || !form.descricao.trim()) {
      toast.error("Preencha título e descrição.");
      return;
    }
    setSaving(true);
    try {
      const payload = {
        ...form,
        titulo: form.titulo.trim(),
        descricao: form.descricao.trim(),
      };
      if (editing) {
        await servicosApi.update(editing.id, payload);
        toast.success("Serviço atualizado.");
      } else {
        await servicosApi.create(payload);
        toast.success("Serviço criado.");
      }
      setOpen(false);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Erro ao salvar serviço.",
      );
    } finally {
      setSaving(false);
    }
  }

  async function remover(s: Servico) {
    if (busyId) return;
    if (
      !(await confirm({
        title: "Excluir serviço?",
        description: `O serviço “${s.titulo}” será excluído do portfólio. Essa ação é permanente.`,
        confirmLabel: "Excluir serviço",
      }))
    )
      return;
    setBusyId(s.id);
    try {
      await servicosApi.remove(s.id);
      toast.success("Serviço excluído.");
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Erro ao excluir serviço.",
      );
    } finally {
      setBusyId(null);
    }
  }

  async function toggleAtivo(s: Servico) {
    if (busyId) return;
    setBusyId(s.id);
    try {
      await servicosApi.update(s.id, { ativo: !s.ativo });
      toast.success(
        s.ativo ? "Serviço ocultado do site." : "Serviço publicado.",
      );
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Erro ao atualizar visibilidade.",
      );
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-6">
      {confirmationDialog}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Badge variant="secondary">
            {ordenados.length}{" "}
            {ordenados.length === 1 ? "serviço" : "serviços"}
          </Badge>
          <span className="text-xs text-muted-foreground">
            {ordenados.filter((s) => s.ativo).length} publicados no site
          </span>
        </div>
        <Button onClick={openNew}>
          <Plus />
          Novo serviço
        </Button>
      </div>

      {loading ? (
        <div
          className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
          role="status"
          aria-label="Carregando portfólio"
        >
          {[0, 1, 2].map((idx) => (
            <div
              key={idx}
              className="h-52 animate-pulse rounded-2xl border border-border bg-card"
            />
          ))}
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 3xl:grid-cols-4">
          {ordenados.map((s) => {
            const Icon = getServiceIcon(s.icone);
            const isBusy = busyId === s.id;
            return (
              <Card key={s.id} className="flex flex-col gap-3 p-5">
                <div className="flex items-start justify-between gap-2">
                  <div className="inline-flex size-11 items-center justify-center rounded-xl border border-[var(--admin-danger-line)] bg-[var(--admin-danger-bg)] text-primary">
                    <Icon className="size-5" />
                  </div>
                  <div className="flex items-center gap-1.5">
                    {s.ativo ? (
                      <Badge variant="success">Publicado</Badge>
                    ) : (
                      <Badge variant="secondary">Oculto</Badge>
                    )}
                    <AdminActionMenu
                      label={`Opções para ${s.titulo}`}
                      variant="ghost"
                      disabled={isBusy}
                      items={[
                        {
                          id: "toggle",
                          label: s.ativo ? "Ocultar do site" : "Publicar no site",
                          icon: s.ativo ? EyeOff : Eye,
                          onSelect: () => void toggleAtivo(s),
                        },
                        {
                          id: "delete",
                          label: "Excluir serviço",
                          icon: Trash2,
                          destructive: true,
                          separatorBefore: true,
                          onSelect: () => void remover(s),
                        },
                      ]}
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <h3 className="font-semibold text-foreground">{s.titulo}</h3>
                  <p className="line-clamp-3 text-sm leading-relaxed text-muted-foreground">
                    {s.descricao}
                  </p>
                </div>

                <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <Clock className="size-3.5" aria-hidden="true" />
                  {duracaoLabel(s.duracao_periodos ?? 2)} · Ordem {s.ordem}
                </p>

                <div className="mt-auto border-t border-[var(--admin-border-soft)] pt-3">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="w-full"
                    disabled={isBusy}
                    onClick={() => openEdit(s)}
                  >
                    <Pencil />
                    Editar serviço
                  </Button>
                </div>
              </Card>
            );
          })}

          {ordenados.length === 0 && (
            <Card className="col-span-full flex flex-col items-center gap-3 border-dashed px-6 py-12 text-center hover:border-border">
              <p className="text-sm text-muted-foreground">
                Nenhum serviço cadastrado no portfólio.
              </p>
              <Button onClick={openNew}>
                <Plus />
                Adicionar primeiro serviço
              </Button>
            </Card>
          )}
        </div>
      )}

      <Dialog
        open={open}
        onOpenChange={(next) => {
          if (!saving) setOpen(next);
        }}
      >
        <DialogContent
          onClose={() => {
            if (!saving) setOpen(false);
          }}
        >
          <DialogHeader>
            <DialogTitle>
              {editing ? "Editar serviço" : "Novo serviço"}
            </DialogTitle>
            <DialogDescription>
              Esses dados aparecem no portfólio e definem o tempo estimado na
              área de agendamento.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={salvar} className="space-y-4">
            <fieldset disabled={saving} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="titulo">Título</Label>
                <Input
                  id="titulo"
                  required
                  value={form.titulo}
                  onChange={(e) => update("titulo", e.target.value)}
                  placeholder="Ex.: Troca de óleo"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="descricao">Descrição</Label>
                <Textarea
                  id="descricao"
                  required
                  value={form.descricao}
                  onChange={(e) => update("descricao", e.target.value)}
                  placeholder="Breve descrição do serviço"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="icone">Ícone</Label>
                  <Select
                    id="icone"
                    value={form.icone}
                    onChange={(e) => update("icone", e.target.value)}
                  >
                    {SERVICE_ICON_OPTIONS.map((name) => (
                      <option key={name} value={name}>
                        {name}
                      </option>
                    ))}
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="ordem">Ordem</Label>
                  <Input
                    id="ordem"
                    type="number"
                    inputMode="numeric"
                    min={1}
                    value={form.ordem}
                    onChange={(e) =>
                      update("ordem", Number(e.target.value) || 1)
                    }
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="duracao">Duração do serviço</Label>
                <Select
                  id="duracao"
                  value={String(form.duracao_periodos)}
                  onChange={(e) =>
                    update("duracao_periodos", Number(e.target.value))
                  }
                >
                  {DURACAO_OPCOES.map((o) => (
                    <option key={o.periodos} value={o.periodos}>
                      {o.label}
                    </option>
                  ))}
                </Select>
                <p className="text-xs text-muted-foreground">
                  Por quanto tempo a vaga fica reservada para este serviço
                  (manhã/tarde contam como meio período).
                </p>
              </div>

              <label className="flex cursor-pointer items-center gap-2 text-sm text-foreground">
                <input
                  type="checkbox"
                  checked={form.ativo}
                  onChange={(e) => update("ativo", e.target.checked)}
                  className="size-4 accent-[var(--primary)]"
                />
                Publicar no site (visível para clientes)
              </label>

              <div className="flex justify-end gap-2 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  disabled={saving}
                  onClick={() => setOpen(false)}
                >
                  Cancelar
                </Button>
                <Button type="submit" disabled={saving}>
                  {saving && <Loader2 className="animate-spin" />}
                  {editing ? "Salvar alterações" : "Criar serviço"}
                </Button>
              </div>
            </fieldset>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
