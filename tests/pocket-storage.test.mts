import assert from "node:assert/strict";
import test from "node:test";
import { setTimeout as delay } from "node:timers/promises";
import { createDemoData } from "../src/lib/pocket.ts";
import { emptyFinance } from "../src/lib/finance.ts";
import { getSnapshot, retryCloud, setPocketAccount } from "../src/lib/pocket-storage.ts";

const record = () => ({ ...createDemoData("2026-11-30"), isDemo: false, expenses: [{ id: "saved", date: "2026-11-29", amount: 1234, memo: "기존 기록", category: "식비" }], finance: emptyFinance() });
async function until(done: () => boolean) { const end = Date.now() + 2000; while (!done() && Date.now() < end) await delay(5); assert.ok(done(), "initial load did not settle"); }
function browser() {
  const original = Object.getOwnPropertyDescriptor(globalThis, "window");
  const values = new Map<string, string>();
  Object.defineProperty(globalThis, "window", { configurable: true, value: { localStorage: { getItem: (key: string) => values.get(key) ?? null, setItem: (key: string, value: string) => values.set(key, value) } } });
  return () => { if (original) Object.defineProperty(globalThis, "window", original); else Reflect.deleteProperty(globalThis, "window"); };
}

test("첫 쿠키 반영 전 401은 재조회해 새로고침 없이 기록을 불러온다", async () => {
  const restore = browser(), fetch = globalThis.fetch;
  let calls = 0;
  globalThis.fetch = async () => ++calls === 1 ? Response.json({ code: "SESSION_REQUIRED" }, { status: 401 }) : Response.json({ data: record(), revision: 3 });
  try {
    setPocketAccount("fresh-owner");
    assert.equal(getSnapshot().ready, false);
    await until(() => getSnapshot().storage === "synced");
    assert.equal(calls, 2);
    assert.equal(getSnapshot().ready, true);
    assert.equal(getSnapshot().data.expenses[0].id, "saved");
  } finally { setPocketAccount(null); globalThis.fetch = fetch; restore(); }
});

test("첫 통신 실패 시 빈 기록을 편집하게 하지 않고 재조회로 복구한다", async () => {
  const restore = browser(), fetch = globalThis.fetch;
  globalThis.fetch = async () => { throw new Error("offline"); };
  try {
    setPocketAccount("failed-owner");
    await until(() => getSnapshot().storage === "error");
    assert.equal(getSnapshot().ready, false);
    globalThis.fetch = async () => Response.json({ data: record(), revision: 7 });
    await retryCloud();
    assert.equal(getSnapshot().ready, true);
    assert.equal(getSnapshot().storage, "synced");
    assert.equal(getSnapshot().data.expenses[0].amount, 1234);
  } finally { setPocketAccount(null); globalThis.fetch = fetch; restore(); }
});

test("계정 변경 후 늦게 도착한 이전 계정 응답을 표시하지 않는다", async () => {
  const restore = browser(), fetch = globalThis.fetch;
  let resolve!: (response: Response) => void;
  globalThis.fetch = () => new Promise((done) => { resolve = done; });
  try {
    setPocketAccount("old-owner");
    setPocketAccount(null);
    resolve(Response.json({ data: record(), revision: 1 }));
    await delay(10);
    assert.equal(getSnapshot().data.expenses.length, 0);
    assert.equal(getSnapshot().storage, "local");
  } finally { setPocketAccount(null); globalThis.fetch = fetch; restore(); }
});
