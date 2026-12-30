// The about page: what this site is and who it is for, read as an article in
// the site's own family — the same header, footer, type and section kit as
// the tool pages, with the two outputs as equal-width cards and the billing
// questions as the kit's FAQ. The copy renders whole, with the links it
// carries (to the tool, the home tool and pricing) kept live.
import { Cards, Closing, Faq, Section } from "@/components/Layout";
import { SiteFooter, SiteHeader } from "@/components/site/SiteChrome";
import { rawLinks, leadText } from "@/components/site/copy-links";
import { uiStringsFor } from "@/lib/ui-strings";
import type { PageContent, PageSection, Route, SiteConfig } from "@/lib/content";

type AboutPageProps = {
  content: PageContent;
  config: SiteConfig;
  route: Route;
  locale?: string;
};

function paragraphs(body: string): string[] {
  return body
    .split(/\n{2,}/)
    .map((part) => part.trim())
    .filter(Boolean);
}

export default function AboutTheToolPage({ content, config }: AboutPageProps) {
  const ui = uiStringsFor(config.language ?? "en");
  const primary = content.ctas.find((cta) => cta.primary);
  const secondary = content.ctas.filter((cta) => !cta.primary);

  return (
    <>
      <SiteHeader config={config} />
      <main id="main">
        <Section
          id="about-the-tool"
          title={content.h1}
          level={1}
          lead={leadText(content.heroText)}
        >
          {primary ? (
            <div className="pricing-cta">
              <a className="ss-primary" href={primary.href}>
                {primary.label}
              </a>
              {secondary.map((cta) => (
                <a key={cta.href} href={cta.href}>
                  {cta.label}
                </a>
              ))}
            </div>
          ) : null}
        </Section>

        {content.sections.map((section: PageSection) => {
          if (section.id === "two-outputs") {
            return (
              <Section
                key={section.id}
                id={section.id}
                title={section.title}
                lead={rawLinks(section.body)}
              >
                <Cards>
                  {(section.items ?? []).map((item) => (
                    <article key={item.title} className="ss-card">
                      <h3>{item.title}</h3>
                      <p>{rawLinks(item.body)}</p>
                    </article>
                  ))}
                </Cards>
                <p>
                  One outcome of the study sheet has its own page:{" "}
                  <a href="/youtube-subtitles-vocabulary-list/">
                    building a vocabulary list from a video's subtitles
                  </a>
                  , with the words chosen for a deck rather than the lines.
                </p>
              </Section>
            );
          }
          return (
            <Section key={section.id} id={section.id} title={section.title}>
              {paragraphs(section.body).map((text, index) => (
                <p key={index}>{rawLinks(text)}</p>
              ))}
            </Section>
          );
        })}

        <Section id="questions" title="Questions about the tool">
          <Faq
            items={(content.faq ?? []).map((entry) => ({
              question: entry.question,
              answer: rawLinks(entry.answer),
            }))}
          />
        </Section>

        <Closing
          id="back-to-the-tool"
          title={ui.closingHomeTitle}
          line={ui.closingHomeLine}
          action={
            <a className="ss-primary" href="/youtube-transcript-tool/">
              {ui.ctaFreeSheet}
            </a>
          }
        />
      </main>
      <SiteFooter config={config} />
    </>
  );
}
