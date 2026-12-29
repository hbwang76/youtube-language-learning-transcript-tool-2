// Cookie Policy: the document read as a page, with the policy's own
// last-updated date from its schema under the heading, and one hand back to
// the tool at the end.
import { Closing, Section } from "@/components/Layout";
import { SiteFooter, SiteHeader } from "@/components/site/SiteChrome";
import { rawLinks } from "@/components/site/copy-links";
import { uiStringsFor } from "@/lib/ui-strings";
import type { PageContent, Route, SiteConfig } from "@/lib/content";

type CookiesPageProps = {
  content: PageContent;
  config: SiteConfig;
  route: Route;
  locale?: string;
};

const docDate = (value: string) =>
  new Date(`${value}T00:00:00Z`).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });

export default function CookiesPage({ content, config }: CookiesPageProps) {
  const ui = uiStringsFor(config.language ?? "en");
  const dateModified = typeof content.schema?.dateModified === "string" ? content.schema.dateModified : null;
  return (
    <>
      <SiteHeader config={config} />
      <main id="main">
        <Section id="cookies" title={content.h1} level={1} lead={rawLinks(content.heroText)} />
        {dateModified ? (
          <div className="ss-container">
            <p className="ss-doc-meta">
              Last updated <time dateTime={dateModified}>{docDate(dateModified)}</time>
            </p>
          </div>
        ) : null}
        {content.sections.map((section) => (
          <Section key={section.id} id={section.id === "cookies" ? "cookie-details" : section.id} title={section.title}>
            {section.body}
          </Section>
        ))}
        <Closing
          id="back-to-the-tool"
          title={ui.closingHomeTitle}
          line={ui.closingHomeLine}
          action={<a className="ss-primary" href="/">{ui.ctaFreeSheet}</a>}
        />
      </main>
      <SiteFooter config={config} />
    </>
  );
}
