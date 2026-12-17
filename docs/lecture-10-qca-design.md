# Lecture 10 design: why democracy survived (QCA)

Plan for topic 7 of the syllabus, "Pakiet QCA - zupełnie inne (i ważne) spojrzenie na
analizę danych". Written 2026-12-15 on the Windows PC. Every number below was computed in
WSL R 4.5.2 with QCA 3.26 and admisc 0.43 (scratchpad scripts q2.R, q3.R, q4.R).

`docs/curriculum.md` kept QCA out of the trainer on purpose. This plan proposes to bring it
in, the way sentiment and topic models came in (lectures 8 and 9): the mechanism on the
site, the real package in RStudio.

## 1. Scope and the split between site and RStudio

**Research question.** Why did democracy survive the inter-war years in some European
countries and collapse in others? Poland is one of the 18 cases (May Coup, 1926). The data
is Lipset's (1959), shipped with the QCA package in four versions: raw (`LR`), crisp
(`LC`), multi-value (`LM`) and fuzzy (`LF`). Five conditions: development (`DEV`, GDP per
head in USD), urbanisation (`URB`, %), literacy (`LIT`, %), industrial labour (`IND`, %),
government stability (`STB`, number of cabinets); outcome `SURV`.

**The one idea of the lecture.** Lecture 5 asked "how much does y change when x grows".
QCA asks "which combinations of conditions go with the outcome". It thinks in sets, not
in variables: a country is in the set of developed countries or not (or partly), and the
question is whether one set sits inside another.

**On the site** (the mechanism, on 18 rows anyone can read): turning a number into set
membership, the 2 × 2 table of sufficiency and necessity, consistency and coverage, the
truth table with its empty rows, Boolean reduction of two rows into one, what the empty
rows (logical remainders) do to the answer, the negated outcome, fuzzy calibration, and
the same data through `lm()` for contrast.

**In RStudio** (lab 5): `calibrate()`, `truthTable()`, `minimize()` and `pof()` from the
real package on the same data, then on a second data set the student calibrates alone.

## 2. What students get wrong without seeing it

- **A correlation is not a set relation.** Development "explains" survival in `lm()`
  only weakly (p = 0.051), yet in sets it is airtight: no undeveloped country survived.
  Students read the weak coefficient as "development hardly matters".
- **Necessary is not sufficient.** Every surviving democracy was developed (necessity,
  inclN = 1), but two developed ones fell, Austria and Germany (sufficiency, inclS = 0.8).
  Students merge the two into "development leads to democracy".
- **The threshold is a decision.** Where 550 USD sits decides which side Czechoslovakia
  (586) and Finland (590) fall on. Students take the crisp table as data, not as a choice.
- **Empty rows are assumptions.** Five conditions give 32 configurations; only 9 have a
  country. The short answer `DEV*STB` exists only because QCA treated some of the 23
  empty rows as if they would survive. Students read the parsimonious solution as a
  finding about real countries.
- **Asymmetry.** The recipe for collapse is not the recipe for survival turned over:
  `~SURV` comes from `~DEV*~URB*~IND + DEV*LIT*IND*~STB`. A regression coefficient has one
  sign for both directions; students expect the same here.
- **Fuzzy is not probability.** 0.58 for Czechoslovakia means "a bit more in than out of
  the set of developed countries", not "58% chance".

## 3. What the real data shows

**Raw data and crisp thresholds** (from the package help; each checked against `LC`, all
TRUE): `DEV > 550`, `URB > 50`, `LIT > 75`, `IND > 30`, `STB < 10` (fewer than ten cabinets
= stable), `SURV > 0`. Poland: DEV 350, URB 37, LIT 76.9, IND 11.2, STB 21 cabinets, SURV
−6; crisp 0 0 1 0 0, outcome 0.

**Sufficiency and necessity, crisp** (`pof()`):

| condition | inclS | covS | inclN | covN |
|---|---|---|---|---|
| DEV | 0.800 | 1.000 | 1.000 | 0.800 |
| URB | 0.800 | 0.500 | 0.500 | 0.800 |
| LIT | 0.615 | 1.000 | 1.000 | 0.615 |
| IND | 0.750 | 0.750 | 0.750 | 0.750 |
| STB | 0.727 | 1.000 | 1.000 | 0.727 |

`table(DEV, SURV)`: undeveloped 8 collapse, 0 survive; developed 2 collapse (AU, DE),
8 survive. `table(DEV & STB, SURV)`: 10/0 and 0/8, a perfect split.

**Truth table, crisp** (`truthTable(LC, outcome = "SURV", complete = TRUE)`): 32 rows, 9
with cases, 23 remainders. Rows with cases:

