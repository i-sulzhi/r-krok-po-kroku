/**
 * Lesson: pairs of words, n-grams -- module 15, lecture 9 (D178, D185).
 *
 * D195: the setup holds scene 3's `pary`, so the pair-counting scene is three short steps
 * in one pipe and says why a three-word name matters (its middle word counts twice).
 * D196: the scene draws the conclusion, two overlapping pairs are one trigram, and a
 * "Twoja kolej" chip builds the trigrams with `lead(lemat, 2)`.
 *
 * Exercise 69 of the lecture 9 plan (70 on the site since D182). `lead()` is first shown
 * on the bare column (D194: building the table in the scene's code hid what it does), then
 * puts the next word next to each word, `paste()` makes the pair, `count()` ranks the pairs; lecture 7's
 * O/E tells a phrase from a frequent pair.
 *
 * Three real sentences of 2023-12-20 as udpipe's lemmas (speeches 59, 84 and 83 of the
 * day): 15 words. Silent traps, each a scene:
 *   - without `group_by(zdanie)` the last word of a sentence gets the first word of the
 *     next one ("sprawiedliwość to", "dramat krajowy"); on the whole day 2 663 of 40 766
 *     pairs within a speech cross a sentence end;
 *   - a three-word name is two pairs ("krajowy rada", "rada sądownictwo", 2 each here,
 *     116 and 115 on the day), which count its words twice in a topic model;
 *   - removing the stop words before making the pairs joins words that were not
 *     neighbours: 8 603 of the 20 802 pairs (41%) are pairs that never stand side by side
 *     in the text ("szanowny marszałek" 41, "prawo sprawiedliwość" 32).
 *
 * Whole-day figures from WSL R, all 40 899 lemmas without punctuation, pairs within a
 * sentence (scratchpad ng70.R). O/E = O / (n1 * n2 / N): "to być" 4.2, "nie być" 5.0,
 * "krajowy rada" 260, "trybunał konstytucyjny" 264; the task's "węgiel kamienny" 1 076.
 */

import { typedIn, oneCell } from './schema.js';
import { isAtomic, rLength, isDataFrame } from '../core/rvalue.js';

const ZDANIA = `zdania <- data.frame(
  zdanie = rep(1:3, c(8, 3, 4)),
  lemat = c("konstytucyjny", "krajowy", "rada",
            "sądownictwo", "to", "serce", "wymiar",
            "sprawiedliwość", "to", "być", "dramat",
            "krajowy", "rada", "sądownictwo",
            "funkcjonować"))`;

const SETUP = `# Trzy zdania z Sejmu, 20 grudnia 2023, jako lematy:
# „Konstytucyjna Krajowa Rada Sądownictwa to serce
# wymiaru sprawiedliwości.” „To jest dramat.”
# „Krajowa Rada Sądownictwa funkcjonowała.”
${ZDANIA}
# Wynik sceny 3: każde słowo z następnym w tym samym zdaniu
pary <- zdania |>
  group_by(zdanie) |>
  mutate(nastepne = lead(lemat)) |>
  ungroup()
# Cały dzień: 40899 słów. O to liczba par, n1 i n2
# to liczby pierwszego i drugiego słowa
N <- 40899
pary_dnia <- data.frame(
  para = c("to być", "pani marszałek", "nie być",
           "krajowy rada", "rada sądownictwo",
           "trybunał konstytucyjny"),
  O = c(151, 134, 121, 116, 115, 60),
  n1 = c(923, 245, 616, 126, 145, 101),
  n2 = c(1599, 183, 1599, 145, 151, 92))
wegiel <- data.frame(para = "węgiel kamienny",
                     O = 13, n1 = 38, n2 = 13)`;

const NEXT = 'mutate(zdania, nastepne = lead(lemat))';
const GROUPED = `pary <- zdania |>
  group_by(zdanie) |>
  mutate(nastepne = lead(lemat)) |>
  # koniec grupowania
  ungroup()
pary`;
const PAIRS = `pary |>
  filter(!is.na(nastepne)) |>
  mutate(para = paste(lemat, nastepne)) |>
  count(para, sort = TRUE)`;
const RATIO = `N <- 40899
# E: ile razy para padłaby przez przypadek. Drugie
# słowo to n2 / N wszystkich słów, więc tak często
# stałoby też po pierwszym, które pada n1 razy
E <- pary_dnia$n1 * pary_dnia$n2 / N
data.frame(para = pary_dnia$para,
           OE = round(pary_dnia$O / E, 1))`;
