import { test } from "node:test";
import assert from "node:assert/strict";
import bcrypt from "bcryptjs";
import { prisma } from "../lib/prisma.js";

const BASE_URL = process.env.TEST_BASE_URL ?? "http://localhost:3000";
const stamp = Date.now();
const email = (tag) => `a1-${tag}-${stamp}@test.local`;

async function post(path, body, cookie) {
  return fetch(`${BASE_URL}${path}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(cookie ? { Cookie: cookie } : {}),
    },
    body: JSON.stringify(body ?? {}),
  });
}

async function get(path, cookie) {
  return fetch(`${BASE_URL}${path}`, {
    headers: cookie ? { Cookie: cookie } : {},
  });
}

function sessionCookie(res) {
  const cookies = res.headers.getSetCookie?.() ?? [];
  const session = cookies.filter((c) => c.startsWith("ruangaksi-session"));
  return session.length ? session.map((c) => c.split(";")[0]).join("; ") : null;
}

test("register donatur baru → 201 ACTIVE role DONOR", async () => {
  const res = await post("/api/auth/register", {
    name: "Donatur Test",
    email: email("reg"),
    password: "password123",
  });
  assert.equal(res.status, 201);
  const body = await res.json();
  assert.equal(body.data.role, "DONOR");
  assert.equal(body.data.status, "ACTIVE");
});

test("register email duplikat → 409", async () => {
  const mail = email("dup");
  const first = await post("/api/auth/register", {
    name: "Dup One", email: mail, password: "password123",
  });
  assert.equal(first.status, 201);
  const second = await post("/api/auth/register", {
    name: "Dup Two", email: mail, password: "password123",
  });
  assert.equal(second.status, 409);
});

test("register email kapital/whitespace dinormalisasi → 409 terhadap duplikat", async () => {
  const mail = email("norm");
  const first = await post("/api/auth/register", {
    name: "Norm One", email: mail, password: "password123",
  });
  assert.equal(first.status, 201);
  const variant = `  ${mail.toUpperCase()}  `;
  const second = await post("/api/auth/register", {
    name: "Norm Two", email: variant, password: "password123",
  });
  assert.equal(second.status, 409);
});

test("register invalid → 422 dengan errors per field", async () => {
  const res = await post("/api/auth/register", {
    name: "A", email: "bukan-email", password: "pendek",
  });
  assert.equal(res.status, 422);
  const body = await res.json();
  assert.ok(body.errors.name);
  assert.ok(body.errors.email);
  assert.ok(body.errors.password);
});

test("login benar → 200 + cookie sesi; /api/me berhasil dengan cookie", async () => {
  const mail = email("login");
  await post("/api/auth/register", { name: "Login Test", email: mail, password: "password123" });

  const login = await post("/api/auth/login", { email: mail, password: "password123" });
  assert.equal(login.status, 200);
  const cookie = sessionCookie(login);
  assert.ok(cookie, "set-cookie harus berisi sesi");

  const me = await get("/api/me", cookie);
  assert.equal(me.status, 200);
  const body = await me.json();
  assert.equal(body.data.email, mail);
  assert.equal(body.data.role, "DONOR");
});

test("login password salah → 401", async () => {
  const mail = email("wrongpw");
  await post("/api/auth/register", { name: "Wrong PW", email: mail, password: "password123" });
  const res = await post("/api/auth/login", { email: mail, password: "salah-sekali" });
  assert.equal(res.status, 401);
});

test("login akun PENDING → 403 dengan pesan jelas", async () => {
  const mail = email("pending");
  await prisma.user.create({
    data: {
      name: "Pending User",
      email: mail,
      passwordHash: bcrypt.hashSync("password123", 10),
      role: "DONOR",
      status: "PENDING",
    },
  });
  const res = await post("/api/auth/login", { email: mail, password: "password123" });
  assert.equal(res.status, 403);
  const body = await res.json();
  assert.match(body.message, /menunggu persetujuan/i);
});

test("login organisasi PENDING → 403 (login gate organisasi)", async () => {
  const mail = email("orgpending");
  const user = await prisma.user.create({
    data: {
      name: "Org Pending",
      email: mail,
      passwordHash: bcrypt.hashSync("password123", 10),
      role: "ORGANIZATION",
      status: "ACTIVE",
    },
  });
  await prisma.organization.create({
    data: {
      ownerId: user.id,
      name: `Org Pending ${stamp}`,
      description: "Organisasi uji login gate",
      verificationStatus: "PENDING",
    },
  });
  const res = await post("/api/auth/login", { email: mail, password: "password123" });
  assert.equal(res.status, 403);
  const body = await res.json();
  assert.match(body.message, /organisasi/i);
});

test("logout mengirim cookie kedaluwarsa → akses tanpa cookie 401", async () => {
  const mail = email("logout");
  await post("/api/auth/register", { name: "Logout Test", email: mail, password: "password123" });
  const login = await post("/api/auth/login", { email: mail, password: "password123" });
  const cookie = sessionCookie(login);

  const out = await post("/api/auth/logout", {}, cookie);
  assert.equal(out.status, 200);
  const cleared = (out.headers.getSetCookie?.() ?? [])
    .filter((c) => c.startsWith("ruangaksi-session"))
    .join(";");
  assert.match(cleared, /ruangaksi-session=;|Expires=Thu, 01 Jan 1970/i,
    "logout harus mengirim cookie kedaluwarsa");

  const me = await get("/api/me");
  assert.equal(me.status, 401);
});

test("/api/me tanpa sesi → 401", async () => {
  const res = await get("/api/me");
  assert.equal(res.status, 401);
});
