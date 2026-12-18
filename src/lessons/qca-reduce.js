/**
 * Lesson: two rows, one recipe -- module 16, lecture 10 (D203, rebuilt in D204).
 *
 * Why first: the truth table of 78 has two survival rows, and each is a sufficient recipe
 * with three parts. Is every part needed? A condition that does not change the outcome
 * does not explain it. QCA shortens the recipe with one rule (Ragin; Potocki and Lassota:
 * "Abc porównujemy z ABc i otrzymujemy Ac"): two rows with the same outcome that differ
 * in one condition only merge, and that condition goes. D204 builds this on the student's
 * own table (DEV, URB, STB): the two survival rows differ only in URB, so URB goes and
 * DEV*STB stays, which is what `minimize()` gives with and without remainders (WSL R,
 * scratchpad verify.R). The empty rows (poor and urban) are named "reszta logiczna" once.
 * Then the other outcome, analysed on its own: every poor country fell and every unstable
 * one fell (sufficiency of ~DEV and ~STB for collapse, 1 each); five had both.
 */

import { typedIn, oneCell } from './schema.js';
import { isAtomic, rLength } from '../core/rvalue.js';
import { QCA_SETUP, ZB, ownCode, tableRows } from './qca-sets.js';
import { TABELA } from './qca-truth.js';

const SETUP = `${QCA_SETUP}\n${ZB}\n${TABELA}`;
const PAIR = 'filter(zb, DEV, STB)';
const POOR = 'biedne <- filter(zb, !DEV)';
const SHAKY = 'chwiejne <- filter(zb, !STB)';
const SOLUTION = `zb |>
  group_by(DEV, IND, STB) |>
  summarise(krajow = n(), przetrwalo = sum(SURV)) |>
  filter(przetrwalo == krajow) |>
  nrow()`;

const number = (raw) => {
  const value = oneCell(raw);
  return value && isAtomic(value) && rLength(value) === 1 ? Number(value.values[0]) : NaN;
};

/** In the DEV, IND, STB table democracy survived everywhere in 2 rows, which differ only in IND (D205). */
function check({ value, code }) {
  if (typedIn(code)) return { ok: false, reason: 'typed' };
  // "Someone survived" also gives 2 here; the question is "everyone survived".
  // The preloaded table is on URB; the task asks for a new one on IND.
  const own = ownCode(code);
  // A new table: IND must be a grouping key, not just a variable name.
  if (!/(group_by|count)\([^)]*IND/.test(own)) return { ok: false, reason: 'shortcut' };
  // Every survival row must be complete: the survivors are compared with the row size.
  const sizes = own.replace(/\b\w+\s*=\s*n\(\)/g, '');
  // "Everyone survived": survivors equal the row size, or a share of 1. A share above 0 is "someone".
  const complete = /[A-Za-z_]\w*\s*==\s*(\w+\$)?(krajow|n)\b|\b(krajow|n)\s*==\s*(\w+\$)?[A-Za-z_]\w*|(mean\(\s*SURV\s*\)|\/\s*(\w+\$)?(krajow|n)\b)[\s\S]*(==|>=)\s*1\b|all\(\s*SURV\s*\)/.test(sizes)
    && !/(?<!\/\s*(\w+\$)?)\b(krajow|n)\s*==\s*\d/.test(sizes);
  if (!complete) return { ok: false, reason: 'any' };
  return number(value) === 2 ? { ok: true } : { ok: false, reason: 'wrong-value' };
}
check.compare = {};

