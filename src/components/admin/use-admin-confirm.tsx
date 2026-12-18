"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { CircleAlert } from "lucide-react";
import { DocumentoModal } from "./documento-modal";
import { Button } from "@/components/ui/button";

type Confirmation = {
  title: string;
  description: string;
  confirmLabel?: string;
  destructive?: boolean;
};

export function useAdminConfirm() {
  const [request, setRequest] = useState<Confirmation | null>(null);
  const [open, setOpen] = useState(false);
  const resolver = useRef<((confirmed: boolean) => void) | null>(null);

  useEffect(
    () => () => {
      resolver.current?.(false);
    },
    [],
  );

  const confirm = useCallback(
    (options: Confirmation) =>
      new Promise<boolean>((resolve) => {
        resolver.current?.(false);
        resolver.current = resolve;
        setRequest(options);
        setOpen(true);
      }),
    [],
  );

  function finish(value: boolean) {
    resolver.current?.(value);
    resolver.current = null;
    setOpen(false);
  }

  const confirmationDialog = request && (
    <DocumentoModal
      open={open}
      onClose={() => finish(false)}
      eyebrow="Confirme a ação"
      title={request.title}
      footer={
        <>
          <Button
            variant="outline"
            onClick={() => finish(false)}
            autoFocus
            data-autofocus
          >
            Cancelar
          </Button>
          <Button
            variant={request.destructive === false ? "default" : "destructive"}
            onClick={() => finish(true)}
          >
            {request.confirmLabel ?? "Confirmar remoção"}
          </Button>
        </>
      }
    >
      <div className="admin-confirm-body">
        <span>
          <CircleAlert size={23} />
        </span>
        <p>{request.description}</p>
      </div>
    </DocumentoModal>
  );

  return { confirm, confirmationDialog };
}
