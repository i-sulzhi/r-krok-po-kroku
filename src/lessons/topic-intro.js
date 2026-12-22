/**
 * Lesson: what a topic model is -- module 15, lecture 9 (D178, D179).
 *
 * The introduction of the lecture, like exercise 42 of lecture 6 (D115): a picture of the
 * main ideas before the practice. Six real sentences, one word per row; the model gets
 * the words and k, nothing else. Every word gets a topic; a topic is a list of words
 * frequent in it (what beta ranks); a sentence is a mixture of topics (gamma). The model
 * does not name the topics: the researcher does.
 *
 * The sentences are verbatim from the Sejm transcript of 2023-12-20, three from the KRS
 * debate and three from the coal mining debate, nouns and adjectives as udpipe's lemmas
 * (model polish-pdb-ud-2.5; "pomocy" corrected by hand to "pomoc"). Chosen in WSL from 100
 * candidate sets as the one that LDA splits into the two debates under seeds 2026, 7 and 1
 * (scratchpad toy2.R). The topics are those of topicmodels 0.2.17,
 * `LDA(dtm, k = 2, method = "Gibbs", control = list(seed = 2026, alpha = 1, delta = 0.1,
 * iter = 1000, burnin = 200))`, read from `m@wordassignments` (toy3.R). The shares the
 * picture draws, (words in the topic + 1) / (words + 2), equal R's `tidy(m, "gamma")`.
 *
 * The model is not perfect on six sentences, and that is shown, not hidden: "mandat",
 * "demokratyczny" and "rada" from the KRS sentences land in the coal topic, and sentence 1
 * is 43% coal topic. Exercise 71 takes one step of the sampler by hand on these sentences.
 */

import { typedIn, oneCell } from './schema.js';
import { isAtomic, rLength, isDataFrame } from '../core/rvalue.js';

const SETUP = `# Sześć zdań z Sejmu, 20 grudnia 2023: trzy z debaty
# o KRS, trzy o górnictwie. Jedno słowo w wierszu:
# rzeczowniki i przymiotniki jako lematy z udpipe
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
# Temat każdego słowa według modelu LDA, policzony
# w RStudio: topicmodels, k = 2, ziarno 2026
zdania$temat <- c(2, 1, 1, 2, 2, 2, 2, 2, 2, 2, 2, 1,
                  2, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1)`;

const PICTURE = { kind: 'topics', words: 'zdania', doc: 'zdanie', word: 'lemat', topic: 'temat', alpha: 1 };
const WORDS = 'zdania[, c("zdanie", "lemat")]';
const COUNT = 'count(zdania, temat, lemat, sort = TRUE)';
const SOLUTION = 'sum(zdania$temat == 1)';

const number = (raw) => {
  const value = oneCell(raw);
  return value && isAtomic(value) && rLength(value) === 1 ? Number(value.values[0]) : NaN;
};

/** The words the model put in topic 1: 14 of 24. */
function check({ value, code }) {
  if (typedIn(code)) return { ok: false, reason: 'typed' };
  return number(value) === 14 ? { ok: true } : { ok: false, reason: 'wrong-value' };
}
check.compare = {};

