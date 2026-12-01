/**
 * Lesson: the words behind the score, on a plot -- module 14, lecture 8 (D166, D168).
 *
 * One idea: a score is only as good as the words that make it, and a bar plot of those
 * words shows them at a glance (LADAL, "identifying important emotives"). The top lemmas
 * of the budget debate are "złoty" (the currency), "rozwiązanie", and then the forms of
 * address "pani" and "wysoki"; its two minuses are "wyrok" and "aby". Each step of the
 * plot answers a reading problem: `coord_flip()` makes long words readable, `reorder()` puts
 * the largest on top, and `fill` tells plus from minus. The task draws the KRS debate
 * without the forms of address.
 *
 * The engine's facets share one category axis, so each debate is drawn on its own; the lab
 * shows `facet_wrap(~ debata, scales = "free_y")` in RStudio.
 *
 * Counts are real: the top 8 lemmas by |hits × score| per debate on the sitting day of
 * 2023-12-20, udpipe lemmas joined with plWordNet-emo by the rule of D159 (WSL, scratchpad
 * wklad61.R).
 */

import { resultCheck } from './schema.js';
import { buildPlot } from '../core/builtins/ggplot.js';

const SETUP = `# Najczęstsze słowa ze słownika w dwóch debatach,
# Sejm, 20 grudnia 2023. Policzone w RStudio na
# 133 mowach: lematy z udpipe, inner_join() ze
# słownikiem plWordNet. wklad = ile * ocena
wklad <- data.frame(
  debata = rep(c("Budżet", "KRS"), each = 8),
  lemat = c("złoty", "rozwiązanie", "pani", "wysoki",
            "wyrok", "zasada", "aby", "wartościowy",
            "pani", "wysoki", "władza", "szanowny",
            "swój", "praworządność", "człowiek",
            "wyrok"),
  znak = c("plus", "plus", "plus", "plus", "minus",
           "plus", "minus", "plus", "plus", "plus",
           "plus", "plus", "plus", "plus", "plus",
           "minus"),
  wklad = c(68, 58, 50, 42, -28, 18, -16, 15,
            122, 96, 70, 52, 51, 50, 49, -46))
# Zwroty do sali
adres <- c("pani", "pan", "wysoki", "szanowny")`;

const PICK = 'budzet <- wklad[wklad$debata == "Budżet", ]';
const BARE = `ggplot(budzet, aes(x = lemat, y = wklad)) +
  geom_col()`;
const FLIP = `${BARE} +
  coord_flip()`;
const ORDER = `ggplot(budzet, aes(x = reorder(lemat, wklad),
                   y = wklad)) +
  geom_col() +
  coord_flip()`;
const FILL = `ggplot(budzet, aes(x = reorder(lemat, wklad),
                   y = wklad, fill = znak)) +
  geom_col() +
  coord_flip()`;
const SOLUTION = `krs <- wklad[wklad$debata == "KRS" &
              !wklad$lemat %in% adres, ]
ggplot(krs, aes(x = reorder(lemat, wklad),
                y = wklad, fill = znak)) +
  geom_col() +
  coord_flip()`;

// The goal comparison ignores decorations (a title, a theme), and a flip counts as one;
// here the flip is the point of a scene, so it is required.
const base = resultCheck({ expected: SOLUTION, requireCalls: ['ggplot'], compare: { decorations: true } });
function check(ctx) {
  const r = base(ctx);
  if (!r.ok) return r;
  return buildPlot(ctx.value).flip ? r : { ok: false, reason: 'wrong-value' };
}
check.compare = base.compare;

