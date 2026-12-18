const LAST_ADMIN_ROUTE = "shellton:last-admin-route";
const LOCAL_ORIGIN = "https://shellton.internal";

/** Only existing admin screens can be restored, never an arbitrary saved URL. */
export function adminResumePath(value: string | null): string | null {
  if (!value || value.length > 2048) return null;
  try {
    const url = new URL(value, LOCAL_ORIGIN);
    if (
      url.origin !== LOCAL_ORIGIN ||
      ![
        "/admin/dashboard",
        "/admin/dashboard/recepcao",
        "/admin/dashboard/programacao",
      ].includes(url.pathname)
    )
      return null;
    return url.pathname + url.search;
  } catch {
    return null;
  }
}

export function isInstalledApp(): boolean {
  if (typeof window === "undefined") return false;
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    (window.navigator as Navigator & { standalone?: boolean }).standalone ===
      true
  );
}

export function rememberAdminRoute(path: string): void {
  const safe = adminResumePath(path);
  if (!safe) return;
  try {
    window.localStorage.setItem(LAST_ADMIN_ROUTE, safe);
  } catch {
    /* Storage may be disabled on this device. */
  }
}
export function savedAdminRoute(): string | null {
  try {
    return adminResumePath(window.localStorage.getItem(LAST_ADMIN_ROUTE));
  } catch {
    return null;
  }
}
export function clearAdminResume(): void {
  try {
    window.localStorage.removeItem(LAST_ADMIN_ROUTE);
  } catch {
    /* Sign-out must still work without storage. */
  }
}
export function appResumeDestination({
  installed,
  pathname,
  ready,
  authenticated,
  savedPath,
}: {
  installed: boolean;
  pathname: string;
  ready: boolean;
  authenticated: boolean;
  savedPath: string | null;
}): string | null {
  if (!installed || pathname !== "/" || !ready) return null;
  const safe = adminResumePath(savedPath);
  if (!safe) return null;
  return authenticated ? safe : "/admin/login?next=" + encodeURIComponent(safe);
}
