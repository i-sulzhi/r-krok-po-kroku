/**
 * Lesson: decisions before counting -- module 14, lecture 8 (D166, D167).
 *
 * One idea: before a sentiment score is computed, the text goes through decisions, and each
 * one changes the score. Each decision is a new column of one table (the rule of lecture 7):
 * a stop word (with "nie" taken off the stop list), a form of address, and the score turned
 * over after "nie". A fragment that the lexicon scores +4 ends at 0: "ktoś" (a stop word)
 * had a plus, "szanowni" is a greeting, and "nie lubi" is a minus, not a plus. On the whole
 * sitting day each decision moves the balance of the debates (D166).
 *
 * Fragments verbatim from the Sejm transcript of 2023-12-20: Marcin Horała (scenes) and
 * Sebastian Kaleta (task), both in the KRS debate. Lemmas are udpipe's, lowered; polarities
 * plWordNet-emo's by the sense-aware rule of D172 (szanowny 2 positive of 2, ktoś 3 of 5,
 * lubić 7 of 7, pani 2 of 4, praworządność positive; the other lemmas of both fragments have
 * no sign); stop words a slice of stopwords-iso, each checked. Whole-day balances from WSL
 * (scratchpad recalc3.R).
 *
 * D175, what the pipeline really does: stopwords-iso mixes lemmas and forms ("jest", "które",
 * "jego" never occur as lemmas), so a word is a stop word when its lemma or its form is on the
 * list. "nie" turns the next word over and then leaves the count, so it does not swell the
 * number of words (616 "nie" on the day, 16 turned words). The negation sees one word back:
 * it turns 16 words and misses 35 polar words two places after "nie" ("nie jest rzetelny").
 *
 * D177, the questions the trainer leaves (scratchpad q14c.R):
 * - A window of two words turns 45 words instead of 16. Most of the new ones are right ("nie
 *   jest rzetelny", "nie ma szansy"), some are wrong: "nie szanować wyroku" turns the minus of
 *   "wyrok" into a plus, "nikt" and "nigdzie" are a double negation. The KRS balance moves from
 *   2.49 to 2.29, budget 2.86 to 2.94; the order of the debates does not change. One word is
 *   kept as the simpler rule, and the note says what it misses.
 * - The order of decisions is a decision too. The forms of address taken off the lemma step
 *   lower KRS by 0.77 (2.13 to 1.36); taken off after the stop list, by 0.33 (2.88 to 2.54),
 *   because the list already holds "pan" and "pani". So scene 7 shows that the ranking of the
 *   debates changes along the steps, not only the level.
 * - "ktoś" has 3 positive senses of 5 in plWordNet-emo (a somebody, an important person);
 *   the rule of D172 gives it a plus.
 */

import { typedIn, oneCell } from './schema.js';
import { isAtomic, isNA, rLength } from '../core/rvalue.js';

const SETUP = `# Fragment mowy, Sejm, 20 grudnia 2023: „Szanowni
# Państwo! Nie chodzi o to, czy ktoś lubi TVP,
# czy nie lubi.”
tab <- data.frame(
  slowo = c("szanowni", "państwo", "nie", "chodzi", "o",
            "to", "czy", "ktoś", "lubi", "tvp", "czy",
            "nie", "lubi"),
  lemat = c("szanowny", "państwo", "nie", "chodzić", "o",
            "to", "czy", "ktoś", "lubić", "tvp", "czy",
            "nie", "lubić"))
# Fragment innej mowy z tej samej debaty: „Pan
# minister Bodnar chce anarchii w polskich sądach,
# a nie praworządności.”
tab2 <- data.frame(
  slowo = c("pan", "minister", "bodnar", "chce",
            "anarchii", "w", "polskich", "sądach", "a",
            "nie", "praworządności"),
  lemat = c("pan", "minister", "bodnar", "chcieć",
            "anarchia", "w", "polski", "sąd", "a", "nie",
            "praworządność"))
# Wycinek słownika wydźwięku plWordNet (CC BY 4.0)
slownik <- data.frame(
  lemat = c("szanowny", "ktoś", "lubić", "pani",
            "praworządność", "dobry", "wstyd", "zły"),
  wydzwiek = c(1, 1, 1, 1, 1, 1, -1, -1))
# Wycinek polskiej listy stop (stopwords-iso). Lista
# ma lematy i formy, jak „jest”
stop <- c("nie", "o", "to", "czy", "ktoś", "w", "a",
          "pan", "pani", "jest")
# Zwroty do sali
adres <- c("pani", "pan", "wysoki", "szanowny",
           "poseł", "marszałek", "izba", "izbo",
           "minister", "premier")
# Cały dzień Sejmu: bilans na 100 słów po kolejnych
# decyzjach. Policzone w RStudio na 133 mowach tym
# samym potokiem: lematy z udpipe, inner_join().
# Słowa to tokeny bez interpunkcji, razem z liczbami
kroki <- data.frame(
  krok = c("forma", "lemat", "bez stop", "nie odwraca",
           "bez zwrotów"),
  Budzet = c(0.69, 2.10, 2.87, 2.90, 2.86),
  Energia = c(0.95, 2.08, 2.83, 2.93, 2.39),
  KRS = c(0.81, 2.13, 2.88, 2.83, 2.49))`;

