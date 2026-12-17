/**
 * Lesson: what democracy never survived without -- module 16, lecture 10 (D203).
 *
 * Why first: a researcher asks whether some feature was present wherever democracy
 * survived. If so, no survival happened without it: that is a necessary condition, and it
 * tells which conditions were prerequisites. How: keep only the survivors (`filter()`) and
 * take the share of TRUE in a column (`mean()` of TRUE/FALSE, lecture 3). Numbers from WSL
 * R: DEV 1, LIT 1, STB 1, URB 0.5, IND 0.75 among the eight survivors.
 *
 * The trap is the one students make most: necessary is read as "leads to". Austria and
 * Germany were developed and fell; the next exercise asks the other question.
 */

import { typedIn, oneCell } from './schema.js';
import { isAtomic, rLength } from '../core/rvalue.js';
import { QCA_SETUP, ZB } from './qca-sets.js';

const SETUP = `${QCA_SETUP}\n${ZB}`;
const KEEP = 'przetrwaly <- filter(zb, SURV)';
const SOLUTION = `${KEEP}\nmean(przetrwaly$LIT)`;

const number = (raw) => {
  const value = oneCell(raw);
  return value && isAtomic(value) && rLength(value) === 1 ? Number(value.values[0]) : NaN;
};
const near = (x, y) => Math.abs(x - y) < 1e-6;

/** Every survivor was literate: the share is 1, and it has to come from LIT. */
function check({ value, code }) {
  if (typedIn(code)) return { ok: false, reason: 'typed' };
  return near(number(value), 1) && /LIT/.test(code) ? { ok: true } : { ok: false, reason: 'wrong-value' };
}
check.compare = {};

export const qcaNecessary = {
  id: 'qca-necessary',
  module: 16,
  lecture: 10,
  requires: ['qca-table'],
  title: 'Bez czego się nie da',
  setup: SETUP,

  scenes: [
    {
      say: 'Pytanie badacza: czy jest cecha, bez której demokracja nigdzie nie przetrwała?',
      code: `${ZB}\n${KEEP}\nprzetrwaly`,
      pick: 'przetrwaly',
    },
    {
      say: 'Żeby to sprawdzić, patrzymy tylko na kraje, gdzie przetrwała. Wszystkie 8 ma `DEV` = TRUE.',
      code: `${KEEP}\nprzetrwaly$DEV`,
      pick: 'przetrwaly$DEV',
    },
    {
      say: 'Przy wielu krajach oczy zawodzą. `mean()` z TRUE/FALSE daje udział TRUE: tu 1, czyli 100%.',
      code: `${KEEP}\nmean(przetrwaly$DEV)`,
      pick: 'mean(przetrwaly$DEV)',
    },
    {
      say: 'Udział 1 znaczy: bez bogactwa demokracja nie przetrwała nigdzie. To **warunek konieczny**.',
      code: `${KEEP}\nmean(przetrwaly$DEV)`,
      pick: 'mean(przetrwaly$DEV)',
    },
    {
      say: 'Miasta dają tylko 0,5: połowa krajów, gdzie przetrwała, była wiejska. To nie konieczne.',
      code: `${KEEP}\nmean(przetrwaly$URB)`,
      pick: 'mean(przetrwaly$URB)',
    },
    {
      say: 'Konieczny nie znaczy wystarczający. Austria i Niemcy też były bogate, a demokracja upadła.',
      code: 'filter(zb, DEV, !SURV)',
      pick: 'filter(zb, DEV, !SURV)',
    },
  ],

  play: {
    say: 'Twoja kolej. Sprawdź inne warunki wśród krajów, gdzie demokracja przetrwała.',
    code: `${KEEP}\nmean(przetrwaly$URB)`,
    chips: [
      `${KEEP}\nmean(przetrwaly$IND)`,
      `${KEEP}\nmean(przetrwaly$STB)`,
      'upadly <- filter(zb, !SURV)\nmean(upadly$DEV)',
    ],
  },

  task: {
    prompt: 'Jaki udział krajów, gdzie demokracja przetrwała, umiał czytać (`LIT`)? Czy to warunek konieczny?',
    starter: `${KEEP}\n`,
    check,
    solution: SOLUTION,
    hints: [
      'Najpierw same kraje, gdzie przetrwała: `przetrwaly`.',
      'Udział TRUE w kolumnie da `mean(przetrwaly$LIT)`.',
    ],
    messages: {
      typed: 'Liczba ma wyjść z kodu. Policz ją z tabeli `przetrwaly`.',
      all: 'To udział we wszystkich 18 krajach. Pytanie jest tylko o kraje, gdzie demokracja przetrwała.',
      reversed: 'To odwrotne pytanie: ile krajów piśmiennych przetrwało. Weź kraje z `SURV` i kolumnę `LIT`.',
      column: 'Wyszło 1, ale z innej kolumny. Pytanie jest o `LIT`.',
      general: 'Jeszcze nie to. Weź `przetrwaly` i policz `mean()` kolumny `LIT`.',
    },
    success: 'Dobrze. Udział to 1, więc to warunek konieczny.',
    note: 'Warunek konieczny to nie przyczyna. Mówi tylko, że bez niego wyniku nie było.',

    nearMisses: [
      { name: 'all countries', expect: 'all', code: 'mean(zb$LIT)' },
      { name: 'the other direction', expect: 'reversed', code: 'mean(zb$SURV[zb$LIT])' },
      { name: 'wrong column', expect: 'column', code: `${KEEP}\nmean(przetrwaly$DEV)` },
      { name: 'a number typed in', expect: 'typed', code: '1' },
    ],

    diagnose({ value, code, result }) {
      if (result?.reason === 'typed' && typedIn(code)) return 'typed';
      const x = number(value);
      if (near(x, 13 / 18)) return 'all';
      if (near(x, 8 / 13)) return 'reversed';
      if (near(x, 1)) return 'column';
      return 'general';
    },
  },
};

export default qcaNecessary;
