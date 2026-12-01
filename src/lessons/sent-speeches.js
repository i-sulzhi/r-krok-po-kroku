/**
 * Lesson: debates and speeches on a plot -- module 14, lecture 8 (D166, D169, D170).
 *
 * One idea: a plot of the scores, debate by debate and speech by speech, is where a reader
 * sees what the method does. The cleaning decisions change the level and even the order of
 * the debates. Speech after speech, 19 of the first 20 speeches of the KRS debate come out
 * positive (55 of all 61), although the debate was sharp: a result that says more about the
 * method than about the debate, and the lowest speech has to be read.
 *
 * The speech step uses the canonical tidytext pattern (Text Mining with R, chapter 2):
 * counts of plus and minus hits in long form, `pivot_wider()`, then plus minus minus.
 *
 * Counts are real, after every decision of exercise 60 (lemmas, stop words with "nie" kept,
 * "nie" turning the sign, no forms of address): the first 20 speeches of the KRS debate of
 * 2023-12-20 in order, words counted after the stop words and forms of address are removed
 * (WSL, scratchpad sp62.R). Debate balances from D166.
 */

import { typedIn, oneCell } from './schema.js';
import { isAtomic, isDataFrame, rLength, getNames } from '../core/rvalue.js';

const SETUP = `# Bilans na 100 słów w trzech debatach, przed
# decyzjami czyszczenia i po nich (cały dzień)
debaty <- data.frame(
  debata = rep(c("Budżet", "Energia", "KRS"), each = 2),
  krok = rep(c("przed", "po"), 3),
  bilans = c(4.45, 5.89, 3.96, 4.99, 4.57, 5.55))
# Debata o KRS, pierwsze 20 mów po kolei: ile słów
# i ile trafień na plus i na minus po decyzjach.
# Policzone w RStudio tym samym potokiem
glosy <- data.frame(
  mowa = rep(1:20, each = 2),
  slowa = rep(c(692, 791, 627, 609, 616, 593, 419,
                147, 297, 111, 104, 91, 100, 107,
                103, 118, 121, 122, 80, 117), each = 2),
  wydzwiek = rep(c("plus", "minus"), 20),
  n = c(74, 47, 65, 42, 102, 39, 78, 22, 78, 38,
        71, 45, 41, 44, 21, 11, 39, 10, 14, 4,
        9, 3, 18, 8, 20, 7, 11, 1, 10, 7,
        10, 8, 17, 10, 9, 7, 8, 7, 25, 2))`;

const DODGE = `ggplot(debaty, aes(x = debata, y = bilans,
                   fill = krok)) +
  geom_col(position = "dodge")`;
const WIDE = `szer <- glosy |>
  pivot_wider(names_from = wydzwiek, values_from = n)`;
const RATE = `szer <- szer |>
  mutate(bilans = round(100 * (plus - minus) /
                          slowa, 1))`;
const BARS = `ggplot(szer, aes(x = mowa, y = bilans)) +
  geom_col()`;
const SOLUTION = `${WIDE}
${RATE}
szer$mowa[which.max(szer$bilans)]`;

/** The speech number, from a number or from the one row the code picked. */
function speech(raw) {
  const value = oneCell(raw);
  if (value && isAtomic(value) && rLength(value) === 1) return Number(value.values[0]);
  if (isDataFrame(value) && value.values.length && rLength(value.values[0]) === 1) {
    const at = (getNames(value)?.values || []).map(String).indexOf('mowa');
    return at >= 0 ? Number(value.values[at].values[0]) : NaN;
  }
  return NaN;
}

/** The speech with the highest balance per 100 words: number 20. */
function check({ value, code }) {
  if (typedIn(code)) return { ok: false, reason: 'typed' };
  return speech(value) === 20 ? { ok: true } : { ok: false, reason: 'wrong-value' };
}
check.compare = {};

