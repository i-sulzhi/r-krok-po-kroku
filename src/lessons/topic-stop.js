/**
 * Lesson: the corpus' own stop list -- module 15, lecture 9 (D178, D183).
 *
 * Exercise 67 of the lecture 9 plan (68 on the site since D182). A standard stop list
 * removes "i", "w", "że", but not what every speech in the Sejm says: the forms of address
 * and thanks. A topic model then makes a topic of them (variant B of the plan: "minister
 * wysoka państwo izbo szanowni dziękuję", 21 of the 31 coal speeches assigned to it). The
 * corpus' own list takes the words found in many speeches, counted by document, not by
 * occurrence: `distinct(dok, lemat) |> count(lemat)`.
 *
 * Numbers computed in WSL R on the 133 speeches of 2023-12-20 with udpipe's lemmas
 * (`~/sent8/ann.rds`, scratchpad sl68.R):
 *   - forms after stopwords-iso, in how many speeches: panie 112, marszałku 105,
 *     dziękuję 98, izbo 90, wysoka 90, prawa 60;
 *   - lemmas after stopwords-iso and the forms of address of lecture 8, no numbers
 *     (4 149 lemmas): the 30 with the most speeches are `dzien` below; 6 are in more than
 *     half of the speeches, 27 in more than 30% (sędzia, sąd, sprawiedliwość among them);
 *   - by occurrences the top is ustawa 300, rok 238, państwo 218, sędzia 212, sąd 190.
 *
 * The mechanics run on the six sentences of exercises 65-66: "sędzia" and "polski" both
 * occur 3 times, but "sędzia" twice in sentence 1, so it is in 2 sentences and "polski"
 * in 3. The task asks for the words in at least half of the sentences; without
 * `distinct()` "sędzia" comes along.
 */

import { typedIn, textColumn } from './schema.js';
import { isAtomic, rLength } from '../core/rvalue.js';

const SETUP = `# Te same sześć zdań z Sejmu, co poprzednio
zdania <- data.frame(
  zdanie = rep(1:6, c(5, 5, 3, 3, 3, 5)),
  debata = rep(c("KRS", "węgiel"), c(13, 11)),
  lemat = c("sędzia", "mandat", "demokratyczny",
            "kolejny", "sędzia", "niezawisły",
            "niezależny", "sąd", "sędzia", "czas",
            "krajowy", "rada", "sądownictwo", "polski",
            "górnictwo", "ustawa", "katastrofa",
            "polski", "górnictwo", "pomoc", "polski",
            "spółka", "wydobywczy", "sytuacja"))
# Formy słów po liście stopwords-iso: w ilu
# ze 133 mów pada każda. Policzone w RStudio
po_iso <- data.frame(
  forma = c("panie", "marszałku", "dziękuję",
            "izbo", "wysoka", "prawa"),
  mowy = c(112, 105, 98, 90, 90, 60))
# Lematy po stopwords-iso i bez zwrotów do sali:
# w ilu mowach pada każdy (mowy) i ile razy (razy).
# Tu 30 lematów z największą liczbą mów
dzien <- data.frame(
  lemat = c("dziękować", "polski", "państwo",
            "prawo", "chcieć", "ustawa", "rok",
            "mówić", "mieć", "sejm", "sprawiedliwość",
            "polska", "sprawa", "publiczny", "rząd",
            "konstytucja", "sędzia", "powiedzieć",
            "czas", "uchwała", "zmiana", "zostać",
            "kolejny", "krajowy", "pytanie", "sąd",
            "sądownictwo", "dotyczyć", "europejski",
            "móc"),
  mowy = c(99, 78, 76, 76, 68, 68, 66, 61, 60, 57,
           57, 56, 55, 52, 51, 50, 48, 45, 44, 44,
           44, 43, 41, 41, 41, 41, 40, 39, 39, 39),
  razy = c(128, 171, 218, 187, 145, 300, 238, 117,
           105, 129, 121, 129, 125, 97, 95, 139, 212,
           89, 87, 164, 79, 88, 66, 126, 61, 190, 151,
           75, 84, 60))`;

const TOPIC_B = `# Najważniejsze słowa jednego z czterech tematów,
# gdy usunięto tylko stopwords-iso
temat <- c("minister", "wysoka", "państwo",
           "izbo", "szanowni", "dziękuję")
temat`;
const BY_COUNT = 'count(zdania, lemat, sort = TRUE)';
const BY_DOC = `distinct(zdania, zdanie, lemat) |>
  count(lemat, sort = TRUE)`;
const HALF = 'filter(dzien, mowy > 133 / 2)';
const BY_TIMES = 'head(arrange(dzien, desc(razy)), 6)';
const THIRTY = 'nrow(filter(dzien, mowy > 0.3 * 133))';

const SOLUTION = `distinct(zdania, zdanie, lemat) |>
  count(lemat) |>
  filter(n >= 3)`;

/** The answer as words: a text column of a table, or a character vector. */
function words(value) {
  const v = textColumn(value);
  return v && isAtomic(v) && v.type === 'character' ? v.values.map(String) : null;
}

