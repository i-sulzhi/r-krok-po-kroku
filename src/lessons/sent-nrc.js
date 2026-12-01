/**
 * Lesson: a list from the translator -- module 14, lecture 8 (D159, D163).
 *
 * One idea: check a lexicon before trusting it. The NRC list in syuzhet is a machine
 * translation of an English list; in Polish it scores function words. In this opening it
 * marks "nie" negative, "że" positive and "bardzo" negative, and "pan" and "wysoki" both
 * positive and negative. On the whole sitting day "nie" is a minus 616 times and "że" a
 * plus 547 times, and 2 213 of its 8 005 hits are stop words. The task links back to the
 * stop list of lecture 7: which scored words are on it.
 *
 * The opening is verbatim from the Sejm transcript of 2023-12-20 (Paweł Śliz, the KRS
 * debate), cut at the first comma of its third sentence. Lemmas are udpipe's, lowered. The
 * NRC rows are syuzhet 1.0.7's `get_sentiment_dictionary("nrc", language = "polish")`,
 * positive and negative only. The stop words are a slice of stopwords-iso (stopwords 2.3),
 * all of them checked to be on it. WSL, scratchpad q59.R.
 */

import { textColumn } from './schema.js';
import { isAtomic, isDataFrame } from '../core/rvalue.js';

const SETUP = `# Początek mowy, Sejm, 20 grudnia 2023:
# „Panie Marszałku! Wysoki Sejmie! Bardzo żałuję,
# że nie ma pana posła Kalety…”
zdanie <- data.frame(
  slowo = c("panie", "marszałku", "wysoki", "sejmie",
            "bardzo", "żałuję", "że", "nie", "ma",
            "pana", "posła", "kalety"),
  lemat = c("pani", "marszałek", "wysoki", "sejm",
            "bardzo", "żałować", "że", "nie", "mieć",
            "pan", "poseł", "kaleta"))
# Wycinek słownika NRC po polsku (pakiet syuzhet),
# przetłumaczonego maszynowo z angielskiego
nrc <- data.frame(
  lemat = c("bardzo", "marszałek", "nic", "nie", "pan",
            "pan", "słowo", "wysoki", "wysoki",
            "zawsze", "żałować", "że"),
  wydzwiek = c(-1, 1, -1, -1, -1, 1, 1, -1, 1, 1, -1, 1))
# Wycinek polskiej listy stop (stopwords-iso)
stop <- c("bardzo", "by", "do", "nic", "nie", "pan",
          "pani", "ponieważ", "się", "który",
          "zawsze", "że")
# Cały dzień Sejmu: najczęstsze trafienia NRC.
# Policzone w RStudio na 133 mowach tym samym
# potokiem: lematy z udpipe, potem inner_join()
# ze słownikiem NRC
caly_nrc <- data.frame(
  lemat = c("nie", "że", "pan", "pan", "bardzo"),
  wydzwiek = c(-1, 1, -1, 1, -1),
  ile = c(616, 547, 396, 396, 190))`;

const JOIN = 'oceny <- inner_join(zdanie, nrc, by = "lemat")';
const SOLUTION = `${JOIN}
unique(oceny$lemat[oceny$lemat %in% stop])`;
const WANT = ['bardzo', 'że', 'nie', 'pan'];

// Words typed in: the code names none of the tables or the stop list.
const typedWords = (code) => !/\b(oceny|nrc|zdanie|stop)\b/.test(String(code || ''));
// A table with one text column (`distinct(lemat)`) counts as that column (D156).
const words = (raw) => {
  const value = textColumn(raw);
  return value && isAtomic(value) && value.type === 'character' ? value.values.map(String) : null;
};
const sameSet = (w, want) => {
  const s = new Set(w);
  return s.size === want.length && want.every((x) => s.has(x));
};

/** The scored words that are on the stop list, in any order, repeats allowed. */
function check({ value, code }) {
  const w = words(value);
  if (w && typedWords(code)) return { ok: false, reason: 'typed' };
  return w && sameSet(w, WANT) ? { ok: true } : { ok: false, reason: 'wrong-value' };
}
check.compare = {};

