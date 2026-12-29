// GET /api/pay/plan — the visitor's current tier and usage (backend contract).
// Anonymous visitors are on the free tier with zero included cloud
// explanations; the paid numbers exist only once a session grants them.
import { json, readSessionAccount, userRow, includedAiExplanations, usedAiExplanations } from "./db.mjs";

const ANON = () => ({ tier: "free", paid: false, ai_explanations: { included: 0, used: 0 }, pack_remaining: null, resets: "monthly" });

export async function handlePayPlan(request, env) {
  if (!env.DB) return json(ANON());
  const account = await readSessionAccount(request, env);
  if (!account) return json(ANON());
  const user = await userRow(env.DB, account.account_id);
  const tier = user.tier;
  const used = await usedAiExplanations(env.DB, account.account_id);
  return json({
    tier,
    paid: tier !== "free",
    ai_explanations: { included: includedAiExplanations(tier), used },
    pack_remaining: user.pack_remaining > 0 ? user.pack_remaining : null,
    resets: "monthly",
  });
}
