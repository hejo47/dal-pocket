"use client";

import { createDemoData, isPocketData, normalizePocketData, todayInSeoul } from "./pocket.ts";
import { emptyFinance } from "./finance.ts";
import type { PocketData } from "./pocket.ts";
import { POCKET_ACCOUNT_HEADER } from "./pocket-api.ts";
import type { PocketPacket } from "./pocket-api.ts";

type StorageState = "local" | "connecting" | "syncing" | "synced" | "error" | "conflict";
type Snapshot = { accountVersion: number; data: PocketData; today: string; ready: boolean; storage: StorageState };
type SyncMeta = { revision: number | null; dirty: boolean };
const KEY = "dal-pocket-v1";
const META_KEY = "dal-pocket-sync-v1";
function createBlankData(today: string): PocketData {
  return { ...createDemoData(today), finance: emptyFinance(), expenses: [] };
}

const serverSnapshot: Snapshot = { accountVersion: 0, data: createBlankData("2000-01-01"), today: "2000-01-01", ready: false, storage: "local" };
let snapshot: Snapshot | undefined;
let account: string | null = null;
let accountVersion = 0;
let cloudEnabled = false;
let cloudRevision: number | null = null;
let pending: PocketData | null = null;
let flushing = false;
let refreshing = false;
let syncMeta: SyncMeta = { revision: null, dirty: false };
const listeners = new Set<() => void>();

export function getServerSnapshot() { return serverSnapshot; }

export function setPocketAccount(next: string | null) {
  if (account === next) return;
  account = next;
  accountVersion++;
  snapshot = undefined;
  pending = null;
  cloudEnabled = false;
  cloudRevision = null;
  flushing = false;
  refreshing = false;
  syncMeta = { revision: null, dirty: false };
  emit();
  if (next) void retryCloud();
}

export function getSnapshot(): Snapshot {
  if (snapshot) return snapshot;
  const today = todayInSeoul();
  let data = createBlankData(today);
  let cached = false;
  try {
    const stored = account ? window.localStorage.getItem(`${KEY}:${account}`) : null;
    if (stored) {
      const parsed: unknown = JSON.parse(stored);
      const normalized = normalizePocketData(parsed);
      if (normalized) {
        cached = true;
        data = normalized.isDemo ? { ...normalized, finance: emptyFinance(), expenses: [] } : normalized;
        syncMeta = { revision: null, dirty: !data.isDemo };
        const meta = JSON.parse(window.localStorage.getItem(`${META_KEY}:${account}`) ?? "null") as SyncMeta | null;
        if (meta && (meta.revision === null || Number.isSafeInteger(meta.revision) && meta.revision >= 0) && typeof meta.dirty === "boolean") syncMeta = meta;
      }
    }
  } catch { /* Keep the page usable when browser storage is unavailable. */ }
  snapshot = { accountVersion, data, today, ready: !account || cached, storage: account ? "connecting" : "local" };
  return snapshot;
}

function emit() { listeners.forEach((listener) => listener()); }

function setStorage(storage: StorageState) {
  const current = getSnapshot();
  snapshot = { ...current, storage, ready: current.ready || storage === "synced" || storage === "local" || storage === "conflict" };
  emit();
}

function persist() {
  if (!account) return true;
  try {
    window.localStorage.setItem(`${KEY}:${account}`, JSON.stringify(getSnapshot().data));
    window.localStorage.setItem(`${META_KEY}:${account}`, JSON.stringify(syncMeta));
    return true;
  } catch { return false; }
}

async function readCloud(owner: string) {
  const request = () => fetch("/api/pocket", { cache: "no-store", credentials: "same-origin", headers: { [POCKET_ACCOUNT_HEADER]: owner }, signal: AbortSignal.timeout(12000) });
  let response = await request();
  if (response.status === 401 || response.status === 503) {
    await new Promise((resolve) => setTimeout(resolve, 250));
    if (account !== owner) throw new Error("ACCOUNT_CHANGED");
    response = await request();
  }
  if (!response.ok) {
    const error = await response.json();
    if (error.code === "DATABASE_NOT_CONFIGURED") return null;
    throw new Error("DATABASE_UNAVAILABLE");
  }
  const packet: PocketPacket = await response.json();
  if (!Number.isSafeInteger(packet.revision) || packet.revision < 0 || packet.data !== null && (!isPocketData(packet.data) || packet.data.isDemo)) throw new Error("INVALID_SERVER_DATA");
  return packet;
}