const STOP = `# Tak nie rób: pary zrobione po usunięciu stop słów
# i te z nich, które w tekście nie stały obok siebie.
# Obie liczby policzyliśmy wcześniej w RStudio
wszystkie <- 20802
obce <- 8603
round(100 * obce / wszystkie)`;

const SOLUTION = `E <- wegiel$n1 * wegiel$n2 / N
wegiel$O / E`;

const number = (raw) => {
  const value = oneCell(raw);
  return value && isAtomic(value) && rLength(value) === 1 ? Number(value.values[0]) : NaN;
};
const GOAL = 13 / (38 * 13 / 40899);

/** O/E of "węgiel kamienny": 40899 / 38 = 1076.3. */
function check({ value, code }) {
  if (typedIn(code)) return { ok: false, reason: 'typed' };
  return Math.abs(number(value) - GOAL) < 0.6 ? { ok: true } : { ok: false, reason: 'wrong-value' };
}
check.compare = {};

export const topicNgrams = {
  id: 'topic-ngrams',
  module: 15,
  lecture: 9,
  requires: ['topic-pos'],
  title: 'Pary słów: n-gramy',
  setup: SETUP,

  terms: {
    zdania: {
      name: 'zdania',
      say: 'od teraz to trzy inne zdania z debaty o KRS. Zostały w nich wszystkie słowa, także „to” i „być”: to tekst przed stop listą.',
    },
    marszalek: {
      name: '„pani marszałek”',
      say: 'też stała fraza, ale to zwrot do prowadzącej obrady. W laboratorium taka para odpada, bo do gotowej stop listy dopisujemy zwroty do sali, także słowo „marszałek”.',
    },
    ngram: {
      name: 'n-gram',
      say: 'n słów stojących obok siebie: para to 2-gram (bigram), trójka to 3-gram. Po co? Bez nich „węgiel kamienny” to dla modelu dwa osobne słowa.',
    },
    kolumny: {
      name: 'pary_dnia',
      say: 'sześć wybranych par dnia, policzonych w RStudio. `O` mówi, ile razy para naprawdę padła, `n1` to liczba wystąpień jej pierwszego słowa, a `n2` drugiego.',
    },
    e: {
      name: 'E',
      say: 'ile razy para padłaby przez przypadek: n1 · n2 / N. N to wszystkie słowa dnia, także stop słowa. Duże O/E przy parze, która pada często, to znak frazy (ćwiczenie {ćw:txt-pairs}).',
    },
    po: {
      name: 'dlaczego',
      say: 'gdy z „Prawo i Sprawiedliwość” wypadnie „i”, powstaje para „prawo sprawiedliwość”, której w tekście nie ma. Po usunięciu stop słów dzień ma 20802 pary, a 8603 z nich są właśnie takie.',
    },
    sklejanie: {
      name: 'po co pary',
      say: 'frazę skleja się w jedno słowo, np. `krajowy_rada`: `paste(lemat, nastepne, sep = "_")`. W tabeli dokument × słowo ma wtedy jedną kolumnę.',
    },
  },

  scenes: [
    {
      say: '`lead()` przesuwa kolumnę o jedno miejsce w górę. Na końcu zostaje NA.',
      terms: ['zdania', 'ngram'],
      code: 'lead(zdania$lemat)',
      pick: 'lead(zdania$lemat)',
    },
    {
      say: '`mutate()` stawia obok następne słowo. Ale „sprawiedliwość” dostaje „to” z innego zdania.',
      code: NEXT,
      pick: 'lead(lemat)',
    },
    {
      say: 'Z `group_by(zdanie)` zdania liczą się osobno. Po ostatnim słowie jest NA, nie obce słowo.',
      code: GROUPED,
      pick: 'zdania |>\n  group_by(zdanie) |>\n  mutate(nastepne = lead(lemat))',
    },
    {
      say: 'Dwie pary padają po 2 razy. To kawałki jednej nazwy: Krajowa Rada Sądownictwa.',
      code: PAIRS,
      pick: PAIRS,
    },
    {
      say: 'Wśród najczęstszych par dnia są „to być” i „nie być”. Częsta para to jeszcze nie fraza.',
      terms: ['kolumny', 'marszalek'],
      code: 'pary_dnia',
      pick: 'pary_dnia',
    },
    {
      say: '**O/E**: ile razy częściej niż przez przypadek pada para. „to być” 4,2, „krajowy rada” 260.',
      terms: ['e'],
      code: RATIO,
      pick: 'data.frame(para = pary_dnia$para,\n           OE = round(pary_dnia$O / E, 1))',
    },
    {
      say: 'Pary rób przed stop listą. Po niej 41% par łączy słowa, które w tekście nie stały obok.',
      terms: ['po', 'sklejanie'],
      code: STOP,
      pick: 'round(100 * obce / wszystkie)',
    },
  ],

  play: {
    say: 'Twoja kolej. Zrób trójki z `lead(lemat, 2)` albo pary bez `group_by()`.',
    code: PAIRS,
    chips: [
      `pary |>
  group_by(zdanie) |>
  # 2: przesuń o dwa miejsca, nie o jedno
  mutate(trzecie = lead(lemat, 2)) |>
  ungroup() |>
  filter(!is.na(trzecie)) |>
  mutate(trojka = paste(lemat, nastepne, trzecie)) |>
  count(trojka, sort = TRUE)`,
      `# błąd: pary przechodzą przez granicę zdania,
# np. „sprawiedliwość to” i „dramat krajowy”
zdania |>
  mutate(nastepne = lead(lemat)) |>
  filter(!is.na(nastepne)) |>
  mutate(para = paste(lemat, nastepne)) |>
  count(para, sort = TRUE)`,
      `pary |>
  filter(!is.na(nastepne)) |>
  mutate(para = paste(lemat, nastepne, sep = "_"))`,
      'pary_dnia[pary_dnia$O / (pary_dnia$n1 * pary_dnia$n2 / N) > 100, ]',
    ],
  },

  task: {
    prompt: 'Tabela `wegiel` ma O, n1 i n2 pary „węgiel kamienny”, a `N` jest w pamięci. Policz O/E. Czy to fraza, jak „krajowy rada” (260)?',
    starter: 'wegiel\n',
    check,
    solution: SOLUTION,
    hints: [
      'Oczekiwana liczba par: `E <- wegiel$n1 * wegiel$n2 / N`.',
      'Potem `wegiel$O / E`.',
    ],
    messages: {
      typed: 'Liczba ma wyjść z kodu. Weź liczby z tabeli `wegiel` i `N`.',
      expected: 'To E, liczba par przy przypadku. Podziel przez nią O: `wegiel$O / E`.',
      inverted: 'To E / O. Odwróć dzielenie: `wegiel$O / E`.',
      noN: 'Brakuje N. Gdyby para była przypadkiem, E = n1 · n2 / N.',
      parens: 'Brakuje nawiasu: E = (n1 · n2 / N). Bez niego R dzieli i mnoży po kolei.',
      column: 'Wynik jest w kolumnie tabeli. Weź samą liczbę: `wegiel$O / E` albo `$` na kolumnie.',
      general: 'Jeszcze nie to. O/E to O podzielone przez E, a E = n1 · n2 / N.',
    },
    success: 'To fraza. O/E = 1076: „kamienny” pada tylko po „węgiel”.',
    note: 'Przy rzadkich słowach O/E jest ogromne nawet wtedy, gdy para padła raz. Dlatego w laboratorium liczą się pary od 8 razy.',

    nearMisses: [
      { name: 'E only', expect: 'expected', code: 'wegiel$n1 * wegiel$n2 / N' },
      { name: 'inverted', expect: 'inverted', code: '(wegiel$n1 * wegiel$n2 / N) / wegiel$O' },
      { name: 'no N', expect: 'noN', code: 'wegiel$O / (wegiel$n1 * wegiel$n2)' },
      { name: 'no brackets', expect: 'parens', code: 'N <- 40899\nwegiel$O / wegiel$n1 * wegiel$n2 / N' },
      { name: 'answer in a column', expect: 'column', code: 'N <- 40899\nwegiel |> mutate(oe = O / (n1 * n2 / N))' },
      { name: 'a number typed in', expect: 'typed', code: '1076' },
    ],

    diagnose({ value, code, result }) {
      if (result?.reason === 'typed') return 'typed';
      const x = number(value);
      const e = 38 * 13 / 40899;
      const near = (y) => Math.abs(x - y) < 1e-6;
      if (near(13 / 38 * 13 / 40899)) return 'parens';
      if (value && isDataFrame(value) && /mutate\s*\(/.test(code)) return 'column';
      if (near(e)) return 'expected';
      if (near(e / 13)) return 'inverted';
      if (near(13 / (38 * 13))) return 'noN';
      return 'general';
    },
  },
};

export default topicNgrams;
