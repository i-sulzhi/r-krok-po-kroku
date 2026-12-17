/**
 * Lesson: two rows, one recipe -- module 16, lecture 10 (D203).
 *
 * Why first: the truth table's answer is long ("developed, literate and stable"). A shorter
 * recipe says which conditions really matter and is easier to check against the cases.
 * QCA shortens it with one rule (Ragin; Potocki and Lassota: "Abc porównujemy z ABc i
 * otrzymujemy Ac"): two rows with the same outcome that differ in one condition only
 * merge, and that condition goes. The real pair in the data: Finland and Ireland against
 * France and Sweden, the same in everything but IND, all survived. For LIT there is no such
 * pair, because no developed country was illiterate; dropping LIT means assuming such a
 * country would have survived, which is what `minimize(include = "?")` does in the lab
 * (DEV*STB). Then the other side: the ten collapses were poor or unstable, two roads to
 * the same end. Numbers from WSL R (scratchpad qnew.R).
 */

import { typedIn, oneCell } from './schema.js';
import { isAtomic, rLength } from '../core/rvalue.js';
import { QCA_SETUP, ZB } from './qca-sets.js';

const SETUP = `${QCA_SETUP}\n${ZB}`;
const PAIR = 'filter(zb, kraj %in% c("FI", "IE", "FR", "SE"))';
const FALLEN = 'filter(zb, !SURV) |> count(DEV, STB)';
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
      say: 'Przepis „bogate, piśmienne, stabilne” ma trzy części. Krótszy łatwiej sprawdzić.',
      code: `${ZB}\nfilter(zb, DEV, LIT, STB)`,
      pick: 'filter(zb, DEV, LIT, STB)',
    },
    {
      say: 'Zasada QCA: dwa wiersze z tym samym wynikiem, różne w jednej cesze. Tu taka para krajów.',
      code: PAIR,
      pick: PAIR,
    },
    {
      say: 'Różni je tylko `IND`, a wynik ten sam. `IND` nie gra tu roli: dwa wiersze stają się jednym.',
      code: PAIR,
      pick: PAIR,
      tap: 'kraj %in% c("FI", "IE", "FR", "SE")',
    },
    {
      say: 'Dla `LIT` takiej pary nie ma: bogatych krajów bez czytania nie było. Ten wiersz jest pusty.',
      code: 'filter(zb, DEV, !LIT)',
      pick: 'filter(zb, DEV, !LIT)',
    },
    {
      say: 'Jeśli założymy, że taki kraj też by przetrwał, `LIT` odpada. Zostaje: bogate i stabilne.',
      code: 'filter(zb, DEV, STB)',
      pick: 'filter(zb, DEV, STB)',
    },
    {
      say: 'Ten krótszy przepis stoi na założeniu o kraju, którego nie było. Badacz musi to napisać.',
      code: 'filter(zb, DEV, STB)$SURV',
      pick: 'filter(zb, DEV, STB)$SURV',
    },
    {
      say: 'A upadek? Kraje biedne albo niestabilne: dwie różne drogi do tego samego końca.',
      code: FALLEN,
      pick: FALLEN,
    },
  ],

  play: {
    say: 'Twoja kolej. Poszukaj innych par krajów, które różnią się jedną cechą.',
    code: PAIR,
    chips: [
      'filter(zb, kraj %in% c("AU", "DE"))',
      'filter(zb, kraj %in% c("BE", "CZ", "NL", "UK", "FR", "SE"))',
      'filter(zb, !DEV, STB)',
    ],
  },

  task: {
    prompt: 'Ile demokracji upadło w krajach bogatych, ale niestabilnych? To druga droga do upadku.',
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
    success: 'Dobrze. To Austria i Niemcy: 2 kraje.',
    note: 'Pakiet QCA robi to upraszczanie sam: `minimize()`. W laboratorium da ten sam przepis.',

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
