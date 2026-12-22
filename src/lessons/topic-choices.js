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

import { typedIn, oneCell } from './schema.js';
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
# Każdy temat z ziarna 2026 i najbardziej podobny
# temat z ziarna 7. wspolne: ile wspólnych słów
# mają ich dziesiątki słów o największej beta
powrot <- data.frame(
  k = rep(c(3, 4, 6), c(3, 4, 6)),
  temat = c(1:3, 1:4, 1:6),
  wspolne = c(8, 6, 10, 8, 8, 9, 4, 8, 6, 8, 7, 7, 7))`;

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
# 200 przebiegów na rozgrzewkę i 1000 dalszych
# m <- LDA(dtm, k = 4, method = "Gibbs",
#          control = list(seed = 2026, alpha = 12.5,
#                         iter = 1000, burnin = 200))
# perplexity: jak bardzo model jest zaskoczony
# tekstem; tu z modeli liczonych inną metodą (VEM)
ggplot(perpl, aes(x = k, y = perplexity)) +
  geom_line() + geom_point()`;
const STABLE = `powrot |>
  group_by(k) |>
  summarise(najslabszy = min(wspolne),
            srednio = round(mean(wspolne), 1))`;
const SOLUTION = `szesc <- powrot[powrot$k == 6, ]
mean(szesc$wspolne >= 7)`;

const number = (raw) => {
  const value = oneCell(raw);
  return value && isAtomic(value) && rLength(value) === 1 ? Number(value.values[0]) : NaN;
};

const near = (x, y) => Math.abs(x - y) < 0.005;

