/**
 * Lesson: who is positive here? -- module 14, lecture 8 (D159, D162).
 *
 * One idea: look at the words behind a score before trusting it. A Sejm speech opens with
 * a form of address ("Szanowny Panie Marszałku! Wysoka Izbo!"), and the lexicon marks
 * "szanowny" and "pani" as positive. So a speech about "8 lat nierządów, 8 lat
 * niesprawiedliwości" scores 0; without the forms of address it scores -2. On the whole
 * sitting day 340 of the 1 817 positive hits are these two words, and the balance per 100
 * words falls from 2.1 to 1.3.
 *
 * Both openings are verbatim from the Sejm transcript of 2023-12-20 (Katarzyna Ueberhan and
 * Mateusz Bochenek, first reading of the KRS resolution). Lemmas are udpipe's, lowered;
 * udpipe itself lemmatises the vocative "panie" as "pani". Polarities are plWordNet-emo's
 * by the sense-aware rule of D172: pani 2 positive annotations of 4, szanowny 2 of 2, zasada
 * and praworządność positive, nierząd 2 negative of 2, niesprawiedliwość 6 of 6; "wysoki"
 * (9 positive of 19) is mostly neutral and has no sign. Every polar lemma of both openings
 * is in the slice. Whole-day counts from WSL (scratchpad recalc.R): 40 899 tokens, 1 817
 * positive, 942 negative hits.
 *
 * The forms of address are the ten lemmas of the whole-day pipeline (D175), "izbo" among
 * them: udpipe lemmatises the vocative "Izbo" as "izbo" 96 times on that day and as "izba"
 * only 26 times. Only "pani" and "szanowny" carry a sign.
 *
 * D177: not every "pan" is an address. On the day udpipe tags 641 "pan" and "pani", and only
 * 216 of them are vocative (74 "panie", 142 "pani"); the rest name a person ("pan minister
 * chce", nominative 298). The filter by lemma drops both, and that is right here: neither
 * carries tone, the plus of "pani" comes from plWordNet's senses (a lady, a teacher). Counting
 * politeness itself would need the case, `feats` has it ("Case=Voc").
 *
 * D197: the shift is `lag()` on the bare column (as `lead()` in exercise 70), not the base
 * idiom `c(NA, x[-n])`; the negation scene points at the "nie" in column `przed`.
 * D198: the negation part starts from the problem (the lexicon scores "praworządność" +1
 * in "a nie praworządności"), then `lag()` as the way to see the word before, then the
 * joined row with "nie" next to the plus.
 */

import { typedIn, oneCell } from './schema.js';
import { isAtomic, rLength } from '../core/rvalue.js';

const SETUP = `# Początek mowy, Sejm, 20 grudnia 2023:
# „Szanowny Panie Marszałku! Wysoka Izbo! 8 lat,
# 8 lat nierządów, 8 lat łamania prawa,
# 8 lat niesprawiedliwości.”
mowa <- data.frame(
  slowo = c("szanowny", "panie", "marszałku",
            "wysoka", "izbo", "8", "lat", "8", "lat",
            "nierządów", "8", "lat", "łamania",
            "prawa", "8", "lat", "niesprawiedliwości"),
  lemat = c("szanowny", "pani", "marszałek",
            "wysoki", "izbo", "8", "rok", "8", "rok",
            "nierząd", "8", "rok", "łamać",
            "prawo", "8", "rok", "niesprawiedliwość"))
# Początek innej mowy z tej samej debaty:
# „Bardzo dziękuję. Panie Marszałku! Panie Ministrze
# stojący na czele przywracania podstawowych zasad
# demokratycznego państwa prawa!”
mowa2 <- data.frame(
  slowo = c("bardzo", "dziękuję", "panie", "marszałku",
            "panie", "ministrze", "stojący", "na",
            "czele", "przywracania", "podstawowych",
            "zasad", "demokratycznego", "państwa",
            "prawa"),
  lemat = c("bardzo", "dziękować", "pani", "marszałek",
            "pani", "minister", "stać", "na", "czoło",
            "przywracać", "podstawowy", "zasada",
            "demokratyczny", "państwo", "prawo"))
# Wycinek słownika wydźwięku plWordNet (CC BY 4.0)
slownik <- data.frame(
  lemat = c("pani", "szanowny", "zasada", "dobry",
            "nierząd", "niesprawiedliwość", "totalny",
            "chaos", "zły", "praworządność"),
  wydzwiek = c(1, 1, 1, 1, -1, -1, -1, -1, -1, 1))
# Zdanie z tej samej debaty: „Pan minister Bodnar
# chce anarchii w polskich sądach, a nie
# praworządności.”
przeczenie <- data.frame(
  slowo = c("pan", "minister", "bodnar", "chce",
            "anarchii", "w", "polskich", "sądach", "a",
            "nie", "praworządności"),
  lemat = c("pan", "minister", "bodnar", "chcieć",
            "anarchia", "w", "polski", "sąd", "a", "nie",
            "praworządność"))
# Zwroty do sali. udpipe robi z „Izbo” lemat „izbo”,
# więc na liście są obie formy
adres <- c("pani", "pan", "wysoki", "szanowny",
           "poseł", "marszałek", "izba", "izbo",
           "minister", "premier")
# Cały dzień Sejmu: plusy, minusy, plusy ze zwrotów.
# Policzone w RStudio na 133 mowach tym samym
# potokiem: lematy z udpipe, potem inner_join()
# ze słownikiem plWordNet. Słowa to tokeny udpipe
# bez interpunkcji, razem z liczbami
caly <- data.frame(slowa = 40899, plus = 1817,
                   minus = 942, z_adresu = 340)`;

