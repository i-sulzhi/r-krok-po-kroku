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
 * Tomasz Zimoch (task), both in the KRS debate. Lemmas are udpipe's, lowered; polarities
 * plWordNet-emo's by the rule of D159 (szanowny 2 positive of 2, ktoś 3 of 3, lubić 7 of 7,
 * pani 2 of 4, znaczyć 5 of 5, nic 2 negative of 2); stop words a slice of stopwords-iso, each
 * checked. Whole-day balances from WSL (scratchpad clean8.R, cols60.R).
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
# Fragment innej mowy z tej samej debaty: „Nic dla was
# nie znaczą orzeczenia. Tak, pani poseł, niech pani
# posłucha.”
tab2 <- data.frame(
  slowo = c("nic", "dla", "was", "nie", "znaczą",
            "orzeczenia", "tak", "pani", "poseł", "niech",
            "pani", "posłucha"),
  lemat = c("nic", "dla", "wy", "nie", "znaczyć",
            "orzeczenie", "tak", "pan", "poseł", "niech",
            "pani", "posłuchać"))
# Wycinek słownika wydźwięku plWordNet (CC BY 4.0)
slownik <- data.frame(
  lemat = c("szanowny", "ktoś", "lubić", "pani", "znaczyć",
            "dobry", "nic", "zły"),
  wydzwiek = c(1, 1, 1, 1, 1, 1, -1, -1))
# Wycinek polskiej listy stop (stopwords-iso)
stop <- c("nie", "o", "to", "czy", "ktoś", "nic", "dla",
          "wy", "tak", "pan", "pani", "niech")
# Zwroty do sali
adres <- c("pani", "pan", "szanowny", "poseł")
# Cały dzień Sejmu: bilans na 100 słów po kolejnych
# decyzjach. Policzone w RStudio na 133 mowach tym
# samym potokiem: lematy z udpipe, inner_join()
kroki <- data.frame(
  krok = c("forma", "lemat", "bez stop", "nie odwraca",
           "bez zwrotów"),
  Budzet = c(1.03, 4.45, 6.61, 6.55, 5.89),
  Energia = c(1.20, 3.96, 6.15, 6.07, 4.99),
  KRS = c(1.16, 4.57, 6.88, 6.52, 5.55))`;

const JOIN = 'tab <- left_join(tab, slownik, by = "lemat")';
const STOP = 'stop <- stop[stop != "nie"]\ntab$stop <- tab$lemat %in% stop';
const ADDR = 'adres <- c("pani", "pan", "szanowny", "poseł")\ntab$adres <- tab$lemat %in% adres';
const FLIP = `n <- nrow(tab)
tab$przed <- c(NA, tab$lemat[-n])
tab$ocena <- ifelse(tab$przed %in% "nie",
                    -tab$wydzwiek, tab$wydzwiek)`;
const KEEP = 'zostaje <- tab[!tab$stop & !tab$adres, ]';
const SOLUTION = `tab2 <- left_join(tab2, slownik, by = "lemat")
stop <- stop[stop != "nie"]
n <- nrow(tab2)
tab2$przed <- c(NA, tab2$lemat[-n])
tab2$ocena <- ifelse(tab2$przed %in% "nie",
                     -tab2$wydzwiek, tab2$wydzwiek)
zostaje <- tab2[!tab2$lemat %in% stop &
                !tab2$lemat %in% adres, ]
