export function ok(data, meta) {
  return meta ? { data, meta } : { data };
}

export function listMeta({ page, limit, total }) {
  return { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) };
}

export function parseListQuery(query, { maxLimit = 100, defaultLimit = 10 } = {}) {
  const page = Math.max(1, parseInt(query.page ?? "1", 10) || 1);
  const limit = Math.min(maxLimit, Math.max(1, parseInt(query.limit ?? `${defaultLimit}`, 10) || defaultLimit));
  return { page, limit, skip: (page - 1) * limit };
}