const JOIN = 'oceny <- inner_join(mowa, slownik, by = "lemat")';
const DROP = 'bez <- oceny[!oceny$lemat %in% adres, ]';
const DAY = `bilans <- c(
  wszystko = caly$plus - caly$minus,
  bez_adresu = caly$plus - caly$z_adresu - caly$minus)
round(100 * bilans / caly$slowa, 1)`;
const SOLUTION = `oceny <- inner_join(mowa2, slownik, by = "lemat")
bez <- oceny[!oceny$lemat %in% adres, ]
sum(bez$wydzwiek)`;

const number = (raw) => {
  const value = oneCell(raw);
  return value && isAtomic(value) && rLength(value) === 1 ? Number(value.values[0]) : NaN;
};
// `!= adres` compares word by word and recycles the shorter vector, so its result is luck.
const recycled = (code) => /(!=|==)\s*adres\b/.test(String(code || ''));

/** The second opening without the forms of address: only "zasada" is left, +1. */
function check({ value, code }) {
  if (typedIn(code)) return { ok: false, reason: 'typed' };
  if (recycled(code)) return { ok: false, reason: 'recycle' };
  return number(value) === 1 ? { ok: true } : { ok: false, reason: 'wrong-value' };
}
check.compare = {};

export const sentAddress = {
  id: 'sent-address',
  module: 14,
  lecture: 8,
  requires: ['sent-lemma'],
  title: 'Kto tu jest pozytywny?',
  setup: SETUP,

  scenes: [
    {
      say: 'Mowa o „nierządach” i „niesprawiedliwości”. A suma ocen słownika wychodzi na **0**.',
      code: `${JOIN}\nsum(oceny$wydzwiek)`,
      pick: 'sum(oceny$wydzwiek)',
      tap: 'oceny$wydzwiek',
    },
    {
      say: 'Plus dają „szanowny” i „panie”. To nie ocena, tylko powitanie sali.',
      code: `${JOIN}\noceny[oceny$wydzwiek > 0, ]`,
      pick: 'oceny[oceny$wydzwiek > 0, ]',
      tap: 'oceny$wydzwiek > 0',
    },
    {
      say: 'Zwroty do sali odkładamy na bok. Bez nich zostaje **−2**, a mowa jest krytyczna.',
      code: `adres <- c("pani", "pan", "wysoki", "szanowny",\n           "poseł", "marszałek", "izba", "izbo",\n           "minister", "premier")\n${JOIN}\n${DROP}\nsum(bez$wydzwiek)`,
      pick: 'sum(bez$wydzwiek)',
      tap: '!oceny$lemat %in% adres',
    },
    {
      say: 'Bilans to plusy minus minusy na 100 słów. Bez **340** plusów od powitań spada z 2,1 do 1,3.',
      code: DAY,
      pick: 'round(100 * bilans / caly$slowa, 1)',
      tap: 'caly$plus - caly$z_adresu - caly$minus',
    },
    {
      say: 'Zdanie mówi „a nie praworządności”, a słownik daje plus. Każde słowo ocenia osobno.',
      code: 'inner_join(przeczenie, slownik, by = "lemat")',
      pick: 'inner_join(przeczenie, slownik, by = "lemat")',
    },
    {
      say: 'Żeby zobaczyć „nie”, słowo potrzebuje sąsiada. `lag()` stawia obok słowo sprzed niego.',
      code: `przeczenie <- mutate(przeczenie, przed = lag(lemat))
print(przeczenie)`,
      pick: 'print(przeczenie)',
      show: { shift: { from: 'lemat', to: 'przed', words: ['praworządność', 'bodnar'] } },
      tap: 'lag(lemat)',
    },
    {
      say: 'Teraz przy plusie za „praworządność” widać „nie”. Taki plus trzeba odwrócić.',
      code: `przeczenie <- mutate(przeczenie, przed = lag(lemat))
inner_join(przeczenie, slownik, by = "lemat")`,
      pick: 'inner_join(przeczenie, slownik, by = "lemat")',
      tap: 'lag(lemat)',
    },
  ],

  play: {
    say: 'Twoja kolej. Dopisz słowo do listy `adres`. Sprawdź też, jaki lemat dostało „panie”.',
    keep: JOIN,
    code: `${DROP}\nsum(bez$wydzwiek)`,
    chips: [
      'oceny[oceny$lemat %in% adres, ]',
      'mowa[mowa$slowo == "panie", ]',
      'caly$z_adresu / caly$plus',
      'inner_join(mowa2, slownik, by = "lemat")',
    ],
  },

  task: {
    prompt: 'Policz sumę ocen początku drugiej mowy, `mowa2`, bez zwrotów do sali z wektora `adres`.',
    starter: '',
    check,
    solution: SOLUTION,
    hints: [
      'Połącz `mowa2` ze `slownik` przez `inner_join()` po `lemat`.',
      'Zostaw wiersze, których lemat nie jest w `adres`: `!oceny$lemat %in% adres`, potem `sum()`.',
    ],
    messages: {
      typed: 'Liczba ma wyjść z kodu. Połącz tabele, odrzuć zwroty do sali i zsumuj.',
      recycle: '`!= adres` porównuje słowa po kolei i powtarza krótszy wektor, więc wynik wyszedł przypadkiem. Użyj `%in% adres`.',
      address: 'Wyszło 3, czyli ze zwrotami do sali. Odrzuć wiersze, których lemat jest w `adres`.',
      only: 'To suma samych zwrotów do sali. Potrzebna jest reszta: `!oceny$lemat %in% adres`.',
      first: 'To wynik pierwszej mowy, `mowa`. Zadanie jest o `mowa2`.',
      general: 'Jeszcze nie to. Połącz `mowa2` ze słownikiem, odrzuć `adres` i zsumuj `wydzwiek`.',
    },
    success: 'Dobrze. Bez powitań zostaje 1: plus za „zasady”.',
    note: 'Zanim uwierzysz w wynik, zobacz słowa, które go dały, i to, co stoi przed nimi, jak „nie”.',

    nearMisses: [
      { name: 'with the forms of address', expect: 'address', code: 'oceny <- inner_join(mowa2, slownik, by = "lemat")\nsum(oceny$wydzwiek)' },
      { name: 'only the forms of address', expect: 'only', code: 'oceny <- inner_join(mowa2, slownik, by = "lemat")\nsum(oceny$wydzwiek[oceny$lemat %in% adres])' },
      { name: 'the first speech', expect: 'first', code: `${JOIN}\n${DROP}\nsum(bez$wydzwiek)` },
      { name: '!= instead of %in%', expect: 'recycle', code: 'oceny <- inner_join(mowa2, slownik, by = "lemat")\nbez <- oceny[oceny$lemat != adres, ]\nsum(bez$wydzwiek)' },
      { name: 'a one-cell table', expect: 'address', code: 'mowa2 |> inner_join(slownik, by = "lemat") |> summarise(s = sum(wydzwiek))' },
      { name: 'a number typed in', expect: 'typed', code: '1' },
    ],

    diagnose({ value, code, result }) {
      if (result?.reason === 'typed' && typedIn(code)) return 'typed';
      if (result?.reason === 'recycle') return 'recycle';
      const x = number(value);
      if (x === 3) return /mowa2/.test(String(code || '')) ? 'address' : 'general';
      if (x === 2) return 'only';
      if (x === -2) return 'first';
      return 'general';
    },
  },
};

export default sentAddress;
