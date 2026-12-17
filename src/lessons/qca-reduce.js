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
import { QCA_SETUP, ZB } from './qca-sets.js';
import { TABELA } from './qca-truth.js';

const SETUP = `${QCA_SETUP}\n${ZB}\n${TABELA}`;
const PAIR = 'filter(zb, DEV, STB)';
const POOR = 'biedne <- filter(zb, !DEV)';
const SHAKY = 'chwiejne <- filter(zb, !STB)';
const SOLUTION = 'sum(zb$DEV & !zb$STB)';

const number = (raw) => {
  const value = oneCell(raw);
  return value && isAtomic(value) && rLength(value) === 1 ? Number(value.values[0]) : NaN;
};

/** Two fallen democracies were rich but unstable: Austria and Germany. */
function check({ value, code }) {
  if (typedIn(code)) return { ok: false, reason: 'typed' };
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
      code: `${ZB}\n${TABELA}\nfilter(tabela, przetrwalo > 0)`,
      pick: 'filter(tabela, przetrwalo > 0)',
    },
    {
      say: 'Cecha, która nie zmienia wyniku, nic nie wyjaśnia. Te dwa wiersze różnią się tylko `URB`.',
      code: `${TABELA}\nfilter(tabela, przetrwalo > 0)`,
      pick: 'filter(tabela, przetrwalo > 0)',
      tap: 'przetrwalo > 0',
    },
    {
      say: 'Zasada QCA: dwa wiersze z tym samym wynikiem, różne w jednej cesze, łączymy. `URB` odpada.',
      code: PAIR,
      pick: PAIR,
    },
    {
      say: 'Zostaje krótki przepis: bogate i stabilne. To **rozwiązanie**. Obejmuje te same 8 krajów.',
      code: `${PAIR}$SURV`,
      pick: `${PAIR}$SURV`,
    },
    {
      say: 'Puste wiersze (**reszta logiczna**) nie przeszkadzają: są biedne, a przepis mówi o bogatych.',
      code: 'filter(zb, !DEV, URB)',
      pick: 'filter(zb, !DEV, URB)',
    },
    {
      say: 'A upadek? Pytamy osobno. Wśród krajów biednych demokracja upadła w każdym.',
      code: `${POOR}\nmean(!biedne$SURV)`,
      pick: 'mean(!biedne$SURV)',
    },
    {
      say: 'Wśród niestabilnych też w każdym. Dwie drogi do jednego końca; 5 krajów miało obie.',
      code: `${SHAKY}\nmean(!chwiejne$SURV)`,
      pick: 'mean(!chwiejne$SURV)',
    },
  ],

  play: {
    say: 'Twoja kolej. Spróbuj tej zasady na tabeli z `LIT` zamiast `URB`: tam para wypada w pustym wierszu.',
    code: PAIR,
    chips: [
      'zb |>\n  group_by(DEV, LIT, STB) |>\n  summarise(krajow = n(), przetrwalo = sum(SURV))',
      'filter(zb, DEV, !LIT)',
      'filter(zb, kraj %in% c("AU", "DE"))',
    ],
  },

  task: {
    prompt: 'Ile krajów było bogatych, ale niestabilnych? Wszystkie upadły: to druga droga do upadku.',
    starter: '',
    check,
    solution: SOLUTION,
    hints: [
      '„Niestabilny” to `!zb$STB`.',
      'Połącz `zb$DEV & !zb$STB` i policz `sum()`. Wszystkie te kraje upadły.',
    ],
    messages: {
      typed: 'Liczba ma wyjść z kodu. Policz ją z tabeli `zb`.',
      poorStable: 'To kraje biedne i stabilne. Pytanie jest o bogate (`DEV`) i niestabilne (`!STB`).',
      both: 'To kraje biedne i niestabilne. Pytanie jest o bogate i niestabilne.',
      fallen: 'To wszystkie upadłe demokracje. Zostaw tylko bogate i niestabilne.',
      general: 'Jeszcze nie to. Połącz `zb$DEV & !zb$STB` i policz `sum()`.',
    },
    success: 'Dobrze. To Austria i Niemcy: oba kraje upadły.',
    note: 'Pakiet QCA robi to upraszczanie sam: `minimize()`. W laboratorium da ten sam przepis `DEV*STB`.',

    nearMisses: [
      { name: 'poor and stable', expect: 'poorStable', code: 'sum(!zb$DEV & zb$STB)' },
      { name: 'poor and unstable', expect: 'both', code: 'sum(!zb$DEV & !zb$STB)' },
      { name: 'all fallen', expect: 'fallen', code: 'sum(!zb$SURV)' },
      { name: 'a number typed in', expect: 'typed', code: '2' },
    ],

    diagnose({ value, code, result }) {
      if (result?.reason === 'typed' && typedIn(code)) return 'typed';
      const x = number(value);
      if (x === 3) return 'poorStable';
      if (x === 5) return 'both';
      if (x === 10) return 'fallen';
      return 'general';
    },
  },
};

export default qcaReduce;