| row | DEV URB LIT IND STB | OUT | cases |
|---|---|---|---|
| 1 | 0 0 0 0 0 | 0 | GR, PT, ES |
| 2 | 0 0 0 0 1 | 0 | IT, RO |
| 5 | 0 0 1 0 0 | 0 | HU, PL |
| 6 | 0 0 1 0 1 | 0 | EE |
| 22 | 1 0 1 0 1 | 1 | FI, IE |
| 23 | 1 0 1 1 0 | 0 | AU |
| 24 | 1 0 1 1 1 | 1 | FR, SE |
| 31 | 1 1 1 1 0 | 0 | DE |
| 32 | 1 1 1 1 1 | 1 | BE, CZ, NL, UK |

**Minimisation, crisp:**

- conservative (no remainders): `DEV*~URB*LIT*STB + DEV*LIT*IND*STB`, coverage 1.
  Rows 22 and 24 differ only in IND, so IND drops out: that is the Boolean step the
  exercise shows by hand.
- parsimonious (`include = "?"`): `DEV*STB`, inclS 1, covS 1, all eight survivors.
- negated outcome: `~DEV*~URB*~IND + DEV*LIT*IND*~STB`; the first path covers 8 of the 10
  collapses (Poland among them), the second Austria and Germany.

**Fuzzy.** `LF` is `calibrate()` with `e = 400, c = 550, i = 900` for DEV (checked: 0
differences in 18 cases; the e = 350 thresholds of the textbook give 8 differences).
Poland 0.02, Czechoslovakia 0.58, Austria 0.81. Fuzzy inclusion of DEV in SURV is
Σmin(x, y) / Σx = 0.775, coverage 0.831. The fuzzy truth table with `incl.cut = 0.8`
keeps only rows 32 (0.904) and 22 (0.804); France and Sweden fall to 0.709, so the fuzzy
conservative solution is `DEV*URB*LIT*IND*STB + DEV*~URB*LIT*~IND*STB` (inclS 0.870,
covS 0.658), and the parsimonious one is `DEV*~IND + URB*STB`.

**The same data through `lm()`** (raw `SURV ~ DEV + URB + LIT + IND + STB`): R² 0.675;
DEV 0.030 per USD (p = 0.051), the other four not significant (p 0.16 to 0.71), IND and
STB with negative signs. Eighteen cases and five predictors: the regression can say
little, while the set view gives a clean answer and names the countries behind it.

## 4. Exercises on the site

Eight exercises, 74 to 81 on the site, module 16, lecture 10. Each has scenes, a sandbox
and one checked task, like lectures 8 and 9. The data in the setup is `LR` (raw) as a
data frame of 18 rows with country codes; every set is made on screen from it.

**74. "Zbiór zamiast zmiennej".** `rozwiniete <- LR$DEV > 550` makes a set. Scenes: the
raw column; the condition; which countries are in (`rownames(LR)[rozwiniete]`); Poland
(350) outside; Czechoslovakia (586) and Finland (590) just inside. Trap: moving the
threshold to 600 throws out two survivors. Task: how many countries are in the set of
literate countries (`LIT > 75`)? Answer 13.

**75. "Konieczny czy wystarczający?".** `table(DEV, SURV)` on the crisp sets. Scenes: the
2 × 2 table; the empty cell (no undeveloped survivor) = necessity; the two developed
collapses (AU, DE) = not sufficient; inclusion as a share, 8 / 10 = 0.8 and 8 / 8 = 1.
Task: necessity of STB, the share of survivors that are stable (8 / 8 = 1).

**76. "Tablica prawdy".** `count(LC, DEV, URB, LIT, IND, STB, SURV)` gives the 9 observed
configurations with their countries. Scenes: one row = one recipe, not one country;
Hungary and Poland share a row; 2^5 = 32 possible rows, 23 with no country. Task: how
many configurations lead to survival? Answer 3.

**77. "Dwa wiersze, jeden przepis".** Boolean reduction by hand. Rows 22 (FI, IE) and 24
(FR, SE) differ only in IND, so `DEV*~URB*LIT*STB` covers both. Scenes put the two rows
one under the other, the differing column lit. Task: which condition drops out of rows
24 and 32 (FR, SE and BE, CZ, NL, UK)? Answer URB, giving `DEV*LIT*IND*STB`.

**78. "Puste wiersze to założenia".** The conservative answer (two paths) against the
parsimonious one (`DEV*STB`). Scenes: which empty rows `DEV*STB` silently counts as
survivors (for example 1 1 0 0 1, a developed, urban, illiterate country that never
existed). Task: how many of the 32 rows does `DEV*STB` cover? Answer 8; of them 3 hold
countries, 5 are remainders.

