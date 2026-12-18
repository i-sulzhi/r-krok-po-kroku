/**
 * Lesson: the same data through lm() -- module 16, lecture 10 (D203).
 *
 * Why first: the students know regression (lecture 5), so the fair question is what it
 * would have said about the same 18 countries, and what QCA added. How: `lm()` on the raw
 * numbers and `summary()`, then the QCA recipe counted with `count()` (the engine draws no
 * two-way `table()`, D204). Numbers from WSL R: R² 0.675, DEV 0.030 per USD with p = 0.051,
 * the other four not significant (p 0.16 to 0.71). The recipe "developed and stable" splits
 * the countries without an exception (10 / 0 and 0 / 8). D204, after the audit: the fair
 * comparison is regression on the same sets: a column for "developed and stable" gives
 * R² = 1 (two separate sets 0.81), but only if the researcher guessed that combination;
 * QCA searches the combinations itself. The engine has no `DEV * STB` in formulas, so the
 * combination is a column made with `mutate()`, which says the same thing more plainly.
 */

import { typedIn, oneCell } from './schema.js';
import { isAtomic, rLength } from '../core/rvalue.js';
import { QCA_SETUP, ZB, ownCode } from './qca-sets.js';

const SETUP = `${QCA_SETUP}\n${ZB}`;
const MODEL = `model <- lm(SURV ~ DEV + URB + LIT +
              IND + STB, data = LR)`;
const SPLIT = 'count(zb, przepis = DEV & STB, SURV)';
const COMBO = `liczby <- mutate(zb, SURV = as.numeric(SURV),
                 oba = DEV & STB)`;
const SOLUTION = `${COMBO}\nm2 <- lm(SURV ~ DEV + STB, data = liczby)\nround(summary(m2)$r.squared, 2)`;

const number = (raw) => {
  const value = oneCell(raw);
  return value && isAtomic(value) && rLength(value) === 1 ? Number(value.values[0]) : NaN;
};

