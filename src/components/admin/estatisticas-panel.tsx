"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Loader2, RotateCcw, Save } from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  useDB,
  useDBLoading,
  getEstatisticasPorGrupo,
  estatisticasApi,
} from "@/lib/store";
import type { EstatisticaSite } from "@/lib/types";

function StatForm({
  title,
  description,
  items,
}: {
  title: string;
  description: string;
  items: EstatisticaSite[];
}) {
  const [drafts, setDrafts] = useState(() =>
    Object.fromEntries(
      items.map((e) => [e.id, { valor: e.valor, rotulo: e.rotulo }]),
    ),
  );
  const [saving, setSaving] = useState(false);

  function update(id: string, field: "valor" | "rotulo", value: string) {
    setDrafts((d) => ({
      ...d,
      [id]: { ...d[id], [field]: value },
    }));
  }

  function discard() {
    setDrafts(
      Object.fromEntries(
        items.map((e) => [e.id, { valor: e.valor, rotulo: e.rotulo }]),
      ),
    );
  }

  async function salvar() {
    if (saving) return;
    for (const item of items) {
      const draft = drafts[item.id];
      if (!draft?.valor.trim() || !draft?.rotulo.trim()) {
        toast.error("Preencha número/valor e descrição em todos os itens.");
        return;
      }
    }
    setSaving(true);
    try {
      for (const item of items) {
        const draft = drafts[item.id];
        if (draft.valor !== item.valor || draft.rotulo !== item.rotulo) {
          await estatisticasApi.update(item.id, {
            valor: draft.valor.trim(),
            rotulo: draft.rotulo.trim(),
          });
        }
      }
      toast.success("Números atualizados no site!");
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Erro ao salvar números.",
      );
    } finally {
      setSaving(false);
    }
  }

  const hasChanges = items.some((item) => {
    const draft = drafts[item.id];
    return draft.valor !== item.valor || draft.rotulo !== item.rotulo;
  });

  if (items.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="text-base">{title}</CardTitle>
          <CardDescription>{description}</CardDescription>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">
            Nenhum indicador cadastrado neste grupo.
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid gap-4 md:grid-cols-2">
          {items.map((item) => (
            <div
              key={item.id}
              className="grid gap-3 rounded-xl border border-border bg-[var(--admin-soft)] p-4 sm:grid-cols-2"
            >
              <div className="space-y-1.5">
                <Label htmlFor={`valor-${item.id}`}>Número / valor</Label>
                <Input
                  id={`valor-${item.id}`}
                  value={drafts[item.id]?.valor ?? ""}
                  onChange={(e) => update(item.id, "valor", e.target.value)}
                  placeholder="Ex.: +15"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor={`rotulo-${item.id}`}>Descrição</Label>
                <Input
                  id={`rotulo-${item.id}`}
                  value={drafts[item.id]?.rotulo ?? ""}
                  onChange={(e) => update(item.id, "rotulo", e.target.value)}
                  placeholder="Ex.: Anos de estrada"
                />
              </div>
            </div>
          ))}
        </div>
        <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2">
          <Button
            type="button"
            variant="outline"
            onClick={discard}
            disabled={saving || !hasChanges}
          >
            <RotateCcw />
            Descartar
          </Button>
          <Button
            type="button"
            onClick={() => void salvar()}
            disabled={saving || !hasChanges}
          >
            {saving ? <Loader2 className="animate-spin" /> : <Save />}
            {saving ? "Salvando..." : "Salvar alterações"}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

export function EstatisticasPanel() {
  const { estatisticas } = useDB();
  const loading = useDBLoading();
  const hero = getEstatisticasPorGrupo(estatisticas, "hero");
  const sobre = getEstatisticasPorGrupo(estatisticas, "sobre");

  if (loading) {
    return (
      <div
        className="space-y-6"
        role="status"
        aria-label="Carregando números do site"
      >
        <div className="h-56 animate-pulse rounded-2xl border border-border bg-card" />
        <div className="h-44 animate-pulse rounded-2xl border border-border bg-card" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <StatForm
        key={
          "hero:" + hero.map((e) => `${e.id}-${e.valor}-${e.rotulo}`).join("|")
        }
        title="Topo da página (hero)"
        description="Os 4 números exibidos abaixo do título principal na home."
        items={hero}
      />

      <StatForm
        key={
          "sobre:" +
          sobre.map((e) => `${e.id}-${e.valor}-${e.rotulo}`).join("|")
        }
        title="Seção Quem somos"
        description="Destaque exibido no card lateral da seção sobre a oficina."
        items={sobre}
      />
    </div>
  );
}
