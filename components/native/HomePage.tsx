// The home page: the study-sheet tool first — one compact headline over the
// working tool — then the page's sections in the approved order, and the
// closing band that hands the visitor back to the tool.
import { Cards, Closing, Faq, HeroTool, Points, Section } from "@/components/Layout";
import { SiteFooter, SiteHeader } from "@/components/site/SiteChrome";
import { rawLinks } from "@/components/site/copy-links";
import { uiStringsFor } from "@/lib/ui-strings";
import type { PageContent, Route, SiteConfig } from "@/lib/content";
import { formatStamp } from "@/lib/study-sheet/engine";
import { SAMPLE_LINES } from "@/lib/study-sheet/sample";
import StudySheetTool from "./StudySheetTool";

type HomePageProps = {
  content: PageContent;
  config: SiteConfig;
  route: Route;
  locale?: string;
};

const tableDate = (value: string) =>
  new Date(`${value}T00:00:00Z`).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });

const escapeRe = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// A code-drawn excerpt of the tool's own result — the study sheet's
// signature dual-column sentence rows with the highlighted vocabulary —
// so the page's text stretches have something the eye can land on.
function SheetExcerpt() {
  const rows = SAMPLE_LINES.slice(0, 4);
  const mark = (text: string, words: string[]) => {
    if (!words.length) return text;
    const parts = text.split(new RegExp(`(${words.map(escapeRe).join("|")})`, "g"));
    return parts.map((part, index) =>
      words.includes(part) ? (
        <mark key={index} className="ss-word">{part}</mark>
      ) : (
        part
      ),
    );
  };
  return (
    <figure className="ss-figure">
      <div className="ss-split">
        <div className="ss-col">
          <h3>Original captions</h3>
          <ol className="ss-lines-list">
            {rows.map((row) => (
              <li key={row.t}>
                <span className="ss-ts">{formatStamp(row.t)}</span>
                <span className="ss-sent">{mark(row.orig, Object.keys(row.vocab))}</span>
              </li>
            ))}
          </ol>
        </div>
        <div className="ss-col">
          <h3>English</h3>
          <ol className="ss-lines-list">
            {rows.map((row) => (
              <li key={row.t}>
                <span className="ss-sent">{row.trans}</span>
              </li>
            ))}
          </ol>
        </div>
      </div>
      <figcaption>
        From the bundled sample study sheet — every caption line keeps its
        timestamp, side by side with the translation, and the sheet&apos;s frequent
        words are highlighted.
      </figcaption>
    </figure>
  );
}

export default function HomePage({ content, config, route }: HomePageProps) {
  const ui = uiStringsFor(config.language ?? "en");
  const primaryCta = content.ctas[0];
  const language = content.sections.find((s) => s.id === "supported-languages");
  const note = language?.table;
  const sources = [
    ...new Set((note?.rows ?? []).map((r) => r.sourceUrl).filter((s): s is string => Boolean(s))),
  ];

  return (
    <>
      <SiteHeader config={config} />
      <main id="main">
        <HeroTool
          title={content.h1}
          id="tool"
          intro={
            <>
              {content.eyebrow ? <p className="ss-eyebrow">{content.eyebrow}</p> : null}
              <p>{rawLinks(content.heroText)}</p>
            </>
          }
        >
          <StudySheetTool ui={ui} />
        </HeroTool>

        {content.sections.map((section) => {
          if (section.id === "how-it-works") {
            return (
              <Section key={section.id} id={section.id} title={section.title} lead={section.body}>
                <Points
                  ordered
                  items={(section.steps ?? []).map((step) => ({ title: step.title, text: step.body }))}
                />
              </Section>
            );
          }
          if (section.id === "supported-languages" && language) {
            const [langLead, ...langPoints] = language.body.split("\n\n");
            return (
              <Section key={section.id} id={language.id} title={section.title} lead={langLead}>
                {langPoints.length ? (
                  <ul className="ss-lang-points">
                    {langPoints.map((point) => (
                      <li key={point.slice(0, 24)}>{renderCopy(point)}</li>
                    ))}
                  </ul>
                ) : null}
                {note ? (
                  <div className="ss-scroll">
                    <table className="ss-table">
                      {note.caption ? <caption className="ss-table-caption">{note.caption}</caption> : null}
                      <thead>
                        <tr>
                          {note.columns.map((column) => (
                            <th key={column} scope="col">
                              {column}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {note.rows.map((row) => (
                          <tr key={row.recordKey ?? row.cells[0]}>
                            {row.cells.map((cell, index) => (
                              <td key={index}>{cell}</td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : null}
                {note?.lastCheckedAt ? (
                  <p className="ss-table-note">
                    Compared{" "}
                    <time dateTime={note.lastCheckedAt}>{tableDate(note.lastCheckedAt)}</time>
                    {sources.length ? (
                      <>
                        {" — sources: "}
                        {sources.map((src, index) => (
                          <span key={src}>
                            {index > 0 ? ", " : ""}
                            <a href={src}>{new URL(src).hostname.replace(/^www\./, "")}</a>
                          </span>
                        ))}
                      </>
                    ) : null}
                  </p>
                ) : null}
              </Section>
            );
          }
          if (section.id === "study-sheet") {
            return (
              <Section key={section.id} id={section.id} title={section.title} lead={section.body}>
                <SheetExcerpt />
                <Cards>
                  {(section.items ?? []).map((item) => (
                    <article key={item.title} className="ss-card">
                      <h3>{item.title}</h3>
                      <p>{renderCopy(item.body)}</p>
                    </article>
                  ))}
                </Cards>
              </Section>
            );
          }
          if (section.id === "faq") {
            return (
              <Section key={section.id} id={section.id} title={section.title} lead={section.body}>
                <Faq items={content.faq ?? []} />
              </Section>
            );
          }
          return (
            <Section key={section.id} id={section.id} title={section.title} lead={section.body}>
              <p>{renderCopy(section.body)}</p>
            </Section>
          );
        })}

        <Closing
          id="closing"
          title={ui.closingHomeTitle}
          line={ui.closingHomeLine}
          action={
            <a className="ss-primary" href="#tool">
              {primaryCta?.label ?? ui.ssRun}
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
