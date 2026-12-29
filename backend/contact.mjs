// POST /api/_site/contact — stores a contact message in D1 (backend contract:
// shipsite_contact_messages, 5 per hour per ip, 429 rate_limited).
import { json, getJsonBody, clientIp, rateLimit } from "./db.mjs";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function handleContact(request, env) {
  if (!env.DB) return json({ error: "contact_unavailable" }, 503);
  const body = await getJsonBody(request);
  if (!body) return json({ error: "invalid_request" }, 400);
  const message = typeof body.message === "string" ? body.message.trim() : "";
  const email = typeof body.email === "string" ? body.email.trim() : "";
  if (!message || message.length > 5000) return json({ error: "invalid_message" }, 400);
  if (email && (email.length > 320 || !EMAIL_RE.test(email))) return json({ error: "invalid_email" }, 400);
  const limit = await rateLimit(env.DB, `contact:${clientIp(request)}`, 60 * 60 * 1000, 5);
  if (!limit.allowed) return json({ error: "rate_limited" }, 429);
  await env.DB.prepare("INSERT INTO shipsite_contact_messages (message, email, created_at) VALUES (?, ?, ?)")
    .bind(message.slice(0, 5000), email ? email.slice(0, 320) : null, new Date().toISOString()).run();
  return json({ ok: true });
}
