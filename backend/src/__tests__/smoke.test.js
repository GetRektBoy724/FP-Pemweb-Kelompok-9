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

test("rute publik terpasang dan merespons { data }", async () => {
  const stubs = [
    "/api/issues",
    "/api/news",
    "/api/campaigns",
    "/api/donations",
    "/api/dashboard/summary",
    "/api/dashboard/trending",
  ];
  for (const path of stubs) {
    const res = await fetch(`${BASE_URL}${path}`);
    assert.equal(res.status, 200, `GET ${path} harus 200, dapat ${res.status}`);
    const body = await res.json();
    assert.ok(body.data, `${path} harus mengembalikan { data }`);
  }
});

test("rute admin terpasang dan terkunci sesi — 401 tanpa login", async () => {
  const adminPaths = [
    "/api/admin/organizations",
    "/api/admin/audit",
    "/api/admin/donations",
    "/api/my-donations",
  ];
  for (const path of adminPaths) {
    const res = await fetch(`${BASE_URL}${path}`);
    assert.equal(res.status, 401, `GET ${path} harus 401 tanpa sesi, dapat ${res.status}`);
  }
});

test("GET /api/me tanpa sesi — 401", async () => {
  const res = await fetch(`${BASE_URL}/api/me`);
  assert.equal(res.status, 401);
});
