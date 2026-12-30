// The vocabulary-list page: a tool-adjacent page, read as an article in the
// site's own family — the same header, footer, type and section kit as the
// about page, with the site's existing study-sheet engine embedded at the
// try-it section as this page's own tool. The copy renders whole, with the
// links it carries (to the transcript tool, the about page and the tool)
// kept live.
import { Closing, Faq, Section } from "@/components/Layout";
import { SiteFooter, SiteHeader } from "@/components/site/SiteChrome";
import { rawLinks, leadText } from "@/components/site/copy-links";
import { uiStringsFor } from "@/lib/ui-strings";
import type { PageContent, PageSection, Route, SiteConfig } from "@/lib/content";
import StudySheetTool from "./StudySheetTool";

type VocabularyListPageProps = {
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

export default function VocabularyListPage({ content, config }: VocabularyListPageProps) {
  const ui = uiStringsFor(config.language ?? "en");
  const secondary = content.ctas.filter((cta) => !cta.primary);

  return (
    <>
      <SiteHeader config={config} />
      <main id="main">
        <Section
          id="vocabulary-list"
          title={content.h1}
          level={1}
          lead={leadText(content.heroText)}
        >
          {secondary.length ? (
            <div className="pricing-cta">
              {secondary.map((cta) => (
                <a key={cta.href} href={cta.href}>
                  {cta.label}
                </a>
              ))}
            </div>
          ) : null}
        </Section>

        {content.sections.map((section: PageSection) => {
          // The try-it section ends in the tool itself: the copy hands the
          // reader down to it, and the anchor the copy links (#tool) sits on
          // the tool the page is about.
          if (section.id === "try-it") {
            return (
              <Section key={section.id} id={section.id} title={section.title}>
                {paragraphs(section.body).map((text, index) => (
                  <p key={index}>{rawLinks(text)}</p>
                ))}
                <div id="tool">
                  <StudySheetTool ui={ui} />
                </div>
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

        <Section id="questions" title="Questions about the vocabulary list">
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
