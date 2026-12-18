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
import { MaskedInput } from "@/components/ui/masked-input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useDB, useDBLoading, footerApi } from "@/lib/store";
import { resolveFooter } from "@/lib/footer-defaults";
import { maskPhone } from "@/lib/masks";
import type { FooterConfig } from "@/lib/types";

type FooterDraft = Omit<FooterConfig, "id" | "updated_at">;

function toDraft(footer: FooterConfig): FooterDraft {
  return {
    slogan: footer.slogan,
    endereco: footer.endereco,
    telefone: maskPhone(footer.telefone),
    horario: footer.horario,
    instagram: footer.instagram,
    instagram_url: footer.instagram_url,
    tagline: footer.tagline,
  };
}

export function FooterPanel() {
  const { footer } = useDB();
  const loading = useDBLoading();
  const resolved = resolveFooter(footer);
  const [draft, setDraft] = useState<FooterDraft>(() => toDraft(resolved));
  const [syncedFooter, setSyncedFooter] = useState(footer);
  const [saving, setSaving] = useState(false);

  if (footer !== syncedFooter) {
    setSyncedFooter(footer);
    setDraft(toDraft(resolved));
  }

  function update<K extends keyof FooterDraft>(key: K, value: FooterDraft[K]) {
    setDraft((d) => ({ ...d, [key]: value }));
  }

  const current = toDraft(resolved);
  const hasChanges = (Object.keys(draft) as (keyof FooterDraft)[]).some(
    (k) => draft[k] !== current[k],
  );

  async function salvar() {
    if (saving) return;
    if (
      draft.instagram_url.trim() &&
      !/^https?:\/\//i.test(draft.instagram_url.trim())
    ) {
      toast.error("O link do Instagram deve começar com https:// ou http://.");
      return;
    }
    setSaving(true);
    try {
      await footerApi.update(draft);
      toast.success("Rodapé atualizado no site!");
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Erro ao salvar rodapé.";
      toast.error(msg);
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <div
        className="h-80 animate-pulse rounded-2xl border border-border bg-card"
        role="status"
        aria-label="Carregando configurações do rodapé"
      />
    );
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Conteúdo do rodapé</CardTitle>
          <CardDescription>
            Slogan, endereço, telefone, horário e redes sociais exibidos em
            todas as páginas públicas.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="space-y-2">
            <Label htmlFor="slogan">Slogan (abaixo do logo)</Label>
            <Textarea
              id="slogan"
              value={draft.slogan}
              onChange={(e) => update("slogan", e.target.value)}
              rows={2}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="endereco">Endereço</Label>
              <Input
                id="endereco"
                autoComplete="street-address"
                value={draft.endereco}
                onChange={(e) => update("endereco", e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="telefone">Telefone / WhatsApp</Label>
              <MaskedInput
                id="telefone"
                type="tel"
                autoComplete="tel-national"
                mask="phone"
                placeholder="(11) 99999-0000"
                value={draft.telefone}
                onValueChange={(v) => update("telefone", v)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="horario">Horário de funcionamento</Label>
              <Input
                id="horario"
                value={draft.horario}
                onChange={(e) => update("horario", e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="instagram">Instagram (exibição)</Label>
              <Input
                id="instagram"
                value={draft.instagram}
                onChange={(e) => update("instagram", e.target.value)}
                placeholder="@shelltonautomecanica"
              />
            </div>
            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="instagram_url">Link do Instagram</Label>
              <Input
                id="instagram_url"
                type="url"
                autoCapitalize="none"
                spellCheck={false}
                value={draft.instagram_url}
                onChange={(e) => update("instagram_url", e.target.value)}
                placeholder="https://instagram.com/shelltonautomecanica"
              />
            </div>
            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="tagline">
                Frase inferior (barra de copyright)
              </Label>
              <Input
                id="tagline"
                value={draft.tagline}
                onChange={(e) => update("tagline", e.target.value)}
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--admin-border-soft)] pt-4">
            <p className="text-xs text-muted-foreground">
              {hasChanges
                ? "Alterações ainda não salvas."
                : "Rodapé atualizado."}
            </p>
            <div className="flex flex-wrap items-center gap-2.5">
              <Button
                type="button"
                variant="outline"
                onClick={() => setDraft(toDraft(resolved))}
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
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
