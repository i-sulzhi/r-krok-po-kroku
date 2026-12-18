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
import { QCA_SETUP, ZB, ownCode, tableRows, hidesNumber } from './qca-sets.js';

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
  // The starter builds zb with every column, so look at the student's own lines only.
  const last = ownCode(code, ZB);
  if (hidesNumber(last) || /[-+*\/]\s*\d+\s*\)?\s*$/m.test(last)) return { ok: false, reason: 'typed' };
  if (number(value) === 8 && !(/DEV/.test(last) && /STB/.test(last))) return { ok: false, reason: 'other' };
  if (/SURV/.test(last)) return { ok: false, reason: 'surv' };
  if (/\b(URB|LIT|IND)\b/.test(last)) return { ok: false, reason: 'extra' };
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
      say: 'Finlandia utrzymała demokrację, Polska nie (`%in%` bierze oba kraje). Czym się różnią?',
      code: TWO,
      pick: TWO,
    },
    {
      say: 'Łatwiej porównać odpowiedzi „tak” albo „nie”. Pytanie pierwsze: czy kraj był bogaty?',
      code: 'mutate(LR, DEV = DEV > 550)',
      pick: 'mutate(LR, DEV = DEV > 550)',
    },
    {
      say: 'Tak samo dalej: `URB > 50` to większość w miastach. Próg z wiedzy o krajach to **kalibracja**.',
      code: `${ZB}\nzb`,
      pick: 'zb',
      tap: 'URB > 50',
    },
    {
      say: '`STB` po zmianie znaczy „stabilny”. Mało rządów to stabilność, więc tu stoi <, a nie >.',
      code: `${ZB}\nzb`,
      pick: 'zb',
      tap: 'STB < 10',
    },
    {
      say: 'Z warunków różnią się tylko bogactwem i stabilnością. Może to one zdecydowały?',
      code: `${ZB}\n${TWO_SETS}`,
      pick: TWO_SETS,
    },
    {
      say: 'Wynik też jest zbiorem: `SURV > 0`, czyli ustrój bliżej demokracji niż dyktatury.',
      code: `${ZB}\nzb$SURV`,
      pick: 'zb$SURV',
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
      'zb6 <- mutate(LR, DEV = DEV > 600)\nfilter(zb6, kraj %in% c("CZ", "FI"))',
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
      table: 'Masz właściwe wiersze, ale to tabela. Policz je: `nrow()`.',
      typed: 'Liczba ma wyjść z kodu. Policz ją z tabeli `zb`.',
      dev: 'To tylko kraje bogate. Dodaj drugi warunek: `& zb$STB`.',
      stb: 'To tylko kraje stabilne. Dodaj drugi warunek: `zb$DEV &`.',
      or: 'To kraje bogate albo stabilne (`|`). Pytanie jest o oba naraz: `&`.',
      extra: 'Wyszło z trzema cechami. Pytanie jest tylko o `DEV` i `STB`.',
      surv: 'Bez `SURV`: pytanie jest tylko o bogate i stabilne. Co się z nimi stało, zobaczymy dalej.',
      other: 'Wyszło 8, ale z innych kolumn. Pytanie jest o `DEV` i `STB` naraz.',
      devand: 'To kraje bogate z inną cechą. Pytanie jest o `DEV` i `STB` naraz.',
      stbsign: 'Stabilny to mało rządów: `STB < 10`.',
      same: 'Znak `==` liczy kraje z tą samą odpowiedzią, także FALSE i FALSE. „Naraz” to `&`.',
      plus: 'Wyszło 21: kraj z obiema cechami liczy się tu dwa razy. „Naraz” to `&`.',
      general: 'Jeszcze nie to. Połącz dwa warunki znakiem `&` i policz `sum()`.',
    },
    success: 'Dobrze. Bogatych i stabilnych krajów jest 8.',
    note: 'Tu kraj jest w zbiorze albo nie (zbiory ostre). W zbiorach rozmytych może być w nim „trochę”, np. 0,6.',

    nearMisses: [
      { name: 'the right rows, not counted', expect: 'table', code: `${ZB}\nfilter(zb, DEV, STB)` },
      { name: 'only DEV', expect: 'dev', code: `${ZB}\nsum(zb$DEV)` },
      { name: 'only STB', expect: 'stb', code: `${ZB}\nsum(zb$STB)` },
      { name: 'or instead of and', expect: 'or', code: `${ZB}\nsum(zb$DEV | zb$STB)` },
      { name: 'survivors, not the pair', expect: 'other', code: `${ZB}\nsum(zb$SURV)` },
      { name: 'equal instead of and', expect: 'same', code: `${ZB}\nsum(zb$DEV == zb$STB)` },
      { name: 'a third condition', expect: 'extra', code: `${ZB}\nsum(zb$DEV & zb$LIT & zb$STB)` },
      { name: 'and survived too', expect: 'surv', code: `${ZB}\nsum(zb$DEV & zb$STB & zb$SURV)` },
      { name: 'rich and literate', expect: 'devand', code: `${ZB}\nsum(zb$DEV & zb$LIT)` },
      { name: 'STB sign flipped', expect: 'stbsign', code: `${ZB}\nsum(zb$DEV & LR$STB > 10)` },
      { name: 'plus instead of and', expect: 'plus', code: `${ZB}\nsum(zb$DEV + zb$STB)` },
      { name: 'a number typed in', expect: 'typed', code: '8' },
    ],

    diagnose({ value, code, result }) {
      if (result?.reason === 'typed') return 'typed';
      if (tableRows(value) === 8) return 'table';
      if (result?.reason === 'other') return 'other';
      if (result?.reason === 'surv') return 'surv';
      if (result?.reason === 'extra') return number(value) === 10 ? 'devand' : 'extra';
      const x = number(value);
      if (x === 10 && /&/.test(ownCode(code, ZB))) return 'devand';
      if (x === 10) return 'dev';
      if (x === 11) return 'stb';
      if (x === 13 && /==/.test(code)) return 'same';
      if (x === 13) return 'or';
      if (x === 21) return 'plus';
      if (/STB\s*>/.test(ownCode(code, ZB))) return 'stbsign';
      return 'general';
    },
  },
};

export default qcaTable;
