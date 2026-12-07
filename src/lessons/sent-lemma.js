/**
 * Lesson: form or lemma -- module 14, lecture 8 (D159, D161).
 *
 * One idea: a lexicon lists base forms (lemmas), a text has inflected forms, so the join
 * must go by the lemma. The sentence of exercise 56 joined by the word as written finds
 * none of its 13 words; by the lemma it finds 3. On the whole sitting day the share of
 * words the lexicon knows is 2.6% by form and 6.7% by lemma (D172).
 *
 * The price: the lemmatiser makes mistakes too. udpipe turned "klimatyczne" into
 * "klimatyczć" and "zwykli" into "zwyc", so "klimatyczny", which is in the lexicon, is lost.
 * How often, on the whole day? Outright errors like these are rare and have no mark, so the
 * way to find them is the one of the note: `anti_join()` and a look at the frequent words left
 * without a pair. A systematic case is not an error but a convention of the model (D177): a
 * verbal noun gets the verb's lemma ("łamania" is "łamać" 12 times, "przyjęciem" "przyjąć"),
 * so the lexicon scores it as the verb.
 *
 * Sentences verbatim from the Sejm transcript of 2023-12-20; lemmas are udpipe's (model
 * polish-pdb-ud-2.5); scores are plWordNet-emo's (CC BY 4.0) by the sense-aware rule of
 * D172. The lexicon is the sample of exercise 56 plus skandal (2 negative of 2) and
 * klimatyczny (2 positive of 2). "wysoki" (9 positive of 19) and "postawić" (7 positive of
 * 40) are mostly neutral senses, so they have no sign and the second sentence scores one
 * word, "skandal". Whole-day counts from WSL (scratchpad recalc.R): 40 899 tokens, 1 052
 * found by form, 2 759 by lemma.
 */

import { typedIn, oneCell } from './schema.js';
import { isAtomic, isDataFrame, rLength } from '../core/rvalue.js';

const SETUP = `# Zdanie z poprzedniego ćwiczenia: słowo i jego lemat
slowa <- data.frame(
  slowo = c("ale", "wszyscy", "pamiętamy",
            "szanowni", "państwo", "wasze",
            "haniebne", "działania", "przy",
            "użyciu", "gazu", "i", "pałek"),
  lemat = c("ale", "wszyscy", "pamiętać",
            "szanowny", "państwo", "wasz",
            "haniebny", "działanie", "przy",
            "użyć", "gaz", "i", "pałka"))
# Drugie zdanie z tego samego dnia
zdanie <- data.frame(
  slowo = c("wysoka", "izba", "zostaje",
            "postawiona", "w", "sytuacji",
            "zupełnego", "skandalu"),
  lemat = c("wysoki", "izba", "zostawać",
            "postawić", "w", "sytuacja",
            "zupełny", "skandal"))
# Trzy lematy, w których udpipe się pomylił
bledy <- data.frame(
  slowo = c("klimatyczne", "zwykli", "wydźwięku"),
  lemat = c("klimatyczć", "zwyc", "wydźwięka"))
# Słownik z poprzedniego ćwiczenia (plWordNet,
# CC BY 4.0) i dwa lematy więcej
slownik <- data.frame(
  lemat = c("szanowny", "haniebny", "pałka",
            "wrzenie", "kpiarz", "ogólnikowy",
            "palant", "wywlekać", "bezusterkowo",
            "sfora", "skandal", "klimatyczny"),
  wydzwiek = c(1, -1, -1, -1, -1, -1, -1, -1, 1,
               -1, -1, 1))
# Cały dzień Sejmu: ile słów słownik znalazł po
# słowie, a ile po lemacie
# Policzone w RStudio na 133 mowach tym samym
# potokiem: lematy z udpipe, potem inner_join()
caly <- data.frame(
  laczenie = c("slowo", "lemat"),
  trafienia = c(1052, 2759),
  slowa = c(40899, 40899))`;

const BY_FORM = 'inner_join(slowa, slownik, by = c("slowo" = "lemat"))';
const BY_LEMMA = 'inner_join(slowa, slownik, by = "lemat")';
const DIFF = 'slowa[slowa$slowo != slowa$lemat, ]';
const SHARE = '100 * caly$trafienia / caly$slowa';
const WRONG = 'inner_join(bledy, slownik, by = "lemat")';
const SOLUTION = 'nrow(inner_join(zdanie, slownik, by = "lemat"))';

/** The number of words scored, from a count or from the joined table itself. */
const scored = (raw) => {
  // `count()` or `summarise(n = n())` answers with a one-cell table (D156).
  const value = oneCell(raw);
  if (isDataFrame(value)) return value.values.length ? rLength(value.values[0]) : 0;
  return value && isAtomic(value) && rLength(value) === 1 ? Number(value.values[0]) : NaN;
};

