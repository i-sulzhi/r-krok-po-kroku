/**
 * Lesson: words in company -- module 13, lecture 7 (D154, rebuilt in D181).
 *
 * What a collocation is, before any measure: words that stand together more often than
 * chance would put them. The lesson opens with real collocations of the transcript of
 * 2023-12-20 and how often each pair occurs (WSL R, scratchpad pairs54.R): "trybunał
 * konstytucyjny" 60, "krajowa rada sądownictwa" 109, "wymiar sprawiedliwości" 43, "neo-krs"
 * 33, "media publiczne" 26, "węgiel kamienny" 12 (all forms, lower case).
 *
 * Then four real sentences of that day, one word per row, and a window of two words
 * either side of "trybunał" within the sentence. Every word falls into one of four cells
 * of a 2x2 table: is it "konstytucyjny" or another word, does it stand in a window or
 * outside. The cells and their sums carry the names used in the literature (Evert): O11
 * the observed count in row 1, column 1; R1 the sum of row 1; C1 the sum of column 1; N
 * all words; E11 the count expected by chance, R1 * C1 / N. Exercise 55 then uses the
 * same names on the full transcript.
 *
 * Until D181 the example was "w" next to "krs" (O11 1, E11 1.2): the author reported that
 * students saw no sense in that pair, so the lesson now shows a pair everyone knows as a
 * phrase, and the task asks about "krs", a word of the debate that does not stand next to
 * "trybunał". "w" as the frequent non-collocation stays in exercise 55.
 *
 * Scenes 3-6 are a diagram, not code (D157). The window flags are typed in the setup;
 * computed in R from the positions of "trybunał" within each sentence they come out the
 * same (pairs54.R): N 33, C1 9; "konstytucyjny" R1 3, O11 3, E11 0.82; "krs" R1 2, O11 0,
 * E11 0.55.
 */

import { typedIn } from './schema.js';
import { isAtomic, rLength } from '../core/rvalue.js';

const SETUP = `# Cztery zdania z Sejmu, słowo w wierszu. okno = TRUE,
# gdy słowo stoi najwyżej dwa miejsca od „trybunał”
tekst <- data.frame(
  slowo = c("tak", "trybunał", "konstytucyjny", "został",
            "zniszczony", "przez", "prawo", "i",
            "sprawiedliwość",
            "nie", "sąd", "najwyższy", "nie", "żaden",
            "inny", "organ", "tylko", "trybunał",
            "konstytucyjny",
            "poprzednia", "krs", "działała", "niezgodnie",
            "z", "konstytucją", "co", "stwierdził",
            "trybunał", "konstytucyjny",
            "krs", "działa", "wbrew", "konstytucji"),
  okno = c(TRUE, FALSE, TRUE, TRUE, FALSE, FALSE, FALSE,
           FALSE, FALSE,
           FALSE, FALSE, FALSE, FALSE, FALSE, FALSE, TRUE,
           TRUE, FALSE, TRUE,
           FALSE, FALSE, FALSE, FALSE, FALSE, FALSE, TRUE,
           TRUE, FALSE, TRUE,
           FALSE, FALSE, FALSE, FALSE)
)`;

// Scene 2 frames the windows on the table, alternating green and blue.
const RING = { flag: 'okno', column: 'slowo', word: 'trybunał', span: 2 };
// Scenes 1 and 3-6 are one diagram (D157): real collocations first, then the chips go
// into the four cells, and O11, the margins and E11 are written on the table.
const PICTURE = { kind: 'window', table: 'tekst', words: 'slowo', flag: 'okno', center: 'trybunał', word: 'konstytucyjny' };
const EXAMPLES = [
  { text: 'trybunał konstytucyjny', n: 60 },
  { text: 'krajowa rada sądownictwa', n: 109 },
  { text: 'wymiar sprawiedliwości', n: 43 },
  { text: 'neo-krs', n: 33 },
  { text: 'media publiczne', n: 26 },
  { text: 'węgiel kamienny', n: 12 },
];
// Scene 7: the same numbers in R. sum() counts TRUE, so R1, C1 and N are three sums.
const IN_R = `w <- tekst$slowo == "konstytucyjny"
R1 <- sum(w)
C1 <- sum(tekst$okno)
N <- nrow(tekst)
R1 * C1 / N`;
const SOLUTION = `w <- tekst$slowo == "krs"
okno <- tekst$okno
R1 <- sum(w)
C1 <- sum(okno)
N <- nrow(tekst)
R1 * C1 / N`;

/** One number, E11 for "krs": 2 * 9 / 33. */
function check({ value, code }) {
  if (typedIn(code)) return { ok: false, reason: 'typed' };
  if (!value || !isAtomic(value) || rLength(value) !== 1) return { ok: false, reason: 'wrong-value' };
  return Math.abs(Number(value.values[0]) - 18 / 33) < 0.006 ? { ok: true } : { ok: false, reason: 'wrong-value' };
}
check.compare = {};

const near = (x, y) => Math.abs(x - y) < 0.006;

