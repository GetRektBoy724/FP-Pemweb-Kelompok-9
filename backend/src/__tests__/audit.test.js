import { test } from "node:test";
import assert from "node:assert/strict";

const BASE_URL = process.env.TEST_BASE_URL ?? "http://localhost:3000";
const stamp = Date.now();

async function login(email, password) {
  const res = await fetch(`${BASE_URL}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  const cookie = (res.headers.getSetCookie?.() ?? [])
    .filter((c) => c.startsWith("ruangaksi-session"))
    .map((c) => c.split(";")[0])
    .join("; ");
  return { ok: res.ok, cookie };
}

async function get(path, cookie) {
  return fetch(`${BASE_URL}${path}`, { headers: cookie ? { Cookie: cookie } : {} });
}

test("GET /api/admin/audit tanpa login → 401", async () => {
  const res = await get("/api/admin/audit");
  assert.equal(res.status, 401);
});

test("GET /api/admin/audit sebagai donatur → 403", async () => {
  const { ok: loggedIn, cookie } = await login(`donatur1@ruangaksi.test`, "donatur123");
  assert.ok(loggedIn);
  const res = await get("/api/admin/audit", cookie);
  assert.equal(res.status, 403);
});

test("GET /api/admin/audit sebagai admin → 200 + { data, meta } + entri terbaru", async () => {
  const { ok: loggedIn, cookie } = await login(`admin@ruangaksi.test`, "admin123");
  assert.ok(loggedIn);
  const res = await get("/api/admin/audit", cookie);
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.ok(Array.isArray(body.data));
  assert.ok(body.meta);
  assert.ok(body.meta.total >= 1);
  assert.ok(body.data[0].actor);
  assert.ok(body.data[0].actor.email);
});

test("filter action=SEED → hanya entri SEED", async () => {
  const { cookie } = await login(`admin@ruangaksi.test`, "admin123");
  const res = await get(`/api/admin/audit?action=SEED&limit=50`, cookie);
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.ok(body.data.length >= 1);
  assert.ok(body.data.every((l) => l.action === "SEED"));
});

test("filter tanggal masa depan → kosong", async () => {
  const { cookie } = await login(`admin@ruangaksi.test`, "admin123");
  const future = new Date(Date.now() + 86400000).toISOString();
  const res = await get(`/api/admin/audit?dari=${encodeURIComponent(future)}`, cookie);
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.data.length, 0);
  assert.equal(body.meta.total, 0);
});

test("filter dari tidak valid → 422, bukan 500", async () => {
  const { cookie } = await login(`admin@ruangaksi.test`, "admin123");
  const res = await get(`/api/admin/audit?dari=bukan-tanggal`, cookie);
  assert.equal(res.status, 422);
  const body = await res.json();
  assert.ok(body.errors.dari);
});

test("pagination: limit=1 → meta.totalPages konsisten dengan total", async () => {
  const { cookie } = await login(`admin@ruangaksi.test`, "admin123");
  const res = await get(`/api/admin/audit?limit=1&page=2&unique=${stamp}`, cookie);
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.data.length, 1);
  assert.equal(body.meta.page, 2);
  assert.equal(body.meta.limit, 1);
  assert.ok(body.meta.totalPages >= body.meta.total);
  assert.ok(body.meta.total >= 2);
});
