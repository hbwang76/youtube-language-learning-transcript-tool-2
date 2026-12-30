// Pricing: conventional and scannable — the tiers side by side under a
// monthly/yearly switch, the comparison table, then the billing questions.
// This site launches free first, so paid plans carry no buy control: each
// shows its price and what it adds, marked as coming soon while sign-in and
// payments are not connected (owner-accounts.md, free-first launch).
import { Faq, Plans, PlanCard, Section } from "@/components/Layout";
import { SiteFooter, SiteHeader } from "@/components/site/SiteChrome";
import { leadText } from "@/components/site/copy-links";
import { uiStringsFor } from "@/lib/ui-strings";
import type { PageContent, PageSection, Route, SiteConfig } from "@/lib/content";

type PricingPageProps = {
  content: PageContent;
  config: SiteConfig;
  route: Route;
  locale?: string;
};

type Ui = ReturnType<typeof uiStringsFor>;

// Each plan item's title splits into the card's name, its big price figure
// and its period; the item's body renders whole on the card below them.
const PLAN_CARDS: Record<string, { name: string; price: string; period?: string; terms?: string; billing?: "month" | "year"; featured?: boolean }> = {
  "Free – $0": { name: "Free", price: "$0" },
  "Pro – $2 for your first month, then $9/mo": { name: "Pro", price: "$2", period: "for your first month", terms: "then $9/mo", billing: "month", featured: true },
  "Pro yearly – $7.50/mo": { name: "Pro yearly", price: "$7.50", period: "/mo", billing: "year" },
  "Studio – $19/mo": { name: "Studio", price: "$19", period: "/mo", billing: "month" },
  "Studio yearly – $15/mo": { name: "Studio yearly", price: "$15", period: "/mo", billing: "year" },
  "100 AI Explanations – $9.99 once": { name: "100 AI Explanations", price: "$9.99", period: "once" },
};

function planCardFor(item: { title: string; body: string }, ui: Ui, freeCta: { label: string; href: string } | undefined) {
  const meta = PLAN_CARDS[item.title];
  const paid = meta ? meta.billing !== undefined || item.title.startsWith("100 AI") : false;
  return (
    <PlanCard
      key={item.title}
      name={meta?.name ?? item.title}
      price={meta?.price ?? ""}
      period={meta?.period}
      terms={meta?.terms}
      billing={meta?.billing}
      featured={meta?.featured}
    >
      <p className="ss-plan-note">{renderCopy(item.body)}</p>
      {paid ? <p className="ss-plan-soon">{ui.planComingSoon}</p> : null}
      {!paid && freeCta ? (
        <a className="ss-primary" href={freeCta.href}>{freeCta.label}</a>
      ) : null}
    </PlanCard>
  );
}

export default function PricingPage({ content, config }: PricingPageProps) {
  const ui = uiStringsFor(config.language ?? "en");
  const freeCta = content.ctas[0];
  return (
    <>
      <SiteHeader config={config} />
      <main id="main">
        <Section id="pricing" title={content.h1} level={1} lead={leadText(content.heroText)}>
          {freeCta ? (
            <div className="pricing-cta">
              <a className="ss-primary" href={freeCta.href}>{freeCta.label}</a>
            </div>
          ) : null}
        </Section>
        {content.sections.map((section: PageSection) => {
          if (section.id === "plans") {
            return (
              <Section key={section.id} id={section.id} title={section.title} lead={section.body}>
                <Plans periods={{ month: "Monthly billing", year: "Yearly billing", label: "Billing period" }} defaultPeriod="month">
                  {(section.items ?? []).map((item) => planCardFor(item, ui, freeCta))}
                </Plans>
              </Section>
            );
          }
          if (section.id === "comparison" && section.table) {
            const table = section.table;
            return (
              <Section key={section.id} id={section.id} title={section.title} lead={section.body}>
                <div className="ss-scroll">
                  <table className="ss-table">
                    {table.caption ? <caption className="ss-table-caption">{table.caption}</caption> : null}
                    <thead>
                      <tr>
                        {table.columns.map((column) => (
                          <th key={column} scope="col">{column}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {table.rows.map((row) => (
                        <tr key={row.cells[0]}>
                          {row.cells.map((cell, index) =>
                            index === 0 ? <th key={index} scope="row">{cell}</th> : <td key={index}>{cell}</td>,
                          )}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Section>
            );
          }
          if (section.id === "faq") {
            return (
              <Section key={section.id} id={section.id} title={section.title} lead={section.body}>
                <Faq items={(content.faq ?? []).map((entry) => ({ question: entry.question, answer: entry.answer }))} />
                <p>
                  Not sure what the tool itself does? <a href="/about-the-tool/">What this
                  site is, and who it is for</a> explains it before you pick a plan.
                </p>
              </Section>
            );
          }
          return (
            <Section key={section.id} id={section.id} title={section.title} lead={section.body} />
          );
        })}
      </main>
      <SiteFooter config={config} />
    </>
  );
}


function renderCopy(value: string) {
  const text = String(value ?? "");
  const chunks = text.split(/(\*\*[^*]+\*\*|\[[^\]]+\]\([^)\s]+\))/g);
  return chunks.map((chunk, index) => {
    const bold = /^\*\*([^*]+)\*\*$/.exec(chunk);
    if (bold) return <strong key={index}>{bold[1]}</strong>;
    const link = /^\[([^\]]+)\]\(([^)\s]+)\)$/.exec(chunk);
    if (!link) return chunk;
    const label = link[1];
    const href = link[2];
    if (href.startsWith("https://")) {
      return <a key={index} href={href} data-prose-link="" rel="nofollow noopener" target="_blank">{label}</a>;
    }
    return <a key={index} href={href} data-prose-link="">{label}</a>;
  });
}
