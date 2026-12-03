/**
 * Lesson: a lexicon is a join -- module 14, lecture 8 (D159, D160).
 *
 * The first sentiment exercise. One idea: a dictionary score is a join of the words to a
 * list, and the words that are not on the list vanish. In this sentence from the coal
 * mining debate the list knows three words of thirteen; `inner_join()` drops the other ten
 * without a message, and the three scores add up to -1.
 *
 * The lexicon on screen is a real sample (D172): the three polar lemmas of the sentence and
 * seven rows drawn at random from the whole lexicon (set.seed(56), slice_sample() over
 * one-word lemmas). Its oddities are the point: rare words, mostly minuses. The lexicon is
 * built from plWordNet-emo's annotations of senses (read with "NULL" as NA, the sign taken
 * from `stopien_nacechowania`, lemmas lowered, one sign per lemma by the rule of D172);
 * 14 294 lemmas get a sign, but 2 069 of them are multi-word and never match one token, so
 * the lessons count the 12 225 one-word lemmas (3 784 positive, 8 441 negative; D175).
 *
 * The sentence is verbatim from the Sejm transcript of 2023-12-20 (Jakub Rutnicki, the
 * coal mining bill). Lemmas are udpipe's (model polish-pdb-ud-2.5); the scores are
 * plWordNet-emo's (CC BY 4.0), one polarity per lemma by the sense-aware rule (D172):
 * szanowny 2 positive annotations of 2, haniebny 6 negative of 6, pałka 4 of 4; pamiętać
 * has 5 positive of 13, so most of its senses are neutral and it gets no sign. Scratchpad
 * sample56.R and recalc.R, ~/sent8 in WSL.
 */

import { typedIn, oneCell } from './schema.js';
import { isAtomic, isDataFrame, rLength } from '../core/rvalue.js';

const SETUP = `# Zdanie z debaty o górnictwie, Sejm, 20 grudnia 2023.
# Tabela z poprzedniego ćwiczenia: wynik udpipe()
# bez interpunkcji, małymi literami
slowa <- data.frame(
  slowo = c("ale", "wszyscy", "pamiętamy",
            "szanowni", "państwo", "wasze",
            "haniebne", "działania", "przy",
            "użyciu", "gazu", "i", "pałek"),
  lemat = c("ale", "wszyscy", "pamiętać",
            "szanowny", "państwo", "wasz",
            "haniebny", "działanie", "przy",
            "użyć", "gaz", "i", "pałka"))
# plWordNet (CC BY 4.0) to polska baza słów. Każde
# znaczenie słowa ma tam ocenę. Lemat ma znak, gdy
# oceny z tym znakiem to co najmniej połowa jego
# ocen i dwa razy więcej niż z przeciwnym.
# Jednowyrazowych lematów jest 12 225. Tu 3 z tego
# zdania i 7 losowych
slownik <- data.frame(
  lemat = c("szanowny", "haniebny", "pałka",
            "wrzenie", "kpiarz", "ogólnikowy",
            "palant", "wywlekać", "bezusterkowo",
            "sfora"),
  wydzwiek = c(1, -1, -1, -1, -1, -1, -1, -1, 1, -1))`;

const PICTURE = { kind: 'lexicon', step: 'join', words: 'slowa', lexicon: 'slownik', by: 'lemat', score: 'wydzwiek', form: 'slowo' };
const INNER = 'inner_join(slowa, slownik, by = "lemat")';
const LEFT = 'left_join(slowa, slownik, by = "lemat")';
const SOLUTION = `wszystkie <- ${LEFT}
mean(!is.na(wszystkie$wydzwiek))`;

const SHARE = 3 / 13;
const near = (x, y, tol) => Number.isFinite(x) && Math.abs(x - y) <= tol;
// A one-cell table (`summarise(udzial = ...)`) counts as its number (D156).
const number = (raw) => {
  const value = oneCell(raw);
  return value && isAtomic(value) && rLength(value) === 1 ? Number(value.values[0]) : NaN;
};
// Both counts at once, 3 and 10, from `table()` or `count()`.
const bothCounts = (value) => {
  const xs = (isDataFrame(value) ? value.values.flatMap((c) => c.values) : value && isAtomic(value) ? value.values : []).map(Number);
  return xs.includes(3) && xs.includes(10);
};

/** The share of words with a score, 3 of 13, as a fraction or a percentage. */
function check({ value, code }) {
  if (typedIn(code)) return { ok: false, reason: 'typed' };
  const x = number(value);
  return near(x, SHARE, 0.005) || near(x, 100 * SHARE, 0.5) ? { ok: true } : { ok: false, reason: 'wrong-value' };
}
check.compare = {};

