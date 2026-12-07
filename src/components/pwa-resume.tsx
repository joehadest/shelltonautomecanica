"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useAuth } from "@/lib/auth";
import {
  appResumeDestination,
  isInstalledApp,
  rememberAdminRoute,
  savedAdminRoute,
} from "@/lib/pwa-navigation";

function subscribeDisplayMode(listener: () => void) {
  const media = window.matchMedia("(display-mode: standalone)");
  media.addEventListener("change", listener);
  return () => media.removeEventListener("change", listener);
}

function InstalledAppResume() {
  const pathname = usePathname();
  const search = useSearchParams().toString();
  const router = useRouter();
  const { isAuthenticated, isReady } = useAuth();
  const startupHandled = useRef(false);

  useEffect(() => {
    if (!isReady) return;
    if (isAuthenticated)
      rememberAdminRoute(pathname + (search ? "?" + search : ""));
    // A later intentional visit to the public site must remain possible.
    if (startupHandled.current) return;
    startupHandled.current = true;
    const destination = appResumeDestination({
      installed: true,
      pathname,
      ready: isReady,
      authenticated: isAuthenticated,
      savedPath: savedAdminRoute(),
    });
    if (destination) router.replace(destination);
  }, [pathname, search, isReady, isAuthenticated, router]);
  return null;
}

export function PwaResume() {
  const installed = useSyncExternalStore(
    subscribeDisplayMode,
    isInstalledApp,
    () => false,
  );
  return installed ? <InstalledAppResume /> : null;
}
