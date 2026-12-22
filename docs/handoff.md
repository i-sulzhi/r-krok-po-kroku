# Handoff: R krok po kroku

The one document to read when a new session picks up the trainer. It records what was
built, every change (as an index of the decision log), how the author and Claude work
together, and what was learned from 2026-08-19 to 2026-10-26.

The detail lives elsewhere and is linked, not copied: `README.md` (what the trainer is),
`docs/decisions.md` (D1-D119, one record per change), `docs/curriculum.md`,
`docs/testing.md`, and the skill `~/.claude/skills/interactive-lecture/` (the lessons
distilled so they work for any subject).

## Contents

1. Resume in a new session
2. The project on one page
3. History
4. Every change: the decision index
5. State on 2026-10-26
6. How the author and Claude work
7. Release procedure
8. Lessons learned
9. Gotchas
10. Open threads

## 1. Resume in a new session

**Where things are**

- Code: `/Users/sulzhytski/Documents/nexus/code/r_visual_trainer` (a git repo; the
  nexus root around it is not).
- Repo: `github.com/i-sulzhi/r-krok-po-kroku`, branch `main`. Commits use the noreply
  address `265264209+i-sulzhi@users.noreply.github.com` (repo-local git config). `gh`
  is logged in through the keyring.
- Live site: https://i-sulzhi.github.io/r-krok-po-kroku/ . Every push to `main` runs
  the Node suites in `.github/workflows/pages.yml` and redeploys; a failing suite stops
  the deploy.
- Local preview: `.claude/launch.json` at the nexus root has the server `r-trainer`
  (python `http.server` on port 8127). Open
  `http://localhost:8127/dist/r-trainer.html` after `node build.mjs`.

**Read in this order**

1. This file, sections 5, 6 and 9.
2. `README.md`: the exercise table and the suites.
3. The last ten records of `docs/decisions.md` (D79-D88): the current way of working
   on lecture 4.
4. Before designing an exercise: `~/.claude/skills/interactive-lecture/SKILL.md` and
   `references/pitfalls.md`.

**Check the ground before changing anything**

```bash
cd /Users/sulzhytski/Documents/nexus/code/r_visual_trainer
git status --short
git log --oneline -3
node test/run-all.mjs
node build.mjs
```

On 2026-10-26 this gave: a clean tree apart from the never-commit files (section 9),
last commit `8c85c30` (D88), all thirteen suites green. The three `diff-*` suites need
the local R (`Rscript`); dplyr, tidyr, stringr and ggplot2 are not installed in it, so
those packages are checked against base-R equivalents.

**Conversation rules in force**

- Talk to the author in Russian. Code, docs, commit messages in English. Student text
  in Polish.
- Plain style everywhere: short sentences, no em dashes, no colon-heavy "Term:
  explanation" phrasing.
- Fix only after the author says "делай" (or "да, делай все N"). Commit and push only
  after "отправляй" (typed in the wrong layout it arrives as "jnghfdkzq").

## 2. The project on one page

**What.** An interactive, single-file HTML trainer that teaches R to sociology students
by drawing what the interpreter does. The student clicks any piece of code and a picture
shows what that piece did, drawn from what actually ran. It opens offline, from disk,
with no install and no network.

**For whom.** Course HIFSS.I4.17992.25 *Środowisko R w badaniach socjologicznych*
(Informatyka Społeczna, semester 3, 30 h lab), taught by dr Ilya Sulzhytski (Polish:
Ilia Sulżycki), the author. Claude is the builder and co-author. Students work in a
shared computer lab and alone at home. The first group already knew vectors and data
frames; factors, dplyr and ggplot2 were new to them.

**How it works.**

- A custom R interpreter in JavaScript (not WebR, D1). Every internal step emits a
  trace event, and the value of every sub-expression is logged (D2, D11). Pictures are
  drawn from that log, so any code the student types gets a correct picture.
- A curated subset of R: base R, factors, data frames, dplyr, tidyr (pivots, missing
  values), joins, stringr, ggplot2 (bars, histogram, boxplot, points, lines, text,
  facets, manual scales). Anything outside it fails with a plain Polish message.
- Real R is the test oracle: the same code runs in `Rscript` and the printed output is
  compared line by line.
- Lessons are data (`src/lessons/*.js`): 2-7 scenes, a sandbox with chips, a checked
  task with diagnosed near-misses, sometimes an optional "dla chętnych" task.
- Polish only (D9). Every visible string is in `src/i18n/`.
- Students type a name on "Kim jesteś?"; progress stays in that browser. A report with
  a check code goes to the teacher; the same report restores progress on another
  computer (D17, D36). No server, for data-protection reasons.

**Size on 2026-10-26.** 32 exercises in four lectures; 88 decisions; 59 commits; 1033
i18n keys; a 1.1 MB bundle of 87 modules.

| Lecture | Exercises | Topic |
|---|---|---|
| 1. Podstawy R | 1-10 | vectors, types, NA, picking, factors (four exercises), data.frame |
| 2. dplyr | 11-17 | filter and the pipe, select, mutate, arrange, group_by + summarise, count, a question to a table |
| 3. Szybkie analizy | 18-24 | if_else / case_when, percentages, pivot_wider, pivot_longer, left_join, missing data, a question to a report |
| 4. ggplot2 | 25-32 | first plot, geom_bar vs geom_col, fill, bar order, kinds of plot, facets, a plot for a report, a plot step by step |

**Source map.**

```
src/core/      value model, lexer, parser, evaluator, printing
src/core/builtins/   base R, dplyr, tidyr, stringr, ggplot.js (plot engine)
src/trace/     trace events and the evaluation log
src/ui/        shell, code box, live code, lesson view, people, report, Ściąga
src/ui/viz/    stage pictures; focus.js (captions), plot.js (plot renderer)
src/lessons/   one file per exercise; index.js holds the order
src/i18n/      pl.js (lessons, captions), pl-ui.js (interface, plot captions)
test/          13 suites, run by test/run-all.mjs
build.mjs      one HTML file; refuses control bytes and Cyrillic
```

## 3. History

Dates are from the session transcripts and `git log`. The project became a git repo on
2026-10-01; before that, rollback points are tarballs in `.snapshots/`.

**2026-08-19 to 08-26: the engine.** The author asked for an interactive HTML trainer
for humanities students that does more than teach: it shows what R does. The syllabus
PDF set the scope. Built: the tracing interpreter, the oracle diff against real R, the
modular source with a single-file build, and Polish plus Russian texts (D1-D8). Tested
"as a student" several times.

**2026-09-24 to 09-25: the visual redesign.** The author: "less text, more
visualisation; Polish text, same context; the student should look, click the code and
understand". Russian was removed (D9), the code became the interface (D10), the engine
started logging every sub-expression (D11), and a lesson became a few scenes plus a
sandbox and a task (D12). Reading before a task fell from 1 700 to 270 characters. The
factor lesson, "too abstract", got realistic survey data (a 1-5 rating scale). The
work was then distilled into the skill `interactive-lecture`.

**2026-09-29 to 09-30: the spreadsheet anchor.** For first-time programmers, lessons
1-4 start from the survey drawn as a spreadsheet they know: a column lies down as a
vector. Em dashes left all student text, enforced by tests.

**2026-10-01: ready for the lab, and published.** The "Ściąga" glossary beside every
step (D15). The shared lab computer: saved answers are offered, not filled in (D16).
"Kim jesteś?", progress per name, and the teacher's report with a check code (D17).
A walk as a student and as a teacher found bugs the suites missed. "Dalej w RStudio"
(D18). Published on GitHub Pages. The same day the author reviewed lesson by lesson
(factors, data.frame, filter, dplyr, sandbox and tasks, Ściąga, the report), and each
review shipped (D19-D26).

**2026-10-03 to 10-05: factors, dplyr, exercises.** The group knew vectors and data
frames already, so factors got four exercises opening with a code-free questionnaire
(D27, D28). Each dplyr verb opens with its table before and after, and a closing
exercise chains them (D29). The pipe is taught as a way to read nested calls (D30).
Phone fixes (D31, D32). Units became "exercises" grouped under lectures (D33). The
oral script for the teacher was written (kept out of git). Lecture 3 began (D34).