export const sentJoin = {
  id: 'sent-join',
  module: 14,
  lecture: 8,
  requires: ['sent-udpipe'],
  title: 'Słownik to złączenie',
  setup: SETUP,

  scenes: [
    {
      say: '**Wydźwięk** to ton tekstu, plus albo minus. Jaki ton ma to zdanie z debaty o górnictwie?',
      code: 'slowa',
      pick: 'slowa',
    },
    {
      say: '**Słownik** z plWordNet, polskiej bazy słów z ocenami. Tu 10 z 12 225 lematów, 7 losowych.',
      code: 'slownik',
      pick: 'slownik',
    },
    {
      say: 'Słowo szukamy po **lemacie**, czyli formie słownikowej. Ocenę dostają tylko **3** słowa z 13.',
      picture: PICTURE,
    },
    {
      say: '`inner_join()` zostawia tylko słowa ze słownika. Dziesięć słów znika, a R milczy.',
      code: `oceny <- ${INNER}\noceny`,
      pick: INNER,
      tap: 'slownik',
    },
    {
      say: 'Suma ocen to **−1**: jeden plus i dwa minusy. O dziesięciu słowach słownik nic nie mówi.',
      code: `oceny <- ${INNER}\nsum(oceny$wydzwiek)`,
      pick: 'sum(oceny$wydzwiek)',
      tap: 'oceny$wydzwiek',
    },
    {
      say: '`left_join()` zostawia wszystkie słowa. NA znaczy, że słownik nic o tym słowie nie wie.',
      code: `wszystkie <- ${LEFT}\nwszystkie`,
      pick: LEFT,
      tap: 'slownik',
    },
  ],

  play: {
    say: 'Twoja kolej. Sprawdź, których słów słownik nie zna i ile ich jest.',
    keep: `wszystkie <- ${LEFT}`,
    code: 'sum(is.na(wszystkie$wydzwiek))',
    chips: [
      'anti_join(slowa, slownik, by = "lemat")',
      'semi_join(slowa, slownik, by = "lemat")',
      'wszystkie$slowo[is.na(wszystkie$wydzwiek)]',
      'nrow(slownik)',
    ],
  },

  task: {
    prompt: 'Jaką część słów zdania ocenił słownik? Policz ją z tabeli `left_join()`, jako ułamek albo procent.',
    starter: `wszystkie <- ${LEFT}\n`,
    check,
    solution: SOLUTION,
    hints: [
      'W tabeli z `left_join()` słowo bez oceny ma NA w kolumnie `wydzwiek`.',
      '`mean(!is.na(wszystkie$wydzwiek))` daje część słów, które mają ocenę.',
    ],
    messages: {
      typed: 'Liczba ma wyjść z kodu. Policz ją z tabeli `left_join()`.',
      count: 'To liczba słów, a pytanie jest o część. Podziel ją przez liczbę wszystkich słów albo użyj `mean()`.',
      missing: 'To część słów **bez** oceny. Odwróć warunek przez `!is.na()`.',
      inner: 'Wyszło 1, bo `inner_join()` zostawił tylko słowa z oceną. Policz na tabeli z `left_join()`.',
      sum: 'To suma ocen. Pytanie jest o to, ile słów w ogóle ma ocenę.',
      general: 'Jeszcze nie to. Policz w tabeli z `left_join()`, jaka część słów nie ma NA.',
    },
    success: 'Dobrze. Słownik ocenił tylko 3 słowa z 13.',
    note: 'Zanim policzysz wydźwięk, sprawdź, ile słów słownik zna. W całym dniu Sejmu to jedno słowo na piętnaście.',

    nearMisses: [
      { name: 'the number of words', expect: 'count', code: `wszystkie <- ${LEFT}\nsum(!is.na(wszystkie$wydzwiek))` },
      { name: 'the share without a score', expect: 'missing', code: `wszystkie <- ${LEFT}\nmean(is.na(wszystkie$wydzwiek))` },
      { name: 'the share on inner_join', expect: 'inner', code: `oceny <- ${INNER}\nmean(!is.na(oceny$wydzwiek))` },
      { name: 'the sum of scores', expect: 'sum', code: `wszystkie <- ${LEFT}\nsum(wszystkie$wydzwiek, na.rm = TRUE)` },
      { name: 'both counts in a table', expect: 'count', code: `wszystkie <- ${LEFT}\ntable(is.na(wszystkie$wydzwiek))` },
      { name: 'a number typed in', expect: 'typed', code: '3 / 13' },
    ],

    diagnose({ value, code, result }) {
      if (result?.reason === 'typed' && typedIn(code)) return 'typed';
      const x = number(value);
      if (bothCounts(value)) return 'count';
      if (!Number.isFinite(x)) return 'general';
      if (x === 3 || x === 10) return 'count';
      if (near(x, 1 - SHARE, 0.005) || near(x, 100 * (1 - SHARE), 0.5)) return 'missing';
      if (x === 1 || x === 100) return 'inner';
      if (x === -1) return 'sum';
      return 'general';
    },
  },
};

export default sentJoin;
