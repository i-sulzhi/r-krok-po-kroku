/**
 * Lesson: how the model finds topics, Gibbs sampling by hand -- module 15, lecture 9
 * (D178, D186, D209).
 *
 * The six sentences of exercise 66 with the topics topicmodels gave every word (alpha = 1,
 * delta = 0.1, seed 2026). The students meet topic models for the first time in this
 * lecture, so the method comes before the code (D209): a played run from random topics to
 * the lesson's table, then one step under a magnifying glass, twice. "rada" of sentence 3
 * is decided by its sentence (0 and 2 words, the word occurs nowhere else), "sędzia" of
 * sentence 1 by the word (2 and 2 words, two other uses, both in topic 2).
 *
 * The chance of a topic is proportional to
 *   (words of its sentence in the topic + alpha) x (uses of the word in the topic + delta)
 *   / (words in the topic + V x delta),
 * V = 19 distinct words. The code has the three pairs of counts typed in from the picture
 * and two short lines, one per question. "rada": p = 0.21 / 0.79; `set.seed(2026);
 * runif(1)` gives 0.699, above 0.21, so it goes to topic 2, the KRS topic. With alpha = 0
 * a sentence without words in topic 1 can never get one; topicmodels' default 50 / k = 25
 * is a chip.
 *
 * The task is the same step for "mandat" of sentence 1: 1 and 3 words of the sentence,
 * p(topic 1) = 0.285. Only the first pair changes; the trap is counting the word itself.
 * The smoothing of the words is topicmodels' `delta` (D189); `beta` is the second line's
 * name because it is exactly the beta of exercise 72. All figures from R 4.6.2.
 */

import { typedIn, oneCell } from './schema.js';
import { isAtomic, rLength } from '../core/rvalue.js';

const SETUP = `# Sześć zdań z Sejmu, jak poprzednio, i temat,
# który model dał każdemu słowu (topicmodels,
# k = 2, alfa = 1, delta = 0.1, ziarno 2026)
zdania <- data.frame(
  zdanie = rep(1:6, c(5, 5, 3, 3, 3, 5)),
  lemat = c("sędzia", "mandat", "demokratyczny",
            "kolejny", "sędzia", "niezawisły",
            "niezależny", "sąd", "sędzia", "czas",
            "krajowy", "rada", "sądownictwo", "polski",
            "górnictwo", "ustawa", "katastrofa",
            "polski", "górnictwo", "pomoc", "polski",
            "spółka", "wydobywczy", "sytuacja"))
zdania$temat <- c(2, 1, 1, 2, 2, 2, 2, 2, 2, 2, 2, 1,
                  2, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1)`;

const BOARD = {
  kind: 'gibbs', words: 'zdania', doc: 'zdanie', word: 'lemat', topic: 'temat', alpha: 1, delta: 0.1,
};
const pairs = (sentence) => `# trzy pary liczb z obrazka: temat 1, temat 2
w_zdaniu <- c(${sentence})
slowo <- c(0, 0)
# ile słów ma cały temat, bez wyjętego
w_temacie <- c(13, 10)`;
const params = (alfa) => `# dodatki, żeby nie było szansy 0:
# alfa w pytaniu 1, delta w 2
alfa <- ${alfa}
delta <- 0.1
# V: ile jest różnych słów
V <- length(unique(zdania$lemat))`;
const ANSWERS = `# pytanie 1: zdanie
ze_zdania <- w_zdaniu + alfa
# pytanie 2: słowo
beta <- (slowo + delta) /
  (w_temacie + V * delta)`;
const WEIGHTS = `${ANSWERS}
# razem: mnożymy i dzielimy przez sumę
waga <- ze_zdania * beta
p <- waga / sum(waga)`;
const upTo = (alfa, sentence = '0, 2') => `${pairs(sentence)}\n${params(alfa)}\n${WEIGHTS}`;
const DRAW = `set.seed(2026)
los <- runif(1)
los
ifelse(los < p[1], 1, 2)`;

