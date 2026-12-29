// The YouTube subtitles vocabulary list page: the same caption engine at its
// vocabulary preset — a downloadable word list with original sentences and
// timestamps — then the page's sections in the approved order, closing back
// at the tool.
import { Cards, Closing, Faq, HeroTool, Section } from "@/components/Layout";
import { SiteFooter, SiteHeader } from "@/components/site/SiteChrome";
import { rawLinks } from "@/components/site/copy-links";
import { uiStringsFor } from "@/lib/ui-strings";
import type { PageContent, PageSection, Route, SiteConfig } from "@/lib/content";
import VocabListTool from "./VocabListTool";

type VocabListPageProps = {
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

// Bold text and markdown links inside an approved copy string; raw <a href>
// tags are handled by rawLinks below.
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

function ItemCards({ items }: { items: NonNullable<PageSection["items"]> }) {
  return (
    <Cards>
      {items.map((item) => (
        <article key={item.title} className="ss-card">
          <h3>{item.title}</h3>
          <p>{renderCopy(item.body)}</p>
        </article>
      ))}
    </Cards>
  );
}

export default function YoutubeSubtitlesVocabularyListPage({
  content,
  config,
}: VocabListPageProps) {
  const ui = uiStringsFor(config.language ?? "en");
  // The tool's own button carries the primary CTA's words, so the intro only
  // repeats the CTA labels the hero text does not already carry.
  const extraCtas = content.ctas.filter(
    (cta) => !cta.primary && !content.heroText.includes(cta.label),
  );

  return (
    <>
      <SiteHeader config={config} />
      <main id="main">
        <HeroTool
          title={content.h1}
          id="tool"
          intro={
            <p>
              {rawLinks(content.heroText)}
              {extraCtas.length ? (
                <span className="ss-hero-extra">
                  {extraCtas.map((cta) => (
                    <a key={cta.href} href={cta.href}>
                      {cta.label}
                    </a>
                  ))}
                </span>
              ) : null}
            </p>
          }
        >
          <VocabListTool ui={ui} />
        </HeroTool>

        {content.sections.map((section) => {
          if (section.id === "three-steps") {
            return (
              <Section key={section.id} id={section.id} title={section.title} lead={section.body} />
            );
          }
          if (section.id === "sample-list" || section.id === "csv-fields") {
            return (
              <Section key={section.id} id={section.id} title={section.title} lead={section.body}>
                {section.items?.length ? <ItemCards items={section.items} /> : <p>{renderCopy(section.body)}</p>}
              </Section>
            );
          }
          if (section.id === "whole-video") {
            return (
              <Section key={section.id} id={section.id} title={section.title}>
                {paragraphs(section.body).map((text, index) => (
                  <p key={index}>{rawLinks(text)}</p>
                ))}
              </Section>
            );
          }
          return (
            <Section key={section.id} id={section.id} title={section.title}>
              {paragraphs(section.body).map((text, index) => (
                <p key={index}>{text}</p>
              ))}
            </Section>
          );
        })}

        {content.faq?.length ? (
          <Section id="faq" title={ui.vtFaqTitle}>
            <Faq items={content.faq} />
          </Section>
        ) : null}

        <Closing
          id="closing"
          title={ui.closingVocabTitle}
          line={ui.closingVocabLine}
          action={
            <a className="ss-primary" href="#tool">
              {ui.vtRun}
            </a>
          }
        />
      </main>
      <SiteFooter config={config} />
    </>
  );
}
