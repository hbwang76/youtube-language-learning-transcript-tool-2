"use client";

// The plain-transcript tool: the same caption engine set to its plainest
// output — every sentence of a public YouTube video with its timestamp,
// copyable and downloadable as a text file. Runs on the visitor's device;
// only the caption read goes through the site's same-origin relay.

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  EngineError,
  SAMPLE_VIDEO_ID,
  fetchCaptionTrack,
  formatClock,
  formatStamp,
  parseYouTubeUrl,
  toPlainTranscript,
} from "@/lib/study-sheet/engine";
import type { SheetResult } from "@/lib/study-sheet/engine";
import { SAMPLE_LINES, SAMPLE_TITLE } from "@/lib/study-sheet/sample";
import { formatMessage } from "@/lib/ui-strings";
import type { UiStrings } from "@/lib/ui-strings";

const SAMPLE_URL = `https://www.youtube.com/watch?v=${SAMPLE_VIDEO_ID}`;

type ToolState = "idle" | "working" | "success";

// The bundled sample transcript — the tool's own working output, shown as
// soon as the page loads and reused by the sample action. `sample: true`
// keeps it labelled as a demo, separate from a customer run.
function buildSampleResult(): SheetResult {
  return {
    videoId: SAMPLE_VIDEO_ID,
    title: SAMPLE_TITLE,
    sample: true,
    originalLang: "es",
    translationLang: null,
    lines: SAMPLE_LINES.map((l) => ({ t: l.t, orig: l.orig, trans: "" })),
    vocab: [],
  };
}

export default function PlainTranscriptTool({ ui }: { ui: UiStrings }) {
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

  // Show the sample transcript as the visible output from first paint, so
  // the sample control always has a result on the page to verify.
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
        // The message itself is this run's output; keep the earlier
        // transcript on screen rather than wiping it under the visitor.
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
        let lines: SheetResult;
        if (parsed.videoId === SAMPLE_VIDEO_ID) {
          setPct(60);
          setStage(1);
          lines = buildSampleResult();
        } else {
          const track = await fetchCaptionTrack(parsed.videoId, "", controller.signal);
          setPct(62);
          setStage(1);
          lines = { ...track, translationLang: null, vocab: [] };
        }
        setPct(100);
        setStage(2);
        setResult(lines);
        setState("success");
      } catch (error) {
        if ((error as Error)?.name === "AbortError") return;
        fail(error instanceof EngineError ? error.code : "fetch-failed");
      }
    },
    [url, ui, fail],
  );

  const plainText = useMemo(
    () => (result ? toPlainTranscript(result.lines, true) : ""),
    [result],
  );
  const txtFile = useMemo(() => {
    if (!result) return null;
    return {
      name: "transcript.txt",
      url: URL.createObjectURL(new Blob([plainText], { type: "text/plain;charset=utf-8" })),
    };
  }, [result, plainText]);
  useEffect(() => () => {
    if (txtFile) URL.revokeObjectURL(txtFile.url);
  }, [txtFile]);

  const copyTranscript = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(plainText);
    } catch {
      const area = document.createElement("textarea");
      area.value = plainText;
      document.body.appendChild(area);
      area.select();
      document.execCommand("copy");
      area.remove();
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  }, [plainText]);

  const stageLabel = [ui.stageFetch, ui.stageSplit][Math.min(stage, 1)];

  return (
    <section
      className="ss-tool"
      id="transcript-tool"
      data-capability="plain-transcript"
      data-operation="tool-spec"
      data-state={state}
      data-error={errorCode}
      aria-label={ui.ptToolName}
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
            <label className="ss-field-label" htmlFor="transcript-url">
              {ui.ssUrlLabel}
            </label>
            <input
              ref={inputRef}
              id="transcript-url"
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
              data-jtbd-action="read-transcript"
              aria-disabled={url.trim() ? undefined : "true"}
              aria-busy={state === "working" || undefined}
              onClick={(event) => {
                if (!url.trim()) {
                  event.preventDefault();
                  inputRef.current?.focus();
                }
              }}
            >
              {state === "working" ? ui.ptRunWorking : url.trim() ? ui.ptRun : ui.ptRunNotReady}
            </button>
          </div>
          <p className="ss-tool-hint">{ui.ptHint}</p>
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
              {ui.ptSample}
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
          <p className="ss-progress-label" id="pt-stage">
            {stageLabel}
          </p>
          <div
            className="ss-progress-track"
            role="progressbar"
            aria-labelledby="pt-stage"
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
              <span className="ss-chip">{formatMessage(ui.sentencesChip, { n: result.lines.length })}</span>
            </div>
          </div>

          {result.sample ? <p className="ss-replay-note">{ui.replaySampleNote}</p> : null}

          <div className="ss-split">
            <div className="ss-col" style={{ gridColumn: "1 / -1" }}>
              <ol className="pt-lines">
                {result.lines.map((line, i) => (
                  <li key={i}>
                    <a
                      className="ss-line-btn"
                      href={`https://www.youtube.com/watch?v=${result.videoId}&t=${Math.floor(line.t)}s`}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={formatMessage(ui.replayRowLabel, { time: formatClock(line.t) })}
                    >
                      <span className="ss-ts">{formatStamp(line.t)}</span>
                      <span className="pt-text">{line.orig}</span>
                    </a>
                  </li>
                ))}
              </ol>
            </div>
          </div>

          <div className="ss-actions">
            <button type="button" className="ss-secondary" onClick={() => void copyTranscript()}>
              {copied ? ui.copied : ui.ptCopy}
            </button>
            {txtFile ? (
              <a className="ss-secondary" href={txtFile.url} download={txtFile.name}>
                {ui.ptDlTxt}
              </a>
            ) : null}
          </div>
        </div>
      ) : null}
    </section>
  );
}
