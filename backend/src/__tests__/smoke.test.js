import { test } from "node:test";
import assert from "node:assert/strict";

// Smoke harness — dijalankan terhadap dev server yang sudah berjalan
// (BASE_URL default http://localhost:3000). Setiap domain menambah
// suite-nya sendiri di folder ini; gerbang (gate) lari `npm test`.
const BASE_URL = process.env.TEST_BASE_URL ?? "http://localhost:3000";

test("GET /api/health — server & database hidup", async () => {
  const res = await fetch(`${BASE_URL}/api/health`);
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.data.status, "ok");
  assert.equal(body.data.database, "connected");
});

test("GET /api/nonexistent — 404 dengan kontrak error", async () => {
  const res = await fetch(`${BASE_URL}/api/nonexistent`);
  assert.equal(res.status, 404);
  const body = await res.json();
  assert.ok(body.message);
});

test("rute kontrak terpasang dengan benar (stub merespons)", async () => {
  const stubs = [
    ["GET", "/api/auth"],
    ["POST", "/api/organizations/register"],
    ["GET", "/api/admin/organizations"],
    ["GET", "/api/issues"],
    ["GET", "/api/news"],
    ["GET", "/api/campaigns"],
    ["GET", "/api/donations"],
    ["GET", "/api/admin/donations"],
    ["GET", "/api/my-donations"],
    ["GET", "/api/dashboard/summary"],
    ["GET", "/api/admin/audit"],
  ];
  for (const [method, path] of stubs) {
    const res = await fetch(`${BASE_URL}${path}`, { method });
    assert.equal(res.status, 200, `${method} ${path} harus 200, dapat ${res.status}`);
    const body = await res.json();
    assert.ok(body.data, `${path} harus mengembalikan { data }`);
  }
});

test("sesi cookie terpasang — respons login/umum tidak error middleware", async () => {
  const res = await fetch(`${BASE_URL}/api/auth`);
  assert.equal(res.status, 200);
});
