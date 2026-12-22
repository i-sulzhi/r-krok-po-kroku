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

const TOPIC_B = `# Przepisane z wyniku modelu:
# osiem najważniejszych słów jednego z czterech
# tematów, gdy usunięto tylko stopwords-iso
# (z form i z lematów)
temat <- c("minister", "wysoka", "państwo",
           "izbo", "polskiej", "szanowni",
           "pytanie", "dziękuję")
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
  if (typedIn(code) || /["']polski["']/.test(code) || !/\b(?!c\s*\()[A-Za-z_.][\w.]*\s*\(/.test(code)) return { ok: false, reason: 'typed' };
  const w = words(value);
  if (!(w && w.length === 1 && w[0] === 'polski')) return { ok: false, reason: 'wrong-value' };
  // "polski" also tops a plain count of occurrences (it ties with "sędzia" at 3):
  // the code has to count sentences, not occurrences.
  // `count(zdania, zdanie, lemat) |> count(lemat)` does it too: it names the sentence.
  // Choosing some sentences by number is not counting them: those comparisons do not count.
  const counted = code.replace(/\bzdanie\s*(?:[<>=!]=?|%in%)\s*(?:c\([^)]*\)|[\d:]+)/g, '');
  return /\b(n_)?distinct\s*\(|\bunique\s*\(|\bzdanie\b/.test(counted) ? { ok: true } : { ok: false, reason: 'occurrences' };
}
check.compare = {};

export const topicStop = {
  id: 'topic-stop',
  module: 15,
  lecture: 9,
  requires: ['topic-dtm'],
  title: 'Stop lista korpusu',
  setup: SETUP,

  terms: {
    iso: {
      name: 'stopwords-iso',
      say: 'gotowa lista polskich słów bez treści, np. „i”, „się”, „jest” (ćwiczenie {ćw:txt-stop}). Są na niej „pan” i „pani”, ale nie „panie” ani „marszałku”.',
    },
    poiso: {
      name: 'mowy',
      say: 'w ilu ze 133 mów z całego dnia pada słowo. `po_iso` to gotowa tabela z RStudio: formy słów (nie lematy), które po stopwords-iso zostały.',
    },
    model: {
      name: 'skąd 21 z 31',
      say: 'model z 4 tematami (k = 4) policzyliśmy wcześniej w RStudio na 133 mowach. O węglu jest ich 31, a w 21 z nich ten temat ma największy udział.',
    },
    dzien: {
      name: 'dzien',
      say: 'gotowa tabela z RStudio: 30 lematów, które padają w największej liczbie mów. Kolumna `mowy` mówi, w ilu mowach, a `razy`, ile razy łącznie. Zwroty, np. „panie”, usunęliśmy tu osobno.',
    },
  },

  scenes: [
    {
      say: '**Stop lista** to słowa usuwane przed modelem. Gotowa lista nie usuwa „panie” ani „marszałku”.',
      terms: ['iso', 'poiso'],
      code: 'po_iso',
      pick: 'po_iso',
    },
    {
      say: 'Ze zwrotów, jak „wysoka izbo”, model robi osobny temat. Ma on 21 z 31 mów o węglu.',
      terms: ['model'],
      code: TOPIC_B,
      pick: 'temat',
    },
    {
      say: '`count()` liczy wystąpienia: „sędzia” ma 3, ale 2 z nich są w jednym zdaniu, pierwszym.',
      code: BY_COUNT,
      pick: BY_COUNT,
    },
    {
      say: '`distinct()` zostawia jedną parę zdanie–słowo, więc `count()` liczy zdania: „sędzia” 2.',
      code: BY_DOC,
      pick: 'distinct(zdania, zdanie, lemat)',
    },
    {
      say: 'W całym dniu 6 lematów pada w ponad połowie mów. Takie słowa zwykle słabo dzielą tematy.',
      terms: ['dzien'],
      code: `# zwykle, ale nie zawsze: „ustawa” i „prawo”
