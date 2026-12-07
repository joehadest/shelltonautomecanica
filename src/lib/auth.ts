"use client";

import { useSyncExternalStore } from "react";
import { createClient } from "@/lib/supabase/client";
import { clearAdminResume } from "@/lib/pwa-navigation";

const supabase = createClient();

const initialAuth = { isAuthenticated: false, isReady: false };
let auth = initialAuth;
let revision = 0;
let initialized = false;
const listeners = new Set<() => void>();

function emit() {
  for (const l of listeners) l();
}

function init() {
  if (initialized || typeof window === "undefined") return;
  initialized = true;

  const request = revision;
  supabase.auth
    .getSession()
    .then(({ data: { session } }) => {
      if (request !== revision) return;
      auth = { isAuthenticated: !!session, isReady: true };
      emit();
    })
    .catch(() => {
      if (request !== revision) return;
      auth = { isAuthenticated: false, isReady: true };
      emit();
    });

  supabase.auth.onAuthStateChange((_event, session) => {
    revision++;
    auth = { isAuthenticated: !!session, isReady: true };
    emit();
  });
}

function subscribe(listener: () => void) {
  init();
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useAuth() {
  return useSyncExternalStore(
    subscribe,
    () => auth,
    () => initialAuth,
  );
}

export async function signIn(
  email: string,
  password: string,
): Promise<{ ok: boolean; error?: string }> {
  const { error } = await supabase.auth.signInWithPassword({
    email: email.trim(),
    password,
  });
  if (error) {
    return { ok: false, error: "E-mail ou senha inválidos." };
  }
  return { ok: true };
}

export async function signOut() {
  clearAdminResume();
  await supabase.auth.signOut();
}
