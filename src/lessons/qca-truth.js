/**
 * Lesson: the truth table -- module 16, lecture 10 (D203).
 *
 * Why first: checking combinations one `filter()` at a time is slow and easy to get wrong.
 * The truth table (tabela prawdy) lists every combination of conditions once, with how
 * many countries have it and how many of them kept democracy. How: `group_by()` and
 * `summarise()` from lecture 3. Three conditions chosen from theory, not from the result
 * (D204, after the audit: choosing the necessary ones made the answer circular): wealth,
 * towns and stability (DEV, URB, STB), so 2 x 2 x 2 = 8 possible rows. Numbers from WSL R:
 * 6 rows hold countries; survival in two rows, FI FR IE SE and BE CZ NL UK, 4 of 4 each;
 * the two empty rows are poor and urban, which no country was; Poland shares a row with
 * Greece, Hungary, Portugal and Spain.
 */

import { typedIn, oneCell } from './schema.js';
import { isAtomic, rLength } from '../core/rvalue.js';
import { QCA_SETUP, ZB, ownCode, tableRows } from './qca-sets.js';

const SETUP = `${QCA_SETUP}\n${ZB}`;
export const TABELA = `tabela <- zb |>
  group_by(DEV, URB, STB) |>
  summarise(krajow = n(),
            przetrwalo = sum(SURV)) |>
  ungroup()`;
const SOLUTION = `${TABELA}\nsum(tabela$przetrwalo == 0)`;

const number = (raw) => {
  const value = oneCell(raw);
  return value && isAtomic(value) && rLength(value) === 1 ? Number(value.values[0]) : NaN;
};

