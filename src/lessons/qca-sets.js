/**
 * Lesson: a set instead of a variable -- module 16, lecture 10 (D200).
 *
 * Qualitative comparative analysis (QCA) asks which countries belong to a set, not how much
 * one variable moves another. The data are Lipset's inter-war European democracies as
 * shipped with the QCA package (`data(LR)`, raw values, 18 countries): DEV is GNP per
 * capita in USD, URB the urban share, LIT literacy, IND industrial workers, STB the number
 * of governments, SURV the survival score (positive = democracy survived). Numbers checked
 * in WSL R with QCA 3.26 (docs/lecture-10-qca-design.md, section 3).
 *
 * The package keeps the country codes as row names; the trainer has no `rownames()`, so the
 * setup carries them as an ordinary column `kraj`, which is also what the student meets in a
 * tidyverse table. The threshold 550 is the one the package uses for the crisp set (LC).
 * The trap: moving it to 600 throws out Czechoslovakia (586) and Finland (590), both
 * survivors, so the threshold is a researcher's decision, not a fact in the data.
 */

import { typedIn, oneCell } from './schema.js';
import { isAtomic, rLength } from '../core/rvalue.js';

/** The student's own code: the given starter and any `# comment` removed, so a check
 *  that looks for a column name cannot be passed by the starter or by a comment. */
