/**
 * Lesson: debates and speeches on a plot -- module 14, lecture 8 (D166, D169, D170).
 *
 * One idea: a plot of the scores, debate by debate and speech by speech, is where a reader
 * sees what the method does. The cleaning decisions change the level and even the order of
 * the debates. Speech after speech, 15 of the first 20 speeches of the KRS debate come out
 * positive (48 of all 61), although the debate was sharp: a result that says more about the
 * method than about the debate, and the lowest speech has to be read.
 *
 * The speech step uses the canonical tidytext pattern (Text Mining with R, chapter 2):
 * counts of plus and minus hits in long form, `pivot_wider()`, then plus minus minus.
 *
 * Counts are real, after every decision of exercise 60 (lemmas, stop words with "nie" kept,
 * "nie" turning the sign, no forms of address): the first 20 speeches of the KRS debate of
 * 2023-12-20 in order, words counted after the stop words and forms of address are removed
 * (WSL, scratchpad recalc3.R), lexicon by the sense-aware rule of D172, decisions as fixed in
 * D175. Debate balances from the same run.
 *
 * `values_fill = 0`: `count()` gives no row for a sign a speech never hits, and three of the 61
 * KRS speeches have no minus; without the fill their balance would be NA.
 *
 * Reading the extremes (D176). Speech 7 (Michał Wawer, -3.1) gets its minuses from the topic
 * of the debate: "wyrok" 12 times and "nieważny" 8 times, in the legal sense ("nieważne były
 * też tysiące wyroków"). Speech 20 (Izabela Bodnar, 14.2, the highest) is one of the sharpest
 * attacks of the day ("kolesiostwo", "nepotyzm", "koryto", "czekiści"): plWordNet-emo has no
 * "kolesiostwo", "nepotyzm" or "czekista", and "koryto" has no sign, while "niezawisłość" (5
 * times) and "niezależność" (2) give pluses. So the success message names the topic words,
 * not the length of the speech.
 */

import { typedIn, oneCell } from './schema.js';
import { isAtomic, isDataFrame, rLength, getNames } from '../core/rvalue.js';

const SETUP = `# Bilans na 100 słów w trzech debatach: po samym
# lemacie i po wszystkich decyzjach (cały dzień)
debaty <- data.frame(
  debata = rep(c("Budżet", "Energia", "KRS"), each = 2),
  krok = factor(rep(c("lemat", "decyzje"), 3),
                levels = c("lemat", "decyzje")),
  bilans = c(2.10, 2.86, 2.08, 2.39, 2.13, 2.49))
# Debata o KRS, pierwsze 20 mów po kolei: ile słów
# i ile trafień na plus i na minus po decyzjach.
# Policzone w RStudio tym samym potokiem. Mowa bez
# minusów nie ma wiersza „minus”: tak liczy count()
glosy <- data.frame(
  mowa = rep(1:20, each = 2),
  slowa = rep(c(632, 757, 579, 579, 595, 561, 389,
                135, 258, 103, 96, 87, 92, 91,
                92, 116, 112, 120, 74, 113), each = 2),
  wydzwiek = rep(c("plus", "minus"), 20),
  n = c(40, 27, 30, 35, 50, 19, 47, 17, 48, 26,
        38, 29, 22, 34, 12, 6, 21, 6, 10, 2,
        6, 2, 12, 5, 13, 5, 2, 1, 6, 6,
        9, 5, 7, 6, 6, 6, 4, 6, 18, 2))
# Mowa 7: słowa, które dały jej ocenę. Z tekstu:
# „nieważne były też tysiące wyroków”
slowa7 <- data.frame(
  lemat = c("wyrok", "nieważny", "chaos", "dobry",
            "dokładnie", "precyzyjny"),
  znak = c("minus", "minus", "minus", "plus", "plus",
           "plus"),
  ile = c(12, 8, 2, 3, 2, 2))`;

const DODGE = `ggplot(debaty, aes(x = debata, y = bilans,
                   fill = krok)) +
  geom_col(position = "dodge")`;
const WIDE = `szer <- glosy |>
  pivot_wider(names_from = wydzwiek, values_from = n,
              values_fill = 0)`;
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
      say: 'Po decyzjach bilans rośnie, bo w mianowniku jest mniej słów. Budżet wychodzi najwyżej.',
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
      say: '`pivot_wider()` robi z dwóch wierszy jeden. Mowa bez minusów dostanie 0, a nie NA.',
      code: `${WIDE}\nszer`,
      pick: WIDE.replace('szer <- ', ''),
      tap: 'values_fill = 0',
    },
    {
      say: 'Bilans na 100 słów to plusy minus minusy przez liczbę słów. Ten sam wzór co wcześniej.',
      code: `${WIDE}\n${RATE}\nszer`,
      pick: RATE.replace('szer <- ', ''),
      tap: 'plus - minus',
    },
    {
      say: 'Mowa po mowie: **15** z 20 wychodzi na plus, choć debata o KRS była ostra.',
      code: `${WIDE}\n${RATE}\n${BARS}`,
      pick: BARS,
    },
    {
      say: 'Najniższa mowa, **7**. Minus dają jej „wyrok” 12 razy i „nieważny”: to temat sądów, nie ton.',
      code: `${WIDE}\n${RATE}\nszer[which.min(szer$bilans), ]\nslowa7`,
      pick: 'slowa7',
      tap: 'which.min(szer$bilans)',
    },
  ],

  play: {
    say: 'Twoja kolej. Policz, ile mów wychodzi na minus, albo pokoloruj słupki.',
    keep: `${WIDE}\n${RATE}`,
    code: 'sum(szer$bilans < 0)',
    chips: [
      'sum(szer$bilans > 0)',
      'pivot_wider(glosy[-40, ], names_from = wydzwiek, values_from = n)',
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
    success: 'Dobrze. Mowa 20 to ostry atak, a plus daje „niezawisłość”.',
    note: 'Słownik to złączenie i decyzje. Wynik sprawdzaj, czytając skrajne mowy: tu plusy i minusy dają słowa tematu.',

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
      if (x === 14.2) return 'value';
      return 'general';
    },
  },
};

export default sentSpeeches;
