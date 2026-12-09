// Helper bersama untuk suite Anggota B (campaigns.test.js, content.test.js).
// Bukan file *.test.js, jadi tidak dijalankan sendiri oleh `npm test`.
import assert from "node:assert/strict";

export const BASE_URL = process.env.TEST_BASE_URL ?? "http://localhost:3000";
export const stamp = `${Date.now()}${Math.floor(Math.random() * 1000)}`;

export async function http(method, path, { body, cookie } = {}) {
  const res = await fetch(`${BASE_URL}${path}`, {
    method,
    headers: {
      ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
      ...(cookie ? { Cookie: cookie } : {}),
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const json = await res.json().catch(() => ({}));
  return { status: res.status, body: json };
}

const sessionCookie = (res) =>
  (res.headers.getSetCookie?.() ?? [])
    .filter((c) => c.startsWith("ruangaksi-session"))
    .map((c) => c.split(";")[0])
    .join("; ");

export async function login(email, password) {
  const res = await fetch(`${BASE_URL}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  assert.equal(res.status, 200, `login ${email} gagal (${res.status})`);
  return sessionCookie(res);
}

let adminPromise;
export const adminCookie = () => (adminPromise ??= login("admin@ruangaksi.test", "admin123"));

// Donatur baru (register + login) → { cookie, email }
export async function newDonor(tag) {
  const email = `b-${tag}-${stamp}@test.local`;
  const password = "password123";
  const reg = await http("POST", "/api/auth/register", { body: { name: `B ${tag}`, email, password } });
  assert.equal(reg.status, 201, `register ${tag} gagal`);
  return { cookie: await login(email, password), email };
}

// Organisasi baru. verified=true → admin memverifikasi (cookie lama tetap valid
// karena requireAuth memuat ulang status organisasi di tiap request).
export async function newOrg(tag, { verified = true } = {}) {
  const { cookie, email } = await newDonor(`org-${tag}`);
  const reg = await http("POST", "/api/organizations/register", {
    cookie,
    body: { name: `Org B ${tag} ${stamp}`, description: `Organisasi uji B ${tag} untuk pengujian kampanye.` },
  });
  assert.equal(reg.status, 201, `register organisasi ${tag} gagal`);
  const org = reg.body.data;
  if (verified) {
    const v = await http("POST", `/api/admin/organizations/${org.id}/verify`, { cookie: await adminCookie(), body: {} });
    assert.equal(v.status, 200);
  }
  return { cookie, email, org };
}

// Id isu seed yang PUBLISHED.
export async function seedIssueId(slug = "karhutla-2026") {
  const res = await http("GET", `/api/issues/${slug}`);
  assert.equal(res.status, 200, `isu seed ${slug} tidak ditemukan — jalankan npx prisma db seed`);
  return res.body.data.id;
}

export const daysFromNow = (d) => new Date(Date.now() + d * 86_400_000).toISOString();

export function campaignBody(issueId, over = {}) {
  return {
    issueId,
    title: `Kampanye Uji B ${stamp}`,
    description: "Kampanye uji untuk bantuan satwa terdampak; dana dipakai untuk pakan, perawatan, dan evakuasi satwa.",
    category: "WILDLIFE",
    targetAmount: 5_000_000,
    startAt: daysFromNow(-1),
    endAt: daysFromNow(30),
    ...over,
  };
}

// Buat draft sebagai organisasi → data kampanye
export async function newDraft(orgCookie, issueId, over = {}) {
  const res = await http("POST", "/api/campaigns", { cookie: orgCookie, body: campaignBody(issueId, over) });
  assert.equal(res.status, 201, `buat draft gagal: ${JSON.stringify(res.body)}`);
  return res.body.data;
}

// Bawa kampanye ke status tertentu lewat alur resmi.
export async function advance(campaignId, orgCookie, to) {
  const admin = await adminCookie();
  const steps = [
    ["SUBMITTED", orgCookie, "submit"],
    ["UNDER_REVIEW", admin, "review"],
    ["PUBLISHED", admin, "approve"],
  ];
  for (const [status, cookie, action] of steps) {
    const res = await http("POST", `/api/campaigns/${campaignId}/${action}`, { cookie, body: {} });
    assert.equal(res.status, 200, `${action} gagal: ${JSON.stringify(res.body)}`);
    if (status === to) return res.body.data;
  }
  throw new Error(`status tujuan tidak dikenal: ${to}`);
}