export function ownCode(code, starter = '') {
  return String(code).replace(starter.trim(), '').replace(/#[^\n]*/g, '');
}

/** True when the student's own code assigns a bare number, e.g. `x <- 8`: a typed answer in disguise. */
/** Rows of a table answer (a data frame is a list of columns), NaN for anything else. */
export function tableRows(v) {
  return v && v.kind === 'list' && v.values?.length ? rLength(v.values[0]) : NaN;
}

export function hidesNumber(own) {
  return /(<-|=)\s*-?[\d.]+\s*$/m.test(own);
}

export const QCA_SETUP = `# Berg-Schlosser i De Meur, warunki Lipseta: 18 krajów.
# DEV dochód na osobę (USD), URB miasta (%),
# LIT piśmienni (%), IND pracujący w przemyśle (%),
# STB liczba rządów, SURV przetrwanie (+ tak, - nie)
LR <- data.frame(
  kraj = c("AU", "BE", "CZ", "EE", "FI", "FR", "DE", "GR", "HU",
           "IE", "IT", "NL", "PL", "PT", "RO", "ES", "SE", "UK"),
  DEV = c(720, 1098, 586, 468, 590, 983, 795, 390, 424,
          662, 517, 1008, 350, 320, 331, 367, 897, 1038),
  URB = c(33.4, 60.5, 69, 28.5, 22, 21.2, 56.5, 31.1, 36.3,
          25, 31.4, 78.8, 37, 15.3, 21.9, 43, 34, 74),
  LIT = c(98, 94.4, 95.9, 95, 99.1, 96.2, 98, 59.2, 85,
          95, 72.1, 99.9, 76.9, 38, 61.8, 55.6, 99.9, 99.9),
  IND = c(33.4, 48.9, 37.4, 14, 22, 34.8, 40.4, 28.1, 21.6,
          14.5, 29.6, 39.3, 11.2, 23.1, 12.2, 25.5, 32.3, 49.9),
  STB = c(10, 4, 6, 6, 9, 5, 11, 10, 13, 5, 9, 2, 21, 19, 7, 12, 6, 4),
  SURV = c(-9, 10, 7, -6, 4, 10, -9, -8, -1, 8, -9, 10, -6, -9, -4, -8, 10, 10))`;

/** The set table of exercise 75 on, made on screen there and kept in later setups. */
export const ZB = `zb <- mutate(LR, DEV = DEV > 550, URB = URB > 50,
             LIT = LIT > 75, IND = IND > 30,
             STB = STB < 10, SURV = SURV > 0)`;

const SET = 'bogate <- LR$DEV > 550';
const PLOT = `ggplot(LR, aes(x = DEV, y = SURV)) +
  geom_text(aes(label = kraj))`;
const SOLUTION = 'sum(LR$LIT > 75)';

const number = (raw) => {
  const value = oneCell(raw);
  return value && isAtomic(value) && rLength(value) === 1 ? Number(value.values[0]) : NaN;
};

/** Thirteen of the eighteen countries have more than 75% literate people. */
function check({ value, code }) {
  if (typedIn(code)) return { ok: false, reason: 'typed' };
  if (hidesNumber(ownCode(code))) return { ok: false, reason: 'typed' };
  if (/\|/.test(ownCode(code))) return { ok: false, reason: 'wrong-value' };
  if (!/LIT\s*>=?\s*75\b|75\s*<=?\s*(\w+\$)?LIT/.test(ownCode(code))) return { ok: false, reason: 'wrong-value' };
  return number(value) === 13 ? { ok: true } : { ok: false, reason: 'wrong-value' };
}
check.compare = {};

export const qcaSets = {
  id: 'qca-sets',
  module: 16,
  lecture: 10,
  requires: ['topic-choices'],
  title: 'Zbiór zamiast zmiennej',
  setup: QCA_SETUP,

  scenes: [
    {
      say: '18 krajów Europy, które po 1918 r. próbowały demokracji. Jeden wiersz to jeden kraj.',
      code: 'LR',
      pick: 'LR',
    },
    {
      say: '`DEV` dochód (USD), `URB` ludność miast (%), `LIT` piśmienni (%), `IND` przemysł (%), `STB` rządy.',
      code: 'names(LR)',
      pick: 'names(LR)',
    },
    {
      say: '`SURV` to ocena ustroju (tu od −9 do 10): plus to demokracja, minus upadek. Polska ma −6.',
      code: 'LR$SURV',
      pick: 'LR$SURV',
    },
    {
      say: 'Korelacja bogactwa z przetrwaniem to 0,74. Wykres pokaże, czego korelacja nie mówi.',
      code: 'cor(LR$DEV, LR$SURV)',
      pick: 'cor(LR$DEV, LR$SURV)',
    },
    {
      say: 'Lewy górny róg jest pusty: żaden kraj poniżej 550 USD nie utrzymał demokracji.',
      code: PLOT,
      pick: PLOT,
    },
    {
      say: 'AU i DE: bogate, a demokracja upadła. Jakościowa analiza porównawcza (QCA) pyta: dlaczego?',
      code: 'filter(LR, DEV > 550, SURV < 0)',
      pick: 'filter(LR, DEV > 550, SURV < 0)',
    },
    {
      say: 'Zbiór bogatych: `DEV > 550`. Próg leży w luce: IT ma 517, CZ już 586. Takich krajów jest 10.',
      code: `${SET}\nLR$kraj[bogate]`,
      pick: 'LR$kraj[bogate]',
    },
  ],

  play: {
    say: 'Przesuń próg. AU to tu Austria, CZ Czechosłowacja, DE Niemcy, EE Estonia, IE Irlandia.',
    code: `${SET}\nLR$kraj[bogate]`,
    chips: [
      'LR$kraj[LR$URB > 50]',
      'LR$kraj[LR$SURV > 0]',
      'LR$kraj[LR$DEV > 600]',
    ],
  },

  task: {
    prompt: 'Ile krajów jest w zbiorze krajów piśmiennych, czyli takich, gdzie czytać umie ponad 75% ludzi (`LIT`)?',
    starter: '',
    check,
    solution: SOLUTION,
    hints: [
      'Zbiór to warunek: `LR$LIT > 75`.',
      'Kraje w zbiorze policzy `sum()`.',
    ],
    messages: {
      typed: 'Liczba ma wyjść z kodu. Policz ją z kolumny `LIT`.',
      outside: 'To kraje poza zbiorem. Pytanie jest o kraje, gdzie `LIT` jest większe niż 75.',
      all: '`length()` liczy wszystkie 18 odpowiedzi, także FALSE. Same TRUE policzy `sum()`.',
      names: 'To 13 nazw krajów, a pytanie jest o liczbę. Policz warunek: `sum(LR$LIT > 75)`.',
      threshold: 'Próg piśmiennych to 75: weź `LR$LIT > 75`.',
      fraction: '`LIT` to procenty (0–100), nie ułamek: próg to 75.',
      dev: 'To zbiór krajów bogatych z `DEV`. Pytanie jest o kolumnę `LIT`.',
      general: 'Jeszcze nie to. Zrób warunek na kolumnie `LIT` i policz go `sum()`.',
    },
    success: 'Dobrze. Piśmiennych krajów jest 13, w tym Polska.',
    note: 'Próg 75% też ustalili badacze. Przy 80% wypada Polska (76,9%), a tylko ona ma wynik między 75 a 80.',

    nearMisses: [
      { name: 'outside the set', expect: 'outside', code: 'sum(LR$LIT <= 75)' },
      { name: 'all countries', expect: 'all', code: 'length(LR$LIT > 75)' },
      { name: 'another threshold', expect: 'threshold', code: 'sum(LR$LIT > 76)' },
      { name: 'a fraction, not a percent', expect: 'fraction', code: 'sum(LR$LIT > 0.75)' },
      { name: 'names, not a number', expect: 'names', code: 'LR$kraj[LR$LIT > 75]' },
      { name: 'wrong column', expect: 'dev', code: 'sum(LR$DEV > 550)' },
      { name: 'a number typed in', expect: 'typed', code: '13' },
    ],

    diagnose({ value, code, result }) {
      if (result?.reason === 'typed') return 'typed';
      if (value && value.type === 'character' && rLength(value) === 13) return 'names';
      const x = number(value);
      if (x === 5) return 'outside';
      if (x === 18 && /LIT\s*>\s*0?\.\d/.test(code)) return 'fraction';
      if (x === 18 && /length\(/.test(code)) return 'all';
      if (x === 10) return 'dev';
      if (/LIT\s*>=?\s*\d/.test(code) && !/LIT\s*>=?\s*75\b/.test(code)) return 'threshold';
      return 'general';
    },
  },
};

export default qcaSets;
