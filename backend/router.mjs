// The site's /api router (backend contract 001_init). The platform kit runs
// first in worker.mjs and serves sign-in when the broker is bound; the
// handlers here are the fallbacks the contract defines, plus every
// non-auth route.
import { json, clientIp, rateLimit, readSessionAccount, userRow } from "./db.mjs";
import { handleContact } from "./contact.mjs";
import { handleEvents } from "./events.mjs";
import { handlePayPlan } from "./plan.mjs";
import { handleExplain } from "./explain.mjs";
import { handleLibrary } from "./library.mjs";
import { handleCheckout, handleWebhook, handlePayGet } from "./pay.mjs";

const CLEAR_SESSION = "shipsite_session=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Lax";

async function handleAuthMe(request, env) {
  if (!env.DB) return json({ account_id: null, email: null, tier: "free", paid: false });
  const account = await readSessionAccount(request, env);
  if (!account) return json({ account_id: null, email: null, tier: "free", paid: false });
  const user = await userRow(env.DB, account.account_id);
  return json({ account_id: account.account_id, email: account.email, tier: user.tier, paid: user.tier !== "free" });
}

function handleLogout() {
  return new Response(JSON.stringify({ ok: true }), {
    status: 200,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store", "Set-Cookie": CLEAR_SESSION },
  });
}

export async function handleApi(request, env, ctx) {
  let path = "/";
  try { path = new URL(request.url).pathname.replace(/\/+$/, "") || "/"; } catch { return json({ error: "not_found" }, 404); }

  if (path === "/api/auth/config") {
    if (request.method !== "GET") return json({ error: "method_not_allowed" }, 405, { Allow: "GET" });
    return json({ provider: "google", enabled: true });
  }
  if (path === "/api/auth/google/start") {
    if (request.method !== "GET") return json({ error: "method_not_allowed" }, 405, { Allow: "GET" });
    if (env.DB) await rateLimit(env.DB, `authstart:${clientIp(request)}`, 60 * 1000, 10);
    return json({ error: "google_auth_not_connected" }, 503);
  }
  if (path === "/api/auth/google/callback") {
    if (request.method !== "GET") return json({ error: "method_not_allowed" }, 405, { Allow: "GET" });
    return json({ error: "google_auth_not_connected" }, 503);
  }
  if (path === "/api/auth/me") {
    if (request.method !== "GET") return json({ error: "method_not_allowed" }, 405, { Allow: "GET" });
    return handleAuthMe(request, env);
  }
  if (path === "/api/auth/logout") {
    if (request.method !== "POST" && request.method !== "GET") return json({ error: "method_not_allowed" }, 405, { Allow: "GET, POST" });
    return handleLogout();
  }
  if (path === "/api/pay/plan") {
    if (request.method !== "GET") return json({ error: "method_not_allowed" }, 405, { Allow: "GET" });
    return handlePayPlan(request, env);
  }
  if (path === "/api/ai/explain") return handleExplain(request, env, ctx);
  if (path === "/api/pay/checkout") {
    if (request.method === "POST") return handleCheckout(request, env);
    if (request.method === "GET") return handlePayGet(request, path);
    return json({ error: "method_not_allowed" }, 405, { Allow: "GET, POST" });
  }
  if (path === "/api/pay/webhook") return handleWebhook(request, env);
  if (path === "/api/pay/return" || path === "/api/pay/portal") {
    if (request.method !== "GET") return json({ error: "method_not_allowed" }, 405, { Allow: "GET" });
    return handlePayGet(request, path);
  }
  if (path === "/api/library") return handleLibrary(request, env);
  if (path === "/api/_site/contact") {
    if (request.method !== "POST") return json({ error: "method_not_allowed" }, 405, { Allow: "POST" });
    return handleContact(request, env);
  }
  if (path === "/api/_site/events") {
    if (request.method !== "POST") return json({ error: "method_not_allowed" }, 405, { Allow: "POST" });
    return handleEvents(request, env);
  }
  return json({ error: "not_found" }, 404);
}
