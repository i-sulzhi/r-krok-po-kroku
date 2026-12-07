/**
 * Lesson: does the score tell the truth? -- module 14, lecture 8 (D177).
 *
 * The last sentiment exercise answers the questions a reader of 56-63 is left with. One idea:
 * a dictionary score has to be checked against something other than itself, and the checks a
 * student can run in R (frequency, senses, length, speakers, a second dictionary, the topic
 * words) all point the same way: the number says more about the method than about the tone.
 *
 * All numbers from WSL (scratchpad q14b.R, q14c.R, q64.R, q64b.R), the pipeline of D175 on the
 * 133 speeches of 2023-12-20:
 * - Frequency: the lexicon has 3 784 positive and 8 441 negative one-word lemmas, yet after all
 *   decisions the day has 1 404 plus hits and 806 minus hits. 313 positive and 303 negative
 *   lemmas are hit; a positive one 4.5 times on average, a negative one 2.7 times: the pluses
 *   are common words ("rozwiązanie" 68, "swój" 66, "zasada" 52, "osoba" 47).
 * - Senses: only 45% of the hits come from a lemma whose every sense has that sign. The rule of
 *   D172 gives "rozwiązanie" a plus with 3 positive senses of 6, "zasada" 3 of 5, "osoba" 2 of 4.
 * - Length: 45 of the 61 KRS speeches are under 150 words; their balances run from -7.4 to
 *   14.2 (sd 4.3), the 16 longer ones from -3.5 to 5.8 (sd 2.8). One word in a 100-word speech
 *   is a whole point of balance.
 * - Speakers: 61 speeches by 46 people, ten of them speak more than once. Two Bodnars, Izabela
 *   (speech 20) and the minister Adam (speech 48), so `kto` keeps their initials.
 * - NRC: the Polish NRC of syuzhet (positive and negative only, summed per word) joined to the
 *   same lemmas after the same decisions. Pearson 0.57 with plWordNet over the 61 speeches
 *   (Spearman 0.56); NRC makes 56 speeches positive, plWordNet 48, both 46.
 * - Topic words: without the five polar lemmas of the debate's topic (wyrok, nieważny,
 *   praworządność, niezależność, niezawisłość) 46 speeches stay positive instead of 48, but the
 *   extremes move: speech 7 goes from -3.1 to 1.8, speech 20 from 14.2 to 7.1.
 * - Out of the lexicon: "dziękować" 128 times, "nepotyzm" 4, "kolesiostwo" and "czekista" once.
 *
 * The task asks how many speeches both dictionaries make positive, 46. The same number is the
 * count of speakers and of positive speeches without the topic words, so the check wants both
 * dictionary columns in the code.
 */

import { typedIn, oneCell } from './schema.js';
import { isAtomic, rLength } from '../core/rvalue.js';

