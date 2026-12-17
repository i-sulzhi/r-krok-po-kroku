# Lecture 10 design: why democracy survived (QCA)

Plan for topic 7 of the syllabus, "Pakiet QCA - zupełnie inne (i ważne) spojrzenie na
analizę danych". First version 2026-12-15; **rewritten 2026-12-17** after the author's
review (D201): the first version made the method harder than the code, the problem lecture
9 had. Every number below was computed in WSL R with QCA 3.26 and dplyr (scratchpad
`qnew.R`).

## 1. The brief

Second-year students have basic statistics and the R of this course. None of them has
met QCA. The lecture must build the logic of the method from zero, **with the R they
already know**, and let them touch it enough to know how it is done and why. Mastery is
not the goal.

Rules that follow from this:

- **No new R in the trainer.** Every step is a tool from lectures 1-5: a comparison
  (`>`), `mutate()`, `filter()`, `mean()` of a TRUE/FALSE column, `count()`,
  `group_by()` + `summarise()`, `lm()`. No `calibrate()`, `truthTable()`, `minimize()`
  or `pof()` on the site, so no new engine code. The real package appears once, in the
  lab, where it gives the same answer the student already found by hand.
- **One idea per exercise**, named in plain Polish first and in the method's term second
  ("udział przetrwałych wśród rozwiniętych, czyli **spójność**").
- **Three conditions, not five, for the truth table.** Three give 2³ = 8 rows that fit on a
  screen and on a board; five give 32. The five-condition table is a lab question.
- **Crisp sets only on the site.** Fuzzy sets get one sentence in a note and an optional
  lab question ("dla chętnych").

Inspiration: the INTRAC guide (Simister and Scholz 2017: QCA asks why change happened in
some cases and not others; 10-50 cases; scoring into 0/1 with a stated criterion; several
paths to the same outcome; go back to the cases), the HSE student-society explainer
(the ten steps from question to robustness), and for Polish terms Potocki and Lassota,
"Jakościowa analiza porównawcza (QCA) jako nowa metoda badawcza w nauce o polityce",
Studia Politologiczne 59 (2021).

## 2. Polish vocabulary (from Potocki and Lassota)

| English | Polish, as in the article | on the site |
|---|---|---|
| QCA | jakościowa analiza porównawcza | same |
| case | przypadek | przypadek (kraj) |
| condition | warunek (przyczynowy), cecha | warunek |
| outcome | wynik, stan końcowy | wynik |
| crisp set | zmienna dychotomiczna (crisp set) | zbiór: tak albo nie |
| truth table | tabela prawdy | tabela prawdy |
| configuration | konfiguracja (cech), kombinacja warunków | kombinacja warunków |
| necessary / sufficient | warunek konieczny / wystarczający | same |
| consistency / coverage | spójność / pokrycie | same |
| minimisation | minimalizacja, zasada minimalizacji | upraszczanie (minimalizacja) |
| logical remainder | brak przypadku (reminder) | pusty wiersz |
| calibration | kalibracja | named once, in a note |

The article's minimisation example is the one the lecture uses: "Abc porównujemy z ABc i
otrzymujemy Ac" (two rows that differ in one condition merge, and that condition goes).
Note the article writes "tabela prawdy", not "tablica prawdy".

## 3. The data and the numbers

**Cases.** Lipset's 18 inter-war European democracies (`data(LR)` in QCA). Poland is one
of them (May Coup, 1926). Columns: `DEV` GNP per head (USD), `URB` urban %, `LIT` literate
%, `IND` industrial workers %, `STB` number of governments, `SURV` survival score
(positive = democracy survived). In the setup as `LR` with a column `kraj` (exercise 74,
D200).

