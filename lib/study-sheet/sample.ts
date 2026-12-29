// The tool's bundled sample: the transcript of a short, original study video
// about learning languages with video, with its Chinese line-by-line rendering.
// It backs the sample URL https://www.youtube.com/watch?v=sample so the tool
// can show a real finished sheet before a visitor pastes their own link, and it
// is labelled as the site's sample everywhere it is shown.
export const SAMPLE_VIDEO_ID = "sample";

export interface SampleLine {
  /** Start of the line, milliseconds. */
  t: number;
  /** Duration of the line, milliseconds. */
  d: number;
  /** Original (English) text. */
  orig: string;
  /** Line as rendered in the translation column (Chinese). */
  trans: string;
  /** Words the sheet highlights as worth learning, with their glosses. */
  vocab: Record<string, string>;
}

export const SAMPLE_TITLE = "Learn a language with videos (sample)";
export const SAMPLE_AUTHOR = "Study Sheet Sample";

export const SAMPLE_LINES: SampleLine[] = [
  {
    t: 4000,
    d: 7600,
    orig: "Welcome back to the channel.",
    trans: "欢迎回到本频道。",
    vocab: {},
  },
  {
    t: 12000,
    d: 6900,
    orig: "Today we are going to talk about how to learn a language with videos.",
    trans: "今天我们要谈谈怎样用视频学一门语言。",
    vocab: { language: "语言" },
  },
  {
    t: 19500,
    d: 6500,
    orig: "The first step is to pick a video you actually enjoy.",
    trans: "第一步，挑一个你真正喜欢的视频。",
    vocab: {},
  },
  {
    t: 26400,
    d: 7300,
    orig: "Enjoyment keeps the routine alive, and routine is what makes learning stick.",
    trans: "乐趣让习惯得以持续，而习惯正是让学习扎根的原因。",
    vocab: { routine: "惯例；习惯" },
  },
  {
    t: 34100,
    d: 6400,
    orig: "Watch the video once for the story, and once for the language.",
    trans: "第一遍看故事，第二遍看语言。",
    vocab: {},
  },
  {
    t: 40900,
    d: 7100,
    orig: "On the second pass, write down every word that slows you down.",
    trans: "第二遍时，写下每一个拖慢你的词。",
    vocab: {},
  },
  {
    t: 48400,
    d: 7400,
    orig: "A word in context is much easier to remember than a word in a list.",
    trans: "放在上下文里的词，比词表里的词容易记住得多。",
    vocab: { context: "上下文" },
  },
  {
    t: 56200,
    d: 6500,
    orig: "Turn those words into flashcards and review them tomorrow.",
    trans: "把这些词做成单词卡，明天复习一遍。",
    vocab: { flashcards: "单词卡", review: "复习" },
  },
  {
    t: 63100,
    d: 6900,
    orig: "Small daily review beats one long session every month.",
    trans: "每天少量复习，胜过每月一次长时间学习。",
    vocab: {},
  },
];