export const qcaReduce = {
  id: 'qca-reduce',
  module: 16,
  lecture: 10,
  requires: ['qca-truth'],
  title: 'Dwa wiersze, jeden przepis',
  setup: SETUP,

  scenes: [
    {
      say: 'Tabela dała dwa przepisy z trzema częściami. Czy każda część jest potrzebna?',
      code: `${ZB}\n${TABELA}\nfilter(tabela, przetrwalo == krajow)`,
      pick: 'filter(tabela, przetrwalo == krajow)',
    },
    {
      say: 'Te dwa wiersze różnią się tylko `URB`, a wynik jest ten sam. Tu `URB` nic nie wyjaśnia.',
      code: `${TABELA}\nfilter(tabela, przetrwalo == krajow)`,
      pick: 'filter(tabela, przetrwalo == krajow)',
      tap: 'przetrwalo == krajow',
    },
    {
      say: 'To **minimalizacja**: wiersze z tym samym wynikiem, różne w jednym warunku, łączymy bez niego.',
      code: PAIR,
      pick: PAIR,
    },
    {
      say: 'Zostaje **rozwiązanie** `DEV*STB → SURV`. W zapisie QCA `*` to „i”, `+` „albo”, `~` „nie”.',
      code: `${PAIR}$SURV`,
      pick: `${PAIR}$SURV`,
    },
    {
      say: 'Puste wiersze to **reszty logiczne**: nie wiadomo, co w nich. Do `DEV*STB` nie były potrzebne.',
      code: 'filter(zb, !DEV, URB)',
      pick: 'filter(zb, !DEV, URB)',
    },
    {
      say: 'Upadek badamy osobno, bez zakładania lustra (**asymetria**). Biedne upadły wszystkie.',
      code: `${POOR}\nmean(!biedne$SURV)`,
      pick: 'mean(!biedne$SURV)',
    },
    {
      say: 'Niestabilne też upadły: dwie drogi to **ekwifinalność**. Lustro `~DEV + ~STB` zakłada reszty.',
      code: `${SHAKY}\nmean(!chwiejne$SURV)\nsum(!zb$DEV & !zb$STB)`,
      pick: 'sum(!zb$DEV & !zb$STB)',
    },
  ],

  play: {
    say: 'Z `LIT` zamiast `URB` nie ma pary do łączenia: bogatych bez `LIT` nie było (pusty wiersz).',
    code: PAIR,
    chips: [
      'zb |>\n  group_by(DEV, LIT, STB) |>\n  summarise(krajow = n(), przetrwalo = sum(SURV))',
      'filter(zb, DEV, !LIT)',
      'filter(zb, kraj %in% c("AU", "DE"))',
    ],
  },

  task: {
    prompt: 'Zbuduj tabelę prawdy z `DEV`, `IND` i `STB`. W ilu wierszach demokracja przetrwała we wszystkich krajach?',
    starter: '',
    check,
    solution: SOLUTION,
    hints: [
      'Tak jak przy tabeli prawdy: `group_by(DEV, IND, STB)` i `summarise(krajow = n(), przetrwalo = sum(SURV))`.',
      'Zostaw wiersze, gdzie `przetrwalo == krajow`, i policz je `nrow()`.',
    ],
    messages: {
      table: 'Masz właściwe wiersze, ale to tabela. Policz je: `nrow()`.',
      typed: 'Liczba ma wyjść z kodu. Zbuduj tabelę i policz jej wiersze.',
      shortcut: 'Ta liczba wyszła z gotowej tabeli z `URB`. Zbuduj nową, z `DEV`, `IND` i `STB`.',
      any: 'Liczba się zgadza, ale to wiersze, gdzie ktoś przetrwał. Pytanie: wszyscy, czyli `przetrwalo == krajow`.',
      rows: 'To wszystkie wiersze tabeli. Zostaw tylko te, gdzie przetrwała wszędzie.',
      countries: 'To liczba krajów, a pytanie jest o wiersze, czyli kombinacje.',
      general: 'Jeszcze nie to. Zbuduj tabelę z `DEV`, `IND`, `STB` i policz wiersze z `przetrwalo == krajow`.',
    },
    success: 'Dobrze. Są 2, różne tylko w IND, więc zostaje DEV i STB.',
    note: 'Bez reszt upadek to `~DEV*~URB + DEV*~STB`. Samo `~DEV` mówi też o biednych z miastami, a takich nie było.',

    nearMisses: [
      { name: 'someone survived', expect: 'any', code: 'tabela2 <- summarise(group_by(zb, DEV, IND, STB), krajow = n(), przetrwalo = sum(SURV))\nsum(tabela2$przetrwalo > 0)' },
      { name: 'a share above zero', expect: 'any', code: 't2 <- summarise(group_by(zb, DEV, IND, STB), krajow = n(), przetrwalo = sum(SURV))\nsum(t2$przetrwalo / t2$krajow > 0)' },
      { name: 'consistency column above zero', expect: 'any', code: 't2 <- summarise(group_by(zb, DEV, IND, STB), krajow = n(), przetrwalo = sum(SURV))\nt2 <- mutate(t2, spojnosc = przetrwalo / krajow)\nsum(t2$spojnosc > 0)' },
      { name: 'mean above zero', expect: 'any', code: 't2 <- summarise(group_by(zb, DEV, IND, STB), s = mean(SURV))\nsum(t2$s > 0)' },
      { name: 'the right rows, not counted', expect: 'table', code: 't2 <- summarise(group_by(zb, DEV, IND, STB), krajow = n(), przetrwalo = sum(SURV))\nfilter(t2, przetrwalo == krajow)' },
      { name: 'the preloaded URB table', expect: 'shortcut', code: 'sum(tabela$przetrwalo == tabela$krajow)' },
      { name: 'all rows', expect: 'rows', code: 'nrow(count(zb, DEV, IND, STB))' },
      { name: 'countries', expect: 'countries', code: 'sum(zb$SURV)' },
      { name: 'a number typed in', expect: 'typed', code: '2' },
    ],

    diagnose({ value, code, result }) {
      if (result?.reason === 'typed' && typedIn(code)) return 'typed';
      if (tableRows(value) === 2) return 'table';
      const x = number(value);
      if (x === 5) return 'rows';
      if (x === 8) return 'countries';
      if (result?.reason === 'shortcut') return 'shortcut';
      if (result?.reason === 'any' && x === 2) return 'any';
      return 'general';
    },
  },
};

export default qcaReduce;
