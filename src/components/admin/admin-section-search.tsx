"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Search, ArrowUpRight } from "lucide-react";
import { ADMIN_NAV, type AdminTab } from "./admin-nav";
import { DocumentoModal } from "./documento-modal";
import { Input } from "@/components/ui/input";

export function AdminSectionSearch() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const normalize = (text: string) =>
    text
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase();
  const items = ADMIN_NAV.filter((item) =>
    normalize(item.label + " " + item.description).includes(normalize(query)),
  );
  useEffect(() => {
    const shortcut = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setOpen((value) => !value);
        setQuery("");
      }
    };
    window.addEventListener("keydown", shortcut);
    return () => window.removeEventListener("keydown", shortcut);
  }, []);
  function select(id: AdminTab) {
    router.push(
      id === "recepcao"
        ? "/admin/dashboard/recepcao"
        : "/admin/dashboard?secao=" + id,
    );
    setOpen(false);
  }
  return (
    <>
      <button
        type="button"
        className="admin-section-search"
        onClick={() => {
          setQuery("");
          setOpen(true);
        }}
        aria-label="Buscar seção do painel"
      >
        <Search size={17} />
        <span>Ir para uma seção...</span>
        <kbd>Ctrl K</kbd>
      </button>
      {open && (
        <DocumentoModal
          open
          onClose={() => setOpen(false)}
          eyebrow="Navegação rápida"
          title="Aonde vamos?"
          description="Encontre uma ferramenta do painel."
        >
          <form
            onSubmit={(event) => {
              event.preventDefault();
              if (items[0]) select(items[0].id);
            }}
          >
            <Input
              autoFocus
              data-autofocus
              aria-label="Buscar seção"
              placeholder="Recepção, documentos, agenda..."
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </form>
          <div className="admin-command-list">
            {items.map((item) => (
              <button
                type="button"
                key={item.id}
                onClick={() => select(item.id)}
              >
                <item.icon size={19} />
                <span>
                  <strong>{item.label}</strong>
                  <small>{item.description}</small>
                </span>
                <ArrowUpRight size={15} />
              </button>
            ))}
          </div>
          {!items.length && (
            <p className="admin-command-empty">
              Nenhuma seção encontrada. Tente outro nome.
            </p>
          )}
        </DocumentoModal>
      )}
    </>
  );
}