**2026-10-06 to 10-10: lecture 3 built one exercise at a time.** A student walk of
the live site found engine faults no lesson touched (D35). The report also restores
progress on another computer (D36). Exercises 19-23: percentages, pivot_wider,
pivot_longer, left_join, a question to a report (D37-D40, D43). Optional "dla
chętnych" tasks (D41). More group_by examples (D42), a task telling group_by from
arrange (D44). Lecture texts in Polish for the teacher (`docs/wyklad-*.md`, untracked).

**2026-10-10 to 10-12: ggplot2 arrives.** Two lab meetings had gone to lectures 1 and
2, which left room for plots. Lecture 4 started with five exercises and a plot engine
(D45), plus fixes found on the live site (D46-D48) and a plot task "dla chętnych" in
exercise 23 (D49).

**2026-10-14 to 10-16: the standing review.** "Why a function exists, before how"
(D50-D53). Then the author's standing request, "check exercise N as a second-year
student", ran through exercises 18-25 (D54-D63). Lecture 3 was read as one story
(D64), got a missing-data exercise before the report (D65, D66), was read whole as a
student and an expert (D67) and walked on the live site (D68). An empty table now
prints as R prints it (D69).

**2026-10-19: the over-explaining correction.** Students understood wide tables but not
why long ones. The first rework added too much; the author's intuition was simpler:
"one grouped vector is easier than four vectors". Exercise 21 was rebuilt on that
(D70-D74). Result chips fit their code line (D75).

**2026-10-21: reflection.** The whole dialogue was analysed and the lessons went into
the skill and the memory `teaching-one-idea`. Lecture 4 was re-read with the one-idea
lens (D76); exercise 25 read as a student (D77).

**2026-10-22 to 10-26: lecture 4 grows to eight exercises.** Exercise 26 reviewed
(D78). A plot built step by step, with a strip naming what each step added (D79). A
full live walk of lecture 4 as a student, an expert, and every button (D80). Other
kinds of plot (histogram, boxplot, points, line) as exercise 29 (D81) and panels with
`facet_wrap()` as exercise 30 (D82), both at the author's request so plots are not
only bars. Settings such as `vjust = -0.5` explain themselves (D83). Why `aes()` exists
(D84). Exercise 29 reviewed (D85). In exercise 27 the same word `fill` in three, then
four, places of the code (D86, D87). In exercise 29, why `colour` and not `fill`
colours a line (D88).

## 4. Every change: the decision index

Every change to the trainer since the redesign has one record in `docs/decisions.md`:
what was decided, why, what was verified, what was left out on purpose. This index is
generated from those headings and the commit log. Work before 2026-10-01 is in the
initial commit. Read the record itself before changing what it describes; some
records are superseded in part by later ones (D7 by D9, the layout of D15 by D23, the first rework
of exercise 21 in D70 by D74).

**The engine (2026-08)**

| # | Decision | Commit |
|---|---|---|
| D1 | Own interpreter, not WebR | 679b50a (initial commit, 2026-10-01) |
| D2 | Events carry data, never prose | 679b50a (initial commit, 2026-10-01) |
| D3 | Immutable values, explicit copies | 679b50a (initial commit, 2026-10-01) |
| D4 | Eager argument evaluation | 679b50a (initial commit, 2026-10-01) |
| D5 | Verified against real R, not against intuition | 679b50a (initial commit, 2026-10-01) |
| D6 | Modular source, single-file delivery | 679b50a (initial commit, 2026-10-01) |
| D7 | Two languages, keys not sentences *(superseded in part by D9)* | 679b50a (initial commit, 2026-10-01) |
| D8 | Scope follows the syllabus, and stops where honesty requires | 679b50a (initial commit, 2026-10-01) |

**The visual redesign (2026-09-24)**

| # | Decision | Commit |
|---|---|---|
| D9 | Polish only | 679b50a (initial commit, 2026-10-01) |
| D10 | The code is the interface | 679b50a (initial commit, 2026-10-01) |
| D11 | The engine records what every sub-expression was worth | 679b50a (initial commit, 2026-10-01) |
| D12 | A lesson is a few scenes, not four text beats | 679b50a (initial commit, 2026-10-01) |
| D13 | The build keeps every module in its own scope | 679b50a (initial commit, 2026-10-01) |
| D14 | The console prints at the width of its panel | 679b50a (initial commit, 2026-10-01) |

**Ready for the lab, published (2026-10-01)**

| # | Decision | Commit |
|---|---|---|
| D15 | The grammar around a lesson is explained beside it, from its own code | 679b50a (initial commit, 2026-10-01) |
| D16 | A lab computer is shared: saved answers are offered, not filled in | 679b50a (initial commit, 2026-10-01) |
| D17 | Students say who they are; the teacher gets a report they hand in | 679b50a (initial commit, 2026-10-01) |
| D18 | A way out to RStudio, and the first mistake named correctly | 9d805cd (2026-10-01) |
| D19 | The data a lesson uses is created on screen | 036a263 (2026-10-01) |
| D20 | A mask on a table is drawn along its rows | b903b92 (2026-10-01) |
| D21 | filter() decisions live in the table's rows; texts' numbers are tested | 4770cf5 (2026-10-01) |
| D22 | The dplyr lessons, read as a beginner | 73bb678 (2026-10-01) |
| D23 | One scrolling column; the glossary's examples drawn tight | 68b1ae2 (2026-10-01) |
| D24 | Tasks and sandbox, tried with a beginner's answers | b88a7c2 (2026-10-01) |
| D25 | "Ściąga" becomes a cheat sheet | 222a184 (2026-10-01) |
| D26 | The report reads at a glance, and the teacher checks a group at once | 52f326b (2026-10-01) |

**Factors, dplyr, exercises (2026-10-03 to 10-05)**

| # | Decision | Commit |
|---|---|---|
| D27 | Factors are shown before they are typed, and get three lessons | ca69435 (2026-10-03) |
| D28 | Why `levels` exists, and a factor used inside a table | ca69435 (2026-10-03) |
| D29 | Each dplyr verb opens with its table before and after; a closing lesson chains them | fffacc7 (2026-10-04) |
| D30 | The pipe is taught as a way to read nested calls | d43518d (2026-10-04) |
| D31 | On a phone the table's frame follows the new column and shrinks with the table | 02ea302 (2026-10-04) |
| D32 | Row numbers stay in place when the table is scrolled | 19a7b48 (2026-10-04) |
| D33 | The units are exercises, grouped under two lectures | 84efb6c (2026-10-05) |

**Lecture 3 built (2026-10-05 to 10-10)**

| # | Decision | Commit |
|---|---|---|
| D34 | Lecture 3 "Szybkie analizy" starts: recoding with if_else() and case_when() | d585af8 (2026-10-05) |
| D35 | What a walk through the live site as a student found | d5b364d (2026-10-06) |
| D36 | A student's own report brings their progress to another computer | 1c88b62 (2026-10-06) |
| D37 | Exercise 19, percentages; and the verbs learn what a group is | b90aab3 (2026-10-06) |
| D38 | Exercise 20, the cross table; pivot_wider() and its picture | 0a5627c (2026-10-07) |
| D39 | Exercise 21, a battery of questions; pivot_longer() | a6bd880 (2026-10-07) |
| D40 | Exercise 22, two tables; left_join() and its family | 7330086 (2026-10-08) |
| D41 | A second task "dla chętnych" in the exercises of lecture 2 | 7330086 (2026-10-08) |
| D42 | More questions in exercise 15, group_by() and summarise() | dfa8bc2 (2026-10-09) |
| D43 | Exercise 23, from a question to a report | e65b932 (2026-10-10) |
| D44 | A task that tells group_by() from arrange() | e65b932 (2026-10-10) |

**ggplot2 arrives (2026-10-12 to 10-14)**

