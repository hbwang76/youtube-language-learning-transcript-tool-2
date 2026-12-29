// POST /api/ai/explain — the cloud AI sentence explanation (paid feature).
// Order of gates follows the backend contract errors: 401 auth_required for
// anonymous visitors, 403 upgrade_required for free sessions, 503
// gemini_not_connected while the owner has not added GEMINI_API_KEY, 429
// quota_exceeded once the monthly allowance is spent.
import { json, getJsonBody, readSessionAccount, userRow, includedAiExplanations, usedAiExplanations, incrementAiExplanations, decrementPack, monthKey } from "./db.mjs";
import { recordTrialTask } from "./trial-task.mjs";

const GEMINI_MODEL = "gemini-2.0-flash";

function buildPrompt(sentence, context, targetLang) {
  return [
    "You help a language learner understand one sentence from a video transcript.",
    `Sentence: "${sentence}"`,
    context ? `Surrounding context from the video: "${context}"` : "",
    `The learner studies ${targetLang}. Reply with JSON only, no markdown:`,
    '{"explanation":"1-3 short sentences explaining meaning and grammar","examples":["two short usage examples"],"difficulty":"beginner|intermediate|advanced"}',
  ].filter(Boolean).join("\n");
}

function parseGemini(data) {
  const text = data?.candidates?.[0]?.content?.parts?.map((part) => part?.text || "").join("") || "";
  try {
    const parsed = JSON.parse(text);
    if (parsed && typeof parsed.explanation === "string" && parsed.explanation.trim()) return parsed;
  } catch { /* non-JSON answer counts as a bad upstream response */ }
  return null;
}

async function settleTrialTask(env, ctx, task) {
  try {
    const facts = {
      projectId: env.SHIPSITE_PROJECT_ID || "",
      jobId: task.jobId,
      completedAt: new Date().toISOString(),
      outcome: task.outcome,
      access: task.access,
      allowance: task.allowance,
      hit: task.hit,
      costMicros: task.costMicros ?? null,
      coveredFrom: null,
      production: env.SHIPSITE_ENVIRONMENT === "production",
      realVisitor: task.realVisitor,
      analyticsAllowed: env.SHIPSITE_ANALYTICS === "on",
    };
    const run = recordTrialTask(env.DB, facts);
    if (ctx && typeof ctx.waitUntil === "function") ctx.waitUntil(run.catch(() => undefined));
    else await run;
  } catch { /* trial accounting never breaks the visitor's answer */ }
}

export async function handleExplain(request, env, ctx) {
  if (request.method !== "POST") return json({ error: "method_not_allowed" }, 405, { Allow: "POST" });
  if (!env.DB) return json({ error: "service_unavailable" }, 503);
  const account = await readSessionAccount(request, env);
  if (!account) return json({ error: "auth_required" }, 401);
  const user = await userRow(env.DB, account.account_id);
  if (user.tier === "free" && user.pack_remaining <= 0) {
    return json({ error: "upgrade_required", detail: "ai_explanations_paid" }, 403);
  }
  if (!env.GEMINI_API_KEY) return json({ error: "gemini_not_connected" }, 503);
  const body = await getJsonBody(request);
  const sentence = typeof body?.sentence === "string" ? body.sentence.trim() : "";
  if (!sentence || sentence.length > 600) return json({ error: "invalid_sentence" }, 400);
  const context = typeof body?.context === "string" && body.context.trim() ? body.context.trim().slice(0, 800) : null;
  const targetLang = typeof body?.target_lang === "string" && body.target_lang.trim() ? body.target_lang.trim().slice(0, 40) : "English";

  const included = includedAiExplanations(user.tier);
  const used = await usedAiExplanations(env.DB, account.account_id);
  const monthlyLeft = Math.max(0, included - used);
  const usesPack = monthlyLeft <= 0;
  if (usesPack && user.pack_remaining <= 0) return json({ error: "quota_exceeded", detail: "monthly ai explanations used" }, 429);

  let data;
  try {
    const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-goog-api-key": String(env.GEMINI_API_KEY) },
      body: JSON.stringify({ contents: [{ parts: [{ text: buildPrompt(sentence, context, targetLang) }] }], generationConfig: { temperature: 0.3, responseMimeType: "application/json" } }),
      signal: AbortSignal.timeout(20000),
    });
    if (!response.ok) {
      await settleTrialTask(env, ctx, { jobId: `explain:${account.account_id}:${monthKey()}:${used + 1}`, outcome: "error", access: "paid", allowance: included || null, hit: false, realVisitor: true });
      return json({ error: "gemini_upstream_error" }, 502);
    }
    data = await response.json();
  } catch {
    await settleTrialTask(env, ctx, { jobId: `explain:${account.account_id}:${monthKey()}:${used + 1}`, outcome: "error", access: "paid", allowance: included || null, hit: false, realVisitor: true });
    return json({ error: "gemini_unreachable" }, 502);
  }
  const parsed = parseGemini(data);
  if (!parsed) {
    await settleTrialTask(env, ctx, { jobId: `explain:${account.account_id}:${monthKey()}:${used + 1}`, outcome: "error", access: "paid", allowance: included || null, hit: false, realVisitor: true });
    return json({ error: "gemini_bad_response" }, 502);
  }

  if (usesPack) await decrementPack(env.DB, account.account_id);
  else await incrementAiExplanations(env.DB, account.account_id);
  const remaining = usesPack ? Math.max(0, user.pack_remaining - 1) : monthlyLeft - 1;
  const difficulty = ["beginner", "intermediate", "advanced"].includes(parsed.difficulty) ? parsed.difficulty : "intermediate";
  const examples = Array.isArray(parsed.examples) ? parsed.examples.slice(0, 3).map((s) => String(s).slice(0, 300)) : [];
  await settleTrialTask(env, ctx, { jobId: `explain:${account.account_id}:${monthKey()}:${used + 1}`, outcome: "ok", access: "paid", allowance: included || null, hit: false, realVisitor: true });
  return json({
    explanation: String(parsed.explanation).slice(0, 2000),
    examples,
    difficulty,
    remaining,
  });
}
