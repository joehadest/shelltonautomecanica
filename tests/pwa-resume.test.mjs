import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { runInNewContext } from "node:vm";
import ts from "typescript";

function load(file, mocks = {}, globals = {}) {
  const source = readFileSync(new URL(file, import.meta.url), "utf8");
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      jsx: ts.JsxEmit.ReactJSX,
    },
  });
  const context = {
    exports: {},
    URL,
    console,
    ...globals,
    require: (name) => {
      if (!(name in mocks)) throw new Error("Unexpected import: " + name);
      return mocks[name];
    },
  };
  runInNewContext(outputText, context, { filename: file });
  return context.exports;
}
function environment({ installed = true, ios = false, blocked = false } = {}) {
  const storage = new Map();
  const window = {
    navigator: { standalone: ios },
    matchMedia: () => ({
      matches: installed,
      addEventListener() {},
      removeEventListener() {},
    }),
    localStorage: {
      getItem: (key) => {
        if (blocked) throw Error("Blocked");
        return storage.get(key) ?? null;
      },
      setItem: (key, value) => {
        if (blocked) throw Error("Blocked");
        storage.set(key, value);
      },
      removeItem: (key) => {
        if (blocked) throw Error("Blocked");
        storage.delete(key);
      },
    },
  };
  return {
    window,
    storage,
    navigation: load("../src/lib/pwa-navigation.ts", {}, { window }),
  };
}
const plain = (value) => JSON.parse(JSON.stringify(value));
const tick = () => new Promise((resolve) => setImmediate(resolve));

test("resume accepts only local admin screens and preserves section / vehicle links", () => {
  const { navigation: n } = environment();
  assert.equal(
    n.adminResumePath("/admin/dashboard?secao=fila"),
    "/admin/dashboard?secao=fila",
  );
  assert.equal(
    n.adminResumePath("/admin/dashboard/recepcao?veiculo=123#ignored"),
    "/admin/dashboard/recepcao?veiculo=123",
  );
  assert.equal(
    n.adminResumePath("/admin/dashboard/programacao?semana=2026-12-14"),
    "/admin/dashboard/programacao?semana=2026-12-14",
  );
  for (const unsafe of [
    null,
    "",
    "https://evil.test/admin/dashboard",
    "//evil.test/admin/dashboard",
    "/admin/login",
    "/admin/dashboard/unknown",
    "/admin/dashboard/../../fila",
    "/agendamento",
    "javascript:alert(1)",
  ]) {
    assert.equal(n.adminResumePath(unsafe), null, String(unsafe));
  }
});

test("Android and Apple standalone detection and unavailable storage", () => {
  assert.equal(environment().navigation.isInstalledApp(), true);
  assert.equal(
    environment({ installed: false, ios: true }).navigation.isInstalledApp(),
    true,
  );
  assert.equal(
    environment({ installed: false }).navigation.isInstalledApp(),
    false,
  );
  assert.equal(load("../src/lib/pwa-navigation.ts").isInstalledApp(), false);
  const { navigation: n } = environment({ blocked: true });
  assert.doesNotThrow(() => n.rememberAdminRoute("/admin/dashboard"));
  assert.doesNotThrow(() => n.clearAdminResume());
  assert.equal(n.savedAdminRoute(), null);
});

test("resume waits for auth, keeps public browser / deep links and handles expired sessions", () => {
  const { navigation: n } = environment();
  const base = {
    installed: true,
    pathname: "/",
    ready: true,
    authenticated: true,
    savedPath: "/admin/dashboard?secao=agenda",
  };
  assert.equal(n.appResumeDestination(base), base.savedPath);
  assert.equal(n.appResumeDestination({ ...base, ready: false }), null);
  assert.equal(n.appResumeDestination({ ...base, installed: false }), null);
  assert.equal(n.appResumeDestination({ ...base, pathname: "/fila" }), null);
  assert.equal(
    n.appResumeDestination({ ...base, pathname: "/admin/dashboard/recepcao" }),
    null,
  );
  assert.equal(n.appResumeDestination({ ...base, savedPath: null }), null);
  assert.equal(
    n.appResumeDestination({ ...base, authenticated: false }),
    "/admin/login?next=" + encodeURIComponent(base.savedPath),
  );
});

function resumeHarness({ installed = true, authenticated = true } = {}) {
  const { navigation, window } = environment({ installed });
  const auth = { isReady: false, isAuthenticated: authenticated };
  let pathname = "/";
  let search = "";
  const ref = { current: false };
  const effects = [];
  const redirects = [];
  let authReads = 0;
  const router = { replace: (path) => redirects.push(path) };
  const component = load(
    "../src/components/pwa-resume.tsx",
    {
      react: {
        useEffect: (effect) => effects.push(effect),
        useRef: () => ref,
        useSyncExternalStore: (_subscribe, snapshot) => snapshot(),
      },
      "react/jsx-runtime": { jsx: (type, props) => ({ type, props }) },
      "next/navigation": {
        usePathname: () => pathname,
        useSearchParams: () => new URLSearchParams(search),
        useRouter: () => router,
      },
      "@/lib/auth": {
        useAuth: () => {
          authReads++;
          return auth;
        },
      },
      "@/lib/pwa-navigation": navigation,
    },
    { window },
  );
  return {
    navigation,
    redirects,
    auth,
    reads: () => authReads,
    route: (path, query = "") => {
      pathname = path;
      search = query;
    },
    render() {
      const child = component.PwaResume();
      if (child) child.type();
      while (effects.length) effects.shift()();
    },
  };
}