/** One word of the second sentence, "skandal", is on the list by its lemma. */
function check({ value, code }) {
  if (typedIn(code)) return { ok: false, reason: 'typed' };
  return scored(value) === 1 ? { ok: true } : { ok: false, reason: 'wrong-value' };
}
check.compare = {};

export const sentLemma = {
  id: 'sent-lemma',
  module: 14,
  lecture: 8,
  requires: ['sent-join'],
  title: 'Forma czy lemat',
  setup: SETUP,

  scenes: [
    {
      say: '`by = c("slowo" = "lemat")`: `slowo` szuka pary w `lemat`. Żadne z 13 słów jej nie ma.',
      code: BY_FORM,
      pick: BY_FORM,
      tap: 'slownik',
    },
    {
      say: 'Słowa w tekście mają końcówki, a słownik zna **lematy**: „haniebny”, nie „haniebne”.',
      code: DIFF,
      pick: DIFF,
      show: { changes: { from: 'slowo', to: 'lemat' } },
    },
    {
      say: 'Po lemacie znajdują się **3** słowa. Dlatego tekst najpierw przeszedł przez `udpipe()`.',
      code: BY_LEMMA,
      pick: BY_LEMMA,
      tap: 'slownik',
    },
    {
      say: 'Cały dzień Sejmu: po słowie słownik zna **2.6%** słów, po lemacie **6.7%**.',
      code: `round(${SHARE}, 1)`,
      pick: SHARE,
      tap: 'caly$trafienia',
    },
    {
      say: 'udpipe też się myli: z „klimatyczne” zrobił „klimatyczć”, więc słownik go nie znalazł.',
      code: `bledy\n${WRONG}`,
      pick: WRONG,
      tap: 'bledy',
    },
  ],

  play: {
    say: 'Twoja kolej. Porównaj oba złączenia na drugim zdaniu.',
    keep: '',
    code: 'inner_join(zdanie, slownik, by = c("slowo" = "lemat"))',
    chips: [
      'zdanie[zdanie$slowo != zdanie$lemat, ]',
      'anti_join(zdanie, slownik, by = "lemat")',
      'anti_join(bledy, slownik, by = "lemat")',
      'bledy$lemat[bledy$slowo == "klimatyczne"] <- "klimatyczny"; inner_join(bledy, slownik, by = "lemat")',
    ],
  },

  task: {
    prompt: 'Ile słów z tabeli `zdanie` oceni słownik, gdy połączysz je po lemacie? Niech policzy to kod.',
    starter: '',
    check,
    solution: SOLUTION,
    hints: [
      'Połącz `zdanie` ze `slownik` przez `inner_join()` z `by = "lemat"`.',
      'Liczbę wierszy wyniku poda `nrow()`.',
    ],
    messages: {
      typed: 'Liczba ma wyjść z kodu. Połącz tabele i policz wiersze.',
      form: 'Po słowie nie ma ani jednego trafienia, bo słowa mają końcówki. Połącz po `lemat`.',
      all: 'To wszystkie słowa zdania. `left_join()` zostawia też te, których słownik nie zna. Użyj `inner_join()`.',
      sum: 'To suma ocen, a pytanie jest o liczbę słów z oceną.',
      general: 'Jeszcze nie to. Połącz `zdanie` ze `slownik` po `lemat` i policz wiersze.',
    },
    success: 'Dobrze. Po lemacie 1 słowo, „skandal”, a po słowie żadne.',
    note: 'Łącz po lemacie, a słowa bez pary przejrzyj przez `anti_join()`. Błędny lemat da się poprawić ręcznie.',

    nearMisses: [
      { name: 'joined by the word', expect: 'form', code: 'nrow(inner_join(zdanie, slownik, by = c("slowo" = "lemat")))' },
      { name: 'left_join keeps every word', expect: 'all', code: 'nrow(left_join(zdanie, slownik, by = "lemat"))' },
      { name: 'the sum of scores', expect: 'sum', code: 'sum(inner_join(zdanie, slownik, by = "lemat")$wydzwiek)' },
      { name: 'count() as a table', expect: 'form', code: 'count(inner_join(zdanie, slownik, by = c("slowo" = "lemat")))' },
      { name: 'a number typed in', expect: 'typed', code: '1' },
    ],

    diagnose({ value, code, result }) {
      if (result?.reason === 'typed' && typedIn(code)) return 'typed';
      const x = scored(value);
      if (x === 0) return 'form';
      if (x === 8) return 'all';
      if (x === -1) return 'sum';
      return 'general';
    },
  },
};

export default sentLemma;