/** R² of the two separate sets on the 0/1 outcome, 0.806, accepted rounded or not (D205). */
function check({ value, code }) {
  if (typedIn(code)) return { ok: false, reason: 'typed' };
  const own = ownCode(code, COMBO);
  if (!/r\.squared/.test(own)) return { ok: false, reason: 'wrong-value' };
  // Exactly the two sets: an extra column moves R² by less than the tolerance.
  if (!/SURV\s*~\s*(DEV\s*\+\s*STB|STB\s*\+\s*DEV)\s*[,)]/.test(own.replace(/\b\w+\$/g, ''))) return { ok: false, reason: 'extra' };
  // 0.8058 as is, or rounded to 0.81; 0.80 is the consistency of DEV, not R².
  const x = number(value);
  return Math.abs(x - 0.8057554) < 0.003 || Math.abs(x - 0.81) < 0.0005 ? { ok: true } : { ok: false, reason: 'wrong-value' };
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
      say: 'Regresję znamy z wykładu 5. Co powie o tych 18 krajach? Porównanie pokaże, co dała QCA.',
      code: `${MODEL}\nsummary(model)`,
      pick: 'summary(model)',
    },
    {
      say: 'Tylko `DEV` jest blisko istotności (p = 0,051). 18 krajów to mało na 5 zmiennych.',
      code: `${MODEL}\nsummary(model)`,
      pick: 'summary(model)',
      tap: 'DEV',
    },
    {
      say: '`R²` to 0,68. Model dodaje efekty zmiennych osobno; sam nie szuka ich kombinacji.',
      code: `${MODEL}\nsummary(model)$r.squared`,
      pick: 'summary(model)$r.squared',
    },
    {
      say: 'Przy tych progach przepis dzieli kraje bez wyjątku: bogate i stabilne przetrwały.',
      code: `${ZB}\n${SPLIT}`,
      pick: SPLIT,
    },
    {
      say: 'Na `SURV` 0/1 kolumna „bogate i stabilne” daje `R²` = 1, ale trzeba ją wskazać samemu.',
      code: `${COMBO}\nsummary(lm(SURV ~ oba, data = liczby))$r.squared`,
      pick: 'summary(lm(SURV ~ oba, data = liczby))$r.squared',
    },
    {
      say: 'Regresja: „o ile średnio”. QCA: „przy jakich kombinacjach”. Wynik dotyczy tych 18 krajów.',
      code: 'filter(zb, DEV, STB)$kraj',
      pick: 'filter(zb, DEV, STB)$kraj',
    },
    {
      say: 'Pakiet QCA robi to samo: tabelę daje `truthTable()`, skracanie `minimize()`. Będzie w RStudio.',
      code: `${ZB}\ncount(zb, DEV, URB, STB, SURV)`,
    },
  ],

  play: {
    say: 'Twoja kolej. NaN i Inf w `summary()` modelu z `oba` znaczą idealne dopasowanie, nie błąd.',
    code: `${MODEL}\nsummary(model)`,
    chips: [
      'summary(lm(SURV ~ DEV, data = LR))$r.squared',
      'count(zb, przepis = DEV, SURV)',
      `${COMBO}\nsummary(lm(SURV ~ oba, data = liczby))`,
    ],
  },

  task: {
    prompt: 'Jakie `R²` ma model z `DEV` i `STB` jako osobnymi kolumnami (`SURV` 0/1)?',
    starter: `${COMBO}\n`,
    check,
    solution: SOLUTION,
    hints: [
      'Zbuduj `lm(SURV ~ DEV + STB, data = liczby)` i zapisz go, np. jako `m2`.',
      'Potem `round(summary(m2)$r.squared, 2)`.',
    ],
    messages: {
      typed: 'Liczba ma wyjść z kodu. Zbuduj model i wyciągnij `R²` z `summary()`.',
      oba: 'To model z kolumną `oba`, czyli z kombinacją. Pytanie jest o `DEV + STB` osobno.',
      raw: 'To model na surowych liczbach z `LR`. Pytanie jest o zbiory z tabeli `liczby`.',
      adj: 'To skorygowane `R²`. Pytanie jest o zwykłe: `$r.squared`.',
      extra: 'To nie jest model z samymi `DEV` i `STB`. Weź `SURV ~ DEV + STB` i nic więcej.',
      round: 'Zaokrąglij do dwóch miejsc: `round(…, 2)`.',
      consistency: 'To spójność `DEV`, nie `R²`. Zbuduj `lm()` i weź `$r.squared`.',
      extract: '`R²` widać w wydruku. Wyciągnij je liczbą: `summary(…)$r.squared`.',
      general: 'Jeszcze nie to. Weź `lm(SURV ~ DEV + STB, data = liczby)` i jego `$r.squared`.',
    },
    success: 'Dobrze. 0,81: osobne efekty nie oddają kombinacji.',
    note: 'Interakcję w `lm()` trzeba wpisać z góry, jak kolumnę `oba`. QCA sama przegląda kombinacje wybranych warunków.',

    nearMisses: [
      { name: 'the combination model', expect: 'oba', code: `${COMBO}\nsummary(lm(SURV ~ oba, data = liczby))$r.squared` },
      { name: 'the raw model', expect: 'raw', code: `${MODEL}\nsummary(model)$r.squared` },
      { name: 'raw data, two conditions', expect: 'raw', code: 'summary(lm(SURV ~ DEV + STB, data = LR))$r.squared' },
      { name: 'adjusted R²', expect: 'adj', code: `${COMBO}\nsummary(lm(SURV ~ DEV + STB, data = liczby))$adj.r.squared` },
      { name: 'an extra column', expect: 'extra', code: `${COMBO}\nsummary(lm(SURV ~ DEV + STB + LIT, data = liczby))$r.squared` },
      { name: 'rounded to one place', expect: 'round', code: `${COMBO}\nround(summary(lm(SURV ~ DEV + STB, data = liczby))$r.squared, 1)` },
      { name: 'consistency, not R²', expect: 'consistency', code: 'mean(zb$SURV[zb$DEV])' },
      { name: 'the whole summary', expect: 'extract', code: `${COMBO}\nsummary(lm(SURV ~ DEV + STB, data = liczby))` },
      { name: 'a number typed in', expect: 'typed', code: '0.81' },
    ],

    diagnose({ value, code, result }) {
      if (result?.reason === 'typed' && typedIn(code)) return 'typed';
      const x = number(value);
      if (/summary\(/.test(code) && !/r\.squared/.test(code)) return 'extract';
      if (Math.abs(x - 1) < 0.001) return 'oba';
      if (Math.abs(x - 0.8) < 0.001) return /r\.squared/.test(code) ? 'round' : /cor\(/.test(code) ? 'general' : 'consistency';
      if (Math.abs(x - 0.675) < 0.01 || Math.abs(x - 0.608) < 0.005) return 'raw';
      if (Math.abs(x - 0.780) < 0.01) return 'adj';
      if (result?.reason === 'extra') return 'extra';
      return 'general';
    },
  },
};

export default qcaLm;
