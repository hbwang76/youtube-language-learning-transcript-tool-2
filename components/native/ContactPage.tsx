// Contact: the form is the page. It sits directly under the H1 with the
// "what to write about" guidance as the aside beside it; what the site cannot
// help with follows, and the page hands back to the tool.
import { Closing, Section } from "@/components/Layout";
import { SiteFooter, SiteHeader } from "@/components/site/SiteChrome";
import { rawLinks } from "@/components/site/copy-links";
import { uiStringsFor } from "@/lib/ui-strings";
import type { PageContent, Route, SiteConfig } from "@/lib/content";
import ContactForm from "./ContactForm";

type ContactPageProps = {
  content: PageContent;
  config: SiteConfig;
  route: Route;
  locale?: string;
};

export default function ContactPage({ content, config }: ContactPageProps) {
  const ui = uiStringsFor(config.language ?? "en");
  const [guidance, ...rest] = content.sections;
  return (
    <>
      <SiteHeader config={config} />
      <main id="main">
        <Section id="contact" title={content.h1} level={1} lead={rawLinks(content.heroText)} />
        <Section
          id="form"
          aside={
            guidance ? (
              <div className="ss-guidance">
                <h2>{guidance.title}</h2>
                <p>{rawLinks(guidance.body)}</p>
                {(guidance.items ?? []).map((item) => (
                  <div key={item.title} className="ss-guidance-item">
                    <h3>{item.title}</h3>
                    <p>{rawLinks(item.body)}</p>
                  </div>
                ))}
              </div>
            ) : undefined
          }
        >
          <ContactForm ui={ui} />
        </Section>
        {rest.map((section) => (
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
