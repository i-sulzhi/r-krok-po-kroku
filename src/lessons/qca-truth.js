/**
 * Lesson: the truth table -- module 16, lecture 10 (D203).
 *
 * Why first: checking combinations one `filter()` at a time is slow and easy to get wrong.
 * The truth table (tabela prawdy) lists every combination of conditions once, with how
 * many countries have it and how many of them kept democracy. How: `group_by()` and
 * `summarise()` from lecture 3. Three conditions chosen from theory, not from the result
 * (D204, after the audit: choosing the necessary ones made the answer circular): wealth,
 * towns and stability (DEV, URB, STB), so 2 x 2 x 2 = 8 possible rows. Numbers from WSL R:
 * 6 rows hold countries; survival in two rows, FI FR IE SE and BE CZ NL UK, 4 of 4 each;
 * the two empty rows are poor and urban, which no country was; Poland shares a row with
 * Greece, Hungary, Portugal and Spain.
 */

import { typedIn, oneCell } from './schema.js';
import { isAtomic, rLength } from '../core/rvalue.js';
import { QCA_SETUP, ZB } from './qca-sets.js';

const SETUP = `${QCA_SETUP}\n${ZB}`;
export const TABELA = `tabela <- zb |>
  group_by(DEV, URB, STB) |>
  summarise(krajow = n(), przetrwalo = sum(SURV))`;
const SOLUTION = `${TABELA}\nsum(tabela$przetrwalo == 0)`;

const number = (raw) => {
  const value = oneCell(raw);
  return value && isAtomic(value) && rLength(value) === 1 ? Number(value.values[0]) : NaN;
};

/** In four of the six combinations every democracy fell. */
function check({ value, code }) {
  if (typedIn(code)) return { ok: false, reason: 'typed' };
  return number(value) === 4 ? { ok: true } : { ok: false, reason: 'wrong-value' };
}
check.compare = {};

export const qcaTruth = {
  id: 'qca-truth',
  module: 16,
  lecture: 10,
  requires: ['qca-sufficient'],
  title: 'Tabela prawdy',
  setup: SETUP,

  scenes: [
    {
      say: 'Szukaliśmy przepisu po kawałku. **Tabela prawdy** pokazuje naraz wszystkie kombinacje cech.',
      code: `${ZB}\ncount(zb, DEV, URB, STB)`,
      pick: 'count(zb, DEV, URB, STB)',
    },
    {
      say: 'Trzy warunki z teorii: bogactwo, miasta i stabilność. Wybór warunków to decyzja badacza.',
      code: `${TABELA}\ntabela`,
      pick: 'tabela',
    },
    {
      say: 'Wiersz to kombinacja cech, nie kraj. `przetrwalo` mówi, w ilu krajach z wiersza przetrwała.',
      code: `${TABELA}\ntabela`,
      pick: 'tabela',
      tap: 'sum(SURV)',
    },
    {
      say: 'Polska jest w jednym wierszu z Grecją, Węgrami, Portugalią i Hiszpanią. Wszędzie upadła.',
      code: 'filter(zb, !DEV, !URB, !STB)',
      pick: 'filter(zb, !DEV, !URB, !STB)',
    },
    {
      say: 'Trzy pytania tak/nie dają 2 × 2 × 2 = 8 kombinacji. W tabeli jest tylko 6.',
      code: `${TABELA}\nnrow(tabela)`,
      pick: 'nrow(tabela)',
    },
    {
      say: 'Brakuje krajów biednych z dużymi miastami: takich nie było. To **puste wiersze**.',
      code: 'filter(zb, !DEV, URB)',
      pick: 'filter(zb, !DEV, URB)',
    },
    {
      say: 'Demokracja przetrwała w dwóch wierszach. Każdy to gotowy przepis wystarczający, ale długi.',
      code: `${TABELA}\nfilter(tabela, przetrwalo > 0)`,
      pick: 'filter(tabela, przetrwalo > 0)',
    },
  ],

  play: {
    say: 'Twoja kolej. Tabela z `DEV` i `LIT` ma wiersz 8 z 10: część przetrwała, część nie. To **sprzeczność**.',
    code: `${TABELA}\ntabela`,
    chips: [
      'zb |>\n  group_by(DEV, LIT) |>\n  summarise(krajow = n(), przetrwalo = sum(SURV))',
      'zb |>\n  group_by(DEV, URB, LIT, IND, STB) |>\n  summarise(krajow = n(), przetrwalo = sum(SURV))',
    ],
  },

  task: {
    prompt: 'W ilu wierszach tabeli prawdy demokracja upadła we wszystkich krajach (nikt nie przetrwał)?',
    starter: `${TABELA}\n`,
    check,
    solution: SOLUTION,
    hints: [
      'Nikt nie przetrwał, gdy `przetrwalo == 0`.',
      'Wiersze z TRUE policzy `sum()`.',
    ],
    messages: {
      typed: 'Liczba ma wyjść z kodu. Policz ją z tabeli `tabela`.',
      rows: 'To wszystkie wiersze tabeli. Zostaw te, gdzie `przetrwalo == 0`.',
      survived: 'To wiersze, gdzie demokracja przetrwała. Pytanie jest o te, gdzie upadła wszędzie.',
      countries: 'To liczba krajów, gdzie upadła. Pytanie jest o wiersze, czyli kombinacje.',
      general: 'Jeszcze nie to. Policz wiersze tabeli z `przetrwalo == 0`.',
    },
    success: 'Dobrze. W 4 z 6 kombinacji upadła wszędzie.',
    note: 'Z pięcioma warunkami byłyby 32 kombinacje na 18 krajów. Pustych wierszy byłoby więcej niż pełnych.',

    nearMisses: [
      { name: 'all rows', expect: 'rows', code: `${TABELA}\nnrow(tabela)` },
      { name: 'survival rows', expect: 'survived', code: `${TABELA}\nsum(tabela$przetrwalo > 0)` },
      { name: 'countries, not rows', expect: 'countries', code: 'sum(!zb$SURV)' },
      { name: 'a number typed in', expect: 'typed', code: '4' },
    ],

    diagnose({ value, code, result }) {
      if (result?.reason === 'typed' && typedIn(code)) return 'typed';
      const x = number(value);
      if (x === 6) return 'rows';
      if (x === 2) return 'survived';
      if (x === 10) return 'countries';
      return 'general';
    },
  },
};

export default qcaTruth;
