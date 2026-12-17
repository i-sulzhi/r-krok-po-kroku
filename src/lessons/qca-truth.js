/**
 * Lesson: the truth table -- module 16, lecture 10 (D203).
 *
 * Why first: checking combinations one `filter()` at a time is slow and easy to get wrong.
 * The truth table (tabela prawdy) lists every combination of conditions once, with how
 * many countries have it and how many of them kept democracy. How: `group_by()` and
 * `summarise()` from lecture 3. Three conditions, the three that were necessary (DEV, LIT,
 * STB), so the table has 2 x 2 x 2 = 8 possible rows and fits on a screen (D201). Numbers
 * from WSL R: 6 rows hold countries, survival only in "developed, literate, stable" (8 of
 * 8); the two missing rows are developed and illiterate, which no country was.
 */

import { typedIn, oneCell } from './schema.js';
import { isAtomic, rLength } from '../core/rvalue.js';
import { QCA_SETUP, ZB } from './qca-sets.js';

const SETUP = `${QCA_SETUP}\n${ZB}`;
export const TABELA = `tabela <- zb |>
  group_by(DEV, LIT, STB) |>
  summarise(krajow = n(), przetrwalo = sum(SURV))`;
const SOLUTION = `${TABELA}\nsum(tabela$przetrwalo == 0)`;

const number = (raw) => {
  const value = oneCell(raw);
  return value && isAtomic(value) && rLength(value) === 1 ? Number(value.values[0]) : NaN;
};

/** In five of the six combinations every democracy fell. */
function check({ value, code }) {
  if (typedIn(code)) return { ok: false, reason: 'typed' };
  return number(value) === 5 ? { ok: true } : { ok: false, reason: 'wrong-value' };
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
      say: 'Sprawdzanie kombinacji po jednej trwa. Zbierzmy kraje o tych samych odpowiedziach.',
      code: `${ZB}\ncount(zb, DEV, LIT, STB)`,
      pick: 'count(zb, DEV, LIT, STB)',
    },
    {
      say: 'Bierzemy trzy warunki, które były konieczne. `summarise()` dopisuje, ile krajów przetrwało.',
      code: `${TABELA}\ntabela`,
      pick: 'tabela',
    },
    {
      say: 'To **tabela prawdy**. Jeden wiersz to jedna kombinacja cech, a nie jeden kraj.',
      code: `${TABELA}\ntabela`,
      pick: 'tabela',
      tap: 'group_by(DEV, LIT, STB)',
    },
    {
      say: 'Węgry i Polska są w jednym wierszu: biedne, piśmienne, niestabilne. Obie upadły.',
      code: 'filter(zb, !DEV, LIT, !STB)',
      pick: 'filter(zb, !DEV, LIT, !STB)',
    },
    {
      say: 'Trzy pytania tak/nie dają 2 × 2 × 2 = 8 kombinacji. W tabeli jest tylko 6.',
      code: `${TABELA}\nnrow(tabela)`,
      pick: 'nrow(tabela)',
    },
    {
      say: 'Brakuje krajów bogatych, gdzie mało kto czytał. Takich nie było. To **puste wiersze**.',
      code: 'filter(zb, DEV, !LIT)',
      pick: 'filter(zb, DEV, !LIT)',
    },
    {
      say: 'Demokracja przetrwała tylko w jednym wierszu: bogate, piśmienne i stabilne, 8 z 8.',
      code: `${TABELA}\nfilter(tabela, przetrwalo > 0)`,
      pick: 'filter(tabela, przetrwalo > 0)',
    },
  ],

  play: {
    say: 'Twoja kolej. Zbuduj tabelę z innych warunków i policz puste wiersze.',
    code: `${TABELA}\ntabela`,
    chips: [
      'zb |>\n  group_by(DEV, URB) |>\n  summarise(krajow = n(), przetrwalo = sum(SURV))',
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
    success: 'Dobrze. W 5 z 6 kombinacji demokracja upadła wszędzie.',
    note: 'Z pięcioma warunkami byłoby 32 kombinacje na 18 krajów. Pustych wierszy byłoby więcej niż pełnych.',

    nearMisses: [
      { name: 'all rows', expect: 'rows', code: `${TABELA}\nnrow(tabela)` },
      { name: 'survival rows', expect: 'survived', code: `${TABELA}\nsum(tabela$przetrwalo > 0)` },
      { name: 'countries, not rows', expect: 'countries', code: 'sum(!zb$SURV)' },
      { name: 'a number typed in', expect: 'typed', code: '5' },
    ],

    diagnose({ value, code, result }) {
      if (result?.reason === 'typed' && typedIn(code)) return 'typed';
      const x = number(value);
      if (x === 6) return 'rows';
      if (x === 1) return 'survived';
      if (x === 10) return 'countries';
      return 'general';
    },
  },
};

export default qcaTruth;
