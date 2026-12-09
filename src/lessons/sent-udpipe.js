/**
 * Lesson: from text to lemmas -- module 14, lecture 8 (D173).
 *
 * The first sentiment exercise, the cleaning step the others rely on. A lexicon lists base
 * forms, a speech is one string of inflected words; udpipe turns the string into a table, one
 * row per token, with its lemma and part of speech. Three decisions follow, each a line of
 * R: keep the three columns needed, drop the punctuation rows (upos "PUNCT"), lower the
 * letters. The result is the table `slowa` of the next exercise.
 *
 * A contracted word ("mieliście", Krzysztof Paszyk, KRS debate) comes back as a row for the
 * whole word, with NA lemma and upos, followed by its parts "mieli" and "ście" (D175). In base
 * R, `ann$upos != "PUNCT"` is NA on that row and the subset turns it into a row of NAs; the
 * sitting day has 426 such rows. Hence the filter `!is.na(upos) & upos != "PUNCT"`.
 *
 * The trainer cannot carry udpipe's model; `udpipe()` answers with the real output stored
 * for these sentences (src/core/builtins/udpipe-data.js, udpipe 0.8.16, model
 * polish-pdb-ud-2.5-191206, all 17 columns) and says plainly that other texts need
 * RStudio. Sentences verbatim from the Sejm transcript of 2023-12-20: Jakub Rutnicki (the
 * coal mining bill, scenes) and Sebastian Kaleta (the KRS debate, task). udpipe keeps the
 * capital letter of a name ("Bodnar"), which is why the task needs `str_to_lower()`.
 */

import { callsFunction, textColumn } from './schema.js';
import { isAtomic } from '../core/rvalue.js';

const TEXT = `tekst <- paste(
  "Ale wszyscy pamiętamy, szanowni państwo,",
  "wasze haniebne działania przy użyciu gazu",
  "i pałek.")`;

const TEXT3 = `tekst3 <- paste("Bo nie mieliście",
                "większości konstytucyjnej.")`;

const SETUP = `# Zdanie z debaty o górnictwie, Sejm, 20 grudnia 2023
${TEXT}
# Zdanie z debaty o KRS, ten sam dzień
tekst2 <- paste(
  "Pan minister Bodnar chce anarchii w polskich",
  "sądach, a nie praworządności.")
# Jeszcze jedno zdanie z debaty o KRS
${TEXT3}`;

const ANN = 'ann <- udpipe(tekst, "polish-pdb")';
const COLS = 'ann <- ann[, c("token", "lemma", "upos")]';
const NOPUNCT = 'ann <- ann[ann$upos != "PUNCT", ]';
const SAFE = 'ann <- ann[!is.na(ann$upos) & ann$upos != "PUNCT", ]';
const ANN3 = `${TEXT3}
ann3 <- udpipe(tekst3, "polish-pdb")
ann3 <- ann3[, c("token", "lemma", "upos")]
ann3[ann3$upos != "PUNCT", ]`;
const SLOWA = `slowa <- data.frame(
  slowo = str_to_lower(ann$token),
  lemat = str_to_lower(ann$lemma))`;
const SOLUTION = `ann2 <- udpipe(tekst2, "polish-pdb")
ann2 <- ann2[!is.na(ann2$upos) & ann2$upos != "PUNCT", ]
str_to_lower(ann2$lemma)`;

const GOAL = ['pan', 'minister', 'bodnar', 'chcieć', 'anarchia', 'w', 'polski', 'sąd', 'a', 'nie', 'praworządność'];

/** The answer read as a list of words: a character vector, or a table's one text column. */
const words = (raw) => {
  const value = textColumn(raw);
  return value && isAtomic(value) && value.type === 'character' ? value.values.map(String) : null;
};

/** The lemmas of the second sentence, without punctuation, in lower case. */
function check({ value, code }) {
  if (!callsFunction(code, 'udpipe')) return { ok: false, reason: 'typed' };
  const w = words(value);
  return w && w.join('|') === GOAL.join('|') ? { ok: true } : { ok: false, reason: 'wrong-value' };
}
check.compare = {};