const SETUP = `# Cały dzień Sejmu po wszystkich decyzjach: lematy
# na plus i na minus w słowniku plWordNet, ile z
# nich trafiło w tekst i ile razy
trafienia <- data.frame(
  znak = c("plus", "minus"),
  w_slowniku = c(3784, 8441),
  lematy = c(313, 303),
  razy = c(1404, 806))
# Najczęstsze plusy: ile znaczeń słowa ma w
# plWordNet ocenę na plus, ile ma wszystkich
znaczenia <- data.frame(
  lemat = c("rozwiązanie", "swój", "zasada", "osoba"),
  na_plus = c(3, 7, 3, 2),
  wszystkie = c(6, 8, 5, 4),
  razy = c(68, 66, 52, 47))
# Debata o KRS, wszystkie 61 mów: kto mówi, ile słów,
# bilans na 100 słów w dwóch słownikach (plWordNet i
# NRC z pakietu syuzhet) i w plWordNet bez pięciu
# słów tematu: wyrok, nieważny, praworządność,
# niezależność, niezawisłość. Policzone w RStudio
# tym samym potokiem
mowy <- data.frame(
  mowa = 1:61,
  kto = c("Paszyk", "Kaleta", "Gasiuk-Pihowicz",
          "Zimoch", "Pyrzyk", "Ueberhan", "Wawer",
          "Tumanowicz", "Jakubiak", "Dolniak",
          "Gramatyka", "Ueberhan", "Tumanowicz",
          "Sachajko", "Schreiber", "Szczerba",
          "Śliz", "Szczucki", "Piekarska",
          "I. Bodnar", "Witczak", "Kowalski",
          "Gasiuk-Pihowicz", "Karolewska", "Woś",
          "Gromadzka", "Kanthak", "Bochenek",
          "Wójcik", "Jachira", "Horała",
          "Zembaczyński", "Suski", "Pępek", "Sęk",
          "Zimoch", "Sęk", "Sterczewski",
          "Jabłoński", "Przydacz", "Warzecha", "Koc",
          "Krystian", "Porzucek", "Kurowska",
          "Niemczyk", "Rusiecki", "A. Bodnar",
          "Paszyk", "Kaleta", "Czarnek", "Sachajko",
          "Borowiak", "Wipler", "Kaleta",
          "Gasiuk-Pihowicz", "Zimoch", "Pyrzyk",
          "Ueberhan", "Wipler", "Sachajko"),
  slowa = c(632, 757, 579, 579, 595, 561, 389, 135,
            258, 103, 96, 87, 92, 91, 92, 116, 112,
            120, 74, 113, 106, 114, 73, 94, 128, 136,
            93, 109, 89, 103, 135, 114, 131, 85, 121,
            59, 62, 89, 123, 122, 81, 105, 107, 112,
            77, 86, 91, 724, 310, 77, 90, 76, 148,
            104, 329, 286, 346, 351, 197, 312, 76),
  plwordnet = c(2.1, -0.7, 5.4, 5.2, 3.7, 1.6, -3.1,
                4.4, 5.8, 7.8, 4.2, 8, 8.7, 1.1, 0,
                3.4, 0.9, 0, -2.7, 14.2, 3.8, 0.9,
                1.4, 4.3, 0.8, 5.9, -1.1, 9.2, 1.1,
                1.9, 2.2, 5.3, 3.1, 8.2, 6.6, -3.4,
                1.6, 12.4, 0.8, 0.8, -7.4, -4.8,
                -0.9, 3.6, 5.2, 9.3, 2.2, 1.1, 0.6,
                3.9, 2.2, 7.9, 6.1, 1.9, 0, -3.5,
                3.5, 4.6, 2.5, 1.9, -1.3),
  nrc = c(11.2, 4, 5.4, 16.8, 9.4, 1.6, 3.3, 4.4,
          12.4, 25.2, 11.5, 9.2, 15.2, 14.3, -2.2, 0,
          4.5, 16.7, 1.4, 20.4, 5.7, 14, 2.7, 12.8,
          10.2, 10.3, -15.1, 15.6, 11.2, 4.9, 7.4,
          11.4, 4.6, 12.9, 19.8, 3.4, 4.8, 20.2, 3.3,
          18, 9.9, 1.9, 0.9, 10.7, 9.1, 15.1, 12.1,
          13.8, 8.1, 7.8, -2.2, 18.4, 3.4, 12.5, 3.6,
          1.4, 16.5, 10.5, 0.5, 14.4, -1.3),
  bez_tematu = c(2.7, -0.5, 4.1, 5.2, 2.9, 1.2, 1.8,
                 4.4, 5.8, 7.8, 3.1, 6.9, 10.9, 1.1,
                 -1.1, 2.6, -0.9, 0, -1.4, 7.1, 0.9,
                 0, 2.7, 5.3, 0.8, 4.4, -1.1, 5.5,
                 1.1, 1.9, 2.2, 5.3, 2.3, 7.1, 6.6,
                 -3.4, 1.6, 9, 1.6, 0, -7.4, -4.8,
                 -0.9, 3.6, 5.2, 4.7, 2.2, 0.7, 0.6,
                 3.9, 1.1, 7.9, 5.4, 2.9, -0.3, -4.2,
                 3.8, 2.8, 1.5, 1, -1.3))`;

const BOTH = 'sum(mowy$plwordnet > 0 & mowy$nrc > 0)';
const LENGTH = 'ggplot(mowy, aes(x = slowa, y = plwordnet)) +\n  geom_point()';
const COR = 'cor(mowy$plwordnet, mowy$nrc)';
const EXTREMES = 'mowy[mowy$mowa %in% c(7, 20), ]';

const number = (raw) => {
  const value = oneCell(raw);
  return value && isAtomic(value) && rLength(value) === 1 ? Number(value.values[0]) : NaN;
};
// 46 is also the number of speakers and of positive speeches without the topic words.
const usesBoth = (code) => /\bplwordnet\b/.test(String(code || '')) && /\bnrc\b/.test(String(code || ''));

/** The speeches positive in both dictionaries: 46. */
function check({ value, code }) {
  if (typedIn(code)) return { ok: false, reason: 'typed' };
  return number(value) === 46 && usesBoth(code) ? { ok: true } : { ok: false, reason: 'wrong-value' };
}
check.compare = {};

