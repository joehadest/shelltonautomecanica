"use client";

import { createContext, useContext, useState, type ReactNode } from "react";
import { Moon, Sun, Check } from "lucide-react";

export type AdminTheme = "light" | "dark";
const AdminThemeContext = createContext<{
  theme: AdminTheme;
  setTheme: (theme: AdminTheme) => void;
}>({ theme: "light", setTheme: () => {} });

export function AdminThemeProvider({
  initialTheme,
  children,
}: {
  initialTheme: AdminTheme;
  children: ReactNode;
}) {
  const [theme, updateTheme] = useState(initialTheme);
  function setTheme(next: AdminTheme) {
    updateTheme(next);
    document.cookie = `shellton-admin-theme=${next}; Path=/admin; Max-Age=31536000; SameSite=Lax${location.protocol === "https:" ? "; Secure" : ""}`;
  }
  return (
    <AdminThemeContext.Provider value={{ theme, setTheme }}>
      <div
        className="admin-shell min-h-full w-full min-w-0 max-w-full overflow-x-hidden"
        data-admin-theme={theme}
      >
        {children}
      </div>
    </AdminThemeContext.Provider>
  );
}

export function useAdminTheme() {
  return useContext(AdminThemeContext);
}

export function AdminThemeToggle() {
  const { theme, setTheme } = useAdminTheme();
  const label = theme === "light" ? "Ativar tema escuro" : "Ativar tema claro";
  return (
    <button
      type="button"
      className="admin-theme-toggle"
      onClick={() => setTheme(theme === "light" ? "dark" : "light")}
      aria-label={label}
      title={label}
    >
      {theme === "light" ? (
        <Moon size={18} strokeWidth={1.7} />
      ) : (
        <Sun size={19} strokeWidth={1.7} />
      )}
    </button>
  );
}

export function AdminThemeSettings() {
  const { theme, setTheme } = useAdminTheme();
  return (
    <section className="admin-appearance">
      <div>
        <h3>Aparência do painel</h3>
        <p>
          Escolha o tema mais confortável para você. A preferência fica salva
          neste navegador.
        </p>
      </div>
      <div
        role="group"
        aria-label="Tema do painel"
        className="admin-theme-options"
      >
        {(
          [
            { id: "light", label: "Claro", icon: Sun },
            { id: "dark", label: "Escuro", icon: Moon },
          ] as const
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            aria-pressed={theme === item.id}
            onClick={() => setTheme(item.id)}
          >
            <item.icon size={19} />
            <span>{item.label}</span>
            {theme === item.id && <Check size={16} />}
          </button>
        ))}
      </div>
    </section>
  );
}
