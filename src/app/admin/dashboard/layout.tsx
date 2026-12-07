"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { toast } from "sonner";
import { LogOut, ExternalLink, Loader2 } from "lucide-react";
import { Logo } from "@/components/logo";
import { Button } from "@/components/ui/button";
import { KeyboardDismiss } from "@/components/ui/keyboard-dismiss";
import { AdminSectionSearch } from "@/components/admin/admin-section-search";
import { AdminThemeToggle } from "@/components/admin/admin-theme";
import { NotificationsBell } from "@/components/admin/notifications-bell";
import { signOut, useAuth } from "@/lib/auth";

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();
  const { isAuthenticated, isReady } = useAuth();

  useEffect(() => {
    if (isReady && !isAuthenticated)
      router.replace(
        "/admin/login?next=" +
          encodeURIComponent(window.location.pathname + window.location.search),
      );
  }, [isAuthenticated, isReady, router]);

  if (!isReady || !isAuthenticated) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Loader2 className="size-6 animate-spin text-primary" />
      </div>
    );
  }

  async function handleLogout() {
    await signOut();
    toast.success("Sessão encerrada.");
    router.replace("/admin/login");
  }

  return (
    <div className="admin-dashboard flex min-h-0 min-w-0 max-w-full flex-col overflow-hidden [&_a]:cursor-pointer [&_button]:cursor-pointer [&_label:has(input[type=checkbox])]:cursor-pointer [&_select]:cursor-pointer">
      <header className="admin-topbar">
        <div className="admin-topbar-inner">
          <Link
            href="/admin/dashboard"
            className="admin-brand"
            aria-label="Shellton, início do painel"
          >
            <Logo withText={false} className="[&_img]:size-10" />
            <span>
              <strong>
                SHELLTON<span>®</span>
              </strong>
              <small>WORKSPACE</small>
            </span>
          </Link>
          <div className="admin-topbar-tools">
            <AdminSectionSearch />
            <div className="admin-topbar-actions">
              <KeyboardDismiss />
              <AdminThemeToggle />
              <NotificationsBell />
              <Link
                href="/"
                target="_blank"
                className="admin-site-link"
                aria-label="Ver site"
              >
                <ExternalLink size={16} />
                <span>Ver site</span>
              </Link>
              <span className="admin-topbar-divider" />
              <Button
                variant="ghost"
                size="icon"
                className="admin-logout"
                onClick={handleLogout}
                aria-label="Sair da conta"
                title="Sair da conta"
              >
                <LogOut size={17} />
              </Button>
              <div className="admin-avatar" aria-label="Conta administrativa">
                S
              </div>
            </div>
          </div>
        </div>
      </header>
      <main className="min-h-0 min-w-0 max-w-full flex-1 overflow-hidden">
        {children}
      </main>
    </div>
  );
}