export const sentCheck = {
  id: 'sent-check',
  module: 14,
  lecture: 8,
  requires: ['sent-speeches'],
  title: 'Czy wynik mówi prawdę?',
  setup: SETUP,

  scenes: [
    {
      say: 'Słownik ma dwa razy więcej minusów. A w Sejmie plusy trafiają **1404** razy, minusy 806.',
      code: 'trafienia',
      pick: 'trafienia',
    },
    {
      say: 'Lemat na plus trafia średnio **4.5** razy, na minus 2.7. Plusy to słowa częste.',
      code: 'round(trafienia$razy / trafienia$lematy, 1)',
      pick: 'round(trafienia$razy / trafienia$lematy, 1)',
      tap: 'trafienia$razy / trafienia$lematy',
    },
    {
      say: '„rozwiązanie” ma plus w **3** znaczeniach z 6. Które jest w tekście, słownik nie wie.',
      code: 'znaczenia',
      pick: 'znaczenia',
    },
    {
      say: 'Krótkie mowy rozrzucają się od −7.4 do **14.2**. W mowie na 100 słów jedno słowo to punkt.',
      code: LENGTH,
      pick: LENGTH,
    },
    {
      say: 'Mów jest 61, osób **46**. Nazwisko to nie osoba: Bodnarów jest dwoje.',
      code: 'count(mowy, kto, sort = TRUE)',
      pick: 'count(mowy, kto, sort = TRUE)',
    },
    {
      say: 'Drugi słownik, NRC, zgadza się z pierwszym tylko średnio: korelacja **0.57**.',
      code: COR,
      pick: COR,
    },
    {
      say: 'Bez pięciu słów tematu mowa 7 ma **1.8**, a nie −3.1. Skrajne wyniki robi temat, nie ton.',
      code: EXTREMES,
      pick: EXTREMES,
      tap: 'c(7, 20)',
    },
  ],

  play: {
    say: 'Twoja kolej. Narysuj oba słowniki na jednym wykresie albo policz mowy na plus.',
    code: 'ggplot(mowy, aes(x = plwordnet, y = nrc)) +\n  geom_point()',
    chips: [
      'sum(mowy$nrc > 0)',
      'cor(mowy$slowa, mowy$plwordnet)',
      'mowy[mowy$kto == "Kaleta", ]',
      'cor(mowy$plwordnet, mowy$bez_tematu)',
    ],
  },

  task: {
    prompt: 'Ile mów wychodzi na plus w obu słownikach naraz, w `plwordnet` i w `nrc`? Niech policzy to kod.',
    starter: '',
    check,
    solution: BOTH,
    hints: [
      'Warunek „na plus” to `mowy$plwordnet > 0`. Taki sam warunek zrób dla `nrc`.',
      'Oba warunki naraz łączy `&`, a `sum()` liczy wartości TRUE.',
    ],
    messages: {
      typed: 'Liczba ma wyjść z kodu. Połącz dwa warunki przez `&` i zsumuj.',
      one: 'To mowy na plus tylko w plWordNet. Dodaj warunek dla `nrc`.',
      nrc: 'To mowy na plus tylko w NRC. Dodaj warunek dla `plwordnet`.',
      either: 'To mowy na plus w którymkolwiek słowniku: `|` to „lub”. Oba naraz łączy `&`.',
      other: 'Ta liczba się zgadza, ale nie z tego pytania. Porównaj kolumny `plwordnet` i `nrc`.',
      general: 'Jeszcze nie to. Zrób warunek „na plus” dla obu kolumn i połącz je przez `&`.',
    },
    success: 'Dobrze. Na plus w obu słownikach jest 46 mów.',
    note: 'Zgoda słowników to nie dowód. Oceń sam próbkę mów i porównaj z wynikiem. Ironii i „kolesiostwa” słownik nie zna.',

    nearMisses: [
      { name: 'only plWordNet', expect: 'one', code: 'sum(mowy$plwordnet > 0)' },
      { name: 'only NRC', expect: 'nrc', code: 'sum(mowy$nrc > 0)' },
      { name: 'either dictionary', expect: 'either', code: 'sum(mowy$plwordnet > 0 | mowy$nrc > 0)' },
      { name: 'the number of speakers', expect: 'other', code: 'length(unique(mowy$kto))' },
      { name: 'without the topic words', expect: 'other', code: 'sum(mowy$bez_tematu > 0)' },
      { name: 'a number typed in', expect: 'typed', code: '46' },
    ],

    diagnose({ value, code, result }) {
      if (result?.reason === 'typed' && typedIn(code)) return 'typed';
      const x = number(value);
      if (x === 48) return 'one';
      if (x === 56) return 'nrc';
      if (x === 58) return 'either';
      if (x === 46) return 'other';
      return 'general';
    },
  },
};

export default sentCheck;
