/**
 * Lesson: collocations out of the box -- module 13, lecture 7 (D182).
 *
 * Exercises 54-55 count O11, E11 and their ratio by hand. Here the package quanteda does
 * the same on the whole day, and the student sets its parameters and sees the list change:
 *
 *   split_hyphens  TRUE cuts "neo-KRS" into "neo" and "krs", so "neo" tops the list; it also
 *                  cuts the case endings of "KRS-u" and "KRS-ie" into words "u" and "ie".
 *                  FALSE keeps "neo-krs" as one word, and "neo" is gone.
 *   window         2, 5 or 10 words: a wide window brings the topic of the debate
 *                  ("sędziów" 10 -> 20 cases, "sądu", "konstytucji").
 *   measure        "lr" is G2 (the lecture's test), "chi2" quanteda's default, "pmi" puts
 *                  words seen once or three times on top (exercise 55's rare-word trap).
 *
 * The recipe is quanteda's own for the collocates of a target word: keep the windows around
 * "krs" (tokens_keep), drop the word itself, take the rest of the text (tokens_remove with
 * the same window), stack both as one dfm and compare them with textstat_keyness. The
 * trainer has neither the transcript nor quanteda: the stubs in src/core/builtins/quanteda.js
 * check the recipe and answer with the first 60 rows of the real output for each of the 18
 * settings (quanteda 4.5.1, quanteda.textstats 0.97.2, WSL R, scratchpad q56b.R). The setup
 * says so; `mowy$tekst` holds labels instead of the speeches.
 */

import { typedIn } from './schema.js';
import { isAtomic, rLength } from '../core/rvalue.js';

const SETUP = `# W RStudio: mowy <- read.csv("sejm_mowy.csv")
# Strona nie ma tekstów mów (są w laboratorium 4):
# w kolumnie tekst są tylko etykiety, a quanteda
# odpowiada wynikiem policzonym na prawdziwych mowach
# (60 pierwszych wierszy wyniku)
mowy <- data.frame(tekst = paste("mowa", 1:133))`;

const tokensCode = (split = 'TRUE') => `tokeny <- tokens(mowy$tekst, remove_punct = TRUE,
                 split_hyphens = ${split}) |>
  tokens_tolower()`;
const windowsCode = (w = 5) => `w_oknie <- tokens_keep(tokeny, "krs", window = ${w}) |>
  tokens_remove("krs")
poza <- tokens_remove(tokeny, "krs", window = ${w})
macierz <- rbind(dfm(w_oknie), dfm(poza))`;
const keynessCode = (m = '"lr"') => `wynik <- textstat_keyness(macierz,
  target = seq_len(ndoc(w_oknie)),
  measure = ${m})`;
const recipe = ({ split = 'TRUE', w = 5, m = '"lr"' } = {}) => `${tokensCode(split)}
${windowsCode(w)}
${keynessCode(m)}`;
const HEAD = 'head(wynik, 8)';
const SOLUTION = `${recipe({ w: 10 })}
wynik$n_target[wynik$feature == "sędziów"]`;

const number = (value) => (value && isAtomic(value) && rLength(value) === 1 ? Number(value.values[0]) : NaN);

/** "sędziów" in the windows of 10 words: 20 cases. */
function check({ value, code }) {
  if (typedIn(code)) return { ok: false, reason: 'typed' };
  return number(value) === 20 ? { ok: true } : { ok: false, reason: 'wrong-value' };
}
check.compare = {};

