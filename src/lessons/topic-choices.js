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
  perplexity = c(703, 627, 541, 484, 464, 443, 407))`;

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
# m <- LDA(dtm, k = 4, method = "Gibbs",
#          control = list(seed = 2026, alpha = 12.5,
#                         iter = 1000, burnin = 200))
# perplexity: jak bardzo model jest zaskoczony
# tekstem; tu policzona metodą VEM, na tych mowach
ggplot(perpl, aes(x = k, y = perplexity)) +
  geom_line() + geom_point()`;
const KRS = `krs <- wyniki[wyniki$debata == "KRS" &
  wyniki$k == 6 & wyniki$ziarno == 2026, ]`;
const SOLUTION = `${KRS}
sum(krs$n >= 5)`;

const number = (raw) => {
  const value = oneCell(raw);
  return value && isAtomic(value) && rLength(value) === 1 ? Number(value.values[0]) : NaN;
};

/** Topics of k = 6, seed 2026, with at least 5 KRS speeches: 3. */
function check({ value, code }) {
  if (typedIn(code)) return { ok: false, reason: 'typed' };
  if (number(value) !== 3) return { ok: false, reason: 'wrong-value' };
  // Seed 7 at k = 6 also gives 3 topics (17, 18, 22): the code must pick seed 2026.
  return /2026|!=\s*7\b/.test(code) ? { ok: true } : { ok: false, reason: 'seed' };
}
check.compare = {};

export const topicChoices = {
  id: 'topic-choices',
  module: 15,
  lecture: 9,
  requires: ['topic-result'],
  title: 'Wybory badacza: k i ziarno',
  setup: SETUP,

  scenes: [
    {
      say: 'Ziarno to start losowania (`set.seed()`). Model k = 4, ziarno 2026: KRS w tematach 2 i 4.',
      code: cross(4, 2026),
      pick: cross(4, 2026),
    },
    {
      say: 'Ziarno 7: budżety w temacie 2, KRS 26 i 32, nie 37 i 22. Zmienił się numer i podział.',
      code: cross(4, 7),
      pick: cross(4, 7),
    },
    {
      say: 'Przy k = 3 i ziarnie 2026 KRS ma 52 z 61 mów. Przy ziarnie 7 węgiel dzieli się: 17 i 13.',
      code: K3,
      pick: K3,
    },
    {
      say: 'Przy k = 6 KRS rozpada się na trzy tematy: 17, 18 i 22 mowy. Przy ziarnie 7 tak samo.',
      code: K6,
      pick: K6,
    },
    {
      say: 'Oba budżety w każdym z sześciu modeli trafiają do jednego tematu.',
      code: BUDGETS,
      pick: 'budzety',
    },
    {
      say: 'Perplexity na tych samych mowach (niżej = lepiej) spada z każdym k. Nie wskaże k.',
      code: PERPLEXITY,
      pick: PERPLEXITY.split('\n').slice(6).join('\n'),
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
    prompt: 'W ilu tematach modelu k = 6, ziarno 2026, jest co najmniej 5 mów o KRS?',
    starter: '',
    check,
    solution: SOLUTION,
    hints: [
      'Wiersze KRS tego modelu: `wyniki$debata == "KRS" & wyniki$k == 6 & wyniki$ziarno == 2026`.',
      'Potem policz tematy z co najmniej 5 mowami: `sum(krs$n >= 5)`.',
    ],
    messages: {
      typed: 'Liczba ma wyjść z kodu. Policz ją z tabeli `wyniki`.',
      noFilter: 'To wszystkie tematy z mowami o KRS, także ten z czterema. Zostaw te z co najmniej 5.',
      bothSeeds: 'To dwa modele naraz. Weź tylko ziarno 2026.',
      seed: 'Przy ziarnie 7 też wychodzi 3, ale pytanie jest o ziarno 2026. Dodaj ten warunek do kodu.',
      wrongK: 'To model z innym k. Pytanie jest o k = 6, ziarno 2026.',
      general: 'Jeszcze nie to. Zapisz wiersze KRS modelu k = 6, ziarno 2026, jako `krs` i policz `sum(krs$n >= 5)`.',
    },
    success: 'Dobrze. Przy k = 6 KRS jest w trzech tematach.',
    note: 'Temat nazywa badacz po lekturze. W laboratorium 4 zbudujesz taki model sam, na tych samych wypowiedziach.',

    nearMisses: [
      { name: 'no threshold', expect: 'noFilter', code: `${KRS}\nnrow(krs)` },
      { name: 'both seeds', expect: 'bothSeeds', code: 'krs <- wyniki[wyniki$debata == "KRS" & wyniki$k == 6, ]\nsum(krs$n >= 5)' },
      { name: 'k = 4', expect: 'wrongK', code: 'krs <- wyniki[wyniki$debata == "KRS" & wyniki$k == 4 & wyniki$ziarno == 2026, ]\nsum(krs$n >= 5)' },
      { name: 'seed 7', expect: 'seed', code: 'krs <- wyniki[wyniki$debata == "KRS" & wyniki$k == 6 & wyniki$ziarno == 7, ]\nsum(krs$n >= 5)' },
      { name: 'a number typed in', expect: 'typed', code: '3' },
    ],

    diagnose({ value, code, result }) {
      if (result?.reason === 'typed') return 'typed';
      if (result?.reason === 'seed') return 'seed';
      const x = number(value);
      if (x === 4) return 'noFilter';
      if (x === 6) return 'bothSeeds';
      if (x === 2) return 'wrongK';
      return 'general';
    },
  },
};

export default topicChoices;