| # | Decision | Commit |
|---|---|---|
| D45 | ggplot2 in the trainer: lecture 4 | ced1136 (2026-10-12) |
| D46 | "Usuń moje dane" clears the page too | ced1136 (2026-10-12) |
| D47 | Where `sredni_wiek = mean(wiek)` comes from | 4ede791 (2026-10-12) |
| D48 | Groups survive the next verb; `head()` cuts a table by rows | f32ff51 (2026-10-12) |
| D49 | Exercise 23 gets a task for those who want more: draw the report | daf23a8 (2026-10-14) |

**The standing review (2026-10-14 to 10-16)**

| # | Decision | Commit |
|---|---|---|
| D50 | Why a function exists, before how it works (pilot: exercise 18) | daf23a8 (2026-10-14) |
| D51 | `if` on a column: too many answers, not a dropped column | 7aeb39d (2026-10-14) |
| D52 | The `if` scene, simplified | aa5e6d8 (2026-10-14) |
| D53 | Which functions come from a package | 8d3a56e (2026-10-14) |
| D54 | Exercise 18 read as a second-year student | 8d3a56e (2026-10-14) |
| D55 | Exercise 19 read as a second-year student | e4a0fd5 (2026-10-14) |
| D56 | Habits that keep "the first TRUE wins" from biting | e4a0fd5 (2026-10-14) |
| D57 | Exercise 20 read as a second-year student | 44b902d (2026-10-14) |
| D58 | Exercise 21 read as a second-year student | a4d16f7 (2026-10-14) |
| D59 | The trap shown with its repair | a4d16f7 (2026-10-14) |
| D60 | Exercise 22 read as a second-year student | 94d8683 (2026-10-14) |
| D61 | Exercise 23 read as a second-year student | a35eb0c (2026-10-14) |
| D62 | Exercise 24 read as a second-year student; decorated plots are answers | be27257 (2026-10-15) |
| D63 | Exercise 25 read as a second-year student | 12afed9 (2026-10-15) |
| D64 | Lecture 3 as one story: three quick repairs | 12afed9 (2026-10-15) |
| D65 | Exercise 23: missing data, before the report | 12afed9 (2026-10-15) |
| D66 | Exercise 23 read as a second-year student | d46114d (2026-10-15) |
| D67 | Lecture 3 read whole, as a student and as an expert | 785ebd6 (2026-10-15) |
| D68 | Lecture 3 walked on the live site | e4c7b3e (2026-10-15) |
| D69 | An empty table printed as no table | 3540dca (2026-10-16) |

**The over-explaining correction (2026-10-19)**

| # | Decision | Commit |
|---|---|---|
| D70 | Why a long table: a ranking the wide one cannot make | 41f9145 (2026-10-19) |
| D71 | Exercise 21 read again as a student | 4408091 (2026-10-19) |
| D72 | Exercise 20 read as a student | 74ce0a0 (2026-10-19) |
| D73 | Exercise 22 read as a student | 829cd56 (2026-10-19) |
| D74 | Exercise 21: four vectors, one line | 89d4043 (2026-10-19) |
| D75 | A result chip fits its code line | 71a4686 (2026-10-19) |

**Lecture 4 grows (2026-10-21 to 10-26)**

| # | Decision | Commit |
|---|---|---|
| D76 | Lecture 4 read with the one-idea lens | 7c10328 (2026-10-21) |
| D77 | Exercise 25 read as a second-year student | fe7e68a (2026-10-21) |
| D78 | Exercise 26 read as a second-year student | 457be54 (2026-10-22) |
| D79 | Exercise 30, a plot step by step; the strip says what each step added | 457be54 (2026-10-22) |
| D80 | Lecture 4 walked whole: as a student, as an expert, every button | 457be54 (2026-10-22) |
| D81 | Exercise 29: which plot for which question; four more kinds of plot | 457be54 (2026-10-22) |
| D82 | Exercise 30, panels: facet_wrap() | 6211022 (2026-10-23) |
| D83 | Plot settings say what they do | 6211022 (2026-10-23) |
| D84 | What aes() is for | 455a386 (2026-10-26) |
| D85 | Exercise 29 read as a second-year student | 5335379 (2026-10-26) |
| D86 | The third fill | f14c6d9 (2026-10-26) |
| D87 | The fourth fill: a fixed colour over groups | f14c6d9 (2026-10-26) |
| D88 | colour or fill on a line | 8c85c30 (2026-10-26) |

**The lab, then lecture 5 (2026-10-29 to 11-02)**

