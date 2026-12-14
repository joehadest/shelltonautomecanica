"use client";

import { usePathname } from "next/navigation";

export default function Template({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const pathname = usePathname();

  // O painel /admin gerencia seu próprio layout fixo e animações internas.
  // Evitar wrapper com transform/overflow-x-clip impede bugs de hit-testing
  // em elementos fixos e Top Layer no iOS Safari Standalone (PWA).
  if (pathname?.startsWith("/admin")) {
    return <>{children}</>;
  }

  return (
    <div className="animate-page-in w-full min-w-0 overflow-x-clip">
      {children}
    </div>
  );
}
