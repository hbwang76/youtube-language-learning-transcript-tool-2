// The study-sheet engine: everything a visitor's browser does with a pasted
// YouTube link. Parsing, sentence splitting, vocabulary picking and the export
// formats all run here, in the page; the only thing that leaves the browser is
// a same-origin GET of the public caption track (the Worker fetches it from
// YouTube and stores nothing).

export const SAMPLE_VIDEO_ID = "sample";

export interface SheetLine {
  t: number;
  orig: string;
  trans: string;
}

export interface VocabItem {
  word: string;
  count: number;
  firstT: number;
  /** The first original sentence the word appears in. */
  sentence: string;
  /** The sentence's line in the translation column, when one exists. */
  sentenceTrans: string;
  /** A gloss, when the line's own data carries one (the bundled sample). */
  gloss?: string;
}

export interface SheetResult {
  videoId: string;
  title: string;
  sample: boolean;
  originalLang: string;
  translationLang: string | null;
  lines: SheetLine[];
  vocab: VocabItem[];
}

export interface EngineIssue {
  code:
    | "invalid-url"
    | "no-captions"
    | "fetch-failed"
    | "network"
    | "missing-video"
    | "translation-unavailable";
  message: string;
}

/** Video ids YouTube hands out, plus the tool's own bundled "sample". */
const VIDEO_ID_RE = /^[A-Za-z0-9_-]{6,20}$/;

/** Accepts watch?v=, youtu.be/, shorts/, embed/, live/ and m. urls. */
export function parseYouTubeUrl(raw: string): { videoId: string } | null {
  const input = raw.trim();
  if (!input) return null;
  if (input === SAMPLE_VIDEO_ID) return { videoId: SAMPLE_VIDEO_ID };
  let url: URL;
  try {
    url = new URL(input);
  } catch {
    // A bare 11-character id pasted without a scheme still works.
    if (VIDEO_ID_RE.test(input)) return { videoId: input };
    return null;
  }
  const host = url.hostname.toLowerCase().replace(/^www\.|^m\./, "");
  let candidate: string | null = null;
  if (host === "youtu.be") {
    candidate = url.pathname.split("/").filter(Boolean)[0] ?? null;
  } else if (host.endsWith("youtube.com") || host.endsWith("youtube-nocookie.com")) {
    const segs = url.pathname.split("/").filter(Boolean);
    const v = url.searchParams.get("v");
    if (v) candidate = v;
    else if (["shorts", "embed", "live", "v"].includes(segs[0] ?? "")) {
      candidate = segs[1] ?? null;
    }
  }
  if (candidate && VIDEO_ID_RE.test(candidate)) return { videoId: candidate };
  return null;
}

