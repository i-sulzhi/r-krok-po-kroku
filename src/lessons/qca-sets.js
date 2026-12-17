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

export const QCA_SETUP = `# Lipset: 18 demokracji Europy między wojnami.
# DEV dochód na osobę (USD), URB miasta (%),
# LIT umiejący czytać (%), IND robotnicy (%),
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

const SET = 'rozwiniete <- LR$DEV > 550';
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
      say: '18 demokracji Europy z lat 1918–1939, wybranych do porównania. Jeden wiersz to jeden kraj.',
      code: 'LR',
      pick: 'LR',
    },
    {
      say: '`DEV` dochód (USD), `URB` miasta (%), `LIT` czytanie (%), `IND` robotnicy (%), `STB` rządy.',
      code: 'names(LR)',
      pick: 'names(LR)',
    },
    {
      say: '`SURV` to ocena ustroju od −10 do 10: plus to demokracja, minus jej upadek. Polska ma −6.',
      code: 'LR$SURV',
      pick: 'LR$SURV',
    },
    {
      say: 'Dane wyglądają ilościowo. Korelacja bogactwa z przetrwaniem to 0,74: związek jest silny.',
      code: 'cor(LR$DEV, LR$SURV)',
      pick: 'cor(LR$DEV, LR$SURV)',
    },
    {
      say: 'Ale wykres mówi więcej: lewa góra jest pusta. Żaden biedny kraj nie utrzymał demokracji.',
      code: PLOT,
      pick: PLOT,
    },
    {
      say: 'Austria i Niemcy: bogate, a upadły. Dla regresji to szum, dla QCA pytanie: co je różni?',
      code: 'filter(LR, DEV > 550, SURV < 0)',
      pick: 'filter(LR, DEV > 550, SURV < 0)',
    },
    {
      say: 'QCA pyta nie „o ile”, tylko „czy kraj jest w **zbiorze** bogatych”. Próg 550 USD: 10 krajów.',
      code: `${SET}\nLR$kraj[rozwiniete]`,
      pick: 'LR$kraj[rozwiniete]',
    },
  ],

  play: {
    say: 'Twoja kolej. Zrób inny zbiór albo przesuń próg i zobacz, kto wypada.',
    code: `${SET}\nLR$kraj[rozwiniete]`,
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
      all: 'To liczba wszystkich krajów. Najpierw zrób warunek `LR$LIT > 75`, potem go policz.',
      dev: 'To zbiór krajów rozwiniętych z `DEV`. Pytanie jest o kolumnę `LIT`.',
      general: 'Jeszcze nie to. Zrób warunek na kolumnie `LIT` i policz go `sum()`.',
    },
    success: 'Dobrze. Piśmiennych krajów jest 13, z Polską.',
    note: 'Próg to decyzja badacza: przy 600 USD wypadają CZ i FI, choć demokracja tam przetrwała.',

    nearMisses: [
      { name: 'outside the set', expect: 'outside', code: 'sum(LR$LIT <= 75)' },
      { name: 'all countries', expect: 'all', code: 'length(LR$LIT > 75)' },
      { name: 'wrong column', expect: 'dev', code: 'sum(LR$DEV > 550)' },
      { name: 'a number typed in', expect: 'typed', code: '13' },
    ],

    diagnose({ value, code, result }) {
      if (result?.reason === 'typed' && typedIn(code)) return 'typed';
      const x = number(value);
      if (x === 5) return 'outside';
      if (x === 18) return 'all';
      if (x === 10) return 'dev';
      return 'general';
    },
  },
};

export default qcaSets;