export const sentNrc = {
  id: 'sent-nrc',
  module: 14,
  lecture: 8,
  requires: ['sent-address'],
  title: 'Lista z tłumacza',
  setup: SETUP,

  scenes: [
    {
      say: 'Inny słownik, **NRC**, przełożono z angielskiego maszynowo. Pakiet syuzhet ma go po polsku.',
      code: 'nrc',
      pick: 'nrc',
    },
    {
      say: 'NRC ocenia „nie” na minus, a „że” na plus. Te słowa nie mają żadnego wydźwięku.',
      code: `${JOIN}\noceny`,
      pick: 'inner_join(zdanie, nrc, by = "lemat")',
      tap: 'nrc',
    },
    {
      say: '„pan” i „wysoki” są w nim naraz na plus i na minus. Ich oceny się znoszą.',
      code: 'nrc[nrc$lemat %in% c("pan", "wysoki"), ]',
      pick: 'nrc[nrc$lemat %in% c("pan", "wysoki"), ]',
      tap: 'nrc$lemat %in% c("pan", "wysoki")',
    },
    {
      say: 'Cały dzień: „nie” **616** razy na minus, „że” **547** razy na plus. NRC liczy tu gramatykę.',
      code: 'caly_nrc',
      pick: 'caly_nrc',
      show: { col: 'ile', noSum: true },
    },
  ],

  play: {
    say: 'Twoja kolej. Sprawdź, które słowa NRC zna, a których nie.',
    keep: JOIN,
    code: 'oceny$lemat %in% stop',
    chips: [
      'anti_join(zdanie, nrc, by = "lemat")',
      'table(oceny$wydzwiek)',
      'sum(oceny$wydzwiek)',
      'oceny[!oceny$lemat %in% stop, ]',
    ],
  },

  task: {
    prompt: 'Które słowa zdania ocenione przez NRC są na liście `stop`? Pokaż je, każde raz.',
    starter: `${JOIN}\n`,
    check,
    solution: SOLUTION,
    hints: [
      'Lematy z ocenami są w `oceny$lemat`. Zapytaj o nie przez `%in% stop`.',
      'Zostaw te lematy, dla których odpowiedź to TRUE, i usuń powtórki przez `unique()`.',
    ],
    messages: {
      rows: 'To całe wiersze tabeli. Pokaż same lematy z kolumny `lemat`.',
      forms: 'To formy z tekstu, jak „pana”. Lista `stop` ma lematy, więc pokaż kolumnę `lemat`.',
      lexicon: 'To słowa słownika z listy `stop`, także spoza zdania, jak „nic”. Szukaj w `oceny`.',
      typed: 'Słowa mają wyjść z kodu, nie z klawiatury. Użyj `%in% stop`.',
      all: 'To wszystkie słowa, które NRC ocenił. Zostaw tylko te z listy `stop`.',
      sentence: 'To słowa zdania z listy `stop`, także te bez oceny NRC, jak „pani”. Szukaj w `oceny`.',
      logical: 'To odpowiedzi TRUE i FALSE. Użyj ich, żeby wybrać same lematy.',
      general: 'Jeszcze nie to. Wybierz z `oceny$lemat` te lematy, które są w `stop`.',
    },
    success: 'Dobrze. Cztery z tych słów są na liście stop.',
    note: 'Słownik z tłumacza liczy gramatykę. Usuń z niego słowa ze stop listy albo weź słownik zrobiony dla polskiego.',

    nearMisses: [
      { name: 'every scored word', expect: 'all', code: `${JOIN}\nunique(oceny$lemat)` },
      { name: 'stop words of the sentence', expect: 'sentence', code: 'zdanie$lemat[zdanie$lemat %in% stop]' },
      { name: 'the logical answer', expect: 'logical', code: `${JOIN}\noceny$lemat %in% stop` },
      { name: 'whole rows', expect: 'rows', code: `${JOIN}\noceny[oceny$lemat %in% stop, ]` },
      { name: 'forms, not lemmas', expect: 'forms', code: `${JOIN}\nunique(oceny$slowo[oceny$lemat %in% stop])` },
      { name: 'the lexicon, not the sentence', expect: 'lexicon', code: 'intersect(nrc$lemat, stop)' },
      { name: 'words typed in', expect: 'typed', code: 'c("bardzo", "że", "nie", "pan")' },
    ],

    diagnose({ value, code, result }) {
      if (result?.reason === 'typed' && typedWords(code)) return 'typed';
      if (value && isAtomic(value) && value.type === 'logical') return 'logical';
      const w = words(value);
      if (!w && isDataFrame(value)) return 'rows';
      if (!w) return 'general';
      if (w.includes('pana')) return 'forms';
      if (w.includes('nic') || w.includes('zawsze')) return 'lexicon';
      if (w.includes('pani')) return 'sentence';
      if (w.includes('marszałek') || w.includes('żałować')) return 'all';
      return 'general';
    },
  },
};

export default sentNrc;
