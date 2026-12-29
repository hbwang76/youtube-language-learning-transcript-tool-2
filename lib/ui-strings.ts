// Every word the site's own code writes for a visitor — tool labels,
// states, errors, aria-labels and the chrome's words — lives here, by key.
// Pages pass uiStringsFor(config.language) to their client tools as props;
// a client component never reads lib/site-config. The site ships English
// today; a second language adds another object with the same keys.

export type UiStrings = typeof en;

export function uiStringsFor(_language: string): UiStrings {
  return en;
}

/** "{n} sentences" → "12 sentences"; unknown slots stay as written. */
export function formatMessage(template: string, values: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (whole, key: string) =>
    key in values ? String(values[key]) : whole,
  );
}

const en = {
  // chrome
  skipToContent: "Skip to content",
  menuLabel: "Menu",
  accountLabel: "Account",

  // study-sheet tool (the home page's tool)
  ssToolName: "Study sheet builder",
  ssUrlLabel: "YouTube video link",
  ssUrlPlaceholder: "https://www.youtube.com/watch?v=…",
  ssRun: "Make my study sheet",
  ssRunNotReady: "Paste a YouTube link to start",
  ssRunWorking: "Building your study sheet…",
  ssHint: "Runs free in your browser. No account, and nothing is uploaded.",
  ssSample: "Try a sample sheet",
  ssTranslateLabel: "Translate the sheet to",
  ssLangHint:
    "Uses YouTube's own auto-translated captions when the video has them. If none exist for that language, the second column says so.",
  moreOptionsLabel: "More options",
  progressLabel: "Building your study sheet",
  stageFetch: "Reading the video's captions…",
  stageSplit: "Splitting the captions into sentences…",
  stageVocab: "Pulling the study vocabulary…",
  stepLink: "Link checked",
  stepCaptions: "Captions read",
  stepSentences: "Sentences split",
  stepVocab: "Vocabulary pulled",
  colOriginal: "Transcript",
  colTranslation: "Translation",
  replayRowLabel: "Open this sentence in the video at {time}",
  replayRegionLabel: "Clip replay",
  replaySampleNote:
    "The sample sheet is text only. Paste your own link and every line opens that moment in the video.",
  replayHint: "Tap any line to open that moment of the video.",
  vocabHead: "Vocabulary from this video",
  vocabTimes: "×{n}",
  noTranslation:
    "YouTube offers no auto-translated captions for this video right now, so this column shows the original line.",
  copy: "Copy sheet",
  copied: "Copied",
  copyLabel: "Copy the sheet",
  dlTxt: "Download .txt",
  dlAnki: "Export to Anki",
  dlCsv: "Export CSV",
  sentencesChip: "{n} sentences",
  aiLine:
    "The free sheet is built entirely on your device; cloud AI sentence explanations come with the paid plans.",
  aiLink: "See the plans",
  errorPrefix: "Error:",
  errInvalid:
    "That doesn't look like a YouTube link. Paste a full address like https://www.youtube.com/watch?v=… or https://youtu.be/…",
  errNoCaptions:
    "This video has no readable captions, so there is nothing to study. Try another video with captions turned on.",
  errNetwork:
    "The caption reader could not be reached. Check your connection and try again.",
  errUpstream:
    "The captions did not come back from YouTube. Try again in a minute, or pick another video.",
  errMissing:
    "YouTube does not know this video. Check the link — it may be private, removed or mistyped.",

  // plain-transcript tool (the transcript tool page)
  ptToolName: "Transcript reader",
  ptRun: "Get the transcript",
  ptRunNotReady: "Paste a YouTube link to start",
  ptRunWorking: "Fetching the transcript…",
  ptHint: "Reads the video's public captions on your device. Free, no sign-up.",
  ptSample: "Try a sample transcript",
  ptCopy: "Copy transcript",
  ptDlTxt: "Download .txt",

  // closing bands
  closingHomeTitle: "Your next video, ready to study",
  closingHomeLine:
    "One paste, one click. The sheet is built right here in your browser and stays on your device.",
  closingToolTitle: "A transcript for whatever you are watching",
  closingToolLine:
    "Every line comes back with its timestamp — copy it or take the file with you.",

  // vocabulary tool (the YouTube subtitles vocabulary list page)
  vtToolName: "Vocabulary list builder",
  vtRun: "Build your vocabulary list",
  vtRunNotReady: "Paste a YouTube link to start",
  vtRunWorking: "Building your vocabulary list…",
  vtHint: "Reads the video's public subtitles on your device. Free, no sign-up.",
  vtSample: "Try a sample list",
  vtCopy: "Copy CSV",
  vtDlCsv: "Download .csv",
  vtWordsChip: "{n} words",
  vtCsvChip: "CSV",
  vtFaqTitle: "Questions about the vocabulary list",
  closingVocabTitle: "A vocabulary list from your next video",
  closingVocabLine:
    "One paste, one CSV. The list is built right here in your browser and stays on your device.",
  // contact form
  contactEmailLabel: "Your email",
  contactEmailHint: "We reply to this address.",
  contactMessageLabel: "Your message",
  contactMessageHint: "What broke, what you expected, or what you would like built.",
  contactSubmit: "Send message",
  contactSending: "Sending…",
  contactStatusSent: "Thanks — your message is saved, and we reply by email.",
  contactStatusError: "Error: the message could not be saved. Please try again in a minute.",
  contactStatusLimited: "Too many messages from this connection just now — please try again in an hour.",
  contactStatusInvalid: "The form needs a message, and the email address to reply to.",
  planComingSoon: "Coming soon",
  ctaFreeSheet: "Build a free study sheet",
};
