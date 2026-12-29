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

type ToolState = "idle" | "working" | "success" | "error";

export default function PlainTranscriptTool({ ui }: { ui: UiStrings }) {
  const [url, setUrl] = useState(SAMPLE_URL);
  const [state, setState] = useState<ToolState>("idle");
  const [stage, setStage] = useState(0);
  const [pct, setPct] = useState(0);
  const [result, setResult] = useState<SheetResult | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [errorCode, setErrorCode] = useState<string | undefined>(undefined);
  const [replay, setReplay] = useState<number | null>(null);
  const [copied, setCopied] = useState(false);
  const abortRef = useRef<AbortController | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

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
      setState("error");
    },
    [ui],
  );

  const run = useCallback(
    async (rawUrl?: string) => {
      const value = (rawUrl ?? url).trim();
      const parsed = parseYouTubeUrl(value);
      if (!parsed) {
        setErrorMsg(`${ui.errorPrefix} ${ui.errInvalid}`);
        setErrorCode("invalid_url");
        setResult(null);
        setReplay(null);
        setState("error");
        return;
      }
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;
      setErrorMsg(null);
      setErrorCode(undefined);
      setCopied(false);
      setResult(null);
      setReplay(null);
      setState("working");
      setStage(0);
      setPct(20);
      try {
        let lines: SheetResult;
        if (parsed.videoId === SAMPLE_VIDEO_ID) {
          setPct(60);
          setStage(1);
          lines = {
            videoId: SAMPLE_VIDEO_ID,
            title: SAMPLE_TITLE,
            sample: true,
            originalLang: "en",
            translationLang: null,
            lines: SAMPLE_LINES.map((l) => ({ t: l.t, orig: l.orig, trans: "" })),
            vocab: [],
          };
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
          <p className="ss-error" data-tool-error role="alert">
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

          {replay !== null ? (
            <div className="ss-replay" role="region" aria-label={ui.replayRegionLabel}>
              {result.sample ? (
                <p className="ss-replay-note">{ui.replaySampleNote}</p>
              ) : (
                <iframe
                  key={replay}
                  src={`https://www.youtube-nocookie.com/embed/${result.videoId}?start=${Math.floor(replay / 1000)}&autoplay=1&rel=0&cc_load_policy=1`}
                  title={`${ui.replayRegionLabel} — ${formatClock(replay)}`}
                  allow="autoplay; encrypted-media; picture-in-picture"
                  allowFullScreen
                />
              )}
              <div>
                <button type="button" className="ss-quiet" onClick={() => setReplay(null)}>
                  {ui.replayClose}
                </button>
              </div>
            </div>
          ) : null}

          <div className="ss-split">
            <div className="ss-col" style={{ gridColumn: "1 / -1" }}>
              <ol className="pt-lines">
                {result.lines.map((line, i) => (
                  <li key={i}>
                    <button
                      type="button"
                      className="ss-line-btn"
                      onClick={() => setReplay(line.t)}
                      aria-label={formatMessage(ui.replayRowLabel, { time: formatClock(line.t) })}
                    >
                      <span className="ss-ts">{formatStamp(line.t)}</span>
                      <span className="pt-text">{line.orig}</span>
                    </button>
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
