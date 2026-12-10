/**
 * Lesson: parts of speech as a filter -- module 15, lecture 9 (D178, D184).
 *
 * Exercise 68 of the lecture 9 plan (69 on the site since D182). After the stop list a
 * topic model on lemmas still finds a topic of speaking (variant C of the plan: "chcieć
 * mówić powiedzieć prawo czas mieć dziękować", 27 of the 61 KRS speeches). Verbs say how
 * someone speaks, not what about; keeping nouns and adjectives (udpipe's `upos`, known from
 * the udpipe exercise of lecture 8) removes the topic (variant D).
 *
 * The silent trap: a filter of NOUN and ADJ also drops PROPN, the proper nouns, and with
 * them the people and institutions the debates are about ("Bodnar", "krs", "pis", "tvp").
 * The plan's variant D, and lab 6, keep NOUN, ADJ and PROPN.
 *
 * The sentence is Sebastian Kaleta's of the KRS debate, the one whose real udpipe output is
 * stored (src/core/builtins/udpipe-data.js): 13 rows, 2 of them punctuation; NOUN and ADJ
 * keep 6, with PROPN 7. Whole-day figures from WSL R on the 133 speeches of 2023-12-20,
 * after stopwords-iso, the forms of address and numbers (scratchpad pos69.R): 21 856
 * tokens; NOUN 10 862, ADJ 4 097, VERB 4 089, PROPN 1 012, ADV 798, the rest 998; NOUN and
 * ADJ keep 14 959 tokens, with PROPN 15 971 (3 091 lemmas, the table of exercise 67).
 */

import { typedIn, oneCell, callsFunction } from './schema.js';
import { isAtomic, rLength } from '../core/rvalue.js';

const TEXT2 = `tekst2 <- paste(
  "Pan minister Bodnar chce anarchii w polskich",
  "sądach, a nie praworządności.")`;

const SETUP = `# Zdanie z debaty o KRS, Sejm, 20 grudnia 2023
${TEXT2}
# Cały dzień po stop liście: ile słów jest
# każdą częścią mowy. Policzone w RStudio
czesci <- data.frame(
  upos = c("NOUN", "ADJ", "VERB", "PROPN", "ADV",
           "inne"),
  n = c(10862, 4097, 4089, 1012, 798, 998))
# Najczęstsze nazwy własne (PROPN) tego dnia
wlasne <- data.frame(
  lemat = c("polska", "krs", "polak", "pis",
            "neo-krs", "tvp"),
  n = c(124, 87, 62, 54, 27, 25))`;

const TOPIC_C = `# Słowa jednego z czterech tematów: lematy
# po stop liście, wszystkie części mowy
temat <- c("chcieć", "mówić", "powiedzieć",
           "prawo", "czas", "mieć", "dziękować")
temat`;
const ANN = `ann <- udpipe(tekst2, "polish-pdb")
ann <- ann[, c("token", "lemma", "upos")]`;
const KEEP2 = 'ann[ann$upos %in% c("NOUN", "ADJ"), ]';
const KEEP3 = 'ann[ann$upos %in% c("NOUN", "ADJ", "PROPN"), ]';
const DAY = `trzy <- czesci$upos %in% c("NOUN", "ADJ", "PROPN")
sum(czesci$n[trzy])`;

const SOLUTION = `${ANN}
nrow(${KEEP3})`;

const number = (raw) => {
  const value = oneCell(raw);
  return value && isAtomic(value) && rLength(value) === 1 ? Number(value.values[0]) : NaN;
};

/** Nouns, adjectives and proper nouns of the sentence: 7 tokens. */
function check({ value, code }) {
  if (typedIn(code) || !callsFunction(code, 'udpipe')) return { ok: false, reason: 'typed' };
  return number(value) === 7 ? { ok: true } : { ok: false, reason: 'wrong-value' };
}
check.compare = {};

