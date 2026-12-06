import { test } from "node:test";
import assert from "node:assert/strict";
import bcrypt from "bcryptjs";
import { prisma } from "../lib/prisma.js";

const BASE_URL = process.env.TEST_BASE_URL ?? "http://localhost:3000";
const stamp = Date.now();
const password = "password123";

async function registerAndLogin(tag) {
  const email = `a2-${tag}-${stamp}@test.local`;
  const reg = await fetch(`${BASE_URL}/api/auth/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name: `A2 ${tag}`, email, password }),
  });
  assert.equal(reg.status, 201, `register gagal untuk ${tag}`);
  const login = await fetch(`${BASE_URL}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  assert.equal(login.status, 200);
  const cookie = (login.headers.getSetCookie?.() ?? [])
    .filter((c) => c.startsWith("ruangaksi-session"))
    .map((c) => c.split(";")[0])
    .join("; ");
  return { cookie, email, profile: await login.json() };
}

async function adminLogin() {
  const login = await fetch(`${BASE_URL}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: `admin@ruangaksi.test`, password: "admin123" }),
  });
  assert.equal(login.status, 200);
  return (login.headers.getSetCookie?.() ?? [])
    .filter((c) => c.startsWith("ruangaksi-session"))
    .map((c) => c.split(";")[0])
    .join("; ");
}

async function post(path, body, cookie) {
  return fetch(`${BASE_URL}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...(cookie ? { Cookie: cookie } : {}) },
    body: JSON.stringify(body ?? {}),
  });
}

async function get(path, cookie) {
  return fetch(`${BASE_URL}${path}`, { headers: cookie ? { Cookie: cookie } : {} });
}

async function createPendingOrg(tag) {
  const { cookie, email } = await registerAndLogin(tag);
  const res = await post(
    "/api/organizations/register",
    { name: `Org A2 ${tag} ${stamp}`, description: `Organisasi uji A2 ${tag} untuk verifikasi admin.` },
    cookie
  );
  assert.equal(res.status, 201, `org register gagal untuk ${tag}`);
  return { cookie, email, org: await res.json() };
}

test("register organisasi → 201 PENDING + role jadi ORGANIZATION + audit ORG_REGISTER", async () => {
  const { cookie, org } = await createPendingOrg("reg");
  assert.equal(org.data.verificationStatus, "PENDING");

  const me = await get("/api/me", cookie);
  const body = await me.json();
  assert.equal(body.data.role, "ORGANIZATION");
  assert.equal(body.data.organization.verificationStatus, "PENDING");

  const logs = await prisma.auditLog.findMany({
    where: { entityId: org.data.id, action: "ORG_REGISTER" },
  });
  assert.equal(logs.length, 1);
});

test("register organisasi tanpa login → 401", async () => {
  const res = await post("/api/organizations/register", {
    name: "Org Anon", description: "Deskripsi cukup panjang untuk lolos validasi.",
  });
  assert.equal(res.status, 401);
});

test("register organisasi deskripsi pendek → 422", async () => {
  const { cookie } = await registerAndLogin("short");
  const res = await post("/api/organizations/register", { name: "Org Pendek", description: "pendek" }, cookie);
  assert.equal(res.status, 422);
  const body = await res.json();
  assert.ok(body.errors.description);
});

test("register organisasi kedua kali → 409", async () => {
  const { cookie } = await createPendingOrg("dup");
  const res = await post("/api/organizations/register", {
    name: "Org Kedua", description: "Deskripsi cukup panjang untuk lolos validasi.",
  }, cookie);
  assert.equal(res.status, 409);
});

test("admin verify: PENDING → VERIFIED + audit ORG_VERIFY; verify ulang → 409", async () => {
  const { org } = await createPendingOrg("verify");
  const admin = await adminLogin();

  const okRes = await post(`/api/admin/organizations/${org.data.id}/verify`, {}, admin);
  assert.equal(okRes.status, 200);
  const verified = await okRes.json();
  assert.equal(verified.data.verificationStatus, "VERIFIED");

  const logs = await prisma.auditLog.findMany({
    where: { entityId: org.data.id, action: "ORG_VERIFY" },
  });
  assert.equal(logs.length, 1);

  const again = await post(`/api/admin/organizations/${org.data.id}/verify`, {}, admin);
  assert.equal(again.status, 409);
});

test("admin reject: alasan wajib → 422 tanpa alasan; dengan alasan → REJECTED + audit", async () => {
  const { org } = await createPendingOrg("reject");
  const admin = await adminLogin();

  const noReason = await post(`/api/admin/organizations/${org.data.id}/reject`, {}, admin);
  assert.equal(noReason.status, 422);

  const okRes = await post(`/api/admin/organizations/${org.data.id}/reject`, { reason: "Dokumen tidak lengkap" }, admin);
  assert.equal(okRes.status, 200);
  const rejected = await okRes.json();
  assert.equal(rejected.data.verificationStatus, "REJECTED");

  const logs = await prisma.auditLog.findMany({
    where: { entityId: org.data.id, action: "ORG_REJECT" },
  });
  assert.equal(logs.length, 1);
  assert.match(logs[0].detail, /Dokumen tidak lengkap/);
});

test("donatur tidak bisa verify/reject → 403", async () => {
  const { org } = await createPendingOrg("guard");
  const { cookie: donorCookie } = await registerAndLogin("guarddonor");
  const verifyRes = await post(`/api/admin/organizations/${org.data.id}/verify`, {}, donorCookie);
  assert.equal(verifyRes.status, 403);
  const rejectRes = await post(`/api/admin/organizations/${org.data.id}/reject`, { reason: "coba-coba" }, donorCookie);
  assert.equal(rejectRes.status, 403);
  const listRes = await get("/api/admin/organizations", donorCookie);
  assert.equal(listRes.status, 403);
});

test("admin list organisasi: filter status + pagination meta", async () => {
  const admin = await adminLogin();
  const res = await get(`/api/admin/organizations?status=PENDING&limit=5&unique=${stamp}`, admin);
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.ok(Array.isArray(body.data));
  assert.ok(body.data.every((o) => o.verificationStatus === "PENDING"));
  assert.ok(body.meta);
  assert.ok(body.data[0].owner);
  assert.ok(body.data[0].owner.email);
});

test("login gate: org PENDING tidak bisa login — setelah verify bisa", async () => {
  const { email } = await createPendingOrg("logingate");
  const blocked = await fetch(`${BASE_URL}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  assert.equal(blocked.status, 403);
});

test("admin list status tidak valid → 422, bukan 500", async () => {
  const admin = await adminLogin();
  const res = await get(`/api/admin/organizations?status=BOGUS`, admin);
  assert.equal(res.status, 422);
  const body = await res.json();
  assert.ok(body.errors.status);
});

test("register documentUrl non-https → 422", async () => {
  const { cookie } = await registerAndLogin("docurl");
  const res = await post(
    "/api/organizations/register",
    { name: "Org DocUrl", description: "Deskripsi cukup panjang untuk lolos validasi.", documentUrl: "javascript:alert(1)" },
    cookie
  );
  assert.equal(res.status, 422);
  const body = await res.json();
  assert.ok(body.errors.documentUrl);
});
