/**
 * Lesson: what the model returns, beta and gamma -- module 15, lecture 9 (D178, D187).
 *
 * Exercise 71 of the lecture 9 plan (72 on the site since D182). The stored real result of
 * the lab's model (variant D of the plan: 133 speeches of 2023-12-20, nouns, adjectives and
 * proper nouns after the stop list, `LDA(k = 4, method = "Gibbs")`, seed 2026, 1 000
 * iterations, burn-in 200; WSL R, topicmodels 0.2.17, scratchpad bg72b.R):
 *   - `tematy`: the 12 words with the largest beta in each topic (tidy(m, "beta"));
 *   - `mowy`: every speech's debate, its top topic and that topic's gamma
 *     (tidy(m, "gamma"), the row with the largest gamma per speech);
 *   - `mowa42`: all four gammas of KRS speech 42 (the 7th of that debate).
 *
 * Scenes: the top 8 words per topic with `slice_max()`; the coal topic, where "węgiel" is
 * only ninth under shared words; "polski" and "państwo" in the top 8 of two topics; a
 * speech as a mixture (0.46, 0.26, 0.14, 0.14); 88 of 133 speeches without a topic above
 * 0.5; the crosstab against the agenda (budgets 26 of 27 in topic 1, coal 21 of 31 in
 * topic 3, KRS 37 / 22). The silent trap, that the topic numbers are arbitrary, is the
 * note; exercise 73 shows it with another seed.
 */

import { typedIn, oneCell, hasCell } from './schema.js';
import { isAtomic, rLength } from '../core/rvalue.js';

const SETUP = `# Model podobny do laboratorium (bez progu połowy
# mów i bez par), policzony w RStudio:
# 133 mowy, rzeczowniki, przymiotniki i nazwy
# własne po stop liście, LDA, k = 4, ziarno 2026.
# beta: 12 słów z największą beta w każdym temacie
tematy <- data.frame(
  temat = rep(1:4, each = 12),
  slowo = c("ustawa", "projekt", "rok", "rozwiązanie",
            "dzień", "wynagrodzenie", "publiczny",
            "samorząd", "konstytucyjny", "kwota",
            "grudzień", "budżet", "sędzia", "sąd",
            "sądownictwo", "rada", "krajowy",
            "sprawiedliwość", "konstytucja", "sejm",
            "trybunał", "uchwała", "krs", "sprawa",
            "rząd", "polski", "pytanie", "sytuacja",
            "państwo", "komisja", "czas", "spółka",
            "węgiel", "notyfikacja", "górnictwo",
            "europejski", "prawo", "polska", "polski",
            "państwo", "uchwała", "kolejny",
            "telewizja", "wyrok", "działanie",
            "praworządność", "polak", "media"),
  beta = c(0.0683, 0.0244, 0.0178, 0.0153, 0.013,
           0.013, 0.0125, 0.0125, 0.0121, 0.0121,
           0.0112, 0.011, 0.0403, 0.0363, 0.0289,
           0.0273, 0.0241, 0.0228, 0.018, 0.017,
           0.0153, 0.0145, 0.0134, 0.013, 0.0194,
           0.0178, 0.0167, 0.0128, 0.0114, 0.0114,
           0.0111, 0.0106, 0.0103, 0.01, 0.00973,
           0.00917, 0.0358, 0.03, 0.0254, 0.0234,
           0.0202, 0.0166, 0.0149, 0.0146, 0.0136,
           0.0136, 0.0126, 0.0119))
# Każda mowa: debata, temat z największą gamma
# i ta gamma
mowy <- data.frame(
  debata = rep(c("Inne", "Węgiel", "KRS", "Budżet23",
                 "Budżet24", "Oświadcz"),
               c(4, 31, 61, 12, 15, 10)),
  temat = c(4, 4, 4, 4, 3, 3, 3, 3, 3, 3, 3, 3, 4, 4,
            4, 3, 3, 4, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3,
            2, 4, 4, 4, 4, 3, 4, 2, 4, 2, 2, 2, 2, 4,
            2, 2, 2, 2, 2, 2, 2, 4, 4, 2, 2, 2, 2, 2,
            2, 2, 2, 2, 2, 3, 2, 4, 2, 4, 4, 4, 2, 4,
            4, 4, 2, 4, 4, 2, 4, 4, 2, 4, 4, 2, 2, 2,
            2, 4, 3, 4, 4, 4, 2, 2, 2, 2, 2, 4, 1, 1,
            1, 1, 1, 1, 1, 1, 1, 2, 1, 1, 1, 1, 1, 1,
            1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 3, 3, 1,
            4, 4, 4, 3, 2, 1, 1),
  gamma = c(0.31, 0.4, 0.43, 0.32, 0.56, 0.55, 0.58,
            0.66, 0.59, 0.59, 0.55, 0.46, 0.48, 0.38,
            0.41, 0.38, 0.46, 0.32, 0.39, 0.49, 0.51,
            0.53, 0.43, 0.53, 0.47, 0.43, 0.39, 0.38,
            0.26, 0.34, 0.48, 0.41, 0.34, 0.32, 0.43,
            0.51, 0.46, 0.54, 0.73, 0.61, 0.46, 0.46,
            0.38, 0.44, 0.5, 0.51, 0.33, 0.33, 0.42,
            0.4, 0.47, 0.51, 0.38, 0.36, 0.51, 0.4,
            0.33, 0.46, 0.46, 0.42, 0.57, 0.38, 0.49,
            0.46, 0.39, 0.53, 0.32, 0.4, 0.45, 0.47,
            0.35, 0.36, 0.34, 0.44, 0.38, 0.36, 0.38,
            0.55, 0.33, 0.39, 0.36, 0.45, 0.55, 0.54,
            0.36, 0.51, 0.36, 0.49, 0.38, 0.52, 0.52,
            0.73, 0.6, 0.55, 0.4, 0.36, 0.64, 0.4,
            0.56, 0.53, 0.67, 0.57, 0.41, 0.35, 0.48,
            0.38, 0.51, 0.35, 0.72, 0.66, 0.69, 0.61,
            0.72, 0.5, 0.47, 0.29, 0.33, 0.44, 0.45,
            0.44, 0.42, 0.77, 0.48, 0.37, 0.52, 0.5,
            0.45, 0.47, 0.35, 0.57, 0.33, 0.43, 0.29))
# Po zdaniu z trzech mów z największą gamma tematu 4;
# wszystkie trzy padły w debacie o KRS
cytaty <- data.frame(
  mowa = c(78, 66, 90),
  gamma = c(0.55, 0.53, 0.52),
  zdanie = c(
    "Dokładnie demontujecie konstytucyjne państwo prawa.",
    "Nie chodzi o to, czy ktoś lubi TVP, czy nie lubi.",
    "Dzisiaj mamy zamach na media."))
# Ile mów ma główny temat poniżej połowy, gdy zmienia
# się tylko alfa. Policzone w RStudio
alfy <- data.frame(alfa = c(12.5, 0.1),
                   ponizej_polowy = c(88, 4))
# Wszystkie cztery gamma mowy 42 z debaty o KRS
mowa42 <- data.frame(temat = 1:4,
                     gamma = c(0.137, 0.264, 0.137, 0.462))`;
