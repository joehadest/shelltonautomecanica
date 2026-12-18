"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Search, ArrowUpRight, Droplets } from "lucide-react";
import { ADMIN_NAV } from "./admin-nav";
import { DocumentoModal } from "./documento-modal";
import { Input } from "@/components/ui/input";

const EXTRA_COMMANDS = [
  {
    id: "troca-oleo",
    label: "Trocas de óleo e lembretes",
    description: "Prazos vencidos, revisões programadas e alertas por km ou data.",
    href: "/admin/dashboard/recepcao?aba=lembretes",
    icon: Droplets,
  },
];

export function AdminSectionSearch() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const normalize = (text: string) =>
    text
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase();
  const navEntries = [
    ...ADMIN_NAV.map((item) => ({
      id: item.id,
      label: item.label,
      description: item.description,
      href:
        item.id === "recepcao"
          ? "/admin/dashboard/recepcao"
          : "/admin/dashboard?secao=" + item.id,
      icon: item.icon,
    })),
    ...EXTRA_COMMANDS,
  ];
  const items = navEntries.filter((item) =>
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
  function selectHref(href: string) {
    router.push(href);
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
              if (items[0]) selectHref(items[0].href);
            }}
          >
            <Input
              autoFocus
              data-autofocus
              aria-label="Buscar seção"
              placeholder="Recepção, troca de óleo, documentos, agenda..."
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </form>
          <div className="admin-command-list">
            {items.map((item) => (
              <button
                type="button"
                key={item.id}
                onClick={() => selectHref(item.href)}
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