test("installed app resumes once after session resolution and remembers later admin tabs", () => {
  const h = resumeHarness();
  h.navigation.rememberAdminRoute("/admin/dashboard?secao=fila");
  h.render();
  assert.equal(h.redirects.length, 0);
  h.auth.isReady = true;
  h.render();
  assert.deepEqual(h.redirects, ["/admin/dashboard?secao=fila"]);
  h.route("/admin/dashboard", "secao=documentos");
  h.render();
  assert.equal(
    h.navigation.savedAdminRoute(),
    "/admin/dashboard?secao=documentos",
  );
  h.route("/"); // Intentional return to the public site within this launch.
  h.render();
  assert.equal(h.redirects.length, 1);
  h.navigation.clearAdminResume();
  assert.equal(h.navigation.savedAdminRoute(), null);
});

test("clients without an admin visit stay on home; ordinary browser never starts resume auth", () => {
  const first = resumeHarness();
  first.auth.isReady = true;
  first.render();
  assert.equal(first.redirects.length, 0);
  const web = resumeHarness({ installed: false });
  web.navigation.rememberAdminRoute("/admin/dashboard");
  web.auth.isReady = true;
  web.render();
  assert.equal(web.reads(), 0);
  assert.equal(web.redirects.length, 0);
  const expired = resumeHarness({ authenticated: false });
  expired.navigation.rememberAdminRoute(
    "/admin/dashboard/recepcao?veiculo=123",
  );
  expired.auth.isReady = true;
  expired.render();
  assert.equal(
    expired.redirects[0],
    "/admin/login?next=" +
      encodeURIComponent("/admin/dashboard/recepcao?veiculo=123"),
  );
});

function authHarness() {
  let resolveSession, rejectSession, onChange;
  let clears = 0;
  const pending = new Promise((resolve, reject) => {
    resolveSession = resolve;
    rejectSession = reject;
  });
  const authModule = load(
    "../src/lib/auth.ts",
    {
      react: {
        useSyncExternalStore: (subscribe, snapshot) => {
          subscribe(() => {});
          return snapshot();
        },
      },
      "@/lib/supabase/client": {
        createClient: () => ({
          auth: {
            getSession: () => pending,
            onAuthStateChange: (callback) => {
              onChange = callback;
            },
            signOut: async () => onChange("SIGNED_OUT", null),
          },
        }),
      },
      "@/lib/pwa-navigation": {
        clearAdminResume: () => {
          clears++;
        },
      },
    },
    { window: {} },
  );
  return {
    module: authModule,
    resolveSession,
    rejectSession,
    change: (event, session) => onChange(event, session),
    clears: () => clears,
  };
}

test("slow session initialization stays pending until the actual Supabase result", async () => {
  const h = authHarness();
  assert.deepEqual(plain(h.module.useAuth()), {
    isAuthenticated: false,
    isReady: false,
  });
  await tick();
  assert.equal(h.module.useAuth().isReady, false);
  h.resolveSession({ data: { session: { user: { id: "admin" } } } });
  await tick();
  assert.deepEqual(plain(h.module.useAuth()), {
    isAuthenticated: true,
    isReady: true,
  });
  await h.module.signOut();
  assert.equal(h.clears(), 1);
  assert.equal(h.module.useAuth().isAuthenticated, false);
});

test("a stale initial session cannot undo sign-out; failed initialization releases the guard", async () => {
  const h = authHarness();
  h.module.useAuth();
  h.change("SIGNED_OUT", null);
  h.resolveSession({ data: { session: { user: { id: "old" } } } });
  await tick();
  assert.deepEqual(plain(h.module.useAuth()), {
    isAuthenticated: false,
    isReady: true,
  });
  const failed = authHarness();
  failed.module.useAuth();
  failed.rejectSession(Error("Unavailable"));
  await tick();
  assert.deepEqual(plain(failed.module.useAuth()), {
    isAuthenticated: false,
    isReady: true,
  });
});

test("stacked modals never leave body overflow locked when closed out of order", () => {
  const document = { body: { style: { overflow: "" } } };
  const modalLock = load("../src/lib/modal-lock.ts", {}, { document });

  const unlockA = modalLock.lockBodyScroll();
  assert.equal(document.body.style.overflow, "hidden");
  const unlockB = modalLock.lockBodyScroll();
  assert.equal(document.body.style.overflow, "hidden");

  // Fecha o primeiro modal antes do segundo (comum em confirmações / trocas de rota)
  unlockA();
  unlockA(); // idempotente
  assert.equal(document.body.style.overflow, "hidden");

  unlockB();
  assert.equal(document.body.style.overflow, "");

  let showCalls = 0;
  let closeCalls = 0;
  const dialog = {
    isConnected: true,
    open: false,
    showModal() {
      showCalls++;
      this.open = true;
    },
    close() {
      closeCalls++;
      this.open = false;
    },
  };
  modalLock.safeShowModal(dialog);
  modalLock.safeShowModal(dialog);
  assert.equal(showCalls, 1);
  modalLock.safeCloseDialog(dialog);
  modalLock.safeCloseDialog(dialog);
  assert.equal(closeCalls, 1);
});
