"use client";

import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { Camera, Loader2, QrCode, Check, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { readDocument, scanQr } from "@/lib/recepcao/media";
import styles from "./recepcao.module.css";

export function PhotoReader({
  kind,
  onRead,
}: {
  kind: "placa" | "chassi" | "qr";
  onRead: (value: string) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const mounted = useRef(true);
  const operation = useRef<AbortController | null>(null);
  const [busy, setBusy] = useState(false);
  const [candidate, setCandidate] = useState("");
  const [error, setError] = useState("");
  useEffect(() => {
    const pending = operation;
    mounted.current = true;
    return () => {
      mounted.current = false;
      pending.current?.abort();
    };
  }, []);

  async function read(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    operation.current?.abort();
    const controller = new AbortController();
    operation.current = controller;
    setBusy(true);
    setError("");
    setCandidate("");
    try {
      const value =
        kind === "qr"
          ? await scanQr(file)
          : await readDocument(file, kind, controller.signal);
      if (!mounted.current) return;
      if (kind === "qr") onRead(value);
      else setCandidate(value);
    } catch (error) {
      if (mounted.current)
        setError(
          error instanceof Error
            ? error.message
            : "Não foi possível ler a imagem.",
        );
    } finally {
      if (mounted.current) setBusy(false);
    }
  }
  return (
    <div className={styles.reader}>
      <input
        ref={input}
        hidden
        type="file"
        accept="image/jpeg,image/png,image/webp"
        capture="environment"
        onChange={read}
        aria-label={
          kind === "qr" ? "Foto do QR code" : "Foto para leitura da " + kind
        }
      />
      <Button
        type="button"
        variant="outline"
        disabled={busy}
        onClick={() => input.current?.click()}
      >
        {busy ? (
          <Loader2 className="animate-spin" />
        ) : kind === "qr" ? (
          <QrCode />
        ) : (
          <Camera />
        )}
        {busy
          ? "Lendo imagem…"
          : kind === "qr"
            ? "Escanear adesivo"
            : kind === "placa"
              ? "Ler placa por foto"
              : "Ler chassi por foto"}
      </Button>
      {busy && (
        <p role="status">A primeira leitura pode levar alguns segundos.</p>
      )}
      {error && (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}
      {candidate && (
        <div className={styles.reading}>
          <span>
            Confira a leitura <strong>{candidate}</strong>
          </span>
          <Button
            type="button"
            size="sm"
            onClick={() => {
              onRead(candidate);
              setCandidate("");
            }}
          >
            <Check /> Usar
          </Button>
          <Button
            type="button"
            size="icon"
            variant="ghost"
            aria-label="Descartar leitura"
            onClick={() => setCandidate("")}
          >
            <X />
          </Button>
        </div>
      )}
    </div>
  );
}