async function flushCloud() {
  if (!account || !cloudEnabled || cloudRevision === null || flushing) return;
  const owner = account;
  const version = accountVersion;
  flushing = true;
  try {
    while (pending) {
      const target = pending;
      pending = null;
      setStorage("syncing");
      try {
        const response = await fetch("/api/pocket", { method: "PUT", credentials: "same-origin", headers: { "Content-Type": "application/json", [POCKET_ACCOUNT_HEADER]: owner }, body: JSON.stringify({ data: target, revision: cloudRevision }), signal: AbortSignal.timeout(15000) });
        if (version !== accountVersion) return;
        if (!response.ok) {
          pending ??= target;
          setStorage(response.status === 409 ? "conflict" : "error");
          return;
        }
        const packet: PocketPacket = await response.json();
        if (version !== accountVersion) return;
        if (packet.revision !== cloudRevision + 1) throw new Error("INVALID_SERVER_REVISION");
        cloudRevision = packet.revision;
        syncMeta = { revision: cloudRevision, dirty: pending !== null };
        persist();
      } catch {
        if (version !== accountVersion) return;
        pending ??= target;
        setStorage("error");
        return;
      }
    }
    setStorage("synced");
  } finally { if (version === accountVersion) flushing = false; }
}

export async function retryCloud(options: { silent?: boolean } = {}) {
  if (!account || flushing || refreshing) return;
  const owner = account;
  const version = accountVersion;
  refreshing = true;
  if (!options.silent) setStorage("connecting");
  try {
    const packet = await readCloud(owner);
    if (version !== accountVersion) return;
    if (!packet) { cloudEnabled = false; setStorage("local"); return; }
    if (flushing || cloudRevision !== null && packet.revision < cloudRevision) return;
    cloudEnabled = true;
    cloudRevision = packet.revision;
    const current = getSnapshot();
    if (packet.data && syncMeta.dirty && !current.data.isDemo && syncMeta.revision !== packet.revision) {
      setStorage("conflict");
      return;
    }
    if (packet.data && !syncMeta.dirty) {
      snapshot = { ...current, data: { ...packet.data, mode: current.data.mode }, storage: "synced", ready: true };
      syncMeta = { revision: packet.revision, dirty: false };
      persist();
      emit();
    } else if (!current.data.isDemo) {
      pending = current.data;
      await flushCloud();
    } else if (packet.data) {
      snapshot = { ...current, data: { ...packet.data, mode: current.data.mode }, storage: "synced", ready: true };
      syncMeta = { revision: packet.revision, dirty: false };
      persist();
      emit();
    } else { setStorage("synced"); }
  } catch { if (version === accountVersion) setStorage("error"); }
  finally { if (version === accountVersion) refreshing = false; }
}

export async function loadServerCopy() {
  if (!account || flushing) return;
  const owner = account;
  const version = accountVersion;
  try {
    const packet = await readCloud(owner);
    if (version !== accountVersion) return;
    if (!packet?.data) { setStorage("error"); return; }
    // Preserve the local copy before replacing it after an explicit user action.
    window.localStorage.setItem(`dal-pocket-local-backup:${owner}`, JSON.stringify(getSnapshot().data));
    pending = null;
    cloudEnabled = true;
    cloudRevision = packet.revision;
    syncMeta = { revision: packet.revision, dirty: false };
    snapshot = { ...getSnapshot(), data: packet.data, storage: "synced", ready: true };
    persist();
    emit();
  } catch { if (version === accountVersion) setStorage("error"); }
}

export function subscribe(listener: () => void) {
  listeners.add(listener);
  const onStorage = (event: StorageEvent) => {
    if (account && (event.key === `${META_KEY}:${account}` || event.key === null)) {
      if (flushing || pending) return;
      snapshot = undefined;
      getSnapshot();
      emit();
      void retryCloud();
    }
  };
  const onFocus = () => {
    const current = getSnapshot();
    const today = todayInSeoul();
    if (today !== current.today) { snapshot = { ...current, today }; emit(); }
    if (document.visibilityState === "visible" && account && current.storage !== "conflict") void retryCloud({ silent: true });
  };
  window.addEventListener("storage", onStorage);
  window.addEventListener("focus", onFocus);
  document.addEventListener("visibilitychange", onFocus);
  window.addEventListener("online", onFocus);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
    window.removeEventListener("focus", onFocus);
    document.removeEventListener("visibilitychange", onFocus);
    window.removeEventListener("online", onFocus);
  };
}

export function updatePocket(expectedVersion: number, updater: (current: PocketData) => PocketData, options: { sync?: boolean } = {}) {
  const shouldSync = options.sync !== false;
  if (expectedVersion !== accountVersion || (shouldSync && !account)) return false;
  const current = getSnapshot();
  const data = updater(current.data);
  if (!isPocketData(data)) throw new Error("저장할 내용을 확인해주세요.");
  snapshot = { ...current, data, today: todayInSeoul() };
  if (shouldSync) syncMeta = { ...syncMeta, dirty: !data.isDemo };
  const persisted = persist();
  emit();
  if (shouldSync && !data.isDemo && account && current.storage !== "conflict" && current.storage !== "error") {
    pending = data;
    void flushCloud();
  }
  return persisted;
}
