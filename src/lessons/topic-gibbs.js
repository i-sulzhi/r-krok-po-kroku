/**
 * Lesson: one step inside the model, Gibbs sampling by hand -- module 15, lecture 9
 * (D178, D186).
 *
 * Exercise 70 of the lecture 9 plan (71 on the site since D182). The six sentences of
 * exercise 66 with the topics topicmodels gave every word (alpha = 1, delta = 0.1, seed
 * 2026). The sampler takes one word out and draws its topic again with probabilities
 * proportional to
 *   (words of its sentence in the topic + alpha) x (uses of the word in the topic + delta)
 *   / (words in the topic + V x delta),
 * V = 19 distinct words. The scenes take "rada" of sentence 3, which the model put in the
 * coal topic: its sentence has 0 words in topic 1 and 2 in topic 2, the word occurs nowhere
 * else, the topics hold 13 and 10 words. p = 0.21 / 0.79; `set.seed(2026); runif(1)` gives
 * 0.699, above 0.21, so "rada" goes to topic 2, the KRS topic.
 *
 * The silent trap is alpha: with 0 a sentence without words in topic 1 can never get one
 * (p = 0); with topicmodels' default for Gibbs, 50 / k = 25 at k = 2, the sentence counts
 * barely matter (0.43 / 0.57). The smoothing prior of the words is topicmodels' `delta`,
 * named so here (not beta) since D189: beta is the model's word-in-topic output.
 *
 * The task is the same step for "mandat" of sentence 1: 1 and 3 words of the sentence in
 * the topics, p(topic 1) = 0.285. Forgetting alpha gives 0.210, leaving the word in its own
 * counts 0.861. All figures from R 4.6.2 (scratchpad g71.R); the engine's runif() is R's
 * generator (D109).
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

const OUT = 'reszta <- zdania[-12, ]';
const DOC = `z3 <- reszta[reszta$zdanie == 3, ]
w_zdaniu <- c(sum(z3$temat == 1), sum(z3$temat == 2))`;
const WORD = `r <- reszta[reszta$lemat == "rada", ]
slowo <- c(sum(r$temat == 1), sum(r$temat == 2))
w_temacie <- c(sum(reszta$temat == 1),
               sum(reszta$temat == 2))`;
const params = (alfa) => `alfa <- ${alfa}
delta <- 0.1
V <- length(unique(zdania$lemat))`;
const P = `# słowa tematu w zdaniu × udział słowa w temacie
# (ten udział to beta z następnego ćwiczenia;
# alfa i delta to dodane, udawane słowa)
waga <- (w_zdaniu + alfa) * (slowo + delta) /
  (w_temacie + V * delta)
p <- waga / sum(waga)`;
const upTo = (alfa) => `${OUT}\n${DOC}\n${WORD}\n${params(alfa)}\n${P}`;
const JUDGE = `reszta <- zdania[-1, ]
z1 <- reszta[reszta$zdanie == 1, ]
w_zdaniu <- c(sum(z1$temat == 1), sum(z1$temat == 2))
r <- reszta[reszta$lemat == "sędzia", ]
slowo <- c(sum(r$temat == 1), sum(r$temat == 2))
w_temacie <- c(sum(reszta$temat == 1),
               sum(reszta$temat == 2))
${params(1)}
${P}`;
const DRAW = `set.seed(2026)
los <- runif(1)
los
ifelse(los < p[1], 1, 2)`;

const SOLUTION = `reszta <- zdania[-2, ]
z1 <- reszta[reszta$zdanie == 1, ]
w_zdaniu <- c(sum(z1$temat == 1), sum(z1$temat == 2))
r <- reszta[reszta$lemat == "mandat", ]
slowo <- c(sum(r$temat == 1), sum(r$temat == 2))
w_temacie <- c(sum(reszta$temat == 1),
               sum(reszta$temat == 2))
${params(1)}
${P}
p[1]`;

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

  scenes: [
    {
      say: 'Model poprawia tematy słowo po słowie. Bierze „rada” ze zdania 3 i wyjmuje je z tabeli.',
      code: `${OUT}\nzdania[12, ]`,
      pick: 'zdania[12, ]',
    },
    {
      say: 'W zdaniu 3 temat 1 ma 0 słów, temat 2 dwa. „rada” nie pada nigdzie indziej: 0 i 0.',
      code: `${OUT}\n${DOC}\n${WORD}\nw_zdaniu\nslowo\nw_temacie`,
      pick: 'slowo',
    },
    {
      say: 'Temat 1: (0+1) × (0+0,1) / (13+1,9) = 0,007. Temat 2: 0,025. Po podzieleniu 0,21 i 0,79.',
      code: `${upTo(1)}\nround(p, 2)`,
      pick: 'round(p, 2)',
    },
    {
      say: '„sędzia” w zdaniu 1: tematy mają po 2 słowa, ale ono jest 2 razy w temacie 2. p[1] = 0,03.',
      code: `${JUDGE}\nslowo\nround(p, 2)`,
      pick: 'round(p, 2)',
    },
    {
      say: 'Model losuje. Wyszło 0,699, więcej niż p[1], więc „rada” trafia do tematu 2.',
      code: `${upTo(1)}\n${DRAW}`,
      pick: 'ifelse(los < p[1], 1, 2)',
    },
    {
      say: 'Przy alfa = 0 zdanie bez słów tematu 1 nigdy go nie dostanie: p[1] to dokładnie 0.',
      code: `${upTo(0)}\nround(p, 2)`,
      pick: 'round(p, 2)',
    },
    {
      say: 'Domyślne alfa w topicmodels to 50 / k = 25. Wtedy zdanie prawie nie gra roli: 0,43 i 0,57.',
      code: `${upTo(25)}\nround(p, 2)`,
      pick: 'round(p, 2)',
    },
  ],

  play: {
    say: 'Twoja kolej. Zmień alfa, delta albo ziarno losowania.',
    code: `${upTo(1)}\nround(p, 2)`,
    chips: [
      `${upTo(0.1)}\nround(p, 2)`,
      `${upTo(1).replace('delta <- 0.1', 'delta <- 1')}\nround(p, 2)`,
      `${upTo(1)}\nset.seed(7)\nrunif(1) < p[1]`,
    ],
  },

  task: {
    prompt: 'Zrób ten sam krok dla „mandat” w zdaniu 1 (wiersz 2). Jakie jest p[1], szansa tematu 1?',
    starter: `${upTo(1)}\np[1]`,
    check,
    solution: SOLUTION,
    hints: [
      'Wyjmij wiersz 2: `reszta <- zdania[-2, ]`, potem licz w zdaniu 1 i dla słowa „mandat”.',
      'Zmień trzy miejsca kodu ze sceny: `zdania[-2, ]`, `zdanie == 1` i `"mandat"`.',
    ],
    messages: {
      typed: 'Liczba ma wyjść z kodu. Policz trzy części z tabeli `zdania`.',
      noAlpha: 'Brakuje alfa w pierwszej części. Ma być `(w_zdaniu + alfa)`.',
      notRemoved: '„mandat” liczy się tu sam ze sobą. Najpierw wyjmij jego wiersz: `zdania[-2, ]`.',
      notNormalized: 'To jeszcze waga. Podziel ją przez sumę wag: `waga / sum(waga)`.',
      otherTopic: 'To szansa tematu 2. Pytanie jest o temat 1, czyli `p[1]`.',
      wrongV: 'V to liczba różnych słów, nie wierszy: `length(unique(zdania$lemat))`, czyli 19.',
      wholeP: 'To cały wektor p. Cel to jedna liczba: `p[1]`.',
      sentence3: 'Zostało zdanie 3. „mandat” jest w zdaniu 1: `reszta$zdanie == 1`.',
      stillJudge: 'To wynik sceny dla „sędzia”. Wyjmij wiersz 2 i policz dla „mandat”.',
      row1: 'Wyjęty jest wiersz 1, „sędzia”. „mandat” to wiersz 2: `reszta <- zdania[-2, ]`.',
      stillRada: 'To wciąż wynik dla „rada”. Wyjmij wiersz 2 i policz dla „mandat” w zdaniu 1.',
      general: 'Jeszcze nie to. Wyjmij wiersz 2, czyli „mandat”: `zdania[-2, ]`. Potem weź zdanie 1 i policz trzy części.',
    },
    success: 'Dobrze. p[1] = 0,29: „mandat” raczej przejdzie do tematu 2.',
    note: 'Model robi ten krok dla każdego słowa po kolei, ponad tysiąc razy. Kolumna `temat` to stan po ostatnim.',

    nearMisses: [
      { name: 'alpha left out', expect: 'noAlpha', code: SOLUTION.replace('(w_zdaniu + alfa)', 'w_zdaniu') },
      { name: 'word not taken out', expect: 'notRemoved', code: SOLUTION.replace('reszta <- zdania[-2, ]', 'reszta <- zdania') },
      { name: 'weight, not probability', expect: 'notNormalized', code: SOLUTION.replace(/p\[1\]$/, 'waga[1]') },
      { name: 'topic 2', expect: 'otherTopic', code: SOLUTION.replace(/p\[1\]$/, 'p[2]') },
      { name: 'the scene for sędzia', expect: 'stillJudge', code: `${JUDGE}\np[1]` },
      { name: 'row 1 taken out', expect: 'row1', code: SOLUTION.replace('reszta <- zdania[-2, ]', 'reszta <- zdania[-1, ]') },
      { name: 'V counts rows', expect: 'wrongV', code: SOLUTION.replace('V <- length(unique(zdania$lemat))', 'V <- 24') },
      { name: 'the whole vector', expect: 'wholeP', code: SOLUTION.replace(/p\[1\]$/, 'p') },
      { name: 'still the scene word', expect: 'stillRada', code: `${upTo(1)}\np[1]` },
      { name: 'a number typed in', expect: 'typed', code: '0.285' },
    ],

    diagnose({ value, code, result }) {
      if (result?.reason === 'typed') return 'typed';
      if (value && isAtomic(value) && rLength(value) === 2) return 'wholeP';
      if (/V\s*<-\s*(24|nrow)/.test(code)) return 'wrongV';
      if (/mandat/.test(code) && /zdanie\s*==\s*3/.test(code)) return 'sentence3';
      const x = number(value);
      const near = (y) => Math.abs(x - y) < 0.001;
      if (near(0.0316) || Math.abs(x - 0.0316) < 0.0005) return 'stillJudge';
      if (Math.abs(x - 0.883) < 0.001 && /-\s*1\b/.test(code)) return 'row1';
      if (near(0.2102473) && (!/mandat/.test(code) || /-\s*12\b/.test(code))) return 'stillRada';
      if (near(0.2102473)) return 'noAlpha';
      if (near(0.860618)) return 'notRemoved';
      if (near(0.01342282)) return 'notNormalized';
      if (near(1 - GOAL)) return 'otherTopic';
      return 'general';
    },
  },
};

export default topicGibbs;
