"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { toast } from "sonner";
import Image from "next/image";
import {
  Loader2,
  Lock,
  ArrowLeft,
  ShieldCheck,
  ArrowUpRight,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Logo } from "@/components/logo";
import { AdminThemeToggle } from "@/components/admin/admin-theme";
import { safeAdminReturnPath } from "@/lib/recepcao/utils";
import { signIn, useAuth } from "@/lib/auth";

export default function AdminLoginPage() {
  const router = useRouter();
  const { isAuthenticated } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (isAuthenticated)
      router.replace(
        safeAdminReturnPath(
          new URLSearchParams(window.location.search).get("next"),
        ),
      );
  }, [isAuthenticated, router]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    const res = await signIn(email, password);
    setLoading(false);
    if (res.ok) {
      toast.success("Bem-vindo de volta!");
      router.replace(
        safeAdminReturnPath(
          new URLSearchParams(window.location.search).get("next"),
        ),
      );
    } else {
      toast.error(res.error ?? "Falha no login.");
    }
  }

  return (
    <div className="admin-login admin-login-layout">
      <section className="admin-login-story">
        <Link href="/" className="admin-login-brand">
          <Logo withText={false} />
          <span>
            SHELLTON<small>AUTO MECÂNICA</small>
          </span>
        </Link>
        <div className="admin-login-story-copy">
          <span className="overview-kicker">SHELLTON WORKSPACE</span>
          <h1>
            Precisão na oficina.
            <br />
            Clareza na gestão<span>.</span>
          </h1>
          <p>
            Seu dia a dia organizado, do primeiro contato à entrega do veículo.
          </p>
        </div>
        <div className="admin-login-visual">
          <Image
            src="/shellton-brake-3d.webp"
            alt="Conjunto de freio automotivo em 3D"
            width={500}
            height={500}
            loading="eager"
          />
        </div>
        <div className="admin-login-story-footer">
          <span>COMPROMISSO COM CADA DETALHE.</span>
          <span>EST. SHELLTON</span>
        </div>
      </section>
      <section className="admin-login-access">
        <div className="admin-login-top-actions">
          <Link href="/" className="admin-login-back">
            <ArrowLeft size={15} /> Voltar ao site
          </Link>
          <AdminThemeToggle />
        </div>
        <div className="admin-login-form">
          <span className="admin-login-lock">
            <Lock size={22} strokeWidth={1.5} />
          </span>
          <p className="admin-eyebrow">BEM-VINDO AO SEU WORKSPACE</p>
          <h2>Bom ter você de volta.</h2>
          <p>Entre para acompanhar o dia a dia da oficina.</p>
          <form onSubmit={handleSubmit} className="space-y-5">
            <div className="space-y-2">
              <Label htmlFor="email">E-mail</Label>
              <Input
                id="email"
                type="email"
                placeholder="Seu e-mail de acesso"
                required
                autoComplete="username"
                inputMode="email"
                autoCapitalize="none"
                spellCheck={false}
                enterKeyHint="next"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="password">Senha</Label>
              <Input
                id="password"
                type="password"
                placeholder="Digite sua senha"
                required
                autoComplete="current-password"
                enterKeyHint="go"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
              />
            </div>
            <Button type="submit" disabled={loading}>
              {loading ? (
                <Loader2 className="animate-spin" />
              ) : (
                <ShieldCheck size={17} />
              )}{" "}
              {loading ? "Entrando..." : "Acessar painel"}
              {!loading && <ArrowUpRight size={16} />}
            </Button>
          </form>
          <div className="admin-login-assurance">
            <ShieldCheck size={16} />
            <p>
              Área exclusiva para a equipe autorizada
              <br />
              da Shellton Auto Mecânica.
            </p>
          </div>
        </div>
        <footer>
          Shellton Auto Mecânica <span>Gestão com mais controle.</span>
        </footer>
      </section>
    </div>
  );
}
