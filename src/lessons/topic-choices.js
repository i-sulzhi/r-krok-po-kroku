/**
 * Lesson: the researcher's choices, k and the seed -- module 15, lecture 9 (D178, D188).
 *
 * Exercise 72 of the lecture 9 plan (73 on the site since D182). Stored real results of
 * the lab's model (variant D: 133 speeches of 2023-12-20, nouns, adjectives and proper
 * nouns after the stop list, `LDA(method = "Gibbs")`, 1 000 iterations, burn-in 200) for
 * k = 3, 4, 6 and seeds 2026 and 7 (WSL R, topicmodels 0.2.17, scratchpad ks73.R):
 *   - `wyniki`: for every model, debate and topic, how many speeches have that topic on
 *     top (only the non-zero cells, 89 rows);
 *   - `perpl`: perplexity of the VEM model for k = 2..8 (plan, section 3, item 10).
 *
 * Scenes: the crosstab of exercise 72 (k = 4, seed 2026); the same k with seed 7, where
 * the topic numbers change (budgets in 2, KRS in 3 and 4); k = 3, where KRS is almost one
 * topic (52 of 61); k = 6, where KRS splits in three (17, 18, 22); the two budgets that
 * share their topic in all six models; perplexity that falls at every k. The scattered
 * statements are a play chip. The lab's call is shown as comments in the last scene.
 *
 * Task: in how many topics of the model k = 6, seed 2026, there are at least 5 KRS
 * speeches (3). The plan asked for "the k at which KRS falls into the most topics"; one
 * number is easier to check and leads to the same answer (k = 6, D188).
 */

import { typedIn, oneCell, hasCell } from './schema.js';
import { isAtomic, rLength } from '../core/rvalue.js';

const SETUP = `# Modele podobne do laboratorium (bez progu połowy
# mów i bez par), policzone w RStudio:
# 133 mowy, LDA dla k = 3, 4, 6 i ziaren 2026 i 7.
# alfa = 50 / k, więc zmienia się razem z k.
# n: ile mów danej debaty ma ten temat na górze
wyniki <- data.frame(
  k = rep(c(3, 4, 6), c(23, 30, 36)),
  ziarno = rep(c(2026, 7, 2026, 7, 2026, 7),
               c(11, 12, 14, 16, 18, 18)),
  debata = c("Budżet23", "Budżet24", "Oświadcz",
             "Węgiel", "Inne", "KRS", "Oświadcz",
             "Węgiel", "Budżet23", "Inne", "KRS",
             "Budżet23", "Budżet24", "Oświadcz",
             "Węgiel", "Inne", "KRS", "Oświadcz",
             "Węgiel", "Budżet23", "Inne", "KRS",
             "Węgiel", "Budżet23", "Budżet24",
             "Oświadcz", "Budżet23", "KRS",
             "Oświadcz", "Węgiel", "KRS", "Oświadcz",
             "Węgiel", "Inne", "KRS", "Oświadcz",
             "Węgiel", "Budżet24", "Inne", "KRS",
             "Oświadcz", "Węgiel", "Budżet23",
             "Budżet24", "Oświadcz", "Inne", "KRS",
             "Oświadcz", "Węgiel", "Budżet23", "Inne",
             "KRS", "Oświadcz", "Budżet23",
             "Budżet24", "KRS", "Węgiel", "Budżet23",
             "KRS", "Węgiel", "Oświadcz", "Węgiel",
             "Budżet24", "Inne", "KRS", "Oświadcz",
             "Węgiel", "Inne", "KRS", "Oświadcz",
             "Węgiel", "Budżet23", "Budżet24",
             "Budżet24", "Inne", "KRS", "Oświadcz",
             "Węgiel", "Budżet23", "KRS", "Węgiel",
             "KRS", "Oświadcz", "Węgiel", "Inne",
             "KRS", "Oświadcz", "Węgiel", "KRS"),
  temat = c(1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 1, 1, 1,
            1, 2, 2, 2, 2, 3, 3, 3, 3, 1, 1, 1, 2, 2,
            2, 2, 3, 3, 3, 4, 4, 4, 4, 1, 1, 1, 1, 1,
            2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 1, 1, 2,
            2, 3, 3, 3, 4, 4, 5, 5, 5, 5, 5, 6, 6, 6,
            6, 1, 1, 2, 2, 2, 2, 2, 3, 3, 3, 4, 4, 4,
            5, 5, 5, 5, 6),
  n = c(10, 15, 3, 1, 2, 9, 7, 30, 2, 2, 52, 10, 15,
        3, 17, 2, 18, 7, 13, 2, 2, 43, 1, 11, 15, 3,
        1, 37, 1, 1, 2, 3, 21, 4, 22, 3, 9, 1, 2, 3,
        3, 22, 10, 14, 3, 1, 26, 3, 9, 2, 1, 32, 1,
        11, 13, 17, 1, 1, 18, 2, 1, 20, 2, 3, 4, 8, 5,
        1, 22, 1, 3, 10, 14, 1, 3, 3, 7, 5, 2, 17, 1,
        1, 1, 21, 1, 22, 2, 4, 18))
# perplexity modelu VEM dla k od 2 do 8
perpl <- data.frame(
  k = 2:8,
  perplexity = c(703, 627, 541, 484, 464, 443, 407))
# Dziesięć słów o największej beta, k = 4: temat 4
# z ziarna 2026 i najbardziej podobny z ziarna 7
slowa4 <- data.frame(
  ziarno_2026 = c("prawo", "polska", "polski",
                  "państwo", "uchwała", "kolejny",
                  "telewizja", "wyrok", "działanie",
                  "praworządność"),
  ziarno_7 = c("prawo", "sprawiedliwość",
               "publiczny", "polak", "telewizja",
               "państwo", "władza", "praworządność",
               "pis", "człowiek"))
# To samo porównanie dla każdego tematu z ziarna 2026
# i siedmiu innych ziaren. wspolne: ile z 10 słów jest
# w obu tematach
powrot <- data.frame(
  k = rep(c(3, 4, 6), c(21, 28, 42)),
  temat = rep(c(1:3, 1:4, 1:6), each = 7),
  ziarno = rep(c(7, 1:6), 13),
  wspolne = c(8, 8, 9, 8, 7, 8, 7, 6, 9, 7, 7, 7, 8,
              7, 10, 10, 9, 9, 9, 9, 9, 8, 8, 8, 8, 8,
              8, 8, 8, 9, 8, 8, 8, 8, 9, 9, 8, 7, 7,
              6, 7, 7, 4, 5, 8, 5, 4, 5, 4, 8, 9, 8,
              9, 8, 9, 9, 6, 8, 9, 4, 6, 8, 8, 8, 7,
              8, 8, 6, 6, 8, 7, 8, 7, 8, 7, 7, 7, 7,
              2, 1, 6, 2, 2, 1, 7, 7, 5, 5, 7, 5, 4))`;