/** 7640 -> "2:08"; 3675000 -> "1:01:15". Zero-padded in transcript export. */
export function formatClock(ms: number): string {
  const total = Math.max(0, Math.round(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h > 0) return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  return `${m}:${String(s).padStart(2, "0")}`;
}

export function formatStamp(ms: number): string {
  const total = Math.max(0, Math.round(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h > 0) {
    return `[${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}]`;
  }
  return `[${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}]`;
}

// Word-level stopwords and function words the vocabulary list skips.
const STOPWORDS = new Set(
  ("a an and are as at be been being but by can cannot could did do does doing done " +
    "down for from get got go goes going had has have having he her here hers him his " +
    "how i if in into is it its just like me more most much my no nor not now of off on " +
    "once only or other our ours out over own same she should so some such than that " +
    "the their theirs them then there these they this those through to too under until " +
    "up very was we were what when where which while who whom why will with would you " +
    "your yours about after again all also am any because before between both each " +
    "even every first little long make makes made may new next one say says said see " +
    "seen still take takes taken thing things think thought two us use used using want " +
    "way ways well went yes today back keep keeps kept let lets re watch video videos " +
    "gonna wanna okay ok yeah").split(/\s+/),
);

const WORD_RE = /[A-Za-z][A-Za-z'-]*[A-Za-z]|[A-Za-z]/g;

/**
 * Picks the words worth learning: content words by how often they appear in
 * this transcript, longest first, skipping function words the visitor already
 * knows. Glosses come from the line data when it carries them (the bundled
 * sample); on fetched videos the list stays real: each word with its count and
 * the first sentence it appears in, whose translation sits beside it.
 */
export function pickVocab(lines: SheetLine[], limit = 12): VocabItem[] {
  const tally = new Map<string, { count: number; firstT: number }>();
  for (const line of lines) {
    const words = (line.orig.toLowerCase().match(WORD_RE) ?? []).map((w) =>
      w.endsWith("'s") ? w.slice(0, -2) : w,
    );
    for (const word of words) {
      if (word.length < 4 || STOPWORDS.has(word)) continue;
      const hit = tally.get(word);
      if (hit) hit.count += 1;
      else tally.set(word, { count: 1, firstT: line.t });
    }
  }
  const ranked = [...tally.entries()]
    .sort((a, b) => b[1].count - a[1].count || b[0].length - a[0].length)
    .slice(0, limit);
  return ranked.map(([word, { count, firstT }]) => {
    const host = lines.find((line) => line.t === firstT) ?? lines[0];
    const lower = host.orig.toLowerCase();
    const glossStart = lower.indexOf(word);
    let gloss: string | undefined;
    if (glossStart >= 0) {
      const tail = host.orig.slice(glossStart, glossStart + word.length);
      const sampleGloss = (host as SheetLine & { glosses?: Record<string, string> }).glosses;
      gloss = sampleGloss?.[tail.toLowerCase()];
    }
    return {
      word: word[0].toUpperCase() + word.slice(1),
      count,
      firstT,
      sentence: host.orig,
      sentenceTrans: host.trans,
      gloss,
    };
  });
}

/** One plain-text sentence per line, either bare or with a [mm:ss] stamp. */
export function toPlainTranscript(lines: SheetLine[], withStamps: boolean): string {
  return lines
    .map((line) => (withStamps ? `${formatStamp(line.t)} ${line.orig}` : line.orig))
    .join("\n");
}

/** Two-column TSV the visitor can paste straight into a spreadsheet. */
export function toSheetTsv(lines: SheetLine[]): string {
  const head = ["Time", "Original", "Translation"].join("\t");
  const rows = lines.map((line) =>
    [formatStamp(line.t), line.orig, line.trans].join("\t"),
  );
  return [head, ...rows].join("\n");
}

/** Vocabulary list as CSV (quoting per RFC 4180). */
export function toVocabCsv(vocab: VocabItem[]): string {
  const cell = (value: string) => `"${value.replace(/"/g, '""')}"`;
  const rows = vocab.map((item) =>
    [cell(item.word), String(item.count), cell(item.sentence), cell(item.sentenceTrans)].join(","),
  );
  return ["Word,Count,First sentence,Translation", ...rows].join("\n");
}

/**
 * The vocabulary page's list CSV: one row per word with the first sentence it
 * appears in and the timestamp of that moment (quoting per RFC 4180).
 */
export function toVocabListCsv(vocab: VocabItem[]): string {
  const cell = (value: string) => `"${value.replace(/"/g, '""')}"`;
  const rows = vocab.map((item) =>
    [cell(item.word), cell(item.sentence), formatStamp(item.firstT)].join(","),
  );
  return ["Word,First sentence,Timestamp", ...rows].join("\n");
}

/**
 * Anki-importable deck text: one card per sentence, front the original line,
 * back its translation. The leading header lines are Anki's own import
 * directives, so a visitor drags the file in and Anki picks tab separators
 * without a dialog.
 */
export function toAnkiDeck(lines: SheetLine[], title: string): string {
  const safeTitle = title.replace(/[\t"\r\n]+/g, " ").trim() || "Study sheet";
  const body = lines
    .map((line) => `${line.orig}\t${line.trans}`)
    .join("\n");
  return `#separator:tab\n#html:false\n#columns:Front\tBack\n#deck:${safeTitle}\n${body}\n`;
}

export function downloadText(filename: string, text: string): void {
  const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export interface CaptionApiResponse {
  title: string;
  author: string;
  originalLang: string;
  lines: { t: number; text: string }[];
  translated: { lang: string; lines: { t: number; text: string }[] } | null;
}

/** One caption cue, as the site's reader returns it. */
export type CaptionCue = { t: number; text: string };

const SENTENCE_END = /[.!?…。？！][”’"')\]]?$/;
const MAX_SENTENCE_CHARS = 220;

/**
 * Caption cues arrive as YouTube's caption blocks; sentences are built on the
 * device. Consecutive cues are joined at sentence punctuation (or a length
 * cap) and the translated track is joined with the same group sizes, so the
 * two columns stay line for line.
 */
export function pairCues(orig: CaptionCue[], trans: CaptionCue[]): SheetLine[] {
  const lines: SheetLine[] = [];
  let cursor = 0;
  for (let i = 0; i < orig.length; ) {
    let text = orig[i].text;
    let taken = 1;
    while (
      i + taken < orig.length &&
      text.length < MAX_SENTENCE_CHARS &&
      !SENTENCE_END.test(text.trimEnd())
    ) {
      text += " " + orig[i + taken].text;
      taken += 1;
    }
    let transText = "";
    while (cursor < trans.length && cursor < i + taken) {
      transText += (transText ? " " : "") + trans[cursor].text;
      cursor += 1;
    }
    lines.push({ t: orig[i].t, orig: text.trim(), trans: transText.trim() });
    i += taken;
  }
  return lines;
}

/**
 * Reads the public caption track of one video through the site's same-origin
 * reader and pairs it with the auto-translated track in the visitor's
 * language. Nothing is stored on the server; the sheet is built here.
 */
export async function fetchCaptionTrack(
  videoId: string,
  targetLang: string,
  signal?: AbortSignal,
): Promise<SheetResult> {
  let response: Response;
  try {
    response = await fetch(
      `/api/captions?v=${encodeURIComponent(videoId)}&lang=${encodeURIComponent(targetLang)}`,
      { signal, headers: { Accept: "application/json" } },
    );
  } catch (error) {
    if ((error as Error)?.name === "AbortError") throw error;
    throw new EngineError("network", "We could not reach the caption reader. Check your connection and try again.");
  }
  if (!response.ok) {
    let code: EngineIssue["code"] = "fetch-failed";
    let message = "Reading the captions failed. The video may have captions turned off, or YouTube is limiting requests right now — try again in a minute.";
    try {
      const body = (await response.json()) as { error?: string; message?: string };
      if (body?.error === "no_captions") {
        code = "no-captions";
        message = "This video has no readable captions, so there is no transcript to study from. Try a different video that has captions turned on.";
      } else if (body?.error === "video_not_found") {
        code = "missing-video";
        message = "YouTube does not know this video. Check the link — it may be private, deleted or mistyped.";
      } else if (body?.message) {
        message = body.message;
      }
    } catch {
      /* keep the default message */
    }
    throw new EngineError(code, message);
  }
  const data = (await response.json()) as CaptionApiResponse;
  const lines = pairCues(data.lines, data.translated?.lines ?? []);
  return {
    videoId,
    title: data.title,
    sample: videoId === SAMPLE_VIDEO_ID,
    originalLang: data.originalLang,
    translationLang: data.translated?.lang ?? null,
    lines,
    vocab: [],
  };
}

export class EngineError extends Error {
  code: EngineIssue["code"];
  constructor(code: EngineIssue["code"], message: string) {
    super(message);
    this.code = code;
    this.name = "EngineError";
  }
}

/** Builds the finished sheet: rows plus the vocabulary list. */
export function buildSheet(base: SheetResult): SheetResult {
  const withGlosses: SheetLine[] = base.sample
    ? base.lines.map((line, index) => ({
        ...line,
        glosses: SAMPLE_GLOSSES[index],
      })) as SheetLine[]
    : base.lines;
  return { ...base, vocab: pickVocab(withGlosses) };
}

// Sample glosses aligned with the bundled sample lines, index by index.
const SAMPLE_GLOSSES: Record<string, string>[] = SAMPLE_LINE_GLOSSES();

function SAMPLE_LINE_GLOSSES(): Record<string, string>[] {
  return SAMPLE_LINES.map((line) => line.vocab);
}

import { SAMPLE_LINES } from "./sample";