| # | Decision | Commit |
|---|---|---|
| D89 | A lab in RStudio on ESS Poland, published beside the trainer | 21fa8fd (2026-10-29) |
| D90 | The lab read and solved as a second-year student | 27176ef (2026-10-29) |
| D91 | Linear models: the engine, the model picture, exercise 33 | d3ffb7d (2026-11-02) |
| D92 | Exercise 34: why this line; squares on the residuals | ae604e1 (2026-11-03) |
| D93 | "To samo w Pythonie" beside the sandbox of exercises 33 and 34 | 2caa1d7 (2026-11-03) |
| D94 | Exercise 35: predict(); names in arithmetic | 2a1ffc6 (2026-11-03) |
| D95 | Exercise 36: categories in a model; relevel() | 2a1ffc6 (2026-11-03) |
| D96 | Exercise 37: summary() line for line; pt, pf, qt; matrices print | 2a1ffc6 (2026-11-03) |
| D97 | Exercise 38: two variables, parallel lines | 2a1ffc6 (2026-11-03) |
| D98 | Exercise 39: geom_smooth(method = "lm") | 2a1ffc6 (2026-11-03) |
| D99 | Lecture 5 walked as a student: hints fixed, summary(data.frame), ESS in 35, author's text notes | 3fe2b13 (2026-11-03) |
| D100 | Lecture 5 read as an expert: ESS users only, softer causal wording, p said precisely, str() like R | e20a943 (2026-11-03) |
| D101 | Step zero of lecture 5: exercises 33 (the data) and 34 (correlation); the models are 35-41 | fdb6cc2 (2026-11-03) |
| D102 | Lecture 5 read by a sociology student: terms in order, sample before p, cor(na.rm), pipe placeholder _ | 4a00e61 (2026-11-04) |
| D103 | All 41 exercises read asking why: thirteen unexplained steps explained, four new scenes | 07fd418 (2026-11-04) |
| D104 | Lecture 5 read asking what it is for: why a line, why straight, why lm() over group means | e4842b6 (2026-11-04) |
| D105 | Lecture 5 says why the pipe gives way to `$`: cor() is not a dplyr verb; lm() in a pipe; `$` on results | e78a2f7 (2026-11-05) |
| D106 | Student texts in full sentences: R² defined in 34, seventeen fragments rewritten across 41 exercises | cbacb79 (2026-11-05) |
| D107 | Diagnostic messages read like D106: thirteen fragments, untaught terms and dead ends rewritten | 1ffccdf (2026-11-05) |
| D108 | Fewer colons: 114 texts say it in words; a colon only before code, a list or a quote | f2f3764 (2026-11-05) |
| D109 | Lecture 6 (caret) planned as a hybrid; R's random numbers, sample() and poly() in the engine | d5ac574 (2026-11-10) |
| D110 | Exercise 42: a split into learning and test people, the misses drawn | d5ac574 (2026-11-10) |
| D111 | Exercise 43: RMSE, the error of forecasts in minutes, against the learning data and the plain average | d5ac574 (2026-11-10) |
| D112 | Exercise 44: overfitting; poly() models drawn as curves | d5ac574 (2026-11-10) |
| D113 | Exercise 45: cross-validation, one round by hand | d5ac574 (2026-11-10) |
| D114 | Lab 3 in RStudio: the model trained with caret; key local only | 3704323 (2026-11-10) |
| D115 | Exercise 42: what machine learning is, an interactive introduction; practice moves to 43-46 | 89a9a6e (2026-11-10) |
| D116 | Lecture 6: why a random draw, an arbitrary seed, what poly() adds, CV only measures; glm in lab 3 | 5c4beb4 (2026-11-10) |
| D117 | Exercise 45 opens with "why not a curve?"; poly() named as polynomial regression, still lm() | 782ffa9 (2026-11-10) |
| D118 | Lab 3 solved as a student on the live files; three confusing messages named on the page | 583d87d (2026-11-10) |
| D119 | Lecture 6 after an independent review: claims rerun over 200 splits; scene texts, the task of 45, lab questions 9 and 10; question 8 waits for R (Smart App Control blocks R packages on the PC) | 2f8be04 (2026-11-13) |
| D120 | The caret lab renumbered lab 2 (files, page, menu, notes, docs); old `lab/lab3.html` now 404 | 95a46b1, 8cd96b4 (2026-11-13) |
| — | Slope (nachylenie) named in exercise 35 and located in summary() in exercise 39 | 45ed004 (2026-11-16) |
| — | Why a model for one category: 38 says lm() adds nothing alone and points to 39 and 40; 40 says group means cannot hold age equal; p for sex in 39 sandbox | d5fba5c (2026-11-16) |
| D121 | Lab 2 is homework from start to finish: "Jak pracować" and "Gdy utkniesz" on the page, class/home tags gone | 6e98d18 (2026-11-16) |
| D122 | Lab 2 question 8: years of education (eduyrs) added to the ESS extract; lab 1 key on the Mac must say 19 columns | 0ed2928 (2026-11-16) |
| D123 | Lab 3: lab 2's analysis as an R Markdown report; page, starter, menu link; key knitted in WSL, local only | 2807024 (2026-11-16) |
| D124 | Lab 3 lecture as an .Rmd (lab3-wyklad) and the "Co robi Knit" page built from one real knit | 596ccec (2026-11-16) |
| D125 | The lecture explains itself: double-click shows the .Rmd lines with a note each (annotate-wyklad.py) | 4a14ad4, dbee841 (2026-11-17) |
| D126 | "Co robi Knit" explains every line on double-click, as the lecture does | f448290 (2026-11-18) |
| D127 | Lab 3 after solving it as a student: lecture part "Knit w RStudio", blank-line rule, five provoked messages | bea5977 (2026-11-18) |
| D128 | Lab 3 after an independent review: answers section, own seed (ziarno), nine questions, table caption, caret fallback, time | 128277c (2026-11-18) |
| D129 | Lab 3: "Ze skryptu do raportu" (move only lines with <-), models named m1/m5/mk, echo = FALSE does not hide output | ee086e3 (2026-11-19) |
| D130 | Lab 3: model report lab3-wzor (another question, double-click like the lecture) and a schematic of RStudio | 380658f (2026-11-19) |
| D131 | A chunk's label is not an object: notes of named chunks in lecture, model report and "Co robi Knit" | 43f07e1 (2026-11-19) |
| D132 | Naive questions answered: ::, # in text vs chunk, r in inline, no arrow before Knit; "Krótkie pytania" | c27bc9a (2026-11-19) |
| D133 | Lab 3 questions 5-6 name the table's columns; the seed stays off the page; poly() in 45 and sapply() in 46 said plainly | 907bdad (2026-11-23) |
| D134 | Session 7 agreed; stringr engine: Polish \b and \w, no 51-match limit, str_remove | d3f012b (2026-11-23) |
| D135 | Exercise 47: str_detect and str_count on real Sejm sentences; the capital-letter trap; lecture 7 opens | ef8cd61 (2026-11-23) |
| D136 | Exercise 48: a pattern is not a word; \\b against false friends ("osąd", "najrozsądniej"); one backslash | 9fa4ba6 (2026-11-23) |
| D137 | Exercise 49: removing brackets; a bare ( and the greedy pattern, 31 words instead of 37 | de935ab (2026-11-23) |
| D138 | Exercise 50: stringr inside dplyr; raw hits against hits per 100 words; module 8 built | 6445a0b (2026-11-23) |
| D139 | Captions say what a stringr call did (hits, pieces, characters); summarise names its columns | ec12907 (2026-11-23) |
| D140 | "Co widzi rvest" (lab/lab4-rvest.html): selectors on one real page, checked against rvest | 684e5e9 (2026-11-23) |
| D141 | Lab 4 (lab/lab4.html, lab4.Rmd, pobierz_sejm.R): a Sejm corpus from web pages, homework | d8d7ee9 (2026-11-23) |
| D142 | Lecture 7 as an annotated report (lab/lab4-wyklad.Rmd, lab4-strona.html) | da2efc1 (2026-11-23) |
| D143 | Lab 4 counts only what the speaker said: chair remarks and undelivered texts out, 133 speeches | d9701d3 (2026-11-24) |
| D144 | Exercise 44 answers "why not the absolute value?": MAE against RMSE scene, extra task RMSE minus MAE | d9701d3 (2026-11-24) |
| D145 | Session 8 opens with text cleaning: plan in docs/lecture-8-design.md, exercises 51-53 proposed | 51a0942 (2026-11-24) |
| D146 | Exercises 51-53 (lecture 8, module 13): words, stop list with the "nie" trap, forms of "sąd" | 51a0942 (2026-11-24) |
| D147 | Lecture 7 ends with words, keywords (tf-idf) and collocations of "krs"; exercises 51-53 move to lecture 7; session 8 is sentiment only | 2414d47 (2026-11-24) |
| D148 | Packages can be installed on the lab computers; lab 4 and lecture 7 add tidytext and stopwords to the install line | 5e72457 (2026-11-24) |
| D149 | Review of lecture 7 parts 10-12: "u" from "KRS-u" shown, titles cut from the left, Bonferroni count tied to the filter, new chunk for neo-KRS counts | f06bac3 (2026-11-24) |
| D150 | Lab 4 questions 10-11: keywords with tf-idf and significant neighbours of the student's own word; saving becomes question 12 | c495a2d (2026-11-24) |
| D151 | Session 7 re-timed for all lecture parts: live or ready per step, collocations get 23 minutes, a cut order that keeps the graded traps | 7ff3c7e (2026-11-24) |
| D152 | Exercise 54 "Częsta para to nie kolokacja": O11 against E11 for neighbours of "krs", the rare-word trap, answer "neo" | b059877 (2026-11-25) |
| D153 | Engine: summarise() evaluates arguments in order; setdiff, intersect, union, n_distinct, lengths, slice_max, slice_min | 52fe5cd (2026-11-26) |
| D154 | Collocations introduced: new exercise 54 on the 2x2 table and its names, old 54 becomes 55; lecture part 12 explains methods and compares five measures | 7e58ff2 (2026-11-27) |
| D155 | Engine: unknown string escapes stop as in R; stringr pairs strings with vectors of patterns | 186fb7e (2026-11-27) |
| D156 | Exercises 50-53 walked as a student: tables with the right answer accepted, exercise 51 asks for the words, precise messages; regex() and fixed() | 5f9e2e3 (2026-11-27) |
| D157 | Exercise 54: the 2x2 table of a collocation as a five-step diagram (window picture) instead of code; scene 7 computes E11 with three sums | b7df3ae (2026-11-30) |
| D158 | Exercise 55: O11 against E11 as bars, rows re-sorted by the ratio, threshold line; captions for sort(), str_split(), unlist(); exercise 51 names changed words | c305229 (2026-11-30) |
| D159 | Session 8 is dictionary sentiment: plWordNet-emo by lemma (udpipe), four exercises 56-59, lab 5 as homework; plan in docs/lecture-8-sentiment-design.md | 5701f39 (2026-11-30) |
| D160 | Exercise 56 "Słownik to złączenie": a lexicon is a join, 4 of 13 words scored, a code-free join diagram | 5701f39 (2026-11-30) |
| D161 | Exercise 57 "Forma czy lemat": 0 of 13 words by form, 4 by lemma; 3.6% against 11.5% on the whole day; udpipe's own mistakes | 85223cf (2026-11-30) |
| D162 | Exercise 58 "Kto tu jest pozytywny?": a greeting makes a hostile speech +1, without it −2; 520 of 3 252 positive hits on the day; round() caption | 635355f (2026-11-30) |
| D163 | Exercise 59 "Lista z tłumacza": the Polish NRC list scores "nie", "że", "bardzo"; which scored words are stop words | 3af88e8 (2026-11-30) |
| D164 | Lecture 8 checked like lecture 7: table answers accepted, != adres and the lexicon-only route caught, sources of the day numbers, definitions, repairs shown | 4d221ef (2026-12-01) |
| D165 | Lecture 8: a negation scene in 58, taps in 56-59, subset() in the engine, the "panie" lemma named | 437874d (2026-12-01) |
| D166 | Lecture 8 plan gets a cleaning part (decisions and their effect) and an analysis part on plots after LADAL; exercises 60-62 proposed | 7d841b1 (2026-12-01) |
| D167 | Exercise 60 "Decyzje przed liczeniem": stop, address and negation as columns, +4 becomes 0; lag()/lead() in the engine | 3593da8 (2026-12-01) |
| D168 | Exercise 61 "Słowa za wynikiem na wykresie": coord_flip, reorder, fill by sign on real word contributions; negative bars fixed in the engine | ac210a8 (2026-12-01) |
| D169 | Lecture 8 plan takes five points from Text Mining with R ch. 2: "miss" = "pani", two lexicons on one text, the pivot_wider pattern, the most negative speech, word clouds | ac210a8 (2026-12-01) |
| D170 | Exercise 62 "Debaty i mowy na wykresie": debates before/after cleaning, pivot_wider to speeches, 19 of 20 KRS speeches positive; signed values in the plot table | c4752a1 (2026-12-01) |
| D171 | Lecture 8 read as a student: denominator explained, terms defined where first used, if_else, one adres list, clearer table and join captions | 3f3e947 |
| D172 | Lecture 8 recomputed under the sense-aware polarity rule (14 294 lemmas); exercise 56 shows a real random sample of the lexicon | 3f3e947 |
| D173 | Lecture 8 opens with lemmatisation in R: new exercise 56 "Od tekstu do lematów", `udpipe()` answering from stored real output | 4d9ce22 |
| D174 | Lecture 8 read as a student after D172-D173: terms before use, no repeated lemma example, the 2.82 coincidence explained, no ranking on a 0.03 difference | e0cd21d |
| D175 | Lecture 8 read by an expert: udpipe's contracted-word rows, stop list by lemma or form, "nie" out of the count, ten forms of address, `values_fill = 0`; 61 and 63 recomputed | 361dde0 |
| D176 | Lecture 8 read as a student, an expert and a lecturer: the extreme speeches of 63 read (topic words, not length), the opening question and the closing lesson, join and shift syntax explained, the 90-minute plan from the trainer | fc719ad |
| D177 | Lecture 8 answers the questions the trainer leaves: new exercise 64 "Czy wynik mówi prawdę?" (frequency, senses, length, speakers, NRC, topic words), the ranking moving in 61, design doc 7a | a979532 |
| D178 | Lecture 9 planned: topic modelling as a hybrid, exercises 65-72 on the site, lab 6 at home with topicmodels on the 133 speeches; plan in docs/lecture-9-topics-design.md | 774c04c |
| D179 | Lecture 9 begins: exercise 65 "Czym jest model tematów?" (six real sentences, k = 2, topics and mixtures), the new `topics` picture, the topicmodels functions answer with one message | 5779589 |
| D180 | Exercise 66 "Tabela dokument × słowo": `count()` and `pivot_wider(values_fill = 0)` on the six sentences, 80% zeros (97.5% on the whole day), the NA trap; comparing a whole data frame or `is.na()` on one points to `unlist()` | 0c5070e |
| D181 | Exercise 54 rebuilt: opens with real collocations of the day, counts O11 and E11 for "trybunał konstytucyjny" on four real sentences, the task asks E11 for "krs"; why E11 = R1 · C1 / N is said | 0c5070e |
| D182 | Exercise 56 "Kolokacje z pakietu": quanteda `tokens_keep(window =)` around "krs" and `textstat_keyness()`, stored real output for 18 settings (split_hyphens × window 2/5/10 × lr/chi2/pmi); later exercises move up by one | 2ebad42 |
| D183 | Exercise 68 "Stop lista korpusu": document frequency with `distinct() |> count()`, the politeness forms after stopwords-iso, the lemmas in more than half of the 133 speeches, the threshold as a decision | 6712ce2 |
| D184 | Exercise 69 "Części mowy": udpipe's `upos` with `%in%`, the speaking topic of variant C, the trap of the dropped proper nouns ("Bodnar", "krs", "pis"); variant D includes PROPN | 223e521 |
| D185 | Exercise 70 "Pary słów: n-gramy": `lead()` within `group_by(zdanie)`, `paste()` and `count()` on three real sentences, a three-word name as two pairs, O/E of the day's pairs, 41% false pairs when stop words go first | d7b7cb6 |
| D186 | Exercise 71 "Jeden krok w środku modelu": one Gibbs step for "rada" (p 0.21 / 0.79, `runif()` draws topic 2), alpha 0 and 50 / k as the trap, the task asks p[1] for "mandat" (0.285) | 8cf01ba |
| D187 | Exercise 72 "Co model oddaje: beta i gamma": the stored result of the lab's model, top words by `slice_max()`, shared words, a speech as a mixture, 88 of 133 mixed, debate × topic; the task asks the budget share (26 / 27) | 24fea53 |
| D188 | Exercise 73 "Wybory badacza: k i ziarno": six stored models (k = 3, 4, 6; seeds 2026 and 7) as debate × topic tables, both budgets always together, perplexity that never turns; the task counts KRS topics with at least 5 speeches at k = 6 (3) | 3e66480 |
| D189 | Lecture 9 fixes after a student and an expert audit: stop-list framing, `delta` for the word prior, two wrong diagnoses (68, 71), smoothing of 43%, ordered topic columns, seed changes the split, perplexity defined, lab call with iter and burnin, lead()/lag() caption and dplyr badge | 3f62686 |
| D190 | Lecture 9, second audit round (student, expert, instructor): the word factor in the Gibbs step, alpha as the cause of mixed speeches, seed splits the coal debate, threshold rule, starter and more diagnoses in 66, 69, 71, 72, lab 6 order | b11dd0b |
| D191 | Lab 6 in RStudio: a topic model on lab 4's table (udpipe, stop list, content-word pairs, parts of speech, LDA), question page, starter, menu link; key local | 6516052 (2026-12-11) |
| D192 | The topic lab replaces lab 4 (rvest): lab/lab4.html, lab4.Rmd, pobierz_mowy.R builds sejm_mowy.csv; old lab 4 key archived locally | 6516052 (2026-12-11) |
| D193 | Lab 4 fixes after three student runs; trainer opens exercise N from #N | 69fade6 (2026-12-11) |
| D194 | Exercise 70: `lead()` first on the bare column, the table built in setup only | b89e659 (2026-12-11) |
| D195 | Exercise 70: pair counting in one short pipe; says why "rada" counts twice | 425763a (2026-12-11) |
| D196 | Exercise 70: two overlapping pairs are one trigram; trigram chip with `lead(lemat, 2)` | bb3c72b (2026-12-11) |
| D197 | Exercises 60 and 62: shift with `lag()` instead of `c(NA, x[-n])`; comma decimals | 64413ec (2026-12-14) |
| D198 | Exercise 60: negation as problem, then `lag()`, then the plus with "nie" next to it | b47be9a (2026-12-14) |
| D199 | Exercise 60: mirrored "L"s in the lag() table read trigrams; new `show.shift` | f3ada26 (2026-12-14) |
| D200 | Lecture 10 (QCA) starts: exercise 74 "Zbiór zamiast zmiennej", module 16, Lipset data | 18ac050 (2026-12-17) |
| D201 | Lecture 10 plan rebuilt from zero with the R of the course; 7 exercises, no new engine | 79f0a03 (2026-12-17) |
| D202 | Exercise 74 rewritten: the data set, the empty corner of the plot, why not regression | 79f0a03 (2026-12-17) |
| D203 | Exercises 75-80: QCA from zero with the R of the course, why before how | 5d52944 (2026-12-17) |
| D204 | Lecture 10 after the audit: truth table on DEV, URB, STB, honest case against regression, coverage formula, two-way table() error | 8019929 (2026-12-17) |
| D205 | Lecture 10 after blind audit rounds 2-8: checks read the student's own code, chance answers rejected, honest asymmetry, engine fixes (lm logical y, &&, ungroup, summarise .groups) | 7311945 (2026-12-18) |
| D206 | Lecture 10 after audit round 9 (Haiku and Sonnet students): check bugs in 74-79, clearer terms, no outcome-driven STB | 3d9cc84 (2026-12-18) |
| D207 | Lecture 9 after audit round 4 (Haiku and Sonnet students, Opus expert): check bugs in 68 and 73, "lab model" labels, alpha evidence, O/E ceiling, lab 4 notes | 253de0f (2026-12-18) |
| D208 | Lab 4 after a Haiku student run: O/E column named, progress line in the data script | a513d2d (2026-12-18) |
| D209 | Exercise 71: an animation of Gibbs sampling and one step in five clicks before any code, half the code, a task that changes one pair | b97542e (2026-12-21) |
| D210 | Exercise 71 after a Haiku student (6/10): the sentence to count is drawn above the task, why the model draws, captions for `runif()` and `ifelse()` | f803fe5 (2026-12-21) |
| D211 | Lecture 9 after audit rounds 5-6 (Opus 88, Sonnet 94.5, Haiku 73; goal 90 each, round 7 paused): terms under the sentences, a reading scene in 72, the choice of k and a new task in 73, checks in 68, engine messages | 9938c3b (2026-12-22) |
| D212 | Lecture 9 after audit rounds 7-15 (Opus 90, Sonnet 94.5, Haiku 80; the author accepted 80 for the weak student): exercise 71 one question per scene, a new task in 73, pictures of tables over 40 rows no longer show rows of NA, `count(wt = )` | committed, not deployed |

## 5. State on 2026-10-26

**Published.** Commit `8c85c30` (D88) is live; the live file's SHA-256 equals the local
`dist/r-trainer.html`. All 32 exercises were walked on the live site after their last
change, with 0 console errors.

**Exercises and their files** (`src/lessons/index.js` holds the order; numbers are
assigned at load, so a new exercise renumbers the ones after it):

| Lecture | Lesson ids in order |
|---|---|
| 1 | `vectors`, `types`, `vectorised`, `missing`, `subsetting`, `factors`, `levels`, `factorNumbers`, `tables`, `factorTable` |
| 2 | `filtering`, `selecting`, `mutating`, `arranging`, `grouping`, `counting`, `pipeline` |
| 3 | `recoding`, `percentages`, `crosstab`, `battery`, `joining`, `missingData`, `reporting` |
| 4 | `plotFirst`, `plotCount`, `plotFill`, `plotOrder`, `plotTypes`, `plotFacets`, `plotReport`, `plotBuild` |

These are the exported names; the `id` inside each file is kebab-case (`plot-types`),
and that is what `openLesson()` and `{ćw:id}` cross-references use.

**Suites** (`node test/run-all.mjs`):

| Suite | Result |
|---|---|
| syntax (parse trees vs R) | 31/31 |
| eval (console output vs R) | 150/150 |
| paired dplyr / stringr / ggplot vs base R | 154/154, 27/27, 84/84 |
| behaviour | 67/67 |
| lessons | 854/854 |
| pictures | 7 216 sub-expressions, 51 survey pictures, 43 table stages, 380 goal comparisons, 0 problems |
| plots | 227/227 (519 drawings, 163 plots from the lessons) |
| glossary | 314/314 |
| people | 46/46 |
| bundle | 242 steps, 14 extra tasks, 11 shared-computer checks, 0 problems |
| i18n | 1 033 keys, all used and present |

**Review status.** Lectures 3 and 4 were reviewed exercise by exercise "as a
second-year student" (D54-D63, D66, D71-D73, D77, D78, D85) and each as a whole, as a
student and as an expert, on the live site (D67, D68, D80). Exercise numbers in older
records are the numbers of their day: inserting the missing-data exercise (D65) and
the plot exercises (D79, D81, D82) shifted the ones after them. Lectures 1 and 2 were
reviewed lesson by lesson on 2026-10-01 to 10-04, before that review format existed.

**Files outside git, on purpose.**

- `docs/oral-script.md`, `docs/oral-script-basics.md`: the teacher's oral script
  (listed in `.git/info/exclude`). Covers lectures 1 and 2.
- `docs/wyklad-2-dplyr.md`, `docs/wyklad-2-tekst.md`, `docs/wyklad-3-analizy.md`,
  `docs/wyklad-3-tekst.md`: lecture notes and textbook-style texts in Polish for the
  teacher. Untracked; never `git add` them.
- `srodowisko-r-w-badaniach-socjologicznych-hifss-i4-17992-25-6.pdf`: the syllabus.
- `.snapshots/`: tarball rollback points from before git (gitignored).
- `dist/`: the build (gitignored; CI builds its own copy).

Lecture 4 has no teacher text yet (see section 10).

## 6. How the author and Claude work

The author is the domain expert and the final judge of pedagogy. Claude builds, reviews
first, and verifies. The author often sends short commands; this is what they mean.

| The author says | What happens |
|---|---|
| "проверь упражнение N как студент второкурсник" | Read every scene sentence, caption, chip and message of exercise N. Click the code. Type 10-20 plausible answers through the page's own check: other right routes, what lecture 1 taught (`table()`, `$`), real functions the trainer may lack, typos, the commonest slip. Report numbered findings (clear / unclear / misleading message / right answer refused / engine fault), each with a proposal. Change nothing yet. |
| "да, делай все N" / "делай" | Make exactly the proposals approved, add tests, run all suites, build, check in the local browser, write the D-record, update README if counts changed. Report, and wait. |
| "отправляй" (or "jnghfdkzq") | The release procedure (section 7), ending with a walk of the changed exercises on the live site. |
| "отправляй и сразу проверка на живом сайте" | The same; the live walk is the point. |
| "проверь лекцию как студент и как эксперт" | The whole lecture as one story: does each exercise need the one before, is anything taught twice or never. Then usability: every button, phone width. |
| "сделай текст лекции" / "обнови конспект" | Polish text for the teacher in `docs/wyklad-*.md`, plain style, every code example run through the engine. Not committed. |
| A screenshot with one line ("тут иконка наслоилась") | A visible defect: fix it, measure it in the browser, report. No proposal round. |
| "мне кажется стало сложнее", "давай подумаем как упростить" | A pedagogy change: propose the one-sentence idea and what will be cut, wait for an answer. |

**What the author asks for again and again**

- Say what a new function is for, and instead of what, before how it works.
- Show the problem before its cure: what goes wrong without `levels`, without `c()`.
- Open every exercise with a research question and a before-and-after picture.
- Show a trap together with its repair, and name the good habit in one line.
- Accept right answers written another way (rounding, extra columns, decorations,
  an equivalent function).
- Concrete survey data from sociology, not `x` and `y`.
- Few words. Basics go into the "Ściąga" glossary, not into extra scenes.
- When the author offers an intuition ("one grouped vector is easier than four"),
  build exactly that, in its plainest form.

**Language and style.** Russian with the author; English in code, docs, commits; Polish
for students. No em dashes and no colon-heavy phrasing anywhere the author or students
read. Name things, use real numbers, keep sentences short. The author is a sociologist
and teaches the course; explain engine matters in plain words.

**Autonomy.** The author has twice asked for long unattended runs ("не останавливайся
пока не дойдешь до финального результата"). Then: fix what can be fixed on the way,
keep a list, and stop with a summary at the agreed bar. Publishing still
waits for "отправляй" unless the request itself says to publish.

## 7. Release procedure

Only after "отправляй". Every step, every time.

1. **All suites and the build.** `node test/run-all.mjs` (needs local R for the three
   `diff-*` suites), then `node build.mjs`.
2. **Stage by name, never `git add .` or `-A`.** List the changed files from
   `git status --short` and add only those. The untracked teacher files and the
   syllabus PDF (section 5) must stay out.
3. **Scan the diff for secrets** before committing: `git diff --cached | grep -iE
   "(api[_-]?key|token|secret|ghp_|sk-[a-z0-9]{10}|password)"`. Abort on any hit.
4. **Commit** with a plain English subject that names the exercise and the D-record,
   ending with the attribution line the session asks for. Push to `main`.
5. **Wait for the deploy**: `gh run list --limit 1`, then `gh run watch <id>
   --exit-status`.
6. **Compare the live file with the build**: the SHA-256 of
   `curl -s https://i-sulzhi.github.io/r-krok-po-kroku/` must equal that of
   `dist/r-trainer.html`.
7. **Walk the changed exercises on the live site** in the built-in browser:
   - type a test name ("Test D88") on "Kim jesteś?";
   - drive the page through `window.app`: `openLesson(id, { step })`,
     `lessonView.goTo(n)`, `lessonView.live.select(node)`, click `.ls-chip`
     elements, type into the task textarea and call `lessonView.check()`;
   - read captions and messages as text, then look at one screenshot;
   - check the console for errors;
   - for layout changes, also at 375 px width with the chip audit (every result chip
     within its line and reachable).
8. **Clean up.** Menu "Usuń moje dane z tego komputera" → "Tak, usuń". Remove the
   anonymous keys `r-trainer.place.*:anon` and `r-trainer.progress.*:anon`. Never
   touch other projects' keys on the same origin (`liczby-z-internetu.people.v1`,
   `analiza-trendow.people.v1`). Reset the viewport if it was changed.
9. **Report** in Russian: what is live, which commit, what was checked on the live
   site, what could not be checked.

## 8. Lessons learned

The general form of these lessons is in the skill `interactive-lecture` (SKILL.md and
`references/pitfalls.md`, about 90 defects with the rule that prevents each). Here they
are as they happened in this project.

### 8.1 Pedagogy

- **One idea per exercise, and my fixes add ideas.** Twice the author said an exercise
  "got harder" after my rework: the `if` scene in exercise 18 (four lines, an error and
  a long diagnosis; D50-D52) and the battery in exercise 21 (vector picking, a subtle
  `arrange()` point, six institutions, missing ratings, sixteen near-misses; D70-D74).
  Both times the fix was the author's own plainer intuition. Before any pedagogical
  change, write the idea in one sentence and list what is cut. Count ideas afterwards.
- **A cost the learner can count beats an argument.** Four lines of `mean()` against
  one; a nested call read inside out against the same chain with `|>`; `if` for one
  person against `if_else()` for eight rows.
- **The question must need the tool.** A wide summary answered "which institution is
  trusted most" at a glance, so it could not motivate long tables. A ranking that
  differs between women and men could (D70, D74).
- **Problem before cure.** The author could not see why `levels` exists until the
  exercise showed what goes wrong without it (D28).
- **Code-free first contact.** Factors open with a questionnaire beside what R holds;
  dplyr verbs open with one table before and after (D27, D29). Students know surveys
  and spreadsheets; start there.
- **A trap is shown with its repair**, and the habit gets one line ("the narrowest
  condition first", D56, D59). A trap alone teaches the trap.
- **Right answers written another way are accepted.** A refused right answer costs
  trust: decorated plots (D62), rounding, an extra `n`, `paste0` labels (exercise 31).
  But a wrong idea that happens to look right is refused: a fixed `fill` over groups
  passed as "the same plot" until D87.
- **The same word in different places means different things.** `fill` inside
  `aes()`, in `geom_bar(fill = ...)`, in `scale_fill_manual()` and on a line (D84,
  D86-D88). Showing them side by side taught more than any sentence.
- **Moving material keeps exercises small.** Missing values moved out of exercise 21
  into the missing-data exercise; `coord_flip()` and colour scenes became chips;
  basics went to "Ściąga" instead of scenes.

### 8.2 Engine and checking

- **The trainer must behave like the real package, including where the package
  surprises.** Until D88 the engine coloured lines by `fill`, which real ggplot2 does
  not. The lessons looked fine; the engine taught a falsehood. When a lesson leans on
  a behaviour, check it against the package documentation, and say in the record when
  the package itself could not be run.
- **Probe what a beginner types, not what lessons contain.** A student walk found that
  one `=` in `filter()` and verbs ignoring `group_by()` were broken though every
  lesson passed (D35, D37). For a new verb: grouped, with NA, with a typo, with `=`
  for `==`, the column in quotes, the wrong letter case.
- **An error belongs where R raises it.** Too few colours in `scale_fill_manual()` was
  thrown while drawing and crashed the task check; R complains when the plot is
  built, so it moved to the `+` (D86).
- **Strict and lenient comparisons are different functions.** `plotsMatch` (is this
  an acceptable answer) and `plotsEqual` (is this the same plot) were once changed
  together by one edit; a plots test caught it.
- **Captions must be true in context and in both themes.** "Both lines are black" was
  true in the light theme and false in the dark one, where the ink is white (D88).
  Name colours only when the picture really has that colour.
- **Every number in a text is a tested fact.** A success message once said 4 where the
  data gave 5. Numbers in captions, messages and success lines are listed with the
  code that computes them (`FACTS` in `test/lessons.mjs`).
- **Text budgets are enforced** (`BUDGET` in `test/lessons.mjs`: title 32, scene 90, prompt 130, hint 110, message 130, success 60, note 120) and
  each overflow was a sign that a sentence carried two ideas.

### 8.3 Verification

- **Suites pass, the browser still finds things.** The pre-publish walk as a student and
  as a teacher found a solved task wiping its code and a teacher unable to reach the
  check without inventing a name (2026-10-01). A CSS class name (`gp-box`) collided
  with a container rule and only the browser showed it (renamed `gp-bp-box`). An
  overlapping table icon reached the live site and the author spotted it on a
  screenshot. Walk the built file every time pictures or layout change.
- **Mutation-check every new guard once.** Restore the old behaviour and watch the new
  test fail (D88: restoring `linesOnly ? (colourAes || fillOnly) : fillOnly` fails the
  plots test). A check that cannot fail is decoration. Run the mutation with the right
  path: a quoted wrong path once gave "0 failures" for the wrong reason.
- **The live site is checked, not assumed.** Hash equality first, then a walk of the
  changed exercises, then cleanup of the test person.
- **Look in both themes.** The dark theme exposed the colour-name caption (D88).
- **Phone width is measured, not eyeballed**: paired arrows and their cards, the facet
  thumbnail in a code chip, result chips inside their line (D75, D80).

### 8.4 Process

- **One exercise at a time, shown before the next.** A whole lecture built in one go
  repeats one mistake N times. Lecture 3 was built this way; lecture 4's first five
  exercises were not, and needed the one-idea re-read (D76).
- **Proposal, then "делай", then "отправляй".** Pedagogical changes are proposed with
  the one question that needs the author. Visible defects are fixed directly.
- **The decision log is the project's memory.** Every change gets a D-record (what,
  why, verified, left out). Sessions run out of context; the log and this handoff are
  what survive.
- **Teacher materials drift.** The oral script and lecture texts describe exercises;
  when an exercise changes, they go stale. They were refreshed on request ("обнови
  конспект"), not automatically.
- **Reflection pays.** On 2026-10-21 the author asked what was learned; the result
  (the skill update and the memory `teaching-one-idea`) changed how lecture 4 was
  reviewed.

### 8.5 My recurring mistakes, to watch for

- Adding an explanation, scene, trap or message when asked for clarity.
- A clever, true argument where the author's simple one was enough.
- Captions that are right in general and wrong here (a colour name, "alphabetical"
  where the order was set by hand, "a trap" where the conversion is correct).
- Editing two similar functions with one replacement (`plotsMatch` and `plotsEqual`).
- Throwing an error at draw time that belongs at build time.
- Trusting the scratchpad across days: it is cleared; recreate helper scripts or use
  inline `node -e`.
- Forgetting the dynamic i18n prefixes (`fx.gg.legend.`, `fx.arg.`) when adding keys
  built at run time; the i18n suite then reports them as unused or missing.

## 9. Gotchas

- **Never `git add`** `docs/wyklad-2-dplyr.md`, `docs/wyklad-2-tekst.md`,
  `docs/wyklad-3-analizy.md`, `docs/wyklad-3-tekst.md`, the syllabus PDF, or
  `docs/oral-script*.md`.
- **Never touch other projects' localStorage keys** on the same origin
  (`liczby-z-internetu.people.v1`, `analiza-trendow.people.v1`). The trainer's own
  keys start with `r-trainer.`.
- **The R oracle has no tidyverse.** dplyr, tidyr, stringr and ggplot2 are compared
  with base-R equivalents (`test/cases-*.txt`); ggplot2 behaviour that base R cannot
  express is taken from the package documentation and said so in the D-record.
- **Run the oracle under `LC_ALL=en_US.UTF-8`**, or Polish strings come back escaped
  and every comparison fails for the wrong reason.
- **The build refuses Cyrillic and control bytes.** A Russian word in a comment or a
  string stops it; that is intended (D9).
- **Adding an exercise** touches: the lesson file, `src/lessons/index.js` (order),
  `LESSON_COUNT` in `test/bundle.mjs`, the README table and counts,
  `docs/curriculum.md`, and every hand-written exercise number (use `{ćw:id}`
  cross-references instead).
- **Adding run-time i18n keys** (built from a prefix plus a value) needs the prefix
  declared in `test/i18n-coverage.mjs` (`fx.gg.legend.`, `fx.arg.`).
- **Plot comparisons**: `plotsMatch` is the lenient answer check (decorations allowed,
  bars compared by centre); `plotsEqual` is strict. Both go through `facetsAlike`.
  Edit one at a time.
- **On points and lines only `colour` paints** and gives a legend; `fill` only makes
  groups (D88). A fixed `fill` over groups is not a decoration (D87).
- **The nexus root is not a git repo.** Only this folder is. The scratchpad is cleared
  between days.
- **Test people.** Every browser check creates one; delete it through the menu and
  remove the `:anon` keys, locally and on the live site.

## 10. Open threads

- **Lecture 5, linear models** (started 2026-11-02 on the Windows PC, D91). The plan for
  all seven exercises (33-39), with data and every number checked in R, is
  `docs/lecture-5-design.md`; its section 9 holds five questions for the author. Built:
  the engine core (`src/core/builtins/models.js`), the model picture
  (`src/ui/viz/model.js`) and all seven exercises, 33-39 (D91-D98). Next: Python
  panels for 35-39 when the author asks, the lecture walked whole as a student and as
  an expert, then lab 2 (plan, section 7; questions 9.2 and 9.3 are still open). On the Windows PC, R 4.6.2 has dplyr, tidyr, ggplot2
  and haven, so ggplot2 can be checked for real there; the preview server is
  `C:\code\.claude\launch.json` ("r-trainer", port 8127, outside the repo).
- **Python beside R** (D93). Exercises 33 and 34 show statsmodels and scikit-learn lines
  under the sandbox (`src/lessons/python.js`); the author wants it for the linear-model
  exercises, so 35-39 should get panels too. `test/diff-python.mjs` checks them in real
  Python: set `PYTHON` to an interpreter with pandas, statsmodels and scikit-learn (on
  the Windows PC the global one lacks statsmodels and Smart App Control blocks the
  newest pandas and scikit-learn: use the pinned versions in a venv).

- **Lab 2 in RStudio (caret)** (built 2026-11-10, D114; renumbered from lab 3, D120; homework from start to finish, D121):
  `lab/lab2.html` and `lab/lab2.R`, served at `lab/lab2.html` and linked in the menu as
  "Laboratorium 2 w RStudio". The key `lab/lab2-klucz.R` and the numbers `lab/PLAN2.md`
  exist only on the Windows PC (`.git/info/exclude`; the repo is public). The Mac needs
  `install.packages("caret")` to run them. The linear-models lab planned in
  `docs/lecture-5-design.md`, section 7, was not built; the caret lab took its number.
  Question 8 uses years of education (`eduyrs`, D122), added to `lab/ess_polska.sav`
  (now 19 columns). **To do on the Mac:** lab 1's key, question 1, answers 19 columns;
  pull the new `.sav` before running any key.
- **Session 7, rvest + stringr (planned 2026-11-23)**: `docs/lecture-7-design.md`. Corpus:
  Sejm transcript of 2023-12-20 (133 speeches after cleaning, D143). RCrawler and polite are off
  CRAN. The trainer has no stringr exercises yet. The author took the recommendations (section 12).
- **Lab 3, RMarkdown (built 2026-11-16, D123)**: `lab/lab3.html` and the starter
  `lab/lab3.Rmd`, linked in the menu; plan `docs/lab-3-design.md` (decisions in
  section 11). Lab 2's analysis becomes a knitted report with numbers from inline code;
  no trainer exercises. The key `lab/lab3-klucz.Rmd` and `lab/PLAN3.md` (numbers and
  provoked messages) are local only; knit them in WSL on the PC or on the Mac. The
  lecture part (25 min, live) is section 7 of the plan; its demo files are in
  `docs/rmd-demo/`, with the knitted HTML kept as the fallback. The written lecture is
  `lab/lab3-wyklad.Rmd` (knitted to `.html`) and "Co robi Knit" is `lab/lab3-anatomia.html`,
  generated by `lab/tools/make-anatomia.py` (D124). The served lecture is annotated by
  `lab/tools/annotate-wyklad.py` (D125): knit to `lab/tools/lab3-wyklad.knit.html`, then run it.
  The model report `lab/lab3-wzor.Rmd` (D130) goes the same way: knit to
  `lab/tools/lab3-wzor.knit.html`, then `annotate-wyklad.py wzor`.
- **R on the Windows PC runs in WSL Ubuntu** (set up 2026-11-16), because Smart App
  Control blocks every Windows R package with compiled code. Ubuntu 26.04, R 4.5.2
  from Ubuntu's packages (`r-cran-*`: caret 7.0.1, haven, dplyr, ggplot2, rmarkdown,
  knitr), pandoc 3.7, locale `pl_PL.UTF-8`. Run from PowerShell with
  `wsl -e env LANGUAGE=pl LC_ALL=pl_PL.UTF-8 Rscript /mnt/c/...`; repo paths are under
  `/mnt/c/code/`. The test suites still use Windows R 4.6.2 (base R only, unaffected).
- **Lab 1 in RStudio on ESS Poland** (published 2026-10-29, D89, D90): live at
  https://i-sulzhi.github.io/r-krok-po-kroku/lab/ (page, `lab.R`, `ess_polska.sav`,
  `regiony.csv`, copied to `_site/lab/` by the Pages workflow). Solved as a student
  from the page alone and once in a real RStudio; all answers match the key. The key
  `lab/lab-klucz.R` and `lab/PLAN.md` stay local (answers; the repo is public), the
  ESS download stays in `lab/data/` (gitignored, licensed). Open for the author:
  link `/lab/` directly in Moodle (the menu item sits after 32 exercises), packages
  on the lab computers. Hosting the ESS extract was settled with the author on
  2026-10-29: it stays on the site (CC BY-NC-SA 4.0 allows it; D90).

