/**
 * Lesson: the same data through lm() -- module 16, lecture 10 (D203).
 *
 * Why first: the students know regression (lecture 5), so the fair question is what it
 * would have said about the same 18 countries, and what QCA added. How: `lm()` on the raw
 * numbers and `summary()`, then the QCA recipe as a `table()`. Numbers from WSL R: R² 0.675,
 * DEV 0.030 per USD with p = 0.051, the other four not significant (p 0.16 to 0.71). The
 * recipe "developed and stable" splits the countries without an exception (10 / 0 and
 * 0 / 8). Closing idea: different questions, "how much on average" against "which
 * combinations and which countries"; neither is wrong.
 */

import { typedIn, oneCell } from './schema.js';
import { isAtomic, rLength } from '../core/rvalue.js';
import { QCA_SETUP, ZB } from './qca-sets.js';

const SETUP = `${QCA_SETUP}\n${ZB}`;
const MODEL = `model <- lm(SURV ~ DEV + URB + LIT + IND + STB,
            data = LR)`;
const SPLIT = 'table(przepis = zb$DEV & zb$STB, przetrwala = zb$SURV)';
const SOLUTION = `${MODEL}\nround(summary(model)$r.squared, 2)`;

const number = (raw) => {
  const value = oneCell(raw);
  return value && isAtomic(value) && rLength(value) === 1 ? Number(value.values[0]) : NaN;
};

/** R² of the model, 0.675, accepted rounded or not. */
function check({ value, code }) {
  if (typedIn(code)) return { ok: false, reason: 'typed' };
  return Math.abs(number(value) - 0.6752502) < 0.006 ? { ok: true } : { ok: false, reason: 'wrong-value' };
}
check.compare = {};

export const qcaLm = {
  id: 'qca-lm',
  module: 16,
  lecture: 10,
  requires: ['qca-reduce'],
  title: 'To samo przez lm()',
  setup: SETUP,

  scenes: [
    {
      say: 'Regresję już znamy. Co powie o tych samych 18 krajach? Porównanie pokaże, co dała QCA.',
      code: `${MODEL}\nsummary(model)`,
      pick: 'summary(model)',
    },
    {
      say: 'Tylko `DEV` jest blisko istotności (p = 0,051). O reszcie regresja nie mówi nic pewnego.',
      code: `${MODEL}\nsummary(model)`,
      pick: 'summary(model)',
      tap: 'DEV',
    },
    {
      say: '`R²` to 0,68: model coś wyjaśnia. Ale nie mówi, w których krajach i przy jakich warunkach.',
      code: `${MODEL}\nsummary(model)$r.squared`,
      pick: 'summary(model)$r.squared',
    },
    {
      say: 'Przepis QCA dzieli kraje bez wyjątku: bogate i stabilne przetrwały, reszta upadła.',
      code: `${ZB}\n${SPLIT}`,
      pick: SPLIT,
    },
    {
      say: 'Regresja pyta „o ile średnio”, QCA „przy jakich kombinacjach i gdzie”. To różne pytania.',
      code: 'filter(zb, DEV, STB)$kraj',
      pick: 'filter(zb, DEV, STB)$kraj',
    },
  ],

  play: {
    say: 'Twoja kolej. Zbuduj prostszy model albo sprawdź inny przepis tabelą.',
    code: `${MODEL}\nsummary(model)`,
    chips: [
      'summary(lm(SURV ~ DEV, data = LR))$r.squared',
      'table(przepis = zb$DEV, przetrwala = zb$SURV)',
      'table(przepis = zb$STB, przetrwala = zb$SURV)',
    ],
  },

  task: {
    prompt: 'Ile wynosi `R²` modelu `model` (z dwoma miejscami po przecinku)?',
    starter: `${MODEL}\n`,
    check,
    solution: SOLUTION,
    hints: [
      '`R²` jest w `summary(model)`.',
      'Wyciągnij go: `summary(model)$r.squared`.',
    ],
    messages: {
      typed: 'Liczba ma wyjść z kodu. Wyciągnij ją z `summary(model)`.',
      adj: 'To skorygowane `R²`. Pytanie jest o zwykłe: `$r.squared`.',
      general: 'Jeszcze nie to. Weź `summary(model)$r.squared`.',
    },
    success: 'Dobrze. R² to 0,68.',
    note: 'QCA: mało przypadków i kombinacje. Regresja: dużo przypadków i średnie efekty.',

    nearMisses: [
      { name: 'adjusted R²', expect: 'adj', code: `${MODEL}\nsummary(model)$adj.r.squared` },
      { name: 'a number typed in', expect: 'typed', code: '0.68' },
    ],

    diagnose({ value, code, result }) {
      if (result?.reason === 'typed' && typedIn(code)) return 'typed';
      const x = number(value);
      if (Math.abs(x - 0.5398) < 0.01) return 'adj';
      return 'general';
    },
  },
};

export default qcaLm;
