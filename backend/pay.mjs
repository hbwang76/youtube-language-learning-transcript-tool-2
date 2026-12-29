// Payments (backend contract): POST /api/pay/checkout, POST /api/pay/webhook,
// GET /api/pay/checkout | /api/pay/return | /api/pay/portal, plus the shared
// fulfillment used by the platform relay (lib/shipsite-relay.mjs).
//
// The site launches free first: sales are closed, the owner has added no
// payment keys, and checkout answers 503 payments_not_connected. The Stripe
// branch below stays wired so the same route turns on with the live keys.
import { json, getJsonBody, readSessionAccount, upsertUser } from "./db.mjs";

export const PAID_TIERS = ["pro", "studio"];
const PERIODS = ["monthly", "yearly"];

async function verifyStripeSignature(header, rawBody, secret, nowSec = Math.floor(Date.now() / 1000)) {
  if (typeof header !== "string" || !header || String(secret).length < 32) return false;
  const fields = header.split(",").map((part) => part.trim());
  const timestamps = fields.filter((part) => /^t=\d+$/.test(part)).map((part) => Number(part.slice(2)));
  if (timestamps.length !== 1 || Math.abs(nowSec - timestamps[0]) > 300) return false;
  const expected = await crypto.subtle.importKey("raw", new TextEncoder().encode(String(secret)), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const payload = new TextEncoder().encode(`${timestamps[0]}.${rawBody}`);
  for (const field of fields.filter((part) => /^v1=[a-f0-9]{64}$/i.test(part))) {
    const given = Uint8Array.from(field.slice(3).match(/../g), (pair) => parseInt(pair, 16));
    const mac = new Uint8Array(await crypto.subtle.sign("HMAC", expected, payload));
    if (mac.length === given.length && mac.every((b, i) => b === given[i])) return true;
  }
  return false;
}

export async function handleCheckout(request, env) {
  if (!env.DB) return json({ error: "payments_unavailable" }, 503);
  const account = await readSessionAccount(request, env);
  if (!account) return json({ error: "auth_required" }, 401);
  const body = (await getJsonBody(request)) || {};
  const params = new URL(request.url).searchParams;
  const tier = String(body.tier || params.get("plan") || "").trim();
  const period = String(body.period || params.get("period") || "monthly").trim();
  if (!PAID_TIERS.includes(tier) || !PERIODS.includes(period)) return json({ error: "invalid_plan" }, 400);
  const secret = String(env.PAYMENT_SECRET_KEY || "");
  if (!/^sk_(live|test)_/.test(secret)) return json({ error: "payments_not_connected" }, 503);
  const priceId = String(env[`PAYMENT_PRICE_${tier.toUpperCase()}_${period.toUpperCase()}`] || "");
  if (!priceId) return json({ error: "payments_not_connected" }, 503);
  const origin = new URL(request.url).origin;
  const form = new URLSearchParams({
    mode: "subscription",
    "line_items[0][price]": priceId,
    "line_items[0][quantity]": "1",
    client_reference_id: account.account_id,
    success_url: `${origin}/api/pay/return?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${origin}/pricing/`,
    "metadata[shipsite_project_id]": String(env.SHIPSITE_PROJECT_ID || ""),
    "metadata[shipsite_tier_id]": tier,
    "metadata[shipsite_period]": period,
  });
  let data;
  try {
    const response = await fetch("https://api.stripe.com/v1/checkout/sessions", {
      method: "POST",
      headers: { Authorization: `Bearer ${secret}`, "Content-Type": "application/x-www-form-urlencoded" },
      body: form,
      signal: AbortSignal.timeout(15000),
    });
    if (!response.ok) return json({ error: "payments_not_connected" }, 503);
    data = await response.json();
  } catch {
    return json({ error: "payments_not_connected" }, 503);
  }
  if (!data?.url || typeof data.id !== "string") return json({ error: "payments_not_connected" }, 503);
  await env.DB.prepare("INSERT INTO payments (payment_id, account_id, amount_usd, status, created_at) VALUES (?, ?, NULL, 'pending', ?) ON CONFLICT(payment_id) DO NOTHING")
    .bind(data.id, account.account_id, new Date().toISOString()).run();
  return json({ checkout_url: String(data.url) });
}

// Shared fulfillment for the signed webhook and the platform relay. Grants are
// idempotent by payment id and only trust provider-side facts, never payload
// claims about tier or buyer beyond this project's own metadata tags.
export async function fulfillEvent(event, env) {
  if (!env.DB || !event || typeof event !== "object") return false;
  const type = String(event.type || "");
  const object = event.data?.object;
  if ((type === "checkout.session.completed" || type === "checkout.session.async_payment_succeeded") && object) {
    const settled = object.payment_status === "paid" ||
      (object.payment_status === "no_payment_required" && object.mode === "subscription" && object.subscription);
    if (!settled) return true; // acknowledge; never grant an unsettled snapshot
    const tier = String(object.metadata?.shipsite_tier_id || "");
    const period = String(object.metadata?.shipsite_period || "monthly");
    const accountId = String(object.client_reference_id || object.metadata?.shipsite_account_id || "");
    if (!PAID_TIERS.includes(tier) || !accountId) return true;
    await upsertUser(env.DB, accountId, null);
    await env.DB.prepare("UPDATE users SET tier=? WHERE account_id=?").bind(tier, accountId).run();
    await env.DB.prepare("INSERT INTO subscriptions (account_id, tier, billing_period, renews_at) VALUES (?, ?, ?, NULL) " +
      "ON CONFLICT(account_id) DO UPDATE SET tier = excluded.tier, billing_period = excluded.billing_period")
      .bind(accountId, tier, period).run();
    await env.DB.prepare("INSERT INTO payments (payment_id, account_id, amount_usd, status, created_at) VALUES (?, ?, ?, 'paid', ?) " +
      "ON CONFLICT(payment_id) DO UPDATE SET status = 'paid', amount_usd = excluded.amount_usd")
      .bind(String(object.id || crypto.randomUUID()), accountId, typeof object.amount_total === "number" ? object.amount_total / 100 : null, new Date().toISOString()).run();
    return true;
  }
  if (type === "charge.refunded" && object?.payment_intent) {
    await env.DB.prepare("UPDATE payments SET status='refunded' WHERE payment_id=?").bind(String(object.payment_intent)).run();
    return true;
  }
  return true; // unrelated notifications: acknowledge without side effects
}

async function dedupe(db, eventId, type) {
  if (!db || typeof eventId !== "string" || !eventId) return false;
  await db.prepare("CREATE TABLE IF NOT EXISTS shipsite_relay_events (event_id TEXT PRIMARY KEY, event_type TEXT NOT NULL, processed_at_ms INTEGER NOT NULL)").run();
  const seen = await db.prepare("SELECT event_id FROM shipsite_relay_events WHERE event_id=?").bind(eventId).first();
  if (seen) return true;
  await db.prepare("INSERT OR IGNORE INTO shipsite_relay_events (event_id, event_type, processed_at_ms) VALUES (?, ?, ?)")
    .bind(eventId, String(type || "").slice(0, 120), Date.now()).run();
  return false;
}

export async function handleWebhook(request, env) {
  if (request.method !== "POST") return json({ error: "method_not_allowed" }, 405, { Allow: "POST" });
  const secret = String(env.PAYMENT_WEBHOOK_SECRET || "");
  if (secret.length < 32) return json({ error: "bad_signature" }, 400);
  const raw = await request.text();
  if (!(await verifyStripeSignature(request.headers.get("stripe-signature"), raw, secret))) {
    return json({ error: "bad_signature" }, 400);
  }
  let event;
  try { event = JSON.parse(raw); } catch { return json({ error: "bad_signature" }, 400); }
  if (!event || typeof event !== "object") return json({ ok: true });
  const duplicate = await dedupe(env.DB, event.id, event.type).catch(() => true);
  if (duplicate) return json({ ok: true, duplicate: true });
  const applied = await fulfillEvent(event, env).catch(() => false);
  return json({ ok: true, applied: applied === true });
}

// GET variants. Return is the browser's landing spot after a hosted checkout;
// without an order to process it lands on the pricing page as a plain redirect.
export function handlePayGet(request, path) {
  if (path === "/api/pay/return") {
    return new Response(null, { status: 302, headers: { Location: "/pricing/?billing=return", "Cache-Control": "no-store" } });
  }
  return json({ error: "payments_not_connected" }, 503);
}