/** Only "polski" is in at least 3 of the 6 sentences. */
function check({ value, code }) {
  if (typedIn(code) || !/\b(?!c\s*\()[A-Za-z_.][\w.]*\s*\(/.test(code)) return { ok: false, reason: 'typed' };
  const w = words(value);
  if (!(w && w.length === 1 && w[0] === 'polski')) return { ok: false, reason: 'wrong-value' };
  // "polski" also tops a plain count of occurrences (it ties with "sędzia" at 3):
  // the code has to count sentences, not occurrences.
  return /\b(n_)?distinct\s*\(|\bunique\s*\(/.test(code) ? { ok: true } : { ok: false, reason: 'occurrences' };
}
check.compare = {};

export const topicStop = {
  id: 'topic-stop',
  module: 15,
  lecture: 9,
  requires: ['topic-dtm'],
  title: 'Stop lista korpusu',
  setup: SETUP,

  scenes: [
    {
      say: 'Stop lista: słowa usuwane przed modelem. Po stopwords-iso zostaje „panie”, „marszałku”.',
      code: 'po_iso',
      pick: 'po_iso',
    },
    {
      say: 'Model robi z tych słów osobny temat. Trafiło do niego 21 z 31 mów o węglu.',
      code: TOPIC_B,
      pick: 'temat',
    },
    {
      say: '`count()` liczy wystąpienia: „sędzia” i „polski” mają po 3, a „sędzia” dwa razy w zdaniu 1.',
      code: BY_COUNT,
      pick: BY_COUNT,
    },
    {
      say: '`distinct()` zostawia jedną parę zdanie–słowo, więc `count()` liczy zdania: „sędzia” 2.',
      code: BY_DOC,
      pick: 'distinct(zdania, zdanie, lemat)',
    },
    {
      say: 'W całym dniu w ponad połowie ze 133 mów jest 6 lematów. To kandydaci na stop listę.',
      code: HALF,
      pick: HALF,
    },
    {
      say: 'Po liczbie wystąpień w szóstce są też „sędzia” i „sąd”. Taka lista wycięłaby temat KRS.',
      code: BY_TIMES,
      pick: BY_TIMES,
    },
    {
      say: 'Próg to decyzja. Przy 30% lista ma 27 słów, w tym „sędzia” i „sąd”: KRS traci swoje słowa.',
      code: THIRTY,
      pick: THIRTY,
    },
  ],

  play: {
    say: 'Twoja kolej. Zmień próg albo usuń słowa z listy ze zdań.',
    code: HALF,
    chips: [
      'filter(dzien, mowy > 0.4 * 133)',
      `lista <- filter(dzien, mowy > 133 / 2)$lemat
zdania[!zdania$lemat %in% lista, ]`,
      `distinct(zdania, zdanie, lemat) |>
  count(lemat) |>
  filter(n >= 2)`,
    ],
  },

  task: {
    prompt: 'Które słowa padają w co najmniej połowie zdań, czyli w 3 z 6? Niech poda je kod.',
    starter: '',
    check,
    solution: SOLUTION,
    hints: [
      'Najpierw jedna para zdanie–słowo: `distinct(zdania, zdanie, lemat)`.',
      'Potem `count(lemat)` i `filter(n >= 3)`.',
    ],
    messages: {
      typed: 'Słowa mają wyjść z kodu. Policz zdania przez `count()`.',
      noDistinct: '„sędzia” ma 3 wystąpienia, ale w 2 zdaniach. Przed `count()` dodaj `distinct()`.',
      lowThreshold: 'To słowa z co najmniej 2 zdań. Połowa z 6 zdań to 3: `filter(n >= 3)`.',
      occurrences: 'Ten kod liczy wystąpienia, nie zdania: „polski” wyszło przypadkiem. Dodaj `distinct()` przed `count()`.',
      noZdanie: '`distinct()` potrzebuje też kolumny `zdanie`. Bez niej każde słowo zostaje tylko raz.',
      strict: 'Nic nie zostało. „Co najmniej 3” to `n >= 3`, a nie `n > 3`.',
      general: 'Jeszcze nie to. Zrób `distinct()` par zdanie–słowo, potem `count(lemat)` i `filter()`.',
    },
    success: 'Dobrze. „polski” pada w 3 zdaniach, a „sędzia” tylko w 2.',
    note: 'Próg powyżej udziału największej debaty (KRS: 61 ze 133, 46%) nie wytnie słów, które padają tylko w niej.',

    nearMisses: [
      { name: 'counted occurrences', expect: 'noDistinct', code: 'count(zdania, lemat) |> filter(n >= 3)' },
      { name: 'strict threshold', expect: 'strict', code: 'distinct(zdania, zdanie, lemat) |> count(lemat) |> filter(n > 3)' },
      { name: 'distinct without the sentence', expect: 'noZdanie', code: 'distinct(zdania, lemat) |> count(lemat) |> filter(n >= 3)' },
      { name: 'threshold of 2', expect: 'lowThreshold', code: 'distinct(zdania, zdanie, lemat) |> count(lemat) |> filter(n >= 2)' },
      { name: 'occurrences, first row', expect: 'occurrences', code: 'count(zdania, lemat, sort = TRUE) |> head(1)' },
      { name: 'a word typed in', expect: 'typed', code: '"polski"' },
      { name: 'a word typed in a vector', expect: 'typed', code: 'c("polski")' },
    ],

    diagnose({ value, code, result }) {
      if (result?.reason === 'typed') return 'typed';
      if (result?.reason === 'occurrences') return 'occurrences';
      const w = words(value);
      if (w && w.includes('górnictwo') && /distinct\s*\(/.test(code)) return 'lowThreshold';
      if (w && w.includes('sędzia') && w.includes('polski') && !/distinct\s*\(/.test(code)) return 'noDistinct';
      if (w && rLength(textColumn(value)) === 0) {
        const call = code.match(/distinct\([^)]*\)/)?.[0];
        if (call && !/zdanie/.test(call)) return 'noZdanie';
        return /n\s*>\s*(3|6\s*\/\s*2)\b/.test(code) ? 'strict' : 'general';
      }
      return 'general';
    },
  },
};

export default topicStop;