/** The share of the topics of k = 6 that keep at least 7 of their 10 words: 5 of 6. */
function check({ value, code }) {
  if (typedIn(code)) return { ok: false, reason: 'typed' };
  return near(number(value), 5 / 6) ? { ok: true } : { ok: false, reason: 'wrong-value' };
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
      say: 'sześć gotowych modeli tych samych 133 mów. Trenażer nie liczy LDA, więc zrobiliśmy je w RStudio. Kolumna `n`: ile mów debaty ma ten temat na pierwszym miejscu.',
    },
    numer: {
      name: 'numer tematu',
      say: 'działa tylko w jednym modelu. W innym ten sam temat może mieć inny numer, więc porównuj słowa i mowy, a nie numery.',
    },
    male: {
      name: 'małe liczby',
      say: 'w tabeli są też tematy z 1–4 mowami o KRS, które tu pomijamy. Trzy duże tematy to razem 57 mów, a 51 z nich to przy obu ziarnach te same mowy w tych samych grupach.',
    },
    perplexity: {
      name: 'perplexity',
      say: 'jak bardzo tekst zaskakuje model; niżej znaczy lepsze dopasowanie. Na mowach odłożonych na bok, jak w wykładzie 6, mogłaby wskazać k, ale nie powie, czy tematy da się zrozumieć.',
    },
    wspolne: {
      name: 'wspolne',
      say: 'ile z 10 najważniejszych słów tematu (ziarno 2026) ma też najbardziej podobny temat przy ziarnie 7. Przy k = 4 najsłabszy jest temat 4 z ćwiczenia {ćw:topic-result}.',
    },
    dalej: {
      name: 'co czytać dalej',
      say: 'LDA opisali Blei, Ng i Jordan (2003). Pakiet stm sprawdza też, jak tematy zależą od mówcy albo partii.',
    },
  },

  scenes: [
    {
      say: '**Ziarno** to start losowania. Model k = 4, ziarno 2026: KRS jest w tematach 2 i 4.',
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
      say: 'W każdym z sześciu modeli większość mów z obu budżetów ma ten sam temat.',
      code: BUDGETS,
      pick: 'budzety',
    },
    {
      say: '**Perplexity** na tych samych mowach spada tu z każdym k, więc nie powie, które k wybrać.',
      terms: ['perplexity'],
      code: PERPLEXITY,
      pick: PERPLEXITY.split('\n').slice(7).join('\n'),
    },
    {
      say: 'Jak wybrać k? Dobre tematy **wracają** przy innym ziarnie. Przy k = 4 jeden wraca słabo.',
      terms: ['wspolne', 'dalej'],
      code: STABLE,
      pick: STABLE,
    },
  ],

  play: {
    say: 'Twoja kolej. Zmień k albo ziarno w tabeli krzyżowej.',
    code: cross(6, 7),
    chips: [
      cross(3, 7),
      'wyniki[wyniki$debata == "Oświadcz" & wyniki$k == 4, ]',
      'count(wyniki, k, ziarno)',
    ],
  },

  task: {
    prompt: 'Temat jest stabilny, gdy wraca co najmniej 7 z 10 jego słów. Jaka część tematów modelu k = 6 jest stabilna? Użyj `powrot`.',
    starter: '',
    check,
    solution: SOLUTION,
    hints: [
      'Najpierw tylko model k = 6: `szesc <- powrot[powrot$k == 6, ]`.',
      'Część to średnia z porównania: `mean(szesc$wspolne >= 7)`.',
    ],
    messages: {
      typed: 'Liczba ma wyjść z kodu. Policz ją z tabeli `powrot`.',
      allModels: 'To tematy wszystkich trzech modeli razem. Weź tylko k = 6.',
      wrongK: 'To model z innym k. Pytanie jest o k = 6.',
      count: 'To liczba stabilnych tematów. Część to ta liczba podzielona przez 6, czyli `mean()`.',
      strict: 'Tu wypadły tematy z równo 7 słowami. „Co najmniej 7” to `>= 7`, a nie `> 7`.',
      unstable: 'To część tematów niestabilnych. Pytanie jest o te, które mają co najmniej 7 słów.',
      average: 'To średnia liczba słów. Najpierw porównaj: `szesc$wspolne >= 7`, potem weź `mean()`.',
      general: 'Jeszcze nie to. Weź wiersze z k = 6 i policz `mean()` z porównania `wspolne >= 7`.',
    },
    success: 'Dobrze. 5 z 6 tematów wraca, a przy k = 4 tylko 3 z 4.',
    note: 'Stabilność to jedno kryterium. Drugie: czy po lekturze mów umiesz nazwać każdy temat. O k decyduje badacz.',

    nearMisses: [
      { name: 'all models', expect: 'allModels', code: 'mean(powrot$wspolne >= 7)' },
      { name: 'k = 4', expect: 'wrongK', code: 'mean(powrot$wspolne[powrot$k == 4] >= 7)' },
      { name: 'k = 3', expect: 'wrongK', code: 'mean(powrot$wspolne[powrot$k == 3] >= 7)' },
      { name: 'count', expect: 'count', code: 'sum(powrot$wspolne[powrot$k == 6] >= 7)' },
      { name: 'strict threshold', expect: 'strict', code: 'mean(powrot$wspolne[powrot$k == 6] > 7)' },
      { name: 'unstable share', expect: 'unstable', code: 'mean(powrot$wspolne[powrot$k == 6] < 7)' },
      { name: 'mean of the words', expect: 'average', code: 'mean(powrot$wspolne[powrot$k == 6])' },
      { name: 'a number typed in', expect: 'typed', code: '5 / 6' },
    ],

    diagnose({ value, code, result }) {
      if (result?.reason === 'typed') return 'typed';
      const x = number(value);
      if (near(x, 10 / 13)) return 'allModels';
      if (near(x, 3 / 4) || near(x, 2 / 3)) return 'wrongK';
      if (x === 5) return 'count';
      if (near(x, 2 / 6)) return 'strict';
      if (near(x, 1 / 6)) return 'unstable';
      if (near(x, 43 / 6)) return 'average';
      return 'general';
    },
  },
};

export default topicChoices;