export const sentSpeeches = {
  id: 'sent-speeches',
  module: 14,
  lecture: 8,
  requires: ['sent-plot-words'],
  title: 'Debaty i mowy na wykresie',
  setup: SETUP,

  scenes: [
    {
      say: 'Decyzje zmieniają poziom i kolejność debat: przed nimi prowadzi KRS, po nich budżet.',
      code: DODGE,
      pick: DODGE,
      tap: 'position = "dodge"',
    },
    {
      say: 'Debata o KRS, pierwsze **20** mów. Każda mowa ma dwa wiersze: ile plusów i ile minusów.',
      code: 'glosy',
      pick: 'glosy',
    },
    {
      say: '`pivot_wider()` robi z dwóch wierszy jeden: plusy i minusy mowy stoją obok siebie.',
      code: `${WIDE}\nszer`,
      pick: 'glosy |>\n  pivot_wider(names_from = wydzwiek, values_from = n)',
      tap: 'names_from = wydzwiek',
    },
    {
      say: 'Bilans na 100 słów to plusy minus minusy przez liczbę słów. Ten sam wzór co wcześniej.',
      code: `${WIDE}\n${RATE}\nszer`,
      pick: RATE.replace('szer <- ', ''),
      tap: 'plus - minus',
    },
    {
      say: 'Mowa po mowie: **19** z 20 wychodzi na plus, choć debata o KRS była ostra.',
      code: `${WIDE}\n${RATE}\n${BARS}`,
      pick: BARS,
    },
    {
      say: 'To mówi więcej o metodzie niż o debacie. Najniższą mowę, numer **7**, trzeba przeczytać.',
      code: `${WIDE}\n${RATE}\nszer[which.min(szer$bilans), ]`,
      pick: 'szer[which.min(szer$bilans), ]',
      tap: 'which.min(szer$bilans)',
    },
  ],

  play: {
    say: 'Twoja kolej. Policz, ile mów wychodzi na minus, albo pokoloruj słupki.',
    keep: `${WIDE}\n${RATE}`,
    code: 'sum(szer$bilans < 0)',
    chips: [
      'sum(szer$bilans > 0)',
      'szer[szer$slowa > 300, ]',
      'ggplot(szer, aes(x = mowa, y = bilans, fill = bilans > 0)) + geom_col()',
      'szer[which.max(szer$plus), ]',
    ],
  },

  task: {
    prompt: 'Która mowa ma najwyższy bilans na 100 słów? Niech kod wskaże jej numer z kolumny `mowa`.',
    starter: `${WIDE}\n${RATE}\n`,
    check,
    solution: SOLUTION,
    hints: [
      'Najwyższą wartość wskaże `which.max(szer$bilans)`.',
      'Użyj jej jako numeru wiersza: `szer$mowa[which.max(szer$bilans)]`.',
    ],
    messages: {
      typed: 'Numer ma wskazać kod, a nie klawiatura. Użyj `which.max()`.',
      plus: 'To mowa z największą liczbą plusów, a nie z najwyższym bilansem. Długa mowa ma więcej wszystkiego.',
      lowest: 'To mowa z najniższym bilansem. Szukasz najwyższego: `which.max()`.',
      value: 'To sam bilans, a nie numer mowy. Wybierz `szer$mowa` w tym wierszu.',
      general: 'Jeszcze nie to. Znajdź wiersz z najwyższym `bilans` i pokaż jego `mowa`.',
    },
    success: 'Dobrze. To mowa numer 20, krótka: ma 117 słów.',
    note: 'W krótkiej mowie każde słowo waży więcej. Wynik na 100 słów trzeba czytać razem z długością mowy.',

    nearMisses: [
      { name: 'the most plus hits', expect: 'plus', code: `${WIDE}\n${RATE}\nszer$mowa[which.max(szer$plus)]` },
      { name: 'the lowest balance', expect: 'lowest', code: `${WIDE}\n${RATE}\nszer$mowa[which.min(szer$bilans)]` },
      { name: 'the balance itself', expect: 'value', code: `${WIDE}\n${RATE}\nmax(szer$bilans)` },
      { name: 'a number typed in', expect: 'typed', code: '20' },
    ],

    diagnose({ value, code, result }) {
      if (result?.reason === 'typed' && typedIn(code)) return 'typed';
      const x = speech(value);
      if (x === 3) return 'plus';
      if (x === 7) return 'lowest';
      if (x === 19.7) return 'value';
      return 'general';
    },
  },
};

export default sentSpeeches;
