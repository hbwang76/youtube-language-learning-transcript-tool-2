// GET/POST/DELETE /api/library — the saved-sentence library (paid feature).
import { json, getJsonBody, readSessionAccount, userRow } from "./db.mjs";

const ID_RE = /^[A-Za-z0-9_-]{1,64}$/;

export async function handleLibrary(request, env) {
  const method = request.method;
  if (!["GET", "POST", "DELETE"].includes(method)) return json({ error: "method_not_allowed" }, 405, { Allow: "GET, POST, DELETE" });
  if (!env.DB) return json({ error: "library_unavailable" }, 503);
  const account = await readSessionAccount(request, env);
  if (!account) return json({ error: "auth_required" }, 401);
  const user = await userRow(env.DB, account.account_id);
  if (user.tier === "free" && user.pack_remaining <= 0) return json({ error: "upgrade_required", detail: "library_paid" }, 403);

  if (method === "GET") {
    const { results } = await env.DB.prepare("SELECT id, sentence, explanation, saved_at FROM library_items WHERE account_id=? ORDER BY saved_at DESC LIMIT 200")
      .bind(account.account_id).all();
    return json({
      items: (results || []).map((row) => ({
        id: String(row.id),
        sentence: String(row.sentence),
        explanation: row.explanation == null ? null : String(row.explanation),
        saved_at: String(row.saved_at),
      })),
    });
  }
  if (method === "POST") {
    const body = await getJsonBody(request);
    const sentence = typeof body?.sentence === "string" ? body.sentence.trim().slice(0, 600) : "";
    if (!sentence) return json({ error: "invalid_sentence" }, 400);
    const explanation = typeof body?.explanation === "string" && body.explanation.trim() ? body.explanation.slice(0, 4000) : null;
    const id = typeof body?.id === "string" && ID_RE.test(body.id) ? body.id : crypto.randomUUID();
    await env.DB.prepare("INSERT INTO library_items (id, account_id, sentence, explanation, saved_at) VALUES (?, ?, ?, ?, ?) " +
      "ON CONFLICT(id) DO UPDATE SET sentence = excluded.sentence, explanation = excluded.explanation, saved_at = excluded.saved_at")
      .bind(id, account.account_id, sentence, explanation, new Date().toISOString()).run();
    return json({ ok: true, id });
  }
  // DELETE
  const id = new URL(request.url).searchParams.get("id") || "";
  if (!ID_RE.test(id)) return json({ error: "invalid_id" }, 400);
  await env.DB.prepare("DELETE FROM library_items WHERE id=? AND account_id=?").bind(id, account.account_id).run();
  return json({ ok: true });
}