# będą w naszym modelu ważnymi słowami tematów
${HALF}`,
      pick: HALF,
    },
    {
      say: 'A gdyby liczyć wystąpienia, nie mowy? Wypadłyby też „sędzia” i „sąd”, ważne o KRS.',
      code: BY_TIMES,
      pick: BY_TIMES,
    },
    {
      say: 'Próg to decyzja. Przy 30% lista ma 27 słów i usuwa z tekstu także „sędzia” i „sąd”.',
      code: THIRTY,
      pick: THIRTY,
    },
  ],

  play: {
    say: 'Twoja kolej. Zmień próg albo kliknij wariant, który usuwa słowa z listy.',
    code: HALF,
    chips: [
      'filter(dzien, mowy > 0.4 * 133)',
      `lista <- filter(dzien, mowy > 133 / 2)$lemat
# zostają słowa, których nie ma na liście
zdania[!zdania$lemat %in% lista, ]`,
      `distinct(zdania, zdanie, lemat) |>
  count(lemat) |>
  filter(n >= 2)`,
    ],
  },

  task: {
    prompt: 'Które słowa padają w co najmniej połowie zdań, czyli w 3 z 6? Napisz kod, który je poda.',
    starter: '',
    check,
    solution: SOLUTION,
    hints: [
      'Najpierw jedna para zdanie–słowo: `distinct(zdania, zdanie, lemat)`.',
      'Potem `count(lemat)` i `filter(n >= 3)`.',
    ],
    messages: {
      typed: 'Słowa mają wyjść z kodu, bez wpisywania ich ręką. Policz zdania przez `count()`.',
      noDistinct: '„sędzia” ma 3 wystąpienia, ale w 2 zdaniach. Przed `count()` dodaj `distinct()`.',
      noFilter: 'To wszystkie słowa z liczbą zdań. Zostaw te, które padają w co najmniej 3: `filter(n >= 3)`.',
      lowThreshold: 'To słowa z co najmniej 2 zdań. Połowa z 6 zdań to 3: `filter(n >= 3)`.',
      occurrences: 'Ten kod liczy wystąpienia, nie zdania: „polski” wyszło przypadkiem. Dodaj `distinct()` przed `count()`.',
      noZdanie: '`distinct()` potrzebuje też kolumny `zdanie`. Bez niej każde słowo zostaje tylko raz.',
      strict: 'Nic nie zostało. „Co najmniej 3” to `n >= 3`, a nie `n > 3`.',
      general: 'Jeszcze nie to. Zrób `distinct()` par zdanie–słowo, potem `count(lemat)` i `filter()`.',
    },
    success: 'Dobrze. „polski” pada w 3 zdaniach, a „sędzia” tylko w 2.',
    note: '„polski” pada tu tylko w zdaniach o węglu, a próg by je usunął. Zanim usuniesz słowo, sprawdź, gdzie pada.',

    nearMisses: [
      { name: 'counted occurrences', expect: 'noDistinct', code: 'count(zdania, lemat) |> filter(n >= 3)' },
      { name: 'strict threshold', expect: 'strict', code: 'distinct(zdania, zdanie, lemat) |> count(lemat) |> filter(n > 3)' },
      { name: 'distinct without the sentence', expect: 'noZdanie', code: 'distinct(zdania, lemat) |> count(lemat) |> filter(n >= 3)' },
      { name: 'no threshold', expect: 'noFilter', code: 'distinct(zdania, zdanie, lemat) |> count(lemat)' },
      { name: 'threshold of 2', expect: 'lowThreshold', code: 'distinct(zdania, zdanie, lemat) |> count(lemat) |> filter(n >= 2)' },
      { name: 'occurrences, first row', expect: 'occurrences', code: 'count(zdania, lemat, sort = TRUE) |> head(1)' },
      { name: 'some sentences only', expect: 'occurrences', code: 'zdania |> filter(zdanie >= 3) |> count(lemat) |> filter(n >= 3)' },
      { name: 'the word looked up', expect: 'typed', code: 'filter(zdania, lemat == "polski") |> distinct(lemat)' },
      { name: 'a word typed in', expect: 'typed', code: '"polski"' },
      { name: 'a word typed in a vector', expect: 'typed', code: 'c("polski")' },
    ],

    diagnose({ value, code, result }) {
      if (result?.reason === 'typed') return 'typed';
      if (result?.reason === 'occurrences') return 'occurrences';
      const w = words(value);
      if (w && w.length === 19) return /distinct\s*\(|\bzdanie\b/.test(code) ? 'noFilter' : 'general';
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
