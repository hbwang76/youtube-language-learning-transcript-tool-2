// Refund & Cancellation: the document read as a page — the kit's reading
// sections with the "on this page" rail the kit adds on its own, and one hand
// back to the tool at the end.
import { Closing, Section } from "@/components/Layout";
import { SiteFooter, SiteHeader } from "@/components/site/SiteChrome";
import { rawLinks } from "@/components/site/copy-links";
import { uiStringsFor } from "@/lib/ui-strings";
import type { PageContent, Route, SiteConfig } from "@/lib/content";

type RefundPageProps = {
  content: PageContent;
  config: SiteConfig;
  route: Route;
  locale?: string;
};

export default function RefundPage({ content, config }: RefundPageProps) {
  const ui = uiStringsFor(config.language ?? "en");
  return (
    <>
      <SiteHeader config={config} />
      <main id="main">
        <Section id="refund" title={content.h1} level={1} lead={rawLinks(content.heroText)} />
        {content.sections.map((section) => (
          <Section key={section.id} id={section.id} title={section.title}>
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
