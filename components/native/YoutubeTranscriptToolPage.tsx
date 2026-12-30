// The transcript tool page: the same caption engine at its plainest — the
// transcript first, then the page's sections in the approved order, closing
// back at the tool.
import { Cards, Closing, Faq, HeroTool, Points, Section } from "@/components/Layout";
import { SiteFooter, SiteHeader } from "@/components/site/SiteChrome";
import { rawLinks } from "@/components/site/copy-links";
import { uiStringsFor } from "@/lib/ui-strings";
import type { PageContent, PageSection, Route, SiteConfig } from "@/lib/content";
import { formatStamp } from "@/lib/study-sheet/engine";
import { SAMPLE_LINES } from "@/lib/study-sheet/sample";
import PlainTranscriptTool from "./PlainTranscriptTool";

type TranscriptToolPageProps = {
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

// A code-drawn excerpt of the tool's own sample output — caption sentences
// each with the timestamp that opens that moment of the video — so the
// page's how-it-works stretch shows what it describes.
function TranscriptExcerpt() {
  const rows = SAMPLE_LINES.slice(0, 4);
  return (
    <figure className="ss-figure">
      <ol className="pt-lines">
        {rows.map((row) => (
          <li key={row.t}>
            <span className="ss-ts">{formatStamp(row.t)}</span>
            <span className="pt-text">{row.orig}</span>
          </li>
        ))}
      </ol>
      <figcaption>
        What comes back for the bundled sample video: every caption sentence
        of the transcript, each with the timestamp of that moment.
      </figcaption>
    </figure>
  );
}

function ExportCards({ items }: { items: NonNullable<PageSection["items"]> }) {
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

export default function YoutubeTranscriptToolPage({
  content,
  config,
}: TranscriptToolPageProps) {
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
          <PlainTranscriptTool ui={ui} />
        </HeroTool>

        {content.sections.map((section) => {
          if (section.id === "how-it-works") {
            return (
              <Section key={section.id} id={section.id} title={section.title} lead={section.body}>
                <Points
                  ordered
                  items={(section.steps ?? []).map((step) => ({ title: step.title, text: step.body }))}
                />
                <TranscriptExcerpt />
              </Section>
            );
          }
          if (section.id === "export-formats") {
            return (
              <Section key={section.id} id={section.id} title={section.title} lead={section.body}>
                {section.items?.length ? <ExportCards items={section.items} /> : <p>{renderCopy(section.body)}</p>}
              </Section>
            );
          }
          if (section.id === "faq") {
            return (
              <Section key={section.id} id={section.id} title={section.title} lead={section.body}>
                <Faq items={content.faq ?? []} />
                <p>
                  New here? <a href="/about-the-tool/">What this site is, and who it is
                  for</a> gives the whole picture before you paste a link.
                </p>
                <p>
                  And when the words matter more than the whole transcript,{" "}
                  <a href="/youtube-subtitles-vocabulary-list/">build a vocabulary
                  list from the video's subtitles</a> — the same captions, preset
                  for that outcome, with Anki or CSV export.
                </p>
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

        <Closing
          id="closing"
          title={ui.closingToolTitle}
          line={ui.closingToolLine}
          action={
            <a className="ss-primary" href="#tool">
              {ui.ptRun}
            </a>
          }
        />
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