const SOLUTION = `${upTo(1, '1, 3')}\np[1]`;
/** The same step with every count taken from the table by R. */
const COUNTED = `reszta <- zdania[-2, ]
z1 <- reszta[reszta$zdanie == 1, ]
w_zdaniu <- c(sum(z1$temat == 1), sum(z1$temat == 2))
r <- reszta[reszta$lemat == "mandat", ]
slowo <- c(sum(r$temat == 1), sum(r$temat == 2))
w_temacie <- c(sum(reszta$temat == 1),
               sum(reszta$temat == 2))
${params(1)}
${WEIGHTS}`;

const number = (raw) => {
  const value = oneCell(raw);
  return value && isAtomic(value) && rLength(value) === 1 ? Number(value.values[0]) : NaN;
};
const GOAL = 0.01342282 / (0.01342282 + 0.03361345);

/** p(topic 1) for "mandat" of sentence 1: 0.285. */
function check({ value, code }) {
  if (typedIn(code)) return { ok: false, reason: 'typed' };
  if (/V\s*<-\s*(24|nrow)/.test(code)) return { ok: false, reason: 'wrong-value' };
  return Math.abs(number(value) - GOAL) < 0.005 ? { ok: true } : { ok: false, reason: 'wrong-value' };
}
check.compare = {};

