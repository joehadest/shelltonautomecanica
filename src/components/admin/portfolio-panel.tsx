"use client";

import { useAdminConfirm } from "./use-admin-confirm";

import { useState } from "react";
import { toast } from "sonner";
import { Plus, Pencil, Trash2, Eye, EyeOff, Clock } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useDB, servicosApi } from "@/lib/store";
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
  const ordenados = [...servicos].sort((a, b) => a.ordem - b.ordem);

  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Servico | null>(null);
  const [form, setForm] = useState<FormState>(EMPTY);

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
    if (!form.titulo.trim() || !form.descricao.trim()) {
      toast.error("Preencha título e descrição.");
      return;
    }
    try {
      if (editing) {
        await servicosApi.update(editing.id, { ...form });
        toast.success("Serviço atualizado.");
      } else {
        await servicosApi.create({ ...form });
        toast.success("Serviço criado.");
      }
      setOpen(false);
    } catch {
      toast.error("Erro ao salvar serviço.");
    }
  }

  async function remover(s: Servico) {
    if (
      !(await confirm({
        title: "Excluir serviço?",
        description: `O serviço “${s.titulo}” será excluído do portfólio. Essa ação é permanente.`,
        confirmLabel: "Excluir serviço",
      }))
    )
      return;
    try {
      await servicosApi.remove(s.id);
      toast.success("Serviço excluído.");
    } catch {
      toast.error("Erro ao excluir serviço.");
    }
  }

  async function toggleAtivo(s: Servico) {
    try {
      await servicosApi.update(s.id, { ativo: !s.ativo });
      toast.success(
        s.ativo ? "Serviço ocultado do site." : "Serviço publicado.",
      );
    } catch {
      toast.error("Erro ao atualizar visibilidade.");
    }
  }

  return (
    <div className="space-y-4">
      {confirmationDialog}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <h2 className="text-lg font-semibold text-foreground">
            Serviços do portfólio
          </h2>
          <Badge variant="secondary">{ordenados.length}</Badge>
        </div>
        <Button onClick={openNew} className="min-h-11">
          <Plus />
          Novo serviço
        </Button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 3xl:grid-cols-4">
        {ordenados.map((s) => {
          const Icon = getServiceIcon(s.icone);
          return (
            <Card key={s.id} className="p-5">
              <div className="mb-3 flex items-start justify-between">
                <div className="inline-flex size-11 items-center justify-center rounded-xl border border-primary/20 bg-primary/10 text-primary shadow-[0_0_18px_rgba(239,68,68,0.12)]">
                  <Icon className="size-5" />
                </div>
                {s.ativo ? (
                  <Badge variant="success">Publicado</Badge>
                ) : (
                  <Badge variant="secondary">Oculto</Badge>
                )}
              </div>
              <h3 className="font-semibold text-foreground">{s.titulo}</h3>
              <p className="mt-1 line-clamp-3 text-sm text-muted-foreground">
                {s.descricao}
              </p>
              <p className="mt-2 flex items-center gap-1.5 text-xs text-muted-foreground">
                <Clock className="size-3.5" />
                {duracaoLabel(s.duracao_periodos ?? 2)} · Ordem {s.ordem}
              </p>
              <div className="mt-4 flex items-center gap-1.5">
                <Button
                  size="sm"
                  variant="outline"
                  className="min-h-11 flex-1"
                  onClick={() => openEdit(s)}
                >
                  <Pencil />
                  Editar
                </Button>
                <Button
                  size="icon"
                  variant="ghost"
                  className="min-h-11 min-w-11"
                  onClick={() => toggleAtivo(s)}
                  aria-label="Alternar visibilidade"
                >
                  {s.ativo ? <EyeOff /> : <Eye />}
                </Button>
                <Button
                  size="icon"
                  variant="ghost"
                  className="min-h-11 min-w-11"
                  onClick={() => remover(s)}
                  aria-label="Excluir"
                >
                  <Trash2 className="text-destructive" />
                </Button>
              </div>
            </Card>
          );
        })}

        {ordenados.length === 0 && (
          <Card className="col-span-full flex flex-col items-center gap-3 border-dashed p-10 text-center hover:border-border">
            <p className="text-sm text-muted-foreground">
              Nenhum serviço cadastrado.
            </p>
            <Button onClick={openNew} className="min-h-11">
              <Plus />
              Adicionar primeiro serviço
            </Button>
          </Card>
        )}
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent onClose={() => setOpen(false)}>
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
            <div className="space-y-2">
              <Label htmlFor="titulo">Título</Label>
              <Input
                id="titulo"
                value={form.titulo}
                onChange={(e) => update("titulo", e.target.value)}
                placeholder="Ex.: Troca de óleo"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="descricao">Descrição</Label>
              <Textarea
                id="descricao"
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
                  onChange={(e) => update("ordem", Number(e.target.value) || 1)}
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
                onClick={() => setOpen(false)}
              >
                Cancelar
              </Button>
              <Button type="submit">
                {editing ? "Salvar alterações" : "Criar serviço"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
