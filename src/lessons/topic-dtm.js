/**
 * Lesson: the document-term matrix -- module 15, lecture 9 (D178, D180).
 *
 * A topic model does not read sentences: it gets a table of documents by words with the
 * number of times each word occurs in each document. The student builds it from one word
 * per row (lecture 7) with `count()` and `pivot_wider(values_fill = 0)` (lecture 3's
 * crosstab, now with a reason), and sees that almost every cell is a zero.
 *
 * The data are the six sentences of exercise 65, so the table fits on the screen (6 x 19);
 * the design doc asked for six whole speeches, which would be hundreds of columns wide. The
 * whole day's figures are computed in WSL R on the 133 speeches of 2023-12-20, nouns and
 * adjectives after the stop list (scratchpad dtm66b.R): 133 x 3 091 = 411 103 cells,
 * 10 430 of them non-zero, 97.46% zeros; 1 753 lemmas occur in one speech only.
 *
 * The long table holds exactly the non-zero cells, which is why the share of zeros is
 * 1 - nrow(slowa) / cells. `cast_dtm()`, which lab 6 uses, stores the matrix the same way
 * (only the non-zero cells); it is named in the note and not run here (D178, decision 4).
 *
 * R compares a whole data frame with `dtm[, -1] == 0` into a logical matrix; the engine has
 * no matrices and answers with `err.cmpFrame`, pointing to `unlist()`, which gives the same
 * cells as one vector and the same mean in R (0.7982456).
 */

import { typedIn, oneCell } from './schema.js';
import { isAtomic, isNA, rLength } from '../core/rvalue.js';

const SETUP = `# Te same sześć zdań z Sejmu, co poprzednio:
# jedno słowo w wierszu, rzeczowniki i przymiotniki
zdania <- data.frame(
  zdanie = rep(1:6, c(5, 5, 3, 3, 3, 5)),
  debata = rep(c("KRS", "węgiel"), c(13, 11)),
  lemat = c("sędzia", "mandat", "demokratyczny",
            "kolejny", "sędzia", "niezawisły",
            "niezależny", "sąd", "sędzia", "czas",
            "krajowy", "rada", "sądownictwo", "polski",
            "górnictwo", "ustawa", "katastrofa",
            "polski", "górnictwo", "pomoc", "polski",
            "spółka", "wydobywczy", "sytuacja"))`;

const LONG = 'slowa <- count(zdania, zdanie, lemat)';
const WIDE = `dtm <- pivot_wider(slowa, names_from = lemat,
                   values_from = n, values_fill = 0)`;
const CELLS = 'nrow(dtm) * (ncol(dtm) - 1)';
const ZEROS = 'mean(unlist(dtm[, -1]) == 0)';
const EMPTY = `puste <- pivot_wider(slowa, names_from = lemat,
                     values_from = n)
mean(unlist(puste[, -1]) == 0)`;
const ONCE = `# w ilu zdaniach pada każde słowo
w_zdaniach <- count(slowa, lemat)
sum(w_zdaniach$n == 1)`;
const DAY = `# Cały dzień: 133 mowy, 3091 lematów
# i 10430 komórek bez zera
komorki <- 133 * 3091
bez_zera <- 10430
1 - bez_zera / komorki`;

const PREP = `${LONG}\n${WIDE}`;
const SOLUTION = `${PREP}\n${ZEROS}`;

const number = (raw) => {
  const value = oneCell(raw);
  return value && isAtomic(value) && rLength(value) === 1 ? Number(value.values[0]) : NaN;
};
const near = (x, y) => Math.abs(x - y) < 1e-6;

/** The share of zeros among the 6 x 19 word cells: 91 / 114 = 0.798. */
function check({ value, code }) {
  if (typedIn(code)) return { ok: false, reason: 'typed' };
  return Math.abs(number(value) - 91 / 114) < 0.005 ? { ok: true } : { ok: false, reason: 'wrong-value' };
}
check.compare = {};

