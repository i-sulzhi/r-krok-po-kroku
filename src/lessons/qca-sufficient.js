/**
 * Lesson: what was enough -- module 16, lecture 10 (D203).
 *
 * Why first: the other question of QCA. Is there a feature, or a combination, that always
 * went with survival? If so we get a recipe ("where X, democracy held"), and its two
 * measures say how good it is: spójność (how often the recipe went with the outcome) and
 * pokrycie (how many of the outcome's cases it takes in). How: the same `filter()` and
 * `mean()` as exercise 76, turned round. Numbers from WSL R: among developed countries 0.8
 * survived (Austria and Germany fell, both unstable); developed and stable 8 of 8; those 8
 * are all the survivors, pokrycie 1; stability alone 8 of 11.
 */

import { typedIn, oneCell } from './schema.js';
import { isAtomic, rLength } from '../core/rvalue.js';
import { QCA_SETUP, ZB } from './qca-sets.js';

const SETUP = `${QCA_SETUP}\n${ZB}`;
const RICH = 'bogate <- filter(zb, DEV)';
const BOTH = 'oba <- filter(zb, DEV, STB)';
const SOLUTION = 'stabilne <- filter(zb, STB)\nmean(stabilne$SURV)';

const number = (raw) => {
  const value = oneCell(raw);
  return value && isAtomic(value) && rLength(value) === 1 ? Number(value.values[0]) : NaN;
};
const near = (x, y) => Math.abs(x - y) < 1e-6;

/** Eight of the eleven stable countries kept democracy: 0.727. */
function check({ value, code }) {
  if (typedIn(code)) return { ok: false, reason: 'typed' };
  return near(number(value), 8 / 11) ? { ok: true } : { ok: false, reason: 'wrong-value' };
}
check.compare = {};

export const qcaSufficient = {
  id: 'qca-sufficient',
  module: 16,
  lecture: 10,
  requires: ['qca-necessary'],
  title: 'Co wystarcza',
  setup: SETUP,

  scenes: [
    {
      say: 'Drugie pytanie: czy z jakąś cechą demokracja przetrwała zawsze? Bierzemy kraje z cechą.',
      code: `${ZB}\n${RICH}\nbogate`,
      pick: 'bogate',
    },
    {
      say: 'Przetrwała w 8 z 10, czyli 0,8. To **spójność**: jaka część krajów z cechą ma wynik.',
      code: `${RICH}\nmean(bogate$SURV)`,
      pick: 'mean(bogate$SURV)',
    },
    {
      say: 'Kierunek jest odwrotny niż przy koniecznym: tam filtr po wyniku, tu po cesze.',
      code: `${RICH}\nmean(bogate$SURV)`,
      pick: 'mean(bogate$SURV)',
      tap: 'filter(zb, DEV)',
    },
    {
      say: 'Wyjątki to Austria i Niemcy. Co je odróżnia? Obie miały dużo rządów: `STB` = FALSE.',
      code: `${RICH}\nfilter(bogate, !SURV)`,
      pick: 'filter(bogate, !SURV)',
    },
    {
      say: 'Bogate i stabilne naraz: spójność 1. To **warunek wystarczający**: wynik był zawsze.',
      code: `${BOTH}\nmean(oba$SURV)`,
      pick: 'mean(oba$SURV)',
    },
    {
      say: 'Przepis dla jednego kraju mało wyjaśnia. Ten obejmuje 8 z 8 przetrwałych: **pokrycie** 1.',
      code: `${BOTH}\nsum(oba$SURV) / sum(zb$SURV)`,
      pick: 'sum(oba$SURV) / sum(zb$SURV)',
    },
    {
      say: 'Austria miała równo 10 rządów. Przy progu `STB <= 10` spójność spadłaby do 0,89.',
      code: 'inne <- filter(LR, DEV > 550, STB <= 10)\nmean(inne$SURV > 0)',
      pick: 'mean(inne$SURV > 0)',
    },
  ],

  play: {
    say: 'Twoja kolej. Sprawdź spójność innych cech i ich par.',
    code: `${BOTH}\nmean(oba$SURV)`,
    chips: [
      'piszace <- filter(zb, LIT)\nmean(piszace$SURV)',
      'miasta <- filter(zb, URB)\nmean(miasta$SURV)',
      'para <- filter(zb, DEV, LIT)\nmean(para$SURV)',
    ],
  },

  task: {
    prompt: 'Jaka jest spójność samej stabilności (`STB`)? Jaki udział stabilnych krajów utrzymał demokrację?',
    starter: '',
    check,
    solution: SOLUTION,
    hints: [
      'Najpierw same kraje stabilne: `filter(zb, STB)`.',
      'Udział, gdzie przetrwała, da `mean()` kolumny `SURV`.',
    ],
    messages: {
      typed: 'Liczba ma wyjść z kodu. Policz ją z tabeli `zb`.',
      necessary: 'To pytanie z poprzedniego ćwiczenia: ile przetrwałych było stabilnych. Weź kraje stabilne i kolumnę `SURV`.',
      rich: 'To spójność bogactwa. Pytanie jest o `STB`.',
      all: 'To udział we wszystkich krajach. Najpierw zostaw same stabilne.',
      general: 'Jeszcze nie to. Zostaw kraje z `STB` i policz `mean()` kolumny `SURV`.',
    },
    success: 'Dobrze. 0,73: sama stabilność nie wystarcza.',
    note: 'Próg spójności wybiera badacz, często 0,8. Przy nim samo bogactwo już by wystarczyło.',

    nearMisses: [
      { name: 'the necessity question', expect: 'necessary', code: 'mean(zb$STB[zb$SURV])' },
      { name: 'DEV instead of STB', expect: 'rich', code: 'mean(zb$SURV[zb$DEV])' },
      { name: 'all countries', expect: 'all', code: 'mean(zb$SURV)' },
      { name: 'a number typed in', expect: 'typed', code: '0.727' },
    ],

    diagnose({ value, code, result }) {
      if (result?.reason === 'typed' && typedIn(code)) return 'typed';
      const x = number(value);
      if (near(x, 1)) return 'necessary';
      if (near(x, 0.8)) return 'rich';
      if (near(x, 8 / 18)) return 'all';
      return 'general';
    },
  },
};

export default qcaSufficient;