export const sentUdpipe = {
  id: 'sent-udpipe',
  module: 14,
  lecture: 8,
  requires: ['txt-quanteda'],
  title: 'Od tekstu do lematów',
  setup: SETUP,

  scenes: [
    {
      say: 'Jaki ton mają mowy w Sejmie? Policzy go słownik, a on zna tylko **lematy**, formy słownikowe.',
      code: `${TEXT}
print(tekst)`,
      pick: 'print(tekst)',
    },
    {
      say: '`udpipe()` tnie tekst na słowa. Wynik to tabela: wiersz na słowo, a tu jej 17 kolumn.',
      code: `${ANN}\nnames(ann)`,
      pick: 'names(ann)',
    },
    {
      say: 'Potrzebne są trzy: słowo, jego lemat i część mowy `upos`. Lemat to forma słownikowa.',
      code: `${ANN}\n${COLS}\nann`,
      pick: 'ann[, c("token", "lemma", "upos")]',
      tap: 'c("token", "lemma", "upos")',
    },
    {
      say: 'Lemat zdejmuje końcówki: „pamiętamy” to „pamiętać”. W „Ale” zmienia tylko wielką literę.',
      code: `${ANN}\nann[ann$token != ann$lemma, c("token", "lemma")]`,
      pick: 'ann[ann$token != ann$lemma, c("token", "lemma")]',
      show: { changes: { from: 'token', to: 'lemma' } },
    },
    {
      say: 'Przecinki i kropka też są wierszami, z `upos` równym PUNCT. To nie słowa, więc je odrzucamy.',
      code: `${ANN}\n${NOPUNCT}\nnrow(ann)`,
      pick: 'ann[ann$upos != "PUNCT", ]',
      tap: 'ann$upos != "PUNCT"',
    },
    {
      say: '„mieliście” to „mieli” i „ście”. Wiersz całego słowa ma NA i filtr robi z niego wiersz NA.',
      code: ANN3,
      pick: 'ann3[ann3$upos != "PUNCT", ]',
      tap: 'ann3$upos != "PUNCT"',
    },
    {
      say: 'Dlatego filtr sprawdza też `!is.na(upos)`. Na koniec małe litery: to tabela `slowa`.',
      code: `${ANN}\n${SAFE}\n${SLOWA}\nprint(slowa)`,
      pick: 'print(slowa)',
      tap: 'str_to_lower(ann$lemma)',
    },
  ],

  play: {
    say: 'Twoja kolej. Zobacz części mowy albo inne kolumny wyniku `udpipe()`.',
    keep: ANN,
    code: 'table(ann$upos)',
    chips: [
      'ann[ann$upos == "NOUN", c("token", "lemma")]',
      'ann[ann$upos == "PUNCT", "token"]',
      'ann[, c("token", "xpos")]',
      'udpipe(c(tekst, tekst2), "polish-pdb")[, c("doc_id", "token")]',
    ],
  },

  task: {
    prompt: 'Zlematyzuj `tekst2`. Pokaż jego lematy bez interpunkcji i małymi literami, jako wektor.',
    starter: '',
    check,
    solution: SOLUTION,
    hints: [
      'Zacznij od `udpipe(tekst2, "polish-pdb")`. Odrzuć wiersze z `upos` równym "PUNCT" albo NA.',
      'Lematy są w kolumnie `lemma`. Małe litery da `str_to_lower()`.',
    ],
    messages: {
      typed: 'Lematy ma dać kod. Zacznij od `udpipe(tekst2, "polish-pdb")`.',
      punct: 'Wśród lematów są przecinek i kropka. Odrzuć wiersze z `upos` równym "PUNCT".',
      case: 'Lemat „Bodnar” ma wielką literę, bo udpipe zostawia ją w nazwach. Użyj `str_to_lower()`.',
      token: 'To słowa tak, jak stoją w tekście. Lematy są w kolumnie `lemma`.',
      first: 'To lematy pierwszego zdania, `tekst`. Zadanie jest o `tekst2`.',
      general: 'Jeszcze nie to. `udpipe()` na `tekst2`, bez PUNCT, potem `str_to_lower()` na `lemma`.',
    },
    success: 'Dobrze. „sądach” to „sąd”, a „Bodnar” to już „bodnar”.',
    note: 'Wiele mów podaj `udpipe()` naraz: `doc_id` powie, z której mowy jest wiersz. Model też się myli, sprawdzaj wynik.',

    nearMisses: [
      { name: 'punctuation kept', expect: 'punct', code: 'ann2 <- udpipe(tekst2, "polish-pdb")\nstr_to_lower(ann2$lemma)' },
      { name: 'capital letters kept', expect: 'case', code: 'ann2 <- udpipe(tekst2, "polish-pdb")\nann2$lemma[ann2$upos != "PUNCT"]' },
      { name: 'tokens, not lemmas', expect: 'token', code: 'ann2 <- udpipe(tekst2, "polish-pdb")\nstr_to_lower(ann2$token[ann2$upos != "PUNCT"])' },
      { name: 'the first sentence', expect: 'first', code: `${ANN}\n${NOPUNCT}\nstr_to_lower(ann$lemma)` },
      { name: 'a table column', expect: 'case', code: 'udpipe(tekst2, "polish-pdb") |> filter(upos != "PUNCT") |> select(lemma)' },
      { name: 'typed in', expect: 'typed', code: 'c("pan", "minister", "bodnar", "chcieć", "anarchia", "w",\n  "polski", "sąd", "a", "nie", "praworządność")' },
    ],

    diagnose({ value, code, result }) {
      if (result?.reason === 'typed') return 'typed';
      const w = words(value);
      if (!w) return 'general';
      if (w.includes(',') || w.includes('.')) return 'punct';
      if (w.includes('pamiętać') || w.includes('pamiętamy')) return 'first';
      if (w.includes('sądach') || w.includes('chce') || w.includes('Pan')) return 'token';
      if (w.includes('Bodnar')) return 'case';
      return 'general';
    },
  },
};

export default sentUdpipe;
