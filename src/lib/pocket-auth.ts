type Session = { user: { id: string } } | null;
type AuthSource = {
  getSession: () => Promise<{ data: { session: Session }; error: unknown }>;
  onAuthStateChange: (callback: (event: string, session: Session) => void) => { data: { subscription: { unsubscribe: () => void } } };
};

export async function readPocketSession() {
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const response = await fetch("/api/session", { credentials: "same-origin", cache: "no-store", signal: AbortSignal.timeout(8000) });
      if (!response.ok) throw new Error("SESSION_UNAVAILABLE");
      const value: unknown = await response.json();
      if (!value || typeof value !== "object" || !("accountId" in value) || (value.accountId !== null && (typeof value.accountId !== "string" || !/^[0-9a-f-]{36}$/i.test(value.accountId)))) throw new Error("INVALID_SESSION");
      return { data: { session: value.accountId ? { user: { id: value.accountId } } : null }, error: null };
    } catch (error) {
      if (attempt === 1) throw error;
      await new Promise((resolve) => setTimeout(resolve, 250));
    }
  }
  throw new Error("SESSION_UNAVAILABLE");
}

// Keep this subscription outside the account-keyed UI. Defer storage/network
// work until Supabase's auth callback has released its initialization work.
export function startPocketAuth(source: AuthSource, onSession: (account: string | null) => void, onError: () => void, timeoutMs = 10000) {
  let disposed = false, version = 0;
  let pending: ReturnType<typeof setTimeout> | undefined;
  let watchdog: ReturnType<typeof setTimeout> | undefined;
  function apply(session: Session) {
    const ticket = ++version;
    clearTimeout(pending);
    clearTimeout(watchdog);
    pending = setTimeout(() => {
      if (!disposed && ticket === version) onSession(session?.user.id ?? null);
    }, 0);
  }
  function retry() {
    const ticket = ++version;
    clearTimeout(watchdog);
    watchdog = setTimeout(() => { if (!disposed && ticket === version) onError(); }, timeoutMs);
    void Promise.resolve().then(() => source.getSession()).then(({ data, error }) => {
      if (disposed || ticket !== version) return;
      if (error) throw error;
      apply(data.session);
    }).catch(() => {
      if (!disposed && ticket === version) { clearTimeout(watchdog); onError(); }
    });
  }
  const { data: { subscription } } = source.onAuthStateChange((event, session) => {
    if (!disposed && event !== "INITIAL_SESSION") apply(session);
  });
  if (version === 0) retry();
  return { retry, dispose() { disposed = true; clearTimeout(pending); clearTimeout(watchdog); subscription.unsubscribe(); } };
}