const JOIN = 'tab <- left_join(tab, slownik, by = "lemat")';
const STOP = 'stop <- stop[stop != "nie"]\ntab$stop <- tab$lemat %in% stop | tab$slowo %in% stop';
const ADDR = 'adres <- c("pani", "pan", "wysoki", "szanowny",\n           "poseł", "marszałek", "izba", "izbo",\n           "minister", "premier")\ntab$adres <- tab$lemat %in% adres';
const FLIP = `n <- nrow(tab)
tab$przed <- c(NA, tab$lemat[-n])
tab$ocena <- if_else(tab$przed %in% "nie",
                    -tab$wydzwiek, tab$wydzwiek)`;
const KEEP = 'zostaje <- tab[!tab$stop & !tab$adres &\n                 tab$lemat != "nie", ]';
const SOLUTION = `tab2 <- left_join(tab2, slownik, by = "lemat")
stop <- stop[stop != "nie"]
n <- nrow(tab2)
tab2$przed <- c(NA, tab2$lemat[-n])
tab2$ocena <- if_else(tab2$przed %in% "nie",
                     -tab2$wydzwiek, tab2$wydzwiek)
tab2$stop <- tab2$lemat %in% stop |
  tab2$slowo %in% stop
zostaje <- tab2[!tab2$stop & !tab2$lemat %in% adres &
                  tab2$lemat != "nie", ]
sum(zostaje$ocena, na.rm = TRUE)`;

const scalar = (raw) => {
  const value = oneCell(raw);
  return value && isAtomic(value) && rLength(value) === 1 ? value.values[0] : undefined;
};

/** The second fragment after the three decisions: "nie praworządności" turned over, -1. */
function check({ value, code }) {
  if (typedIn(code)) return { ok: false, reason: 'typed' };
  const x = scalar(value);
  return typeof x === 'number' && x === -1 ? { ok: true } : { ok: false, reason: 'wrong-value' };
}
check.compare = {};

