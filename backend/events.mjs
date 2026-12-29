// POST /api/_site/events — the kit's first-party event sink. Accepts the
// single { name, path, props, sid } payload, also with an empty sid in
// aggregate mode. No identifiers beyond what the kit sends are stored; the
// row is exactly what recordTrialTask (backend/trial-task.mjs) reads back.
import { json, getJsonBody } from "./db.mjs";

const NAME_RE = /^[\w.:-]{1,120}$/;

export async function handleEvents(request, env) {
  if (!env.DB) return json({ ok: true }); // sink unavailable: never block the page
  const body = await getJsonBody(request, 16 * 1024);
  if (!body) return json({ error: "invalid_request" }, 400);
  const name = typeof body.name === "string" ? body.name : "";
  if (!NAME_RE.test(name)) return json({ error: "invalid_name" }, 400);
  const path = typeof body.path === "string" ? body.path.slice(0, 512) : "/";
  let props = body.props == null ? {} : body.props;
  if (typeof props === "string") {
    try { props = JSON.parse(props); } catch { props = { raw: props.slice(0, 512) }; }
  }
  if (!props || typeof props !== "object" || Array.isArray(props)) props = {};
  const sid = typeof body.sid === "string" ? body.sid.slice(0, 128) : "";
  let propsJson;
  try {
    propsJson = JSON.stringify(props).slice(0, 8192);
  } catch {
    propsJson = "{}";
  }
  await env.DB.prepare("INSERT INTO shipsite_events (id, name, path, props, occurred_at, sid) VALUES (?, ?, ?, ?, ?, ?)")
    .bind(crypto.randomUUID(), name, path, propsJson, new Date().toISOString(), sid).run();
  return json({ ok: true });
}