**Sets** (the package's crisp thresholds, each checked against `LC`): `DEV > 550`,
`LIT > 75`, `STB < 10` (fewer than ten governments = stable), `SURV > 0`; also
`URB > 50`, `IND > 30` for the lab. Poland: 350 USD, 76.9% literate, 21 governments, so
not developed, literate, not stable; democracy fell.

**Necessity** (share of survivors in the set, `mean(zb$DEV[zb$SURV])`): DEV 1, LIT 1,
STB 1, URB 0.5, IND 0.75. All eight survivors were developed, literate and stable.

**Sufficiency** (share of survivors in the set, `mean(zb$SURV[zb$DEV])`): DEV 0.8 (10
countries, Austria and Germany fell), STB 0.727 (11), LIT 0.615 (13). The combination
`DEV & STB`: 1.0, 8 countries, all eight survivors (coverage 8 / 8 = 1).

**Truth table on three conditions** (`group_by(DEV, URB, STB)`; D204: chosen from theory,
wealth and towns from Lipset's modernisation plus political stability, not from the
necessity results, which made the old table DEV, LIT, STB circular):

| DEV | URB | STB | countries | survived |
|---|---|---|---|---|
| no | no | no | GR, HU, PL, PT, ES | 0 of 5 |
| no | no | yes | EE, IT, RO | 0 of 3 |
| no | yes | no | none | |
| no | yes | yes | none | |
| yes | no | no | AU | 0 of 1 |
| yes | no | yes | FI, FR, IE, SE | 4 of 4 |
| yes | yes | no | DE | 0 of 1 |
| yes | yes | yes | BE, CZ, NL, UK | 4 of 4 |

Six of eight rows hold countries; two are empty (reszta logiczna): no poor country was
urban. Four rows fell everywhere.

**Minimisation.** The two survival rows differ only in URB, so URB goes and `DEV*STB`
stays: Ragin's rule on two real rows of the student's own table. The package agrees:
`minimize(tt)` and `minimize(tt, include = "?")` both give `DEV*STB` (WSL R, scratchpad
verify.R), consistency 1, coverage 1. The empty rows are poor, the solution speaks of rich
countries, so here they change nothing. The old LIT example (an empty row needed for the
short answer) moves to the lab and to a sandbox chip in 79.

**Two roads to collapse.** Analysed on its own (asymmetry): every poor country fell
(`mean(!biedne$SURV)` = 1) and every unstable one fell (1); poor but stable (EE, IT, RO),
rich but unstable (AU, DE), both (GR, PT, ES, HU, PL).
Different combinations, the same outcome (equifinality, named in a note).

**`lm()` on the raw data** (`SURV ~ DEV + URB + LIT + IND + STB`): R² 0.675, DEV 0.030
per USD (p = 0.051), the other four not significant (p 0.16 to 0.71). Eighteen cases and
five predictors: the regression says little, the sets give a clean answer with names.

## 4. Exercises on the site

Seven exercises, 74 to 80, module 16, lecture 10, built in D202 and D203; every scene
says why before how. Each: scenes, a sandbox, one checked
task. From 75 on, the setup also holds `zb`, the set table made on screen in 75.

**74. "Zbiór zamiast zmiennej"** (D200, rewritten in D202). The data set and why not
regression: who the 18 countries are; `SURV` as a regime score (Poland -6); 18 rows are the
whole population, not a sample, and too few for five predictors; `ggplot()` of DEV
against SURV, where the upper left corner is empty (no poor survivor) and Austria and
Germany sit rich and fallen, a pattern an average effect hides; so the question becomes
"is the country in the set" (`LR$DEV > 550`, 10 countries); the threshold 600 throws out
two survivors. Task: `sum(LR$LIT > 75)`, 13.

**75. "Tabela tak albo nie".** The whole data set as sets, with the `mutate()` of
lecture 2: `zb <- mutate(LR, DEV = DEV > 550, URB = URB > 50, LIT = LIT > 75,
STB = STB < 10, SURV = SURV > 0)`. Scenes: the conditions become TRUE/FALSE; STB is turned
round (`<`), because fewer governments means a stable country; the outcome is a set too;
Poland's row reads "not developed, literate, not stable, fell"; in QCA words a country is
a **przypadek**, a column a **warunek**, SURV the **wynik**. Task: how many countries are
both developed and stable? `sum(zb$DEV & zb$STB)`, 8.

**76. "Bez czego się nie da".** Necessity with `filter()` and `mean()`. Scenes: the eight
survivors (`filter(zb, SURV)`); every one of them is developed; `mean()` of a TRUE/FALSE
column is the share of TRUE, here 1: no democracy survived without development, so
development is a **warunek konieczny**; urbanisation is not (0.5: half the survivors were
rural). Trap: necessary is not enough, Austria and Germany were developed and fell (the
next exercise). Task: the share of survivors that were literate, `mean(zb$LIT[zb$SURV])`,
1, so literacy is necessary too.

**77. "Co wystarcza".** Sufficiency, the same tools turned round. Scenes: the ten
developed countries (`filter(zb, DEV)`); eight survived, so the share is 0.8, which QCA
calls **spójność**; the two exceptions are Austria and Germany, developed but unstable;
the combination `DEV & STB`: eight countries, all survived, spójność 1, a **warunek
wystarczający**; it covers all eight survivors, **pokrycie** 8 / 8. Task: the spójność of
stability alone, `mean(zb$SURV[zb$STB])`, 0.727 (8 of 11).

**78. "Tabela prawdy".** Why: the recipe was found piece by piece; the table shows all
combinations at once. Conditions from theory (wealth, towns, stability), the choice named
as the researcher's. `group_by(zb, DEV, URB, STB) |> summarise(krajow = n(), przetrwalo =
sum(SURV))`. Scenes: one row is a combination; Poland shares a row with GR, HU, PT, ES;
8 possible, 6 seen; the empty rows are poor and urban; survival in two rows, each already a
long sufficient recipe. Sandbox: `group_by(DEV, LIT)` shows a row with 8 of 10, a
**sprzeczność**. Task: in how many rows did every democracy fall? 4.

**79. "Dwa wiersze, jeden przepis".** Why: a condition that does not change the outcome
explains nothing. Scenes: the two survival rows; they differ only in URB; Ragin's rule
merges them, URB goes; the **rozwiązanie** "rich and stable" covers the same 8 countries;
the empty rows (reszta logiczna) are poor and do not matter here; collapse asked on its
own: all poor fell, all unstable fell, five had both. Task: how many countries were rich
but unstable? 2 (Austria, Germany), both fell.

**80. "To samo przez lm()".** Lecture 5 on the same 18 rows. Scenes: `lm(SURV ~ DEV +
URB + LIT + IND + STB, data = LR)`; DEV p = 0.051, the rest not significant; R² 0.675, each
condition a separate average effect; the QCA recipe counted with `count(zb, przepis = DEV
& STB, SURV)`: 10 / 0 and 0 / 8; regression with a column "rich and stable" made by
`mutate()` reaches R² = 1 too, but only if the combination is guessed (two separate sets:
0.81); different questions, not different sizes. Task: R² of the model, 0.68.

Each exercise's `note` names one honest limit: the threshold (74), case knowledge (75),
necessity is not cause (76), consistency below 1 in real data (77), many empty rows with
more conditions (78), the assumption behind the short recipe (79), eighteen cases (80).
Fuzzy sets get one note in 74 or 75: a country can be "partly in" a set (0.58), set by
`calibrate()` in the lab.

## 5. What the engine needs

Nothing new. `>`, `<`, `&`, `!`, `mutate()`, `filter()`, `mean()`, `sum()`, `count()`,
`group_by()`, `summarise()`, `n()` and `lm()` are all in the engine and tested. Each scene
number goes into the FACTS of `test/lessons.mjs`, computed from the setup.

## 6. Lab 5 in RStudio: the package does what you did by hand

`lab/lab5.html` and `lab/lab5.Rmd`, knitted to a report, about 90 minutes. The key and
the plan stay local (`lab/lab5-klucz.Rmd`, `lab/PLAN5.md`).

1. Install and load QCA; `data(LR)`; make the sets with `mutate()` as in exercise 75 and
   check them against the package's `LC` with `all.equal()`.
2. `truthTable()` on DEV, URB, STB: the same eight rows as exercise 78, now with the
   package's names (OUT, n, incl, cases). Find Poland.
3. `minimize()`: `DEV*STB`, as in exercise 79. Then the same on DEV, LIT, STB, where the
   short answer needs an empty row: `DEV*LIT*STB` without and `DEV*STB` with
   `include = "?"`. Read `incl` and `cov` as spójność and pokrycie.
4. All five conditions: 32 rows, 9 with countries. Which answer does `minimize()` give
   now, and how many empty rows did it use?
5. One paragraph: what the sets said that `lm()` did not, and what they cannot say.
6. Dla chętnych: `calibrate()` makes a fuzzy set of development (e 400, c 550, i 900);
   Poland 0.02, Czechoslovakia 0.58, Austria 0.81.

## 7. The session, 90 minutes

| min | part |
|---|---|
| 0-10 | The question: Poland 1926, Czechoslovakia to 1938. Why did democracy survive in some countries? |
| 10-25 | Exercises 74-75: from numbers to yes/no |
| 25-45 | Exercises 76-77: necessary and sufficient, on the board as two circles |
| 45-60 | Exercise 78: the truth table |
| 60-75 | Exercise 79: two rows into one, by hand on the board |
| 75-85 | Exercise 80: the same data through `lm()` |
| 85-90 | Lab 5 handed out |

## 8. Installation

`install.packages(c("admisc", "QCA"))`. On WSL R the first try failed because an old
`admisc` 0.39 sat in the user library and QCA 3.26 needs a newer one; installing both
together fixed it. Only the lab needs the package; the site needs nothing.

## 9. Order of work

One exercise at a time, each pushed only after "Отправляй": 75, 76, 77, 78, 79, 80. Then
lab 5, then a review by student and expert agents on the whole lecture.