const TOP8 = `top8 <- tematy |>
  group_by(temat) |>
  slice_max(beta, n = 8) |>
  ungroup()`;
const SHARED = `${TOP8}
count(top8, slowo) |> filter(n > 1)`;
const BUDGET = `budzet <- mowy[mowy$debata %in%
  c("Budżet23", "Budżet24"), ]`;
const CROSS = `count(mowy, temat, debata) |>
  pivot_wider(names_from = temat, values_from = n,
              values_fill = 0)`;
const SOLUTION = `${BUDGET}
mean(budzet$temat == 1)`;

const number = (raw) => {
  const value = oneCell(raw);
  return value && isAtomic(value) && rLength(value) === 1 ? Number(value.values[0]) : NaN;
};
const near = (x, y) => Math.abs(x - y) < 1e-6;

/** Budget speeches with topic 1 on top: 26 of 27. */
function check({ value, code }) {
  if (typedIn(code)) return { ok: false, reason: 'typed' };
  return Math.abs(number(value) - 26 / 27) < 0.005 ? { ok: true } : { ok: false, reason: 'wrong-value' };
}
check.compare = {};

export const topicResult = {
  id: 'topic-result',
  module: 15,
  lecture: 9,
  requires: ['topic-gibbs'],
  title: 'Co model oddaje: beta i gamma',
  setup: SETUP,

  terms: {
    mowy: {
      name: 'mowy',
      say: 'jeden wiersz to jedna mowa: jej debata, jej główny temat, czyli ten z największą gamma, i ta jedna gamma.',
    },
    ogolne: {
      name: 'słowa ogólne',
      say: 'stoją wysoko, bo są częste w całym dniu. Patrz też na słowa, które są częste w tym temacie, a w innych rzadkie, np. „węgiel” i „górnictwo”.',
    },
    slice: {
      name: 'slice_max()',
      say: 'w każdej grupie zostawia wiersze z największą wartością: tu 8 z największą beta. W laboratorium całą tabelę wyciągnie z modelu `tidy()` z pakietu tidytext.',
    },
    skad: {
      name: 'tematy',
      say: '12 słów o największej beta z każdego tematu. Każdy temat ma też wszystkie inne słowa, z mniejszą beta, a wszystkie beta tematu sumują się do 1.',
    },
    prog: {
      name: 'próg połowy',
      say: 'zasada z ćwiczenia {ćw:topic-stop}: usuń słowa z ponad połowy mów. Usunęłaby „polski” i „państwo”, ale też „ustawa” i „prawo”, pierwsze słowa tematów 1 i 4.',
    },
    gamma: {
      name: 'gamma',
      say: 'w laboratorium wyciągnie ją z modelu `tidy()` z pakietu tidytext. W każdej mowie cztery gamma sumują się do 1.',
    },
    alfa: {
      name: 'dlaczego tak dużo',
      say: 'jeśli nie podasz alfy, topicmodels bierze 50 / k, tu 50 / 4 = 12,5. To tak, jakby każdy temat miał w każdej mowie 12,5 słowa więcej, a w krótkiej mowie to dużo. `alfy`: dwa modele.',
    },
    debaty: {
      name: 'debaty',
      say: '„Oświadcz” to oświadczenia posłów na koniec dnia, a „Inne” to 4 mowy spoza debat. Liczba w komórce to mowy, w których ten temat jest główny.',
    },
    lektura: {
      name: 'cytaty',
      say: 'zdania z trzech mów o największej gamma, wszystkich z debaty o KRS. Wybraliśmy je my. Ale 16 z 38 mów tematu 4 to inne debaty, więc sprawdź też, które do nazwy nie pasują.',
    },
  },

  scenes: [
    {
      say: '**beta** to szansa słowa w temacie. Osiem słów z największą beta opisuje temat.',
      terms: ['skad', 'slice'],
      code: `# tematy: wynik modelu k = 4 na 133 mowach,
# policzonego wcześniej w RStudio. Par nie sklejono,
# więc „krajowy” i „rada” są osobno
${TOP8}\ntop8`,
      pick: 'top8',
    },
    {
      say: 'W temacie 3 pierwsze są „rząd” i „polski”, a „węgiel” jest dopiero dziewiąty.',
      terms: ['ogolne'],
      code: 'tematy[tematy$temat == 3, ]',
      pick: 'tematy[tematy$temat == 3, ]',
    },
    {
      say: '„polski” i „państwo” są na liście dwóch tematów. Ten model nie miał progu połowy mów.',
      terms: ['prog'],
      code: SHARED,
      pick: 'count(top8, slowo) |> filter(n > 1)',
    },
    {
      say: '**gamma** to udział tematu w mowie. Mowa 42 o KRS to 0,46 tematu 4 i 0,26 tematu 2.',
      terms: ['gamma'],
      code: 'mowa42',
      pick: 'mowa42',
    },
    {
      say: 'W 88 ze 133 mów nawet główny temat ma mniej niż połowę. Przy alfa 0,1 są takie 4.',
      terms: ['mowy', 'alfa'],
      code: 'sum(mowy$gamma < 0.5)\n# to samo dla dwóch modeli, policzone w RStudio\nalfy',
      pick: 'sum(mowy$gamma < 0.5)',
    },
    {
      say: 'Budżet23 i Budżet24 są w temacie 1, węgiel głównie w 3, a KRS w 2 i 4.',
      terms: ['debaty'],
      code: CROSS,
      pick: CROSS,
    },
    {
      say: 'O czym jest temat 4 („uchwała”, „telewizja”)? Czytamy mowy: o mediach i praworządności.',
      terms: ['lektura'],
      code: 'cytaty',
      pick: 'cytaty',
    },
  ],

  play: {
    say: 'Twoja kolej. Zajrzyj do innego tematu albo innej debaty.',
    code: 'tematy[tematy$temat == 2, ]',
    chips: [
      'mowy[mowy$debata == "Oświadcz", ]',
      'count(mowy, temat)',
      '# mowy tematu 4 spoza debaty o KRS\nmowy[mowy$temat == 4 & mowy$debata != "KRS", ]',
      'tematy[tematy$temat == 4, ]',
      'ggplot(mowa42, aes(x = temat, y = gamma)) +\n  geom_col()',
      `${TOP8}\ntop8[top8$temat == 4, ]`,
    ],
  },

  task: {
    prompt: 'Weź mowy z debat „Budżet23” i „Budżet24” razem. Jaka część z nich ma temat 1 jako główny?',
    starter: '',
    check,
    solution: SOLUTION,
    hints: [
      'Mowy budżetowe: `mowy[mowy$debata %in% c("Budżet23", "Budżet24"), ]`.',
      'Część to średnia z porównania: `mean(budzet$temat == 1)`.',
    ],
    messages: {
      typed: 'Liczba ma wyjść z kodu. Policz ją z tabeli `mowy`.',
      percent: 'To procent. Podaj część od 0 do 1, bez mnożenia przez 100.',
      inTable: 'Wynik jest w tabeli. Weź z niej jedną liczbę albo policz `mean(budzet$temat == 1)`.',
      oneBudget: 'To jedna debata budżetowa. Weź obie: "Budżet23" i "Budżet24".',
      rounded: 'Zaokrąglenie jest za mocne: wyszło 1, a nie wszystkie mowy mają temat 1. Podaj wynik bez `round()`.',
      count: 'To liczba mów. Część to ta liczba podzielona przez wszystkie mowy budżetowe, czyli `mean()`.',
      reversed: 'To część tematu 1, która jest z budżetów. Pytanie idzie odwrotnie: z mów budżetowych.',
      gamma: 'To średnia gamma. Pytanie jest o główny temat: `budzet$temat == 1`.',
      recycle: '`==` porównuje na zmianę z "Budżet23" i "Budżet24". Do „czy jest na liście” służy `%in%`.',
      both: 'Żadna mowa nie jest z dwóch debat naraz. Zamiast `&` użyj `|` albo `%in%`.',
      empty: 'Nic nie wybrano. Sprawdź pisownię debat: „Budżet23” i „Budżet24”, z „ż”.',
      general: 'Jeszcze nie to. Zapisz mowy obu budżetów jako `budzet`, potem policz `mean(budzet$temat == 1)`.',
    },
    success: 'Dobrze. 26 z 27 mów budżetowych ma główny temat 1.',
    note: 'Temat to słowa, a nie punkt obrad: debata o KRS ma dwa główne tematy, a dwie budżetowe mają wspólny jeden.',

    nearMisses: [
      { name: 'one budget', expect: 'oneBudget', code: 'b <- mowy[mowy$debata == "Budżet24", ]\nmean(b$temat == 1)' },
      { name: 'both debates at once', expect: 'both', code: 'b <- mowy[mowy$debata == "Budżet23" & mowy$debata == "Budżet24", ]\nmean(b$temat == 1)' },
      { name: 'rounded to 1', expect: 'rounded', code: `${BUDGET}\nround(mean(budzet$temat == 1), 1)` },
      { name: 'count', expect: 'count', code: `${BUDGET}\nsum(budzet$temat == 1)` },
      { name: 'reversed', expect: 'reversed', code: 't1 <- mowy[mowy$temat == 1, ]\nmean(t1$debata %in% c("Budżet23", "Budżet24"))' },
      { name: '== with two values', expect: 'recycle', code: 'b <- mowy[mowy$debata == c("Budżet23", "Budżet24"), ]\nmean(b$temat == 1)' },
      { name: 'mean of gamma', expect: 'gamma', code: `${BUDGET}\nmean(budzet$gamma)` },
      { name: 'percent', expect: 'percent', code: `${BUDGET}\n100 * mean(budzet$temat == 1)` },
      { name: 'the share left in a table', expect: 'inTable', code: `${BUDGET}\ncount(budzet, temat) |> mutate(udzial = n / sum(n))` },
      { name: 'a number typed in', expect: 'typed', code: '26 / 27' },
    ],

    diagnose({ value, code, result }) {
      if (result?.reason === 'typed') return 'typed';
      const x = number(value);
      if (/debata\s*==\s*c\s*\(/.test(code)) return 'recycle';
      if (/\$gamma/.test(code) && !/\$temat/.test(code)) return 'gamma';
      if (hasCell(value, 26 / 27)) return 'inTable';
      if (Math.abs(x - 2600 / 27) < 0.6) return 'percent';
      if (near(x, 1) && /round\s*\(/.test(code) && /Budżet23/.test(code) && /Budżet24/.test(code)) return 'rounded';
      if (near(x, 1) || near(x, 11 / 12)) return 'oneBudget';
      if (x === 26) return 'count';
      if (Number.isNaN(x) && /Budżet23.*&.*Budżet24|Budżet24.*&.*Budżet23/s.test(code)) return 'both';
      if (Number.isNaN(x) && value && isAtomic(value) && rLength(value) === 1) return 'empty';
      if (near(x, 26 / 29)) return 'reversed';
      return 'general';
    },
  },
};

export default topicResult;