/** In four of the six combinations every democracy fell. */
function check({ value, code }) {
  if (typedIn(code)) return { ok: false, reason: 'typed' };
  // Count rows where nobody survived; max() or min() of a column only lands on 4.
  const own = ownCode(code, TABELA);
  if (/\b(max|min)\(/.test(own) || !/przetrwalo\s*(==\s*(0L?|FALSE)|<\s*1|<=\s*0)\b|!\s*(\w+\$)?przetrwalo|spojnosc\s*==\s*0|przetrwalo\s*\/\s*(\w+\$)?krajow\s*==\s*0|nrow\(\s*tabela\s*\)\s*-\s*sum\([^)]*przetrwalo\s*>\s*0/.test(own)) return { ok: false, reason: 'wrong-value' };
  return number(value) === 4 ? { ok: true } : { ok: false, reason: 'wrong-value' };
}
check.compare = {};

export const qcaTruth = {
  id: 'qca-truth',
  module: 16,
  lecture: 10,
  requires: ['qca-sufficient'],
  title: 'Tabela prawdy',
  setup: SETUP,

  scenes: [
    {
      say: 'Przepis znaleźliśmy po kawałku. **Tabela prawdy** pokazuje naraz każdą kombinację cech.',
      code: `${ZB}\ncount(zb, DEV, URB, STB)`,
      pick: 'count(zb, DEV, URB, STB)',
    },
    {
      say: 'Lipset: demokracji sprzyjają bogactwo i miasta. Badacze dodali warunek polityczny `STB`.',
      code: `${TABELA}\ntabela`,
      pick: 'tabela',
      tap: 'sum(SURV)',
    },
    {
      say: 'Wiersz to kombinacja: Polska dzieli go z Grecją, Węgrami, Portugalią i Hiszpanią.',
      code: 'filter(zb, !DEV, !URB, !STB)',
      pick: 'filter(zb, !DEV, !URB, !STB)',
    },
    {
      say: 'Sam `DEV` dałby wiersz **sprzeczny**: z 10 bogatych 8 przetrwało, 2 nie. `STB` go rozbija.',
      code: 'count(zb, DEV, SURV)',
      pick: 'count(zb, DEV, SURV)',
    },
    {
      say: 'Trzy warunki dają 2 × 2 × 2 = 8 kombinacji. Kraje są tylko w 6 z nich.',
      code: `${TABELA}\nnrow(tabela)`,
      pick: 'nrow(tabela)',
    },
    {
      say: 'Brakuje krajów biednych i zurbanizowanych: takich nie było. To **puste wiersze**.',
      code: 'filter(zb, !DEV, URB)',
      pick: 'filter(zb, !DEV, URB)',
    },
    {
      say: 'Spójność wiersza to `przetrwalo / krajow`. Wiersze ze spójnością 1 to dwa przepisy.',
      code: `${TABELA}\nmutate(tabela, spojnosc = przetrwalo / krajow)`,
      pick: 'mutate(tabela, spojnosc = przetrwalo / krajow)',
    },
  ],

  play: {
    say: 'Twoja kolej. Zbuduj tabelę z innych warunków i poszukaj sprzeczności.',
    code: `${TABELA}\ntabela`,
    chips: [
      'zb |>\n  group_by(DEV, LIT) |>\n  summarise(krajow = n(), przetrwalo = sum(SURV))',
      'zb |>\n  group_by(DEV, URB, LIT, IND, STB) |>\n  summarise(krajow = n(), przetrwalo = sum(SURV))',
    ],
  },

  task: {
    prompt: 'W ilu wierszach tabeli prawdy demokracja upadła we wszystkich krajach wiersza?',
    starter: `${TABELA}\n`,
    check,
    solution: SOLUTION,
    hints: [
      'Nikt nie przetrwał, gdy `przetrwalo == 0`.',
      'Wiersze z TRUE policzy `sum()`.',
    ],
    messages: {
      partial: '4 się zgadza, ale ten warunek liczy też wiersze, gdzie przetrwała część krajów. Weź `przetrwalo == 0`.',
      table: 'Masz właściwe wiersze, ale to tabela. Policz je: `nrow()`.',
      typed: 'Liczba ma wyjść z kodu. Policz ją z tabeli `tabela`.',
      rows: 'To wszystkie wiersze tabeli. Zostaw te, gdzie `przetrwalo == 0`.',
      survived: 'To wiersze, gdzie demokracja przetrwała. Pytanie jest o te, gdzie upadła wszędzie.',
      countries: 'To liczba krajów, gdzie upadła. Pytanie jest o wiersze, czyli kombinacje.',
      general: 'Jeszcze nie to. Policz wiersze tabeli z `przetrwalo == 0`.',
    },
    success: 'Dobrze. W 4 z 6 kombinacji upadła wszędzie.',
    note: 'Z pięcioma warunkami byłyby 32 kombinacje, a kraje są w 9. To **ograniczona różnorodność**, więc bierzemy trzy.',

    nearMisses: [
      { name: 'less than all', expect: 'partial', code: `${TABELA}\nsum(tabela$przetrwalo < tabela$krajow)` },
      { name: 'the right rows, not counted', expect: 'table', code: `${TABELA}\nfilter(tabela, przetrwalo == 0)` },
      { name: 'all rows', expect: 'rows', code: `${TABELA}\nnrow(tabela)` },
      { name: 'survival rows', expect: 'survived', code: `${TABELA}\nsum(tabela$przetrwalo > 0)` },
      { name: 'rows with more than one country', expect: 'general', code: `${TABELA}\nsum(tabela$krajow > 1)` },
      { name: 'below four survivors', expect: 'general', code: `${TABELA}\nsum(tabela$przetrwalo < 4)` },
      { name: 'countries, not rows', expect: 'countries', code: 'sum(!zb$SURV)' },
      { name: 'a number typed in', expect: 'typed', code: '4' },
    ],

    diagnose({ value, code, result }) {
      if (result?.reason === 'typed' && typedIn(code)) return 'typed';
      if (tableRows(value) === 4) return 'table';
      const x = number(value);
      if (x === 4 && /przetrwalo[^\n]*(<|!=)[^\n]*krajow|krajow\s*-\s*(\w+\$)?przetrwalo/.test(code)) return 'partial';
      if (x === 6) return 'rows';
      if (x === 2) return 'survived';
      if (x === 10) return 'countries';
      return 'general';
    },
  },
};

export default qcaTruth;
