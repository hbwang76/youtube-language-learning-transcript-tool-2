// Approved copy carries links two ways: raw `<a href>` tags and markdown
// `[label](href)` pairs. Turn both into real anchors (React escapes the rest
// as plain text). Server-safe: pages and the chrome both render copy through
// this.
import type { ReactNode } from "react";

const RAW_ANCHOR = /<a\s+href="([^"]*)">([^<]*)<\/a>/g;
const MARKDOWN_LINK = /\[([^\]]+)\]\(([^)\s]+)\)/g;
const SAFE_HREF = /^(?:\/(?!\/)|https?:\/\/|mailto:|#)/i;

/** Markdown links inside one text segment between raw anchors. */
function markdownSegment(text: string, base: number): ReactNode {
  if (!text.includes("](")) return text;
  const parts: ReactNode[] = [];
  let last = 0;
  for (const match of text.matchAll(MARKDOWN_LINK)) {
    const start = match.index ?? 0;
    if (start > last) parts.push(text.slice(last, start));
    const [, label, href] = match;
    parts.push(SAFE_HREF.test(href) ? <a key={base + start} href={href}>{label}</a> : label);
    last = start + match[0].length;
  }
  if (last < text.length) parts.push(text.slice(last));
  return parts.length === 1 ? parts[0] : parts;
}

/** The same copy as one plain string: raw `<a href>` tags become markdown
 *  pairs, so a Section can render its lead as a single <p> with the links
 *  live (the kit's inline() turns the markdown pairs back into anchors). */
export function leadText(text: string): string {
  return text.replace(RAW_ANCHOR, "[$2]($1)");
}

export function rawLinks(text: string): ReactNode {
  const parts: ReactNode[] = [];
  let last = 0;
  for (const match of text.matchAll(RAW_ANCHOR)) {
    const start = match.index ?? 0;
    if (start > last) parts.push(markdownSegment(text.slice(last, start), last));
    const [, href, label] = match;
    parts.push(SAFE_HREF.test(href) ? <a key={start} href={href}>{label}</a> : label);
    last = start + match[0].length;
  }
  if (last < text.length) parts.push(markdownSegment(text.slice(last), last));
  return parts.length === 1 ? parts[0] : parts;
}
