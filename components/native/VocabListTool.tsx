"use client";

// The vocabulary-list tool: the same caption engine set to its vocabulary
// preset — the words worth learning from a public YouTube video's subtitles,
// each with the first sentence it appears in and the timestamp of that
// moment, copyable and downloadable as CSV. Runs on the visitor's device;
// only the caption read goes through the site's same-origin relay.

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  EngineError,
  SAMPLE_VIDEO_ID,
  fetchCaptionTrack,
  formatClock,
  formatStamp,
  parseYouTubeUrl,
  pickVocab,
  toVocabListCsv,
} from "@/lib/study-sheet/engine";
import type { SheetLine, SheetResult } from "@/lib/study-sheet/engine";
import { SAMPLE_LINES, SAMPLE_TITLE } from "@/lib/study-sheet/sample";
import { formatMessage } from "@/lib/ui-strings";
import type { UiStrings } from "@/lib/ui-strings";

const SAMPLE_URL = `https://www.youtube.com/watch?v=${SAMPLE_VIDEO_ID}`;

type ToolState = "idle" | "working" | "success";

type RawLine = { t: number; text?: string; orig?: string };

// The bundled sample vocabulary list — the tool's own working output, shown
// as soon as the page loads and reused by the sample action. `sample: true`
// keeps it labelled as a demo, separate from a customer run.
function buildSampleResult(): SheetResult {
  const lines: SheetLine[] = SAMPLE_LINES.map((line) => ({ ...line }));
  return {
    videoId: SAMPLE_VIDEO_ID,
    title: SAMPLE_TITLE,
    sample: true,
    originalLang: "es",
    translationLang: null,
    lines,
    vocab: pickVocab(lines, 12),
  };
}

export default function VocabListTool({ ui }: { ui: UiStrings }) {
  const [url, setUrl] = useState(SAMPLE_URL);
  const [state, setState] = useState<ToolState>("idle");
  const [stage, setStage] = useState(0);
  const [pct, setPct] = useState(0);
  const [result, setResult] = useState<SheetResult | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [errorCode, setErrorCode] = useState<string | undefined>(undefined);
  const [copied, setCopied] = useState(false);
  const abortRef = useRef<AbortController | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Show the sample vocabulary list as the visible output from first paint,
  // so the sample control always has a result on the page to verify.
  useEffect(() => {
    setResult((current) => current ?? buildSampleResult());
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
        // The message itself is this run's output; keep the earlier list on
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
      setResult(null);
      setState("working");
      setStage(0);
      setPct(20);
      try {
        let lines: SheetLine[];
        let title: string;
        let videoId: string;
        if (parsed.videoId === SAMPLE_VIDEO_ID) {
          setPct(60);
          setStage(1);
          const sample = buildSampleResult();
          lines = sample.lines;
          title = sample.title;
          videoId = sample.videoId;
        } else {
          const track = await fetchCaptionTrack(parsed.videoId, "", controller.signal);
          setPct(62);
          setStage(1);
          lines = (track.lines as RawLine[]).map((line) => ({
            t: line.t,
            orig: line.orig ?? line.text ?? "",
            trans: "",
          }));
          title = track.title;
          videoId = parsed.videoId;
        }
        setPct(100);
        setStage(2);
        setResult({
          videoId,
          title,
          sample: parsed.videoId === SAMPLE_VIDEO_ID,
          originalLang: "",
          translationLang: null,
          lines,
          vocab: pickVocab(lines, 12),
        });
        setState("success");
      } catch (error) {
        if ((error as Error)?.name === "AbortError") return;
        fail(error instanceof EngineError ? error.code : "fetch-failed");
      }
    },
    [url, ui, fail],
  );

  const csv = useMemo(() => (result ? toVocabListCsv(result.vocab) : ""), [result]);

  const csvFile = useMemo(() => {
    if (!result) return null;
    return {
      name: "vocabulary-list.csv",
      url: URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" })),
    };
  }, [result, csv]);
  useEffect(() => () => {
    if (csvFile) URL.revokeObjectURL(csvFile.url);
  }, [csvFile]);

  const copyCsv = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(csv);
    } catch {
      const area = document.createElement("textarea");
      area.value = csv;
      document.body.appendChild(area);
      area.select();
      document.execCommand("copy");
      area.remove();
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  }, [csv]);

  const stageLabel = [ui.stageFetch, ui.stageSplit][Math.min(stage, 1)];

  return (
    <section
      className="ss-tool"
      id="vocab-tool"
      data-capability="vocab-list"
      data-operation="tool-spec"
      data-state={state}
      data-error={errorCode}
      aria-label={ui.vtToolName}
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
            <label className="ss-field-label" htmlFor="vocab-url">
              {ui.ssUrlLabel}
            </label>
            <input
              ref={inputRef}
              id="vocab-url"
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
              data-jtbd-action="build-vocab-list"
              aria-disabled={url.trim() ? undefined : "true"}
              aria-busy={state === "working" || undefined}
              onClick={(event) => {
                if (!url.trim()) {
                  event.preventDefault();
                  inputRef.current?.focus();
                }
              }}
            >
              {state === "working" ? ui.vtRunWorking : url.trim() ? ui.vtRun : ui.vtRunNotReady}
            </button>
          </div>
          <p className="ss-tool-hint">{ui.vtHint}</p>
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
              {ui.vtSample}
            </button>
          </p>
        </form>
        {errorMsg ? (
          <p className="ss-error" data-tool-output role="alert">
            {errorMsg}
          </p>
        ) : null}
      </div>

      {state === "working" ? (
        <div className="ss-tool-part" role="status">
          <p className="ss-progress-label" id="vt-stage">
            {stageLabel}
          </p>
          <div
            className="ss-progress-track"
            role="progressbar"
            aria-labelledby="vt-stage"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={pct}
          >
            <span className="ss-progress-fill" style={{ "--p": `${pct}%` } as React.CSSProperties} />
          </div>
        </div>
      ) : null}

      {result ? (
        <div className="ss-tool-part ss-result" data-tool-output>
          <div className="ss-result-head">
            <p className="ss-result-title">{result.title}</p>
            <div className="ss-result-meta">
              <span className="ss-chip">{formatMessage(ui.vtWordsChip, { n: result.vocab.length })}</span>
              <span className="ss-chip">{ui.vtCsvChip}</span>
            </div>
          </div>

          {result.sample ? <p className="ss-replay-note">{ui.replaySampleNote}</p> : null}

          <ol className="pt-lines">
            {result.vocab.map((item, i) => (
              <li key={`${item.word}-${i}`}>
                <a
                  className="ss-line-btn"
                  href={`https://www.youtube.com/watch?v=${result.videoId}&t=${Math.floor(item.firstT)}s`}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={formatMessage(ui.replayRowLabel, { time: formatClock(item.firstT) })}
                >
                  <span className="ss-ts">{formatStamp(item.firstT)}</span>
                  <span className="pt-text">
                    <strong>{item.word}</strong> — {item.sentence}
                  </span>
                </a>
              </li>
            ))}
          </ol>

          <div className="ss-actions">
            <button type="button" className="ss-secondary" onClick={() => void copyCsv()}>
              {copied ? ui.copied : ui.vtCopy}
            </button>
            {csvFile ? (
              <a className="ss-secondary" href={csvFile.url} download={csvFile.name}>
                {ui.vtDlCsv}
              </a>
            ) : null}
          </div>
        </div>
      ) : null}
    </section>
  );
}
