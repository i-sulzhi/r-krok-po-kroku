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
import { QCA_SETUP, ZB, ownCode } from './qca-sets.js';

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
  const own = ownCode(code, KEEP);
  if (/\/\s*\d+\s*\)?\s*$/m.test(own)) return { ok: false, reason: 'typed' };
  if (/\b(min|all)\(/.test(own)) return { ok: false, reason: 'min' };
  if (/\b(max|any)\(/.test(own)) return { ok: false, reason: 'max' };
  if (/filter\([^)]*\bLIT\b[^)]*\)\s*\$\s*LIT/.test(own)) return { ok: false, reason: 'circle' };
  return near(number(value), 1) && /LIT/.test(own) && /przetrwaly|SURV/.test(own) ? { ok: true } : { ok: false, reason: 'wrong-value' };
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
      say: '„Bez niej nigdzie” znaczy: jest wszędzie, gdzie jest wynik. Patrzymy więc na te 8 krajów.',
      code: `${KEEP}\nprzetrwaly$DEV`,
      pick: 'przetrwaly$DEV',
    },
    {
      say: 'Wszędzie TRUE: kraje z wynikiem to **podzbiór** bogatych. `mean()` z TRUE/FALSE daje udział: 1.',
      code: `${KEEP}\nmean(przetrwaly$DEV)`,
      pick: 'mean(przetrwaly$DEV)',
    },
    {
      say: 'Pusto: wśród biednych (`!DEV`, „nie bogate”) żaden nie przetrwał. To **warunek konieczny**.',
      code: 'filter(zb, !DEV, SURV)',
      pick: 'filter(zb, !DEV, SURV)',
    },
    {
      say: 'Ten udział to **spójność** konieczności: 1 znaczy „bez wyjątku”. Bogactwo ma 1.',
      code: `${KEEP}\nmean(przetrwaly$DEV)`,
      pick: 'mean(przetrwaly$DEV)',
    },
    {
      say: '`URB` ma 0,5. Konieczność wymaga ok. 0,9: częste cechy łatwo dają wysoki udział.',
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
    prompt: 'W jakiej części krajów, gdzie demokracja przetrwała, ponad 75% ludzi umiało czytać (`LIT`)? Czy to warunek konieczny?',
    starter: `${KEEP}\n`,
    check,
    solution: SOLUTION,
    hints: [
      'Najpierw same kraje, gdzie przetrwała: `przetrwaly`.',
      'Udział TRUE w kolumnie da `mean(przetrwaly$LIT)`.',
    ],
    messages: {
      percent: 'To procent. Pytanie jest o udział: bez `* 100`.',
      survivors: '`LIT` jest, ale weź kraje, gdzie przetrwała: `przetrwaly`.',
      typed: 'Liczba ma wyjść z kodu. Policz ją z tabeli `przetrwaly`.',
      all: 'To udział we wszystkich 18 krajach. Pytanie jest tylko o kraje, gdzie demokracja przetrwała.',
      reversed: 'To odwrotne pytanie: jaka część krajów piśmiennych przetrwała. Weź kraje z `SURV` i kolumnę `LIT`.',
      column: 'Wyszło 1, ale z innej kolumny. Pytanie jest o `LIT`.',
      count: 'To liczba krajów. Pytanie jest o część, czyli udział: `mean()`.',
      min: '`min()` i `all()` mówią tylko, czy wszystkie są TRUE. Pytanie jest o udział: `mean()`.',
      circle: 'Filtr po `LIT`, a potem udział `LIT`, zawsze da 1. Filtruj tylko po wyniku: `przetrwaly`.',
      max: '`max()` mówi tylko, czy jest choć jeden TRUE. Udział da `mean()`.',
      threshold: 'W `zb` kolumna `LIT` to już TRUE/FALSE: próg 75 jest w `mutate()`. Weź `mean(przetrwaly$LIT)`.',
      general: 'Jeszcze nie to. Weź `przetrwaly` i policz `mean()` kolumny `LIT`.',
    },
    success: 'Dobrze. Udział to 1, więc to warunek konieczny.',
    note: '`DEV` i `STB` też dają 1. Ale `LIT` ma 13 z 18 krajów, w 5 upadła: to warunek mało istotny (trywialny).',

    nearMisses: [
      { name: 'all countries', expect: 'all', code: 'mean(zb$LIT)' },
      { name: 'the other direction', expect: 'reversed', code: 'mean(zb$SURV[zb$LIT])' },
      { name: 'a count, not a share', expect: 'count', code: `${KEEP}\nsum(przetrwaly$LIT)` },
      { name: 'max, not a share', expect: 'max', code: `${KEEP}\nmax(przetrwaly$LIT)` },
      { name: 'a typed denominator', expect: 'typed', code: `${KEEP}\nsum(przetrwaly$LIT) / 8` },
      { name: 'min instead of mean', expect: 'min', code: `${KEEP}\nmin(przetrwaly$LIT)` },
      { name: 'filtered on LIT itself', expect: 'circle', code: `${KEEP}\nmean(filter(zb, SURV, LIT)$LIT)` },
      { name: 'a percent', expect: 'percent', code: `${KEEP}\nmean(przetrwaly$LIT) * 100` },
      { name: 'LIT among the rich', expect: 'survivors', code: `${KEEP}\nmean(zb$LIT[zb$DEV])` },
      { name: 'threshold again', expect: 'threshold', code: `${KEEP}\nmean(przetrwaly$LIT > 75)` },
      { name: 'wrong column', expect: 'column', code: `${KEEP}\nmean(przetrwaly$DEV)` },
      { name: 'a number typed in', expect: 'typed', code: '1' },
    ],

    diagnose({ value, code, result }) {
      if (result?.reason === 'typed') return 'typed';
      if (result?.reason === 'max') return 'max';
      if (result?.reason === 'min') return 'min';
      if (result?.reason === 'circle') return 'circle';
      const x = number(value);
      if (near(x, 13 / 18)) return 'all';
      if (near(x, 8 / 13)) return 'reversed';
      if (near(x, 1) && /LIT/.test(ownCode(code, KEEP))) return 'survivors';
      if (near(x, 1)) return 'column';
      if (near(x, 100)) return 'percent';
      if (x === 8) return 'count';
      if (x === 0 && /LIT\s*>/.test(code)) return 'threshold';
      return 'general';
    },
  },
};

export default qcaNecessary;