const cross = (k, z) => `wyniki |>
  filter(k == ${k}, ziarno == ${z}) |>
  select(debata, temat, n) |>
  pivot_wider(names_from = temat, values_from = n,
              values_fill = 0) |>
  arrange(debata)`;
const K3 = `wyniki |>
  filter(k == 3, debata %in% c("KRS", "Węgiel")) |>
  select(ziarno, debata, temat, n)`;
const K6 = `wyniki |>
  filter(k == 6, debata == "KRS") |>
  select(ziarno, temat, n)`;
const BUDGETS = `budzety <- wyniki[wyniki$debata %in%
  c("Budżet23", "Budżet24") & wyniki$n >= 10, ]
budzety`;
const PERPLEXITY = `# W laboratorium (tu nie uruchamiamy):
# Gibbs to losowanie słowo po słowie, jak wcześniej:
# 200 przebiegów na rozgrzewkę i 1000 dalszych
# m <- LDA(dtm, k = 4, method = "Gibbs",
#          control = list(seed = 2026, alpha = 12.5,
#                         iter = 1000, burnin = 200))
# perplexity: jak bardzo model jest zaskoczony
# tekstem. Osobne modele tych samych mów: VEM to
# inny sposób liczenia LDA, też z ziarnem 2026
ggplot(perpl, aes(x = k, y = perplexity)) +
  geom_line() + geom_point()`;
const WORDS4 = `wspolne <- slowa4$ziarno_2026 %in% slowa4$ziarno_7
slowa4$ziarno_2026[wspolne]`;
const FIFTH = 'powrot[powrot$k == 6 & powrot$temat == 5, ]';
const SOLUTION = `szesc <- powrot[powrot$k == 6, ]
mean(szesc$wspolne >= 7)`;

const number = (raw) => {
  const value = oneCell(raw);
  return value && isAtomic(value) && rLength(value) === 1 ? Number(value.values[0]) : NaN;
};