export const topicIntro = {
  id: 'topic-intro',
  module: 15,
  lecture: 9,
  requires: ['sent-check'],
  title: 'Czym jest model tematów?',
  setup: SETUP,

  terms: {
    krs: {
      name: 'KRS',
      say: 'Krajowa Rada Sądownictwa, organ, który wskazuje kandydatów na sędziów. Tego dnia Sejm spierał się o nią.',
    },
    k: {
      name: 'k',
      say: 'liczba tematów. Podaje ją badacz przed uruchomieniem modelu, a model jej nie poprawia.',
    },
    temat: {
      name: 'temat',
      say: 'lista słów, które model często stawia razem. Model zna tylko jego numer, a nazwę wymyśla badacz po przeczytaniu słów.',
    },
    pomylki: {
      name: 'temat to nie debata',
      say: '„mandat” i „rada” są ze zdań o KRS, a model dał im temat 1, razem ze słowami o górnictwie. Nie zna debat, a sześć zdań to bardzo mało danych.',
    },
    alfa: {
      name: 'alfa',
      say: 'dodatek, żeby żaden temat nie miał udziału 0. Wybraliśmy 1 dla każdego z 2 tematów, więc 5 słów liczy się jak 7. Temat 1 ma 2 + 1 = 3 z 7, czyli 43%. Ten udział to gamma.',
    },
  },

  scenes: [
    {
      say: 'O czym mówił Sejm 20 grudnia 2023? **Model tematów** szuka słów, które padają razem.',
      terms: ['krs'],
      code: WORDS,
      pick: WORDS,
    },
    {
      say: 'Model dostaje tylko słowa. Nie wie, które zdanie jest o KRS, a które o górnictwie.',
      picture: { ...PICTURE, step: 'docs' },
    },
    {
      say: 'Każde słowo dostaje **temat**. Ile ma być tematów, mówimy modelowi sami: tu **k = 2**.',
      terms: ['temat', 'k'],
      picture: { ...PICTURE, step: 'words' },
    },
    {
      say: 'Temat to lista słów, które są w nim częste. Nazwę, na przykład „sądy”, daje badacz.',
      terms: ['pomylki'],
      picture: { ...PICTURE, step: 'topics' },
    },
    {
      say: 'Zdanie to **mieszanka**: 2 z 5 słów zdania 1 to temat 1. Z dodatkiem **alfa** to 43%.',
      terms: ['alfa'],
      picture: { ...PICTURE, step: 'mix' },
    },
    {
      say: 'To samo w R: `count()` liczy słowa w każdym temacie. Na górze są „polski” i „sędzia”.',
      code: `# kolumnę temat dał model, który uruchomiliśmy
# wcześniej w RStudio
${COUNT}`,
      pick: COUNT,
    },
    {
      say: 'Sześć pojęć, które wrócą w ćwiczeniach i w laboratorium 4.',
      picture: {
        ...PICTURE,
        step: 'terms',
        terms: [
          { name: '**Dokument** (document)', say: 'Jednostka, którą model dostaje: tu zdanie, w laboratorium cała mowa (wypowiedź).' },
          { name: '**Temat** (topic)', say: 'Lista słów. Każdy temat ma wszystkie słowa, ale z różną szansą. Ta szansa to **beta**: „polski” to 3 z 14 słów tematu 1, więc jego beta to tam około 0,2.' },
          { name: '**Mieszanka** (gamma)', say: 'Jaką część dokumentu zajmuje każdy temat. Części sumują się do 1.' },
          { name: '**alfa**', say: 'Dodatek dla każdego tematu w każdym dokumencie. Im większy, tym bardziej mieszane dokumenty.' },
          { name: '**k**', say: 'Liczba tematów. Podaje ją badacz, model jej nie szuka.' },
          { name: '**LDA** (latent Dirichlet allocation)', say: 'Najczęstszy model tematów. W R pakiet topicmodels, w laboratorium 4.' },
        ],
      },
    },
  ],

  play: {
    say: 'Twoja kolej. Czy debata ma jeden temat? Węgiel tak, a KRS ma słowa z obu. Kliknij też warianty.',
    code: 'count(zdania, debata, temat)',
    chips: [
      'count(zdania, zdanie, temat)',
      'zdania[zdania$debata == "KRS" & zdania$temat == 1, ]',
      'length(unique(zdania$lemat))',
    ],
  },

  task: {
    prompt: 'Ile słów model przypisał do tematu 1? Policz to w tabeli `zdania`.',
    starter: '',
    check,
    solution: SOLUTION,
    hints: [
      'Warunek `zdania$temat == 1` daje TRUE dla każdego słowa tematu 1.',
      '`sum()` liczy wartości TRUE: `sum(zdania$temat == 1)`.',
    ],
    messages: {
      typed: 'Liczba ma wyjść z kodu. Policz ją z kolumny `temat`.',
      other: 'To słowa tematu 2. Pytanie jest o temat 1.',
      all: 'To wszystkie słowa. Policz tylko te, które mają temat 1.',
      table: 'W tabeli widać 14, ale cel to jedna liczba. Weź tylko temat 1 i policz jego wiersze.',
      rows: 'To wiersze tematu 1. Teraz je policz: `nrow()` albo `sum(zdania$temat == 1)`.',
      general: 'Jeszcze nie to. Policz wiersze, w których `temat` jest równy 1.',
    },
    success: 'Dobrze. Do tematu 1 trafiło 14 słów z 24.',
    note: 'Model zaczyna od losowych tematów, więc następnym razem wynik może być inny. Zobaczysz to w ćwiczeniu {ćw:topic-gibbs}.',

    nearMisses: [
      { name: 'topic 2', expect: 'other', code: 'sum(zdania$temat == 2)' },
      { name: 'all words', expect: 'all', code: 'nrow(zdania)' },
      { name: 'count table', expect: 'table', code: 'count(zdania, temat)' },
      { name: 'table()', expect: 'table', code: 'table(zdania$temat == 1)' },
      { name: 'rows only', expect: 'rows', code: 'filter(zdania, temat == 1)' },
      { name: 'a number typed in', expect: 'typed', code: '14' },
    ],

    diagnose({ value, code, result }) {
      if (result?.reason === 'typed' && typedIn(code)) return 'typed';
      const x = number(value);
      if (x === 10) return 'other';
      if (x === 24) return 'all';
      if (value && !isDataFrame(value) && /\btable\s*\(/.test(code)) return 'table';
      if (value && isDataFrame(value) && /count\s*\(/.test(code)) return 'table';
      if (value && isDataFrame(value) && /filter\s*\(|\[/.test(code)) return 'rows';
      return 'general';
    },
  },
};

export default topicIntro;
