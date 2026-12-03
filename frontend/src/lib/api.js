// Helper Fetch API — sesi cookie dikirim otomatis (credentials),
// error API dilempar terstruktur: { status, message, errors }.
export async function api(path, { method = "GET", body } = {}) {
  const res = await fetch(`/api${path}`, {
    method,
    credentials: "include",
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(json.message ?? "Terjadi kesalahan");
    err.status = res.status;
    err.errors = json.errors;
    throw err;
  }
  return json;
}
