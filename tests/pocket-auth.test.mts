import assert from "node:assert/strict";
import test from "node:test";
import { setTimeout as delay } from "node:timers/promises";
import { readPocketSession, startPocketAuth } from "../src/lib/pocket-auth.ts";

type Session = { user: { id: string } } | null;
const result = (id: string | null) => ({ data: { session: id ? { user: { id } } : null }, error: null });
function source(getSession: () => Promise<{ data: { session: Session }; error: unknown }>) {
  let callback: (event: string, session: Session) => void = () => {};
  let unsubscribed = false;
  return { getSession, onAuthStateChange(next: typeof callback) { callback = next; return { data: { subscription: { unsubscribe() { unsubscribed = true; } } } }; }, emit(event: string, session: Session) { callback(event, session); }, get unsubscribed() { return unsubscribed; } };
}

test("첫 인증 이벤트가 누락돼도 세션을 직접 확인해 초기 화면을 연다", async () => {
  const auth = source(async () => result("owner-a"));
  const seen: (string | null)[] = [];
  const controller = startPocketAuth(auth, (id) => seen.push(id), () => assert.fail("unexpected auth error"));
  try { await delay(15); assert.deepEqual(seen, ["owner-a"]); } finally { controller.dispose(); }
});

test("인증 콜백 밖에서 계정을 적용하고 늦은 초기 응답으로 로그아웃을 되돌리지 않는다", async () => {
  let resolve!: (value: ReturnType<typeof result>) => void;
  const auth = source(() => new Promise((done) => { resolve = done; }));
  const seen: (string | null)[] = [];
  const controller = startPocketAuth(auth, (id) => seen.push(id), () => assert.fail("unexpected auth error"));
  try {
    await delay(1);
    auth.emit("SIGNED_IN", { user: { id: "owner-a" } });
    assert.deepEqual(seen, []);
    auth.emit("SIGNED_OUT", null);
    await delay(10);
    resolve(result("owner-a"));
    await delay(10);
    assert.deepEqual(seen, [null]);
  } finally { controller.dispose(); }
});

test("세션 확인이 멈추면 오류로 종료하고 새로고침 없이 재시도한다", async () => {
  let errors = 0, calls = 0;
  const auth = source(() => ++calls === 1 ? new Promise(() => {}) : Promise.resolve(result("owner-b")));
  const seen: (string | null)[] = [];
  const controller = startPocketAuth(auth, (id) => seen.push(id), () => errors++, 15);
  try {
    await delay(25);
    assert.equal(errors, 1);
    assert.deepEqual(seen, []);
    controller.retry();
    await delay(10);
    assert.deepEqual(seen, ["owner-b"]);
  } finally { controller.dispose(); }
});

test("해제된 인증 초기화의 늦은 콜백은 다음 화면을 변경하지 않는다", async () => {
  const auth = source(async () => result("old-owner"));
  const seen: (string | null)[] = [];
  const controller = startPocketAuth(auth, (id) => seen.push(id), () => assert.fail("unexpected auth error"));
  controller.dispose();
  await delay(10);
  assert.equal(auth.unsubscribed, true);
  assert.deepEqual(seen, []);
});


test("재시도 후 늦게 끝난 이전 세션 확인은 최신 로그인 결과를 덮지 않는다", async () => {
  let first!: (value: ReturnType<typeof result>) => void;
  let calls = 0;
  const auth = source(() => ++calls === 1 ? new Promise((done) => { first = done; }) : Promise.resolve(result("new-owner")));
  const seen: (string | null)[] = [];
  const controller = startPocketAuth(auth, (id) => seen.push(id), () => {}, 15);
  try {
    await delay(25);
    controller.retry();
    first(result(null));
    await delay(15);
    assert.deepEqual(seen, ["new-owner"]);
  } finally { controller.dispose(); }
});


test("브라우저 초기 세션 이벤트가 늦어도 서버에서 확인한 계정으로 첫 화면을 연다", async () => {
  const original = globalThis.fetch;
  const owner = "b62b9f40-5b57-4de6-9def-8d2f04070313";
  globalThis.fetch = async (url, init) => {
    assert.equal(url,"/api/session"); assert.equal(init?.cache,"no-store"); assert.equal(init?.credentials,"same-origin");
    return Response.json({accountId:owner});
  };
  const auth = source(readPocketSession);
  const seen: (string|null)[]=[];
  const controller = startPocketAuth(auth,(id)=>seen.push(id),()=>assert.fail("unexpected auth error"));
  try {
    auth.emit("INITIAL_SESSION",null);
    const end = Date.now() + 2000;
    while (seen.length === 0 && Date.now() < end) await delay(5);
    assert.deepEqual(seen,[owner]);
    auth.emit("INITIAL_SESSION",null);
    await delay(10);
    assert.deepEqual(seen,[owner]);
    auth.emit("SIGNED_OUT",null);
    await delay(10);
    assert.deepEqual(seen,[owner,null]);
  } finally { controller.dispose(); globalThis.fetch=original; }
});

test("첫 세션 확인이 일시 실패하면 새로고침 없이 다시 확인한다", async () => {
  const original=globalThis.fetch; let calls=0;
  globalThis.fetch=async()=>++calls===1 ? Response.json({code:"SESSION_UNAVAILABLE"},{status:503}) : Response.json({accountId:null});
  try { assert.equal((await readPocketSession()).data.session,null); assert.equal(calls,2); }
  finally { globalThis.fetch=original; }
});

test("잘못된 세션 응답을 로그인 또는 로그아웃 성공으로 처리하지 않는다", async () => {
  const original=globalThis.fetch;
  globalThis.fetch=async()=>Response.json({unexpected:true});
  try { await assert.rejects(readPocketSession,/INVALID_SESSION/); }
  finally { globalThis.fetch=original; }
});