export const txtQuanteda = {
  id: 'txt-quanteda',
  module: 13,
  lecture: 7,
  requires: ['txt-pairs'],
  title: 'Kolokacje z pakietu',
  setup: SETUP,

  scenes: [
    {
      say: 'Pakiet **quanteda** liczy kolokacje sam. Najpierw tnie 133 mowy na słowa, małymi literami.',
      code: `${tokensCode()}\ntokeny`,
      pick: 'tokens(mowy$tekst, remove_punct = TRUE,\n                 split_hyphens = TRUE)',
    },
    {
      say: '`tokens_keep()` zostawia okna pięciu słów wokół „krs”, a `tokens_remove()` resztę tekstu.',
      code: `${tokensCode()}\n${windowsCode()}\nmacierz`,
      pick: 'rbind(dfm(w_oknie), dfm(poza))',
    },
    {
      say: '`textstat_keyness()` porównuje okna z resztą miarą **G2**, czyli `"lr"`. Na górze „neo”.',
      code: `${recipe()}\n${HEAD}`,
      pick: HEAD,
    },
    {
      say: 'A „u” i „ie”? To końcówki „KRS-u” i „KRS-ie”, odcięte, bo `split_hyphens = TRUE`.',
      code: `${recipe()}\n${HEAD}`,
      pick: HEAD,
    },
    {
      say: 'Przy `FALSE` „neo-krs” zostaje jednym słowem i „neo” znika. Na górze jest „wyboru”.',
      code: `${recipe({ split: 'FALSE' })}\n${HEAD}`,
      pick: HEAD,
    },
    {
      say: 'Okno 10 słów łapie temat debaty: w górę idą „sędziów”, „sądu” i „konstytucji”.',
      code: `${recipe({ w: 10 })}\nhead(wynik, 10)`,
      pick: 'head(wynik, 10)',
    },
    {
      say: 'Miara `"pmi"` daje na górę słowa, które padły 3 razy albo raz. G2 waży liczbę przypadków.',
      code: `${recipe({ m: '"pmi"' })}\n${HEAD}`,
      pick: HEAD,
    },
  ],

  play: {
    say: 'Twoja kolej. Zmieniaj okno (2, 5, 10), `split_hyphens` i miarę („lr”, „chi2”, „pmi”).',
    code: `${recipe({ w: 2 })}\n${HEAD}`,
    chips: [
      `${recipe({ m: '"chi2"' })}\n${HEAD}`,
      `${recipe()}\nwynik[wynik$n_target >= 10, ]`,
      `${recipe()}\nwynik[wynik$feature == "w", ]`,
    ],
  },

  task: {
    prompt: 'Ustaw okno 10 słów. Ile razy „sędziów” stoi w oknach wokół „krs”? Niech poda to kod.',
    starter: `${recipe()}\n`,
    check,
    solution: SOLUTION,
    hints: [
      'Okno ustawiasz w dwóch miejscach: w `tokens_keep()` i w `tokens_remove()`. Wpisz tam 10.',
      'Liczba w oknach to kolumna `n_target`: `wynik$n_target[wynik$feature == "sędziów"]`.',
    ],
    messages: {
      typed: 'Liczba ma wyjść z kodu. Wybierz ją z kolumny `n_target`.',
      narrow: 'To wynik dla okna 5 słów. Zmień `window` na 10 w obu miejscach.',
      reference: 'To `n_reference`, liczba poza oknami. W oknach jest `n_target`.',
      score: 'To miara G2, a nie liczba. Ile razy, mówi kolumna `n_target`.',
      several: 'To kilka liczb naraz. Wybierz wiersz słowa „sędziów”.',
      general: 'Jeszcze nie to. Ustaw okno 10 i wybierz `n_target` w wierszu „sędziów”.',
    },
    success: 'Dobrze. Przy oknie 10 słów „sędziów” stoi tam 20 razy.',
    note: 'W laboratorium te parametry ustawiasz na całych mowach. Strona pamięta tylko 60 pierwszych wierszy wyniku.',

    nearMisses: [
      { name: 'window left at 5', expect: 'narrow', code: `${recipe()}\nwynik$n_target[wynik$feature == "sędziów"]` },
      { name: 'outside the windows', expect: 'reference', code: `${recipe({ w: 10 })}\nwynik$n_reference[wynik$feature == "sędziów"]` },
      { name: 'the score', expect: 'score', code: `${recipe({ w: 10 })}\nwynik$G2[wynik$feature == "sędziów"]` },
      { name: 'the whole column', expect: 'several', code: `${recipe({ w: 10 })}\nhead(wynik$n_target)` },
      { name: 'a number typed in', expect: 'typed', code: '20' },
    ],

    diagnose({ value, code, result }) {
      if (result?.reason === 'typed' && typedIn(code)) return 'typed';
      if (!value || !isAtomic(value)) return 'general';
      if (rLength(value) > 1) return 'several';
      const x = number(value);
      if (x === 10) return 'narrow';
      if (x === 114 || x === 124) return 'reference';
      if (Math.abs(x - 15.5075) < 0.01 || Math.abs(x - 6.0126) < 0.01) return 'score';
      return 'general';
    },
  },
};

export default txtQuanteda;