export const topicPos = {
  id: 'topic-pos',
  module: 15,
  lecture: 9,
  requires: ['topic-stop'],
  title: 'Części mowy',
  setup: SETUP,

  scenes: [
    {
      say: 'Po stopwords-iso model znalazł temat mówienia: „chcieć”, „mówić”. Wziął 27 z 61 mów o KRS.',
      code: TOPIC_C,
      pick: 'temat',
    },
    {
      say: 'Kolumna `upos` z udpipe to część mowy: NOUN rzeczownik, ADJ przymiotnik, VERB czasownik.',
      code: `${TEXT2}\n${ANN}\nann`,
      pick: 'ann',
    },
    {
      say: '`%in%` zostawia rzeczowniki i przymiotniki: 6 z 13 wierszy. „chce” wypada, „Pan” zostaje.',
      code: `${ANN}\n${KEEP2}`,
      pick: 'ann$upos %in% c("NOUN", "ADJ")',
    },
    {
      say: 'Wypadł też „Bodnar”, nazwa własna (PROPN). A zdanie jest właśnie o nim.',
      code: `${ANN}\n${KEEP3}`,
      pick: 'c("NOUN", "ADJ", "PROPN")',
    },
    {
      say: 'W całym dniu nazwy własne to „polska”, „krs”, „pis”. Bez PROPN wypadłyby z tematów.',
      code: 'wlasne',
      pick: 'wlasne',
    },
    {
      say: 'Z 21856 słów dnia trzy części mowy zostawiają 15971. Tematu mówienia w modelu już nie ma.',
      code: DAY,
      pick: 'sum(czesci$n[trzy])',
    },
  ],

  play: {
    say: 'Twoja kolej. Zmień listę części mowy i zobacz, co zostaje.',
    code: `${ANN}\n${KEEP2}`,
    chips: [
      `${ANN}\nann[ann$upos == "VERB", ]`,
      `${ANN}\ntable(ann$upos)`,
      'czesci[czesci$upos %in% c("NOUN", "ADJ"), ]',
    ],
  },

  task: {
    prompt: 'Ile słów zdania `tekst2` zostaje, gdy zatrzymasz rzeczowniki, przymiotniki i nazwy własne?',
    starter: '',
    check,
    solution: SOLUTION,
    hints: [
      'Najpierw `udpipe(tekst2, "polish-pdb")`, potem kolumna `upos`.',
      'Wiersze: `ann[ann$upos %in% c("NOUN", "ADJ", "PROPN"), ]`, a ich liczba to `nrow()`.',
    ],
    messages: {
      typed: 'Liczba ma wyjść z kodu. Zacznij od `udpipe(tekst2, "polish-pdb")`.',
      noAdj: 'Brakuje przymiotnika „polskich”. Lista ma mieć "NOUN", "ADJ" i "PROPN".',
      noPropn: 'Brakuje „Bodnar”. Nazwy własne to "PROPN": dopisz je do listy.',
      noFilter: 'To wszystkie wiersze zdania. Zostaw tylko "NOUN", "ADJ" i "PROPN" przez `%in%`.',
      noPunct: 'To zdanie bez interpunkcji. Zostaw tylko "NOUN", "ADJ" i "PROPN".',
      recycle: '`==` porównuje po kolei z kolejnymi wartościami listy. Do sprawdzenia „czy jest na liście” służy `%in%`.',
      general: 'Jeszcze nie to. Filtruj `ann$upos %in% c("NOUN", "ADJ", "PROPN")` i policz wiersze.',
    },
    success: 'Dobrze. Zostaje 7 słów, a wśród nich „Bodnar”.',
    note: 'W laboratorium: lematy, pary słów treściowych, stop lista, ten filtr, tabela, LDA.',

    nearMisses: [
      { name: 'no proper nouns', expect: 'noPropn', code: `${ANN}\nnrow(${KEEP2})` },
      { name: 'no filter', expect: 'noFilter', code: `${ANN}\nnrow(ann)` },
      { name: 'only punctuation dropped', expect: 'noPunct', code: `${ANN}\nnrow(ann[ann$upos != "PUNCT", ])` },
      { name: 'no adjectives', expect: 'noAdj', code: 'ann <- udpipe(tekst2, "polish-pdb")\nsum(ann$upos %in% c("NOUN", "PROPN"))' },
      { name: 'a number typed in', expect: 'typed', code: '7' },
    ],

    diagnose({ value, code, result }) {
      if (result?.reason === 'typed') return 'typed';
      if (/upos\s*==\s*c\s*\(/.test(code)) return 'recycle';
      const x = number(value);
      if (x === 6 && /PROPN/.test(code)) return 'noAdj';
      if (x === 6) return 'noPropn';
      if (x === 13) return 'noFilter';
      if (x === 11) return 'noPunct';
      return 'general';
    },
  },
};

export default topicPos;