Nothing is half-done in the code: the tree is clean and the live site matches the
build. What remains is a list of possible next steps, none started.

- **Teacher text for lecture 4.** Lectures 2 and 3 have Polish lecture notes and a
  textbook-style text (`docs/wyklad-2-*`, `docs/wyklad-3-*`); lecture 4 (ggplot2) has
  neither. The lecture 3 text ends by pointing to "the next chapter".
- **The oral script** (`docs/oral-script.md`) covers lectures 1 and 2 and the report.
  It was not extended to lectures 3 and 4.
- **Lectures 1 and 2 never had the "as a second-year student" review** in its current
  form (10-20 typed answers per exercise). The format found something in every
  exercise of lectures 3 and 4.
- **Exercises 30-32 had no single-exercise review** of their own; they were covered by
  the full lecture 4 walk (D80) and later fixes.
- **The look of plots was never laid beside real ggplot2.** Colours are ggplot2's hue
  palette written out by hand, axis breaks are `pretty()` with corrections, the grey
  panel is drawn from memory (`docs/testing.md`).
- **The remaining curriculum** (`docs/curriculum.md`): level order and frequency tables,
  functions and loops, the stringr module. Not requested since lecture 4 began.
- **Deferred on purpose:** a "predict first, then see" mode for the dplyr verbs (raise
  only if the author asks); real accounts with a server (rejected for data protection,
  D36).