export const sentPlotWords = {
  id: 'sent-plot-words',
  module: 14,
  lecture: 8,
  requires: ['sent-decisions'],
  title: 'Słowa za wynikiem na wykresie',
  setup: SETUP,

  scenes: [
    {
      say: 'Najczęstsze słowa ze słownika w dwóch debatach. `wklad` to liczba trafień razy ocena.',
      code: 'wklad',
      pick: 'wklad',
    },
    {
      say: 'Budżet na słupkach. Słowa stoją w alfabecie, więc nie widać, które ważą najwięcej.',
      code: `${PICK}\n${BARE}`,
      pick: BARE,
      tap: 'aes(x = lemat, y = wklad)',
    },
    {
      say: '`coord_flip()` kładzie słupki poziomo. Każde słowo da się teraz przeczytać.',
      code: `${PICK}\n${FLIP}`,
      pick: FLIP,
      tap: 'coord_flip()',
    },
    {
      say: '`reorder()` ustawia słowa według wkładu. Na górze waluta „złoty”, a dalej „pani” i „wysoki”.',
      code: `${PICK}\n${ORDER}`,
      pick: 'reorder(lemat, wklad)',
      tap: 'coord_flip()',
    },
    {
      say: 'Kolor dzieli plus od minusa. Minusy to „wyrok” i spójnik „aby”, a nie emocje.',
      code: `${PICK}\n${FILL}`,
      pick: 'aes(x = reorder(lemat, wklad),\n                   y = wklad, fill = znak)',
      tap: 'geom_col()',
    },
  ],

  play: {
    say: 'Twoja kolej. Narysuj drugą debatę albo zostaw same minusy.',
    keep: 'krs <- wklad[wklad$debata == "KRS", ]',
    code: FILL.replace('budzet,', 'krs,'),
    chips: [
      'wklad[wklad$znak == "minus", ]',
      'wklad[!wklad$lemat %in% adres, ]',
      'wklad[wklad$debata == "KRS" & !wklad$lemat %in% adres, ]',
      'wklad[wklad$lemat == "pani", ]',
    ],
  },

  task: {
    prompt: 'Narysuj taki sam wykres dla debaty o KRS, ale bez zwrotów do sali z wektora `adres`.',
    starter: '',
    check,
    solution: SOLUTION,
    hints: [
      'Wybierz wiersze z `wklad$debata == "KRS"` i `!wklad$lemat %in% adres`.',
      'Potem ten sam wykres: `reorder(lemat, wklad)`, `fill = znak`, `geom_col()` i `coord_flip()`.',
    ],
    messages: {
      'missing.ggplot': 'Wykres zaczyna się od `ggplot(krs, aes(...))`.',
      notAPlot: 'To jeszcze nie wykres. Wybierz wiersze, a potem narysuj je przez `ggplot()`.',
      address: 'Na wykresie są jeszcze „pani” albo „wysoki”. Odrzuć zwroty do sali: `!wklad$lemat %in% adres`.',
      debate: 'To słowa z debaty o budżecie. Wybierz wiersze z `wklad$debata == "KRS"`.',
      noFlip: 'Słupki stoją pionowo. Połóż je przez `+ coord_flip()`.',
      noFill: 'Nie widać, co jest plusem, a co minusem. Dodaj `fill = znak` w `aes()`.',
      fillLogical: 'Kolor jest, ale legenda mówi TRUE i FALSE. Użyj kolumny `znak`: `fill = znak`.',
      reverse: 'Kolejność jest odwrócona: największy wkład stoi na dole. Napisz `reorder(lemat, wklad)` bez minusa.',
      noOrder: 'Słowa stoją w alfabecie. Ustaw je według wkładu: `x = reorder(lemat, wklad)`.',
      general: 'Jeszcze nie to. KRS bez `adres`, potem `reorder()`, `fill = znak`, `geom_col()` i `coord_flip()`.',
    },
    success: 'Dobrze. W KRS bez powitań na górze jest „władza”.',
    note: 'Wykres słów za wynikiem to szybka kontrola słownika. Słowo bez emocji na górze to sygnał do decyzji.',

    nearMisses: [
      { name: 'printed the table', expect: 'notAPlot', code: 'wklad[wklad$debata == "KRS", ]' },
      { name: 'with the forms of address', expect: 'address', code: 'krs <- wklad[wklad$debata == "KRS", ]\nggplot(krs, aes(x = reorder(lemat, wklad), y = wklad, fill = znak)) + geom_col() + coord_flip()' },
      { name: 'the budget debate', expect: 'debate', code: 'b <- wklad[wklad$debata == "Budżet" & !wklad$lemat %in% adres, ]\nggplot(b, aes(x = reorder(lemat, wklad), y = wklad, fill = znak)) + geom_col() + coord_flip()' },
      { name: 'no flip', expect: 'noFlip', code: 'krs <- wklad[wklad$debata == "KRS" & !wklad$lemat %in% adres, ]\nggplot(krs, aes(x = reorder(lemat, wklad), y = wklad, fill = znak)) + geom_col()' },
      { name: 'no fill', expect: 'noFill', code: 'krs <- wklad[wklad$debata == "KRS" & !wklad$lemat %in% adres, ]\nggplot(krs, aes(x = reorder(lemat, wklad), y = wklad)) + geom_col() + coord_flip()' },
      { name: 'fill from a condition', expect: 'fillLogical', code: 'krs <- wklad[wklad$debata == "KRS" & !wklad$lemat %in% adres, ]\nggplot(krs, aes(x = reorder(lemat, wklad), y = wklad, fill = wklad > 0)) + geom_col() + coord_flip()' },
      { name: 'reversed order', expect: 'reverse', code: 'krs <- wklad[wklad$debata == "KRS" & !wklad$lemat %in% adres, ]\nggplot(krs, aes(x = reorder(lemat, -wklad), y = wklad, fill = znak)) + geom_col() + coord_flip()' },
      { name: 'no order', expect: 'noOrder', code: 'krs <- wklad[wklad$debata == "KRS" & !wklad$lemat %in% adres, ]\nggplot(krs, aes(x = lemat, y = wklad, fill = znak)) + geom_col() + coord_flip()' },
    ],

    diagnose({ value, code, result }) {
      if (!value) return 'general';
      if (!value.gg) return 'notAPlot';
      if (result?.reason === 'missing-call') return `missing.${result.detail.name}`;
      const b = buildPlot(value);
      const words = (b.x?.levels || []).map(String);
      if (words.some((w) => ['pani', 'wysoki', 'szanowny', 'pan'].includes(w))) return 'address';
      if (words.includes('złoty') || words.includes('rozwiązanie')) return 'debate';
      if (!b.flip) return 'noFlip';
      if (!b.fill) return 'noFill';
      if (b.fill && b.fill.keys.every((k) => ['TRUE', 'FALSE'].includes(String(k.label)))) return 'fillLogical';
      if (/reorder\(\s*lemat\s*,\s*-/.test(String(code || ''))) return 'reverse';
      if (words.join() === [...words].sort((a, c) => a.localeCompare(c, 'pl')).join()) return 'noOrder';
      return 'general';
    },
  },
};

export default sentPlotWords;