export const topicGibbs = {
  id: 'topic-gibbs',
  module: 15,
  lecture: 9,
  requires: ['topic-ngrams'],
  title: 'Jeden krok w środku modelu',
  setup: SETUP,

  terms: {
    p: {
      name: 'waga i p',
      say: '`waga` to iloczyn obu odpowiedzi, a `p` to jej część w sumie, więc oba p dają razem 1. Pierwsza liczba jest dla tematu 1, druga dla tematu 2.',
    },
    zero: {
      name: 'co tu zmieniamy',
      say: 'tylko jedną liczbę: `alfa <- 0` zamiast 1. Reszta kodu jest ta sama co w scenie 5.',
    },
    alfa: {
      name: 'alfa',
      say: 'dodatek do liczby słów zdania w każdym temacie, tu 1. Zdanie może dostać temat, którego jeszcze nie ma.',
    },
    delta: {
      name: 'delta',
      say: 'taki sam dodatek dla słowa, tu 0,1. Temat może dostać słowo, którego jeszcze nie ma. Bez niej „rada” miałaby 0 w obu tematach.',
    },
    los: {
      name: 'runif(1)',
      say: 'losuje liczbę od 0 do 1. `set.seed(2026)` ustawia **ziarno**, czyli start losowania (ang. seed), więc u każdego wychodzi ta sama liczba.',
    },
  },

  scenes: [
    {
      say: 'Na początku tematy są **losowe**. Model poprawia je słowo po słowie, wiele razy.',
      picture: { ...BOARD, mode: 'run', seed: 1086, sweeps: 10, groups: [[1, 2, 3], [4, 5, 6]] },
    },
    {
      say: 'Zobacz jeden taki krok z bliska. O temat słowa „rada” model pyta zdanie i samo słowo.',
      picture: { ...BOARD, mode: 'step', row: 12, seed: 2026 },
    },
    {
      say: 'Ten sam krok dla „sędzia”. Tu zdanie nic nie rozstrzyga, a decyduje samo słowo.',
      picture: { ...BOARD, mode: 'step', row: 1, seed: 2026 },
    },
    {
      say: 'Teraz w R, znowu „rada”. Pytanie 1 to `ze_zdania`, pytanie 2 to `beta`.',
      terms: ['alfa', 'delta'],
      code: `${pairs('0, 2')}\n${params(1)}\n${ANSWERS}\nround(beta, 3)`,
      pick: 'round(beta, 3)',
    },
    {
      say: 'Mnożymy obie odpowiedzi i dzielimy przez ich sumę. To szanse 0,21 i 0,79, razem 1.',
      terms: ['p'],
      code: `${upTo(1)}\nround(p, 2)`,
      pick: 'round(p, 2)',
    },
    {
      say: 'Model losuje, żeby rzadziej utknąć. Wyszło 0,699, to więcej niż 0,21, więc temat 2.',
      terms: ['los'],
      code: `${upTo(1)}\n${DRAW}`,
      pick: 'ifelse(los < p[1], 1, 2)',
    },
    {
      say: 'Po co alfa? Bez niej temat 1 ma szansę 0, bo nie ma go żadne inne słowo zdania 3.',
      terms: ['zero'],
      code: `${upTo(0)}\nround(p, 2)`,
      pick: 'round(p, 2)',
    },
  ],

  play: {
    say: 'Twoja kolej. topicmodels daje alfa 50 / k, przy 2 tematach 25. Co zrobi to z szansami?',
    code: `${upTo(1)}\nround(p, 2)`,
    chips: [
      `# duża alfa waży więcej niż słowa zdania,
# więc szanse się wyrównują
${upTo(25)}\nround(p, 2)`,
      `${upTo(0.1)}\nround(p, 2)`,
      `# bez delty oba tematy mają 0, a 0 / 0 to NaN
${upTo(1).replace('delta <- 0.1', 'delta <- 0')}\np`,
      `${upTo(1)}\nset.seed(7)\nrunif(1) < p[1]`,
    ],
  },

  task: {
    prompt: 'Ten sam krok dla „mandat”. W `w_zdaniu` wpisz, ile innych słów zdania 1 ma temat 1, a ile temat 2. Podaj p[1], szansę tematu 1.',
    picture: { ...BOARD, row: 2 },
    starter: `${upTo(1)}\np[1]`,
    check,
    solution: SOLUTION,
    hints: [
      'Zdanie 1 stoi nad kodem. Pomiń „mandat”. Ile z pozostałych czterech słów ma temat 1, a ile temat 2?',
      '„mandat”, jak „rada”, miało temat 1 i nie pada nigdzie indziej. Pary `slowo` i `w_temacie` zostają bez zmian.',
    ],
    messages: {
      typed: 'Liczba ma wyjść z kodu. Popraw pary liczb i zostaw obliczenia.',
      noAlpha: 'Brakuje alfa w odpowiedzi zdania. Ma być `w_zdaniu + alfa`, a alfa to 1.',
      ownSentence: '„mandat” liczy się tu samo ze sobą. Wyjmij je ze zdania 1: zostają cztery słowa, a nie pięć.',
      ownTopic: '„mandat” wciąż jest w temacie 1. Po wyjęciu zostaje w nim 13 słów, a nie 14.',
      otherPair: 'Para `w_zdaniu` jest dobra. Zmieniło się coś innego: `slowo` ma być `c(0, 0)`, a `w_temacie` `c(13, 10)`.',
      ownWord: '„mandat” liczy się tu samo ze sobą w parze `slowo`. Poza zdaniem 1 nie pada nigdzie, więc zostaje `c(0, 0)`.',
      notRemoved: '„mandat” liczy się tu samo ze sobą. Najpierw je wyjmij, potem licz wszystkie trzy pary.',
      swapped: 'Liczby w parze są zamienione. Pierwsza jest dla tematu 1, a druga dla tematu 2.',
      notNormalized: 'To jeszcze waga. Podziel ją przez sumę wag: `waga / sum(waga)`.',
      otherTopic: 'To szansa tematu 2. Pytanie jest o temat 1, czyli `p[1]`.',
      wrongV: 'V to liczba różnych słów, nie wierszy: `length(unique(zdania$lemat))`, czyli 19.',
      wholeP: 'To szanse obu tematów. Cel to jedna liczba, szansa tematu 1: `p[1]`.',
      stillRada: 'To wciąż wynik dla „rada”. Policz tematy słów w zdaniu 1 i popraw `w_zdaniu`.',
      general: 'Jeszcze nie to. W zdaniu 1 pomiń „mandat” i policz, ile słów ma temat 1, a ile 2. To para `w_zdaniu`.',
    },
    success: 'Dobrze. p[1] = 0,29: „mandat” raczej przejdzie do tematu 2.',
    note: 'topicmodels robi ten krok dla każdego słowa ponad tysiąc razy. `beta` z tego kodu wróci w następnym ćwiczeniu.',

    nearMisses: [
      { name: 'alpha left out', expect: 'noAlpha', code: SOLUTION.replace('w_zdaniu + alfa', 'w_zdaniu') },
      { name: 'word left in its sentence', expect: 'ownSentence', code: SOLUTION.replace('c(1, 3)', 'c(2, 3)') },
      { name: 'word left in its topic', expect: 'ownTopic', code: SOLUTION.replace('c(13, 10)', 'c(14, 10)') },
      { name: 'word left in both', expect: 'notRemoved', code: SOLUTION.replace('c(1, 3)', 'c(2, 3)').replace('c(13, 10)', 'c(14, 10)') },
      { name: 'word not taken out of the table', expect: 'notRemoved', code: `${COUNTED.replace('zdania[-2, ]', 'zdania')}\np[1]` },
      { name: 'word counts itself elsewhere', expect: 'ownWord', code: SOLUTION.replace('slowo <- c(0, 0)', 'slowo <- c(1, 0)') },
      { name: 'another pair changed', expect: 'otherPair', code: SOLUTION.replace('c(13, 10)', 'c(14, 9)') },
      { name: 'pair swapped', expect: 'swapped', code: SOLUTION.replace('c(1, 3)', 'c(3, 1)') },
      { name: 'weight, not probability', expect: 'notNormalized', code: SOLUTION.replace(/p\[1\]$/, 'waga[1]') },
      { name: 'topic 2', expect: 'otherTopic', code: SOLUTION.replace(/p\[1\]$/, 'p[2]') },
      { name: 'V counts rows', expect: 'wrongV', code: SOLUTION.replace('V <- length(unique(zdania$lemat))', 'V <- 24') },
      { name: 'the whole vector', expect: 'wholeP', code: SOLUTION.replace(/p\[1\]$/, 'p') },
      { name: 'still the scene word', expect: 'stillRada', code: `${upTo(1)}\np[1]` },
      { name: 'a number typed in', expect: 'typed', code: '0.285' },
    ],

    diagnose({ value, code, result }) {
      if (result?.reason === 'typed') return 'typed';
      if (value && isAtomic(value) && rLength(value) === 2) return 'wholeP';
      if (/V\s*<-\s*(24|nrow)/.test(code)) return 'wrongV';
      const x = number(value);
      const near = (y) => Math.abs(x - y) < 0.0005;
      // Without alpha "mandat" gives the same 0.2102 as "rada" with it: the pair tells them apart.
      if (near(0.2102473)) return /w_zdaniu\s*<-\s*c\(\s*0\s*,\s*2\s*\)/.test(code) ? 'stillRada' : 'noAlpha';
      if (near(0.3746262)) return 'ownSentence';
      if (near(0.2723005)) return 'ownTopic';
      if (near(0.3595277) || near(0.8606177)) return 'notRemoved';
      if (near(0.8145634)) return 'ownWord';
      if (near(0.6150342)) return 'swapped';
      if (near(0.01342282)) return 'notNormalized';
      if (near(1 - GOAL)) return 'otherTopic';
      if (/w_zdaniu\s*<-\s*c\(\s*1\s*,\s*3\s*\)/.test(code) && !(/slowo\s*<-\s*c\(\s*0\s*,\s*0\s*\)/.test(code) && /w_temacie\s*<-\s*c\(\s*13\s*,\s*10\s*\)/.test(code))) return 'otherPair';
      return 'general';
    },
  },
};

export default topicGibbs;