export const txtWindow = {
  id: 'txt-window',
  module: 13,
  lecture: 7,
  requires: ['txt-forms'],
  title: 'Słowa w towarzystwie',
  setup: SETUP,

  scenes: [
    {
      say: 'Niektóre słowa chodzą parami, jak **Trybunał Konstytucyjny**. To **kolokacje**.',
      picture: { ...PICTURE, step: 'examples', examples: EXAMPLES },
    },
    {
      say: 'Sprawdźmy to na czterech zdaniach. **Okno** to dwa słowa przed „trybunał” i dwa po.',
      code: 'tekst',
      pick: 'tekst',
      show: { ring: RING },
    },
    {
      say: 'Pytamy o „konstytucyjny”. Każde słowo idzie do **kratki**: w oknie albo poza nim.',
      picture: { ...PICTURE, step: 'cells' },
    },
    {
      say: 'Tyle widzimy: „konstytucyjny” stoi w oknie **3** razy na 3. To **O11** (observed).',
      picture: { ...PICTURE, step: 'o11' },
    },
    {
      say: 'Ile dałby przypadek? Okna to **9 z 33** słów (C1, N). „konstytucyjny” pada 3 razy (R1).',
      picture: { ...PICTURE, step: 'margins' },
    },
    {
      say: 'Losowo stałoby w oknie 3 · 9/33 = **0.8** raza (E11). Stoi 3 razy: to kolokacja.',
      picture: { ...PICTURE, step: 'e11' },
    },
    {
      say: 'W R tabeli nie trzeba budować. `sum()` liczy TRUE, więc R1, C1 i N to trzy sumy.',
      code: IN_R,
      pick: 'R1 * C1 / N',
      tap: 'sum(w)',
    },
  ],

  play: {
    say: 'Twoja kolej. Wpisz inne słowo zamiast „krs” i patrz, ile razy stoi w oknie.',
    keep: '',
    code: `w <- tekst$slowo == "krs"
sum(w & tekst$okno)`,
    chips: [
      'sum(tekst$okno)',
      'tekst$slowo[tekst$okno]',
      'nrow(tekst)',
    ],
  },

  task: {
    prompt: 'Ile wynosi **E11** dla słowa „krs”? Policz R1, C1 i N z tabeli `tekst`.',
    starter: 'w <- tekst$slowo == "krs"\nokno <- tekst$okno\n',
    check,
    solution: SOLUTION,
    hints: [
      'R1 to liczba „krs” w całym tekście, C1 liczba słów w oknach, a N wszystkie słowa.',
      'Policz `sum(w)`, `sum(okno)` i `nrow(tekst)`, a potem `R1 * C1 / N`.',
    ],
    messages: {
      typed: 'Liczba ma wyjść z kodu, nie z klawiatury. Policz R1, C1 i N.',
      count: 'To jedna kratka albo suma wiersza. E11 to dopiero `R1 * C1 / N`.',
      copied: 'To E11 dla „konstytucyjny” ze scen. Słowo „krs” pada 2 razy, więc R1 jest inne.',
      share: 'To udział „krs” w całym tekście, R1 / N. Pomnóż go jeszcze przez C1.',
      margin: 'To C1 albo N, czyli suma kolumny albo wszystkie słowa. Potrzebny jest wzór `R1 * C1 / N`.',
      vector: 'To kilka liczb naraz. Potrzebna jest jedna: `R1 * C1 / N`.',
      general: 'Jeszcze nie to. E11 to R1 * C1 / N, policzone dla „krs”.',
    },
    success: 'Dobrze. E11 = 0.55, a „krs” nie stoi w oknie ani razu.',
    note: 'Te same nazwy, O11, R1, C1, N i E11, są w literaturze o kolokacjach i w następnym ćwiczeniu.',

    nearMisses: [
      { name: 'the cell only', expect: 'count', code: 'w <- tekst$slowo == "krs"\nsum(w & tekst$okno)' },
      { name: 'E11 of the scenes copied', expect: 'copied', code: 'w <- tekst$slowo == "konstytucyjny"\nsum(w) * sum(tekst$okno) / nrow(tekst)' },
      { name: 'R1 / N only', expect: 'share', code: 'w <- tekst$slowo == "krs"\nsum(w) / nrow(tekst)' },
      { name: 'C1 instead', expect: 'margin', code: 'sum(tekst$okno)' },
      { name: 'several numbers', expect: 'vector', code: 'w <- tekst$slowo == "krs"\nc(sum(w), sum(tekst$okno))' },
      { name: 'a number typed in', expect: 'typed', code: '0.55' },
    ],

    diagnose({ value, code, result }) {
      if (result?.reason === 'typed' && typedIn(code)) return 'typed';
      if (!value || !isAtomic(value)) return 'general';
      if (rLength(value) > 1) return 'vector';
      const x = Number(value.values[0]);
      if (x === 0 || x === 2) return 'count';
      if (near(x, 27 / 33) || near(x, 0.8)) return 'copied';
      if (near(x, 2 / 33)) return 'share';
      if (x === 9 || x === 33) return 'margin';
      return 'general';
    },
  },
};

export default txtWindow;
