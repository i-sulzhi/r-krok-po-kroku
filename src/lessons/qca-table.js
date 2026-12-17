/**
 * Lesson: a yes/no table -- module 16, lecture 10 (D203).
 *
 * Why first: QCA compares countries by combinations of features, and in raw numbers two
 * countries are hard to compare (every column has its own scale). Turning each column into
 * a yes/no answer makes the comparison readable: Poland and Finland differ in two answers
 * only. The tool is the `mutate()` of lecture 2 with the thresholds of exercise 74 (the
 * package's crisp thresholds, checked against `LC` in WSL R). STB is the number of
 * governments, so it turns round: fewer than ten means stable.
 *
 * The QCA words (przypadek, warunek, wynik) come after the student has seen what they name,
 * in Potocki and Lassota's Polish (Studia Politologiczne 59, 2021).
 */

import { typedIn, oneCell } from './schema.js';
import { isAtomic, rLength } from '../core/rvalue.js';
import { QCA_SETUP, ZB } from './qca-sets.js';

const TWO = 'filter(LR, kraj %in% c("PL", "FI"))';
const TWO_SETS = 'filter(zb, kraj %in% c("PL", "FI"))';
const SOLUTION = `${ZB}\nsum(zb$DEV & zb$STB)`;

const number = (raw) => {
  const value = oneCell(raw);
  return value && isAtomic(value) && rLength(value) === 1 ? Number(value.values[0]) : NaN;
};

/** Eight countries are both developed and stable. */
function check({ value, code }) {
  if (typedIn(code)) return { ok: false, reason: 'typed' };
  return number(value) === 8 ? { ok: true } : { ok: false, reason: 'wrong-value' };
}
check.compare = {};

export const qcaTable = {
  id: 'qca-table',
  module: 16,
  lecture: 10,
  requires: ['qca-sets'],
  title: 'Tabela tak albo nie',
  setup: QCA_SETUP,

  scenes: [
    {
      say: 'Finlandia utrzymała demokrację, Polska nie. Czym się różnią? W liczbach trudno to ocenić.',
      code: TWO,
      pick: TWO,
    },
    {
      say: 'Łatwiej porównać odpowiedzi „tak” albo „nie”. Pytanie pierwsze: czy kraj był bogaty?',
      code: 'mutate(LR, DEV = DEV > 550)',
      pick: 'mutate(LR, DEV = DEV > 550)',
    },
    {
      say: 'Tak samo z resztą. Progi wybiera badacz z teorii, np. czy połowa ludzi żyje w miastach.',
      code: `${ZB}\nzb`,
      pick: 'zb',
      tap: 'URB > 50',
    },
    {
      say: '`STB` to liczba rządów. Mało rządów to stabilność, więc tu stoi znak <, a nie >.',
      code: `${ZB}\nzb`,
      pick: 'zb',
      tap: 'STB < 10',
    },
    {
      say: 'Teraz widać: różnią się tylko bogactwem i stabilnością. Może to one zdecydowały?',
      code: `${ZB}\n${TWO_SETS}`,
      pick: TWO_SETS,
    },
    {
      say: 'W QCA kraj to **przypadek**, cecha tak/nie to **warunek**, a `SURV` to **wynik**.',
      code: `${ZB}\nfilter(zb, kraj == "PL")`,
      pick: 'filter(zb, kraj == "PL")',
    },
  ],

  play: {
    say: 'Twoja kolej. Porównaj inne kraje albo zmień próg i zobacz, kto zmienia odpowiedź.',
    code: `${ZB}\n${TWO_SETS}`,
    chips: [
      `${ZB}\nfilter(zb, kraj %in% c("AU", "DE", "CZ"))`,
      `${ZB}\nfilter(zb, DEV, !SURV)`,
      'filter(mutate(LR, DEV = DEV > 600), kraj %in% c("CZ", "FI"))',
    ],
  },

  task: {
    prompt: 'Ile krajów było naraz bogatych (`DEV`) i stabilnych (`STB`)? Co się z nimi stało, zobaczymy dalej.',
    starter: `${ZB}\n`,
    check,
    solution: SOLUTION,
    hints: [
      '„Naraz” w R to `&`: `zb$DEV & zb$STB`.',
      'Kraje z TRUE policzy `sum()`.',
    ],
    messages: {
      typed: 'Liczba ma wyjść z kodu. Policz ją z tabeli `zb`.',
      dev: 'To tylko kraje bogate. Dodaj drugi warunek: `& zb$STB`.',
      stb: 'To tylko kraje stabilne. Dodaj drugi warunek: `zb$DEV &`.',
      or: 'To kraje bogate albo stabilne (`|`). Pytanie jest o oba naraz: `&`.',
      general: 'Jeszcze nie to. Połącz dwa warunki znakiem `&` i policz `sum()`.',
    },
    success: 'Dobrze. Bogatych i stabilnych krajów jest 8.',
    note: 'Kraj może też być „trochę” w zbiorze, np. 0,6. To zbiory rozmyte; są w laboratorium dla chętnych.',

    nearMisses: [
      { name: 'only DEV', expect: 'dev', code: `${ZB}\nsum(zb$DEV)` },
      { name: 'only STB', expect: 'stb', code: `${ZB}\nsum(zb$STB)` },
      { name: 'or instead of and', expect: 'or', code: `${ZB}\nsum(zb$DEV | zb$STB)` },
      { name: 'a number typed in', expect: 'typed', code: '8' },
    ],

    diagnose({ value, code, result }) {
      if (result?.reason === 'typed' && typedIn(code)) return 'typed';
      const x = number(value);
      if (x === 10) return 'dev';
      if (x === 11) return 'stb';
      if (x === 13) return 'or';
      return 'general';
    },
  },
};

export default qcaTable;
