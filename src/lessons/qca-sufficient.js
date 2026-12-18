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
import { QCA_SETUP, ZB, ownCode, hidesNumber } from './qca-sets.js';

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
  const own = ownCode(code);
  if (hidesNumber(own)) return { ok: false, reason: 'typed' };
  if (/\/\s*\d+\s*\)?\s*$/m.test(own)) return { ok: false, reason: 'typed' };
  // All survivors over all stable countries also gives 8/11 here, but only by chance.
  if (/sum\(\s*zb\$SURV\s*\)\s*\/|nrow\(\s*filter\(\s*zb\s*,\s*SURV\s*\)\s*\)\s*\/|(\w+)\s*<-\s*filter\(\s*zb\s*,\s*SURV\s*\)[\s\S]*nrow\(\s*\1\s*\)\s*\//.test(own)) return { ok: false, reason: 'ratio' };
  // The threshold again on zb, where STB is TRUE/FALSE already (on LR it is the right way).
  if (/filter\(\s*zb[^)]*STB\s*[<>]=?\s*\d|zb\$STB\s*[<>]=?\s*\d/.test(own)) return { ok: false, reason: 'recode' };
  if (!/SURV/.test(own)) return { ok: false, reason: 'nosurv' };
  if (!/filter\([^)]*STB|\[[^\]]*STB|STB\s*&|&\s*(zb\$)?STB|\$STB\s*\)\s*\/\s*sum\(\s*zb\$STB/.test(own)) return { ok: false, reason: 'wrong-value' };
  // round(…, 2) gives 0.73 and is fine too.
  return Math.abs(number(value) - 8 / 11) < 0.005 ? { ok: true } : { ok: false, reason: 'wrong-value' };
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
      say: 'Odwrotnie niż przy koniecznym: tu filtr po warunku. Warunek ma być **podzbiorem** wyniku.',
      code: `${RICH}\nmean(bogate$SURV)`,
      pick: 'mean(bogate$SURV)',
      tap: 'filter(zb, DEV)',
    },
    {
      say: 'Wyjątki to Austria i Niemcy. Co je odróżnia? Oba kraje miały dużo rządów: `STB` = FALSE.',
      code: `${RICH}\nfilter(bogate, !SURV)`,
      pick: 'filter(bogate, !SURV)',
    },
    {
      say: 'Bogate i stabilne: spójność 1. To **kombinacja wystarczająca**, czyli nasz **przepis**.',
      code: `${BOTH}\nmean(oba$SURV)`,
      pick: 'mean(oba$SURV)',
    },
    {
      say: '**Pokrycie**: jaka część krajów z wynikiem ma tę kombinację. Tu 8 z 8, czyli 1.',
      code: `${BOTH}\nsum(oba$SURV) / sum(zb$SURV)`,
      pick: 'sum(oba$SURV) / sum(zb$SURV)',
    },
    {
      say: 'Kalibracja ma znaczenie: Austria miała równo 10 rządów. Przy `STB <= 10` spójność to 0,89.',
      code: 'inne <- filter(LR, DEV > 550, STB <= 10)\nmean(inne$SURV > 0)',
      pick: 'mean(inne$SURV > 0)',
    },
  ],

  play: {
    say: 'Twoja kolej. Sprawdź spójność innych cech i ich par.',
    code: `${BOTH}\nmean(oba$SURV)`,
    chips: [
      'czytajace <- filter(zb, LIT)\nmean(czytajace$SURV)',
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
      percent: 'To procent. Pytanie jest o udział: bez `* 100`.',
      typed: 'Liczba ma wyjść z kodu. Policz ją z tabeli `zb`.',
      coverage: 'To pokrycie, nie spójność. Pytanie jest o spójność samej stabilności: `filter(zb, STB)`.',
      pair: 'To spójność pary `DEV` i `STB`. Pytanie jest o samą stabilność: `filter(zb, STB)`.',
      necessary: 'To pytanie z poprzedniego ćwiczenia: ile krajów z wynikiem było stabilnych. Weź kraje stabilne i kolumnę `SURV`.',
      rich: 'To spójność bogactwa. Pytanie jest o `STB`.',
      other: 'To spójność innej cechy (0,8). Pytanie jest o `STB`.',
      recode: 'W `zb` kolumna `STB` to już TRUE/FALSE: próg 10 jest w `mutate()`. Weź `filter(zb, STB)`.',
      nosurv: 'Spójność to udział krajów z wynikiem: weź kolumnę `SURV`.',
      ratio: 'Wyszło 0,73 przypadkiem: dzielisz wszystkie kraje z wynikiem przez stabilne. Weź `filter(zb, STB)` i `mean(SURV)`.',
      all: 'To udział we wszystkich krajach. Najpierw zostaw same stabilne.',
      count: 'To liczba krajów, które przetrwały. Spójność to udział: `mean()`.',
      general: 'Jeszcze nie to. Zostaw kraje z `STB` i policz `mean()` kolumny `SURV`.',
    },
    success: 'Dobrze. 0,73: sama stabilność nie wystarcza.',
    note: 'Próg spójności ustala badacz, zwykle 0,75–0,8. Ale wyjątki lepiej wyjaśnić, jak `STB` w AU i DE, niż je przyjąć.',

    nearMisses: [
      { name: 'coverage, not consistency', expect: 'coverage', code: 'oba <- filter(zb, DEV, STB)\nsum(oba$SURV) / sum(zb$SURV)' },
      { name: 'the pair, not STB alone', expect: 'pair', code: 'oba <- filter(zb, DEV, STB)\nmean(oba$SURV)' },
      { name: 'the necessity question', expect: 'necessary', code: 'mean(zb$STB[zb$SURV])' },
      { name: 'DEV instead of STB', expect: 'rich', code: 'mean(zb$SURV[zb$DEV])' },
      { name: 'all survivors over all stable', expect: 'ratio', code: 'sum(zb$SURV) / sum(zb$STB)' },
      { name: 'URB, not STB', expect: 'other', code: 'mean(zb$SURV[zb$URB])' },
      { name: 'a number hidden in a variable', expect: 'typed', code: 'x <- 8\nx / 11' },
      { name: 'a chance ratio of counts', expect: 'ratio', code: 'przetrwale <- filter(zb, SURV)\nstabilne <- filter(zb, STB)\nnrow(przetrwale) / nrow(stabilne)' },
      { name: 'the necessity direction', expect: 'necessary', code: 'przetrwaly <- filter(zb, SURV)\nmean(przetrwaly$STB)' },
      { name: 'the threshold again', expect: 'recode', code: 'mean(filter(zb, STB < 10)$SURV)' },
      { name: 'the wrong column', expect: 'nosurv', code: 'mean(filter(zb, STB)$DEV)' },
      { name: 'a percent', expect: 'percent', code: 'stabilne <- filter(zb, STB)\nmean(stabilne$SURV) * 100' },
      { name: 'all countries', expect: 'all', code: 'mean(zb$SURV)' },
      { name: 'a count, not a share', expect: 'count', code: 'sum(zb$SURV[zb$STB])' },
      { name: 'a number typed in', expect: 'typed', code: '0.727' },
    ],

    diagnose({ value, code, result }) {
      if (result?.reason === 'typed') return 'typed';
      if (result?.reason === 'ratio') return 'ratio';
      if (result?.reason === 'nosurv') return 'nosurv';
      if (result?.reason === 'recode') return 'recode';
      const x = number(value);
      if (near(x, 1) && /\//.test(code)) return 'coverage';
      if (near(x, 1) && /DEV/.test(code)) return 'pair';
      if (near(x, 1)) return 'necessary';
      if (near(x, 0.8)) return /DEV/.test(ownCode(code)) ? 'rich' : 'other';
      if (near(x, 8 / 18)) return 'all';
      if (Math.abs(x - 800 / 11) < 0.5) return 'percent';
      if (x === 8) return 'count';
      return 'general';
    },
  },
};

export default qcaSufficient;