**79. "Upadek ma swój przepis".** The negated outcome. Scenes: `~DEV*~URB*~IND` covers 8
collapses, Poland among them; `DEV*LIT*IND*~STB` covers Austria and Germany; the recipe for
collapse is not "not DEV*STB". Task: which countries follow the second path? AU, DE.

**80. "Trochę w zbiorze".** Fuzzy calibration. `calibrate(LR$DEV, thresholds = c(e = 400,
c = 550, i = 900))` drawn as an S-curve with the 18 countries on it; 550 maps to 0.5.
Scenes: Poland 0.02, Czechoslovakia 0.58; membership is not probability. Fuzzy inclusion
Σmin(x, y) / Σx = 0.775. Task: the membership of Austria (720), 0.81.

**81. "Ta sama tabela przez lm()".** Lecture 5 on the same 18 rows: R² 0.675, DEV
p = 0.051. Scenes: the regression's answer next to `DEV*STB`; eighteen cases and five
predictors. Task: the share of cases the parsimonious solution explains (coverage 1).
Closing note: when to choose which (few cases, combinations, asymmetry versus many cases,
average effects).

## 5. What the engine needs

Exercises 74 to 77 need nothing new: `>`, `table()`, `count()`, `sum()`, `pmin()` and
`rownames()` are in the engine. Exercises 78 to 80 need the package:

- `calibrate(x, type = "fuzzy", thresholds = c(e, c, i))`: the logistic formula of the
  direct method, a few lines; a picture of the S-curve with the cases on it.
- `truthTable()` and `minimize()` for up to five conditions: Quine-McCluskey on 32 rows
  is small enough to run for real in JavaScript, with and without remainders.
- `pof()` for inclusion and coverage, crisp and fuzzy.

All four are checked against the real package by a new oracle file, the way
`test/diff-python.mjs` checks Python: the outputs of section 3 stored from WSL R and
compared number by number. If this is too much, the fallback is the udpipe way of
exercise 57: stored real outputs for the recipes the scenes use, and an honest message
for any other call.

## 6. Lab 5 at home: QCA in RStudio

A fifth lab, `lab/lab5.html` and `lab/lab5.Rmd`, knitted to a report like labs 3 and 4.

1. Load `LR`, calibrate all five conditions crisp with the thresholds of section 3, and
   check the result against `LC` (`all.equal`).
2. Necessity first (`pof(..., relation = "necessity")`), then the truth table.
3. Conservative and parsimonious solutions; list the remainders the parsimonious one
   used (`minimize(..., include = "?")$SA`).
4. The negated outcome; where Poland sits.
5. Fuzzy: `LF`, `incl.cut = 0.8`; why France and Sweden drop out.
6. One paragraph: what QCA says that `lm()` did not.

The key and the numbers stay local (`lab/lab5-klucz.Rmd`, `lab/PLAN5.md`), like the other
labs. A second data set for question 6 is open (section 9).

## 7. The session, 90 minutes

| min | part |
|---|---|
| 0-10 | The question: Poland 1926, Czechoslovakia to 1938. Why did democracy survive? |
| 10-25 | Exercises 74-75: sets, necessity and sufficiency |
| 25-45 | Exercises 76-77: the truth table, reduction by hand on the board |
| 45-60 | Exercises 78-79: remainders, the recipe for collapse |
| 60-75 | Exercise 80: fuzzy sets |
| 75-85 | Exercise 81: the same data through `lm()` |
| 85-90 | Lab 5 handed out |

## 8. Installation

`install.packages("QCA")` pulls `admisc`. On WSL R 4.5.2 the first try failed: an old
`admisc` 0.39 was in the user library and QCA 3.26 needs a newer one. Installing both
together (`install.packages(c("admisc", "QCA"))`) fixed it (admisc 0.43). On Windows R the
binary installs from CRAN, but Smart App Control may block its DLL on this PC, so WSL is
the place to check. The lab computers need both packages.

## 9. Questions for the author

1. QCA comes in after topic models although the syllabus has it as topic 7. Fine as
   lecture 10, or should it move before the text lectures?
2. Engine: real `calibrate()`, `truthTable()`, `minimize()` and `pof()` in JavaScript
   (section 5), or stored outputs only?
3. A second data set for the lab: Lipset only, or also something Polish or European the
   student calibrates alone (for example ESS country means)?
4. Is Lipset's data (18 inter-war democracies, published 1959, shipped with the package)
   right for the course, or do you want another case set?

## 10. Order of work

One exercise at a time, shown before the next, as in lectures 8 and 9: 74, then 75, and
so on, each pushed only after "Отправляй". The engine part for 78-80 comes before 78.
Lab 5 after 81, then a review by student and expert agents.
