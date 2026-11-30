/**
 * Lesson: form or lemma -- module 14, lecture 8 (D159, D161).
 *
 * One idea: a lexicon lists base forms (lemmas), a text has inflected forms, so the join
 * must go by the lemma. The sentence of exercise 56 joined by the word as written finds
 * none of its 13 words; by the lemma it finds 4. On the whole sitting day the share of
 * words the lexicon knows is 3.6% by form and 11.5% by lemma (D159).
 *
 * The price: the lemmatiser makes mistakes too. udpipe turned "klimatyczne" into
 * "klimatyczć" and "zwykli" into "zwyc", so "klimatyczny", which is in the lexicon, is lost.
 *
 * Sentences verbatim from the Sejm transcript of 2023-12-20; lemmas are udpipe's (model
 * polish-pdb-ud-2.5); scores are plWordNet-emo's (CC BY 4.0) by the rule of D159: wysoki 9
 * positive annotations of 19, postawić 7 positive and 1 negative of 40, klimatyczny 2 of 2,
 * the rest as in exercise 56. Whole-day counts from WSL (scratchpad sent2.R): 40 899 tokens,
 * 1 455 found by form, 4 683 by lemma.
 */

import { typedIn } from './schema.js';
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
# Wycinek słownika wydźwięku plWordNet (CC BY 4.0)
slownik <- data.frame(
  lemat = c("dobry", "uczciwy", "pamiętać",
            "szanowny", "wysoki", "postawić",
            "klimatyczny", "zły", "wstyd",
            "chaos", "skandal", "haniebny", "pałka"),
  wydzwiek = c(1, 1, 1, 1, 1, 1, 1,
               -1, -1, -1, -1, -1, -1))
# Cały dzień Sejmu, 133 mowy: ile słów słownik
# znalazł po słowie, a ile po lemacie
caly <- data.frame(
  laczenie = c("slowo", "lemat"),
  trafienia = c(1455, 4683),
  slowa = c(40899, 40899))`;

const BY_FORM = 'inner_join(slowa, slownik, by = c("slowo" = "lemat"))';
const BY_LEMMA = 'inner_join(slowa, slownik, by = "lemat")';
const DIFF = 'slowa[slowa$slowo != slowa$lemat, ]';
const SHARE = '100 * caly$trafienia / caly$slowa';
const WRONG = 'inner_join(bledy, slownik, by = "lemat")';
const SOLUTION = 'nrow(inner_join(zdanie, slownik, by = "lemat"))';

/** The number of words scored, from a count or from the joined table itself. */
const scored = (value) => {
  if (isDataFrame(value)) return value.values.length ? rLength(value.values[0]) : 0;
  return value && isAtomic(value) && rLength(value) === 1 ? Number(value.values[0]) : NaN;
};

/** Three words of the second sentence are on the list by their lemma. */
function check({ value, code }) {
  if (typedIn(code)) return { ok: false, reason: 'typed' };
  return scored(value) === 3 ? { ok: true } : { ok: false, reason: 'wrong-value' };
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
      say: 'Połączmy po słowie, tak jak stoi w tekście. Słownik nie znajduje **żadnego** z 13 słów.',
      code: BY_FORM,
      pick: BY_FORM,
    },
    {
      say: 'Słowa w tekście mają końcówki, a słownik zna **lematy**: „pamiętać”, nie „pamiętamy”.',
      code: DIFF,
      pick: DIFF,
      show: { changes: { from: 'slowo', to: 'lemat' } },
    },
    {
      say: 'Po lemacie znajdują się **4** słowa. Kolumnę `lemat` zrobił program udpipe.',
      code: BY_LEMMA,
      pick: BY_LEMMA,
    },
    {
      say: 'Cały dzień Sejmu: po słowie słownik zna **3.6%** słów, po lemacie **11.5%**.',
      code: `round(${SHARE}, 1)`,
      pick: SHARE,
    },
    {
      say: 'udpipe też się myli: z „klimatyczne” zrobił „klimatyczć”, więc słownik go nie znalazł.',
      code: `bledy\n${WRONG}`,
      pick: WRONG,
    },
  ],

  play: {
    say: 'Twoja kolej. Porównaj oba złączenia na drugim zdaniu.',
    keep: '',
    code: 'inner_join(zdanie, slownik, by = c("slowo" = "lemat"))',
    chips: [
      'zdanie[zdanie$slowo != zdanie$lemat, ]',
      'anti_join(zdanie, slownik, by = "lemat")',
      'bledy$lemat %in% slownik$lemat',
      'caly$trafienia[2] / caly$trafienia[1]',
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
    success: 'Dobrze. Po lemacie 3 słowa, po słowie żadne.',
    note: 'Słownik zna lematy, a tekst ma formy. Łącz po lemacie i przejrzyj, co zrobił lematyzator.',

    nearMisses: [
      { name: 'joined by the word', expect: 'form', code: 'nrow(inner_join(zdanie, slownik, by = c("slowo" = "lemat")))' },
      { name: 'left_join keeps every word', expect: 'all', code: 'nrow(left_join(zdanie, slownik, by = "lemat"))' },
      { name: 'the sum of scores', expect: 'sum', code: 'sum(inner_join(zdanie, slownik, by = "lemat")$wydzwiek)' },
      { name: 'a number typed in', expect: 'typed', code: '3' },
    ],

    diagnose({ value, code, result }) {
      if (result?.reason === 'typed' && typedIn(code)) return 'typed';
      const x = scored(value);
      if (x === 0) return 'form';
      if (x === 8) return 'all';
      if (x === 1) return 'sum';
      return 'general';
    },
  },
};

export default sentLemma;