const near = (x, y) => Math.abs(x - y) < 0.0015;

/** k = 6: in 27 of 42 comparisons (6 topics, 7 other seeds) at least 7 of 10 words come back. */
function check({ value, code }) {
  if (typedIn(code)) return { ok: false, reason: 'typed' };
  return Math.abs(number(value) - 27 / 42) < 0.005 ? { ok: true } : { ok: false, reason: 'wrong-value' };
}
check.compare = {};

export const topicChoices = {
  id: 'topic-choices',
  module: 15,
  lecture: 9,
  requires: ['topic-result'],
  title: 'Wybory badacza: k i ziarno',
  setup: SETUP,

  terms: {
    wyniki: {
      name: 'wyniki',
      say: 'gotowa tabela z RStudio: sześć modeli tych samych 133 mów, czyli trzy wartości k, każda z dwoma ziarnami. Kolumna `n`: ile mów debaty ma ten główny temat.',
    },
    numer: {
      name: 'numer tematu',
      say: 'ważny tylko w jednym modelu. Budżety to raz temat 1, raz temat 2. Dlatego porównuj słowa i mowy, a nie numery.',
    },
    male: {
      name: 'małe liczby',
      say: 'tematy z 1–4 mowami o KRS tu pomijamy. Trzy duże mają razem 57 z 61 mów. Takie same liczby to jeszcze nie dowód, że w grupach są te same mowy: to trzeba sprawdzić osobno.',
    },
    perplexity: {
      name: 'perplexity',
      say: 'jak bardzo tekst zaskakuje model; niżej znaczy lepsze dopasowanie. Na mowach odłożonych na bok, jak w wykładzie 6, mogłaby wskazać k, ale nie powie, czy tematy da się zrozumieć.',
    },
    slowa4: {
      name: 'slowa4',
      say: 'dziesięć najważniejszych słów tematu 4 z ćwiczenia {ćw:topic-result} i najbliższego mu tematu z ziarna 7, czyli tego, który ma z nim najwięcej wspólnych słów.',
    },
    powrot: {
      name: 'powrot',
      say: 'takie samo porównanie dla każdego tematu z ziarna 2026 i siedmiu innych ziaren, od 1 do 7. `wspolne`: ile słów z 10. Próg 7 to nasza umowa. To miara słów, nie mów.',
    },
    dalej: {
      name: 'co czytać dalej',
      say: 'LDA opisali Blei, Ng i Jordan (2003). Pakiet stm sprawdza też, jak tematy zależą od mówcy albo partii. Alfę wybieraj jak k: porównaj kilka wartości i opisz wybór.',
    },
  },

  scenes: [
    {
      say: '**Ziarno** to start losowania. Model k = 4, ziarno 2026: KRS jest głównie w 2 i 4.',
      terms: ['wyniki'],
      code: cross(4, 2026),
      pick: cross(4, 2026),
    },
    {
      say: 'Ziarno 7: budżety w temacie 2, a KRS dzieli się na 26 i 32 mowy, a nie 37 i 22.',
      terms: ['numer'],
      code: cross(4, 7),
      pick: cross(4, 7),
    },
    {
      say: 'Czy temat 4 wrócił? Z jego 10 słów tylko 4 ma też najbliższy temat przy ziarnie 7.',
      terms: ['slowa4'],
      code: WORDS4,
      pick: 'slowa4$ziarno_2026[wspolne]',
    },
    {
      say: 'k = 3, ziarno 2026: 52 z 61 mów o KRS w jednym temacie. Ziarno 7 dzieli węgiel: 17 i 13.',
      code: K3,
      pick: K3,
    },
    {
      say: 'Przy k = 6 KRS ma trzy duże tematy: 17, 18 i 22 mowy. Przy ziarnie 7 są tak samo duże.',
      terms: ['male'],
      code: K6,
      pick: K6,
    },
    {
      say: '**Perplexity** na tych samych mowach spada tu z każdym k, więc nie powie, które k wybrać.',
      terms: ['perplexity'],
      code: PERPLEXITY,
      pick: PERPLEXITY.split('\n').slice(9).join('\n'),
    },
    {
      say: 'Jedno porównanie to za mało. Temat 5 z k = 6: 7 wspólnych słów z ziarnem 7, 1 z ziarnem 2.',
      terms: ['powrot', 'dalej'],
      code: FIFTH,
      pick: FIFTH,
    },
  ],

  play: {
    say: 'Twoja kolej. Zmień k albo ziarno w tabeli krzyżowej.',
    code: cross(6, 7),
    chips: [
      cross(3, 7),
      'wyniki[wyniki$debata == "Oświadcz" & wyniki$k == 4, ]',
      `# budżety w każdym modelu (tematy z 10 i więcej mowami)
${BUDGETS}`,
      'powrot[powrot$k == 4 & powrot$temat == 4, ]',
    ],
  },

  task: {
    prompt: 'Umowa: temat wrócił, gdy `wspolne` to co najmniej 7. W jakiej części porównań dla k = 6 temat wrócił? Użyj tabeli `powrot`.',
    starter: '',
    check,
    solution: SOLUTION,
    hints: [
      'Najpierw tylko model k = 6: `szesc <- powrot[powrot$k == 6, ]`.',
      'Część to średnia z porównania: `mean(szesc$wspolne >= 7)`.',
    ],
    messages: {
      typed: 'Liczba ma wyjść z kodu. Policz ją z tabeli `powrot`.',
      allModels: 'To wszystkie trzy k razem. Weź tylko wiersze z k = 6.',
      wrongK: 'To model z innym k. Pytanie jest o k = 6.',
      count: 'To liczba porównań. Część to ta liczba podzielona przez wszystkie porównania dla k = 6, czyli `mean()`.',
      strict: 'Tu wypadły porównania z równo 7 słowami. „Co najmniej 7” to `>= 7`, a nie `> 7`.',
      unstable: 'To część porównań, w których temat nie wrócił. Pytanie jest o co najmniej 7 słów.',
      average: 'To średnia liczba słów. Najpierw porównaj: `szesc$wspolne >= 7`, potem weź `mean()`.',
      percent: 'To procent. Podaj część od 0 do 1, bez mnożenia przez 100.',
      inTable: 'Wynik jest w tabeli. Weź z niej jedną liczbę, tę dla k = 6.',
      general: 'Jeszcze nie to. Weź wiersze z k = 6 i policz `mean()` z porównania `wspolne >= 7`.',
    },
    success: 'Dobrze. Wraca 64%. Dla k = 4 to 75%, a dla k = 3 aż 95%.',
    note: 'To nie znaczy, że k = 3 jest najlepsze: podział mów i tak się zmienia (scena 4). Przeczytaj mowy, czy tematy mają sens.',

    nearMisses: [
      { name: 'all models', expect: 'allModels', code: 'mean(powrot$wspolne >= 7)' },
      { name: 'k = 4', expect: 'wrongK', code: 'mean(powrot$wspolne[powrot$k == 4] >= 7)' },
      { name: 'k = 3', expect: 'wrongK', code: 'mean(powrot$wspolne[powrot$k == 3] >= 7)' },
      { name: 'count', expect: 'count', code: 'sum(powrot$wspolne[powrot$k == 6] >= 7)' },
      { name: 'strict threshold', expect: 'strict', code: 'mean(powrot$wspolne[powrot$k == 6] > 7)' },
      { name: 'unstable share', expect: 'unstable', code: 'mean(powrot$wspolne[powrot$k == 6] < 7)' },
      { name: 'mean of the words', expect: 'average', code: 'mean(powrot$wspolne[powrot$k == 6])' },
      { name: 'a number typed in', expect: 'typed', code: '27 / 42' },
      { name: 'percent', expect: 'percent', code: '100 * mean(powrot$wspolne[powrot$k == 6] >= 7)' },
      { name: 'one row per k', expect: 'inTable', code: 'powrot |> group_by(k) |> summarise(wraca = mean(wspolne >= 7))' },
    ],

    diagnose({ value, code, result }) {
      if (result?.reason === 'typed') return 'typed';
      const x = number(value);
      if (hasCell(value, 27 / 42)) return 'inTable';
      if (Math.abs(x - 2700 / 42) < 0.6) return 'percent';
      if (near(x, 3 / 4)) return 'wrongK';
      if (near(x, 68 / 91)) return 'allModels';
      if (near(x, 20 / 21)) return 'wrongK';
      if (x === 27) return 'count';
      if (near(x, 17 / 42)) return 'strict';
      if (near(x, 15 / 42)) return 'unstable';
      if (near(x, 272 / 42)) return 'average';
      return 'general';
    },
  },
};

export default topicChoices;
