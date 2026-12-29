"use client";

// The study-sheet tool: paste a YouTube link, get a two-column workbook —
// the video's captions on the left, their translation on the right, each
// line stamped and replayable, the study vocabulary picked automatically,
// the whole thing exportable. Everything runs on the visitor's device;
// the only network call is reading the public captions through the site's
// own same-origin relay. The sample sheet short-circuits to bundled text.

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { CSSProperties } from "react";
import {
  EngineError,
  SAMPLE_VIDEO_ID,
  buildSheet,
  fetchCaptionTrack,
  formatClock,
  formatStamp,
  parseYouTubeUrl,
  toAnkiDeck,
  toSheetTsv,
  toVocabCsv,
} from "@/lib/study-sheet/engine";
import type { SheetResult } from "@/lib/study-sheet/engine";
import { SAMPLE_LINES, SAMPLE_TITLE } from "@/lib/study-sheet/sample";
import { formatMessage } from "@/lib/ui-strings";
import type { UiStrings } from "@/lib/ui-strings";

const SAMPLE_URL = `https://www.youtube.com/watch?v=${SAMPLE_VIDEO_ID}`;

const LANGS: { value: string; label: string }[] = [
  { value: "zh", label: "中文" },
  { value: "en", label: "English" },
  { value: "es", label: "Español" },
  { value: "fr", label: "Français" },
  { value: "de", label: "Deutsch" },
  { value: "ja", label: "日本語" },
  { value: "ko", label: "한국어" },
  { value: "pt", label: "Português" },
  { value: "ru", label: "Русский" },
  { value: "ar", label: "العربية" },
  { value: "hi", label: "हिन्दी" },
  { value: "it", label: "Italiano" },
  { value: "id", label: "Bahasa Indonesia" },
  { value: "vi", label: "Tiếng Việt" },
  { value: "th", label: "ไทย" },
  { value: "tr", label: "Türkçe" },
];

type ToolState = "idle" | "working" | "success";

// The bundled sample sheet — the tool's own working output, shown as soon as
// the page loads and reused by the "try a sample" action. `sample: true`
// keeps it labelled as a demo, separate from a customer run.
function buildSampleSheet(): SheetResult {
  return buildSheet({
    videoId: SAMPLE_VIDEO_ID,
    title: SAMPLE_TITLE,
    sample: true,
    originalLang: "es",
    translationLang: "en",
    lines: SAMPLE_LINES.map((l) => ({ t: l.t, orig: l.orig, trans: l.trans })),
    vocab: [],
  });
}