export const sentDecisions = {
  id: 'sent-decisions',
  module: 14,
  lecture: 8,
  requires: ['sent-nrc'],
  title: 'Decyzje przed liczeniem',
  setup: SETUP,

  scenes: [
    {
      say: 'Słownik daje temu fragmentowi **4**. Zanim w to uwierzymy, podejmujemy po kolei decyzje.',
      code: `${JOIN}\nsum(tab$wydzwiek, na.rm = TRUE)`,
      pick: 'sum(tab$wydzwiek, na.rm = TRUE)',
      tap: 'slownik',
    },
    {
      say: 'Decyzja pierwsza: lista stop. Ma też formy, więc bierzemy obie kolumny. „nie” zdejmujemy.',
      code: `${JOIN}\n${STOP}\nprint(tab)`,
      pick: 'print(tab)',
      show: { col: 'stop' },
      tap: 'stop != "nie"',
    },
    {
      say: 'Decyzja druga: zwroty do sali, jak „szanowni”, to nie wydźwięk.',
      code: `${JOIN}\n${STOP}\n${ADDR}\nprint(tab)`,
      pick: 'print(tab)',
      show: { col: 'adres' },
      tap: 'tab$lemat %in% adres',
    },
    {
      say: 'Decyzja trzecia: słowo po „nie” liczymy odwrotnie. `%in%`, nie `==`, bo pierwsze `przed` to NA.',
      code: `${JOIN}\n${FLIP}\ntab[tab$przed %in% "nie", ]`,
      pick: 'tab[tab$przed %in% "nie", ]',
      tap: 'tab$przed %in% "nie"',
    },
    {
      say: 'Po trzech decyzjach z **4** zostaje **0**. Samo „nie” zrobiło swoje i nie liczy się jako słowo.',
      code: `${JOIN}\n${STOP}\n${ADDR}\n${FLIP}\n${KEEP}\nsum(zostaje$ocena, na.rm = TRUE)`,
      pick: 'sum(zostaje$ocena, na.rm = TRUE)',
      tap: '!tab$stop & !tab$adres',
    },
    {
      say: 'Lista stop podnosi bilans, bo słów jest mniej. Na wszystkich słowach wyszło nam 1.3.',
      code: 'kroki',
      pick: 'kroki',
      show: { col: 'KRS', noSum: true },
    },
    {
      say: 'Ranking też zależy od decyzji: po „nie odwraca” Energia jest pierwsza, na końcu ostatnia.',
      code: 'kroki',
      pick: 'kroki',
      show: { col: 'Energia', noSum: true },
    },
  ],

  play: {
    say: 'Twoja kolej. Cofnij jedną decyzję i zobacz, jak zmienia się suma.',
    keep: `${JOIN}\n${STOP}\n${ADDR}\n${FLIP}`,
    code: 'sum(tab$ocena[!tab$stop], na.rm = TRUE)',
    chips: [
      'sum(tab$wydzwiek[!tab$stop & !tab$adres], na.rm = TRUE)',
      'sum(tab$ocena[!tab$adres], na.rm = TRUE)',
      'tab[!is.na(tab$wydzwiek), ]',
      'tab[lag(tab$lemat, 2) %in% "nie", ]',
    ],
  },

  task: {
    prompt: 'To zdanie już znasz. Zastosuj te same trzy decyzje do `tab2` i policz sumę ocen słów, które zostają.',
    starter: 'tab2 <- left_join(tab2, slownik, by = "lemat")\n',
    check,
    solution: SOLUTION,
    hints: [
      'Zdejmij „nie” z `stop`, zrób kolumnę `przed` i odwróć ocenę słowa po „nie”.',
      'Odrzuć stop po lemacie i po słowie, `adres` i samo „nie”, potem zsumuj z `na.rm = TRUE`.',
    ],
    messages: {
      typed: 'Liczba ma wyjść z kodu. Zrób kolumny decyzji i zsumuj oceny.',
      order: 'Wyszło 1, bo lista stop wyrzuciła „nie”, zanim powstała kolumna `przed`. Zdejmij „nie” z `stop` albo zrób `przed` przed filtrem.',
      flip: 'Wyszło 1, bo „nie praworządności” liczy się na plus. Odwróć ocenę słowa po „nie”.',
      na: 'Wyszło NA, bo słowa spoza słownika mają NA. Dodaj `na.rm = TRUE` w `sum()`.',
      general: 'Jeszcze nie to. Odrzuć stop i zwroty do sali, odwróć ocenę po „nie” i zsumuj.',
    },
    success: 'Dobrze. Zostaje −1: „a nie praworządności” to minus.',
    note: 'Każdą decyzję zapisz i policz wynik przed nią i po niej. „nie” widzi tu jedno słowo: „nie jest dobry” umyka.',

    nearMisses: [
      { name: 'no negation', expect: 'flip', code: 'tab2 <- left_join(tab2, slownik, by = "lemat")\nz <- tab2[!tab2$lemat %in% stop & !tab2$lemat %in% adres, ]\nsum(z$wydzwiek, na.rm = TRUE)' },
      { name: 'stop words removed before the negation', expect: 'order', code: `tab2 <- left_join(tab2, slownik, by = "lemat")
z <- tab2[!tab2$lemat %in% stop, ]
z$przed <- c(NA, z$lemat[-nrow(z)])
z$ocena <- if_else(z$przed %in% "nie", -z$wydzwiek, z$wydzwiek)
sum(z$ocena, na.rm = TRUE)` },
      { name: 'NA kept', expect: 'na', code: 'tab2 <- left_join(tab2, slownik, by = "lemat")\nsum(tab2$wydzwiek)' },
      { name: 'a number typed in', expect: 'typed', code: '-1' },
    ],

    diagnose({ value, code, result }) {
      if (result?.reason === 'typed' && typedIn(code)) return 'typed';
      const x = scalar(value);
      if (x === undefined) return 'general';
      if (isNA(x) || Number.isNaN(x)) return 'na';
      // The negation was attempted, but "nie" left with the stop words first: the order of decisions.
      if (x === 1) return /przed/.test(String(code || '')) && !/stop\s*!=\s*"nie"/.test(String(code || '')) ? 'order' : 'flip';
      return 'general';
    },
  },
};

export default sentDecisions;
