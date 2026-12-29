// The tool's bundled sample: the transcript of a short, original study video
// about learning languages with video, in Spanish with its English line-by-line
// rendering — the same script the site's pages are written in. It backs the
// sample URL https://www.youtube.com/watch?v=sample so the tool can show a real
// finished sheet before a visitor pastes their own link, and it is labelled as
// the site's sample everywhere it is shown.
export const SAMPLE_VIDEO_ID = "sample";

export interface SampleLine {
  /** Start of the line, milliseconds. */
  t: number;
  /** Duration of the line, milliseconds. */
  d: number;
  /** Original (Spanish) text. */
  orig: string;
  /** Line as rendered in the translation column (English). */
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
    orig: "Bienvenidos de nuevo al canal.",
    trans: "Welcome back to the channel.",
    vocab: {},
  },
  {
    t: 12000,
    d: 6900,
    orig: "Hoy vamos a hablar de cómo aprender un idioma con videos.",
    trans: "Today we are going to talk about how to learn a language with videos.",
    vocab: { idioma: "language" },
  },
  {
    t: 19500,
    d: 6500,
    orig: "El primer paso es elegir un video que de verdad disfrutes.",
    trans: "The first step is to pick a video you actually enjoy.",
    vocab: {},
  },
  {
    t: 26400,
    d: 7300,
    orig: "El disfrute mantiene la rutina, y la rutina es lo que hace que el aprendizaje arraigue.",
    trans: "Enjoyment keeps the routine alive, and routine is what makes learning stick.",
    vocab: { rutina: "routine" },
  },
  {
    t: 34100,
    d: 6400,
    orig: "Mira el video una vez por la historia y otra por el idioma.",
    trans: "Watch the video once for the story, and once for the language.",
    vocab: {},
  },
  {
    t: 40900,
    d: 7100,
    orig: "En la segunda pasada, anota cada palabra que te frene.",
    trans: "On the second pass, write down every word that slows you down.",
    vocab: {},
  },
  {
    t: 48400,
    d: 7400,
    orig: "Una palabra en contexto se recuerda mucho mejor que una palabra en una lista.",
    trans: "A word in context is much easier to remember than a word in a list.",
    vocab: { contexto: "context" },
  },
  {
    t: 56200,
    d: 6500,
    orig: "Convierte esas palabras en tarjetas y repásalas mañana.",
    trans: "Turn those words into flashcards and review them tomorrow.",
    vocab: { tarjetas: "flashcards", repásalas: "review them" },
  },
  {
    t: 63100,
    d: 6900,
    orig: "Un repaso diario breve vence a una sesión larga una vez al mes.",
    trans: "Small daily review beats one long session every month.",
    vocab: {},
  },
];