export const topicDtm = {
  id: 'topic-dtm',
  module: 15,
  lecture: 9,
  requires: ['topic-intro'],
  title: 'Tabela dokument × słowo',
  setup: SETUP,

  terms: {
    dtm: {
      name: 'dtm',
      say: 'nazwa tabeli, skrót od document-term matrix, czyli tabela dokument × słowo.',
    },
    dzien: {
      name: 'cały dzień',
      say: 'wszystkie 133 mowy z Sejmu z 20 grudnia 2023. Liczby policzyliśmy wcześniej w RStudio, bo ta tabela nie zmieści się na ekranie.',
    },
  },

  scenes: [
    {
      say: 'Model nie czyta zdań. Dostaje liczby: ile razy każde słowo jest w każdym zdaniu.',
      code: LONG,
      pick: 'count(zdania, zdanie, lemat)',
    },
    {
      say: '`pivot_wider()` robi z tego **tabelę dokument × słowo**: wiersz to zdanie, kolumna to słowo.',
      terms: ['dtm'],
      code: PREP,
      pick: WIDE.slice(7),
    },
    {
      say: '6 zdań × 19 słów to 114 komórek. `slowa` ma tylko 23 wiersze, więc reszta to zera.',
      code: `${PREP}\n# ncol: ile kolumn; - 1 za kolumnę zdanie\n${CELLS}`,
      pick: CELLS,
    },
    {
      say: '`unlist()` zbiera komórki w jeden wektor. Zera to 80% tabeli: słowo nie pada w zdaniu.',
      code: `${PREP}\n# [, -1]: bez pierwszej kolumny, czyli bez zdanie\n${ZEROS}`,
      pick: ZEROS,
    },
    {
      say: 'Bez `values_fill = 0` puste komórki są NA. Średnia z NA to NA, a nie udział zer.',
      code: `${LONG}\n${EMPTY}`,
      pick: 'mean(unlist(puste[, -1]) == 0)',
    },
    {
      say: 'Aż 16 z 19 słów pada tylko w jednym zdaniu. Takie słowo nie łączy dwóch zdań w temat.',
      code: `${LONG}\n${ONCE}`,
      pick: 'sum(w_zdaniach$n == 1)',
    },
    {
      say: 'W całym dniu, w 133 mowach, zer jest aż 97,5%: każda mowa używa małej części słów.',
      terms: ['dzien'],
      code: DAY,
      pick: '1 - bez_zera / komorki',
    },
  ],

  play: {
    say: 'Twoja kolej. Zajrzyj do tabeli `dtm` albo policz zera w jednej kolumnie.',
    code: `${PREP}\ndtm`,
    chips: [
      `${PREP}\nmean(dtm$sędzia == 0)`,
      `${PREP}\n# rozmiar: ile wierszy, ile kolumn\ndim(dtm)`,
      `${LONG}\ncount(slowa, lemat, sort = TRUE)`,
    ],
  },

  task: {
    prompt: 'Kod tworzy już `slowa`. Dopisz tabelę `dtm` i policz, jaka część jej komórek bez kolumny `zdanie` to zera.',
    starter: `${LONG}\n`,
    check,
    solution: SOLUTION,
    hints: [
      'Tabela: `pivot_wider(slowa, names_from = lemat, values_from = n, values_fill = 0)`.',
      'Bez kolumny `zdanie`: `mean(unlist(dtm[, -1]) == 0)`.',
    ],
    messages: {
      typed: 'Liczba ma wyjść z kodu. Policz ją z tabeli `dtm`.',
      percent: 'To procent. Podaj część od 0 do 1, bez mnożenia przez 100.',
      nofill: 'Wyszło NA: puste komórki są NA. Dopisz w `pivot_wider()` `values_fill = 0`.',
      withDoc: 'Policzona jest też kolumna `zdanie`, a w niej nie ma zer. Pomiń ją: `dtm[, -1]`.',
      nonzero: 'To udział komórek bez zera. Pytanie jest o zera: `== 0`.',
      count: 'To liczba zer. Udział to ta liczba podzielona przez liczbę komórek, czyli `mean()`.',
      general: 'Jeszcze nie to. Zbierz komórki słów `unlist(dtm[, -1])` i policz średnią z `== 0`.',
    },
    success: 'Dobrze. Zera to 80% tabeli: 91 komórek ze 114.',
    note: 'W laboratorium taką tabelę zrobi funkcja `cast_dtm()`. Zapamięta tylko komórki bez zera, więc zajmie mniej pamięci.',

    nearMisses: [
      { name: 'no values_fill', expect: 'nofill', code: `${LONG}\ndtm <- pivot_wider(slowa, names_from = lemat, values_from = n)\nmean(unlist(dtm[, -1]) == 0)` },
      { name: 'doc column counted', expect: 'withDoc', code: `${PREP}\nmean(unlist(dtm) == 0)` },
      { name: 'non-zero share', expect: 'nonzero', code: `${PREP}\nmean(unlist(dtm[, -1]) > 0)` },
      { name: 'count of zeros', expect: 'count', code: `${PREP}\nsum(unlist(dtm[, -1]) == 0)` },
      { name: 'percent', expect: 'percent', code: `${PREP}\n100 * mean(unlist(dtm[, -1]) == 0)` },
      { name: 'a number typed in', expect: 'typed', code: '0.798' },
    ],

    diagnose({ value, code, result }) {
      if (result?.reason === 'typed' && typedIn(code)) return 'typed';
      const v = oneCell(value);
      if (v && isAtomic(v) && rLength(v) === 1 && isNA(v.values[0])) return 'nofill';
      const x = number(value);
      if (Math.abs(x - 9100 / 114) < 0.5) return 'percent';
      if (near(x, 91 / 120)) return 'withDoc';
      if (near(x, 23 / 114)) return 'nonzero';
      if (x === 91) return 'count';
      return 'general';
    },
  },
};

export default topicDtm;