function escapeRe(word: string): string {
  return word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function langLabel(code: string | null | undefined): string | null {
  if (!code) return null;
  const hit = LANGS.find((l) => l.value === code.toLowerCase().slice(0, 2));
  return hit ? hit.label : code.toUpperCase();
}

export default function StudySheetTool({ ui }: { ui: UiStrings }) {
  const [url, setUrl] = useState(SAMPLE_URL);
  const [lang, setLang] = useState("en");
  const [state, setState] = useState<ToolState>("idle");
  const [stage, setStage] = useState(0);
  const [pct, setPct] = useState(0);
  const [sheet, setSheet] = useState<SheetResult | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [errorCode, setErrorCode] = useState<string | undefined>(undefined);
  const [copied, setCopied] = useState(false);
  const abortRef = useRef<AbortController | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Show the sample sheet as the visible output from first paint, so the
  // sample control always has a result on the page to verify.
  useEffect(() => {
    setSheet((current) => current ?? buildSampleSheet());
  }, []);

  const fail = useCallback(
    (code: string) => {
      const message =
        code === "no-captions"
          ? ui.errNoCaptions
          : code === "network" || code === "timeout"
            ? ui.errNetwork
            : code === "missing-video"
              ? ui.errMissing
              : code === "invalid-url"
                ? ui.errInvalid
                : ui.errUpstream;
      setErrorMsg(`${ui.errorPrefix} ${message}`);
      setErrorCode(code);
      setState("success");
    },
    [ui],
  );

  const run = useCallback(
    async (rawUrl?: string) => {
      const value = (rawUrl ?? url).trim();
      const parsed = parseYouTubeUrl(value);
      if (!parsed) {
        // The message itself is this run's output; keep the earlier sheet on
        // screen rather than wiping it under the visitor.
        fail("invalid-url");
        return;
      }
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;
      setErrorMsg(null);
      setErrorCode(undefined);
      setCopied(false);
      setSheet(null);
      setState("working");
      setStage(0);
      setPct(20);
      try {
        let result: SheetResult;
        if (parsed.videoId === SAMPLE_VIDEO_ID) {
          setPct(60);
          setStage(1);
          result = buildSampleSheet();
        } else {
          const track = await fetchCaptionTrack(parsed.videoId, lang, controller.signal);
          setPct(62);
          setStage(1);
          result = buildSheet(track);
        }
        setPct(100);
        setStage(2);
        setSheet(result);
        setState("success");
      } catch (error) {
        if ((error as Error)?.name === "AbortError") return;
        fail(error instanceof EngineError ? error.code : "fetch-failed");
      }
    },
    [url, lang, ui, fail],
  );

  // one blob URL per export, revoked when the result changes or the tab closes
  const files = useMemo(() => {
    if (!sheet) return null;
    const mk = (text: string, type = "text/plain;charset=utf-8") =>
      URL.createObjectURL(new Blob([text], { type }));
    return {
      txt: { name: "study-sheet.txt", url: mk(toSheetTsv(sheet.lines)) },
      anki: { name: "study-sheet-anki.txt", url: mk(toAnkiDeck(sheet.lines, sheet.title)) },
      csv: {
        name: "study-sheet-vocab.csv",
        url: mk(toVocabCsv(sheet.vocab), "text/csv;charset=utf-8"),
      },
      tsvText: toSheetTsv(sheet.lines),
    };
  }, [sheet]);
  useEffect(
    () => () => {
      if (files) {
        URL.revokeObjectURL(files.txt.url);
        URL.revokeObjectURL(files.anki.url);
        URL.revokeObjectURL(files.csv.url);
      }
    },
    [files],
  );

  const copySheet = useCallback(async () => {
    if (!files) return;
    try {
      await navigator.clipboard.writeText(files.tsvText);
    } catch {
      const area = document.createElement("textarea");
      area.value = files.tsvText;
      document.body.appendChild(area);
      area.select();
      document.execCommand("copy");
      area.remove();
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  }, [files]);

  const vocabWords = useMemo(
    () => (sheet?.vocab ?? []).map((v) => v.word.toLowerCase()).filter((w) => w.length >= 3),
    [sheet],
  );
  const highlightRe = useMemo(
    () => (vocabWords.length ? new RegExp(`\\b(${vocabWords.map(escapeRe).join("|")})\\b`, "gi") : null),
    [vocabWords],
  );
  const markUp = (text: string) =>
    highlightRe
      ? text.split(highlightRe).map((part, i) =>
          i % 2 === 1 ? (
            <mark key={i} className="ss-word">
              {part}
            </mark>
          ) : (
            part
          ),
        )
      : text;

  const steps = [ui.stepLink, ui.stepCaptions, ui.stepSentences, ui.stepVocab];
  const stageLabel = [ui.stageFetch, ui.stageSplit, ui.stageVocab][Math.min(stage, 2)];
  const doneCount = state === "success" ? 4 : stage + 1;
  const origLabel = langLabel(sheet?.originalLang);
  const transLabel = langLabel(sheet?.translationLang);

  return (
    <section
      className="ss-tool"
      id="study-sheet-tool"
      data-capability="study-sheet"
      data-operation="tool-spec"
      data-state={state}
      data-error={errorCode}
      aria-label={ui.ssToolName}
    >
      <div className="ss-tool-part">
        <form
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            if (state !== "working") void run();
          }}
        >
          <div className="ss-field">
            <label className="ss-field-label" htmlFor="video-url">
              {ui.ssUrlLabel}
            </label>
            <input
              ref={inputRef}
              id="video-url"
              name="url"
              className="ss-field-control"
              data-tool-input="url"
              type="url"
              inputMode="url"
              autoComplete="off"
              spellCheck={false}
              placeholder={ui.ssUrlPlaceholder}
              value={url}
              onChange={(event) => setUrl(event.target.value)}
            />
          </div>
          <div className="capability-actions ss-run-row">
            <button
              type="submit"
              className="ss-primary"
              data-jtbd-action="build-study-sheet"
              aria-disabled={url.trim() ? undefined : "true"}
              aria-busy={state === "working" || undefined}
              onClick={(event) => {
                if (!url.trim()) {
                  event.preventDefault();
                  inputRef.current?.focus();
                }
              }}
            >
              {state === "working" ? ui.ssRunWorking : url.trim() ? ui.ssRun : ui.ssRunNotReady}
            </button>
          </div>
          <p className="ss-tool-hint">{ui.ssHint}</p>
          <p className="ss-tool-hint">
            <button
              type="button"
              className="ss-quiet"
              data-shipsite-sample
              onClick={() => {
                setUrl(SAMPLE_URL);
                void run(SAMPLE_URL);
              }}
            >
              {ui.ssSample}
            </button>
          </p>
        </form>
        <details className="ss-tool-more">
          <summary>{ui.moreOptionsLabel}</summary>
          <div className="ss-field">
            <label className="ss-field-label" htmlFor="ss-lang">
              {ui.ssTranslateLabel}
            </label>
            <select
              id="ss-lang"
              className="ss-field-control ss-select"
              value={lang}
              onChange={(event) => setLang(event.target.value)}
            >
              {LANGS.map((l) => (
                <option key={l.value} value={l.value}>
                  {l.label}
                </option>
              ))}
            </select>
            <p className="ss-field-hint">{ui.ssLangHint}</p>
          </div>
        </details>
        {errorMsg ? (
          <p className="ss-error" data-tool-output role="alert">
            {errorMsg}
          </p>
        ) : null}
      </div>

      {state === "working" ? (
        <div className="ss-tool-part" role="status">
          <p className="ss-progress-label" id="ss-stage">
            {stageLabel}
          </p>
          <div
            className="ss-progress-track"
            role="progressbar"
            aria-labelledby="ss-stage"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={pct}
          >
            <span className="ss-progress-fill" style={{ "--p": `${pct}%` } as CSSProperties} />
          </div>
          <ul className="ss-steps">
            {steps.map((label, i) => (
              <li key={label} className={doneCount > i ? "done" : undefined}>
                {label}
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {sheet ? (
        <div className="ss-tool-part ss-result" data-tool-output>
          <div className="ss-result-head">
            <p className="ss-result-title">{sheet.title}</p>
            <div className="ss-result-meta">
              <span className="ss-chip">{formatMessage(ui.sentencesChip, { n: sheet.lines.length })}</span>
              {origLabel && transLabel ? (
                <span className="ss-chip">
                  {origLabel} → {transLabel}
                </span>
              ) : null}
            </div>
          </div>

          {sheet.sample ? <p className="ss-replay-note">{ui.replaySampleNote}</p> : null}

          <div className="ss-split">
            <div className="ss-col">
              <h3 className="ss-col-head">{ui.colOriginal}</h3>
              <ul className="ss-lines-list">
                {sheet.lines.map((line, i) => (
                  <li key={i}>
                    <a
                      className="ss-line-btn"
                      href={`https://www.youtube.com/watch?v=${sheet.videoId}&t=${Math.floor(line.t / 1000)}s`}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={formatMessage(ui.replayRowLabel, { time: formatClock(line.t) })}
                    >
                      <span className="ss-ts">{formatStamp(line.t)}</span>
                      <span className="ss-sent">{markUp(line.orig)}</span>
                    </a>
                  </li>
                ))}
              </ul>
            </div>
            <div className="ss-col">
              <h3 className="ss-col-head">{ui.colTranslation}</h3>
              {sheet.translationLang ? (
                <ul className="ss-lines-list">
                  {sheet.lines.map((line, i) => (
                    <li key={i} className="pt-line">
                      <span className="ss-ts">{formatStamp(line.t)}</span>
                      <span className="ss-sent">{line.trans || "—"}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="ss-no-trans">{ui.noTranslation}</p>
              )}
            </div>
          </div>

          {sheet.vocab.length ? (
            <div className="ss-vocab">
              <h3 className="ss-vocab-head">{ui.vocabHead}</h3>
              <div className="ss-vocab-chips">
                {sheet.vocab.map((v) => (
                  <span key={v.word}>
                    <mark className="ss-word">{v.word.toLowerCase()}</mark>
                    <em>
                      {v.gloss ?? (v.count > 1 ? formatMessage(ui.vocabTimes, { n: v.count }) : "")}
                    </em>
                  </span>
                ))}
              </div>
            </div>
          ) : null}

          <div className="ss-actions">
            <button
              type="button"
              className="ss-secondary"
              onClick={() => void copySheet()}
              aria-label={ui.copyLabel}
            >
              {copied ? ui.copied : ui.copy}
            </button>
            {files ? (
              <>
                <a className="ss-secondary" href={files.txt.url} download={files.txt.name}>
                  {ui.dlTxt}
                </a>
                <a className="ss-secondary" href={files.anki.url} download={files.anki.name}>
                  {ui.dlAnki}
                </a>
                <a className="ss-secondary" href={files.csv.url} download={files.csv.name}>
                  {ui.dlCsv}
                </a>
              </>
            ) : null}
          </div>
          <p className="ss-ai-line">
            {ui.aiLine} <a href="/pricing/">{ui.aiLink}</a>
          </p>
        </div>
      ) : null}
    </section>
  );
}
