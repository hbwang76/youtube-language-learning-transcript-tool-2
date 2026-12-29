// Shared D1 helpers for the site's /api routes (backend contract 001_init).
// Sign-in sessions live in the platform kit's shipsite_sessions table; the
// helpers here only read them to resolve the signed-in account for metering.

export function json(body, status = 200, extra = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store", ...extra },
  });
}

export async function getJsonBody(request, maxBytes = 64 * 1024) {
  try {
    const raw = await request.text();
    if (new TextEncoder().encode(raw).length > maxBytes) return null;
    const body = JSON.parse(raw);
    return body && typeof body === "object" && !Array.isArray(body) ? body : null;
  } catch {
    return null;
  }
}

export function clientIp(request) {
  return String(request.headers.get("cf-connecting-ip") || "").slice(0, 64) || "unknown";
}

export async function sha256Hex(text) {
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)));
  return Array.from(digest, (n) => n.toString(16).padStart(2, "0")).join("");
}

export function monthKey(now = new Date()) {
  return now.toISOString().slice(0, 7);
}

// The kit (lib/shipsite-auth.mjs) sets the shipsite_session cookie; resolve it
// against its own table. Returns null for anonymous visitors.
export async function readSessionAccount(request, env) {
  if (!env.DB) return null;
  const cookie = String(request.headers.get("cookie") || "");
  const match = cookie.match(/(?:^|;\s*)shipsite_session=([A-Za-z0-9_-]{16,128})/);
  if (!match) return null;
  try {
    const tokenHash = await sha256Hex(match[1]);
    const row = await env.DB.prepare("SELECT user_sub, user_email, expires_at FROM shipsite_sessions WHERE token_hash=? LIMIT 1")
      .bind(tokenHash).first();
    if (!row || !row.user_sub) return null;
    const raw = row.expires_at;
    let ms = typeof raw === "number" ? raw : Date.parse(String(raw || ""));
    if (typeof raw === "number" && ms < 1e12) ms *= 1000;
    if (!Number.isFinite(ms) || ms <= Date.now()) return null;
    return { account_id: String(row.user_sub), email: row.user_email ? String(row.user_email) : null };
  } catch {
    return null;
  }
}

export async function upsertUser(db, accountId, email = null) {
  if (!db || !accountId) return;
  await db.prepare("INSERT INTO users (account_id, email, tier, pack_remaining, created_at) VALUES (?, ?, 'free', 0, ?) ON CONFLICT(account_id) DO NOTHING")
    .bind(String(accountId).slice(0, 255), email ? String(email).slice(0, 320) : null, new Date().toISOString()).run();
}

export async function userRow(db, accountId) {
  try {
    const row = await db.prepare("SELECT tier, pack_remaining FROM users WHERE account_id=? LIMIT 1").bind(String(accountId)).first();
    if (row) return { tier: String(row.tier || "free"), pack_remaining: Number(row.pack_remaining || 0) };
  } catch {
    // users table not applied yet: everyone is on the free tier.
  }
  return { tier: "free", pack_remaining: 0 };
}

// Free accounts have zero included cloud explanations: the AI explanation is a
// paid feature (owner decision 2026-12-29). Paid tiers' monthly quota follows
// the pricing contract (Pro 200/month, Studio 600/month).
export function includedAiExplanations(tier) {
  const included = { pro: 200, studio: 600 };
  return Object.prototype.hasOwnProperty.call(included, tier) ? included[tier] : 0;
}

export async function usedAiExplanations(db, accountId) {
  try {
    const row = await db.prepare("SELECT ai_explanations_used FROM usage_counters WHERE account_id=? AND period_start=? LIMIT 1")
      .bind(String(accountId), monthKey()).first();
    return Number(row?.ai_explanations_used || 0);
  } catch {
    return 0;
  }
}

export async function incrementAiExplanations(db, accountId) {
  const period = monthKey();
  await db.prepare(
    "INSERT INTO usage_counters (account_id, ai_explanations_used, period_start) VALUES (?, 1, ?) " +
    "ON CONFLICT(account_id) DO UPDATE SET " +
    "ai_explanations_used = CASE WHEN usage_counters.period_start = excluded.period_start THEN usage_counters.ai_explanations_used + 1 ELSE 1 END, " +
    "period_start = excluded.period_start",
  ).bind(String(accountId), period).run();
}

export async function decrementPack(db, accountId) {
  await db.prepare("UPDATE users SET pack_remaining = pack_remaining - 1 WHERE account_id=? AND pack_remaining > 0")
    .bind(String(accountId)).run();
}

// Soft sliding-window rate limit keyed by ip + route (contact: 5/hour/ip,
// auth start: 10/min/ip per the backend contract). Fail open on D1 errors so
// a database hiccup never locks a visitor out of reading routes.
export async function rateLimit(db, key, windowMs, max) {
  const now = Date.now();
  try {
    const row = await db.prepare("SELECT count, window_start_ms FROM shipsite_rate_limits WHERE key=? LIMIT 1").bind(key).first();
    if (!row || Number(row.window_start_ms) + windowMs <= now) {
      await db.prepare("INSERT INTO shipsite_rate_limits (key, count, window_start_ms) VALUES (?, 1, ?) " +
        "ON CONFLICT(key) DO UPDATE SET count = 1, window_start_ms = excluded.window_start_ms").bind(key, now).run();
      return { allowed: true, count: 1 };
    }
    const count = Number(row.count) + 1;
    await db.prepare("UPDATE shipsite_rate_limits SET count=? WHERE key=?").bind(count, key).run();
    return { allowed: count <= max, count };
  } catch {
    return { allowed: true, count: 0 };
  }
}