sum(zostaje$ocena, na.rm = TRUE)`;

const scalar = (raw) => {
  const value = oneCell(raw);
  return value && isAtomic(value) && rLength(value) === 1 ? value.values[0] : undefined;
};

/** The second fragment after the three decisions: "nie znaczą" turned over, -1. */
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
      say: 'Decyzja pierwsza: słowa z listy stop się nie liczą, ale „nie” z niej zdejmujemy.',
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
      say: 'Decyzja trzecia: słowo po „nie” liczymy odwrotnie. „nie lubi” to minus, nie plus.',
      code: `${JOIN}\n${FLIP}\ntab[tab$przed %in% "nie", ]`,
      pick: 'tab[tab$przed %in% "nie", ]',
      tap: 'tab$przed %in% "nie"',
    },
    {
      say: 'Po trzech decyzjach z **4** zostaje **0**. Każda z nich zmieniła wynik.',
      code: `${JOIN}\n${STOP}\n${ADDR}\n${FLIP}\n${KEEP}\nsum(zostaje$ocena, na.rm = TRUE)`,
      pick: 'sum(zostaje$ocena, na.rm = TRUE)',
      tap: '!tab$stop & !tab$adres',
    },
    {
      say: 'Cały dzień: każda decyzja przesuwa bilans debat. Najwięcej zmieniają lemat i lista stop.',
      code: 'kroki',
      pick: 'kroki',
      show: { col: 'KRS', noSum: true },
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
      'kroki[kroki$krok == "bez stop", ]',
    ],
  },

  task: {
    prompt: 'Zastosuj te same trzy decyzje do `tab2` i policz sumę ocen słów, które zostają.',
    starter: 'tab2 <- left_join(tab2, slownik, by = "lemat")\n',
    check,
    solution: SOLUTION,
    hints: [
      'Zdejmij „nie” z `stop`, zrób kolumnę `przed` i odwróć ocenę słowa po „nie”.',
      'Zostaw wiersze, których lemat nie jest ani w `stop`, ani w `adres`, i zsumuj z `na.rm = TRUE`.',
    ],
    messages: {
      typed: 'Liczba ma wyjść z kodu. Zrób kolumny decyzji i zsumuj oceny.',
      order: 'Wyszło 1, bo lista stop wyrzuciła „nie”, zanim powstała kolumna `przed`. Zdejmij „nie” z `stop` albo zrób `przed` przed filtrem.',
      flip: 'Wyszło 1, bo „nie znaczą” liczy się na plus. Odwróć ocenę słowa po „nie”.',
      stop: 'Wyszło −2, bo „nic” z listy stop dalej się liczy. Odrzuć słowa z listy `stop`.',
      na: 'Wyszło NA, bo słowa spoza słownika mają NA. Dodaj `na.rm = TRUE` w `sum()`.',
      general: 'Jeszcze nie to. Odrzuć stop i zwroty do sali, odwróć ocenę po „nie” i zsumuj.',
    },
    success: 'Dobrze. Zostaje −1: „nie znaczą” to minus.',
    note: 'Każdą decyzję czyszczenia zapisz i policz wynik przed nią i po niej. To część metody, nie kosmetyka.',

    nearMisses: [
      { name: 'no negation', expect: 'flip', code: 'tab2 <- left_join(tab2, slownik, by = "lemat")\nz <- tab2[!tab2$lemat %in% stop & !tab2$lemat %in% adres, ]\nsum(z$wydzwiek, na.rm = TRUE)' },
      { name: 'stop words kept', expect: 'stop', code: `tab2 <- left_join(tab2, slownik, by = "lemat")
n <- nrow(tab2)
tab2$przed <- c(NA, tab2$lemat[-n])
tab2$ocena <- ifelse(tab2$przed %in% "nie", -tab2$wydzwiek, tab2$wydzwiek)
z <- tab2[!tab2$lemat %in% adres, ]
sum(z$ocena, na.rm = TRUE)` },
      { name: 'stop words removed before the negation', expect: 'order', code: `tab2 <- left_join(tab2, slownik, by = "lemat")
z <- tab2[!tab2$lemat %in% stop, ]
z$przed <- c(NA, z$lemat[-nrow(z)])
z$ocena <- ifelse(z$przed %in% "nie", -z$wydzwiek, z$wydzwiek)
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
      if (x === -2) return 'stop';
      return 'general';
    },
  },
};

export default sentDecisions;
