# Architectural decisions

Short records of choices that would be expensive to revisit. Each says what was
decided, why, and what it costs.

## D1 — Own interpreter, not WebR

**Decided:** implement a tracing interpreter for a subset of R in JavaScript.

WebR runs the real R in WebAssembly, and it was the obvious candidate. It was
rejected because the product is not "run R in a browser" but "show what R does
between the input and the output". WebR executes inside compiled C with no hooks:
it can report that `c(1, "a")` is `c("1", "a")`, but not when or why the double
became a character. It also costs ~30 MB, which breaks offline single-file delivery.

**Cost:** we support a curated subset. Unsupported syntax must fail with a clear
message (see `builtins/index.js`, `KNOWN_UNSUPPORTED`) rather than silently
misbehaving. Real R is retained as a test oracle instead.

## D2 — Events carry data, never prose

**Decided:** trace events hold structured payloads only; wording lives in a separate
explain layer.

Keeps the language of the interface (currently Russian) out of the engine, so the
trainer can be re-worded or translated without touching semantics, and so the same
event can be rendered differently in a tooltip, a caption, and a lesson.

## D3 — Immutable values, explicit copies

**Decided:** R values are frozen; every modification builds a new value.

R's copy-on-modify then falls out of the design rather than being a special case,
and each copy is an observable COPY event we can animate. We do *not* implement R's
reference-counting optimisation: we always copy. That is slower and pedagogically
more honest -- the copy is the thing worth seeing.

## D4 — Eager argument evaluation

**Decided:** function arguments are evaluated before the call, not lazily.

Real R uses promises. Laziness is invisible in beginner code and would add a layer
of indirection to every call diagram. Revisit only if a lesson needs `substitute()`
or missing-argument semantics.

## D5 — Verified against real R, not against intuition

**Decided:** correctness claims are backed by differential tests against the system
`R` binary (`test/diff-syntax.mjs`, `test/diff-eval.mjs`).

Printing rules especially are full of non-obvious behaviour (one decimal width per
vector; scientific notation chosen by *width*, not magnitude; strings left-aligned
while numbers are right-aligned). Every one of those was found by the oracle, not by
reasoning. The oracle must run under `LC_ALL=en_US.UTF-8` or Cyrillic test strings
come back as escaped bytes.

## D6 — Modular source, single-file delivery

**Decided:** develop as ES modules; ship one inlined HTML file.

Students download one file and open it -- no install, no server, no internet. The
build step (`build.mjs`) inlines everything.

## D7 — Two languages, keys not sentences *(superseded in part by D9)*

**Decided:** Polish is the default (the syllabus sets the course language), Russian is
available from a switch. Every user-visible string lives in `src/i18n/`, and errors
carry a message *key* plus parameters instead of a finished sentence.

Rendering is lazy, so switching language re-translates text that was produced before
the switch, including an error already sitting in the console.

Two consequences that are easy to get wrong later:

- **`RError` must call `super()` with no argument.** Passing the key to `super(key)`
  defines an *own* `message` property, which shadows the getter and freezes the text
  in whatever language was active when it was thrown.
- **Diagnosis matches on `error.key`, never on the rendered text.** Text matching
  worked while everything was Russian and would have failed silently in Polish.

`test/i18n-coverage.mjs` fails if the dictionaries drift apart in keys or in
placeholders, so a half-translated build cannot ship.

## D8 — Scope follows the syllabus, and stops where honesty requires

The course (HIFSS.I4.17992.25, *Środowisko R w badaniach socjologicznych*) is about
ten packages, not about base R. The trainer therefore covers:

- **Topic 1** directly -- R's specifics, "zalety i ograniczenia"
- **Topics 2 and 10** (tidyverse verbs, stringr) as the visual layer under them
- everything else *indirectly*, by teaching the base-R mechanics that leak through
  every package: coercion, recycling, NA, factors, copy-on-modify

It deliberately does **not** attempt caret, QCA, Shiny, RCrawler, sentiment or topic
modelling. Those belong in real RStudio, and simulating them would teach a fiction.
Unsupported calls say so plainly (`KNOWN_UNSUPPORTED`) rather than failing obscurely.

---

*D9-D13 were taken in the 2026-09 redesign ("less text, more visualisation; Polish
text; the student should look, click the code and understand"). Working notes:
`docs/redesign-2026-09.md`. D7 is superseded in part by D9: the key-based messages
and the plural rules stay, the second language and the switch are gone.*

## D9 — Polish only

**Decided:** the trainer speaks Polish, the course language. The Russian
dictionaries, lesson texts and the language switch are removed.

A second language doubled every text change and hid bugs: hard-coded Russian labels
shipped inside the Polish interface in three panels, a CSS `content:` string and a
default argument name -- none of them caught while both languages existed, because
each looked plausible in one of them. The build now refuses a bundle containing
Cyrillic text (regex ranges that need Cyrillic letters use `\u` escapes). The i18n
layer stays: it is still where every visible string lives, errors still carry keys,
and Polish still needs three plural forms after a number.

## D10 — The code is the interface

**Decided:** every sub-expression of every example is clickable. Pointing at a piece
of code shows, on the stage, what that piece evaluated to and how; clicking the same
place again climbs to the enclosing expression.

This replaces the global step player (a timeline of 10-20 frames, most of them name
lookups, filtered per lesson by a `focus` list). Choice is now spatial -- the student
decides what to look at by pointing at it -- and time lives inside a picture (the
cell-by-cell animation of `oceny * 20`). "Kolejność R" still walks the evaluation
order, inside out, for anyone who wants the sequence.

## D11 — The engine records what every sub-expression was worth

**Decided:** `Interpreter.eval` reports each node's value to an evaluation log
(`src/trace/evallog.js`): the value, the parent evaluation, and the window of trace
events emitted while it ran. A node evaluated many times (`mean(wiek)` inside a
grouped `summarise()`, a loop body) keeps one entry per evaluation, capped at 5 000.

The UI derives everything from the log -- hover values, the chain of a pipe, "grupa
Gdańsk · 1 z 3" -- and never re-evaluates. It is the same rule as D2: the engine
narrates, the interface draws. Only traced runs build a log; answer checking stays
fast.

## D12 — A lesson is a few scenes, not four text beats

**Decided:** a lesson is 2-5 scenes (one sentence + live code + the pre-selected
expression + the thing to click), a sandbox with one-click variants, and a task whose
goal is shown as a value beside the student's own result. The idea is carried by the
first scene's picture.

Text budgets are enforced by the lesson suite (90 visible characters per scene
sentence). Reading before the task went from about 1 700 characters per lesson to
about 270. What the paragraphs used to explain is now either in a picture or in a
one-line caption with the numbers in it.

## D13 — The build keeps every module in its own scope

**Decided:** the single-file build wraps each module in a function that takes its
imports from a registry and writes its exports back, instead of concatenating all
modules into one scope.

The old build renamed clashing private names with a regex over the whole module
text, strings included. A private function `dollar()` in the stage module turned the
caption key `'fx.dollar'` into `'fx.dollar$src_ui_viz_focus'` -- visible to students
in the built file only, with every source-level test green. Separate scopes remove
the renaming, and `test/bundle.mjs` now boots the built file headlessly and walks
every lesson, because the artefact students receive is not the code the other
suites import.

## D14 — The console prints at the width of its panel

**Decided:** printed values wrap to the number of characters that fit the console
panel (between 30 and R's default 80), measured on screen and re-measured when the
panel changes width -- R's `options("width")`, set the way RStudio sets it.

At a fixed 80 columns the factors lesson broke: a factor of survey labels
("bardzo dobrze") prints lines of 74 characters, and a console panel beside the code
is narrower, so the line was cut mid-word. RStudio never shows that, because it keeps
`width` equal to its console pane; a student moving from the trainer to RStudio should
see the same wrapping. The formatter already took a width; only the caller changed.
It is covered by the R oracle: `test/diff-eval.mjs` runs snippets under
`options(width = N)` and compares, which also caught R's rule for shortening the
`Levels:` line when it does not fit.

## D15 — The grammar around a lesson is explained beside it, from its own code

**Decided:** under each lesson step sits "Ściąga", a glossary of the R grammar present
in the code on screen: assignment, function call, `$`, `:`, quotes, comments,
operators, `NA`, named arguments, `[ ]`, the pipe (15 concepts). Each card takes its
example from that very code and labels the parts (`oceny` = nazwa, `<-` = zapisz,
`c(...)` = wartość), with the value it produced, one plain sentence, a "Czytaj:"
read-aloud line and, where honest, the spreadsheet equivalent.

Lesson 1 is about vectors, but its code already assigns, calls functions and takes a
column; a first-time programmer meets all of that in one screen, and the course has
few hours for basics before tidyverse. Adding scenes would lengthen the lesson and
would explain each piece once; the panel explains it wherever it appears, in every
lesson. Clutter is controlled by rules, not by restraint in writing:

- concepts new in the lesson (first lesson whose code uses them) are open cards;
  ones met earlier are chips that open on demand;
- the task step, whose box starts empty or unfinished, offers the lesson's concepts
  as chips, with examples from its scenes, never from the solution;
- everything met so far is one click away ("Cały słowniczek");
- the panel's size comes from the screen, not from a guess about it. The lesson
  column is split: the lesson takes the height it needs (and scrolls beyond it), the
  glossary dock takes what is left. Its bar ("Ściąga", the symbols, "2 nowe
  pojęcia") never leaves the screen; when there is no room for cards the dock shrinks
  to the bar, and a click raises it over half the column for that step. Measured
  across all 75 steps: at 1920×1080 the cards show on every step, at 1366×768 on 53,
  at 1280×720 on 39, and the bar is visible on all of them. On a phone the panel
  follows the lesson and starts folded.

The lab's monitors are unknown, which is why the layout does not assume any.

The example is live: hovering it lights the code, clicking it selects it and the
stage draws it, so the glossary leads back into the picture instead of away from it.
Concept detection runs on the parse tree (`src/ui/concepts.js`), not on regexes, so
`#` inside a string is not a comment and `|>` is found even though the parser
rewrites it into an ordinary call.

## D16 — A lab computer is shared: saved answers are offered, not filled in

*The menu's "Zacznij od nowa" described below was replaced by names in D17; the
offered-not-filled rule stands.*

**Decided:** a task always opens with its starter. If this browser holds code saved
for the task, a line above the box says so, with the time it was saved ("dziś,
10:42"), and a "Wczytaj" button loads it. The lesson menu ends with "Nowa osoba przy
komputerze?": how many lessons this computer has finished, and "Zacznij od nowa",
which after an in-page confirmation forgets progress, saved code, used hints, the
last place and the glossary preference, and opens lesson 1.

Progress lives in the browser (no accounts, no server). That was designed for a
student at home, but the course runs in a computer lab. There the next student at
the same browser opened a task with the previous student's correct answer already
typed in, saw lessons ticked as done and hints already revealed. Offering instead of
filling keeps the convenience for the student who returns to their own machine; the
time stamp lets them recognise their own code. The confirmation is part of the page
because browser dialogs are not available everywhere the trainer runs.
`test/bundle.mjs` checks the whole story on the built file: a solved task opens
clean, "Wczytaj" loads, the menu counts, the reset asks first and then forgets
everything, cancelling keeps everything.

## D17 — Students say who they are; the teacher gets a report they hand in

**Decided:** the trainer opens on "Kim jesteś?" every time. A name or nickname keeps
that person's progress, saved code and place apart from everyone else's in the same
browser; the people who used it are listed with their progress, one click to
continue. The menu says who is working and offers "Raport dla prowadzącego",
"Zmień osobę" and "Usuń moje dane z tego komputera" (confirmed in the page). The
report is plain text with a check code; the student hands it in through the
university's channels. Published as a static site on GitHub Pages.

The teacher (the author) wanted the site public, names for a group of about 15, and
some view of progress. A live dashboard would need a server and a database, keys to
keep, and students' names stored by an outside service, which is a data-protection
(RODO) question for the university, for 15 people. The report gives the teacher the
same facts with none of that: the data goes where the student sends it. Asking every
time, rather than continuing as the last person, is the point on a shared computer:
one click on your own name is cheap, someone else's progress is not.

The check code is honest about its limit: it catches a report edited by hand, not a
student who reads the JavaScript that computes it. Verification ignores what pasting
does to text (line ends, spacing, a greeting above the report), so a report that went
through an LMS still checks. Data saved before names existed belongs to nobody in
particular and is dropped once. `test/people.mjs` covers the storage and the report
(mutation-checked: shared storage, a removal that leaves progress behind, and a check
that accepts any code each fail it); `test/bundle.mjs` plays the whole lab story on
the built file.

**Revised after a walk-through before publishing (2026-10-01),** once as a student and
once as the teacher, in a real browser at 1366x768:

- *A solved task lost its code.* A success draws the task again (green star, next
  lesson), and since D16 a drawing starts from the starter. The code just checked now
  stays in the box, with no "Wczytaj" offer for it. A failed check also disappears as
  soon as the code changes: it spoke about code that is no longer there.
- *The teacher could not reach the check.* On the teacher's own computer the trainer
  opens on "Kim jesteś?", and the check lived only in a student's report dialog. A
  link under the names, "Prowadzący? Sprawdź raport studenta", opens the check without
  creating a person, and closing it returns to the names.
- *Fifteen reports in a row.* The verdict follows the pasted text: pasting the next
  report replaces the last verdict at once, no button needed.
- *Report lines read badly.* Lesson titles have colons ("Braki danych: NA"), so
  "title: state" gave two. Lines now read "title → state".
- *A year group on one computer.* Typing a name narrows the "Wracasz?" list.
- Copying falls back to the browser's older copy command before asking for Ctrl+C.

Each is covered by `test/people.mjs` or `test/bundle.mjs` and was mutation-checked.

## D18 — A way out to RStudio, and the first mistake named correctly

**Decided:** after the last lesson, and in the menu under "Dalej", a page "Dalej w
RStudio". It is a page, not a lesson. On the left are three steps: write in a script,
read your own survey with `read.csv2()`, and load packages. On the right, where the
stage usually is, are eight of R's commonest messages verbatim in English, each with
what it means and what to do. Separately, `wiek <- 23, 34` now gets its own diagnosis,
"Kilka wartości trzeba skleić w c()", with the student's own line wrapped in `c()`.
After a failed check the explanation scrolls into view.

Asked as "would this trainer have helped you as a sociology student?", the honest
answer had two gaps. First, the trainer is a closed world: the moment a student opens
RStudio with their own file, three things differ (a script, a file, packages) and
the errors are in English. The course does its real work there (curriculum), so the
bridge is one page that names exactly those differences. It is not a lesson, because
none of it can run here, and simulating files or packages would teach a fiction.
`read.csv2()` rather than `read.csv()` because a Polish Excel writes semicolons and
decimal commas; "CSV UTF-8" because Polish letters otherwise arrive broken.

Second, the first mistake almost every beginner makes, several values without
`c()`, was answered with "usually a missing comma". That is the opposite of the advice
they need. The rule matches the error key and the comma at the error's position, not
the message text (the house rule in diagnose.js), and a real missing comma keeps the general
advice. On a 1366x768 screen the explanation sat below the fold while the verdict said
it was "pod kodem"; the scroll fixes that without changing the layout.

`test/behaviour.mjs` checks the diagnosis and its fix on three shapes, and that a real
missing comma is not misnamed. `test/bundle.mjs` reaches the page from the solved last
lesson and from the menu, checks it for raw keys and em dashes, and checks that the
stage and memory return for a lesson and the sandbox. Mutation-checked: a missing
dictionary key and a lesson that forgets to restore the right column each fail it.

## D19 — The data a lesson uses is created on screen

**Decided:** a lesson's small vectors (`oceny`, `wiek`, `wiek_tekst`, `odpowiedzi`,
`skala`) are still prepared in the hidden setup, but the scene that first uses them
now opens with the lines that create them, including the setup's comment that says
what the data is ("Odpowiedzi dziesięciu osób; dwie nie odpowiedziały"). Data tables
(`ankieta`) stay as they are: lesson 1 introduces them as data read from a file.

The teacher noticed that `labels = skala` came from nowhere: the student never saw
`skala` made, only found it in "Pamięć R". Five lessons had the same gap, and every
setup carried a comment explaining the data that no student ever saw. Students
already know `<-` and `c()` from lesson 1, so seeing the lines costs nothing and
answers "where did this come from?". The lines are clickable like any code, and the
glossary meets them as known concepts. No new scenes: the lesson on selecting
elements already has five, the limit.

Two consequences were fixed with it. "Kliknij w kodzie: x" pointed at the first `x`
in the box, which is now the line creating it; it now looks inside the scene's own
expression first. And a 58-character comment was cut at the box's edge at 1366x768,
so code lines in scenes are now held to 54 characters.

The same pass reworded the factor lesson after reading it as a beginner would. Its
title was "Czynniki (factor)", which a Polish sociologist reads as factor analysis;
it is now "Etykiety kategorii: factor()", and the task note says the two are
unrelated. Scene 2 names the three ideas at once through something students know, a
survey codebook ("Jak książka kodów: każdy poziom dostaje etykietę, a cyfra zostaje
kodem"). Scene 3 now says why the shifted codes matter. Two picture captions lost
their stray colons.

`test/lessons.mjs` checks that every vector a lesson's scenes use is created in the
scene that first uses it (data frames excepted), and that code lines fit the box;
`test/bundle.mjs` checks that every "click here" mark lies inside the scene's own
expression. Mutation-checked: a scene without its data line, the old first-match tap
and the old long comment each fail.

## D20 — A mask on a table is drawn along its rows

**Decided:** a scene can ask (`show: { rows: true }`) for a condition on a table's
column, such as `ankieta$plec == "K"`, to be drawn along the table: the column lit,
the answer added beside it as one more column, one TRUE or FALSE per row, with the
same ✓ and ✗ the next scene uses for `ankieta[mask, ]`. Without the request the
comparison keeps its usual picture.

Read as a beginner would, the data.frame lesson said "a condition on a column is a
mask: one value per row", while its picture showed the recycling of `"K"` eight times,
a fan of dashed lines and no rows at all. Recycling is lesson 3's subject; here it was
noise, and the rows the sentence spoke of were missing. An opt-in keeps lesson 3's
picture where recycling is the point.

The same reading changed three texts. Scene 1 says the table is the one from lesson
1 and names it a data.frame. Scene 4 says what a beginner does not guess: the empty
place after the comma means all columns. Its caption adds that row numbers stay from
the table (3, 5, 8), which looked like a mistake. And rows picked by number
(`ankieta[1:3, ]`) are no longer captioned "rows with TRUE".

`test/bundle.mjs` checks the row picture in its scene, its absence for the same code
outside it, and the caption for rows picked by number. Mutation-checked.

## D21 — filter() decisions live in the table's rows; texts' numbers are tested

**Decided:** the `filter()` picture puts each condition in the table itself, as a
column at the end, headed by the condition's own code, one TRUE, FALSE or NA per row.
With several conditions each gets its column and a last one, "oba / i jedno, i
drugie", shows the rows that stay. Separately, every number a lesson's text states is
listed in `test/lessons.mjs` with the code that proves it on the lesson's data.

Reading the filter lesson as a beginner showed two errors no suite had caught. The
decision column was a separate stack beside the table, sized by hand; it had drifted a
row down, so TRUE stood beside a struck-out respondent, and in the very scene about
NA the NA stood beside row 6 instead of row 5. Inside the table the decision cannot
drift: it is a cell of the row it decides. And the task's success message said four
people rated above 3 and its note "4 + 3 = 7"; the data, checked in real R as well,
gives 5 and 2. Text and data are written apart, so nothing tied them together.

The same reading added one sentence: scene 1 now says that inside `filter()` a column
is written without `ankieta$`. Lesson 7 taught `$`, and only a hint mentioned the
change. The multi-condition columns make scene 4's "i jedno, i drugie" visible.

`test/bundle.mjs` checks each row's decision on scenes 1, 3 and 4 (NA on row 5, three
columns with "oba"); shifting the cells by one row fails it. The facts table covers
ten lessons, twenty numbers; the old "Cztery osoby" and a changed answer in the data
each fail it.


## D22 — The dplyr lessons, read as a beginner

**Decided:** four changes to the last five lessons. `select()` draws its result under
the table, so "one column is still a table" (and the new column order) is seen.
`mutate()` no longer says the original "disappears": the result has the new values,
the table in memory does not change; and a new last scene keeps a result under a name
with `<-`, memory showing both tables. `arrange()` lights the column the rows were
sorted by and says the number on the left is the row's place before. Grouping's note
("two answers, three respondents in Warsaw") joined the tested facts.

The mutate scene was the one that misled: the sentence and the caption said the old
values were gone while "Pamięć R" beside them still showed `ankieta` untouched. Behind
it sat a gap the whole dplyr module shared: no scene said that a verb returns a new
table and keeps nothing. In RStudio that is the first surprise ("I added a column and
it is not there"), and only one error message mentioned it. The new scene answers it
where it matters, in the verb that "adds"; the task accepts a named result too.

Grouping and counting needed nothing: their pictures already say what the sentences
say. `test/bundle.mjs` checks the select result, the two tables in memory after the
new mutate scene, and the lit sort column; mutation-checked.

## D23 — One scrolling column; the glossary's examples drawn tight

**Decided:** the lesson column scrolls as one. The glossary is no longer a dock with
its own scroll area beside the lesson's: it follows the lesson in the same column,
and its bar is held at the bottom of the column (CSS sticky) while the glossary is
out of sight. The bar brings it into view; in view, it folds or opens it. On a tall
monitor the glossary fills the space under the lesson as before. This supersedes the
split-dock layout of D15 and its squeezed and raised states.

Separately, a glossary example is drawn as one unbroken line of code. Labels hang
under their parts, placed in character widths (the code is monospaced), nudged right
when they would collide and moved to a second row only when that fails.

On a 1366x768 screen the old split showed two scroll bars, one above the other, and
which one moved what was a guess. One scrolling box removes the question. The bar
cannot leave the screen, which was D15's point; the column scrolls with scroll
padding at its bottom, so an error explanation scrolled into view is not hidden under
the bar. The labels had stretched the code to their own width: "wiek [3   ]" for
`wiek[3]`, the very spacing a beginner then copies. Labels are positioned in a slot
in the code's font, since `ch` follows the font of the element it is set on.

`test/glossary.mjs` checks, across all 160 panels, that each label starts under its
part and that labels in one row never overlap; centring without the nudge, or a
label pushed off its part, fails it. The single scroll area was measured in the
browser on six steps: only the column scrolls, the bar stays on screen, and the bar
cycles "show, fold, open".

## D24 — Tasks and sandbox, tried with a beginner's answers

**Decided:** thirty-five answers a beginner plausibly writes were run through every
task. What came back led to four kinds of change.

- *A crash.* A dplyr verb with no table (`summarise(n = count())`, or a line after a
  missing `|>`) threw a JavaScript error out of the interpreter and broke the code
  panel. Verbs now say in R's terms that they need a table, and the session turns any
  failure inside the trainer into an error on screen ("To błąd trenażera"), logged to
  the console, never a broken page.
- *Valid R called wrong.* `na.rm = T` was "object T not found", `na.omit()` was "check
  your spelling", and an unnamed `summarise(mean(wiek))` was "each result needs a
  name". In R, T and F are TRUE and FALSE, `na.omit()` exists, and dplyr names an
  unnamed column by its code. All three now behave as in R, checked against the R
  binary (`diff-eval`, `diff-paired`). `na.omit()` on a vector leaves out R's
  "na.action" attribute, a simplification noted in the code.
- *Errors named for what they are.* A pipe broken at a line's end ("Brakuje |> na
  końcu linii 2", whatever error the next line causes); a column written outside a
  verb (`plec` for `ankieta$plec`); a text value without quotes (`K` for "K"); a
  function used without parentheses (`oceny - mean`); `ankieta$x = ...` as a new
  column's name. Each comes with the student's line corrected. The session looks up a
  missing name among the tables in memory so the diagnosis can say which.
- *Seeing the difference.* A table goal and answer stood side by side and were cut
  off; the one differing cell (an NA) was outside the box. They now stand one above
  the other. Task 13's column name `respondentow` read as a misspelling and now sits
  in brackets after the word.

The sandbox had no data, so half the course could not be tried in it, lost its code
on every visit, and had no glossary. It now starts with the course's survey in memory
(said under its title), keeps each person's code (removed with their data), and has
"Ściąga", built from the same dock as the lessons (`dock.js`, extracted from the
lesson view rather than copied).

`test/behaviour.mjs` checks the diagnoses with their fixes, the three R behaviours,
and that no verb without a table escapes as an exception; `test/people.mjs` and
`test/bundle.mjs` check the sandbox's data, glossary and kept code, per person. Each
was mutation-checked.

## D25 — "Ściąga" becomes a cheat sheet

**Decided:** the glossary now says what functions do. A function's card adds one line
for that function ("group_by() dzieli tabelę na grupy według kolumny"), and a new list,
"Funkcje", gives every function met so far, one line each: 26 by the last lesson. A
task offers all the concepts its lesson's steps used, not only those the lesson
introduced. In mutate() and summarise(), `name = value` reads as a new column.

Read as a beginner would, the panel explained syntax well and functions not at all:
every function was the same card, "Czytaj: wykonaj group_by na tym, co w nawiasie",
which says nothing about grouping. For a Polish student "ściąga" is exactly the list
the panel lacked. And in a task, where no example is on screen, the panel was nearly
empty: lesson 7's task showed "Komentarz" only, while it needs `$`, `[ ]` and `==`,
because those were introduced in earlier lessons and "Z tej lekcji" took only new
ones. `sredni_wiek = mean(wiek)` was read as "set the argument", which is not what it
does in summarise().

A function counts as met in the lesson whose scenes, sandbox or chips show it, or
whose hints name it (`mean()` is needed in lesson 2's task, shown from lesson 3),
never from a solution. Five card texts were sharpened: `!=` beside `==`, `na.rm = TRUE`
beside NA, "without `$` inside filter() and mutate()" beside `$`, `[wiersze, kolumny]`
beside `[ ]`, and a named range instead of a worksheet tab for a name.

`test/glossary.mjs` checks each change and that every function the lessons show has
its line; each check was mutation-checked.

## D26 — The report reads at a glance, and the teacher checks a group at once

**Decided:** a lesson line in the report prints only what happened ("(sprawdzenia: 1)",
no "podpowiedzi: 0"), and the student's window is wide and tall enough to show the whole
report, code line included, with a line asking to send it all. The teacher's check left
the student's window; it is reached from "Kim jesteś?". Checks, hints and an opened
solution are counted up to the first success only. The check reads one report or many
pasted one under another: one gives a verdict with a short summary (date, lessons done,
lessons with an opened solution, lessons started and not finished), several give a
table, one row per person, a changed report flagged in its row.

Read as the student, the report was a wrapped text box showing five lessons of thirteen,
with the code line out of sight, and a teacher's check below that a student has no use
for. Read as the teacher, the verdict said only "nienaruszony" and the name, and a group
of fifteen meant fifteen pastes. One fact was misleading: a student who solved a task and
then opened the model solution to compare was reported as "otwarte rozwiązanie", with
no way to tell the two apart; checks after a success also kept counting.

The check code is computed from the report's own text, so the new wording does not break
reports made before it; only the first line, "Osoba:", "Kod kontrolny:" and the salt
must stay. A report from before this change is kept in `test/people.mjs` and still
checks. Each code line closes one report, which starts at the last report heading above
it, so greetings between reports do no harm; a heading with no code after it is reported
as missing its code rather than skipped.

`test/people.mjs` checks the shorter lines, the facts stopping at a success, the old
report, and a pasted group (order, verdicts, facts read back, no facts from a changed
report); `test/bundle.mjs` checks the student's window and the group table on the built
file. Each was mutation-checked.

## D27 — Factors are shown before they are typed, and get three lessons

**Decided:** a scene may have a picture instead of code (`Scene.picture`,
`viz/survey.js`). The questionnaire stands where the code would: one question, its
answers, the people who filled it in. The stage shows what R holds. Pointing at a
person or an answer lights the same thing on both sides. Three kinds: `codebook` (the
sheet keeps bare codes, the questionnaire says what they mean), `pairs` (the factor
as a table: for each person a label and a code, and beside it the levels), `order`
(the same answers counted as text and as a factor). Factors grow from one lesson to
three, each opening with such a scene: codes and labels, the order of levels, and a
factor is not a number. The course has fifteen lessons.

The teacher's first group already knew vectors and data frames from an earlier
course; factors and dplyr were new to them, and factors had one lesson with one task.
A factor is also the first thing in the course with nothing typed before it to stand
on, so the first contact is a picture, not a call. The pictures are computed, not
drawn by hand: the lesson's setup runs, the scene's factor is evaluated, and the
codes, labels and levels shown are R's own (text is counted by R's `table()`, so the
alphabetical order is R's). Memory is empty on such a scene, because nothing has run.
A lesson must still have two scenes with code: pictures prepare the code, they never
replace it.

The teacher's remark that a factor resembles a data frame, several vectors describing
one row of observations, is used in the `pairs` picture where it holds: label and
code stand side by side for each person, as two columns. It is not said as a rule,
because the levels are not a third column: they have one entry per category, not per
person. The picture shows them as a separate small table for that reason.

The second lesson's task uses another question and makes the student type the levels,
from "tak" to "nie", the reverse of the alphabet, so counting the bare text cannot
pass. A level typed differently from the data loses answers to NA; the diagnosis says
the total is not 8. The stage now captions that case itself ("Poza levels: 1 wartość.
Każda staje się NA"). The third lesson's anticipated wrong answer is the mean of the
codes (2.125 instead of 1.375), diagnosed as such. `sort()` on a factor returned bare
codes; it now returns the sorted factor, as R does.

`test/lessons.mjs` validates picture scenes and the numbers in the new texts;
`test/pictures.mjs` points at every person and answer of every picture; `test/bundle.mjs`
clicks the questionnaire in the built file; 19 oracle cases compare the new lessons'
R with real R. Each new check was mutation-checked.

## D28 — Why `levels` exists, and a factor used inside a table

**Decided:** the first factor lesson shows the problem before its cure, in three
steps instead of two: `factor(odpowiedzi)` (R has only the data, so the levels are
2, 3, 4, 5, numbered from 1), then `levels = 1:5` alone (which answers were possible:
the code equals the answer again), then `labels`. The stage says where guessed levels
came from ("Bez levels R zna tylko dane. Poziomy to: 2, 3, 4, 5...") and marks it as
a trap; the level list is headed "kod → poziom". A new lesson, "Czynnik w tabeli",
follows the data frame lesson: a survey export whose columns are codes, a column
replaced by a factor (`ankieta$wyksztalcenie <- factor(...)`), and what that buys:
a count table in words, rows chosen by label, a mean for one group. The course has
sixteen lessons. A lesson may have up to six scenes.

The teacher read the lesson and could not tell from it why `levels` is needed or why
the numbering goes wrong without it. The old order gave the cure first (levels and
labels in one call) and the failure afterwards as a warning; the reason, that R knows
the data and not the questionnaire, was never on screen. Three loose-vector lessons
also left open what a factor is for in an actual analysis.

Every run starts from the lesson's data, so each scene of the new lesson repeats the
three lines that make the factor, as the script would. The sandbox keeps those lines
above every chip (`play.keep`), so a chip is still one short line. The task's check
also looks at the table in memory: a correct count made beside the table, with the
column left as text, is the anticipated half-answer and is told so. Its reference is
built from the answers themselves, because it is computed after the student's code
has already turned the column into a factor.

Two things in the interpreter were wrong and are fixed. `table(a, b)` counted `a`
alone, a wrong answer that looked right; it is now refused, with `count(tabela, a, b)`
offered. `str()` printed a table's columns in its own layout; it now prints R's
(padded names, no length inside a table, levels cut after about 13 characters), since
`str(ankieta)` is a chip in the new lesson and the RStudio page tells students to
use it.

`test/lessons.mjs`, `test/pictures.mjs`, `test/behaviour.mjs` and `test/bundle.mjs`
check each of these, 16 more oracle cases compare the new code with real R, and each
new check was mutation-checked.

## D29 — Each dplyr verb opens with its table before and after; a closing lesson chains them

**Decided:** the six verb lessons each start with a scene without code
(`picture.kind: 'verb'`, `viz/before-after.js`): a research question in plain words,
the steps "przed" and "po", and one table that moves between them. Rows fade and
close up (filter), columns leave (select), a column grows (mutate), rows travel
(arrange), rows gather by colour and fold into one row per group (group_by,
summarise, count). It plays once on arrival, about a second and a half per stage,
and can be replayed or stepped by hand. A new closing lesson, "Od pytania do
tabeli", answers one question with four verbs in a row, typed one step at a time,
and ends with a factor made inside `mutate()`. The course has seventeen lessons.

The teacher's first group met dplyr for the first time here, as they did factors,
and asked for the result of each verb to be shown, animated, before the lesson
starts. An animation alone shows the mechanics and not the reason; a research
question alone (what worked for factors, which are a concept) does not show what a
verb does to a table, which is all a verb is. So the question sets the goal and the
motion shows the verb. The pictures that already existed drew the same things, but
only once the code was on screen.

Nothing is drawn by hand. The lesson's setup runs, `picture.code` runs with the trace
on, and the stages are read off the verbs' own events, so the rows kept, the order,
the groups and the values are R's. Every row and every cell exists once and is placed
absolutely; a stage only says where each one is and whether it shows. That is what
makes a row visibly the same row before and after, and it is why one renderer serves
a single verb and a pipeline of four. The picture's code must be typed in a later
scene of the same lesson, so the student recognises what they watched. The table is
in memory on such a scene (it stands for a file already read), unlike the survey
scenes, where nothing has run.

Each verb lesson keeps its one task: the closing lesson carries the exercise on
chaining, a different question on the same table. Its anticipated wrong answers are
counting everyone, forgetting to sort, and sorting the wrong way.

`test/pictures.mjs` shows every stage of every picture and compares the last one
with the table R returns, row for row and cell for cell; `test/lessons.mjs` checks
that the picture's code runs, fits, and is typed later; `test/bundle.mjs` clicks the
stages in the built file and checks that the animation starts on arrival and stops
when the scene is left. Each check was mutation-checked. The motion itself was
watched in a real browser; with reduced motion the stages switch without it.

## D30 — The pipe is taught as a way to read nested calls

The teacher asked why the result of `filter(ankieta, wiek > 40)` and of
`ankieta |> filter(wiek > 40)` look the same in the console and on the stage. They
look the same because they are the same call: R rewrites the pipe before it runs
anything. With one verb the pipe has nothing to show, so two scenes in a row gave one
picture and no reason for the second spelling.

**Decided:** the filter lesson introduces the pipe with two steps, not one. A scene
asks "how many people?" and nests two functions, `nrow(filter(ankieta, wiek > 40))`,
read inside out. The next scene writes the same chain with `|>`, read left to right.
The stage draws the same strip of steps and the same result for both, and the text
says so: the pipe changes the order of reading, not the result. The scene with
`filter(ankieta, wiek > 40)` stays, because the pipe hands the table over as the
first argument and the student has to have seen where that is.

The closing lesson's sandbox gains one chip: its four steps written as one nested
call. Four levels of brackets make the case without a sentence.

`test/bundle.mjs` checks that the two scenes draw the same chain of three steps and
print the same output (mutation-checked: a different condition in one of them fails).

## D31 — On a phone the table's frame follows the new column and shrinks with the table

Two faults showed at 375 px in the scenes that open the verb lessons (D29). In
`mutate()` the new column joined beyond the right edge of the frame, so the stage
"po" looked like "przed" while the caption announced a column. In the closing
lesson the last table has three rows, yet the frame kept scrollbars, because rows
and columns that have left stay in the DOM, faded, at their old places.

**Decided:** when a stage adds a column, the frame scrolls until that column's right
edge is in view, and scrolls home on a stage that adds none. The table clips what
lies outside its current size, so faded rows no longer hold the frame open. It
shrinks over 0.6 s, so rows fade before they are cut, and grows at once, so a column
that joins is never cut and the frame can scroll to it straight away. In a background
tab, which draws no frames, the scroll is instant.

`test/pictures.mjs` checks where the frame is sent (mutation-checked). The scrolling
itself was measured in a browser at 375 px: every stage of every picture, the new
column inside the frame, no scrollbars left on the short tables, the page itself
never scrolling sideways.

## D32 — Row numbers stay in place when the table is scrolled

Once the frame follows a new column (D31), the row numbers scrolled out of sight
with the left columns. They are what says a row is the same row before and after,
so they are the last thing that should leave.

**Decided:** the number of each row sticks to the frame's left edge, opaque, and the
cells pass under it. The table clips with `overflow: clip`, not `hidden`, because a
hidden box would itself become the scroller the numbers stick to. The frame has no
left padding in these scenes, so nothing shows beside the numbers.

This is layout only, so it was measured in a browser, not in the headless suites: at
375 px and at 1024 px, on all 18 stages, with the frame at rest, at its far end and
halfway, every visible row number sits on the frame's left edge.


## D33 — The units are exercises, grouped under two lectures

The trainer called its 17 units lessons ("Lekcja 3 z 17"). In the course they are
not lessons. The teacher gives two lectures, and students work through the units
after each one. Lecture 1 is everything before dplyr, lecture 2 starts with
`filter()`.

**Decided:** a unit is an exercise ("Ćwiczenie 3 z 17") everywhere a student or
the teacher reads it. The contents list groups them under "Wykład 1. Podstawy R"
(exercises 1-10) and "Wykład 2. dplyr" (11-17), and the modules stay as
subheadings. Each lesson object carries `lecture`, next to `module`.

Numbering stays 1-17 across both lectures, so saved progress, cross-references in
the texts and report lines keep their meaning. The scenes are unchanged: a student
who missed the lecture can still work alone. In the code the word stays `lesson`;
only the Polish text changed.

The report changes wording with it ("Ukończone ćwiczenia", "ukończone",
"rozpoczęte"). Its check code is a hash of the text, so reports written before
this still check. The checker reads both wordings (`rep.totalWas`, `rep.doneWas`,
`rep.startedWas`), so their facts still come out too.

`test/lessons.mjs` checks the split and that the menu order is the walking order.
`test/people.mjs` checks that a report in the lesson wording still reads. Both
were mutation-checked.

## D34 — Lecture 3 "Szybkie analizy" starts: recoding with if_else() and case_when()

After exercise 17 a student has the five verbs and the pipe, and cannot yet do what
every survey report needs: recode answers, count percentages, cross two variables,
attach a second table. Lecture 3 is the second half of syllabus topic 2, one
exercise per such question (the list is in `docs/curriculum.md`). They are built one
at a time; this record covers the first, exercise 18.

**The engine** gained `if_else()` and `case_when()`. Both refuse to mix text and
numbers in one column, as dplyr does and base `ifelse()` does not. An NA condition
claims nothing. `case_when()` is a special builtin: it receives `condition ~ value`
unevaluated and evaluates each side in the caller's data mask. Eleven reference
cases run against real R. Writing them showed that a table printed a missing text
as `NA` where R prints `<NA>`; that is fixed in `formatDataFrame`.

**The picture** (`src/ui/viz/recode.js`) is one line per row and one column per
condition, in reading order. The condition that took the row is lit and the ones
after it are blank, because R never looked at them. The caption names what went
unnoticed (`recodeTraps`): a condition that is TRUE somewhere yet got nobody, rows
no condition took, rows with no answer that `.default` took anyway. The engine
reports this in one `RECODE` event; the picture computes nothing about R itself.

**The exercise** makes the same point about missing data as the rest of the path, in
a new place: person 6 gave no age, ends in no group, and with `.default = "50+"`
is counted among the oldest.

`test/pictures.mjs` checks who took each row in all four scenes and each trap.
Swapping "first TRUE" for "last TRUE", and letting NA count as TRUE, both fail these
claims and the R reference cases.

Counts that follow the number of exercises are no longer written into the tests as
17: `test/people.mjs` reads `LESSONS.length`, `test/bundle.mjs` holds one constant.

## D35 — What a walk through the live site as a student found

On 2026-10-06 the published site was walked from "Kim jesteś?" to the report, by
clicking its buttons and typing into its editor: 18 exercises, every R step of
every scene, every sandbox chip, 81 anticipated wrong answers, the report and its
check, a second person at phone width. The exercises held. The sandbox did not:
code a beginner types on their own met four faults the lessons never touch.

**Decided:**

- `filter(wiek = 40)` stops with "Czy chodziło o `wiek == 40`?", as dplyr does. It
  used to treat the named argument as a condition that is always TRUE and hand back
  every row. One `=` for two is the commonest slip a beginner makes, and the trainer
  answered it with a plausible table.
- Group keys sort as their type: numbers as numbers (they sorted as text, so 100
  came before 5), FALSE before TRUE, a factor by its levels and not its labels, and
  a missing key last.
- `count()` knows its own settings `sort` and `name`. `count(x, sort = TRUE)` ended
  in the trainer's "internal error" message, as did a misspelt column name.
- A key of `group_by()` and `count()` may be computed or named (`wiek > 40`,
  `grupa = plec`). It joins the table as a column first, which is what dplyr does.
  One helper, `groupingKeys`, serves both verbs.
- `read.csv2()` no longer promises "an exercise about data". It points to the page
  that does show reading a file, "Dalej w RStudio".

Left as it is, on purpose: `mean()` of text is an error here and a warning with NA
in R. Exercise 2 is built on it and the RStudio page says what R itself does. Text
keys still sort by Polish rules where dplyr 1.1 uses the C locale. No exercise
groups by such text, but the sandbox can: `count(wyksztalcenie)` gives "średnie"
then "wyższe" here and the reverse in RStudio. That is open, and its own decision.

Eleven more reference cases run against real R, and three behaviour checks cover
the messages. Each fix was mutation-checked: undoing it fails a test.

The walk itself is not a suite. It ran in a browser against the live site, and its
gap is the one that let these through: the suites run the code the lessons contain,
not the code a student invents. The sandbox deserves its own list of beginner
inputs next.

## D36 — A student's own report brings their progress to another computer

Progress lives in the browser it was made in (D17). A student who works in the lab
and opens the trainer at home starts from nothing, and their progress stays on the
lab computer. The question was raised as "accounts".

Accounts would need a server, would put students' names and progress on it, and
would end both "nothing is sent" and "one file that works offline". For eighteen
exercises that is out of proportion, and it is not a decision the trainer can take
for the university.

**Decided:** the report is the carrier. It already says, per exercise, what was
done, and it already has a check code. "Kim jesteś?" gains a link, "Masz raport z
innego komputera? Przywróć postęp": the student pastes their report, and if its
code holds, continues under the name on it with the progress in it. The report
screen now tells the student to send the text to themselves as well.

- The format of the report did not change, so reports already handed in work too.
- Lines go to exercises by title, not by number. A report keeps its meaning when
  exercises are added. A title that no longer exists is left out and counted on the
  screen, never guessed.
- Bringing a report only adds (`restorePerson`): a finished exercise stays finished,
  the first finishing date stays, counts take the larger number. Pasting an old
  report after working on does no harm.
- What a report does not hold does not travel: the code saved in tasks and the
  place in an exercise.
- A report restores only under its own name. Changing the name breaks the code.
  The code stops a hand edit, not a programmer, as before; forging one gains
  nothing that forging the report itself would not.

Known limit: on a shared computer two students with the same name are one person
(D16 asks them to add an initial). A report pasted there merges into that person.

`test/people.mjs`: a report brought to a browser that never saw the student gives
back the same report, to the character; work done since is kept; a changed report
brings nothing; a report from the 13-lesson version brings what still exists.
`test/bundle.mjs` does it through the screen, after removing the student's data.
Four mutations of the merge and of the check were tried; each fails a test.

## D37 — Exercise 19, percentages; and the verbs learn what a group is

Exercise 19 is one line, `mutate(procent = n / sum(n) * 100)`, shown three times
with three wholes: everyone asked (50% say "dobra"), everyone who answered (62.5%),
everyone in that city (Kraków 66.7%). None is wrong. Each answers another question,
and the line itself never changes: what changes is the `filter()` before it and the
`group_by()` before it. The task asks for the share of answers in each city, so it
needs both.

Writing it showed that the engine did not know what a group is outside
`summarise()`. `group_by(miasto) |> mutate(p = n / sum(n))` divided by the sum of
the whole table and printed the result without a word. The same held for
`filter()`, `slice()` and `count()` on a grouped table. No exercise used them that
way, so no test saw it; a student in the sandbox would have got a plausible wrong
table.

**Decided:**

- After `group_by()`, `mutate()` and `filter()` evaluate their expressions inside
  each group (`sum(n)`, `mean(wiek)`, `n()` are the group's), `slice(1)` is the
  first row of each group, and `count()` counts inside the groups. `arrange()` still
  ignores groups, as in dplyr. One helper, `groupsOf`, serves all four.
- A grouped `mutate()` reports its groups in the trace event. The picture colours
  the rows by group and the caption says the column was worked out inside each.
- The task accepts rounded percentages (33.3 for 33.33333): rounding is not a
  misunderstanding. Its diagnosis reads which whole the numbers add up to (100 per
  city, per answer, or for the table; or 1), so "you forgot `group_by()`" and "these
  are fractions" are told apart from the values, not from the code.

Sixteen reference cases run against real R (`ave()` on the base side). Turning the
group handling off in any one of the four verbs fails them.

R prints the grouped percentages as `25.00000`, because the column holds
`66.66667` and a column is printed to a common number of digits. The trainer prints
the same. It is ugly and it is what a student will see in RStudio.

## D38 — Exercise 20, the cross table; pivot_wider() and its picture

`count(miasto, plec)` holds the answer as a list of pairs. A report shows it as a
cross table. `pivot_wider()` changes the shape and not one number, so the exercise
is about the one thing the shape does change: a pair nobody belongs to has no row
in the long table and must have a cell in the wide one. That cell is NA. For
counts it means zero and `values_fill = 0` says so. For means it means "nobody to
average", and filling it would invent an answer. The same gap is shown both ways,
and the task asks for the counts turned the other way round, gap filled.

**The engine** gained `pivot_wider(names_from, values_from, values_fill)`. New
columns and rows come in order of first appearance, as in tidyr. Two rows for one
cell are refused with "count or summarise first": tidyr would build list-columns
there, which answers nothing a first-year student asked. The arguments must be
named; a missing one, a misspelt column and a positional argument each get their
own sentence.

`summarise()` now keeps every grouping level but the last, as dplyr does. With
grouped `mutate()` in place (D37) the difference is visible: `group_by(miasto,
plec) |> summarise(n = n()) |> mutate(n / sum(n))` gives shares within a city.

Logical values in group labels and new column names read `TRUE` and `FALSE`, not
`true` and `false`. The reference cases showed it.

**The picture** (`renderPivotWider`) puts the long table above the wide one and
gives each value of `names_from` one colour: a row of the long table wears the
colour of the column it goes to, and so does that column. A cell no row went to is
hatched. The engine reports, per cell, which row fed it; the picture works nothing
out.

Six reference cases against real R (`table()` and `tapply()` on the base side) and
one behaviour check for the refusals. Four mutations were tried: a gap turned to 0
unasked, `values_fill` ignored, `summarise()` dropping all groups, a repeated cell
taken silently. The last one passed until the behaviour check was added.

## D39 — Exercise 21, a battery of questions; pivot_longer()

Three questions on one scale arrive as three columns, and every summary has to be
written three times. `pivot_longer()` folds them into two, which question and which
answer; one `group_by(pytanie)` then summarises all of them. The first scene shows
the hand-written version so the gain is seen, not asserted.

The price is what a row means. Six people become eighteen rows; from there on a row
is an answer, `count()` counts answers, and it counts the empty ones too. The
caption of the picture says it every time: "Wiersz to już nie osoba."

**The engine** gained `pivot_longer(cols, names_to, values_to, values_drop_na)`.
The columns to fold are chosen as in `select()`: `p1:p3`, `c(p1, p3)`, `-c(id,
plec)`. `select()` and `pivot_longer()` also learnt `starts_with()`,
`ends_with()`, `contains()` and `everything()`. `starts_with("p")` on this table
catches `plec` as well; folding text with numbers is refused with a sentence that
names the columns, which is the lesson a student needs at that moment.

`names_to` and `values_to` name columns that do not exist yet, so they are text in
quotes, while the columns to fold are written bare. A bare new name gets its own
message with the corrected line in it.

**The picture** (`renderPivotLonger`) mirrors exercise 20: the wide table above
with one colour per folded column, the long one below with each row wearing the
colour of the column it came from. Only the rows of the first two people are
drawn; the pattern is complete after two.

**The task** gives the folded table and asks for the mean of each question by sex.
`group_by(pytanie, plec)` is the same answer with its rows in another order, so
`valuesEqual` gained `ignoreRowOrder`, off unless a task asks for it. The picture
of goal and answer uses the same rule, so it turns green with the verdict.

Found on the way: a printed table left-aligns its row labels in R ("9 " above
"10"). The trainer right-aligned them, which only shows from ten rows up; no
reference case had that many. Fixed in `formatDataFrame`.

Seven reference cases against real R, four mutations, and a check that a success
line holds no markup (it is shown as plain text, and one had backticks).

## D40 — Exercise 22, two tables; left_join() and its family

The question is about regions and the survey holds only the city. The region lives
in a second table, one row per city, and `left_join()` brings it over. Nothing is
computed, so a join looks harmless; it is the one verb on the path that changes
the number of rows without being asked to.

The exercise shows three silent outcomes on one small survey. A city missing from
the second table leaves the person with NA: honest, and visible in every later
count. `inner_join()` drops that person, and the table is a row shorter with no
word about it. A city listed twice in the second table gives each of its people
twice: six respondents become eight. The habit taught is one line long: after a
join, count the rows.

**The engine** gained `left_join`, `inner_join`, `right_join`, `full_join`,
`semi_join` and `anti_join` as one function with a table of what each keeps. Rows
come in the order of the left table, partners in the order of the right one, and
rows the right table holds alone are appended; NA meets NA, as in dplyr. A column
name on both sides that is not a key gets `.x` and `.y`. `by` is read as
`"miasto"`, `c("a", "b")`, `c("lewa" = "prawa")`, `join_by(a)`,
`join_by(a == b)`, or by position; without it the common columns are used and the
line `Joining with ...` is printed, as R prints it.

`by = miasto` is what a student writes after a chapter of bare column names. It
gets its own message with the corrected line. A text key against a number key is
refused, as dplyr refuses it. A key repeated on both sides gives a warning, on one
side only it gives none: that is dplyr's rule, and the reason the doubled rows of
a one-to-many join are the dangerous case.

Not carried over: `suffix`, `keep`, `relationship`, `na_matches`. They are refused
by name with a sentence about what a join needs.

**The picture** (`renderJoin`) is the first with two tables in. Left and right
tables stand above, the result below, and one colour runs through a key value: a
person, the city they matched and the row they make together. What has no partner
has no colour. A left row that stays empty is flagged in the warning colour, and
its NA cell is dashed; a row that does not come along is struck out. The palette
skips the hue that sits next to the warning colour. `semi_join` and `anti_join`
draw no result table: they only keep or strike rows of the left one.

The caption (`joinCaption`) is ordered by what should worry a student first: rows
that multiplied, then left rows with no partner, and only then what the right
table held that nobody asked for.

**The task** asks how many people answered in each region. The check requires
`left_join` and ignores row order; `group_by(region) |> summarise(n = n())` is
accepted. Wrong answers are told apart by what the counts add up to: fewer than
six is `inner_join()`, more than six is a second join that multiplied rows, and a
region nobody answered from means the tables were swapped.

Left as it is: `slice(which(plec == "K")[1])` fails here, because `slice()` does
not see columns. dplyr does. Found while writing a test for this exercise.

Fifteen reference cases against real R, with the base-R side written with
`match()`; dplyr is not installed locally, so the row order of `right_join` and
`full_join` rests on dplyr's documentation, not on a run. Two behaviour checks,
twelve picture claims, twenty mutations, all caught.

## D41 — A second task "dla chętnych" in the exercises of lecture 2

Lecture 2 takes a strong student about 45 minutes and a weak one up to two hours
(an estimate from the amount of material, not a measurement). The strong ones need
something to do; the weak ones must not get more to do.

**A lesson may hold `extra`**, a second task of the same shape as `task`. It is one
more step after the task, drawn by the same screen. It has its own hints, opened
solution, saved code and goal.

**It never finishes the exercise.** Its record lives inside the exercise's own,
under `extra`, and never touches `status`. The count of finished exercises, the
menu tick and the way to the next exercise depend on the first task alone.

**It is offered late and never stands in the way.** The button "Zadanie dla
chętnych" appears on the task step only once the exercise is finished; before that
it would be one more thing to do for someone still working. "Następne ćwiczenie"
stays the main button on both steps. The step's dot is dashed and is always
reachable, so a student who wants it earlier can open it.

**The report says it only when solved**, as one more fact on the exercise's line
("zadanie dla chętnych"), so it reads as a plus and its absence as nothing. A report
brought to another computer brings it along. Attempts and hints of the extra task
are kept but not reported.

**No new material.** Each extra task joins the exercise's verb with earlier ones
and has one trap:

| Exercise | Extra task | Trap |
|---|---|---|
| filter() | men over 35 who answered | `wiek > 35` lets the NA row through |
| select() | rating at least 4, keep city and age | `select()` first removes the column the filter needs |
| mutate() | TRUE where age is above the mean, three columns | a typed number instead of `mean(wiek)` |
| arrange() | answered only, best rating first, older first on a tie | one tie in the data: without the second column the order differs |
| group_by() | people over 40 against the rest | the group is not a column yet; the NA sits in the older group |
| n(), count() | answers per city, most first | without the filter Warszawa has 3, with it 1 |
| pipeline | cities with at least two answers | `filter()` after `summarise()`; `n()` without the first filter counts respondents |

The counting task requires no call: `count(sort = TRUE)` and `group_by()` with
`sum(!is.na(ocena))` are the same answer.

Tests: every check a task gets, the extra task gets too (solution passes, starter
does not, budgets, near-misses). Three more for extra tasks only: it asks for
something else than the task (neither solution passes the other check), its
solution fits the code box, and every message is reached by a near-miss. The
bundle test solves each extra task before the task itself and checks that the
exercise stays unfinished. Twenty mutations, all caught; two survived the first
run (the way on led through the extra task; the extra step offered the first
task's saved code) and got checks of their own.

Not done: extra tasks for lectures 1 and 3; a starter with gaps for students who
fail a task twice. The second would help the weak more than this does.

## D42 — More questions in exercise 15, group_by() and summarise()

The teacher's note after reading the exercise: this pair is the most useful part of
dplyr for survey work, and the exercise showed it on one question only (mean age
per city).

**The data got two columns**: `plec` and `godziny` ("Ile godzin dziennie spędzasz w
internecie?"). `wiek` and `ocena` are untouched, so the task, the extra task and
their numbers stay as they were.

**Two more scenes**, six in all, which is the limit a lesson may hold:

- the same two lines with another group and another column (`group_by(plec)`,
  `mean(godziny)`): the pattern stays, the question changes;
- three summaries at once (`n()`, `mean()`, `max()`): the table a report prints.

The second one is close to the task in shape. That is meant: the task still needs
another column, other names and `na.rm = TRUE`, and the weak student no longer
starts from an empty line.

**The sandbox offers seven questions instead of three**: the oldest person, the
median age, the age range, the share of satisfied people (`mean(ocena >= 4)`), the
young against the rest (`group_by(mlodzi = wiek < 30)`), a count per rating, and
the whole survey without groups. "Ściąga" gained `min()` and `median()`.

Left out on purpose: two grouping variables (exercise 20 is about that) and
percentages through `mutate()` in groups (exercise 19).

Six reference cases against real R for what the new examples use. No new engine
code was needed.

## D43 — Exercise 23, from a question to a report

The last exercise of lecture 3 adds no verb and no engine code. It takes one
question a report asks, "are the younger more satisfied?", and walks it through
what lecture 3 taught: a group made from a number (`if_else()`), a percent
(`mean(ocena >= 4) * 100`), and the missing answers on the way.

**Four steps, one scene each**, after the opening picture:

1. the group is made from age;
2. the percent comes out with two NA: the person without an age forms a group
   called NA, the person without a rating turns the percent of his group into NA;
3. both are removed at the top of the chain, by name, where a reader of the code
   sees who was left out;
4. `n` stands beside the percent.

The sixth scene cuts the same ten people into three groups with `case_when()`.
"100%" in the oldest group is two people, and "0%" in the middle one is two as
well. That is the sentence the exercise is for.

**The task** changes the threshold (40 instead of 30) and asks for `n` and
`procent` per group. A rounded percent is accepted (tolerance 2%), and so is any
row order. The diagnosis reads the table in the order a mistake is worth
explaining: a row called NA, a group spread over several rows (the `count()` way
of exercise 19, right numbers in the wrong shape), wrong labels, a missing `n`, a
percent that is NA.

The quiet mistake gets its own message: `mean(ocena >= 4, na.rm = TRUE)` gives the
right percent, while `n()` still counts the person who gave no rating. Nine people
stand behind eight ratings. The message asks for `filter()` instead of `na.rm`.

If everything about the people is right and the answer is still wrong, what is
left is the measure, so the fallback says that ("zadowolony to ocena 4 lub 5")
and not "try again". This came from a mutation that survived: `ocena > 4` in
place of `ocena >= 4` changed nothing any check looked at.

Not included: a join and a pivot in the same chain. Both have their own exercise;
a capstone that needs all five verbs of the lecture at once would be a puzzle, not
a report.

Five reference cases against real R (109 in all), fourteen mutations, all caught.

## D44 — A task that tells group_by() from arrange()

Students take the two for the same thing: after `arrange(miasto)` the rows of one
city stand together, and it looks grouped. The teacher asked for a task about the
difference.

It is the task "dla chętnych" of exercise 15, where both verbs are known for the
first time. **It replaces the task D41 put there** (people over 40 against the
rest). A lesson holds one extra task, and that idea lives on in the sandbox
(`group_by(mlodzi = wiek < 30)`) and in exercise 23, which makes its groups from
age. The older task is in `.snapshots/pre-arrange-vs-group-2026-10-10`.

**The task**: the mean age in each city, the city with the oldest respondents on
top. The answer needs both verbs, each for its own job: `group_by()` with
`summarise()` to compute, `arrange()` last to order the result.

**The teaching is in the wrong answers.** Each says what the verb in question does
and does not do:

| What the student wrote | What the result is | What the message says |
|---|---|---|
| `arrange(miasto) |> summarise(...)` | one row | sorting put the cities side by side, but those are not groups |
| `group_by(miasto) |> arrange(...)` | ten rows | neither verb computes anything |
| `arrange(...)` before `summarise()` | alphabetical | the sorting is gone; `arrange()` goes last |
| no `arrange()` | alphabetical | `group_by()` does not order by the result |
| `arrange(sredni_wiek)` | ascending | the other way round |
| `arrange(desc(miasto))` | by name | by the mean, not by the name |

The data makes these tellable apart: alphabetical (Gdańsk, Kraków, Warszawa),
ascending (Kraków, Gdańsk, Warszawa), by name descending (Warszawa, Kraków,
Gdańsk) and the answer (Warszawa, Gdańsk, Kraków) are four different orders.

"Sorted too early" and "never sorted" give the same table, so they are told apart
by where `arrange(` stands in the code.

The first hint states the difference in one line: `group_by()` decides what is
computed together, `arrange()` in what order the rows stand. The sandbox gained two
variants that show it without a task: `arrange(miasto)`, and the same followed by
`summarise()`, which gives one row.

Three reference cases against real R (112 in all). Eight mutations, all caught; one
survived the first run (the check without its required calls) and got a near-miss
of its own, the table typed city by city.

## D45 — ggplot2 in the trainer: lecture 4

The syllabus has ggplot2 as its own topic, and it follows directly from lecture 3:
the tables made there are what a plot draws. Until now the trainer kept plots out
("real RStudio work", and `ggplot()` answered with a sentence saying so). The
reason to reverse it is that ggplot2 is built from parts, and parts are
what the trainer shows: click `aes(x = miasto)` and see which column went where,
click `geom_bar()` and see the table it counted.

### Two halves that stay apart

**The object.** `ggplot()` returns a plot value. `+` adds a part to it: a layer,
labels, a flipped coordinate system, a theme. The evaluator asks `addToPlot()`
before ordinary arithmetic, so `+` on numbers is untouched. `aes()` holds
expressions, not values, which is why these are special builtins like the dplyr
verbs.

**The build.** `buildPlot()` turns the object into plain tables: for every bar its
position, its top and bottom, its colour and the rows it came from; for the axes
their levels or breaks; the legend's keys. It is what `ggplot_build()` is in R. The
tests look only at this, and the renderer (`ui/viz/plot.js`) reads only this and
knows nothing about R.

One deliberate difference from R: aesthetics are evaluated when a layer is added,
not when the plot is printed. A misspelt column fails at the `+`, where the student
is looking. In R the same message comes at print time.

### What is implemented

`ggplot`, `aes` (x, y, fill, colour, label, group), `geom_col`, `geom_bar`,
`geom_text`, `position` as "stack", "dodge", "fill", "identity" and as
`position_dodge()`, `position_stack()`; fixed `fill`, `colour`, `alpha`, `width`,
`vjust`, `hjust`; `labs`, `ggtitle`, `xlab`, `ylab`; `coord_flip`; five themes;
`theme(legend.position = )`; `layer_data()`. For the order of bars: `reorder()`,
`fct_reorder()`, `fct_infreq()`, `fct_rev()`, `fct_inorder()`, `fct_relevel()`.
Also `pretty()`.

Followed from ggplot2 because a student would notice otherwise: the first level
stands on top of a stack; dodged bars share the width of their x, so a lone bar is
wide; unused factor levels take no place; a missing category is a bar called NA,
last; rows with a missing y are dropped; a plot prints nothing in the console.

### What a student gets wrong, and what they are told

Twenty mistakes have a sentence each. The ones that matter most:

- `|>` between layers, and `+` at the start of a line;
- `geom_bar()` given a y, `geom_col()` given none;
- a column outside `aes()` (`geom_bar(fill = plec)`): "object not found", with the
  corrected call.

Three things R does without a word are named on the stage as traps:

- `geom_col()` on raw rows piles them up: "9 rows went into 3 bars";
- a word inside `aes()` is a column holding that word, so `aes(fill = "blue")`
  paints red bars;
- rows with NA are dropped.

### The pictures

A plot's chain is its layers: a strip of small plots, one per `+`. A layer is shown
with the table it draws from; for `geom_bar()` that table is the count it made,
which is the whole difference between it and `geom_col()`. `aes()` is shown as one
row per aesthetic with the column's values beside it.

In a task the goal and the answer are two plots, one above the other.

### When two plots are the same

By what they draw: the bars' positions, heights and colours, the order of the axis,
a flip. Not by the code: `geom_bar()` on answers and `geom_col()` on their count are
one plot. Labels count only where the goal set them with `labs()`, so a task that
does not ask for a title does not fail for one, and an answer may add its own.

### Honest limits

- **Nothing was compared with real ggplot2.** It is not installed here. The numbers
  of a plot are checked against base R (65 cases); the look is not checked against
  anything. Colours are the hue palette written out by hand for up to eight groups.
- **Axis breaks are R's `pretty()`**, verified against R, with two corrections for
  cases where ggplot2 is known to differ (no half ticks on a count; quarters on a
  share). Elsewhere ggplot2 may choose other breaks.
- **A label lifted above its bar gets headroom.** ggplot2 cuts it at the panel's
  edge. Kinder here, and not what RStudio will show.
- A number as `fill` is refused with a sentence that offers `factor()`. In R it
  makes a gradient, or is dropped under `geom_bar()` with a warning.
- `geom_bar()` along y, `scale_*`, `facet_*`, `ylim`, per-layer data: not there.

### Not done

Histograms, boxplots, scatter plots and facets. The engine has the places for them
(a stat, a geom, a panel), and "exploration" in the syllabus topic means them. They
are the next step, not a detail.

The teacher's notes for lecture 4 and oral scripts do not exist.

Verified: 65 reference cases, 138 plot checks, 31 mutations of the engine and the
renderer (five survived the first run and got checks of their own), a browser walk
of all five exercises at 1280 px and 375 px in both colour schemes.


## D46 — "Usuń moje dane" clears the page too

Found on the live site while testing lecture 2. "Usuń moje dane z tego komputera"
removed the person's name, progress and code from the browser's storage, and then
showed "Kim jesteś?". The exercise and the code box stayed in the page behind that
screen. The screen is opaque, and the next person started from a clean exercise 1,
so nobody saw it. The code could still be read with the browser's developer tools
until the next name was entered. That is not what "znikną z tej przeglądarki" says.

Now the removal also closes the exercise or the sandbox and empties the stage, the
memory panel and the title in the header. `LessonView.close()` does the first part,
`App.clearScreen()` the rest.

"Zmień osobę" is left as it was. It can be cancelled, and then the person goes on
where they were, so the page must stay.

Verified: the shared-computer check for removal now reads the page behind the
welcome screen. With the call to `clearScreen()` switched off it fails.

## D47 — Where `sredni_wiek = mean(wiek)` comes from

The author's remark on exercise 15: the lesson opened with
`summarise(sredni_wiek = mean(wiek))` and never said what stands on each side of
`=`. A student could take `sredni_wiek` for something R knows.

The scene that showed `summarise()` on the whole table is now two. The first runs
`summarise(mean(wiek))`: one row, and a column called `mean(wiek)`, which is what
dplyr does when no name is given. The second adds the name: before `=` a name the
student makes up, after `=` what R should compute. The awkward column name in the
first scene is the reason for the second.

This makes seven scenes, so the limit moves from six (D28) to seven. Exercise 15 is
the only one that uses the seventh.

Verified: the lesson suite, the picture suite and the bundle walk pass with the new
scene; the page at 375 px is not wider than the window with ten step dots.

## D48 — Groups survive the next verb; `head()` cuts a table by rows

Found on the live site while testing lecture 3, by typing an answer the lesson did
not foresee. In exercise 19 the route
`group_by(miasto) |> count(opinia) |> mutate(procent = n / sum(n) * 100)` is right
in dplyr: `count()` keeps the groups the table came with, so the percentages add up
to 100 in each city. The engine dropped them, printed shares of the whole table,
refused the answer and said "Brakuje group_by(miasto)" to code that had it.

An audit of every verb after `group_by()` found more:

- `count()` now returns a table grouped as its input was.
- `select()` on a grouped table crashed when the group column was not picked. It now
  keeps that column in front, as dplyr does ("Adding missing grouping variables").
- `distinct(x)` on a grouped table crashed. The group columns now count as named.
- `rename()` of a group column left the groups pointing at the old name.
- `head()` and `tail()` treated a table as a list and returned its first or last
  **columns**, printed as a list. This had nothing to do with groups; it was wrong
  for every table. They now cut by rows and keep the row numbers, as R does.

`mutate()`, `filter()`, `arrange()`, `slice()`, `left_join()`, `ungroup()` and
`summarise()` were already right.

How `head()` on a table went unnoticed: no lesson uses it, and no reference case
did. It is the first thing a student types in RStudio, so the sandbox was the place
it would have shown.

Limits. dplyr itself is not installed here, so what dplyr does with groups is taken
from its documentation and checked only as numbers against base R. `arrange()` on a
grouped table ignores the groups, as in dplyr; `.by_group` is not supported. The
pivots still drop groups.

Verified: 22 new reference cases (134 in all) agree with real R; eight mutations of
the fixes are each caught by them.

## D49 — Exercise 23 gets a task for those who want more: draw the report

Lecture 3 ends with a table of percentages, and lecture 4 starts by drawing tables
like it. The author asked for a bridge inside the trainer: an optional task in
exercise 23 that turns the report into bars.

The task gives the whole table in the box and asks only for the two lines a plot
adds: `ggplot(aes(x = grupa, y = procent))` and `+ geom_col()`. `ggplot()` has no
scene before it here, so the hints carry the syntax in full, and the note sends the
student to exercise 24 for the plot and 28 for `n` on the bars. The last line of
the table is broken in two so that `|>` after it fits the box.

Wrong answers it names: the table left as a table, axes with no layer, `|>` between
the layers, `geom_bar()` counting the rows of the report (bars of height 1),
`geom_bar()` given a y, the number of people drawn instead of the percent, and the
axes swapped.

Like every task "dla chętnych" (D41), it does not count towards finishing the
exercise, and the way on stays the main button.

Limit: `requireCalls: ['ggplot', 'geom_col']` is kept for its messages, but it is
not what refuses a wrong plot. A mutation that drops it survives, because no other
call draws the same bars: `geom_bar(stat = "identity")` is refused by the engine.

Verified: the lesson suite (601 checks), the bundle walk with eight extra tasks, four
of five mutations of the task caught (the fifth is the redundancy above), and a
browser walk at 1280 px and 375 px.

## D50 — Why a function exists, before how it works (pilot: exercise 18)

The author's remark: the exercises start well, with a question, but a new function
arrives without saying what it is for and when to take it instead of the one before.
The example was `case_when()`: usually defined as a way to vectorise a chain of
`if` / `else if`, and that definition is worth showing, together with why
vectorising was needed at all.

Exercise 18 now tells it as one story in three scenes:

1. Plain `if` / `else if` decides for **one person**: `wiek <- 45` gives "30-49".
   The same `if` on the column stops with an error, because eight people would need
   eight decisions. The scene opens on that error, and the diagnosis under it says
   what to use instead.
2. `if_else()` is `if` / `else` made for every row.
3. `case_when()` is `if` / `else if` made for every row, the tool for more than two
   groups. The sandbox opens with the same three groups written as nested
   `if_else()`: it works, and reads inside out.

The glossary lines for both functions now say the same: "`if` / `else` dla każdego
wiersza" and "`if` / `else if` dla każdego wiersza".

A scene could not fail until now. `fails: true` lets one show R refusing: the lesson
suite checks that its last line fails and that every line above it runs. The
diagnosis for `if` on a vector now names `if_else()` beside `ifelse()`.

Plain `if` / `else if` now has a picture of its own: the recode table of
`case_when()` with a single row. The conditions stand in reading order, the first
TRUE is lit, the ones after it and `else` stay blank. Two scenes later
`case_when()` draws the same table with a row per person. That is the picture of
"vectorised": the same decision, made for every row. The scene's pointer pulses on
the one-person `if`, so a student clicks it and sees the single row first.

This is a pilot. The same "what for, and instead of what" opening may suit other
functions; which ones is the author's call.

Verified: all suites pass; three mutations of the new scene (no `fails`, a first
line that fails too, a last line that runs) and four of the `if` picture (not
routed, wrong condition lit, `else` column lost, `else` not taken) are each caught;
browser at 1280 px and 375 px.

## D51 — `if` on a column: too many answers, not a dropped column

The author's remark on the scene of D50: it read as if `if` checked one cell and
the rest of the column fell out, while the stage drew `ankieta$wiek < 30` as an
operation on the whole vector. Both pictures were true, and nothing joined them.

Now they are joined in two places:

- The example of one person is taken from the column: `wiek <- ankieta$wiek[3]`,
  person 3, 45 years. The sentence says "Osoba 3 ma 45 lat: `if` daje „30-49”. Cała
  kolumna to **8 odpowiedzi**, a `if` bierze jedną."
- When `if` stops on a condition longer than one, the stage draws the condition's
  answers above the error, and the caption says the comparison worked for every
  person; it is `if` that can take only one way. So the vector picture and the
  error tell one story: the comparison is vectorised, `if` is not.

Verified: a picture check (answers drawn, error kept, caption names the count),
which fails with the new branch switched off; all suites; browser at 1280 px and
375 px.

## D52 — The `if` scene, simplified

The author found the scene of D50 and D51 overloaded: four lines of code, a chain of
`else if`, an error, a long diagnosis under it, and eight answers on the stage. The
idea behind it is one sentence: plain `if` makes one decision, and a column needs
one for every person, which is why `if_else()` exists.

Now two neighbouring scenes say it with the same words:

1. `wiek <- ankieta$wiek[3]` and `if (wiek >= 40) "40+" else "do 39"`. The stage
   shows the recode table with one row. "`if` decyduje za **jedną osobę**: osoba 3
   ma 45 lat, więc „40+”."
2. `if_else(wiek >= 40, "40+", "do 39")` inside `mutate()`. The same table with eight
   rows. "`if_else()` to ten sam `if` dla **każdego wiersza**."

One row against eight carries the point; no error is needed. The `else if` chain
moved to where it is used: the `case_when()` scene calls it "`if` / `else if` dla
każdego wiersza".

The error scene and the `fails` option for scenes (D50) are gone, since nothing
uses them. The picture of `if` on a column (D51) stays: a student who types it in
the sandbox still sees the comparison's answers above the error.

Verified: all suites; browser at 1280 px and 375 px.

## D53 — Which functions come from a package

The author asked for a mark that tells where the code works with dplyr and where
with standard functions. In the trainer every function is loaded at once, so nothing
told `if_else()` (dplyr) from `ifelse()` (base R), while in RStudio the first one
works only after `library(dplyr)`.

`src/core/packages.js` lists the functions of each package the course uses: dplyr,
tidyr, stringr, ggplot2, forcats. Anything else the trainer provides is base R
("bazowy R"). The mark appears in three places:

- **On the stage**, beside the code of the clicked call: a small tag "dplyr" or
  "bazowy R". A student's own function gets none. A call after `|>` is labelled too.
- **In "Ściąga"**, in every function's line: `if_else()` dplyr, `mean()` bazowy R.
- **Under the exercise title**: what to load in RStudio, "W RStudio:
  library(dplyr) library(tidyr)", or "bazowy R" when nothing is needed. It is worked
  out from the functions the scenes, the sandbox and the task call. The task "dla
  chętnych" is left out, so exercise 23 does not ask for ggplot2 on its main path.

`tibble()` belongs to the tibble package; it is marked dplyr because
`library(dplyr)` is what makes it available. `reorder()` is base R (stats), unlike
`fct_reorder()`.

On the way: the glossary lines of `if_else()` and `case_when()` written in D50 held
backticks, which the glossary shows as they are. They are plain text now, and a
glossary check forbids markup in function lines.

Verified: the map against the engine (every listed function exists; nothing that
looks like a package function is left as base R; 34 named pairs), the stage tag
(dplyr, base R, after a pipe, none for an own function), the header of four
exercises in the built file, four mutations caught (one survived at first and got
the 34 pairs), browser at 1280 px and 375 px in both themes.

## D54 — Exercise 18 read as a second-year student

A walk through exercise 18 as a sociology student would take it: every sentence and
caption read, the code clicked, and twelve likely answers typed into the task. The
story held, but two pieces of syntax arrived unexplained, and five answers got a
message that did not help. All of it is fixed:

1. `if` appears here for the first time in the course. The scene now says how it is
   written: "`if (warunek) A else B` wybiera A albo B dla **jednej osoby**." The age
   of that person is `wiek_osoby`, so it cannot be taken for the column `wiek` that
   `if_else()` uses in the next scene.
2. `if_else()` says its arguments again: condition, value for TRUE, value for FALSE.
3. The scene with `count()` answers the opening question: "**3 osoby** mają 40+".
4. `case_when()` says what `~` is: "Przed `~` **warunek**, po `~` **wartość**".
5. "Ściąga" has two new cards, `if else` and `~`, with the parts of each labelled.
6. The caption of the one-row `if` picture no longer names `case_when()` before it
   is shown: "Jedna wartość, jeden wynik. if_else() zrobi to samo dla każdego wiersza."
7. The task now answers five mistakes in their own words:
   - "srednia" without the accent: one label differs from the prompt (it was "the
     levels are mixed up", which sent the student to the order of conditions);
   - `ocena == 1:2`: compares in turn with 1, 2, 1, 2; several values need `%in%`;
   - `=` instead of `~` in `case_when()`: a diagnosis with the line fixed (the parser
     asked for a closing bracket);
   - a missing comma between lines: "Brakuje przecinka", naming the line and the fix
     (also "something is unclosed" before);
   - `ankieta |> case_when(...)` without `mutate()`: "case_when() dostał całą
     tabelę. Nową kolumnę robi mutate()".

The same piped mistake with `if_else()` is caught earlier by R itself: it evaluates
the arguments and stops at the bare column name, whose hint already says the name
works inside `mutate()`.

Verified: two near-misses, five behaviour checks and two glossary detections added;
five mutations (each new diagnosis and the table check switched off) caught; all
suites; browser at 1280 px and 375 px.

## D55 — Exercise 19 read as a second-year student

The same walk as D54, on the percentages exercise: every sentence and caption read,
`sum(n)` clicked, thirteen answers typed into the task. The idea came through; two
right answers were refused, and the most common mistake with NA got a wrong hint.

Scenes:

- In a grouped `mutate()` the stage now names the group of each evaluation, as it did
  for `summarise()`: "Grupa Gdańsk: … 4", "Grupa Kraków: … 6". Before, clicking
  `sum(n)` in the scene that says "Kraków: 4 z 6" showed a bare 4.
- That scene says why NA is back: "Kraków: 4 z 6, z jednym NA". The task joins it
  with the scene that removed the missing answers.
- The prompt names the column: "(kolumna **procent**)".

Task:

- Accepted now: the keys the other way round, `count(opinia, miasto)` (row order no
  longer matters), counts made with `group_by()` and `summarise(n = n())` instead of
  `count()` (the author's choice: the same numbers, a longer way), and `drop_na()`.
- `filter(opinia != NA)` empties the table; it was told "brakuje `* 100`". It is now
  told that nothing compares with NA and what removes missing answers.
- One denominator for every row (`n / nrow(ankieta)`, a number) and a percent turned
  into text with "%" get messages of their own.

Engine:

- `drop_na()` from tidyr exists now, drawn as a filter. A student typing it got
  "check the spelling" for a real function.
- The error for `summarise()` given several values ends with "albo mutate(), jeśli
  wynik ma mieć wartość dla każdego wiersza tabeli", since that is the usual fix here.

Verified: six reference cases for `drop_na()` against R (140 in all), three
near-misses and three accepted routes, a picture check for the group captions, seven
mutations caught, all suites, browser at 1280 px and 375 px.

## D56 — Habits that keep "the first TRUE wins" from biting

The author asked for good practice beside the scene where `wiek < 50` takes the
young: knowing the rule is not the same as knowing how not to trip on it.

Three places, each short:

- **The scene** now ends with the rule to follow, not only the trap: "Pierwszy TRUE
  wygrywa: `wiek < 50` zabiera młodych. Dlatego **najwęższy** warunek stoi pierwszy."
- **The sandbox** opens with the habits in one sentence (narrowest condition first,
  a range closed on both sides, missing answers on their own, `count()` at the end)
  and a chip for each one that was missing: the middle group written as
  `wiek >= 30 & wiek < 50` and listed first, which still comes out right because a
  closed range does not depend on order; and `case_when()` followed by
  `count(grupa)`, which shows every group and the one NA at a glance. The chip with
  `is.na(wiek) ~ "brak danych"` first was already there.
- **"Ściąga"** cards may now carry a "Dobra praktyka" line, held to 100 characters
  like the rest. The `~` card has the first one.

Verified: all suites; the closed-range chip gives the same groups as the ordered
scene; browser at 1280 px and 375 px.

## D57 — Exercise 20 read as a second-year student

The walk of D54 and D55 on the cross-table exercise. The scenes held up well; what
failed was the student reaching for what lecture 1 taught (`table()`) or for real
tidyr that the trainer did not know.

- **Why not `table()`**: the scene with means says it now, "Średnie zamiast liczb,
  czego `table()` nie zrobi". `table()` counts people; `pivot_wider()` lays out any
  value.
- `table(a, b)` is still not drawn by the trainer, but its message no longer reads as
  a dead end: "W RStudio `table(a, b)` zrobi tabelę krzyżową… tę samą tabelę dają tu
  `count()` i `pivot_wider()`".
- The message about the trainer's limits named "bazowy R, dplyr i stringr". It names
  tidyr and ggplot2 too. The message for `plot()` said plots are made in RStudio; it
  points to `ggplot()` now.
- `values_fill = list(n = 0)` is accepted, as in tidyr.
- `replace_na()` (tidyr) exists: on a table with `list(col = value)`, on a vector
  inside `mutate()`. The value takes the column's type, so a count stays a count.
- `as.data.frame()` answers that it works in RStudio and is missing here, instead of
  "check the spelling".
- **The opening picture shows the cross table.** It stopped at `count()`, so the
  question about a cross table had no cross table under it. The before-and-after
  picture now draws `pivot_wider()`: the long rows fly into the wide row they feed,
  the values of `names_from` become columns, and the missing pair stays NA. Exercise
  21 (`pivot_longer()`) does not open with this picture, so the other direction is
  not drawn yet.

Verified: six reference cases against R (146 in all, one with a gap filled from a
list), three accepted routes, four behaviour checks, a picture check of the stages,
five mutations caught, all suites, browser at 1280 px and 375 px.

## D58 — Exercise 21 read as a second-year student

The walk of D54, D55 and D57 on the battery exercise. The fold itself came through;
the student did not know what was folded, and two answers that followed the
exercise's own advice were refused.

- **What p1, p2 and p3 ask** was only in a comment of the hidden setup. The scene
  with the means written by hand now starts with the three questions as comments.
  Its three lines are the same now: `p1` got `na.rm = TRUE` like the others.
- **The exercise opens with a question**, as every other in the lecture: "Które
  pytanie o zajęcia oceniono najwyżej?". The before-and-after picture learned
  `pivot_longer()`: each person's row splits into three answers, which start where
  the person stood and spread out (6 rows, then 18), then group and fold into three
  means. The picture used to start from the first verb with a preview; a pivot has
  an input table instead, and that is now read too.
- **`p1:p3` opened the "Ciąg liczb" card**, which says the colon makes numbers. A
  colon between two names is now its own card, "Zakres kolumn".
- **The trap is named** in the scene with `n`: "`n` to odpowiedzi bez braków: `n()`
  liczyłoby puste".
- The task accepts a rounded mean, and an `n` beside it when it counts the answers
  given (16 in all). An `n` from `n()`, which counts the empty ones too, is told so
  with the numbers. A question column under another name is told its name, instead
  of "the questions merged into one mean".

Verified: two accepted routes, two near-misses, a glossary detection and a picture
check added; six mutations caught; all suites; browser at 1280 px and 375 px.

## D59 — The trap shown with its repair

The author's remark on D56: the scene said that `wiek < 50` takes the young and that
the narrowest condition goes first, but did not show how a student avoids it in the
code in front of them.

The scene now holds both, one under the other, each marked with a comment:

- `# Źle: szeroki warunek stoi pierwszy`, the order of D34, where `wiek < 30` gets
  nobody;
- `# Dobrze: przedział z obu stron`, the same order of lines, with the middle group
  written `wiek >= 30 & wiek < 50`. It no longer reaches the young, so the order
  stops mattering.

The scene opens on the trap; its pointer pulses on `wiek >= 30 & wiek < 50`, and a
click there shows the repaired table with every group filled. The sentence: "Pierwszy
TRUE wygrywa: `wiek < 50` zabiera młodych. Niżej naprawa: przedział **z obu stron**."
The other repair, the narrowest condition first, is the scene before it and a habit
named in the sandbox (D56).

Verified: a picture check that the repaired version gives every group and hides no
condition; all suites; browser at 1280 px and 375 px.

## D60 — Exercise 22 read as a second-year student

The walk of D54-D58 on the join exercise. The three silent things a join does (NA,
a vanished row, doubled rows) were each shown well. Missing were the words "left"
and "right", the opening question, and the habit; and one message blamed a function
the student had not used.

- **Left and right**: the scene with the first join says which is which, "dokłada do
  **lewej** tabeli (`ankieta`) kolumny prawej (`miasta`)". The captions after it
  speak of left and right tables, and so does the name `left_join()`.
- **The exercise opens with a question**, "Jak oceniają zajęcia osoby z każdego
  regionu?", and the before-and-after picture learned joins: the left rows keep
  their places and get the new column, a row with no partner keeps NA there, an
  inner join drops it, and a repeated key makes copies born where their row stood.
  Seven scenes now, the limit.
- **The habit** opens the sandbox: "Nawyk po każdym złączeniu: policz wiersze. Było
  6, ma zostać 6."
- A count that lost the person from Radom said "`inner_join()` gubi osobę z Radomia"
  even when the student had joined with `left_join()` and then filtered the NA row
  away. That case now has its own message: the NA row is a person who answered.
- `merge()` answers that it works in RStudio and that `left_join()` joins here. The
  messages for `merge()` and `as.data.frame()` no longer repeat the function's name.

Verified: a near-miss, a behaviour check and three picture checks (the region added
to the same rows, copies born from Kraków's rows, the inner join dropping Radom);
four mutations caught; all suites; browser at 1280 px and 375 px.

## D61 — Exercise 23 read as a second-year student

The last walk of lecture 3. The main task took every one of twelve right answers
written differently and named both wrong ones; the scenes held. Two things were
fixed:

- **Why `mean(ocena >= 4)` is a percent** was nowhere said. Clicking it showed
  "Średnia = suma ÷ liczba wartości: 2 ÷ 4 = 0.5", a sum of comparisons. The mean of
  a comparison now reads "Średnia z TRUE i FALSE to udział TRUE: 2 z 4, czyli 0.5.
  Razy 100 daje procent", wherever it appears. The glossary line of `mean()` says it
  too: "Z TRUE/FALSE daje udział TRUE".
- **The task for those who want more** refused a decorated plot: a colour, a colour
  per group, the bars turned with `coord_flip()`, and `n` written on the bars, which
  the task's own note suggests. It now takes any plot whose `geom_col()` bars stand
  at the goal's categories with the goal's heights. Bars of the wrong height still
  get their messages.

Verified: four accepted decorations, a caption check, three mutations caught (one of
them: any bars accepted), all suites, browser at 1280 px and 375 px.

## D62 — Exercise 24 read as a second-year student; decorated plots are answers

The first walk of lecture 4. The scenes add one part of a plot at a time and held
up. The task refused right plots and called a typo a missing label.

- **Decorations are answers, in every plot task.** A fixed colour (scene 5 teaches
  it), a flip (a sandbox chip shows it), the values written on the bars, a theme:
  each was refused with "Jeszcze nie to". The comparison has a second mode,
  `compare: { decorations: true }`, used by all five tasks of lecture 4 and by the
  task for those who want more in exercise 23 (which had its own version since D61).
  Every layer of the goal must be drawn by a layer of the answer with the same marks,
  in the same order of layers and of categories, and the labels the goal set must
  match. The answer may add a colour where the goal has none, a flip, a theme, more
  layers. A goal coloured by a column still needs that column's groups.
- **`geom_bar(stat = "identity")`** is `geom_col()`, as in ggplot2. Old tutorials
  write it everywhere; the trainer refused it. Exercise 24 no longer requires
  `geom_col()` by name, so an empty plot is told "Są osie, ale nic nie jest
  narysowane" through its own check instead.
- **A label with a typo** ("Srednia ocena") was told the label was missing. It is
  now told the label differs and must be written exactly, with the Polish letter.
- **`barplot()`, `hist()`, `boxplot()`** point to `ggplot()`, as `plot()` does.
- The first scene asks a question: "W którym mieście odpowiedziało najwięcej osób?"

Verified: two reference cases for `geom_bar(stat = "identity")` (67 in all), four
accepted decorations and one refused answer in exercise 24, three direct checks of
the lenient comparison (another column shaped alike, a theme and a flip, another
order of categories), a behaviour check; six mutations caught, two of them only
after the checks were made sensitive enough; all suites; browser at 1280 px and
375 px.

## D63 — Exercise 25 read as a second-year student

The rule of the exercise, "who counts: the plot or you", carried through every scene,
and the task accepted ten right answers written ten ways. What the walk found:

- **NA dropped in silence (an engine fault).** `geom_bar()` on a number axis skipped
  rows with NA and said nothing: the ratings plot showed nine people and its caption
  said "z 10 wierszy". ggplot2 drops them with a warning. The build now notes the
  dropped rows, as it already did for `geom_col()`, and the caption says so.
- **Two captions in poor Polish**, shown on every plot that needs them: "wypadło 1
  wiersz" and "3 wiersze ułożyło się". They read "Wiersze z NA wypadły bez słowa:
  1 wiersz" and "W 3 słupki ułożyły się dane z 9 wierszy" now.
- **A column in quotes, `aes(x = "plec")`**, draws one bar named plec. The task said
  "other categories than sex"; it now says the quotes make text, not a column, and
  the stage says the same.
- **`ggplot(ankieta, x = plec)`**: ggplot2 lets the stray `x` pass and fails at the
  layer, asking for an `x` the student did give. The trainer stops at `ggplot()` and
  shows `aes(x = plec)`. A deliberate departure from R, for a clearer message.
- **`geom_histogram()`, `geom_point()`, `geom_boxplot()`, `geom_line()`,
  `geom_density()`, `geom_smooth()`, `facet_wrap()`, `facet_grid()`** answer that
  ggplot2 has them and the trainer not yet, instead of "check the spelling". They
  count as ggplot2 for the package labels.

On the way: three behaviour checks read a missing error as a pass, because
`JSON.stringify(undefined)` is not a string. They say "no error" now; a mutation that
let a stray `x` pass found it.

Verified: two reference cases (69 in all), three picture checks, a near-miss, two
behaviour checks, five mutations caught; all suites; browser at 1280 px and 375 px
on a rebuilt file (the browser had served a cached one at first).

## D64 — Lecture 3 as one story: three quick repairs

Asked to read lecture 3 (exercises 18-23) as one immersion, I found the method held
(a question and a picture at every entry, missing data as the thread, `n` beside every
number) and the material did not: each exercise uses its own `ankieta` with other
people and other columns, satisfaction is measured three ways, and the capstone uses
only half of the lecture. A single study running through all six exercises was
proposed and deferred by the author; these three repairs were chosen instead, with
the data unchanged:

1. **A promise kept.** Exercise 18's closing note said `count(zadowolenie)` was "the
   next exercise". Exercise 19 never uses that column. The note now says the next
   exercise shows how to turn such counts into percentages, which it does.
2. **The capstone uses the cross table.** Exercise 23 gets a seventh scene: the report
   laid out with `pivot_wider()`, age group by sex, "jak w ćw. 20", and "100% u kobiet
   30+ to jedna osoba" to keep the `n` habit.
3. **A task for those who want more in every exercise of the lecture**, as in lecture
   2 (D41). Each turns on one point of its exercise:
   - 18: the missing age as its own group, `is.na(wiek) ~ "brak danych"` first;
   - 19: one number per city, where a filter before the percent changes the whole;
   - 20: means across, where the gap must stay NA, not 0;
   - 21: the percent of 4-5 per question, with `values_drop_na = TRUE`;
   - 22: who will be left without a partner, `anti_join()` before the join.
   The lesson suite now requires a task "dla chętnych" in lectures 2 and 3.

Still open, the author's call: one study through the lecture (one set of ten people
carrying every trap: no age, no rating, no men in Warszawa, a city missing from the
second table, empty answers in the battery). It would rewrite the data, the numbers
in every text, the near-misses and the lecture notes.

Verified: 16 near-misses for the new tasks, two lesson checks (extras in lecture 3,
`pivot_wider()` in the capstone), a fact for the new number, six mutations caught;
all suites (13 extra tasks solved in the built file); browser at 1280 px and 375 px.

## D65 — Exercise 23: missing data, before the report

The author agreed that lecture 3 runs missing data as a thread through every exercise
but never gathers it, and asked for an exercise on it before the report. It is
exercise 23, "Braki danych: kody i NA"; the report is 24 and lecture 4 is 25-29.

What it teaches, scene by scene, on one survey of ten people:

1. A question and a picture: the mean rating, with `na_if()` changing `ocena` in
   place (the picture now says "zmiana kolumny" for a column given new values, not
   "nowa kolumna").
2. A survey has two kinds of missing answer. `na.rm` removes NA, but the code 99 for
   "nie wiem" stays a rating, and the mean on a scale of 1-5 comes out 25.
3. `na_if(ocena, 99)` turns the code into NA; the mean is 3.86.
4. Missing counted per column before anything is removed.
5. `drop_na()` with no column removes a person for a missing age although she rated
   the course: 6 people instead of 7.
6. `replace_na()` names a gap, a row "brak danych" in the report.
7. `complete()` writes the pair nobody belonged to, men from Warszawa, with 0.

The task: per city `n` and the percent satisfied, 99 turned into NA, only people
without a rating removed. Six wrong answers are named: 99 kept, `drop_na()` without a
column, `na.rm` instead of removing (so `n` counts the empty), nothing removed, no
`n`, fractions. The task for those who want more: show who will be lost before
losing them, `filter(is.na(ocena) | ocena == 99)`; `== NA` and each half alone get
their own messages.

Engine: `na_if()` (dplyr) and `complete()` (tidyr, with `fill = list(...)`, factor
levels kept, rows in the order of the combinations, columns in their order). Six
reference cases against R (152 in all).

Numbering: references to other exercises in lesson texts are now written by id,
`{ćw:crosstab}`, and turned into numbers when the lessons load. A new exercise moved
four hand-written references ("ćwiczenie 28" would have pointed at the wrong plot
exercise). A lesson check forbids hand-written exercise numbers; the engine messages
that named "ćwiczenie 24" say "wykład 4" instead.

Not done: the lecture notes `docs/wyklad-3-analizy.md` (local, not in the repo) still
describe six exercises; their section 8 on missing data matches this one in spirit.

Verified: 152/152 reference cases, 700 lesson checks (the new exercise's facts tied
to its data, the numbering checks), a picture check; five mutations caught; all
suites; browser at 1280 px and 375 px.

## D66 — Exercise 23 read as a second-year student

The walk of D54-D63 on the new missing-data exercise. The idea came through; the
stage was silent exactly where the scenes turn, and two task messages were wrong.

- **Captions in numbers.** `drop_na()`, `complete()`, `na_if()` and `replace_na()`
  showed "X dostaje argumenty i oddaje wynik" or "działa na każdej komórce osobno".
  They now say what they did: "drop_na() bez kolumn usunął 4 wiersze z NA w dowolnej
  kolumnie. Zostało: 6." (marked as a trap) against "drop_na(ocena) usunął 3 wiersze…
  Zostało: 7."; "complete() dopisał 1 wiersz: pary, których nie było w danych.";
  "na_if() zamienił na NA 2 komórki z kodem 99."; "replace_na() wpisał "brak danych"
  w 3 komórki z NA." Everywhere these functions appear, not only here.
- **"Procent dobry" when it was not.** Keeping the empty answers with `%in% 4:5` or
  `replace_na(…, 0)` counts them as dissatisfied, so the percent is wrong too. That
  case has its own message now; "the percent is right, n is not" stays for `na.rm`,
  where it is true.
- Three answers that got "Jeszcze nie to" are named: no `group_by(miasto)`, pairs
  from `count()` instead of one row per city, and `drop_na()` before `na_if()` (the
  codes become NA after the gaps were removed).

Verified: four near-misses, four caption checks on real code, four mutations caught,
all suites, browser at 1280 px.

## D67 — Lecture 3 read whole, as a student and as an expert

Exercises 18-24 read in one pass, with about a hundred plausible answers run through
the same checks the page uses. Most alternatives were already accepted (nested
`if_else`, `%in%`, `TRUE ~`, `drop_na()` or `na.omit()` for `filter(!is.na())`,
`join_by()`, `filter(ocena != 99)`). Sixteen fixes followed.

**Messages that blamed the wrong thing.**
- 18: a right recoding followed by `count()` got "the levels are mixed up"; now
  "the table is already counted". In the extra task, `wiek == NA` gets "never TRUE,
  use `is.na()`", the scene's labels "18-29" get "the labels are exactly…", and
  overwriting `wiek` gets "the column is called `grupa`".
- 21 extra: `%in% 4:5` with the empty answers kept got "satisfied is 4 or 5"; now
  "the empty answers count as dissatisfied" (as in 23).
- 23 extra: `filter(is.na(ocena), ocena == 99)` and `&` got "`== NA` gives NA";
  now "a comma in filter() means and; or is `|`". `== c(NA, 99)` gets `%in%`-style advice.
- 24: `count(grupa)` got "group_by() is missing"; now "the percent is missing".
  `liczba = n()` gets "call it `n`". `count(miasto)` in 23 gets the same.
- 24 extra: `summarise(...) + ggplot(...)` keeps R's error, and the help below it now
  says the table goes into ggplot() with `|>`, not `+`.
- A label after `~` without quotes gets "a label is written in quotes".
- `t()` joined the unsupported list; it got "typo, there is «n»".

**Right answers that were refused.** The share from `summarise(mean(opinia ==
"dobra", na.rm = TRUE) * 100)` in 19's extra (a chip of the same exercise shows it);
an `n` beside the percent in 21's extra (the lecture's own advice; the task already
allowed it); the NA region named with `replace_na()` in 22 (its own note says so);
`geom_bar(stat = "identity")` in 24's extra (it got "geom_bar counts rows, height 1").

**The seam between 23 and 24.** Exercise 23 teaches `drop_na(ocena)`; the report
right after it removed gaps with `filter(!is.na())`. Exercise 24 now uses
`drop_na(wiek, ocena)` in its scenes, solution, hints and messages (the `filter()`
form still passes), and 23's scene 5 says `drop_na(ocena)` is `filter(!is.na(ocena))`.
23's scene 7 names its link to `values_fill` in exercise 20.

**Engine closer to RStudio.**
- `na_if(ocena, "99")` passed here and fails in dplyr 1.1 (the code is cast to the
  column's type). It is an error now, with the fix.
- `.by` in filter/mutate/summarise/slice was taken for a column. It now says it works
  in RStudio and the trainer uses `group_by()`.
- Names may hold Polish letters (`średnia <- 3`), as in R in a UTF-8 locale; the
  lexer said "Nierozpoznany znak".

**What RStudio will say and the trainer never did.** "Dalej w RStudio" lists three
more messages lecture 3's code produces: summarise's grouped output, "Joining with
`by = join_by(miasto)`", and the many-to-many warning. Exercise 22's scene 7, where
Kraków repeats in both tables, says RStudio will warn.

**Method.** 21 says a mean of a 1-5 scale is a convention (the gaps between answers
need not be equal); the share of 4-5 does not assume it.

Verified: 23 new lesson checks (near-misses, accepted variants, engine errors as in
RStudio, Polish names), two diagnosis checks, seven mutations caught, all suites;
browser at 1280 px (23's scenes 5 and 7, the comma message) and 375 px (the RStudio
page, no sideways scroll). dplyr was not run locally (the R oracle has base R only);
the dplyr 1.1 behaviour is from its documentation.

## D68 — Lecture 3 walked on the live site

A script drove the published page through `window.app`: every step of exercises
18-24 (65), every sub-expression on every scene (454 clicks), every chip (32), every
declared wrong answer through the task's own check (108), every hint, and all 14
solutions. Nothing failed: no raw keys, no script errors, every message as declared.
The defects were in what the stage said and in one corner of the layout.

**Captions read one by one.**
- One value compared or computed was "Porównanie w każdej komórce osobno" or
  "Działanie osobno w każdej komórce: 1 raz", in the scene about one person. It is
  now "Jedno porównanie, jeden wynik: TRUE." (and the same for arithmetic and `&`).
- `drop_na(wiek, ocena)` removed rows "w tej kolumnie"; with more columns it is
  "w którejś z tych kolumn".
- `pivot_wider()` with no row key said "Jeden wiersz to teraz jedno: -."; with a key,
  "Jeden wiersz to teraz jedno: grupa." Now "…a w wierszach zostaje «grupa»" and,
  without a key, "Zostaje jeden wiersz na całą tabelę."
- The group prefix gave "Grupa Gdańsk: Suma wszystkich komórek: 4" (two colons, a
  capital after one). Now "Grupa Gdańsk. Suma…".
- `list(n = 0)` in `complete(fill = …)` had the generic "list() dostaje argumenty i
  oddaje wynik"; now "list() zbiera wartości z nazwami w jedną paczkę: n = 0."
- The step picture of exercise 24 called its `drop_na()` stage `filter()` (the
  engine reports both as a row filter). The stage is named "bez braków", "To robi
  drop_na()"; the name does not pass on to the stages after it.

**A value chip nobody could reach.** The chip after a line sat past the end of the
textarea's own scroll: on a phone after any long line, and on a 1280 px screen in 16
of lecture 3's steps (a 47-character line already pushes it out). The whole box now
scrolls when the code is wider than it: the textarea and its highlight layer are as
wide as the longest line, the chips count in the box's scroll, the caret still
brings the box along when typing, and a resize fits the width again. Code that fits
is unchanged.

Verified: six caption checks on real code, four mutations caught, all suites; in the
browser at 375 px all 105 chips of lecture 3 are within the box's scroll, the caret
follows typing to both ends, nothing scrolls the page sideways; at 1280 px in both
colour schemes. An answer the check accepts by another road (exercise 19's
`summarise()`) shows no red marks against the goal.

## D69 — An empty table printed as no table

Updating the lecture 3 notes (teacher-only, `docs/wyklad-3-analizy.md`), every R
example in them was run through the engine and compared with the output the notes
print. One of the new examples, `filter(ocena == NA)`, printed "data frame with 0
columns and 0 rows". R names the columns and says `<0 rows> (or 0-length
row.names)`: the table is empty, not gone, and the column names are what tell a
student which table it is. The printer now does as R does; "0 columns" stays for a
table without columns. Two cases joined the R-oracle suite (eval 150/150), and the
old printer fails them.

The same check corrected D67: the trainer does print the many-to-many warning, in
Polish, in the console. What it leaves out are the two messages that are only
information (grouped output, the guessed `by`).

The notes now follow lecture 3 as the trainer has it: seven exercises (18-24), a
chapter on missing codes (`na_if()`, `drop_na()` with and without columns,
`replace_na()`, `complete()`), the report with `drop_na(wiek, ocena)`, `if` for one
person, two-sided intervals and the four habits of `case_when()`, one number per
city, mean versus share of 4-5, and a chapter on what RStudio will say. All 44
examples with printed output match the engine.

## D70 — Why a long table: a ranking the wide one cannot make

Students read a wide table at once and did not see why anyone makes it long. Read as
a student who knows vectors, exercise 21 showed why: three questions, and "which is
rated highest" was answered by a wide `summarise()` and the eye. The long table was a
detour.

The exercise now has a battery that needs it: trust in six institutions (sąd,
policja, sejm, media, uczelnia, samorząd), eight people, 1 to 5, and a question that
is a ranking, separately for women and men. The data make the answer differ: women
trust the Sejm least, men the media. With six columns the eye no longer ranks, and
`arrange()` on the wide summary orders the two sexes, which is the scene's point:
`arrange()` orders rows, and the institutions are not rows.

The argument is the vector mechanics students know from lecture 1. The institution
lives only in the column names; no vector stands beside the ratings and says which
institution each one is about, so nothing can filter, group or arrange by it.
(Saying "a column name is not a vector" would fail: `names()` is one. What is missing
is a vector parallel to the ratings.) `pivot_longer()` makes it; one scene then picks
the Sejm's ratings the way `ocena[plec == "K"]` picked, and the next says what the
long table adds: `group_by()` does that for every institution, nobody types a name.

The task is the ranking per sex (`arrange(plec, srednia)`); the extra task ranks the
share of 4-5. The data were tuned so every declared mistake is visible: one rating of
the police is missing, so counting the empty as distrust changes a percent (with the
gaps only in the Sejm and the media, both 0% either way, it would have passed).

Accepted by another road: men above women (whole blocks may swap, mixed sexes may
not), `group_by(instytucja, plec)`, ratings dropped while folding, n beside the mean,
and `arrange(srednia, .by_group = TRUE)`. The last one exposed an engine bug: `.by_group`
was taken for a sort key of one value and silently ignored. `arrange()` now puts the
grouping columns first when it is TRUE; two pairs against base R cover it. New
messages: the lowest only via `filter(srednia == min(srednia))` ("that answers who is
at the bottom; the task wants the whole ranking"), the sexes spread back by
`pivot_wider()`, unsorted, mixed sexes, and from the highest.

Verified: twelve near-misses in the task and seven in the extra, six accepted variants,
four mutations caught, all suites; browser at 1280 px (the wide scene's `arrange()`,
the picked vector, the five steps of the opening picture).

## D71 — Exercise 21 read again as a student

The rebuilt exercise (D70), walked as a second-year student with a dozen answers
nobody had declared.

- **The scene that should show the point did not.** `arrange(sejm)` on the wide
  summary moved nothing: women were already first. The caption said "rows
  reordered" over an unchanged table. It is `arrange(media)` now; men's lower mean
  puts them on top, and the swap of the two sexes is what the scene is about.
- Scene 4 said "you do not type the name" over code that types "sejm". It now says
  the name is typed by hand here and `group_by()` does it alone.
- `pivot_longer(-plec, ...)` folds the `id` into an institution, and got "the means
  are right". It now names the `id`.
- `median()` instead of `mean()` got "the means are right, sort them". The means are
  now checked against the data before the order is judged.
- A mean rounded to one decimal gives the same ranking and is accepted (tolerance
  0.05).
- Extra task: a mean beside the percent is accepted (the note asks for both), the
  percent under another name is named, and a long table from `count()` is told it
  needs one row per institution.

Notes and textbook text updated to `arrange(media)`. Verified: five new near-misses, two new accepted variants,
five mutations caught, all suites, every example of both documents against the
engine.

## D72 — Exercise 20 read as a student

The cross table, walked as a second-year student, with the lecture's open problem in
mind: students read wide tables and do not see what the long ones are for.

- The sandbox had no words of its own. It now says the point that exercise 21 builds
  on: counting is done on the long table, the wide one is for reading, so
  `pivot_wider()` stands at the end.
- `pivot_wider()` straight on the survey, the commonest picture of "wide" (cities
  into columns), got "no man answered in Warszawa, fill 0". What happened is that
  the ratings spread and every person stayed a row; the message says so and points
  to `count()`.
- Counts made by `group_by()` and `summarise(n = n())` are the same counts and were
  refused for not calling `count()`. Only `pivot_wider()` is required now.
- A row total beside the cities (`razem = Gdańsk + Kraków + Warszawa`) is a report's
  habit and is accepted: a column holding each row's sum is set aside.
- Extra task: `mutate()` in place of `summarise()` (people stay rows) and an `n`
  kept beside the mean (it splits the rows of the wide table) got the general
  message; both are named. `values_fn = mean`, which works in RStudio, said
  "pivot_wider() does not understand values_fn"; it now says it works there and
  the mean is a step of its own here.

Verified: three new near-misses, two accepted variants, an engine check of the
`values_fn` message, five mutations caught, all suites; browser at 1280 px.

## D73 — Exercise 22 read as a student

- **The join captions counted where they could name.** "Bez pary w prawej tabeli:
  1 wiersz z lewej… Z prawej tabeli nie wchodzi 1 wiersz" made the student find
  the row. The join event now carries the key values without a partner, and the
  captions name them, three at most: "Bez pary w prawej tabeli: Radom… Z prawej
  tabeli nie wchodzi: Poznań." Everywhere a join is drawn.
- **The right person found the wrong way passed.** The extra task asks for the
  people whose city is not in `miasta`; `filter(miasto == "Radom")`, typed after
  looking at the data, and `anti_join(uczelnie, ...)`, which misses Radom by chance,
  both passed. The answer must now come from a comparison with `miasta`: Radom by
  hand is told that with three hundred cities nobody can, the universities that
  the question is about the other table.
- Answers that got "Jeszcze nie to" are named: `count(miasto, region)` in the task
  (pairs, not regions), a mean beside `n` (one column too many), `region == NA` in
  the extra task, and `count()` after `anti_join()` (a number, not the people).

Verified: six new near-misses, the join caption tests rewritten to the named keys,
four mutations caught, all suites; browser at 1280 px (scenes 3 and 6, the
hand-picked message).

## D74 — Exercise 21: four vectors, one line

The author found D70 made the exercise harder, not clearer. It explained four things
at once: why a long table, picking from a vector (`dlugo$zaufanie[dlugo$instytucja
== "sejm"]`, which answered a question nobody asked), the price of a long table
(`n()` counts the empty ratings) and `values_drop_na`. Six institutions, missing
ratings and sixteen near-misses on top.

The intuition was simpler: one grouped vector is easier than four vectors one by
one. The exercise is now built on that alone.

- **Data.** Four institutions (`sad`, `policja`, `sejm`, `media`), 8 people, no
  missing ratings. The answer still differs by sex: women trust the Sejm least
  (1.75), men the media (2.00), and the common ranking puts the media at the bottom.
- **Scenes, 7 to 4.** The question; four lines of `mean(ankieta$...)`, one per
  vector, which students know from lecture 1; `pivot_longer()` puts every rating
  into one vector `zaufanie` with `instytucja` beside it; one `mean()` under
  `group_by(instytucja)` does all four, "and would do twenty". The row-is-a-rating
  price moved to the play line (32 rows, 8 people times 4).
- **Gone:** the vector-picking scene, the "`arrange()` on the wide summary orders
  the sexes" argument, the `count()` and `values_drop_na` scenes, and the
  `na.rm`/`n()` traps (`hasNA`, `nCountsEmpty`, `emptyAsAnswer`).
- **The task** is the last scene plus sex: `group_by(plec, instytucja)` and
  `arrange(plec, srednia)`. Fourteen near-misses. The extra task is the share of
  4-5 per institution, now without missing ratings (police 75%, media 0%).
- **Missing ratings moved to exercise 23.** A scene with a three-person battery
  and two empty ratings: an empty rating in a long table is a whole row, and
  `values_drop_na = TRUE` drops it, 4 rows of 6. Exercise 23 keeps seven scenes:
  the "count the gaps in every column" scene became a play chip (its advice is
  already the play line). `data.frame()` got its glossary line, now that a scene
  shows it.

Verified: FACTS rewritten for the new numbers, two new accepted variants (`na.rm`
out of habit, `-c(id, plec)`), four mutations caught, all suites; browser at
1280 px (four means, the 32-row fold, the ranking, the exercise 23 scene).

## D75 — A result chip fits its code line

The author saw the table thumb after `pivot_longer()` in exercise 21 drawn over
the line above it. A chip is one code line tall (24.75 px), but the table thumb
in it drew up to fourteen rows of squares, about 80 px, centred on the line. It
showed only on long tables, so 32 rows of ratings made it plain; it was there
before for every table longer than three rows. The plot thumb was 29 px.

In a chip a table now shows three rows of squares and no "⋮" (its size is written
beside it: "32 × 4"), and a plot thumb is 32 px wide instead of 44. Everywhere
else the thumbs are as they were.

Verified in the browser: every chip of every scene and play chip of the 29
exercises (339 chips) measured, none taller than its line (25 px at most).

## D76 — Lecture 4 read with the one-idea lens

Before new lectures the method was distilled into a skill (one idea per exercise,
a cost the student can count, a question that needs the tool, a trap beside its
repair, the lesson's own advice always accepted). Lecture 4 was read against it,
and 56 plausible answers went through the tasks' own checks. The lecture held up
better than exercise 21 had: one idea each, traps beside repairs. Ten changes:

**Errors.**
1. Exercise 29 refused what its own scene 4 teaches: `geom_text(aes(label =
   paste0("n = ", n)))` was told "the percent stands over the bars". The plot
   comparison for decorated answers now takes a label that holds the goal's value
   as a whole word ("n = 4" for 4, not "n = 40"); the messages tell a percent from
   any other wrong label.
2. Exercise 28: `factor(praktyka, labels = c(...))` without `levels` renames the
   alphabetical levels, so the bars stand in the right order with someone else's
   counts. It got "Jeszcze nie to"; it now gets its own message: `labels` renames,
   `levels` orders.
3. `geom_text(label = n)` said "geom_text() does not know the setting label" in the
   trainer, as if it were a limit of the trainer. It is the `fill = plec` slip: it
   now says the column belongs in `aes()`. (`n` alone finds dplyr's function, which
   counts as not found.)
4. Real ggplot2 the trainer lacks was called a typo: `scale_y_continuous()`,
   `scale_x_continuous()`, the `scale_fill_*`/`scale_colour_*` pair, `xlim()`,
   `ylim()`, `geom_label()`. They are named now; `scale_x_discrete()` points to the
   order of levels, `ggsave()` to the RStudio page.

**One idea per exercise.**
5. Exercise 25 lost its fixed-colour scene: exercise 27 has it beside the trap it
   repairs (`fill = "blue"` inside `aes()`). Exercise 25 keeps a chip with a colour.
6. Exercise 25 opens on its table being made, `liczby <- ankieta |> count(miasto)`,
   from lecture 3, and no longer says the plot shows "at a glance" what three
   numbers show as fast.
7. Exercise 26's scene with ratings on the x axis (a second idea) is a chip now.
8. Exercise 28's `coord_flip()` scene is a chip: lying bars are layout, not order.
   `fct_infreq()` and `reorder()` stay as scenes: one idea, the levels by count,
   once for raw rows and once for a counted table, as in exercise 26.
9. Exercises 26 and 27 open with a question, as the rest of the course does.

**The bridge.**
10. "Dalej w RStudio" has a fourth step, saving a plot for the report: the Plots
    pane, Export or `ggsave()` with its size given (without it the plot takes the
    window's size), and `library(ggplot2)`. The list of messages adds ggplot2's
    warning about rows removed for missing values, which the trainer shows only as
    a caption. Its wording is ggplot2 3.5's, from the documentation: ggplot2 is not
    installed here.

Verified: five engine checks, three accepted variants, three near-misses, five
mutations caught (labels compared strictly, no word boundary, the label branch
off, the relabelled branch off, `scale_x_discrete` unnamed); all suites; in the
browser the five exercises walked (every step, 222 sub-expressions selected, every
chip, 45 declared wrong answers, 5 solutions, no raw keys), every result chip
inside its line, and at 375 px no sideways scroll on any step or on the RStudio page.

## D77 — Exercise 25 read as a second-year student

Every sentence and caption read, every part clicked, 33 answers typed into the task
(13 in D76, 20 more here). The right routes all passed (`data =`, `mapping =`,
single quotes, `labs()` before the layer, `ylab()`, a colour per city, a theme, a
flip, a title of one's own). What misled were the messages for the commonest slips,
two captions and an unnamed table. Nine changes:

1. **A column in quotes**, `aes(y = "srednia")`, was told that y needs numbers and
   that `coord_flip()` lays bars down. It is now told that the quotes make text, not
   the column: `aes(y = srednia)`. A quoted x in the task gets the same advice.
2. **A layer inside `ggplot()`**, `ggplot(srednie, aes(...), geom_col())`, drew axes
   only and was told to add `geom_col()`, which the student had written. It now stops
   and says the layer stands inside the bracket and goes after it with `+`. A
   deliberate departure: ggplot2 would draw empty axes without a word.
3. **`+ geom_col` without brackets** was "not an ordinary value". It now says that
   without brackets it is the function itself.
4. **A label without quotes**, `labs(y = Średnia ocena)`, was a parse error about a
   closing bracket (one word: an object not found). Both now get "a label is
   written in quotes" with the student's line corrected, for `labs()`, `xlab()`,
   `ylab()` and `ggtitle()`.
5. **"Średnia ocena "** with a trailing space was told to mind the Polish letter.
   The label message now tells a space, a letter (`Srednia`, `średnia`) and other
   words apart.
6. **"liczby dostaje nową wartość, a stara przepada"** in scene 1, where the table is
   rebuilt with the very value it had in the hidden setup. An assignment that keeps
   the value now says so; a real replacement keeps its warning. Everywhere.
7. **"Rysuje dopiero geom"**: the word had not been introduced. Now "Rysuje dopiero
   warstwa, np. geom_col()".
8. **The task's table was never on screen** and its columns were not named. The
   prompt names them: `srednie` (kolumny `miasto` i `srednia`).
9. **A mean rounded inside `aes()`** was "Jeszcze nie to". Heights within 2% now
   pass; the counts of `liczby` still do not.

Verified: three engine checks plus one for the other branch, three diagnoses, two
near-misses, an accepted variant, three caption checks; eight mutations caught (one
first missed a branch no test reached, which then got its test); all suites; in the
browser exercise 25 walked (7 steps, 36 parts, 5 chips, 11 wrong answers, the
solution) with each new message seen on the page, and at 375 px.

## D78 — Exercise 26 read as a second-year student

Every sentence and caption read, every part clicked, 22 answers typed into the task.
The scenes held (the piled-up bar of 15 beside its repair), and the right routes
passed: `count()` with `geom_col()`, `group_by()` with `summarise()`, `count(name =)`,
`stat = "count"`, `aes()` inside the layer, colour by sex, dodge, labels, numbers on
the bars. Seven changes:

1. **A narrower bar was another answer.** `geom_bar(width = 0.5)` got "Jeszcze nie
   to", though exercise 25 shows width in a chip. The lenient comparison for plot
   tasks now matches bars by their centre, not their edges, so width is a
   decoration. The strict comparison (used where plots must be the same) still
   tells them apart.
2. **Bars split by city**, `aes(x = plec, fill = miasto)`, were told their heights
   were wrong. They are right; the bars are split by a variable the question does
   not ask about. Stacked or side by side, that is what the message says now.
3. **The person without a rating filtered out** first gave 5 and 4 and the advice
   that `geom_bar()` counts, which the student had used. It is now told that this
   person answered the survey, and the question is about sex.
4. **Shares instead of people** got the same `geom_bar()` advice; now "to udziały,
   a pytanie jest o liczbę osób".
5. **`y = ..count..` and `y = after_stat(count)`** from tutorials were "not found"
   and "check the spelling". Both are named as ggplot2's (`..count..` its old
   spelling) that work in RStudio and are not needed: `geom_bar()` counts anyway.
6. **A column one capital letter off**, `aes(x = Plec)` or `filter(Plec == "K")`,
   pointed to the memory panel, where columns do not show. The name lookup now finds
   the column under another case and says so: "W tabeli «ankieta» jest kolumna
   «plec», a nie «Plec»". Everywhere, not only in plots.
7. **A missing answer as a bar.** The chip with `factor(ocena)` drew five bars and
   said nothing about the fifth being NA, beside a chip with numbers that says the
   NA row dropped out. Its caption now says one bar is NA, a category of its own.

Found on the way: the first edit for item 1 changed both comparisons, because the
line was the same in the two; a plot check that a narrower bar is another plot
caught it.

Verified: three near-misses, two accepted variants, three diagnoses, an engine check,
two caption checks; eight mutations caught; all suites; in the browser exercise 26
walked (6 steps, 39 parts, 5 chips, 12 wrong answers, the solution, the narrower
bar) with each new message seen on the page, and at 375 px.

## D79 — Exercise 30, a plot step by step; the strip says what each step added

The author's aim: show students how a complex visualisation is built layer by layer.
A static diagram of the grammar of graphics was weighed and left out: seven planes,
two of which (scales, facets) the trainer cannot draw, and a picture drawn by hand,
not from the code on screen. Two things were missing instead. No exercise built a
plot longer than four parts. And the strip "warstwa po warstwie" above a plot
showed one card per `+`, but after the bars every card looked the same: text and
titles are not drawn at thumbnail size, and a card was named only by its function.

**The strip.** Under each card it says what the step added: "osie", "słupki obok
siebie", "napisy: n", "podpisy: title, y", "osie zamienione", "wygląd". In a
thumbnail, text is drawn as small dashes where it stands and a title as a bar at the
top, so a step that adds them looks different from the one before. Everywhere a plot
is built with `+`.

**Exercise 30, "Wykres krok po kroku"**, closes lecture 4 as "Od pytania do tabeli"
closes lecture 2. One idea: a complex plot is simple steps, one `+` each, run after
every one. No new function. The question (are women and men equally satisfied in
each city?) has an answer that differs (men in Kraków, women elsewhere) and an n
that matters (100% in Warszawa is two people). One scene per step: the table,
`aes()` with colour by sex, bars side by side, n over them, labels, a theme. The
sandbox opens with the habit, and its first chip is the trap: text over
side-by-side bars without `position_dodge()` stands between the two bars.

The task builds the same kind of plot from another table (by age group). Twelve
wrong answers are named, among them bars stacked, no colour by sex, n as the height,
text not dodged, text drawn before the bars. Decorations pass (a theme, a colour).
The exercise has no task "dla chętnych", like the rest of lecture 4.

Verified: two facts, twelve near-misses, a picture check of the strip (the words
under five cards; dashes and a title bar in the thumbnails); five mutations caught;
all suites (30 exercises); in the browser the exercise walked (8 steps, 81 parts,
5 chips, 12 wrong answers, the solution, with a theme added), and at 375 px every
step of lecture 4 with its plot selected: no sideways scroll, the strip wraps inside
its column, every result chip within its line.

## D80 — Lecture 4 walked whole: as a student, as an expert, every button

Exercises 25-30 walked in the built file: every sentence and caption read, the plots
compared with what ggplot2 draws, plausible answers typed into the tasks, a sandbox
of beginner plot code, and every button of every step pressed. Done on the local
build, the same file the site will serve: D78 and D79 were not yet published.

**Captions that said the wrong thing where a scene turns.**
- `fct_infreq()`, `reorder()`, `fct_rev()`, `fct_relevel()`, `fct_inorder()` said
  "works on each cell". They change no value, only the order of levels, and now say
  so with the levels: "Poziomy od najczęstszego: Kraków (4), Gdańsk (3), Warszawa (3)".
  `fct_infreq()` is the key of exercise 28's third scene.
- `paste0()` (exercise 29's fourth scene) said only "takes arguments and returns a
  result"; now "skleja kawałki… „n = 5”, „n = 3”". `geom_text()` with an expression
  as its label no longer calls the expression a column.
- `position_dodge(0.9)`, the part exercise 30's fourth scene points at, said it is
  "added to the plot with +". It is an argument of the layer; the caption says what
  it does.
- Groups stacked in one bar were "5 bars" over three bars on screen. Now three bars
  in five parts; for ready numbers, that they are added up, with the top of the
  highest (percentages stacked give 140, a sum that means nothing).
- A fixed colour in a layer and `theme(legend.position = ...)` say what they did.

**Closer to ggplot2.**
- `geom_text(position = "dodge")` spread the labels and passed. Text has no width,
  so ggplot2 warns "Width not defined" and leaves them in the middle; the trainer now
  does the same and the caption says to write `position_dodge(0.9)`. From ggplot2's
  documented behaviour; ggplot2 is not installed here.
- Ratings on a number axis had ticks at 2.5, 3.5 and 4.5. Whole-number data now gets
  whole-number ticks, where ggplot2's own breaks fall for these data.
- `element_text()` and the other theme elements were "check the spelling"; they are
  named as ggplot2's, with what `theme()` does here.

**Exercise 30.** Its step numbers ran one behind its dots ("Krok 3" on dot 4); the
first scene is now step 1, the table. A dodge of another width than the bars, sex
and age swapped between x and colour, and the scenes' table instead of the task's
each get their own message.

**Layout.** On a phone the strip of steps wraps, and an arrow could stay at the end
of a row with its card on the next. An arrow and its card now wrap as one, in the
plot strip and the pipe strip alike.

**What held.** Every dot, "Dalej", "Wstecz", the R-order stepper, "Ściąga", hints,
"Pokaż rozwiązanie" and "Wstaw do kodu", "Sprawdź", "Następne ćwiczenie" through all
six exercises, exercise 30 leading to "Dalej w RStudio", the menu of lecture 4 and
the report lines 25-30; no console error; light and dark; 375 px. The expert reading
found the plots as ggplot2 draws them: "count" on the axis, 5% expansion, the first
level on top of a stack, a lone dodged bar at full width, ties kept in the levels'
order by `fct_infreq()` and `reorder()`, 0-1 breaks for shares.

Left as it is: narrower bars dodged with a matching `position_dodge()` for the text
(`width = 0.7` and `position_dodge(0.7)`) draw the right plot and are refused in
exercise 30, because the comparison places dodged bars by their centre. Rare; open.

Verified: eleven caption checks, two plot checks, an engine check, four near-misses;
eleven mutations caught (one first survived, the arrow pairing, and got its check);
all suites; the browser walk above.

## D81 — Exercise 29: which plot for which question; four more kinds of plot

The author's concern: lecture 4 showed everything as bars, and other plots seemed to
be left out. The questions a sociologist asks most often are about a distribution,
groups compared, two numbers together, and change in time. A new exercise after the
order of bars, before the report: "Jaki wykres do jakiego pytania?". Facets follow as
their own short exercise (next).

**One idea:** the kind of plot follows from the question and from what the variables
are. One scene per question and geom, with labels and a colour only: bars recalled
("how many in each category"), a histogram of age, boxes of hours online by sex,
points of age against hours, lines of trust in the Sejm over ten years for two age
groups, then `labs()` on the lines. The data carry each point: ages crowd at the
young end, a woman with 10 hours a day stands beyond the whiskers, hours fall with
age, the two groups' lines move apart and back. The task names a question, not a
geom: compare the age of women and men by median, middle half and who stands out.
A histogram, points and bars of a mean each get a message saying why not.

**The engine** gained `geom_histogram()`, `geom_boxplot()`, `geom_point()` and
`geom_line()`:
- bins as ggplot2 makes them: with `binwidth`, centred on its multiples, closed on
  the right (the lowest also on the left); without it, 30 bins with the first centred
  on the smallest value and a caption saying what RStudio will say;
- boxes from quartiles of type 7, whiskers to the furthest value within 1.5 box
  heights, the rest drawn as outliers and kept inside the axis;
- points and lines coloured by `colour` with a legend titled by `labs(colour = )`;
  bars and boxes keep `fill`. `binwidth` and `bins` belong to the histogram only.
Each has its picture, its step table ("policzone przez geom_histogram()", median and
middle half for boxes), its caption with the numbers, and its word under a card of
the strip. Eleven paired cases check bins, quartiles, whiskers and points against
base R (`cut()`, `quantile()`); ggplot2 itself is not installed here.

Found on the way: the box rectangle was first given the class `gp-box`, already the
plot container's, whose CSS width stretched it. The headless suites cannot see CSS;
the browser showed it. The class is `gp-bp-box`. A histogram in ggplot2's own grey
bins with no outline reads as one block, so the scene adds `colour = "white"`.

Verified: four facts, nine near-misses, a check that points, boxes and lines are each
drawn as computed, eleven paired cases (80 in all); six engine and lesson mutations
caught; all suites; in the browser exercise 29 walked (8 steps, 50 parts, 5 chips,
9 wrong answers, the solution and a decorated one) and at 375 px.

## D82 — Exercise 30, panels: facet_wrap()

The author asked for facets as a short exercise of its own: important in practice.
It stands after the kinds of plot (29) and before the report (31).

**One idea:** the same plot drawn separately for each group, on shared axes. Colour
already tells groups apart on one plot; with two groups that is enough (scene 1),
`facet_wrap(~ plec)` draws the same points per sex (scene 2), three cities in colour
would mix and panels keep them apart (scene 3, histograms of age), and `ncol = 1`
stacks the panels so age is compared along one axis (scene 4). The survey is
exercise 29's twenty people with a city. The task: how hours online depend on age in
each city, one panel per city. One plot for all, colour instead of panels, panels by
sex, a histogram per city and `facet_wrap(miasto)` without `~` each get their message.

**The engine.** `facet_wrap(~ var)`, also `vars(var)` and `"var"`, with `ncol` and
`nrow`. The plot is built once on all rows and once per panel on its own rows; panels
share the y axis and a numeric x axis (the union of their spans), category levels
come from all the data, and a histogram takes its bins from all rows so they line up
across panels. The grid follows ggplot2's `wrap_dims()` (up to three panels in one
row). `layer_data()` gives the marks panel by panel with a `PANEL` column. Two
faceted plots are alike when their panels are, panel by panel; a faceted plot and a
plain one are not. A bare name without `~` is told to add it. `facet_grid()` stays
named as ggplot2's and not here.

**The picture.** One SVG with a panel per group at the compact size, each headed by a
strip with its group, the title once above, the legend once beside the last panel.
The caption counts what each panel holds ("Gdańsk (5), Kraków (10), Warszawa (5)").
The strip of steps says "panele: miasto". A plot of panels one under another is a
tall thumbnail; in a code chip its height is kept to the line.

Verified: seven near-misses, four paired cases against base R (84 in all), a check
that every panel's marks are drawn; four mutations caught; all suites; in the browser
exercise 30 walked (6 steps, 41 parts, 4 chips, 7 wrong answers, the solution and a
decorated one), and at 375 px with every result chip inside its line.

## D83 — Plot settings say what they do

The author's request: explain special arguments such as `vjust = -0.5`. Clicking the
value of a ggplot2 setting now explains that setting with its own value instead of
"minus changes the sign": `vjust`, `hjust`, `width` (bars and boxes), `binwidth`,
`bins`, `alpha`, `fill` and `colour` outside `aes()`, `size`, `linewidth`,
`position`, `ncol`, `nrow`, the width in `position_dodge(0.9)`, the arguments of
`labs()` (with `x = NULL`: the label disappears) and `legend.position`. `-0.5` is
reached from its `0.5` too. So that vjust is seen without a click, the caption of a
`geom_text()` layer adds where vjust put the text ("podnosi napisy nad słupki").
A number that is not a plot setting keeps its own caption.

Verified: eleven caption checks, two mutations caught, all suites. Not yet walked in
the browser.

## D84 — What aes() is for

The author asked for a fuller explanation of `aes()`: why it exists and what logic
stands behind it. It had one sentence ("which column where") and the trap of
`fill = "blue"`; the rule that joins that trap and `geom_bar(fill = plec)` was never
said, and the Polish "estetyka" reads as prettiness.

The idea, said where `aes()` first appears and nowhere as a new scene: **aes() is an
assignment, a column to a feature of the plot.** Each row of the table becomes a
mark, and the mapped columns decide where it stands, how tall it is and its colour.
Whatever is in `aes()` changes from row to row and gives groups and a legend;
whatever is outside it is one value for all.

- Exercise 25, scene 2 says it: "aes() przypisuje kolumny do cech wykresu: miasto → x,
  n → y". The caption of `aes()` reads as the assignment ("miasto → x, n → y. Każdy
  wiersz tabeli bierze z tych kolumn swoje cechy na wykresie").
- The picture of `aes()` is headed "kolumna z tabeli → cecha wykresu, wiersz po
  wierszu", and each feature is named in plain words ("miejsce w poziomie",
  "wysokość", "kolor wypełnienia: grupy i legenda").
- "Ściąga" has a card "aes(): przypisanie", found wherever `aes()` is written: the
  column and the feature labelled in the student's own code, "to nie upiększanie,
  tylko przypisanie", and as good practice the rule in and out of `aes()`.
- Exercise 27's scene on a fixed colour rests on the same rule: "Poza aes() jedna
  wartość dla wszystkich: stały kolor, bez grup i bez legendy."

Verified: the aes picture check and the glossary budgets; two mutations caught (the
card not found, the picture without its header); all suites; browser at 1280 px.

## D85 — Exercise 29 read as a second-year student

Every caption read, 16 answers typed into the task. The right routes passed
(positional `aes()`, `ylab()`, colour by sex, a fixed fill, `coord_flip()`, points over
the boxes, a title). Nine things misled:

1. Histograms split by sex (`fill = plec` or panels) were told a histogram shows one
   number for everyone. Now: they show the distribution, but the median and the
   middle half must be guessed; boxes give them directly.
2. `aes(x = "plec")` was told the boxes were of another number; it is the quotes, one
   box for all. It gets the quoted-column message of exercises 25 and 26.
3. One box without `x` was "geom_boxplot() needs x". It works in RStudio; the message
   says so and that here a box compares groups.
4. Boxes with the axes swapped were told about "lying bars"; now "lying boxes".
5. `geom_violin()` was "check the spelling"; it is named as ggplot2's.
6. A bin "17.5–22.5" of whole ages reads "czyli 18–22".
7. The box caption says what the whiskers are before it counts what is beyond them.
8. The line caption's grammar ("od najmniejszego rok") reads "w kolejności «rok», od
   najmniejszej wartości do największej".
9. `colour = "white"` on bars says it outlines them, so neighbouring bins do not merge.

Verified: four near-misses, four caption checks, two mutations caught, all suites.

## D86 — The third fill

The author's idea for exercise 27: `fill` stands in three places of the code and means
three different things. In `aes()` it names a column that makes groups and a legend;
in a layer (`geom_bar(fill = "steelblue")`) it is one colour for all; in
`scale_fill_manual(values = ...)` it picks the colours the groups get. A sixth scene
shows the third, after the scene on the fixed colour: "Trzecie fill:
scale_fill_manual() wybiera kolory grup. Grupy z aes() i legenda zostają."

**The engine** gained `scale_fill_manual()` and `scale_colour_manual()` (and
`scale_color_manual()`): `values` by name (`K = "tomato"`) or in the order of the
levels. Too few colours stop at the `+` with the counts, as ggplot2 stops (it does so
at printing). The caption names each group's colour; the strip says "kolory grup";
clicking `values` explains it. A plot with chosen colours passes the task as a
decoration.

Verified: an engine check for too few colours, an accepted variant, a caption check,
all suites. Found on the way: the first version checked the count while drawing, so a
task check would have thrown; the check moved to the `+`.

## D87 — The fourth fill: a fixed colour over groups

The author asked what happens when the colour is changed on the shape
(`geom_bar(fill = "steelblue")`) of a plot already coloured by `aes(fill = plec)`.
As in ggplot2, the fixed colour covers the mapped one: the groups stay (the bars
still stand side by side), but all in one colour and without a legend, so nobody can
tell which bar is which. The caption said only "a fixed colour, no legend".

- The caption now says the fixed colour covers the colours of `aes(fill = plec)`, the
  groups stayed and cannot be told apart, and that `scale_fill_manual()` chooses the
  colours of groups. It is marked as a trap.
- Exercise 27's sandbox has a chip with exactly this code.
- Such an answer passed the task: the comparison of decorated plots looked at groups
  and heights only. Where the goal is coloured by a column, a fixed colour in the
  answer's layer is no longer a decoration, in every plot task; exercise 27 names it.

So exercise 27 shows `fill` four ways: a column in `aes()`, one colour for all, the
colours of the groups, and a fixed colour that hides the groups.

Verified: a near-miss, a caption check, one mutation caught (the refusal off lets the
near-miss pass), all suites.

## D88 — colour or fill on a line

The author wanted exercise 29's line scene to show why it is `colour = grupa` that
colours the lines. A line or a point has no inside to fill. In ggplot2 `fill = grupa`
on a line still splits it into groups (two lines), but both are drawn in the one ink colour and there
is no legend: the same trap as a fixed colour over groups (D87). The trainer coloured
the lines by `fill` as if it were `colour`, which taught the wrong thing.

- The engine: on points and lines only `colour` paints and gives a legend; `fill`
  (or `group`) only makes the groups.
- Scene 5 says: "Linia nie ma wnętrza: kolor daje colour."
- A sandbox chip draws the same lines with `fill = grupa`, and its caption says the
  lines were split but have nothing to fill: both in one colour (the theme ink, so "black" would be wrong in the dark theme), no legend; colour gives the
  colour. It is marked as a trap.

As elsewhere in lecture 4, ggplot2's behaviour is taken from its documentation; it is
not installed here. Verified: an engine check (fill: two groups, one colour, no
legend; colour: two colours and a legend), a caption check, one mutation caught, all
suites.

## D89 — A lab in RStudio, published beside the trainer

The author asked for one test lab where students leave the trainer and work in real
RStudio: ten research questions of rising difficulty on live data, covering all four
lectures, with everything they need downloadable from the trainer's site.

- **Data.** European Social Survey, Poland, rounds 1-11 (2002-2023), 19 131 people.
  ESS data are CC BY-NC-SA 4.0. ESS asks for a correct citation, a note that the data
  are free on its portal, and no suggestion of being linked to ESS ERIC; it recommends
  linking to the portal rather than hosting files. The site hosts a trimmed copy
  (`lab/ess_polska.sav`: Poland only, 18 of 2 747 variables, values and labels
  unchanged, 437 KB) with the "Adapted from" citation, editions, DOIs and the portal
  link, because a registration step would stop a lab. The full download stays local
  in `lab/data/` (gitignored).
- **Page.** `lab/index.html` (Polish, light and dark, phone width): the three
  downloads, setup in RStudio, three things the trainer did not show (`read_sav()`
  and labelled numbers, short variable names, ESS missing codes already NA), the
  variable table, ten questions (1-7 in class, 8-10 at home) each naming the trainer
  exercise that helps, an optional task on weights, the data source.
- **Starter script** `lab/lab.R`; the key with expected numbers and the plan stay
  local (`lab/lab-klucz.R`, `lab/PLAN.md`, in `.git/info/exclude`): the repo is public.
- **Trainer.** The menu has "Laboratorium 1 w RStudio" under "Dalej", a link that opens
  `lab/` in a new tab. The Pages workflow copies the four lab files to `_site/lab/`.

Verified: the key runs end to end on the trimmed file with the same numbers as on the
full download; the trimmed file reads identically to the original after
`read_sav()`; all suites green; a local copy of the site built like the workflow
serves every lab link (200) and the downloaded data reads in R; the page has no
horizontal scroll at 375 px in the dark theme; the menu link resolves to `lab/`.
Not verified: the questions with real students, and whether 1-7 fit 90 minutes.

## D90 — The lab read as a second-year student

The lab page was read whole and about thirty plausible answers were run in real R on
the published data: the key's routes, other right ones (`as_factor()`, `if_else()`,
`starts_with("trst")`, `cut()`, a mean of a logical), and the usual slips. Every
question has a working route from the trainer. Eleven places would trip a student or
give "other" numbers; all were changed.

- The introduction no longer gives question 1's answer (19 131 people).
- Question 4 asks how many in each group *answered* (672 and 749), not how many there
  are (675 and 767); the key accepts both and points to exercise 16.
- Question 5 counts people who gave their age and answered; its hint says that a last
  group given by `.default` or `TRUE ~ "60+"` takes the 28 people without an age (511
  instead of 483 in 60+), and asks to check the group sizes.
- Question 6: the key records the expected answer "no group stands out" (7.16-7.65).
- Question 8 asks how many people were asked in the two voivodeships and whether that
  is enough to speak of a change (podlaskie 45 and 44, warmińsko-mazurskie 59 and 33).
  The key accepts a mean of region means too (mazowieckie +0.10 instead of +0.12).
- Question 10's hint says the age groups exist only in `ess23` and gives the year as
  `if_else(essround == 11, 2023, 2000 + 2 * essround)` (`2000 + 2 * essround` alone
  gives 2022 for round 11).
- Setup: check and install the packages before class; save the script as
  `lab_Nazwisko.R` and hand that in. The starter script names the page instead of a
  file that no longer exists.

Verified: the key runs end to end; the `if_else()` years equal the key's table; the
page has no element past 375 px. Left as is: `read.csv()` on R older than 4.2 under
Windows may garble the Polish names in `regiony.csv` (the join by code still works).

A run as a student on the files downloaded from the live site (same session) found two
more. The DOIs in "Źródło danych" lacked the version suffix and all eleven returned 404;
they now carry it (`10.21338/ess1e06_7` and so on, matching the editions) and are links.
The trainer's RStudio module teaches `read.csv2()` for a Polish Excel file, but
`regiony.csv` uses commas, so `read.csv2()` reads one glued column and the join fails;
question 8's hint now names `read.csv()`. Checked as well: the downloaded `.sav` equals
the ESS original in all 18 columns and their value labels, with no duplicate
(`essround`, `idno`); every region code of rounds 9 and 11 is in `regiony.csv`; the
starter script and the key run on the downloaded files; every exercise number in the
hints names the matching lesson.

A full solve as a student, from the page text alone and only with what the trainer
teaches, found four more (same session).
- Question 7 gave a silently wrong answer. The trainer selects a battery as a range
  (`sad:media`), and the page's table lists `trstprl` first and `trstun` last, but the
  file stored the columns in another order, so `trstprl:trstun` took 3 institutions of
  7 and put the UN first (4.89) instead of the police (5.26). The columns of
  `ess_polska.sav` now follow the table (essround, idno, cntry, gndr, agea, the seven
  trust items, stflife, netustm, region, anweight, pspwght, dweight). It is rewritten
  with `compress = "zsav"` as before (419 KB) and still equals the ESS original in every
  value and label.
- Question 9's box plot showed a fifth group, NA (28 people without an age); the hint
  now says to drop them.
- Question 8: counting people with `count()` gives everyone asked (46 and 44, 62 and
  33); the key accepts that next to those who answered the Sejm item.
- dplyr 1.2 prints a five-line "`summarise()` has regrouped the output" message after a
  two-group `summarise()`, which the trainer never shows. "Trzy rzeczy" became "Cztery
  rzeczy" with one line: a message is not an error; an error starts with "Error".

A second full solve, from the site's front door (trainer, menu, lab page, downloads) in
a replica built as CI builds it, answered all ten questions and the weights task with
the key's numbers, and found three more.
- Question 5's hint asked to check the group sizes, but with `.default` the four groups
  look normal (no NA row), so the check hid the trap. It now gives
  `sum(is.na(ess23$agea))` (28): that many people cannot land in any group.
- Question 9 asks what "Removed 385 rows" means and the key had no answer. Of the 385,
  372 do not use the internet (code 6666, "Not applicable", never asked) and 13
  refused, did not know or gave no answer. Students see only NA, so "385 without an
  answer" is accepted; the key adds that the plot mostly loses older people without
  the internet, so the real age gap is wider.
- "Komunikat to nie błąd" also names the "Conflicts" block with red crosses that
  `library(tidyverse)` prints.
Left to the author: the lab is the last item of the menu, after 32 exercises, so Moodle
should link `/lab/` directly.

Hosting the ESS extract, settled with the author (2026-10-29). The site is a free
course site for one student group, so the use is non-commercial. CC BY-NC-SA 4.0
allows sharing an adapted extract on four conditions, all met on the page:
attribution (citation with editions and DOIs), non-commercial use, the same licence
named for the extract, and a note of the changes. ESS's own asks (data free on the
portal, no link to ESS ERIC) are there too. Its advice to link rather than host is a
recommendation, not a licence term. The site and repository are public, which the
licence allows. Decision: `lab/ess_polska.sav` stays on the site.

## D91 — Linear models in the trainer: lecture 5 starts with exercise 33

Syllabus topic 5 ("Modele liniowe w pakiecie stats i rozwinięciach") is the first of
the special packages and the one the trainer can show honestly: `lm()` is base R, the
local R runs it, so every number on screen is compared with real R. The other special
packages (caret, QCA, Shiny, rvest, sentiment, topic models) stay out (D8). The plan
for the whole lecture is `docs/lecture-5-design.md`; the author approved it on
2026-11-02 ("Yes, go") and asked to start with the engine and exercise 33.

### The engine

`src/core/builtins/models.js`. A formula (`y ~ x`, one-sided `~ x`) is now a value: the
unevaluated expression with the environment it was written in. It prints as the console
prints it. `lm()` returns an ordinary R list with class "lm" (`coefficients`,
`residuals`, `rank`, `fitted.values`, `df.residual`, `call`, `model`), so `m$coefficients`
and `coef(m)` work as in RStudio, plus a `.lm` record for the pictures: the model
matrix, the rows used and dropped, the terms.

Supported: numeric terms, text and factor terms (treatment contrasts, first level as the
base, unused levels dropped), `factor(x)` in a formula, `+`, `y ~ 1`. Rows with NA in
any variable of the model are dropped (`na.omit`) and keep their row names. The fit is a
Householder QR column by column; a column that adds nothing gets NA, as LINPACK's dqrdc2
does for R. Also `coef`, `coefficients`, `fitted`, `fitted.values`, `residuals`, `resid`,
`nobs`, `predict(m, newdata)`, and `cor(x, y)` (Pearson, `use =`).

Refused with a sentence, never "check the spelling": `*`, `:`, `^`, `.`, `I()`, `log()`,
`poly()` and the like in a formula; arguments of `lm()` other than `formula` and
`data`; `interval` and other arguments of `predict()`; `cor()` on a whole table and
methods other than Pearson. `summary(m)` and `str(m)` say they are not here yet;
`summary()` comes with exercise 37.

`lm()` takes its arguments unevaluated, so two beginner slips get their own sentence
before R's "object not found": a comma where the tilde belongs (`lm(godziny, wiek,
data = a)` names the fixed call) and a formula without `data =` (names the table that
has the column). A column missing from `predict()`'s new data says which one.

Three base-R fixes the oracle found on the way, each now a case: `abs()`, `sqrt()` and
the other Math functions keep names; `which.max()` and `which.min()` keep the name of
the position; scientific notation pads every mantissa to the vector's common digits
(`c(-5e-05, 1.04e-06)` prints `-5.00e-05 1.04e-06`; it printed `-5e-05`).
`formatCells()` takes `digits`, which `print.lm` needs (4 significant digits).

### The picture

`src/ui/viz/model.js` draws the model on the point plot of exercise 29, in the plot's own
grey-panel look: points, the line solid over the data and dashed beyond, and one focus
per picture. Clicking `lm(...)` gives the line and its equation; `godziny` inside the
formula lights the vertical axis ("to wyjaśniamy"); `wiek` or `coef(m)` adds the slope
triangle (a step of one axis break, near the middle of the data, with the change
written beside it); `coef(m)["(Intercept)"]` carries the line to x = 0; `residuals(m)`
draws the segments and names the farthest row; `predict(m, newdata)` puts the new points
on the line and greys the zone with no data. Models with more than one term or a
category are not drawn yet; they show their coefficients.

A model as a value (task panel, memory) is its formula over its coefficients ("lm ·
godziny ~ wiek"), not a list of twenty residuals.

The glossary has a new card, "Formuła y ~ x": what is explained, the tilde, what
explains it. The tilde card of `case_when()` stays for tildes inside `case_when()` only;
before, a formula would have been read as "condition ~ value".

### Exercise 33: "O ile mniej z każdym rokiem?"

The twenty people of exercise 29, unchanged. Six scenes: the points and the question
"by how much?"; `lm()` as one straight line; the two sides of `~`; `coef(m)` and the
slope (0.123 h, about 7 minutes a year); the intercept as the line at age 0, which
nobody in the data has; and the trap with its repair, `lm(wiek ~ godziny)` above
`lm(godziny ~ wiek)`, two different lines. Sandbox: minutes per year, the printed model,
`cor()`, the swapped formula, the intercept.

The task asks for the change over 30 years, from 20 to 50 (-3.68). The design said 10
years, but the slope picture draws a step of 10 with its change written beside it
(-1.23): a task the picture answers is copied, not understood. Ten years now has its own
message ("the change from the picture; the question is about 30"). Accepted: the slope
by name or position, `m$coefficients`, `30 * coef(m)[["wiek"]]`, rounding to one or two
decimals, `predict()` at 50 minus at 20, the model built inside the answer. Refused with
their own sentence: the printed model, both coefficients, one year, ten years, minutes,
the intercept, the swapped formula, the minus left out, `cor()`, and a number typed in
(the result must come from the model).

### Verified

- Oracle: 195/195 cases match R 4.6.2 (45 new: print, coef, fitted, residuals,
  predict, nobs, cor, NA rows, a factor and a `factor()` term, two terms, a singular
  column, scientific coefficients, names kept by `abs()` and `which.max()`).
- Behaviour: 26 new checks (93/93): every slip above by its error key, the formula
  printed, the comma and `data =` sentences, row names of dropped rows, NA for a
  column that adds nothing.
- Lessons 883/883 (six facts in the texts computed on the data, seven accepted routes),
  pictures 7 435 sub-expressions with 0 problems, glossary 325/325, bundle walks 250
  steps, i18n 1 100 keys. All thirteen suites green.
- Browser walk of the built file at 1280 px: all six scenes, the task solved through the
  interface after the ten-year answer got its message, no console errors. At 375 px in
  the dark scheme: no horizontal scroll on any of the eight steps; the plot reads.
  One defect found there and fixed: the root of the picture carried the class
  `mdl-line`, the line's own style, so every mark was drawn with an orange outline.

Left out on purpose: the `summary()` print (exercise 37), drawing two-term and
categorical models (exercises 36 and 38), `geom_smooth()` (exercise 39). `names(m)`
has 7 names; R's `lm` has 12 or 13 (effects, assign, qr, terms and others are not
built). `length(y ~ x)` is 0 here and 3 in R.

## D92 — Exercise 34: why this line

The second exercise of lecture 5, as planned in `docs/lecture-5-design.md` (section 3),
built after the author said "идем дальше" on 2026-11-03. One idea: a residual is real
minus predicted, and `lm()` takes the line whose squared residuals add up to the least.

### Exercise 34: "Dlaczego ta prosta?"

The twenty people of exercises 29 and 33. Four scenes: the line and the question "why
this one, when a line can be drawn by eye?"; `residuals(m)`, one segment per person;
`sum(residuals(m)^2)`, the squares on the segments and their sum 41.6; and a line typed
by hand, `sum((ankieta$godziny - (8 - 0.1 * ankieta$wiek))^2)`, 48.6 on the same points.
The trap the plan named, one person pulling the line, is a sandbox chip
(`lm(godziny ~ wiek, data = ankieta[-1, ])`, slope -0.108 instead of -0.123), as the plan
said: it is the exercise's second idea. Other chips: the squares alone, another hand
line (49.6), `fitted(m)`, `which.max(residuals(m))`.

The task departs from the plan for the reason of D91. The plan asked for the person
furthest from the line (row 1); the residual picture names that person in its caption.
The task asks for the person furthest *below* the line, "najmniej w porównaniu z
prostą": row 11, 26 years, 3 hours where the line says 5.06. It also separates a
residual from a raw value: the fewest hours are in rows 18 and 20, where the line is low
too. Accepted: `which.min()` of `residuals()` or `resid()`, `order(residuals(m))[1]`, the
name of the minimum ("11"), `which.min(ankieta$godziny - fitted(m))`, `which()` of the
minimum, the row of the table. Refused with their own sentence: the largest residual,
the largest in size, the closest to the line, the fewest hours, the lowest point of the
line, the residual itself, every residual, the model printed, and 11 typed in.

### The picture

`renderModelPlot()` has a "squares" focus: on each residual a square whose side is the
residual in pixels of the vertical axis, so all squares share one scale and each area is
the residual squared; the sum, as the engine computed it, in the corner. At the right
edge a square turns left so it stays on the panel. A line typed by hand is recognised in
the code (`y - (a + b * x)` with numbers a and b, in any of the usual spellings) and
drawn in grey: its intercept and slope are the numbers written in the code, the points,
predictions and sum are the values the run produced.

`which.min()` and `which.max()` got their own picture and caption (the winning cell lit,
its value, position and name). They are the task's key function, and the generic
"dostaje argumenty i oddaje wynik" was the defect the skill warns about.

### Found by the oracle on the way

`sort()` dropped names; R keeps them, so `sort(residuals(m))` lost the row numbers a
student sorts residuals to see. It now keeps names, keeps ties in their order in both
directions (R's radix sort), and still drops NA. Three oracle cases.

### Verified

- Oracle 210/210 (15 new: every snippet the exercise shows, the accepted routes, `sort()`).
- Lessons 910/910 (eight facts in the texts computed on the data, six accepted routes),
  pictures 7 631 sub-expressions with 0 problems, glossary 332/332 (`which.min()`,
  `which.max()` lines), bundle 256 steps, i18n 1 111 keys. All thirteen suites green.
- Browser walk at 1280 px: the four scenes, a sandbox chip, the task solved through the
  interface after the raw-hours and largest-residual answers got their messages; no
  console errors. At 375 px in the dark scheme no step scrolls sideways.

## D93 — "To samo w Pythonie" beside the sandbox of exercises 33 and 34

The author's request (2026-11-03): the students met linear models in Python before,
so the sandbox of the linear-model exercises should show Python examples to compare
with R. Asked which library they used, the author answered "both": statsmodels and
scikit-learn.

### What the student sees

Under the sandbox of exercises 33 and 34, a closed panel "To samo w Pythonie". Open, it
says in one line that Python does not run in the trainer and that these lines do the
same as the R beside them, gives two or three notes on what differs, and lays out rows:
the R line (a click puts it into the sandbox), the statsmodels line, the scikit-learn
line, and the result they share. A last fold holds the imports and the table as a pandas
DataFrame.

- Exercise 33: the model, `coef(m)` (`m.params`, `m.intercept_, m.coef_`), the slope in
  minutes, the formula turned round, the correlation. Notes: the formula `godziny ~ wiek`
  is the same in R and statsmodels, scikit-learn takes X and y apart; the intercept's
  three names; X in scikit-learn has two brackets.
- Exercise 34: residuals (`m.resid`, or real minus `predict()`), fitted values, the sum
  of squares (`m.ssr`), and `which.max(residuals(m))` beside `idxmax()`: 1 in R, 0 in
  Python. Notes: statsmodels keeps residuals and the sum, scikit-learn computes them
  from `predict()`; Python counts rows from 0.

Neither panel holds its exercise's task answer: no change over 30 years in 33, no
`idxmin()` in 34. The 0-based index is shown with `idxmax()` instead.

Python code keeps its layout: its lines scroll inside the panel and never wrap, since
indentation is part of Python. The rows stack in one column under 560 px.

### Checked like the R

Python is shown, not run, so its numbers are checked outside the trainer.
`test/diff-python.mjs` runs every statsmodels line in one Python session and every
scikit-learn line in another, after the setup, and compares each result with the number
on screen to the precision written (`test/numbers.mjs`; "…" means more values follow).
It needs a Python with pandas, statsmodels and scikit-learn (`$PYTHON`, else `python`);
without them it prints that it skipped and how many lines it did not check. The R lines
of the panel run in the engine (`test/lessons.mjs`) against the same numbers.

On this PC the global Python has no statsmodels, and the newest pandas (3.x) and
scikit-learn (1.9) are blocked by Smart App Control. The check ran in a scratch venv
with the pinned versions of `analiza-trendow-w-internecie/docs/setup-new-machine.md`
(pandas 2.2.3, numpy 2.1.3, scikit-learn 1.5.2) plus statsmodels 0.15.0.

### Verified

- Python 20/20 lines give the number on screen; lessons 914/914 (the R lines of both
  panels, the notes' budget). All fourteen suites green.
- Mutation: one screen number changed (8.253 to 8.254) and the Python row index changed
  (0 to 1) each failed both suites, then were restored.
- Browser at 1280 px: the panel opens, a click on an R line runs it in the sandbox
  (`coef(m)["wiek"] * 60` gives -7.367501). At 375 px in the dark scheme the page does
  not scroll sideways; Python lines scroll inside their box.

## D94 — Exercise 35: reading the line for a new person

The author asked on 2026-11-03 to build the rest of lecture 5 without Python panels
for now ("делай остальные уроки пока без python"). Exercises 35-39 follow the plan in
`docs/lecture-5-design.md`, one record each.

"Ile godzin u 40-latka?": the twenty people of exercises 33-34. Three scenes: the line
and the question; `predict(m, data.frame(wiek = 40))`, 3.34 h, with the new data as a
table with the same column name; and 20, 40, 90 years, where 90 lands in the grey "brak
danych" zone at -2.8 h. The plan's fact that the line is off for the oldest even inside
the data (0.03 h at 67, where the person says 1 h) is a sandbox chip, as the plan said.
The task asks for 25, 45 and 65 years (5.18, 2.73, 0.27), ages no scene shows; the note
says 0.27 h is below anyone in the data. Accepted: `newdata =` named, rounding, the line
written out with `coef()`, a table made first, the model built inside. Refused with their
own sentence: the 20 fitted values, one age, the model, numbers typed in; a bare number
and a wrong column name are R errors with the trainer's sentence.

Found by the oracle on the way: arithmetic named its result from the first operand even
when that operand was recycled. R takes names from an operand only when it is as long as
the result, so `coef(m)[1] + coef(m)[2] * c(25, 45, 65)` is unnamed. Fixed in `arith.js`
for arithmetic and comparison; four cases.

## D95 — Exercise 36: categories in a model; relevel()

"Kategorie w modelu": a category on the right of `~` becomes differences from the first
group. Scenes: `lm(godziny ~ plec)`, men +0.5 h; the intercept as the women's mean (4.0),
K the base because it comes first; the trap, education coded 1, 2, 3 (table `oceny`,
created on screen) taken as a number, one straight line rising +0.5 a level; and its
repair, `factor(wyksztalcenie)`: +2.5 and +1.0, secondary the happiest. The task asks for
the model with a difference for every level, judged by what the model says: any model
whose fitted values are the three group means (5.0, 7.5, 6.0) passes, written with
`factor()`, `as.character()`, a labelled factor made with `mutate()`, another base level,
or as the three coefficients. Refused: the numeric model, the group means as a table,
the other table's model; `factor()` without `data` is R's error.

Engine: `relevel(f, ref)` by name or position, refused on text as R refuses it, with an
unknown level named. A model keeps each term's values on the rows used, so the pictures
can place people.

Picture: a model of a number by one category is drawn as the people over their groups,
each group's mean as a bar, the base group's mean carried across as a dashed line, and an
arrow from it to every other mean labelled with its coefficient. The intercept focus
lights the base group. Captions name the base, its mean and every difference.

## D96 — Exercise 37: summary() of a model, line for line

The heaviest engine work of the lecture. `summary(m)` returns a list of class
"summary.lm" (call, residuals, coefficients, aliased, sigma, df, r.squared,
adj.r.squared, fstatistic) and prints as R 4.6 prints it. Standard errors come from the
inverse of the QR's R; p-values from Student's t and Fisher's F, written in
`src/core/builtins/distributions.js` (incomplete beta by continued fraction, log-gamma by
Lanczos), offered as `pt()`, `pf()` and `qt()` too, all three recycling their arguments.

The printout follows R's own source, read on this PC: `printCoefmat()` (coefficients and
standard errors rounded and formatted together, t to three decimals, the zero check,
stars only when some p < 0.1), `format.pval()` of R 4.6 (p from 1e-4 up formatted
together, smaller ones together, below the machine epsilon "<2e-16"), `zapsmall()` of R
4.6 (digits minus log10 of the largest, rounded), `formatC(digits = 4)` padded to five
characters, the residual quantiles or, with five residual degrees of freedom or fewer,
every residual, the singularities line and NA rows, and "(n observations deleted due to
missingness)". A numeric matrix now prints as R prints one (each column formatted on its
own, rows named, columns that do not fit going on below), so `summary(m)$coefficients`
and `coef(summary(m))` show. Indexing a matrix with `[i, j]` is still refused, as before.

Exercise "Co czytać w summary()": the twenty people with three hours missing (rows 5,
14, 18). The picture is R's printout with four places lit and numbered: 1 how much and 2
how sure on the slope's row, 3 how much explained on the R² line, 4 on how many people
on the "deleted due to missingness" line. Scenes: the four things; p = 0.000378 in one
sentence ("how sure the slope is not zero, not how big"), the plan's question 9.5
answered the simple way; R² = 0.58; `nobs(m)`, drawn as the table with the three dropped
rows dimmed. The task asks on how many people the model really stands, 17, computed, not
typed. Refused with their own sentence: all rows (20), the residual degrees of freedom
(15), the dropped rows (3), the model and the summary printed, 17 typed.

The deleted-rows line stays in English, as R prints it under an English locale (plan,
question 9.4); RStudio on a Polish system prints it in Polish.

## D97 — Exercise 38: two variables at once

"Dwie zmienne naraz": a new table `siec`, twelve people, in which the women are younger.
Scenes: `lm(godziny ~ plec)`, the women 2.3 h longer online; `lm(wiek ~ plec)`, the
women 20 years younger; `lm(godziny ~ plec + wiek)`, the gap between the sexes at the
same age 0.08 h. The task asks for that gap as one number; accepted from either side
(0.0806 or -0.0806, with another base level), by name or position, rounded, with the
terms the other way round, or read from the summary's coefficients. Refused with their
own sentence: the raw gap, the age slope, the intercept, the model, all coefficients, a
number typed in. The note says what "controlling for age" means; causality is said
there and nowhere else.

Picture: a model of a number by one category and one number is drawn as points coloured
by group (ggplot2's two hues) and one line per group with the shared slope, the gap
between the first two lines marked at the middle of the data, with a legend.

## D98 — Exercise 39: geom_smooth(method = "lm")

The engine draws `geom_smooth()` with `method = "lm"` (or `method = lm`), `se`,
`colour`, `linewidth` and `formula = y ~ x`. Per group, lm()'s line at 80 points from
the group's smallest to its largest x, and with `se` the band fit ± qt(0.975, n - 2) ×
se(fit); ggplot2's blue line over a grey60 band at alpha 0.4; `layer_data()` lists a
group's 80 points together, as ggplot2 does. Checked once against real ggplot2 on the
Windows PC (the 80 x values, y, ymin, ymax, the colour, and per group the order of
rows), and in `test/cases-ggplot.txt` against base R's `predict(se.fit = TRUE)` and
`qt()` (nine cases), which also run on the Mac without ggplot2.

Not imitated: without `method` ggplot2 draws a loess curve and says so in a message; any
other method draws a curve too. Here those are errors with a sentence saying what R would
draw and asking for `method = "lm"`. A category on x is refused with the advice to use
boxes. In the plot's layer strip a smooth shows the model it computed (intercept, slope,
n per group) instead of a table of 80 points; a first build showed that table with x to
fifteen digits and the band's width as a value, caught in the browser walk.

Exercise "Model na wykresie i w raporcie": scenes, the line without the band, the band,
and summary() for the report's numbers. The task asks for the points with lm()'s line;
judged by the line's own intercept and slope over all twenty people, so the band, a
colour, labels, a theme, the formula written out, the layers' order and `method = lm` are
all accepted. Refused with their own sentence: points only, the line only,
`geom_line()`, the axes swapped, a line per sex, the table; `geom_smooth()` without
`method` is the error above. The note is the report sentence: about 7 minutes less a
year (n = 20, R² = 0.60).

### Verified for exercises 35-39

- Oracle 276/276 (66 new since D93: predict, relevel, every snippet of the five
  exercises, nine summary() printouts across p-value ranges, NA rows, small residual df,
  an intercept-only and a singular model, pt/pf/qt over grids, matrices, names in
  arithmetic). ggplot paired cases 93/93. Python 20/20.
- Behaviour 100/100 (eight new error checks), lessons 1036/1036 (39 exercises),
  pictures 8 394 sub-expressions with 0 problems, plots 240/240, glossary 364/364 (lines
  for seq, rep, relevel, geom_smooth, which.min, which.max), bundle 283 steps, i18n
  1 153 keys. All fourteen suites green.
- Browser walk of the built file: all five tasks solved through the interface, every
  scene's caption read; the pictures of 36-39 looked at; at 375 px in the dark scheme no
  step of 35-39 scrolls sideways; no console errors. Fixed after looking: the smooth
  layer's table (above), a capital letter mid-sentence and R² rounded differently from
  the printout in the summary caption, and a summary value labelled "lista · 9".

Left for later: Python panels for 35-39 (the author's "пока без python"); indexing a
matrix with `[i, j]`; `predict(interval = )`; interactions in a formula.

## D99 — Lecture 5 walked as a student; hints, engine gaps and the author's text notes

2026-11-03. The whole lecture was walked on the live site as a second-year student
would: every scene, the sandbox, and about 110 attempts at the seven tasks. Every right
answer was accepted; nine reactions were wrong. The author then read the lecture and
asked for five changes to its explanations.

### Wrong reactions fixed

- `geom_smooth(aes(group = plec), method = "lm")` drew one line where ggplot2 draws one
  per group: `statSmooth` split by colour and fill only. It now splits by `group` too
  (oracle cases added); exercise 39 calls it "groups" instead of accepting it.
- "Typed in, not from the model" was said to anything that missed the task's function
  list: `summary(m)` (33), `fitted(m)` (35), `count(ankieta)` (37), group means (38).
  `typedIn()` in `schema.js` now decides: only a last line of numbers, signs and `c()`
  is "typed"; everything else is diagnosed by its value. New messages: the summary
  printed (33, 36, 38), NA from a misspelt name (33), `plecK` that does not exist
  because K is the base (38), the right numbers in another order or kept in a table
  (35), the sides of `~` swapped (36). 37 accepts a count from `count()`.
- 36 accepted another base group (by design) but praised it with base 1's numbers; the
  success sentence no longer quotes numbers.
- `predict(m, wiek = 40)`: R swallows the argument in `...` and returns the fitted
  values without a word. The trainer now says exactly that instead of "not in the
  trainer yet"; predict.lm's own arguments (interval, se.fit, ...) keep the old message.
  `predict(m, list(wiek = ...))` works, as in R.
- `summary()` of a data.frame printed `str()` and NULL since the first commit. It now
  builds R 4.6's character table: quantiles with format(digits = 4) after zapsmall,
  the character summary of R 4.6 (Length, N.unique, N.blank, Min.nchar, Max.nchar),
  factors with maxsum = 7, logicals, NAs; printed as print.table does (left-justified,
  NA blank). Four oracle cases, line for line with R.
- Captions: `summary(m)$adj.r.squared` and `$fstatistic` have their own; the first row
  after the intercept is called a difference when it is a group, not a slope.

### The author's text notes

- 33, the tilde: the two sides are named as variables. Before `~` the dependent
  variable (zmienna zależna, the result we predict), after it the independent one (what
  it may depend on). A new scene says what each is; the next says the slope is what
  links them. The formula card, the captions and the glossary line for `lm()` use the
  same words.
- 34 jumped from "why this line?" to residuals without saying what they are for (the
  students have had no statistics course). Now: the line guesses hours from age; a
  residual is its mistake; mistakes are plus and minus and cancel, squared they are all
  positive; their sum is the line's total mistake, big mistakes weigh most; the line by
  eye makes a bigger one, and lm() takes the smallest.
- 35 was short for the part that matters most. It now goes on to real data: 30 people
  from ESS round 11 in Poland (`netustm` minutes a day, `agea`), drawn so that their
  line, 330 - 2.62 x age, is close to the line of all 4128 who answered, 335 - 2.55 x
  age. Scenes: the slope (2.6 minutes a year), predictions at 20, 40 and 60 (278, 225,
  173 minutes), and the residuals: a prediction is a mean, one person is 241 minutes
  away from it. `summary()` is not shown there, since it comes in 37. One sandbox chip
  predicts at 18 and 90 years.
- 36: the plot of group means was not self-explanatory. A first scene says the dots
  are people and the horizontal lines the groups' means; each line is labelled ("średnia
  M: 4.5", the base marked), with a halo so points do not hide the labels.
- 37: p is read as statistical significance. Below 0.05 the link is significant: most
  likely not an accident of this sample; p says whether there is a link, not how big.
  A new scene shows the first 8 rows: p = 0.117, no link visible, too little data. The
  caption switches by p; the badge reads "czy istotne".

### Verified

Oracle 282/282, ggplot 96/96, behaviour 101/101, lessons 1049/1049 (new near-misses
and facts for every change), pictures 0 problems, plots, glossary, bundle, i18n: all
green. Python not rerun (no statsmodels on this PC; the panels did not change). The
built file walked in the browser: the fixed tasks answered, the new scenes of 33-37
read, the pictures of 35 and 36 looked at.

## D100 — Lecture 5 read as an expert; str() prints like R

2026-11-03. The lecture was read by someone who knows statistics and R: every text, the
ESS data behind exercise 35, and about 40 calls an expert would type.

### The data

ESS asks `netustm` (minutes online a day) only of people who use the internet; the
others are "Not applicable". In rounds 8-11, 4212 of 6701 answered, and those who did
not are 20 years older on average (60.7 against 40.7). The 30 people of exercise 35 are
therefore internet users, and the scene and the data's comment now say "internautów".
The sample is unweighted; with `anweight` the slope over all users is -2.60 instead of
-2.55, too small to matter here.

### The texts

- 33: "the dependent variable changes under the influence of the independent one" is
  now framed as the research question, and the scene adds that the model does not prove
  it. The formula card says the independent variable "may" influence the other.
- 34: squaring is not only a way to drop the sign; it also punishes big mistakes more.
- 37: p is said as what it is, in words a first-year can hold: if there were no link,
  a result like this would come up less than once in 20 samples. That p says nothing of
  the size moved to the caption: "Jak duży, mówi Estimate."
- 38: the success sentence says age explains the gap, not that age caused it. Not told
  to students: the two groups' ages barely overlap (19-33 against 26-63), so the 0.08
  rests on the parallel-lines model, and its p is 0.88.
- 39: the grey band is the uncertainty of the line itself, not the range where people
  are; the report sentence gets p < 0.001.

### str()

str() printed doubles with every digit (0.3333333333333333) since the first commit. It
now follows str.default: ten values when the first ten fit in three significant digits,
five otherwise, formatted with format(digits = 3) and drop0trailing (which in scientific
notation drops only "e+00"). Seven oracle cases, line for line with R 4.6.2.

### Left for later

What an expert reaches for and the trainer does not have: `confint()`, a matrix indexed
with `[i, j]` (`summary(m)$coefficients[2, 4]`), `predict(interval = )`, `anova()`,
`AIC()`, `vcov()`, `update()`, `I()` and `poly()` in a formula, `weights =` and
`subset =` in `lm()`, `cor.test()`, `t.test()`. `str(summary(m))` still lists 9 parts
and shows the call as an empty list (R: 11 parts, `language lm(...)`); a model has 7
parts where R has 12.

### Verified

Oracle 289/289, all fourteen suites green, the built file read in the browser: the new
sentences of 33, 34, 35, 37 and 39 and their captions, and str() in the sandbox.

## D101 — Step zero of lecture 5: the data, then correlation

2026-11-03. The author: the first question of a linear model is which data to put in
it, how to prepare them and what they must look like, and the lecture began with
`lm()`. Two exercises now go before it (plan: docs/lecture-5-design.md, "Step zero");
the seven model exercises are 35-41. Progress is kept by lesson id, so nothing a
student did is lost by the renumbering.

### 33. Zanim lm(): jakie dane? (`model-data`)

The twenty people of `ankieta` as a survey hands them over: education in digits, one
refusal coded 99 and one empty answer. Scenes: `str()`, whose picture labels each
column's kind; `summary()`, whose caption names a maximum far above the rest (Q3 + 3 ×
IQR) as a possible code; the plot with the 99 point squeezing everyone down; the model
with 99 (+0.41 a year) and after `na_if()` (-0.124, n = 18); what may stand before
`~`. The task asks for the prepared table, not a model, since `lm()` is taught in 35:
judged by the (age, hours) pairs that remain, so `na_if()`, `filter(godziny != 99)`,
`ifelse()` and base assignment with `which()` are all right. Told apart: the table
unchanged or through `na.omit()` (99 still there), 99 turned into 0 hours (an answer
nobody gave), the column alone, a model, the mean.

### 34. Czy jest związek? (`model-cor`)

The prepared table with sleep and income added. Scenes: NA from one missing answer;
-0.762 with `use = "complete.obs"`; sleep -0.02; income in an arch, -0.01 with a
strong link; the same number either way round; r² = 0.581, the R² of the model on the
same table. The `cor()` picture is new: the two columns as points, r in the corner, no
line yet. Its caption says strength and sign in words that do not inflect column
names ("punkty opadają w prawo"); a first draft said "im więcej wiek, tym mniej
godziny", caught in the browser. Task: the correlation of age and hours, -0.762;
pairwise, either order, after `drop_na()` or `filter()` accepted; NA, the square, the
sign dropped, another pair, a model and a typed number each have a message.

### Verified

Oracle 298/298 (nine new cases: the table's str and summary, both models, every
correlation, the extra person of the sandbox), lessons 1095/1095 with every number in
the new texts as a fact, all fourteen suites green. Built file walked as a student:
every scene caption read, both tasks answered right and wrong through the interface,
the 99 point and the arch looked at.

## D102 — Lecture 5 read by a sociology student with no statistics

2026-11-04. The lecture was walked on the live site by a student who knows R from the
trainer and has had no statistics course: every scene, caption and task, typed as that
student would. R was not the problem; words used before they were explained were.

### Texts

- 34 began with "korelacja" and defined it two scenes later. It now opens with what a
  correlation is (one number from -1 to 1: do two columns go together), then the sign
  and how tight the points lie, then NA. "Zmienna zależna" (taught in 35) became "it
  does not say what depends on what"; the bridge no longer says "regresja" (never
  defined) and shows `cor(...)^2` with its own caption naming R² as "how much of the
  differences it explains".
- 33 spoke of a model and of `~` before 35: now "the line through the points" and "a
  model explains a number: hours yes, sex no".
- 39 had no sample. A scene now says the 17 people are a sample and the question is
  whether the link holds among all they were chosen from; p is then said in those
  terms. The first scene says the rest of the printout can wait. The caption of the
  coefficient table names Estimate as the slope from `coef()`, Pr(>|t|) as p, and the
  stars as a shorthand for p. R² is "the share of the differences between people", not
  "zmienność".
- 37: the prediction is the mean of people of that age. 40: "nachylenie" everywhere
  ("pochyłość" in one caption). 41: the band is where the line could lie with another
  sample, not where people are.

### Engine

- `cor(x, y, na.rm = TRUE)`, the habit of `mean()`, returned NA; R stops with "unused
  argument". It is now an error that names `use = "complete.obs"`. Any other unknown
  argument of `cor()` is an error too, as in R.
- The native pipe's placeholder: `ankieta |> lm(godziny ~ wiek, data = _)` gave "Nierozpoznany
  znak". The lexer reads a lone `_` and the parser puts the left side where it stands,
  once and named, as R 4.2 does; otherwise a sentence says how it is used. Checked
  against R's parse tree and output.
- 34 accepts the correlation from `summarise()` (a one-cell table), the way the trainer
  taught dplyr; `summarise()` without `use` gets the NA message.

### Verified

Syntax 32/32, oracle 299/299, behaviour 102/102, lessons 1099/1099, all fourteen
suites green; the built file walked: the new scenes and captions of 34 and 39 read, the
task of 34 solved with `summarise()`, `cor(na.rm = TRUE)` stopped, the placeholder
drawn as a model.

## D103 — All 41 exercises read as a second-year student asking "why?"

2026-11-04. Every scene, task, hint and note was read by a student who asks "why?" and
"what does that mean?" at each step. Thirteen steps were given as obvious and are not;
each now gets its sentence, in the scene where the question comes up (the review:
which step, what was assumed, what was added).

- **2** one vector holds one type: "Wektor ma jeden typ. Jeden tekst wśród liczb i
  wszystko staje się tekstem."
- **3** `oceny * 20` is recycling of a one-cell vector, said in the recycling scene;
  uneven lengths: "R ostrzega".
- **5** why it is called a mask (a stencil over the data).
- **9** `==` asks, `=` names an argument.
- **11** why the column goes bare: `filter()` looks the name up in the table first; why
  NA drops: `NA < 5` is NA, not TRUE.
- **13** the original stays because `mutate()` returns a new table.
- **15** `n()` named where it first appears; **16** `sum()` of TRUE/FALSE counts TRUE;
  **17** `!` is "not".
- **18** why the person without age lands in `.default`: `NA < 30` is not TRUE.
- **19** a new scene: `mean()` of TRUE/FALSE is the share of TRUE, 62.5% again, on a
  plain vector so the caption that explains it shows.
- **21** a new scene on quotes: a column of the table is written bare, `"instytucja"` is
  a new name, text in quotes. **22** `by = "miasto"`: the shared column, given as text.
- **25** why `+` and not `|>` in ggplot: `|>` hands over a table, `+` adds layers.
- **29** `binwidth = 5` in the scene; the note says what puts a dot beyond the whiskers
  (more than 1.5 box heights away).
- **30** a new scene: the tilde of `case_when()` has another job here, "według".
- **31** `vjust = -0.5` lifts the label half a line above the bar.
- **33** what may be explained is a number; a category may explain (it did say "płeć
  nie", and 38 then puts sex in a model).
- **34** the hint says why `cor()` takes `$`: it is not a dplyr verb. **35** `data =`
  says where `lm()` looks for columns; `~` has a third job.
- **38** a new scene: there is no `plecK` because `(Intercept)` already is the women's
  mean.
- **39** 0.05 is an agreed threshold.
- **40** a new scene: the model draws two parallel lines; the gap between them is the
  difference at any age.

Left as it was: `position_dodge(0.9)` in 32, whose scene already asks to click it and
whose caption says what the number does.

Verified: all fourteen suites green (lessons 1099/1099, 314 steps in the bundle walk);
the new scenes of 3, 19, 21, 30, 38 and 40 read in the built file with their captions.

## D104 — Lecture 5 read asking "what is it for?"

The author asked to walk the linear models again as a student who asks what each step is
for: why draw a line at all? The lecture taught how to get the line and read it, never what
it gives a sociologist, nor why it is straight. Six fixes, no new lesson:

- **33** the first scene says what a model is: a simplified description of a relation.
- **35** the first scene says what the slope is for: a number for the report, to compare
  with other studies. The `lm()` scene says the line sums the points up in two numbers.
  The dependent/independent scene keeps the author's wording and adds that the model
  measures by how much (the direction comes from the research question). The slope scene
  says what "straight" assumes: every year changes the same amount (the arc of 34 does not).
- **37** a prediction is the average of a group nobody asked (40-year-olds), not a guess
  about one person.
- **38** a new scene: `summarise()` gives the same group means; `lm()` adds p and room for
  a second variable, which 40 then uses.
- **41** a new scene: why the line on the plot when the numbers exist: the reader sees the
  direction and how far people lie from it.

Verified: all fourteen suites green; the new scenes read in the built file.

Follow-up: the last scene of 33 said only that the explained variable must be a number.
It now says why: the line says by how much more, and sex is never "0.1 larger", so it
may explain but cannot be the outcome.

## D105 — Lecture 5 says why the pipe gives way to `$`

The author asked why lecture 5 leaves the pipe for `table$column`. The reason is the
border between dplyr verbs, which take a table first, and base R functions: `lm()` takes
a formula first and the table through `data =`; `cor()` takes two vectors, hence `$`. That
is how model code is written in R's documentation and in practice, so the lecture keeps
it, but it said so only in a hint of 34, seen only after a mistake. Three fixes:

- **34** the first two scenes are merged (what a correlation is and what its minus says),
  which frees a place for a new scene after the NA one: `cor()` is not a dplyr verb, it
  takes columns with `$`; in a pipe it goes inside `summarise()` (shown, one-cell table).
- **35** a sandbox chip: `ankieta |> lm(godziny ~ wiek, data = _)`, the model in a pipe
  with the placeholder.
- **39** the first scene says the other `$`: it takes a part of a result, not a column.

Follow-up: the arc scene of 34 gave the fact (-0.01, yet a relation) without the
conclusion. It now says a correlation sees only straight relations, so draw the points;
the slope scene of 35 adds that the straight line will not catch the arc either.

Verified: all fourteen suites green; the new scenes read in the built file.

## D106 — Student texts in full sentences: R² defined, seventeen fragments rewritten

The author pointed at "Do kwadratu: 0.581. … jako R²": a fragment whose subject the
author of the text knows and the student does not, and a measure used before anything says
what it shows. They called it a trait of the style, not a one-off, so all 512 student lines
(scenes, tasks, hints, notes, successes) were read for the same fault.

- **34** the R² scene: the square of the correlation is R², 0.581; 58% of the differences
  between people in hours go with age.
- Terms that came from nowhere: **6** "poziomy" is tied to the code table of the previous
  scene; **13** "recykling" (exercise 3 never said it) becomes "repeats as in 3"; **22**
  "many-to-many" gets "wiele do wielu"; **39** the four things for the report are named
  (slope, p, R², n) and p is introduced as the answer to the sample question.
- Fragments without a subject: **2** "Kolor to typ" (the colour of the code); **6** "Odpowiedzi
  i ich skala"; **7** what the alphabet loses and why; **9** "Maska:"; **13** "nazwa =
  nadpisanie"; **16** "tu braki"; **19** "40% to nie 40% Krakowa" (40% is Kraków and
  "dobra" among all ten); **23** "4 z 6"; **27** why the bars come out red; **29** and its
  hints in 30: "jedna liczba" meant one column of numbers.
- Ambiguity: **38** "Najwyżej: średnie" (secondary education, in a lesson about means);
  **34** "Blisko 0" names the correlation; **41** the report numbers are named.

The diagnostic messages (about 400 lines) were not read in this pass.

Verified: all fourteen suites green; scenes read in the built file.

## D107 — The diagnostic messages read for the same faults as D106

The 411 messages a student sees after a wrong answer were read for fragments and terms
from nowhere. Most already say what came out, why it is not the answer and what to do;
thirteen did not:

- "jedna liczba" for one column of numbers, left over from the scenes of 29: the
  `histogram` and `bars` messages of 29 and `wrongType` of 30.
- Terms not taught: "stopnie swobody" (39 `df`) now says what the number is; "lewa tabela"
  (22 `extraRegion`) becomes the code that starts from `ankieta`; 37 `all` says that
  `predict(m)` without a new table gives the 20 people of the data.
- Messages that said what is wrong but not what to do: 4 and 9 `notOneNumber`, 11
  `notATable` (also in its extra task), 12 `missing.select`, 14 `notSorted` and
  `wrongColumn`, 15 `missingMean`.
- 41 `groups` writes `colour` and `group` as code.

The exercise number in 33 `model` was already a `{ćw:}` reference; nothing to change.

Verified: all fourteen suites green.

## D108 — Fewer colons: words in prose, a colon only before code, a list or a quote

The author said the many colons load the reader ("`cor()` to nie czasownik dplyr: kolumny
bierze z `$`. W potoku: przez `summarise()`."). A colon stood in for a verb or a
connective, so the student had to build the sentence. Rule: in prose, words (bo, więc,
czyli, to); a colon only before code, a short list or a quote; never two in one text.

Scope chosen by the author: scenes, sandbox lines, task prompts, success lines and notes,
plus every text with two or more colons (hints and messages included). 114 texts were
rewritten. Colons left on purpose: before code (most hints and messages), before a list
("w kolejności: tak, raczej tak…") and before a quoted report sentence.

Before and after: scenes with a colon 93 → 22 (all before code), success lines 9 → 0,
texts with two or more colons 20 → 0. FACTS keys that quoted old wording moved with it.

Verified: all fourteen suites green; a scene of 24 read in the built file.

## D109 — Lecture 6 planned as a hybrid; R's random numbers and poly() in the engine

The author asked for the next syllabus topic: 6, caret. `docs/curriculum.md` had it out
of scope, because a simulated machine-learning package teaches a fiction. The author
proposed a hybrid like lab 1: the site shows what is under the bonnet, the student
trains the model in RStudio. Plan: `docs/lecture-6-design.md`, every number computed
in R 4.6.2 (caret 7.0.1 installed on the Windows PC for the lab key).

- **Site, exercises 42-45** on the 30 ESS internet users of exercise 37: a split with
  `set.seed(2)` and `sample()` (the line misses new people by 131 minutes and its own
  by 94); the error in minutes (RMSE) against the plain average (138); overfitting (a
  curve of degree 5 has the better R², 0.35, and the worse error, 145); 5-fold
  cross-validation (line 104, average 117, curve 128). 45 ends with the caret code
  of the lab, not run, each argument tied to the exercise it came from.
- **Lab 3 in RStudio**: caret on the ESS file already hosted for lab 1, round 11, 1 039
  people. With that many people the curve no longer overfits, and knn wins on one
  test split but loses by cross-validation: the site's lessons on real data.
- **Decisions of the author** (plan, section 9): classification as one home question
  of the lab (`method = "glm"`); in 45 the student computes one fold by hand with
  `filter()`; exact orthogonal `poly()`; lab 3 in class like lab 1 if caret can be
  installed on the lab computers; RMarkdown right after, as a lab turning lab 3's
  script into a report.

Engine, built now, before any exercise:

- **`src/core/rng.js`**: R's Mersenne-Twister with R's seeding (`set.seed()`
  scrambles the seed by 50 congruential steps and fills 625 words), `unif_rand()`
  with R's fixup, and `sample()` with the "Rejection" sampler of R >= 3.6. The state
  lives on the global environment, as `.Random.seed` does in R. Builtins in
  `src/core/builtins/random.js`: `set.seed()`, `sample()` (with and without
  replacement; `prob =` says it is not offered), `runif()`.
- **`poly()` in a formula**: orthogonal polynomials by the three-term recurrence that
  R's `predict.poly()` uses, with alpha and norm2 kept so that `predict()` on new data
  uses the same polynomials; `raw = TRUE` too; errors for NA, a degree not below the
  number of unique values, and `poly()` outside a formula.
- **caret** names (`train`, `trainControl`, `createDataPartition`, `RMSE`, ...) answer
  with one message: caret works in RStudio, the trainer shows the steps underneath.

Verified: 21 new oracle cases match R 4.6.2 (`set.seed(2); sample(30, 20)` gives the
plan's rows 21 15 6 28 ...; the folds of exercise 45; seeds -5 and 2026; a draw from
70 000, which takes two 16-bit chunks; a factor; a data frame split; `poly(wiek, 5)`
coefficients, test forecasts, test error 145.11 and R² 0.35; `poly()` with a
category; `predict()` outside the data). All fourteen suites green. No exercise is
built yet, so nothing changes for students.

## D110 — Exercise 42, the first of lecture 6: will the model guess new people?

Built from the plan (`docs/lecture-6-design.md`, section 3): `src/lessons/model-split.js`,
module 12, lecture 6 ("Wykład 6. Prognoza i caret"), after exercise 41.

- **Scenes (7).** The question (so far the line was checked on the people it came
  from); `sample(nrow(ess), 20)` draws 20 row numbers; `set.seed(2)` fixes the draw,
  the same here and in RStudio; `ess[nr, ]` and `ess[-nr, ]` make `uczace` (20) and
  `testowe` (10); the line from `uczace` only; `predict(m, testowe)` with each miss
  drawn; and the trap, two `sample()` calls without `set.seed()` giving two different
  draws on every run.
- **Picture.** `predict()` on new data that carries the real answers (a test set) now
  draws each new person as a hollow point with a segment to the line, the largest
  miss labelled (`src/ui/viz/model.js`); the caption names it ("wiek 27, prosta 244,
  naprawdę 500"). `sample()` got its own caption (how many of how many, and that
  `set.seed()` decides which), `set.seed()` too (it shows nothing; it fixes the draw).
  Before, a `sample()` as long as its input was drawn as a cell-by-cell map.
- **Task.** Build the line on `uczace` and forecast `testowe`; judged by the ten
  forecasts of R (262.62 ... 105.53). Diagnosed: the model printed; `predict(m)` or
  `fitted(m)` (the 20 learning people); the line built on all of `ess` (the ten hidden
  people leaked into it); `predict(m, ess)` (30); numbers typed in; the test table;
  another seed.
- Glossary lines for `sample()` and `set.seed()`; FACTS check 263, 360, 20, 14 and 256.

Walked in the built file as a student: every scene's picture and caption; the tap on
`set.seed(2)`; the task with the leaked model, `predict(m)` and the right answer, each
answered as planned; phone width and dark theme with no horizontal scroll. All
fourteen suites green (lessons 1119/1119, bundle 325 steps).

Not done: the success note says the next exercise will put the misses into one number;
exercise 43 is not built yet.

## D111 — Exercise 43: how far off is the forecast? (RMSE)

`src/lessons/model-error.js`, the second exercise of lecture 6, as planned (plan,
section 3): the ten misses of exercise 42 become one number in minutes.

- **Scenes (7).** A miss is the real minutes minus the forecast; squared, so plus and
  minus do not cancel (as in 36); the mean of the squares and its root give RMSE; in
  words, a new person's forecast is typically 131 minutes off; the same measure on the
  20 learning people is 94 (the line looks better on its own data); no model at all,
  the learning average 211.5 for everyone, misses by 138, so the line helps by 7
  minutes; R² (0.25) says how much spread the line follows, not how far a forecast lands.
- **Captions.** `x^2` on a vector now says what the square does (minuses vanish, big
  misses grow most) instead of explaining the recycling of the 2; `sqrt()` of one number
  says the root, and `sqrt(mean(...^2))` is named RMSE.
- **Task.** RMSE of the line on the 10 test people, judged by 130.56. Diagnosed, each
  with its own message: the misses one by one; the learning data (94.26); `sigma` from
  `summary()` (99.36, also the learning data); the mean absolute miss (MAE, 109.04);
  no root (17046.08); no square (6.88); all 30 people (107.73); the average-only
  forecast (137.94); R²; a number typed in; the model printed.
- Glossary lines for `sqrt()` and `abs()`; FACTS check 131, 94, 211.5, 138, 7, 0.25, 109.

Walked in the built file: every scene's caption, and the task with `sigma`, a mean
without the root and the right answer. All fourteen suites green (lessons 1142/1142).

## D112 — Exercise 44: a curve too good (overfitting)

`src/lessons/model-overfit.js`, the third exercise of lecture 6, as planned.

- **Picture.** A model whose only term is `poly(x, k)` is now drawn as a curve: the
  engine exports `polyCurve()` (`src/core/builtins/models.js`), which evaluates the
  fitted curve with the same columns `predict()` uses, and `renderModelPlot()` draws it
  from 80 points per span; the axis takes in its bends. Captions: the curve of degree k
  "can bend k - 1 times, a line not once"; forecasts of new people say "Krzywa"
  instead of "Prosta".
- **Scenes (7).** The curve of degree 5 through the 20 learning people; its R² 0.35
  against the line's 0.25; its error there 88 against 94; its misses on the 10 new
  people; their error 145 against the line's 131 and the average's 138; "przeuczenie":
  the curve learned 20 people instead of a rule, shown beside the line's misses; the
  rule for a report: choose by the error on new people, never by R² on own data.
- **Task.** Which model forecasts new people better; give its test RMSE (130.56).
  Diagnosed: the curve's test error (145.11, the worse model); the curve's and the
  line's learning errors; either R²; the error on all 30; the average only; both
  errors at once; a number typed in; the model or its summary printed.
- Glossary line for `poly()`; FACTS check 0.35, 0.25, 88, 94, 145, 131, 138.

Walked in the built file: the curve over the points, the curve's misses on the new
people (largest 282 minutes), every caption, and the task with R², the curve's test
error and the right answer. All fourteen suites green (lessons 1163/1163).

## D113 — Exercise 45: five times in turn (cross-validation)

`src/lessons/model-cv.js`, the last site exercise of lecture 6.

- **Scenes (7).** Another seed, another split: with `set.seed(7)` the same line misses
  by 116, not 131. So `ess$czesc <- sample(rep(1:5, 6))` gives every person a part
  1-5. Round 1 with `filter()`: part 1 tests, parts 2-5 teach; the line from 24 people
  misses the 6 by 147 minutes (the misses drawn). All five rounds with `sapply()`, the
  scene saying that its syntax need not be learned and what it does. Their mean, 104;
  the same rounds for the curve of degree 5, 128: the line wins, and not by luck.
- **On screen, not in the setup.** The lesson rules want every value a scene uses to
  be made on screen, so the five rounds are code in the scene, not hidden in the setup;
  the plain-average rounds (117) were dropped from the scenes to keep the code short.
- **Captions.** `sample()` of a whole vector is a shuffle ("the same 30 values in a
  random order"); `sapply()` repeats one piece of code for each value and collects the
  results.
- **Task.** Round 3 by hand (124.71), the author's choice (plan 9.3). Diagnosed: round
  1 copied from the scenes; the sides swapped (part 3 teaching, the rest testing); the
  learning error; the same people both ways; the mean of the five; `wyniki[3]` read off
  instead of computed; the curve instead of the line; a number typed in. caret's
  `train()` answers that it runs in RStudio; the success note points to lab 3.
- Glossary line for `sapply()`; FACTS check 116, 6, 147, 24, 104, 128, 125.

Walked in the built file: every caption, and the task with round 1, the swapped sides
and the right answer. All fourteen suites green (lessons 1184/1184).

Lecture 6 on the site is complete (42-45). Lab 3 in RStudio, which the note promises,
is not built yet.

## D114 — Lab 3 in RStudio: the model trained with caret

The second half of lecture 6's hybrid (D109): what exercises 42-45 showed underneath,
done with caret in real RStudio. Built like lab 1 (D89, D90).

- **Files.** `lab/lab3.html` (Polish; lab 1's look, light and dark, phone width) and the
  starter script `lab/lab3.R`; the data is lab 1's `lab/ess_polska.sav`, so nothing new
  is hosted. `build.mjs` copies both to `lab/` beside the trainer; the menu's "Dalej"
  links "Laboratorium 3 w RStudio" after lab 1.
- **The page.** Download; before class install caret (about 30 packages); a table of
  what each trainer exercise showed and the caret function that does it
  (`createDataPartition()` = 42, `RMSE()` = 43, comparing models = 44,
  `trainControl(method = "cv")` = 45); four things the trainer did not show
  (`set.seed(2026)` before every draw so that a group gets the same numbers; RMSE, MAE
  and Rsquared in `train()`'s printout; no `trControl` means the bootstrap;
  `zap_labels()`); ten questions, 1-6 in class and 7-10 at home, each naming the
  exercise that helps: data, split, the line with 5-fold cross-validation, the test
  error, the plain average, the curve of degree 5, knn by one word, more variables, a
  yes/no outcome with `method = "glm"` and Accuracy (against "everyone no"), and three
  sentences for a report. Kappa is named and may be skipped.
- **Key.** `lab/lab3-klucz.R` and `lab/PLAN3.md`, local only (`.git/info/exclude`):
  the repository is public, as for lab 1's key. The plan's key table moved there.

Verified: the key runs in R 4.6.2 with caret 7.0.1; a solution written from the page
alone, run on the files as the build serves them, gives the key's numbers to the last
digit; the page has no element past 375 px in the dark theme; both downloads answer
200; the menu link is in the build. All fourteen suites green.

Not verified: the lab with real students, caret on the lab computers, and whether
questions 1-6 fit one class. There is no lab 2 yet, so the menu goes from lab 1 to 3.

## D115 — An introduction before the practice: what machine learning is (exercise 42)

Read as a second-year student who meets the topic for the first time, lecture 6 never
said what machine learning is, nor named its standard terms. The author asked for an
interactive picture with the main ideas before the exercises.

- **`src/lessons/ml-intro.js`**, now exercise 42; the four practice exercises move to
  43-46 (`{ćw:}` references follow by themselves; the lab 3 page, README and the
  curriculum table were renumbered by hand).
- **Scenes.** The examples are the point plot of exercise 29 and the rule is the `lm()`
  of lecture 5: the lesson rules want two scenes of code, and both are things the
  student knows. Then five scenes without code, a new picture kind `ml`
  (`src/ui/viz/ml-intro.js`): a forecast with an age slider (outside 15-84 the
  caption says the model only guesses); the split into learning (filled) and test
  (hollow) people; the misses on the new people with both errors (131 against 94);
  a flexibility slider, degree 1 to 8, with the curve, its misses and three bars
  (learning, new people, the plain average): from degree 4 the learning error falls
  (92, 88 ... 66) while the error on new people climbs (138 ... 166), and the caption
  says "przeuczenie"; and five terms with their English names and the exercise that
  practises each: uczenie maszynowe, zbiór uczący i testowy, RMSE (spelled out),
  przeuczenie, sprawdzian krzyżowy.
- **Numbers from the engine.** The picture runs the same `lm()` and `poly()` on the
  same split (`set.seed(2)`), so every number on it is one the student meets again in
  43-46 and in R. The model plot learned `misses: false` (the split before forecasts).
- **Task.** Easy on purpose: the rule from all 30 examples, `lm(minuty ~ wiek, data =
  ess)`. The note says it does not yet tell how the model forecasts new people.
- **Tests.** The picture sweep moves every slider through all its positions (86 ages,
  8 degrees) and requires a drawing and a real caption at each; the bundle walk checks
  the stage of each `ml` scene; the lesson test knows the kind.

Walked in the built file: every caption, both sliders end to end (minutes inflected:
"94 minuty", "131 minut"), the terms with their exercise numbers. The overfitting
caption first fired at degree 2 (compared with the best degree, not the line); it now
compares with the line. Not looked at: the picture on screen, because the browser pane
was hidden during the walk; the headless sweep and the DOM checks stand in for it.

## D116 — Lecture 6: the remaining gaps of the second-year reading

D115 answered three gaps of the reading (what machine learning is, the terms, RMSE
spelled out). The rest, in the texts:

- **43, scene 1.** Why checking on the learning people misleads: "jak egzamin z pytań
  znanych z ćwiczeń".
- **43, scene 2.** Why the draw is random: the table runs from the youngest, so the
  first 20 rows are the 20 youngest (ages 15-45; the other ten are 48-84).
- **43, scene 3.** The number in `set.seed()` is arbitrary; the same number gives the
  same people.
- **45, scene 1.** What `poly(wiek, 5)` adds: wiek², wiek³ up to wiek⁵, so the line
  can bend.
- **46, note.** Cross-validation only measures; the model for forecasts is built on
  all people.
- **Lab 3.** Question 3 says `finalModel` is built on all of `uczace` and the five rounds
  only judged it; question 9 says what `glm` is (a model for a yes/no answer,
  logistic regression).

Verified: all fourteen suites green; the texts read in the built file and in the
built lab page.

## D117 — Exercise 45 opens with the student's question: why not forecast with a curve?

The author expected questions about `poly()`: where it comes from and what it is. And
the natural question of a student, "the curve passes closer to the points, why not
forecast with it?", was answered without being asked.

- **Scene 1** asks it: "Krzywa przechodzi bliżej punktów niż prosta. Może lepiej
  przewidywać krzywą?"
- **Scene 2** names it: polynomial regression ("regresja wielomianowa"), still `lm()`.
  `poly()` adds columns, wiek² up to wiek⁵, as sex was a column in exercise 40, and
  `coef(m5)` shows them. Its caption says these are age and its powers made orthogonal
  so they do not grow into billions, and that they are not read one by one.
- **Scene 3** merges the two learning-data scenes (R² 0.35 and error 88 against 0.25
  and 94); 4 and 5 stay (the misses, 145 against 131 and 138).
- **Scene 6** gives the reason: more columns, more freedom to fit 20 people. The
  residuals of a curve now say "krzywej", not "prostej".
- **Scene 7** keeps the answer honest: a curve is not wrong; on an arc, as income in
  exercise 34, it would win. The error on new people decides.
- Sandbox chip `coef(m5)`; FACTS keys follow the new wording.

Verified: all fourteen suites green; every scene and caption read in the built file;
scene 2 looked at on screen.

## D118 — Lab 3 solved as a student on the live files; three confusing messages named

The lab was solved again as a student: the three files downloaded from the live site
into an empty folder, the code written from the page alone, run in R 4.6.2 with caret
7.0.1. Every answer matched the key, with no error or warning. Thirteen likely slips
were then run. Ten are warned about on the page or answered clearly by R (no
`set.seed()` gives 175.94 then 175.48; no `trControl` is the bootstrap; `duzo` only in
`uczace` warns and gives NaN; NA left in `stflife` stops). Three gave a message a
student cannot read, and the page now names each:

- without `zap_labels()`, caret stops with "wrong model type for classification": the
  labels are still there;
- without `list = FALSE`, `createDataPartition()` returns a list and the bracket fails
  with "... not a list";
- `library(caret)` prints that it loads ggplot2 and lattice: not an error (lab 1 says
  this for the tidyverse; the "four things" became five).

Verified: the page at 375 px has no horizontal scroll; all fourteen suites green.

## D119 — Lecture 6 after an independent review

The lecture was reviewed cold and its key claims rerun over 200 random splits
(scratch: review.R). "The curve is worse than the plain average" held in fewer than
half of the splits: an effect of set.seed(2). "The curve is worse than the line" held
in 95%, and with cross-validation in 100%: that is the honest claim.

Done (all fourteen suites green; every changed scene and the four answers of the new
task read in the built file; the lab page at 375 px without horizontal scroll):

- **42** says why a sociologist forecasts: to guess those with no data.
- **44** no longer says "o 7 minut": "wiek pomaga, ale niewiele"; R² and RMSE say the
  same thing, age explains little, and in surveys that is usual.
- **45** the comparison with the mean is dropped from the scene and the note; "inne
  losowanie, inne liczby"; degree 5 is called a choice for show; `lm()` still; the
  English "overfitting" beside "przeuczenie". The task asks for the better **model**
  (`m1`), computed after both errors, not for a number.
- **46** opens with "który wynik jest prawdziwy?" and ends with "na jednym podziale
  decydował los, po pięciu rundach nie".

- **Lab 3 page.** 80/20 and five folds are called conventions; question 9 asks for
  `table(prognozy, testowe$duzo)` and says accuracy alone misleads (the model earns it
  mostly on "nie"; of the 88 "tak" it finds 45); question 10 opens with a forecast for
  one 35-year-old, `predict(m, data.frame(agea = 35))` (259.6 minutes by the key's
  coefficients; the key's new line is to be run when R works again).

Not done: question 8 of the lab still ends in "nothing changes" (sex, life
satisfaction). A variable that does help forecasting has to be found in the ESS file
with R. Blocked on this PC since 2026-11-13: Smart App Control blocks every R package
with compiled code (vctrs.dll, "Zasady kontroli aplikacji zablokowały ten plik"), the
same DLLs that ran on 2026-11-10. It waits for the Mac or for the author's decision.

## D120 — The caret lab is lab 2

The linear-models lab planned for lecture 5 (`docs/lecture-5-design.md`, section 7) was
never built, so the menu went from lab 1 straight to lab 3. The author asked to number the
caret lab 2 everywhere (2026-11-13).

- `lab/lab3.html` and `lab/lab3.R` became `lab/lab2.html` and `lab/lab2.R`; the page title,
  the heading, the download link, the file to hand in (`lab2_Nazwisko.R`) and the script's
  link follow. The menu key is `menu.lab2` ("Laboratorium 2 w RStudio"); the notes of
  exercises 42 and 46 say "Laboratorium 2". The local key and plan are `lab/lab2-klucz.R`
  and `lab/PLAN2.md` (`.git/info/exclude` updated).
- The old address `lab/lab3.html` stops working; the lab was published three days earlier.
- Decision entries above keep "lab 3" as history; current docs (README, curriculum,
  handoff, lecture-6 design) say lab 2. The lecture-5 lab plan stays as material for a
  later lab.

## D121 — Lab 2 is homework from start to finish

The author decided (2026-11-16) that lab 2 is done at home, alone, not split into
questions 1-6 in class and 7-10 at home (D114).

- The page opens with "To laboratorium robisz samodzielnie w domu, od początku do końca".
  A new "Jak pracować" list says to go through exercises 42-46 first, to answer in order
  (each question uses the objects of the earlier ones), that questions 1-6 are the main
  path and 7-10 widen it, and that the work may be split over sittings.
- A new "Gdy utkniesz" list stands in for the teacher in the room: read the message
  ("Error"/"Błąd" is an error), rerun the whole script from the top (`object 'uczace'
  not found` after reopening RStudio), go back to the exercise named in the hint, and if
  still stuck hand in the attempt with a comment saying what happened.
- "Przed zajęciami" for installing caret, the "na zajęciach"/"w domu" tags and their CSS
  are gone; `set.seed(2026)` is explained as giving the same results as the teacher's.
- `lab/lab2.R`: the header says the whole lab is done at home; the "(w domu)" marks in
  the headings of questions 7-10 are gone.

## D122 — Lab 2 question 8: years of education, added to the ESS extract

D119 left question 8 open: sex and life satisfaction, the variables it asked for,
change nothing, so the question ended in "nothing helps" without showing that some
variable can. With R running in WSL (2026-11-16) every variable of the hosted extract
was tried next to age, then sociologically plain candidates from the full ESS extract,
by repeated 5-fold cross-validation and on the test part.

- In the hosted file nothing helps more than half a minute (sex +0.2; trust, life
  satisfaction, region within ±0.6). In the full extract **years of education
  (`eduyrs`)** helps most and plainly: 175.9 → 172.2 minutes by cross-validation on the
  same 830 people, 167.3 → 162.4 on the test part; each year of education is 12 more
  minutes a day at the same age. `domicil` came second; income has 297 missing values.
- **The extract.** `eduyrs` was added after `agea` to `lab/ess_polska.sav` (19 of 2747
  variables). The 18 old columns were checked identical, values and labels, before the
  file was replaced; 430 KB. The author chose one shared file over a second file for
  lab 2. Lab 1's page says 19; **lab 1's key on the Mac must answer 19 columns in
  question 1.** Students who handed in 18 earlier were right for their file.
- **Lab 2.** Question 1 selects `eduyrs` instead of `stflife`; the variable table names
  it; question 8 asks for sex, then years of education, which one lowers the error and
  by how many minutes, and what the coefficient says. The hint asks for the line on the
  same people for a fair comparison and says that more variables are not better by
  themselves. All other answers of the key are unchanged (rerun in WSL); question 10's
  259.63 is now computed by R, not by hand.

## D123 — Lab 3: lab 2's analysis as an R Markdown report

Syllabus topic 3. Plan and decisions: `docs/lab-3-design.md`; the author took the
recommendations as they stood (2026-11-16): homework from start to finish, R Markdown
rather than Quarto, caret in the report, HTML only, a pointer from exercise 41, and a
checklist of what the teacher checks.

- **Files.** `lab/lab3.html` (lab 2's look, light and dark, phone width) and the starter
  `lab/lab3.Rmd`: YAML with placeholders, five headings, empty chunks whose R comments
  say which question fills them. It knits as it is, so question 1 tests the
  installation before any work. Instructions are R comments inside chunks and plain
  text, never inline code inside an HTML comment (knitr runs it there).
- **Questions.** Eight, each ending in a Knit: the first knit, the header, the setup
  chunk (`include = FALSE`, `echo = FALSE, message = FALSE`), the data with an inline n,
  the models and a `knitr::kable()` table, the plot with `fig.cap`, three sentences
  with inline numbers and a changed seed that rewrites them, a final knit after
  Restart R. The page explains the three kinds of content, the clean session of Knit,
  inline code, chunk options and three Markdown marks.
- **"Gdy utkniesz"** is built from messages provoked on the key in WSL with a Polish
  locale: `Quitting from plik.Rmd:23-30 [dane]` (lines and the chunk's label), `nie
  znaleziono obiektu`, `nie udało się znaleźć funkcji` (also from a typo), the readr
  message for a `.sav` in another folder, `setwd()`, `install.packages()` in the
  report, an unrounded inline number, the `geom_smooth()` message.
- **Key** `lab/lab3-klucz.Rmd` and `lab/PLAN3.md`, local only (`.git/info/exclude`):
  knitted in WSL; its numbers equal lab 2's key (1039 people, 833/206, the line 176 by
  cross-validation and 167 on the test part, the mean 174, 260 minutes for a
  35-year-old). The curve beats the line by 0.2 minutes in cross-validation, so the
  key chooses the line as the simpler model and says why.
- **Trainer.** The menu links "Laboratorium 3 w RStudio, raport"; exercise 41's note
  says that in lab 3 the numbers of the report sentence are written by code.

## D124 — Lab 3's lecture as an .Rmd, and a page showing what Knit does

The author wanted part of topic 3 as a lecture, not trainer exercises: an `.Rmd` file,
plus the illustration of what happens on the way to HTML (`docs/lab-3-design.md`,
section 7).

- `lab/lab3-wyklad.Rmd` and its knit `lab/lab3-wyklad.html`: the lecture is an R
  Markdown report about R Markdown, readable on the site and knittable by the student.
  Every number in it is computed in it, including the "typed by hand" 201 that another
  seed turns into 197; the syntax it shows is escaped so knitr does not run it.
- `lab/lab3-anatomia.html`, "Co robi Knit": click a part of `lab/lab3-przyklad.Rmd`
  and see it in knitr's `.md`, pandoc's HTML and the page, with a note. The stages are
  the real files of one knit, cut by line ranges in `lab/tools/make-anatomia.py`
  (template `lab/tools/anatomia-template.html`); `lab/tools/` is not served.
- Lab 3's "Jak pracować" starts with both. Served through `LAB_FILES`.

## D125 — The lecture explains itself: double-click shows the .Rmd lines

The author asked for every line of the lecture's code to be explained, "how the list of
chapters is made" for example, and for a Jupyter-like double-click that shows what is
written at the level of code.

- **The knitted lecture explains itself.** `lab/tools/annotate-wyklad.py` adds a style
  and a script to the knit of `lab/lab3-wyklad.Rmd`: a double-click on any part of the
  page opens, right under it, the lines of the `.Rmd` that made it, in groups with a
  note each; a second double-click closes it. "Pokaż kod wszędzie" opens them all, for
  touch screens. The YAML header opens under the title and under the table of
  contents; under the latter the `toc: true` line is marked, with the note that
  pandoc builds the list from the `##` headings. The `include = FALSE` setup chunk,
  invisible on the page, gets a grey bar in its place that opens its code.
- **Every non-blank line is covered.** The `.Rmd` is cut into 33 blocks (header,
  chunks, fences, paragraphs); notes are keyed by the first line of a block, so text
  edits do not shift them. The script fails on a block without a note, a note without
  a block, notes that do not cover a block's lines exactly, or rendered elements in
  another order than the blocks (checked against the knitted HTML; the same mapping
  was checked on the live page). 123 lines carry notes; the other 32 are blank.
- **Steps.** Knit to `lab/tools/lab3-wyklad.knit.html` (git-ignored), run the script,
  serve `lab/lab3-wyklad.html`. A student who knits the `.Rmd` gets the plain page.
- The redundant HTML comment at the end of the lecture is gone; "Co robi Knit" links
  back to the lecture and says the lecture works the same way.

## D126 — "Co robi Knit" explains every line, as the lecture does

The author asked for the same double-click as in the lecture (D125) on "Co robi Knit".

- A single click on a part of `lab/lab3-przyklad.Rmd` still shows what became of it in
  the `.md`, the HTML and the page. A double-click now opens, under that part, its
  lines in groups with a note each (the chunk header and its options, every
  `library()`, the row filter, `aes()`, `alpha`, `se = FALSE`, each inline code); a
  second double-click or × closes it. "Wyjaśnij wszystkie wiersze" opens all ten, for
  touch screens.
- `LINE_NOTES` in `lab/tools/make-anatomia.py` holds the notes by line number; the
  script checks that the groups of each segment cover its lines exactly. All 31
  non-blank lines of the example are explained.

## D127 — Lab 3 after solving it as a student: the RStudio side and the silent traps

Solving lab 3 as a second-year student, with seven typical beginner mistakes run
through a real Knit, showed that the idea of a report was clear and the work in
RStudio was not.

- **Lecture**: a new part 4, "Knit w RStudio": where the Knit button is
  (Ctrl+Shift+K), that the HTML lands next to the `.Rmd` with the same name and is the
  file to hand in, where the build messages appear, and that the green arrow runs a
  chunk in the console, so code can work after the arrow and still stop Knit. Parts 4-6
  became 5-7. Part 2 says a blank line must stand before a heading and a list; the
  summary gains the arrow. Annotations cover the new blocks (37 blocks, 136 lines).
- **Lab page**: "Jak pracować" in order (lab 2 first, then the lecture); question 1
  names the Knit button and the `.html` beside the `.Rmd`; the hand-in item says where
  the HTML is; "Pięć rzeczy" adds the arrow and that chunk names must differ; the
  Markdown note no longer says "Więcej nie potrzeba" but gives the blank-line rule
  with what the page shows without it ("dziennie. ## Metoda"); question 7 says which
  seed to change (the one before `createDataPartition()`).
- **"Gdy utkniesz"** gains five rows, all provoked: `Scanner error … line 3` (date
  without quotes), `Duplicate chunk label`, `nieoczekiwany symbol` (text inside a
  chunk), "r nrow(net)" on the page (backticks missing), "Linear Regression" on the
  page (a model printed at the end of a chunk). The last two and the missing blank
  line are silent: Knit succeeds and the page is wrong.

## D128 — Lab 3 after an independent review: answers, own seed, nine questions

An expert pass over the lecture and lab 3 found two real gaps and five smaller ones;
the author asked for all of them.

- **Answers have a place.** Questions 1-4 and 6-8 ask "why" or "what changed", but the
  report had nowhere to answer and the checklist did not check them. The starter now
  ends with "Odpowiedzi na pytania", a list of those question numbers; the page says
  so above the questions and in the hand-in question; the checklist names the section.
- **Every report is the student's own.** With one shared seed every report had the
  same numbers, table and plot, and copying a `.Rmd` was invisible. Question 3 sets
  `ziarno <-` the last four digits of the index number in the setup chunk, and every
  `set.seed(ziarno)` uses it. Question 8 changes that one number instead of four
  seeds. The key keeps 2026; grading goes by the checklist, which knitting the handed-in
  file checks. Tested with 4821: other numbers, all of it knits.
- **Nine questions.** Models (5) and a captioned table (6, `kable(..., caption =)`)
  are separate; plot 7, conclusions 8, hand-in 9. "Pięć rzeczy" names table captions.
- **Fallback without caret**: `lm()` with a `sample()` split, as in exercises 43-44,
  counts. **Time**: about two hours; each Knit takes over ten seconds (14 s for the key).
- **Live lecture** runs from `lab3-wyklad.Rmd` itself (plan, section 7); the demo files
  stay as the fallback.

## D129 — Lab 3: from a script to a report

Solving lab 3 as a student who just finished lab 2 and has only `lab2_Nazwisko.R`
(written to lab 2's hints, so the line is `m`, knn `mknn`, with `setwd()`, `View()` and
printing lines) and copies blocks of it: Knit worked, but about 60 lines of console
output landed in the Metoda section (`## [1] 833`, three `train()` printouts, the
coefficients), and the hints of questions 6 and 8 failed with `nie znaleziono obiektu
'm1'`, because lab 3 named the models `m1`, `m5`, `mk` and lab 2 named the line `m`.

- **"Ze skryptu do raportu"**, a block before the questions: in a script you print to
  see; in a report everything a chunk prints reaches the page, and `echo = FALSE` hides
  the code, not its output. Move the lines that create something (`<-`) and
  `set.seed()`; delete the lines that only print, `View()` and `setwd()`; give a number a
  name and put it in a sentence with inline code. A three-row table shows the change.
- Question 5 names the models `m1`, `m5`, `mk` and says lab 2's line was usually `m`.
  Question 4's hint says `nrow(net)` in a chunk prints `## [1] 1039`.
- "Gdy utkniesz" gains `## [1] 833` on the page. The lecture's part 6 says that
  `echo = FALSE` hides the code but not what it prints (38 annotated blocks).
- Rerun by the new rule (only `<-` lines and `set.seed()`, models renamed): no `##`
  line on the page, the hints match, Knit passes the first time.

## D130 — A model report and a schematic of RStudio for lab 3

The last pass as a student and as an expert: the lecture and "Co robi Knit" are
enough to do the lab, but no student-facing page showed a finished report with the
five sections, a table caption or the global chunk options at work, and RStudio's
buttons were described only in words.

- **`lab/lab3-wzor.Rmd`, "Wzór raportu"**: a short complete report on another question
  (do years of education predict minutes online, and does age add to it), so it cannot
  be copied into the lab: `lm()` and one `sample()` split instead of caret and
  cross-validation. Five sections; `opts_chunk$set()` and `ziarno` in the setup chunk;
  chunks that only create objects; a `kable()` table with `col.names` and `caption`; a
  plot with `fig.cap` and a sentence under it; three conclusions in the checklist's
  order, every number inline. Results (seed 1234, 1035 people): mean only 185 min,
  years of education 183, with age 173. After seed-dependent numbers it writes "min",
  so no Polish ending has to agree with a number that changes.
- **The same double-click** as the lecture: `annotate-wyklad.py` now takes `wyklad` or
  `wzor`, a note may state what a chunk renders to (a figure is a `div`), and the table
  of contents is expected only when the header asks for it. The example has 16 blocks,
  3 hidden chunks shown as bars, all 73 non-blank lines explained.
- **Schematic of RStudio** on the lab page, "Gdzie co jest w RStudio": the Knit button,
  the green arrow, the Render / Background Jobs tab and the HTML in Files, numbered
  with a legend, labelled as a simplified schematic, not a screenshot. On a phone it
  scrolls inside its frame.
- Links: "Jak pracować", the hint of question 8, and the lecture's last part.

## D131 — A chunk's label is not an object

The author, reading the model report's notes, asked where the variable `tabela` from
`{r tabela}` is created. It is not: the word after `r` is the chunk's label. The notes
said "Chunk `tabela`", which reads as if something called `tabela` came into being,
next to an object with another name (`wyniki`).

- The first-line note of every named chunk, in the lecture (`setup`, `grupy`), the
  model report (`setup`, `dane`, `model`, `tabela`, `wykres`) and "Co robi Knit"
  (`setup`, `tabela`, `wykres`), now says: the name is a label, it creates no R object,
  the object comes from `<-` below (named where there is one), and the label appears
  in `Quitting from … [label]`. The unnamed chunk of "Co robi Knit" says knitr names it
  like `unnamed-chunk-1`; the plot's note says the image file takes its name from the
  label.
- "Pięć rzeczy" on the lab page says the label creates no object; only `<-` does.

## D132 — Naive questions answered

Walking lab 3 as a student who asks "why", "how" and "what does it mean" at every step,
about 25 questions were checked against the text of all four pages; eight had no
answer.

- **"Pięć rzeczy"** on the lab page and the lecture now answer the four that would stop
  a student: what `::` means (`knitr::kable()` is `kable()` from the knitr package,
  usable without `library(knitr)`; lecture part 6); why `#` is a heading in text but a
  comment inside a chunk (lecture part 2); what the `r` in inline code means and that
  "inline" means "in the line of text" (part 3); that nothing needs running with the
  green arrow before Knit (part 4).
- **"Krótkie pytania"**, a short block before the checklist: pandoc comes with RStudio;
  `echo = TRUE` in a chunk's header shows that chunk's code despite the setup; an index
  number starting with 0 is fine (`0412` is read as 412); the `.html` works without
  RStudio and can be sent on.
- The lecture is re-knitted and re-annotated (38 blocks, 144 lines).

## D133 — Lab 3's table, the seed off the page, poly() and sapply() said plainly

The open proposals from the last reviews.

- **Questions 5 and 6.** Question 5 asked for the test error of two models while the
  table needs four, and question 6 never named its two columns. Question 5 now saves
  `blad_sredniej`, `blad_prostej`, `blad_krzywej`, `blad_knn`; question 6 names the two
  columns (cross-validation and `testowe`), gives the whole `data.frame`, and asks
  whether the same model wins in both. In the key it does not: the curve wins the
  cross-validation, knn the test part.
- **The seed stays off the page.** It holds digits of the index number and reports may
  be read by other students (peer assessment). The hint of question 5 says so; the
  model report and the key no longer print `ziarno`.
- **Exercise 45** says the columns from `poly()` are recalculated, so `coef(m5)` does not
  show plain powers (the picture's caption already explained why).
- **Exercise 46** says the code in braces is the same round with `k` for 1 and that
  `sapply()` puts 1 to 5 in place of `k`; the caption says the syntax need not be learned.

## D134 — Session 7 agreed; stringr's engine made fit for Polish text

The author took every recommendation of `docs/lecture-7-design.md` (section 12): the Sejm
sitting of 2023-12-20 as the corpus, the saved pages kept out of the public repo until
the legal point is confirmed, four stringr exercises before the session, sessions 7-12
as laid out, 90 minutes, lab 4 as homework. The trainer turned out to have no stringr
exercises; `docs/curriculum.md` had said it did and is corrected.

Engine, before any exercise depends on it:

- **`\b`, `\B`, `\w`, `\W` know Polish letters.** JavaScript's are ASCII only, so
  `\bsąd\b` also matched inside "sądy". They are translated to Unicode classes.
- **`str_count()` and `str_extract_all()` stopped at 51 matches** in one string, a limit
  meant for the panel. A long speech would have been miscounted with no error. The limit
  now applies only to what the panel shows.
- **`str_remove()` and `str_remove_all()`** are added.
- 16 new oracle cases (43 in `cases-stringr.txt`), checked against base R with PCRE and
  `(*UCP)` in the suite and once against the real stringr 1.6.0 in WSL.

## D135 — Exercise 47: is this word here?

The first stringr exercise, in a new lecture 7 ("Tekst z internetu"), module 8, done before
session 7. Eight real sentences from the Sejm transcript of 2023-12-20, each checked
word for word against the pages. One idea: stringr asks every string the same question,
text first, pattern second; `str_detect()` answers yes or no, `str_count()` how many.

- **The silent trap is the capital letter**, not the false friend the plan named:
  "sąd" finds 3 sentences, `str_to_lower()` shows there are 5, and the fourth has two
  matches, so the task's answer is 6. The false friends ("najrozsądniej", "osąd") move to
  exercise 48, with `\\b`.
- The sentences sit in a table `sejm`, because every vector a scene uses must be created
  on screen; the first line of each scene is `zdania <- sejm$zdanie`.
- Wrong answers each get their own message: 3 (capitals), 5 (sentences, not matches), 0
  (arguments swapped), a vector (no `sum()`), a typed number. The glossary gains
  `str_detect`, `str_count`, `str_subset` and `str_to_lower`.

## D136 — Exercise 48: a pattern is not a word

Twelve fragments, verbatim from the Sejm transcript of 2023-12-20. One idea: a pattern is
a row of characters, so "sąd" is found inside "osąd", "osądzania" and "najrozsądniej".

- **The silent trap** is a count that looks right and holds false friends: 10 fragments
  instead of 7. `\\p{L}*` shows the whole word that was caught, `\\b` says that "sąd" must
  start a word, and a second `\\b` goes too far and loses "sądy" and "sądom" (2 left).
  `[Ss]` is the second way of handling capitals from exercise 47.
- **One backslash** is a real beginner's error with no message: `"\bsąd"` is a backspace
  in an R string and finds nothing. It gets its own diagnosis.
- The fragments are built so that every wrong pattern gives another number (10, 6, 3, 2,
  1, 0), and none gives the right 7 by chance. All of them were checked on the real
  stringr 1.6.0. The unescaped `(` moves to exercise 49, where brackets are removed.

## D137 — Exercise 49: remove, but not too much

Six speeches, verbatim from the Sejm transcript of 2023-12-20, with the room's reactions in
brackets. One idea: cleaning is removing by a pattern and then counting what is left.

- **Two silent traps.** A bare `(` is a group, so `"(Oklaski)"` removes the word and leaves
  "()". The greedy `\\(.*\\)` runs from the first bracket to the last and eats a sentence
  of the speaker: 31 words instead of 37. On the full transcript the same pattern loses
  53% of the words, which is what session 7 shows.
- `[^)]*` is taught as the repair, because it says plainly what may stand inside. The lazy
  `.*?` gives the same 37 and is accepted, but it is not taught.
- Every wrong route has its own number and message: 51 (nothing removed or a bare
  bracket), 49 (only the applause), 38 (`str_remove()`, the first bracket only), 31
  (greedy). All were checked on the real stringr 1.6.0.

## D138 — Exercise 50: text in a table

The last stringr exercise before session 7. Eleven sentences, verbatim from two debates of
the Sejm on 2023-12-20. One idea: stringr works inside dplyr, row by row, so a column of
text can be counted, filtered and summarised by group.

- **The silent trap is length**, not the capital letter the plan named (exercise 47 has
  it). "polsk" comes more often in the KRS debate (3 against 2), but per 100 words the
  energy debate leads (7.1 against 6.0). The sentences were chosen to show this; the
  claim rests on the whole day, which the last scene shows from real totals: 129 hits in
  21 481 words against 55 in 7 413, so 6.0 and 7.4 per 1000 words.
- A second error has its own message: the mean of each sentence's rate (6.2 and 6.7)
  makes a short sentence weigh as much as a long one. The right rate is
  `sum(hit) / sum(slowa)`.
- With this, module 8 is built (47-50). Next in the plan: "Co widzi rvest", the key of
  lab 4, the lab, and the lecture.

## D139 — Captions say what a stringr call did

Walking exercises 47-50 on the live site showed one caption for everything: "Wzorzec pasuje
w 5 z 6" stood under the greedy pattern and under the right one, though their results
differ, which is the point of exercise 49.

- **Each stringr function has its own caption**, from what the engine really did:
  `str_count()` gives hits and strings ("Razem 6 trafień w 5 z 8 tekstów"),
  `str_remove_all()` pieces and characters. The greedy pattern now reads 5 pieces, 123
  characters, the right one 6 pieces, 85 characters; both checked on the real stringr.
  `str_subset()`, `str_extract()`, `str_extract_all()`, `str_remove()` and the replacing
  functions have theirs.
- **The panel no longer overstates.** `str_extract()` and `str_remove()` act on the first
  match only, but the panel highlighted all of them. It now shows what was acted on.
- Text functions say "na każdym tekście", not "na każdej komórce".
- **A grouped `summarise()` names the columns it computed**, in every lecture, so scenes
  that differ only in that column no longer share one sentence.

## D140 — "Co widzi rvest"

The interactive page of session 7, `lab/lab4-rvest.html`, the counterpart of "Co robi Knit".
The student picks or types a CSS selector and sees what it matches in the raw HTML and
on the drawn page, the R line that does it, and what R gets back.

- **One real page, byte for byte**: statement 2 of the Sejm sitting of 2023-12-20, the oath
  of the Children's Ombudsman. It is the one transcript page in the public repo. An oath
  is an official formula, and the page is short and neutral. The other 138 pages stay out
  until the legal point of `docs/lecture-7-design.md`, section 9, is settled.
- It shows both traps at a glance: `h2` matches two elements (the agenda number and the
  speaker), and the first `p` is the agenda title, which is what `html_element("p")`
  returns. A switch compares `html_elements()` and `html_element()`, including the empty
  result (`character(0)` against `NA`).
- **Checked against real rvest 1.0.5**: nine selectors with both functions, 18 results,
  equal text for text. The page uses the browser's `querySelectorAll`; rvest translates
  CSS to XPath, so a rarer selector could differ, and the page says it uses the same
  selector language rather than claiming to be rvest.
- Not linked from the menu yet: lab 4 will link it.

## D141 — Lab 4: from web pages to a table

Lab 4 is homework, handed in as `.Rmd` and `.html`: `lab/lab4.html`, the starter
`lab/lab4.Rmd` and the download script `lab/pobierz_sejm.R`.

- **The pages are not in the public repo.** The legal point is still the author's to settle.
  Each student runs the script once (one request per second, about 4 minutes, resumes after a
  break), or unpacks a ZIP the author shares on Moodle. The ZIP and the key stay local.
- **`bind_rows(lapply())` replaces `map() |> list_rbind()`.** It does the same job without
  adding purrr to the packages the lab computers need.
- **The silent traps lead the troubleshooting table.** No encoding garbles the letters, a
  missing `paste()` gives 2 370 rows instead of 139, and a misspelt class gives `NA`. None of
  them raises an error. All messages on the page were provoked on the key.
- **Group by the full title, shorten afterwards.** `str_trunc()` before `group_by()` silently
  merges two finance debates, 8 items become 7.
- **Each student counts an own word in question 9**, so reports differ, as `ziarno` did in lab 3.

Verified by a student run in WSL with the code copied from the page: 139 pages, 137 speeches,
42 239 words, 8 agenda items, CSV round trip intact, no missing text, no duplicate pages.

## D142 — Lecture 7 as a knitted report

`lab/lab4-wyklad.Rmd` and its annotated page, the counterpart of the lab 3 lecture.

- **One public page is the whole data.** The lecture reads `lab/lab4-strona.html`, the oath
  page already public in "Co widzi rvest", with the same text (git stores it with LF line ends). Students can knit it offline, the
  legal point about the other 138 pages stays open, and no answer of lab 4 is printed.
- **Every trap is shown by real output.** The garbled letters, the wrong first `h2` and `p`,
  `NA` from a misspelt class, two rows without `paste()` and the greedy pattern all come from
  chunks that run at Knit. To show `lapply()` the same page is read three times, and the page
  says so. The two titles of the `str_trunc()` example are invented, and the page says so too.
- **The annotator takes a third target**, `wyklad4`, with its notes in a separate file.

## D143 — Lab 4 counts only what the speaker said

An independent pass over lab 4 and lecture 7 found two data errors and two instruction errors.

- **The chair's remarks were attributed to MPs.** Inside 21 speech pages a bare paragraph such
  as "Marszałek:" hands the floor to the chair and "Poseł X:" hands it back. `czytaj()` now
  keeps the whole page in `tekst` and the speaker's paragraphs in `wlasny`. This removes 697
  words, labels included; on page 033 only 202 of 415 words were the speaker's.
- **Undelivered texts leave the table.** Pages 135-138 are marked "(tekst niewygłoszony)", 960
  words. The question is what was said in the chamber, so they are filtered and reported.
- **The clean table is now 133 speeches and 40 582 words** (was 137 and 42 239). Exercise 50's
  whole-day totals follow it: KRS 21 180 and energy 7 107 words, 6.1 and 7.7 hits per 1000.
- **Report chunks only create objects.** The hint that put `nrow(surowe)` in the `proby` chunk
  stopped Knit, because that chunk runs before `dane`, and lines shown in questions 6 and 10
  printed whole tables into the report. Looking is now done in the console.
- **Encoding is described exactly.** The files carry no charset, while the server sends one to
  the browser, which is why letters are right there and broken in R.

Checked: all 507 brackets in speeches are room reactions or procedural notes. The download
script also runs on Windows R 4.6.2 and resumes byte-identically.

## D144 — Exercise 44 answers "why not the absolute value?"

A question from the room in session 6: RMSE squares the misses, averages them and takes the
root, so why not average the absolute misses? The exercise did not answer it, and it called
RMSE "the typical miss" and said the line "usually misses by 131 minutes", while the average
miss on the test people is MAE, 109 minutes.

- **A new scene replaces the repeated one.** Scene 4 used to show the same code as scene 3;
  scene 3 now says 131 itself, and scene 4 shows two forecasts that miss by 2, 2, 2, 2 and by
  0, 0, 0, 8. MAE is 2 for both; RMSE is 2 and 4. The square weighs one big miss more.
- **An extra task measures the gap** on the test people: RMSE minus MAE, 21.5 minutes. Its note
  says the line misses by 109 minutes on average and that RMSE is larger because a few misses
  are large.
- **No new exercise number.** Exercises 45-50 are named by number in labs 2 and 4, so the
  answer lives inside exercise 44 instead of a new exercise after it.
- **Wording.** The success message, the RMSE caption in the pictures and the glossary entry in
  exercise 42 no longer call RMSE the typical miss. At the author's request the published
  material follows: lab 2, the annotator notes of lecture 6 and of the lab 3 model report,
  the model report's text and the R Markdown demo. "Typowa reszta" for `sigma` stays: it is
  the residual standard error, not RMSE.

## D145 — Session 8 opens with text cleaning

The author found that lecture 7 fits as one part of the work but leaves out what takes most of
the effort in text analysis: cleaning text before it is analysed. Lecture 7 shows one step
(brackets and the chair's remarks). The rest goes to the start of session 8, before sentiment,
because session 7 is full and because cleaning depends on the analysis that follows ("nie" must
stay for sentiment). Plan: `docs/lecture-8-design.md`.

Checked on the lab 4 table: one word per row leaves 8 463 forms of 40 508 tokens; the
stopwords-iso list removes 39.3% of words and contains "nie", "tak", "bardzo" and "dobrze";
after it the top words are still forms of address ("panie" 225, "marszałku" 137); "sąd" and
"sędzia" have 34 forms; SnowballC has no Polish stemmer. Exercises 51-53 are proposed, appended
so no lab number moves.

## D146 — Exercises 51-53: from text to words

The trainer part of D145, built as planned in `docs/lecture-8-design.md` (section 5), as a new
lecture 8 ("Od tekstu do słów") and module 13. Appended after exercise 50, so no number named
in the labs moves.

- **51, `txt-tokens`: one word, one element.** Four verbatim sentences cut with `str_split()`
  and `unlist()`; different words 36, 35 in lower case, 33 after punctuation is taken off the
  edges and empty words dropped. The silent trap is the empty word: a standing dash " - "
  becomes "" and counts as a word (the transcript has 195 such dashes). A scene shows that
  `[[:punct:]]` turns "pis-u" into "pisu".
- **52, `txt-stop`: words that say nothing.** Three verbatim utterances as one word per row; a
  stop list of 13 words, each checked to be on stopwords-iso. `%in%` and `!`; the list takes 40%
  of the words and leaves the forms of address; "nie" is on it and "nie zgadzamy" becomes
  "zgadzamy". The task builds an own list without "nie" and with the forms of address. Its
  answer is the vector of words left, because the count left and the count dropped are both 10.
- **53, `txt-forms`: one word, many forms.** Every word starting with "sąd" in the whole
  transcript, with counts. The base form is 13 of 194 uses; `^sąd` gathers 365, because it also
  takes the judiciary ("sądownictwa" 135) and adjectives; `^sądow` removes exactly those, and
  "sądów" survives because "ó" is not "o". `^sądo` also drops "sądom" (193), a near-miss.
- The glossary gained `str_split()`, `unlist()` and `unique()`.

All numbers were computed in WSL R 4.5.2 with stringr and tidytext and match the engine.

## D147 — Lecture 7 ends with words, keywords and collocations

The author asked to end lecture 7 with collocations and keyword frequencies, as more analytical
work than sentiment or cleaning for models, and judged that the session has room. Collocations
need cleaned words, so the cleaning planned for session 8 (D145) moves with them. Session 8 is
sentiment only.

- **Trainer.** Exercises 51-53 keep their numbers and move to lecture 7; module 13 stays, and the
  contents test now allows modules 8 and 13 in lecture 7. The label "Wykład 8" is removed.
- **Lecture page, parts 10-12.** Words with `unnest_tokens()`, the stopwords-iso list with own
  forms of address; keywords per agenda item by tf-idf; bigrams against collocations, the
  collocates of "krs" in a 5-word window with O11, E11, G² and Bonferroni (62 candidates, 40 at
  p < 0.05, 19 after the correction). "neo" is the strongest collocate: the name "neo-KRS" marks
  the speaker's side (13 speeches against 32 with the full name).
- **Source.** The LADAL tutorial on collocations was read and tested on this corpus. Its logic is
  used; its Bonferroni step divides p instead of multiplying (all 62 would pass), and the lecture
  says so.
- **No transcript text is published.** The new chunks run only when the student's
  `sejm_mowy.csv` lies next to the .Rmd (`eval = ma_tabele`); without it Knit still succeeds.
- The lecture's .Rmd now loads readr and tidytext and needs the stopwords package.

## D148 — Packages can be installed on the lab computers

The author confirmed that packages can be installed on the lab computers. Lab 4's install line
now also lists tidytext and stopwords, and lecture 7 part 10 gives the same command, since parts
10-12 need both. udpipe can be installed too; its Polish model download is still untested.

## D149 — Review of lecture 7 parts 10-12

A student pass and an expert pass over the new parts, with every number re-checked on
`sejm_mowy.csv`. Changes:

- The G² table no longer drops stop words. It now shows all 19 significant neighbours, and
  "u" (G² 137) is second: it is the ending of "KRS-u" (28 times), cut off at the hyphen like
  "ie". The stop list had hidden this tokenisation fault; the text says so.
- The keyword table cuts point titles from the left (`side = "left"`). Cut from the right,
  the two finance points looked identical, the very trap of part 9.
- One paragraph says the Bonferroni count depends on the pre-filter: 19 words with the 62
  filtered candidates, 11 with all 588 neighbours. A Fisher exact test gives the same 19.
- New chunk `nazwy` computes the 13 vs 32 speeches for "neo-KRS" and the full name, and the
  stop chunk prints `length(stop_pl)` (356), so no number in the text is unshown.
- Prose names N, C1 and R1 and says that `g2()` can be copied; tf-idf is described by the
  number of points a word appears in, with a note that eight points favour one-point words;
  removing "państwo" is named as a decision.

## D150 — Lab 4 asks about keywords and collocations

Lab 4 ended with a clean table, so parts 10-12 of the lecture had no task. Two questions now
come before saving, and "Zapisz i opisz" becomes question 12:

- **10. Słowa kluczowe.** The lecture's tf-idf code with five words per point, printed with a
  caption. The student names one word that says nothing about the topic, adds it to `zwroty`
  and reports what changed (in the key: "mld", replaced by "samorządów").
- **11. Sąsiedzi Twojego słowa.** The lecture's window and G² code with "krs" replaced by the
  student's own pattern from question 9 (`moje <- "^slowo"`), Bonferroni inside `filter()`.
  The student says which neighbours are content and which are grammar or tokenisation traces,
  then changes the window from 5 to 2. The hint warns that `"^sąd"` also catches
  "sądownictwa" and asks for a word with at least 30 occurrences: tested on ten words, those
  above that give 10-50 significant neighbours, rare ones (e.g. "dzieci", 7) give two.

The template gets chunks `kluczowe` and `sasiedzi` and twelve answer lines; the conclusions
grow to four sentences; "Gdy utkniesz" and the grading list cover the new parts; the lab
time is two and a half hours. The local key uses `"^sąd(?!ownictw)"` (39 neighbours) and
knits end to end; the empty template knits too.

## D151 — Session 7 re-timed for twelve lecture parts

D147 put lecture parts 10-12 into session 7, whose 90-minute plan was already full with rvest
and stringr. The new plan (lecture-7-design, section 4) fits all thirteen parts by leaving the
practice to the trainer (exercises 47-53, before the session) and to lab 4 (at home, with all
code given). rvest and cleaning take 43 minutes, words and keywords 18, collocations of "krs"
23, the bridge 6. Each step is marked live or ready: `czytaj()`, the tf-idf pipeline and the
G² function are read from the knitted page, the rest runs live (a full Knit takes about 5
seconds). A cut order for a slipping clock saves up to 16 minutes and never touches the four
silent errors that the lab grades: encoding, the greedy pattern, the stop list, O11 against
E11. Lecture-8-design marks its "session 7 is full" reasoning as history.

## D152 — Exercise 54: a frequent pair is not a collocation

Lecture 7 part 12 was the only place that taught observed against expected. Exercise 54
("Częsta para to nie kolokacja", module 13, lecture 7, after txt-forms) puts it in the
trainer on nine real neighbours of "krs" from the lab 4 table (O11 in the ±5 windows, R1 in
the whole text; N = 40 508, C1 = 1 182). Scenes: "w" is the most frequent neighbour (45) but
its E11 is 34.8 and its ratio 1.29; "neo" has 33.3; "powołana" tops the ratio with 34.3 from
3 cases of 3. The task asks for the word with the highest ratio among those with at least 10
cases in the windows, picked by code: "neo". Diagnosed misses: the most frequent word ("w"),
no threshold ("powołana"), the lowest ratio ("nie"), the largest E11 ("w" via E11), several
words, a word typed in. The note points to G², which the lecture uses instead of a fixed
threshold. Lecture part 12 and lab 4 now refer to exercise 54; lecture 7 ends with txt-pairs.

## D153 — Engine: summarise() in order, and six helpers students reach for

From the topic 7 review (`docs/review-topic-7.md`, items 1.1 and 1.5).

- **`summarise()` evaluates its arguments in order**, as dplyr does: a summary made earlier in
  the call is visible to the next one, per group. `summarise(hit = sum(hit), slowa =
  sum(slowa), na_100 = 100 * hit / slowa)` in exercise 50 stopped with "zwrócił 4 wartości"
  and is now accepted; with one-row groups the old code could also have used the raw column
  silently. A name given twice keeps its place and takes the last value.
- **New functions:** `setdiff()`, `intersect()`, `union()` (common type, unique values),
  `n_distinct()` (several vectors count distinct combinations; NA counts unless
  `na.rm = TRUE`), `lengths()`, and `slice_max()` / `slice_min()` (`n`, `with_ties = TRUE` by
  default, per group, NA never chosen). The lecture and lab 4 use `slice_max()`; students
  write `setdiff(stop, "nie")` in exercise 52 and `n_distinct()` in 51.

Oracle: 7 new base-R lines in `cases-eval.txt` (327/327 match R) and 11 new paired lines in
`cases-dplyr.txt` (165/165), each also run in real dplyr 1.1 in WSL with the same output.
Re-run of the review's failing answers: exercises 50, 51, 52 and 54 now accept them.

## D154 — Collocations get an introduction: the 2x2 table first, measures compared

The author found the step from counting words and forms (exercises 52-53) to collocations
too abrupt: nothing said what a collocation is or how else one could find them, and the
names `O11`, `R1`, `C1`, `N`, `E11` came from nowhere.

- **New exercise 54 "Słowa w towarzystwie"** (`txt-window`, module 13, lecture 7). Two
  sentences, one word per row, a window of two words either side of "krs". Every word falls
  into one of four cells (the word "w" or another, in a window or outside), built as a
  data.frame of four `sum()` calls because the engine has no two-way `table()`. The scenes
  decode the names: O for observed, 11 for row 1 and column 1, R1 the sum of row 1, C1 the
  sum of column 1, N all words, E for expected, `E11 = R1 * C1 / N`. The task computes
  `E11` for "neo" (7 / 12 = 0.58). The window flags are typed in the setup and match a
  computed window in R (N 12, C1 7, R1 2, O11 1, E11 1.17 for "w").
- **Exercise 55 "Częsta para to nie kolokacja"** (`txt-pairs`, the former 54) starts on
  the real table and refers back to the same names; its traps are unchanged.
- **Lecture part 12** now says what a collocation is, names the two decisions (what
  "together" means: bigram, window or speech; and which measure), points to
  `quanteda.textstats::textstat_collocations()` for adjacent words and says why the
  lecture computes by hand. A Markdown 2x2 table decodes the names before the code; the
  `g2()` paragraph says its first line rebuilds the four cells. A new chunk `miary`
  compares O11, MI, t-score, G² and logDice on the 62 neighbours: frequency puts "w" on
  top, MI the 3-of-3 words "powołana" and "powoływany", and t, G² and logDice agree on
  "neo" with "u" second.
- Exercise ranges: lab 4 step 1 now says 47-55; `LESSON_COUNT` is 55. Three new
  `cases-eval.txt` lines cover the 2x2 code (330/330 match R).

## D155 — Engine: unknown string escapes stop as in R; stringr pairs strings with patterns

Both found while adding the pattern breakdown to exercise 49.

- **Unknown escapes.** The lexer accepted any character after a backslash, so `"\("` became
  `"("` silently; R stops with "'\(' is an unrecognized escape". A student who forgets to
  double the backslash in a regex saw no error in the trainer and one in RStudio. The lexer
  now accepts what `?Quotes` lists (`\n \r \t \a \b \f \v \ \" \' \``, a backslash before
  a space or a newline, `\x`, `\u`, `\U` and octal codes) and stops on anything else with
  `err.strBadEscape`, whose message says to double the backslash. `\0` and other zero codes
  stop with `err.strNul`, as in R.
- **Patterns as vectors.** stringr functions took only the first pattern:
  `str_extract("a1 b22", c("[a-z]", "[0-9]+"))` gave the first pattern's match twice. They
  now pair strings with patterns element by element and recycle a length-one side
  (`str_detect`, `str_subset`, `str_which`, `str_count`, `str_extract`, `str_extract_all`,
  `str_replace(_all)`, `str_remove(_all)`, `str_starts`, `str_ends`). Other pairs of lengths
  stop with `err.strRecycle`, as stringr does. The match panel shows the first pattern.

Checks: two behaviour checks (104 in all), four paired lines in `cases-stringr.txt` (47/47),
each also run in real stringr in WSL with the same result.

## D156 — Exercises 50-53 walked as a student: correct answers accepted, causes named

The author asked for a student walk through exercises 50-53. Twenty-five answers a student
would plausibly write went through the engine and the task checks.

- **A correct answer in a table is accepted.** Exercise 53 now takes
  `formy |> filter(...) |> summarise(razem = sum(n))`, a one-cell table with 194 (review
  item 1.4); exercise 52 takes `mowy |> filter(!slowo %in% moja)`, a table whose one text
  column holds the ten words. Helpers `oneCell()` and `textColumn()` in `schema.js`.
- **Exercise 51 asks for the words, not their number.** With `[[:punct:]]` the count is also
  33, because "pisu" is one word as "pis-u" was, so the task accepted the method its own
  scenes warn against. The task now asks for the 33 different words (any order); the check
  compares them as a set, and the goal panel shows them. New messages: "pis-u" became
  "pisu"; a lone "-" left as a word (with `"[.,]"`, where the old message spoke of an empty
  word that was not there); repeats; a number instead of words.
- **Messages for causes that were general before:** per 1000 words in exercise 50; a form
  of address left on the list and `unique()` in exercise 52; the pattern `^sądown`, which
  keeps the adjectives "sądowych" and "sądowej" (204), in exercise 53.
- **Engine: `regex()` and `fixed()`.** `regex(p, ignore_case = TRUE)`, the documented
  stringr way, was an unknown function; `fixed(p)` returned plain text, so `fixed(".")`
  matched any character. Both now mark the pattern, and every `str_*` function, including
  `str_split()`, reads the mark.

Checks: nine student variants in `test/lessons.mjs` must be accepted (1393/1393), three
new paired lines in `cases-stringr.txt` (50/50, also identical in real stringr in WSL).

## D157 — Exercise 54 shows the 2x2 table as a diagram, not as code

The author found the collocation scenes of exercise 54 noisy: from the 2x2 table on, the
stage explained the R used to build it, not the table. Scene 5 (R1, C1, N) said "c() joins
values into one vector", the code grew to eleven lines, and the five lines
`data.frame(sum(w & okno), ...)` existed only because the engine has no two-way `table()`.
The table itself was never drawn as a table.

- **Scenes 2-6 are one diagram in five steps**, a code-free picture like the
  machine-learning introduction (D115): `picture: { kind: 'window', step }` with steps
  `windows`, `cells`, `o11`, `margins`, `e11` (`src/ui/viz/window.js`). The twelve words
  are chips; in `windows` each window around "krs" has its colour (the first green, the
  second blue, "politycy" in both carries both). In `cells` the same chips fly into the four
  cells (FLIP animation from the line of the previous scene, skipped with reduced motion).
  `o11` lights the cell, `margins` tints row 1 and frames column 1 and writes R1, C1 and N
  on the margins, `e11` writes R1 · C1 / N next to O11.
- **Drawn from the data.** The diagram reads `tekst$slowo` and `tekst$okno` through the
  engine; a window is the flagged words at most two places from each "krs". The lessons
  test compares O11, R1, C1, N and E11 with what R computes on the same table; the picture
  sweep checks that every word is drawn once and that the cells hold what the data says.
  Both guards were mutation-checked (O11 shifted by one fails three checks).
- **Scene 7 is the bridge to R**: four lines, `R1 <- sum(w)`, `C1 <- sum(tekst$okno)`,
  `N <- nrow(tekst)`, `R1 * C1 / N`. `sum()` counts TRUE, so no table is built in R. The
  sandbox counts O11 for "neo" with `sum(w & tekst$okno)`. Scene 1 keeps the table `tekst`
  with the window frames (scene `show.ring`, which colours each window by its centre).
- **Left as is:** the task (E11 for "neo"), its messages and near-misses; exercise 55
  keeps its code on the real transcript, where the names are already known.

Checks: all suites (lessons 1393/1393, pictures 0 problems, bundle 0 problems, i18n
1269 keys); browser walk of scenes 1-7 on desktop and at 375 px, light and dark, no
console errors, no horizontal scroll.

## D158 — Exercise 55 compares O11 with E11 as bars; captions for sort(), str_split(), unlist()

A walk of lecture 7 for the noise D157 removed from exercise 54 (the stage explaining
the scaffolding) found it again in exercise 55 and two caption defects.

- **Exercise 55, scenes 2-5, are one picture in four steps** (`picture: { kind: 'ratio',
  step }`, `src/ui/viz/ratio.js`). The stage said "a part of the object changes" while the
  scenes were about observed against expected. Each neighbour of "krs" is a row with two
  bars on one scale, O11 solid and E11 hollow: `expected` (rows by O11; "w" has both bars
  almost equal, 45 against 34.8), `ratio` (the rows fly into the order of O11 / E11, FLIP;
  "powołana" 34.3, "neo" 33.3, "w" 1.3), `top` ("powołana" lit: 3 uses in the whole text,
  all at "krs"), `threshold` (a line at O11 = 10, the three rare words dimmed, "neo" lit).
  Scene 6 computes the ratios in R with two lines; scene 1 now creates `N` and `C1` on
  screen. The lessons test compares every drawn ratio and the winner with R (mutation:
  E11 halved fails); the picture sweep checks the row order of each step and the dimmed
  rows.
- **`sort()`** was drawn as a per-cell function because its result has the input's length
  ("sort() działa na każdej komórce osobno", exercise 52). It now has its own caption and
  picture: "sort() ustawia wartości od największej. Na początku stoi „na”: 3."
- **`str_split()` and `unlist()`** had the generic "takes arguments and returns a
  result" in the very scenes about them (exercise 51). Now: "str_split() tnie 4 teksty na
  kawałki, razem 41 kawałków. Wynik to lista, po jednym wektorze na tekst." and "unlist()
  skleja 4 elementy listy w jeden wektor: 41 komórek."
- **Exercise 51, scenes 5-7, name the changed words** (scene `show.changes = {from, to}`):
  "Zmienione słowa: „pis-u” → „pisu”, … Bez zmian: „pis-u”." instead of "rows with TRUE:
  11 of 41", which described the filter that hides unchanged rows.
- **Skill:** "draw the idea, not the scaffolding" and "columns of one table" added to
  `interactive-lecture` (PC copy; Mac issue i-sulzhi/claude-config#21).

Left for later: captions about the new column in the growing tables of exercises 47-48
("R wziął «tab» z pamięci" says nothing).

Checks: all suites (lessons 1393/1393, pictures 0 problems, bundle 0 problems, i18n
1285 keys); browser walk of exercise 55 on desktop and at 375 px, dark, no console errors.

## D159 — Session 8: dictionary sentiment with plWordNet-emo and lemmas

The author accepted the plan in `docs/lecture-8-sentiment-design.md` as recommended.

- **Lexicon: plWordNet-emo** (Słowosieć 4.0 emotive annotation, CLARIN-PL 11321/553,
  CC BY 4.0), reduced to one polarity per lemma: positive when positive annotations are at
  least twice the negative ones, negative the other way round (16 829 lemmas). The
  translated NRC list of syuzhet appears only as a warning: it counts "nie" as negative and
  "że" as positive.
- **Lemmas:** the lab 5 table ships with a `lemat` column made by udpipe (model
  `polish-pdb-ud-2.5`); udpipe is shown live on one speech. Matching by lemma counts 11.5% of
  the words, by form 3.6%.
- **Trainer:** four exercises 56-59 in a new module 14 (a join, form or lemma, the words
  behind a score, a translated list); 56 opens with a diagram of the join.
- **Session and lab:** the 90-minute layout of the plan, lab 5 as homework (`.Rmd` and
  `.html`).

Measured on 2026-11-30 in WSL R 4.5.2 (udpipe 0.8.16, syuzhet 1.0.7). A compiler
(`build-essential`) was installed in WSL to build udpipe.

## D160 — Exercise 56 "Słownik to złączenie": a lexicon is a join

The first exercise of lecture 8 (module 14, "Wydźwięk"), on one sentence from the coal
mining debate of 2023-12-20 (Jakub Rutnicki): "Ale wszyscy pamiętamy, szanowni państwo,
wasze haniebne działania przy użyciu gazu i pałek." Thirteen words with udpipe's lemmas,
and ten lemmas of plWordNet-emo with their real polarity (D159).

- **One idea:** a dictionary score is a join of words to a list; the words not on the list
  vanish. The list knows 4 words of 13 ("pamiętać" +, "szanowny" +, "haniebny" −,
  "pałka" −), and the four scores sum to 0, as if the hostile sentence were neutral.
- **Scenes:** the words, the lexicon, a code-free diagram of the join (new picture kind
  `lexicon`, `src/ui/viz/lexicon.js`: the chips fly from the sentence into "W słowniku" with
  their +1 or −1 and "Poza słownikiem, NA"), `inner_join()` (13 rows become 4, no message),
  the sum 0, `left_join()` (NA where the list says nothing).
- **Task:** the share of words the lexicon scored, 4 of 13, as a fraction or a percentage.
  Messages for the count, the share without a score, the share on `inner_join()` (always
  1), the sum of scores, and a typed number.
- **Engine and captions:** `semi_join()` got its glossary line; the join captions now end
  a long key list with "i jeszcze 6" instead of "…", which read "…." before the full stop.
- **Tests:** the lessons test compares the picture's known words and their sum with R's
  `inner_join()`; the picture sweep checks every word is drawn once and the NA bin; the
  contents test knows lecture 8 and module 14; the bundle's last lesson is `sent-join`.

Checks: all suites (lessons 1410/1410, pictures 0 problems, bundle 0 problems, 447 steps
walked, i18n 1295 keys); browser walk of the diagram and the join captions, no console errors.

## D161 — Exercise 57 "Forma czy lemat": join by the lemma, and check the lemmatiser

The second exercise of lecture 8. The lexicon lists base forms, the text has inflected forms.

- **Scenes:** the sentence of exercise 56 joined by the word as written finds none of its
  13 words; the rows whose form differs from the lemma, named in the caption (`show.changes`,
  "„pamiętamy” → „pamiętać” …"); joined by the lemma it finds 4; the whole sitting day,
  3.6% of the words by form against 11.5% by lemma (counts 1 455 and 4 683 of 40 899 from
  WSL, D159); and the price: udpipe's real mistakes "klimatyczne" → "klimatyczć", "zwykli"
  → "zwyc", "wydźwięku" → "wydźwięka", so "klimatyczny", which is in the lexicon, is lost.
- **Task:** how many words of a second real sentence ("Wysoka Izba zostaje postawiona w
  sytuacji zupełnego skandalu.") the lexicon scores by lemma: 3 ("wysoki" +, "postawić" +,
  "skandal" −), by form none. A count or the joined table itself is accepted. Messages for
  the join by form (0), `left_join()` (8 rows), the sum of scores (1) and a typed number.
  "wysoki" being positive prepares exercise 58 (forms of address).
- **Data:** lemmas are udpipe's, polarities plWordNet-emo's by the rule of D159
  (wysoki 9 positive of 19 annotations, postawić 7 positive and 1 negative of 40,
  klimatyczny 2 of 2).

Checks: all suites (lessons 1426/1426, bundle 454 steps, 0 problems); captions read for
every scene; browser check of the form/lemma table.

## D162 — Exercise 58 "Kto tu jest pozytywny?": the words behind a score

The third exercise of lecture 8. The lexicon takes the forms of address for praise.

- **Data:** two real speech openings from the KRS debate of 2023-12-20. Katarzyna Ueberhan:
  "Szanowny Panie Marszałku! Wysoka Izbo! 8 lat, 8 lat nierządów, 8 lat łamania prawa, 8 lat
  niesprawiedliwości." (scenes); Jan Warzecha: "Panie Marszałku! Wysoka Izbo! Totalni
  Przedstawiciele Władzy Koalicji i Chaosu!" (task). Lemmas are udpipe's (it lemmatises the
  vocative "panie" as "pani"), polarities plWordNet-emo's by the rule of D159.
- **Scenes:** the first opening scores +1; the positive rows are "szanowny", "panie" and
  "wysoka", a greeting; without the list `adres` it scores −2; on the whole day 520 of the
  3 252 positive hits are these three words, and the balance per 100 words falls from 4.5 to
  3.2 (WSL, scratchpad sent5.R).
- **Task:** the second opening without the forms of address: −1 ("władza" +, "totalny" −,
  "chaos" −). Messages for the sum with the greeting (+1), the sum of the greeting only (2),
  the first speech (−2) and a typed number.
- **Engine:** `round()` has its own caption ("round() zaokrągla każdą z 2 wartości do 1
  miejsca po przecinku, np. 4.45243 → 4.5"); scene 4 had shown the recycling of a length-one
  vector instead of the two balances.

Checks: all suites (lessons 1442/1442, bundle 460 steps, 0 problems, i18n 1297 keys);
captions read for every scene; browser check of scene 2.

## D163 — Exercise 59 "Lista z tłumacza": check a lexicon before trusting it

The fourth and last trainer exercise of lecture 8 as planned (D159).

- **Data:** the opening of Paweł Śliz's speech in the KRS debate of 2023-12-20, cut at the
  first comma of its third sentence ("Panie Marszałku! Wysoki Sejmie! Bardzo żałuję, że nie
  ma pana posła Kalety…"), with udpipe's lemmas; ten real rows of the Polish NRC list of
  syuzhet 1.0.7 (positive and negative); a slice of stopwords-iso, every word checked; the
  five most frequent NRC hits of the whole day.
- **Scenes:** the NRC list, translated by machine; the join, where "nie" is a minus, "że" a
  plus and "bardzo" a minus, and the stage notes that duplicated keys multiply rows (12
  become 9); "pan" and "wysoki" are on the list as both plus and minus; on the whole day
  "nie" is a minus 616 times and "że" a plus 547 times (2 213 of NRC's 8 005 hits are stop
  words).
- **Task:** which scored words are on the stop list (back to exercise 52): "bardzo", "że",
  "nie", "pan", in any order. Messages for every scored word, the stop words of the sentence
  (with "pani", which NRC does not score), the TRUE/FALSE answer, and words typed in (a
  check of its own: `typedIn()` sees only numbers).

Checks: all suites (lessons 1458/1458, bundle 466 steps, 0 problems); captions read for
every scene; browser check of the join.

## D164 — Lecture 8 checked against the problems found in lecture 7

The author asked to list the kinds of problems lecture 7 had in review (vague texts, a
demonstration more complex than one table, traps without a way out, numbers without a
source, jumps without an explanation, engine gaps, right answers refused, a stage explaining
the scaffolding, generic captions, unclear references) and to check lecture 8 the same way.
38 plausible student answers went through the task checks; every stage caption was read.
Fixed (items 1-8 of the review; 9-12 left for later):

- **Right answers in a table are accepted** (D156 helpers): a one-cell table from
  `summarise()` or `count()` in 56, 57 and 58, a one-column table from `distinct(lemat)` in
  59. In 57 a `count()` table had been told "this is the sum of scores".
- **Two wrong routes no longer pass.** In 58 `oceny$lemat != adres` compares word by word and
  recycles the shorter vector; it gave −1 by luck and now gets its own message ("Użyj
  `%in% adres`"). In 59 `intersect(nrc$lemat, stop)` ignored the sentence; the NRC slice and
  the stop list now hold two more real words outside the sentence, "nic" (−) and "zawsze"
  (+), both on stopwords-iso, so that route shows them and is told to search in `oceny`.
- **Messages for causes that were general:** both counts in one table (56), whole rows and
  forms instead of lemmas (59).
- **The whole-day numbers say where they come from** (57, 58, 59): a comment in the data
  names the pipeline, udpipe lemmas and `inner_join()` on the 133 speeches.
- **Definitions before use:** exercise 56 opens with what sentiment ("wydźwięk") is and that
  a lexicon is the simplest method; exercise 57 says what udpipe is.
- **The repairs are shown:** in 57 `anti_join()` lists the words without a pair, and a chip
  corrects the lemma "klimatyczć" by hand so "klimatyczny" is found; in 59 a chip drops the
  stop words, and the note names the two ways out.
- **No meaningless total:** the stage of 59 scene 4 said "razem 2145", which counts "pan"
  twice; `show.noSum` makes the caption name only the largest value.

Not fixed: negation "nie" has no exercise yet (question for the author), taps in 56-59,
`subset()` missing from the engine, the "panie" → "pani" lemma explained only in a chip.

## D165 — Lecture 8: negation, taps, `subset()`, the "panie" lemma (review items 9-12)

The rest of the review of D164.

- **Negation has a scene** (exercise 58, scene 5): Sebastian Kaleta's sentence from the KRS
  debate, "Pan minister Bodnar chce anarchii w polskich sądach, a nie praworządności." The
  lexicon counts "praworządność" as a plus; a column `przed`, made in base R with
  `c(NA, przeczenie$lemat[-n])`, shows "nie" right before it. The note says to look at what
  stands before a word. ("praworządność" is positive in plWordNet-emo; the engine has no
  `lag()`, so the previous word is built from base R.)
- **Taps:** every code scene of 56-59 that has a next thing to click now pulses it (13 taps
  in place of one).
- **`subset()` in the engine** (`dplyr.js`, next to `filter()`): base R's behaviour, rows
  where the condition is NA are dropped, row numbers kept, `select` by names, `c(a, b)` and
  `-a`, and vectors. Five new oracle cases match real R (eval 335/335). The student answer
  `sum(subset(oceny, !lemat %in% adres)$wydzwiek)` in 58, refused before, now passes.
- **"panie" → "pani":** the sandbox of 58 asks what lemma "panie" got, next to the chip that
  shows it.

Checks: all suites (lessons 1465/1465, eval 335/335, bundle 467 steps, 0 problems); the
negation scene and its tap checked in the browser.

## D166 — Lecture 8 gets a cleaning part and an analysis part on plots

The author found lecture 8 incomplete: it skipped the cleaning step with its decisions, and
the analysis with plots. The LADAL tutorial "Sentiment Analysis in R" (Schweinberger, 2026)
was read as a model: cleaning with stated decisions, then an emotion profile, top emotive
words, polarity per text, change along the text and a context-aware score. The plan
(`docs/lecture-8-sentiment-design.md`, sections 5a and 5b) takes from it:

- **Cleaning decisions with their effect**, measured on the sitting day: balance per 100
  words for Budżet, Energia, KRS goes from 1.03, 1.20, 1.16 (word form) to 4.45, 3.96, 4.57
  (lemma), 6.61, 6.15, 6.88 (stop words removed), 6.55, 6.07, 6.52 ("nie" kept and turning
  the sign) and 5.89, 4.99, 5.55 (forms of address removed). Removing stop words changes the
  denominator; the emotion labels of plWordNet-emo need merging into Plutchik's eight.
- **Plots** the trainer's ggplot can already draw: the words behind the score (`coord_flip`,
  `facet_wrap`), debates before and after cleaning (`position_dodge`), speech after speech in
  the KRS debate (55 of 61 speeches positive after every step), and in the lab the emotion
  profile per debate.
- **Three more trainer exercises proposed, 60-62**: "Decyzje przed liczeniem", "Słowa za
  wynikiem na wykresie", "Debaty i mowy na wykresie"; lab 5 and the session layout updated.
  `sentimentr`, LADAL's context-aware tool, is English only and gets one slide; Polish uses the
  hand rule "nie turns the sign".

Measured in WSL (scratchpad viz8.R, clean8.R). Nothing built yet.

## D167 — Exercise 60 "Decyzje przed liczeniem": each cleaning decision is a column

The first exercise of the cleaning part of lecture 8 (D166, plan section 5a).

- **Scenes:** a real fragment of Marcin Horała's speech in the KRS debate ("Szanowni Państwo!
  Nie chodzi o to, czy ktoś lubi TVP, czy nie lubi."), scored +4 by the lexicon. Three
  decisions follow as new columns of one table: `stop` (the stop list, with "nie" taken off
  it), `adres` (forms of address), and `ocena`, the score turned over after "nie" from the
  column `przed`. The score goes 4 → 0: "ktoś" (a stop word) had a plus, "szanowni" is a
  greeting, "nie lubi" is a minus. The last scene is the whole-day table of D166.
- **Task:** the same decisions on Tomasz Zimoch's fragment ("Nic dla was nie znaczą
  orzeczenia. Tak, pani poseł, niech pani posłucha."): −1. Messages for no negation (+1),
  stop words kept (−2), a sum without `na.rm` (NA), a typed number, and the order of
  decisions: removing the stop words before making `przed` drops "nie", so the negation is
  never applied (+1) — the student walk found this route.
- **Engine:** `lag()` and `lead()` (dplyr), six oracle pairs including a grouped one
  (dplyr 171/171); `show.col` works on any expression giving a table (`print(tab)`), not only
  a bare name; glossary lines for `ifelse()`, `lag()`, `lead()` and `print()`.

Checks: all suites (lessons 1482/1482, bundle 475 steps, 0 problems); seven student routes
(base R, dplyr with `lag()`, `subset()`); captions read; browser check of the decision table.

## D168 — Exercise 61 "Słowa za wynikiem na wykresie"; negative bars in the engine

The first exercise of the analysis part of lecture 8 (D166, plan section 5b), after LADAL's
"top emotive words" and the contribution plot of Text Mining with R, chapter 2.

- **Data:** the top 8 lemmas by |hits × score| in the budget and KRS debates of the sitting
  day, real counts (udpipe lemmas, plWordNet-emo; WSL, scratchpad wklad61.R).
- **Scenes:** the table; the budget words as bars, alphabetical and unreadable; `coord_flip()`;
  `reorder(lemat, wklad)` (the caption names the order); `fill = znak` (the caption of
  `aes()` names the mapping). On top stand "złoty" (the currency) and "rozwiązanie", then
  "pani" and "wysoki"; the minuses are "wyrok" and the conjunction "aby".
- **Task:** the KRS debate without the forms of address: "władza" on top, "wyrok" the only
  minus. The goal comparison ignores decorations, but the flip is required. Messages for the
  forms of address left in, the wrong debate, no flip, no fill, `fill = wklad > 0` (a TRUE/FALSE
  legend), `reorder(lemat, -wklad)` and alphabetical order. Seven student routes walked,
  including a dplyr pipe and `subset()`.
- **Facets:** the engine's facets share one category axis, so each debate is drawn alone;
  `facet_wrap(~ debata, scales = "free_y")` goes to lab 5 in RStudio.
- **Engine: negative bars.** `geom_col()` drew a negative value from 0 down to itself but kept
  the axis at zero, so the bar left the picture. Now a bar spans its value and zero, and in a
  stack the negatives stack downward from zero on their own, as ggplot2 3.5 does (checked in
  WSL); four oracle cases (ggplot 100/100).

Checks: all suites (lessons 1501/1501, plots 261/261, bundle 482 steps, 0 problems); captions
read; browser check of the plot with negative bars.

## D169 — The lecture 8 plan takes five points from Text Mining with R, chapter 2

After LADAL (D166) the author asked what to take from Silge and Robinson's chapter on
sentiment. Added to the plan as section 5c: "miss" in Austen as the parallel of "pani" and an
own stop list as the fix; two lexicons on one text (plWordNet-emo against the translated NRC
agree per debate but correlate only 0.41 over 125 speeches, same sign in 107); the
`count() |> pivot_wider() |> positive - negative` pattern for exercise 62 and lab 5; the most
negative speech as a ratio; word clouds as a lab option. Lab 5 grows to ten points. Measured
in WSL (scratchpad cmp2.R).

## D170 — Exercise 62 "Debaty i mowy na wykresie": the method on a plot

The last planned trainer exercise of lecture 8 (D166, plan section 5b; the pattern of D169).

- **Scenes:** the balance of three debates before and after the cleaning decisions as
  dodged bars (the decisions change the level and the order: KRS leads before them, the budget
  after); the first 20 speeches of the KRS debate as plus and minus counts in long form;
  `pivot_wider()` into one row per speech; the balance per 100 words with `mutate()`; the
  speeches as bars, 19 of 20 positive although the debate was sharp (55 of all 61); the
  lowest speech, number 7 (−0.7), to be read.
- **Task:** which speech has the highest balance: number 20 (19.7), a short one of 117 words.
  A number or the one picked row is accepted; seven routes walked (base R, `slice_max()`,
  `filter() |> pull()`, `arrange() |> head()`, `summarise()`). Messages for the speech with
  the most plus hits (number 3, a long one), the lowest balance, the balance instead of the
  number, a typed number. The note: in a short speech each word weighs more.
- **Data:** real counts after every decision of exercise 60 (WSL, scratchpad sp62.R); debate
  balances from D166.
- **Plot table:** the value table under a bar plot showed a bar's height, so −0.7 read as 0.7;
  it now shows the value with its sign.

Checks: all suites (lessons 1517/1517, plots 264/264, bundle 490 steps, 0 problems); captions
read; browser check of the speech plot and its table.

## D171 — Lecture 8 read as a student: numbers, terms and captions made consistent

The author asked for a student walk of exercises 56-62 as one lecture. Fixed:

- **Numbers that seemed to contradict each other.** Removing the forms of address lowers the
  balance (58), yet all decisions raise it (60, 62): the stop list shrinks the denominator.
  Exercise 60's last scene and exercise 62's first now say so.
- **Exercise 62's debate plot:** the steps are "lemat" and "decyzje" (the lemma is already a
  decision in 60), ordered by factor levels; alphabetically "po" had stood before "przed".
- **Terms before use:** "lemat" is defined in exercise 56 where it first appears; "bilans" in
  exercise 58 ("plusy minus minusy na 100 słów").
- **`if_else()`** (taught in lecture 3) replaces `ifelse()` in exercise 60; a chip shows
  `lag(tab$lemat)` as the dplyr way to the previous word.
- **One `adres` list** in 58, 60 and 61: pani, pan, wysoki, szanowny, poseł (answers unchanged).
- **Engine captions:** a join that both multiplies and drops rows no longer says "Było 12, jest
  9" twice; a table shown by its name says what it holds ("Tabela «slowa»: 13 wierszy,
  kolumny slowo, lemat.") instead of "R took it from memory", in every lesson.

Left as is: in 62 `which.max(szer$bilans)` passes because the speech number equals the row
number in this data. Checks: all suites (lessons 1517/1517, bundle 490 steps, 0 problems).

## D172 — Lecture 8: polarity by word sense, and a real sample of the lexicon

Read as an expert, lecture 8 had one error of method. plWordNet-emo annotates word senses, and
most senses of many lemmas are neutral; the rule of D159 (positive when the positive
annotations are at least twice the negative ones) looked only at the polar annotations. So
"wysoki" (9 positive of 19), "złoty" (the currency), "władza", "postawić" and "pamiętać" (5 of
13) counted as positive words. The column `jednostka_nacechowana` turned out to be inverted
("Tak" rows never carry a polarity), which is a lesson in reading a lexicon's documentation.

New rule: a lemma gets a sign only when its polar annotations are at least half of all its
annotations and one sign is at least twice the other. The lexicon has 14 294 lemmas (4 402
positive, 9 892 negative); by lemma it finds 6.7% of the 40 899 tokens, by form 2.6%.
Everything was recomputed in WSL (scratchpad recalc.R, ~/sent8/lex2.rds):

- **56:** the lexicon on screen is a real sample, as the author asked: the three polar lemmas
  of the sentence and seven rows drawn at random (set.seed(56)) from the 14 294. The odd
  rare words and the run of minuses show what the list is. The sentence: 3 words of 13, sum −1.
- **57:** 2.6% against 6.7%; the second sentence scores one word, "skandal".
- **58:** the first opening scores 0, without the address −2; the task opening is now Mateusz
  Bochenek's ("Panie Ministrze stojący na czele przywracania podstawowych zasad"), 3 with the
  address and 1 without. Whole day: 340 of 1 817 positive hits are address, the balance
  falls from 2.1 to 1.3.
- **60:** the task fragment is Sebastian Kaleta's "a nie praworządności" (−1 after the
  decisions); the stop-word near miss no longer differs from the answer and was removed. The
  decision steps: 0.69-0.95 by form, about 2.1 by lemma, 2.82 without stop words, 2.75 /
  2.31 / 2.37 at the end.
- **61:** the top word of the budget debate is "rozwiązanie", then "pani"; KRS without the
  address is led by the pronoun "swój".
- **62:** 15 of the first 20 KRS speeches are positive (48 of 61); the highest is still
  speech 20, the lowest speech 7.
- Plan document numbers updated (sections 2, 3, 5a, 5c); against NRC r = 0.49, the sign
  agrees in 100 of 125 speeches.
- **Engine:** a logical row mask longer than the table (`oceny[oceny$lemat != adres, ]` with 3
  rows and a 5-word `adres`) now selects NA rows named "NA", "NA.1", as in R; before, it gave
  broken rows and a sum of NaN. Three oracle cases added (eval 338/338).

## D173 — Lecture 8 opens with lemmatisation in R

The author: lecture 8 spoke of lemmas from its first exercise but never showed how a raw
text becomes lemmas in R, and that is an important cleaning step. New first exercise of the
lecture, "Od tekstu do lematów" (now 56; the sentiment exercises move to 57-63):

- `tekst` is one string; `udpipe(tekst, "polish-pdb")` gives a table, one row per token, 17
  columns. Three decisions follow, each one line of R: keep `token`, `lemma`, `upos`; drop
  the rows with `upos == "PUNCT"`; lower the letters with `str_to_lower()`. The result is the
  table `slowa` of the next exercise, so the lecture's data now has a visible origin.
- The task lemmatises Sebastian Kaleta's sentence ("Pan minister Bodnar chce anarchii w
  polskich sądach, a nie praworządności."); udpipe keeps the capital of "Bodnar", so the
  lowering step is needed, not decoration. Diagnosed: punctuation kept, capitals kept,
  tokens instead of lemmas, the first sentence instead of the second.
- **Engine:** `udpipe()` cannot carry the model (16 MB), so it answers from the real output
  that udpipe 0.8.16 with polish-pdb-ud-2.5-191206 gave in R for the three sentences the
  lessons use, all 17 columns with their types (src/core/builtins/udpipe-data.js, scratchpad
  lem2.R). Any other text gets a plain message that the full model runs in RStudio. In
  RStudio the same call downloads the model on first use. Listed under the udpipe package,
  so the exercise header says `library(udpipe)`.
- **Wide tables:** in a table of more than 8 columns a long text cell is cut to one line with
  an ellipsis, the full text in its tooltip. Without it the column-picking picture of scene 3
  drew udpipe's `sentence` column (the whole sentence in every row) 2 400 px tall; now 350 px.
  Narrow tables, such as the speeches of lecture 7, still wrap their text.

## D174 — Lecture 8 read as a student after D172-D173

A second student walk of exercises 56-63, with the lessons of D171 (terms before use,
numbers that look contradictory) and of D173 (the lemmatisation step now comes first).

- **56:** "wydźwięk" was used before 57 defines it; scene 1 now speaks of lexicons in
  general. Scene 4 says that "Ale" changes only its capital letter, as the table shows; scene 6
  says "polskie nazwy kolumn".
- **57:** scene 2 says which rows of the lexicon are from the sentence (3) and which random
  (7); the comment on `slowa` says it is the output of udpipe from the previous exercise.
- **58:** no longer repeats 56: the example is "haniebny", not "haniebne", and scene 3 points
  back to `udpipe()` instead of introducing it.
- **61:** the decision steps show 2.82 for all three debates without stop words; a real
  coincidence (2.822, 2.819, 2.820, checked in WSL, scratchpad check282.R), now said in the
  data comment. The task opens with "To zdanie już znasz": Kaleta's sentence is lemmatised in
  56, fails on negation in 59 and is fixed in 61.
- **62:** the words are the largest contributions (hits × score), not the most frequent.
- **63:** scene 1 no longer ranks the debates on a 0.03 difference (KRS 2.13, budget 2.10 by
  lemma); it says they differ little.

## D175 — Lecture 8 read by an expert: the hidden steps of the pipeline

The lessons were read against the real whole-day pipeline in R (WSL, scratchpad audit8.R,
audit8b.R, recalc3.R), looking for steps shown as obvious that need more work in R or that the
numbers were computed differently from what the screen shows.

- **56, contracted words:** udpipe returns a row for the whole word ("mieliście", NA lemma and
  upos) and rows for its parts ("mieli", "ście"). In base R `ann[ann$upos != "PUNCT", ]` turns
  that row into a row of NAs (426 on the day); the pipeline used `filter()`, which drops it
  silently. A new scene shows the NA row on a real sentence of the KRS debate (Krzysztof
  Paszyk), added to the udpipe table; the filter is now `!is.na(upos) & upos != "PUNCT"`.
  The note says that many speeches go to `udpipe()` at once and `doc_id` tells them apart.
  The row-picking picture now says so too: a logical index with NA gives rows of NAs
  (`fx.index.rowsNA`, a trap tone).
- **57, the lexicon:** it is built from annotations of senses by the rule of D172, not taken
  ready; the comment says so. 2 069 of the 14 294 signed lemmas are multi-word and never match
  one token; the lessons now give 12 225.
- **59, 61, 62, forms of address:** the lessons had five, the pipeline nine; now ten, the same
  in both, with "izbo" (udpipe's lemma of the vocative "Izbo", 96 times against 26 "izba").
- **61, stop list:** stopwords-iso mixes lemmas and forms ("jest", "które"); a word is a stop
  word when its lemma or its form is on it. The slice gains "jest".
- **61, "nie":** it turned 16 words and stayed in the count as 616 words, which lowered the
  balance it was meant to correct. It now leaves the count after turning the next word. The
  note says the rule sees one word back ("nie jest dobry" escapes; 35 such hits). New steps:
  2.87 / 2.83 / 2.88 without stop words, 2.90 / 2.93 / 2.83 with "nie", 2.86 / 2.39 / 2.49
  without the forms of address; the 2.82 coincidence of D174 is gone.
- **62:** the contributions are counted before the decisions, and the lesson now says so:
  "aby" and "pani" are on the stop list.
- **63:** `pivot_wider()` gets `values_fill = 0`; three of the 61 KRS speeches have no minus,
  and `count()` gives them no row. Speech counts recomputed: still 15 of 20 positive, 48 of 61,
  lowest number 7, highest number 20 (113 words, 14.2).
- **Words per 100:** the denominators are udpipe tokens without punctuation, numbers included;
  the data comments say so.

Checked and correct: no chair's remarks among the 133 speeches, the KRS speeches are
consecutive, and the negation never crosses a comma or a sentence.

## D176 — Lecture 8 read as a student, an expert and a lecturer

The whole lecture walked in order (scratchpad walk8.mjs), the two extreme speeches of
exercise 63 read in full in WSL (read720.R, unk20.R).

- **63, the main finding:** speech 20, the highest score, is one of the sharpest attacks of
  the day; the lexicon has no "kolesiostwo", "nepotyzm" or "czekista", and "niezawisłość"
  gives five pluses. The success message blamed the length of the speech; it now names the
  topic words. Scene 6 shows the words behind speech 7 (`slowa7`: "wyrok" 12 times,
  "nieważny" 8 times, real counts). The note now closes the lecture: a lexicon is a join and
  decisions, checked by reading the extreme speeches.
- **63:** a sandbox chip drops one row of `glosy` and pivots without `values_fill`, so the NA
  that scene 3 talks about can be seen.
- **56:** scene 1 opens with the question of the lecture (what tone do the speeches have).
- **57:** scene 2 and the data comment say what plWordNet is.
- **58:** scene 1 explains `by = c("slowo" = "lemat")`, first used here.
- **59:** a new scene explains `c(NA, lemat[-n])`, the shift that the negation relies on.
- **61:** scene 4 says why `%in% "nie"` and not `== "nie"` (the first `przed` is NA); scene 6
  says why the balance after the decisions is about 2.5 here and 1.3 in 59 (the stop list
  shrinks the denominator).
- **Design doc:** the 90-minute plan rewritten to run from the trainer, with the material for
  the validation block.

## D177 — Lecture 8 answers the questions the trainer leaves

The author asked for the questions a student meets by clicking through 56-63, and then for
all of them to be answered. Fourteen questions, each recomputed in WSL (scratchpad q14b.R,
q14c.R, q14d.R, q64.R, q64b.R); the table is in the design doc, section 7a.

- **New exercise 64, "Czy wynik mówi prawdę?"** (`sent-check`), the last of lecture 8. Seven
  scenes, each one check a student can run in R: frequency of hits (1 404 plus, 806 minus,
  though the lexicon is two-thirds minuses), senses ("rozwiązanie" plus in 3 senses of 6),
  length (short speeches from -7.4 to 14.2), speakers (61 speeches, 46 people, two Bodnars),
  a second lexicon (NRC, r = 0.57), the topic words (speech 7 from -3.1 to 1.8 without them).
  The task counts the speeches positive in both lexicons, 46; since 46 is also the number of
  speakers and of positive speeches without the topic words, the check wants both columns
  in the code. The note sends the student to a hand-coded sample (lab 5).
- **61:** scene 7 shows that the ranking of the debates moves along the decisions (Energia
  first after the negation, last at the end). The header records the two-word negation
  window (45 turned words instead of 16, KRS 2.29) and the order effect of the forms of
  address (0.77 on the lemma step, 0.33 after the stop list). "ktoś" has 3 positive senses
  of 5, not 3 of 3.
- **59, 58:** headers record that only 216 of 641 "pan"/"pani" are vocative (dropping the
  rest is harmless, no tone either way) and that verbal nouns get the verb's lemma.
- **Design doc:** section 7a, the fourteen questions with answers and where each is shown;
  the 90-minute plan gives 20 minutes to validation (63 scene 6 and 64).
## D178 — Lecture 9 planned: topic modelling as a hybrid

The author asked for the next syllabus topic, 12, topic modelling, as a hybrid like lecture
6 (D109): in the lecture, what happens inside the model and the preparation of the text
(stop words, collocations, n-grams); at home, the student's own model on the whole corpus.
Plan: `docs/lecture-9-topics-design.md`. topicmodels 0.2.17 was built in WSL (after
`libgsl-dev`) and LDA run on the 133 speeches of 2023-12-20 (scratchpad lda1-3.R).

- **What the corpus shows:** without stop words the topics are grammar; with stopwords-iso
  alone a politeness topic takes 21 of 31 coal speeches; on lemmas a topic of speaking
  verbs takes 27 KRS speeches; nouns and adjectives give the agenda (k = 3: budget 25 of
  27, KRS 52 of 61, coal 30 of 31). Perplexity falls at every k from 2 to 8; the two budget
  debates always share a topic; seed 7 renumbers and resplits the topics.
- **Site, exercises 65-72, module 15 "Tematy":** an introduction; the document-term matrix
  with `pivot_wider()`; the corpus' stop list by document frequency; parts of speech;
  n-grams with `lead()` and lecture 7's O/E; one Gibbs step by hand on real fragments with
  `set.seed()` and `runif()`; reading beta and gamma against the agenda; k and seed. Model
  results are stored real output, as `udpipe()` is (D173); no sampler in the browser.
- **Lab 6, at home only:** topicmodels with tidytext on `sejm_mowy.csv`, the student's own
  preparation, topics named and checked against `punkt`, k = 3/4/6 and two seeds.
- **Decisions of the author:** one day, 133 speeches; lab at home; real fragments for the
  Gibbs step; topicmodels only, no stm; only `pivot_wider()` on the site; eight exercises.

Nothing is built; nothing changes for students.

## D179 — Lecture 9 begins: exercise 65 and the topics picture

First piece of the plan in D178 (`docs/lecture-9-topics-design.md`, section 11).

- **Engine:** `LDA`, `CTM`, `cast_dtm`, `DocumentTermMatrix`, `perplexity`, `posterior`,
  `terms`, `topics` and `tidy` answer with one message, `unsup.topicmodels`: the model is
  trained in RStudio in lab 6, and the site counts what it does inside.
- **New picture kind `topics`** (`src/ui/viz/topics.js`), steps docs, words, topics, mix,
  terms: the sentences as the model gets them, each word coloured by its topic, the word
  lists of each topic, and each sentence as a bar of its topic shares, gamma =
  (n + alpha) / (length + k·alpha). Segment text uses `--accent-ink`, so it stays readable
  on the light dark-mode colours.
- **Exercise 65 "Czym jest model tematów?"** (module 15 "Tematy", lecture 9): six real
  sentences, three from the KRS debate and three from the coal debate, k = 2, topics from
  LDA (Gibbs, alpha = 1, seed 2026) stored as the column `temat`. Task: words in topic 1
  (14 of 24).
- **Tests:** the picture's topic counts and gammas are checked against R; the lecture order
  now ends with lecture 9; Polish plurals in the captions use `{n|one|few|many}`.

Students see a new exercise 65 at the end of the list.

## D180 — Exercise 66: the table of documents by words

Second exercise of lecture 9 (plan: `docs/lecture-9-topics-design.md`, section 4, item 66).

- **Exercise 66 "Tabela dokument × słowo"** (`topic-dtm`): `count(zdania, zdanie, lemat)`,
  then `pivot_wider(names_from = lemat, values_from = n, values_fill = 0)`; the long table
  holds only the non-zero cells (23 of 114); 80% of the cells are zeros; without
  `values_fill = 0` the share is NA; 16 of 19 lemmas occur in one sentence only; the whole
  day of 133 speeches is 97.5% zeros. Task: the share of zeros, 91 / 114. `cast_dtm()` is
  named in the note, not run (D178, decision 4).
- **Changed from the plan:** the six sentences of 65 instead of six whole speeches, so the
  table fits on the screen (6 × 19 instead of hundreds of columns).
- **Engine:** R compares a whole data frame (`dtm == 0`) and runs `is.na()` on one into a
  logical matrix. The engine has no matrices; it used to refuse the comparison with a bare
  "list" message and to answer `is.na(df)` with one FALSE per column, which is wrong. Both
  now raise a message pointing to `unlist()` (`err.cmpFrame`, `err.naFrame`), which gives
  the same cells as one vector and the same mean as R.

Students see a new exercise 66 at the end of the list.

## D181 — Exercise 54 rebuilt on "Trybunał Konstytucyjny"

The author reported that students saw no sense in the hand example of exercise 54, "w" next
to "krs", and asked to open with real collocations and to count on a pair that means
something.

- **Scene 1, new:** real collocations of the transcript of 2023-12-20 with how often each
  pair occurs, all forms, lower case (WSL R, scratchpad pairs54.R): "trybunał
  konstytucyjny" 60, "krajowa rada sądownictwa" 109, "wymiar sprawiedliwości" 43, "neo-krs"
  33, "media publiczne" 26, "węgiel kamienny" 12. A new step `examples` of the window
  picture draws them as chip pairs.
- **The hand table:** four real sentences of that day (N = 33), a window of two words
  either side of "trybunał" within the sentence (C1 = 9). "konstytucyjny": R1 3, O11 3,
  E11 0.82, a collocation. The task asks E11 for "krs" (R1 2, O11 0, E11 0.55), a word of the
  debate that does not stand next to "trybunał". The old scene of the windows as a line is
  dropped; the rings on the table show them.
- **Why E11 is R1 · C1 / N** is now said: the windows are 9 of 33 words, so a word placed
  at random lands there in 9 cases of 33. The English names (observed, expected) are plain
  text; the old `*observed*` showed its asterisks.
- "w" as the frequent word that is not a collocation stays in exercise 55.

Students see the new version of exercise 54.
## D182 — Exercise 56: collocations from quanteda, with window and parameters

The author asked for an exercise that counts collocations "out of the box" with a package
and lets students set the window and the other parameters. It is placed after exercise 55
in lecture 7; every later exercise moves up by one (lecture 9 now starts at 66).

- **Package:** quanteda with quanteda.textstats. The recipe: `tokens()` without punctuation,
  lower case, `tokens_keep(..., window = k)` around "krs" with "krs" itself removed, the rest
  of the text as reference, `rbind(dfm(w_oknie), dfm(poza))`, then `textstat_keyness()` with
  the first 133 documents as target. `c()` of two tokens objects fails in quanteda on
  duplicated document names, hence `rbind()` of the two dfm.
- **Stubs with stored output:** the transcript is not published, so `mowy$tekst` on the page
  holds labels ("mowa 1" ... "mowa 133") and `tokens()` refuses anything else. The page
  stores the first 60 rows of the real result for 18 settings: `split_hyphens` TRUE/FALSE ×
  window 2/5/10 × measure "lr"/"chi2"/"pmi" (`src/core/builtins/quanteda-data.js`, made in
  WSL R from scratchpad q56b.R). Any other recipe gets a message saying what the page can
  do and that the full run belongs in RStudio, as with udpipe (D173).
- **What the scenes show:** at window 5 "neo" tops G2 (218.7), followed by "u" and "ie", the
  endings of "KRS-u" and "KRS-ie"; with `split_hyphens = FALSE` "neo-krs" stays one word and
  "wyboru" is on top; window 10 lifts the topic of the debate ("sędziów", "sądu",
  "konstytucji"); "pmi" puts words seen 3 times or once on top. The task: window 10, how
  often "sędziów" stands in the windows (20).
- **Install on Linux:** quanteda needs proxyC, which needs a recent RcppArmadillo, which
  needs `liblapack-dev libblas-dev gfortran`. Lab machines need quanteda and
  quanteda.textstats too.

Students see a new exercise 56; the exercises after it are renumbered.

## D183 — Exercise 68: the corpus' own stop list

Exercise 67 of the lecture 9 plan, 68 on the site since D182 ("Stop lista korpusu", id
`topic-stop`). Numbers from WSL R on the 133 speeches of 2023-12-20 with udpipe's lemmas
(scratchpad sl68.R).

- **The problem shown first:** after stopwords-iso the forms found in most speeches are the
  politeness of the chamber, "panie" 112, "marszałku" 105, "dziękuję" 98, "izbo" and
  "wysoka" 90 of 133, and the model makes a topic of them (variant B, 21 of 31 coal
  speeches).
- **Document frequency, not count:** on the six sentences of exercises 66-67, "sędzia" and
  "polski" both occur 3 times, but "sędzia" twice in sentence 1; `distinct(zdania, zdanie,
  lemat) |> count(lemat)` gives 2 and 3. The task asks for the words in at least half of
  the sentences ("polski"); `count()` without `distinct()` adds "sędzia" and is diagnosed.
- **The whole day:** `dzien` holds the 30 lemmas (after stopwords-iso and the forms of
  address) with the most speeches, with speeches and occurrences. 6 are in more than half
  of the speeches; by occurrences "sędzia" and "sąd" are in the top six, so a list by count
  would cut the KRS topic; at a 30% threshold the list has 27 lemmas, "sędzia" and "sąd"
  among them. The threshold is a decision.
- The plan's figures for the speeches ("polski" 78, "państwo" and "prawo" 76, "ustawa" 68)
  hold on lemmas of all parts of speech; with nouns and adjectives only "polski" is 76.

Students see a new exercise 68 at the end of the list.

## D184 — Exercise 69: parts of speech as a filter

Exercise 68 of the lecture 9 plan, 69 on the site ("Części mowy", id `topic-pos`). Figures
from WSL R on the 133 speeches of 2023-12-20 after stopwords-iso, the forms of address and
numbers (scratchpad pos69.R).

- **The problem shown first:** variant C's topic of speaking ("chcieć mówić powiedzieć
  prawo czas mieć dziękować", 27 of the 61 KRS speeches).
- **The filter:** udpipe's `upos` on Sebastian Kaleta's sentence of the KRS debate, the one
  whose real udpipe output the page already stores. `ann$upos %in% c("NOUN", "ADJ")` keeps
  6 of 13 rows; "chce" goes.
- **The silent trap:** the same filter drops "Bodnar" (PROPN), the man the sentence is
  about. On the whole day the proper nouns are "polska" 124, "krs" 87, "polak" 62, "pis"
  54, "neo-krs" 27, "tvp" 25. The task asks how many words remain with NOUN, ADJ and PROPN
  (7); 6 is diagnosed as the missing PROPN.
- **The whole day:** 21 856 words after the stop list: NOUN 10 862, ADJ 4 097, VERB 4 089,
  PROPN 1 012, ADV 798, the rest 998. The three parts of speech keep 15 971 (3 091 lemmas).
- **A correction to the plan:** variant D, and the 3 091 lemmas of exercise 67, already
  include PROPN (scratchpad lda2.R, dtm66b.R); the plan's text said "nouns and adjectives".
  Lab 6 keeps NOUN, ADJ and PROPN.

Students see a new exercise 69 at the end of the list.

## D185 — Exercise 70: pairs of words, n-grams

Exercise 69 of the lecture 9 plan, 70 on the site ("Pary słów: n-gramy", id
`topic-ngrams`). Figures from WSL R on all 40 899 lemmas of 2023-12-20 without punctuation,
pairs within a sentence (scratchpad ng70.R).

- **Data:** three real sentences as udpipe's lemmas (speeches 59, 84 and 83): "Konstytucyjna
  Krajowa Rada Sądownictwa to serce wymiaru sprawiedliwości.", "To jest dramat.",
  "Krajowa Rada Sądownictwa funkcjonowała." 15 words.
- **Scenes:** `lead()` puts the next word next to each word, and "sprawiedliwość" gets "to"
  of the next sentence; `group_by(zdanie)` closes each sentence (NA instead); `paste()` and
  `count()` give 12 pairs, the three-word name as two pairs ("krajowy rada", "rada
  sądownictwo", 2 each); the day's most frequent pairs are "to być" 151 and "nie być" 121;
  O/E = O / (n1 · n2 / N) as in lecture 7: 4.2 and 5.0 against "krajowy rada" 260 and
  "trybunał konstytucyjny" 264.
- **The trap of order, counted as the plan asked:** with the stop words removed before the
  pairs are made, 8 603 of 20 802 pairs (41%) join words that never stand side by side
  ("szanowny marszałek" 41, "prawo sprawiedliwość" 32). Without sentence groups 2 663 of
  the 40 766 pairs within a speech cross a sentence end ("marszałek wysoki" 69).
- **Task:** O/E of "węgiel kamienny" from the table `wegiel` (O 13, n1 38, n2 13, N 40 899):
  1 076. E alone, E / O and O / (n1 · n2) without N are diagnosed.

Students see a new exercise 70 at the end of the list.

## D186 — Exercise 71: one Gibbs step by hand

Exercise 70 of the lecture 9 plan, 71 on the site ("Jeden krok w środku modelu", id
`topic-gibbs`). Figures from R 4.6.2 (scratchpad g71.R).

- **Data:** the six sentences of exercises 66-67 with the topic topicmodels gave each word
  (alpha 1, delta 0.1, seed 2026), V = 19 words.
- **The step:** "rada" of sentence 3, which the model put in the coal topic, is taken out
  (`zdania[-12, ]`). Its sentence has 0 words in topic 1 and 2 in topic 2; the word occurs
  nowhere else; the topics hold 13 and 10 words. The weight (words of the sentence in the
  topic + alpha) × (uses of the word + beta) / (words in the topic + V · beta) gives
  p = 0.21 / 0.79; `set.seed(2026); runif(1)` is 0.699, the engine's generator matches R's,
  so "rada" moves to topic 2.
- **The silent trap, alpha:** with 0, p[1] is exactly 0, a sentence without words in a
  topic can never get one; with topicmodels' default for Gibbs, 50 / k = 25, the sentence
  barely matters (0.43 / 0.57).
- **Task:** the same step for "mandat" of sentence 1: p[1] = 0.285. Alpha left out (0.210),
  the word left in its own counts (0.861), the weight instead of the probability and p[2]
  are diagnosed.
- The plan's last scene, the step repeated 1 000 times for every word, is left to the note;
  the stored result is the `temat` column the exercise starts from.

Students see a new exercise 71 at the end of the list.

## D187 — Exercise 72: what the model returns, beta and gamma

Exercise 71 of the lecture 9 plan, 72 on the site ("Co model oddaje: beta i gamma", id
`topic-result`). The stored real result of the lab's model, variant D (133 speeches, NOUN,
ADJ and PROPN after the stop list, `LDA(k = 4, method = "Gibbs")`, seed 2026), recomputed
in WSL R with topicmodels 0.2.17 (scratchpad bg72b.R); it reproduces the plan's figures.

- **Stored on the page:** `tematy`, the 12 words with the largest beta per topic; `mowy`,
  every speech's debate, its top topic and that gamma; `mowa42`, the four gammas of KRS
  speech 42 (0.137, 0.264, 0.137, 0.462).
- **Scenes:** `group_by(temat) |> slice_max(beta, n = 8)`; the coal topic, where "węgiel" is
  ninth; "polski" and "państwo" in the top 8 of two topics; speech 42 as a mixture; 88 of
  133 speeches without a topic above 0.5; debate × topic with `count()` and
  `pivot_wider()` (the engine does not draw a two-way `table()`): budgets 26 of 27 in topic
  1, coal 21 of 31 in topic 3, KRS 37 and 22 in topics 2 and 4.
- **Task:** the share of the budget speeches with topic 1 on top, 26 / 27. One budget only,
  the count 26 and the reversed share 26 / 29 are diagnosed.
- **The silent trap**, that the topic numbers are arbitrary, is the note; exercise 73 shows
  it with seed 7.

Students see a new exercise 72 at the end of the list.

## D188 — Exercise 73: the researcher's choices, k and the seed

Exercise 72 of the lecture 9 plan, 73 on the site ("Wybory badacza: k i ziarno", id
`topic-choices`), the last exercise of the plan. Variant D fitted six times in WSL R
(topicmodels 0.2.17, Gibbs, 1 000 iterations, burn-in 200; scratchpad ks73.R): k = 3, 4, 6
with seeds 2026 and 7.

- **Stored on the page:** `wyniki`, for every model, debate and topic, how many speeches have
  that topic on top (non-zero cells only, 89 rows, sorted by topic so that `pivot_wider()`
  puts the topic columns in order); `perpl`, the VEM perplexity for k = 2..8 from the plan
  (703 ... 407).
- **Scenes:** the crosstab of exercise 72 (k = 4, seed 2026); seed 7, where the budgets move
  to topic 2 and KRS to topics 3 and 4 (the numbers are arbitrary); k = 3, where KRS is almost
  one topic (52 of 61); k = 6, where KRS splits into three topics (17, 18, 22); both budgets
  in one topic in all six models; perplexity falling at every k, with the lab's `LDA()` call
  shown as comments above the plot. The scattered statements are a play chip.
- **Task, changed from the plan:** the plan asked for "the k at which KRS falls into the most
  topics". One number is easier to check: in how many topics of k = 6, seed 2026, there are
  at least 5 KRS speeches (3). No threshold (4), both seeds (6) and k = 4 (2) are diagnosed.
- KRS topics with at least 5 speeches: k = 3 two, k = 4 two, k = 6 three, for both seeds.

Students see a new exercise 73 at the end of the list.

## D189 — Lecture 9: fixes after two independent audits

Two fresh agents audited exercises 66-73: a second-year student (on the live site) and a
topic-model methodologist (sources, R re-runs). Every number in the texts matched R. The
confirmed problems fixed here:

- **Stop list vs. the stored model (68, 69, 72).** Exercise 68's note says the lab's stop
  list drops lemmas in more than half of the speeches, but the stored model of 69, 72 and 73
  was fitted without that step (scratchpad bg72b.R), so "ustawa", "polski" and "państwo" are
  among its top words. The texts now say so: 69 scene 1 "Po stopwords-iso", 72 scene 3 "Ten
  model nie miał progu połowy mów". Open for lab 6: its key must use the model the lab
  builds, or the lab drops that step.
- **Two meanings of beta (71).** The word prior is now `delta` (topicmodels' name); beta stays
  the model's word-in-topic output (66, 72). Comments above the formula say what each factor
  is and that alfa and delta are added pseudo-words.
- **Wrong diagnoses.** 71: the scene's own code ("rada") gave the same p[1] as "no alpha"; it
  now gets its own message. 68: `distinct()` without `zdanie` got "n >= 3, not n > 3"; it now
  gets its own message, and "strict" shows only when the code has `n > 3`.
- **71 success:** "mandat" is in topic 1, so it "przejdzie" (not "wróci") to topic 2.
- **66 scene 5:** the 43% is shown as (2+1)/(5+2), the smoothing the picture uses.
- **72:** the crosstab counts `temat` before `debata`, so the topic columns come in order
  (were 1 2 4 3); scene 5 names alpha = 50 / k = 12.5 as a reason why gammas stay low;
  prompt reworded ("temat 1 na pierwszym miejscu").
- **73:** seed 7 changes the split of KRS too (26 / 32, not 37 / 22) and k = 3 gives 43 with
  seed 7; perplexity is defined (lower = better fit, VEM, on the same speeches) and the scene
  no longer claims it "never turns"; the lab call shows `iter = 1000, burnin = 200`.
- **70:** the note gives the lab's minimum (O at least 8) next to a high O/E.
- **Engine:** `lead()` and `lag()` get their own caption (the vector moved by one place, was
  "works on each cell") and, with `slice_max()` and `slice_min()`, the dplyr badge (were
  shown as base R).
- **Polish:** "Na całym dniu" became "W całym dniu" (67, 68, 69, 70).

Not changed, noted for later: perplexity on held-out data, topic validation by reading
documents, stability across runs, lift/relevance ranking, the 67 message that calls an
engine limit an R error, PROPN and other UPOS tags not spelled out in 69.

## D190 — Lecture 9: second audit round (student, expert, instructor)

Three fresh agents scored exercises 66-73 for readiness: student ~76, expert ~85,
instructor ~84 (site only; ~70 with lab 6, which does not exist yet). Fixed here:

- **71:** the word factor is finally visible: a new scene for "sędzia" in sentence 1 (the
  sentence is split 2 : 2, the word is twice in topic 2, p[1] = 0.03); scenes 2 and 3 merged
  to keep 7 scenes. The task starts from the scene's code (change three places), accepts a
  rounded 0.29, and diagnoses the whole vector `p` and a leftover `zdanie == 3`. The draw
  prints `los`. Note: "tysiąc razy", the column is the state after the last step.
- **72:** scene 5 split: 88 of 133 is largely alpha's doing; a new scene computes the ceiling
  of gamma for the median speech of 77 words, (77 + 12.5) / (77 + 50) = 0.70. The note sends
  the student to read topic 4 ("telewizja", "media", "wyrok"), and a play chip shows it. The
  task accepts a rounded 0.96 and diagnoses an empty selection (no "ż" in "Budżet").
- **73:** ziarno defined in scene 1; k = 3 with seed 7 splits the coal debate (17 / 13); the
  KRS split at k = 6 is the same for both seeds; perplexity "na tych samych mowach"; the lab
  call shows `alpha = 12.5`; crosstab rows in one order (`arrange(debata)`); the k message
  covers every other model.
- **68:** scene 7 no longer claims the KRS topic disappears ("traci swoje słowa"); the note
  gives the rule for the threshold (above the largest debate's share, 46%, it cannot cut
  that debate's words); an `n_distinct()` solution is accepted (any function call, not only
  `count()`); `n > 6/2` counts as the strict threshold.
- **66:** scene 1 asks the lecture's question; the 43% names the +1 per topic; a `count()`
  table and bare `filter()` rows get their own messages.
- **69:** scene 3 says "Pan" stays; `upos == c(...)` gets a message about `%in%`.
- **70:** scene 6 gives the rule (pairs before the stop list); the task says what "a phrase"
  means; the general message no longer gives the answer away; the note puts the joining
  before the stop list.
- **67:** note names tidytext. **Engine:** the frame-comparison message says R would do it;
  the unsupported-function message mentions the text packages.
- **Lab 6 outline** (design doc, section 6): pairs before the stop list, lower-casing, the
  part of speech of a joined pair, and the full `LDA()` call; the key is computed on the
  lab's own model.

Left for later, outside the exercises: lab 6 itself (starter, key, link in the menu), a
per-lecture column in the teacher's report, Polish teacher notes, a picture of the Gibbs
step, a colour legend in exercise 66's picture.

**Round 3** (same three roles, fresh agents, on the local build with the fixes above):
expert ~89, instructor ~88 (site; lab 6 ~15), student ~83. Fixed after it:

- **Wrong diagnoses:** 68 `filter(n >= 2)` after `distinct()` now says the threshold is too
  low (was "add `distinct()`"); 72 `debata == c(...)` explains `%in%` (was "one budget");
  69 `c("NOUN", "PROPN")` names the missing ADJ (was "add PROPN").
- **New diagnoses:** 71 the scene's "sędzia" result, row 1 taken out, `V <- 24` (no longer
  accepted: tokens are not distinct words); 70 missing brackets in E, answer left in a
  `mutate()` column; 72 `mean(gamma)`.
- **Engine:** `unique()` on a data frame used to return one column silently; it now stops
  with a message pointing to `distinct()`.
- **Texts:** 71 scene 3 shows the arithmetic, (0+1) × (0+0,1) / (13+1,9) = 0,007 against
  0,025; hint 2 names the three places to change. 72 says what `temat` and `gamma` are in
  `mowy`, alpha 12,5 per topic is 50 in all, the ceiling is "< 0,71" (0.7047), the note
  names "uchwała", "telewizja", "wyrok" (all in the top eight); a play chip draws `mowa42`
  as bars. 73 scenes 3 and 4 show both seeds on screen. 68 note: the threshold above the
  largest debate's share keeps only the words said only there. 67 prompt: "komórek w
  kolumnach słów". 70 prompt compares with 260 and 4,2.
- **Lab 6 order:** join only pairs of two content words before the stop list, or
  "pani_marszałek" brings the politeness topic back (design section 6; notes in 69, 70).
- Design doc session plan renumbered to the site's 66-73.

Still open after round 3: lab 6 itself (the instructor's main gap), a picture of the
Gibbs step and of beta and gamma, a colour legend in 66, per-lecture filter in the report,
Polish teacher notes, `topicmodels` on the "Dalej w RStudio" page.

## D191: Lab 6, a topic model in RStudio

Lab 6 written after the plan in the design doc, section 6: `lab/lab6.html` (nine questions,
each with its code and the exercise that helps), `lab/lab6.Rmd` (starter), linked in the
menu as "Laboratorium 6 w RStudio, tematy w tekście" and copied to the build. Key
`lab/lab6-klucz.Rmd` and `lab/PLAN6.md` stay local (`.git/info/exclude`), like labs 2-4.

- **Data:** lab 4's `sejm_mowy.csv`; no new download except udpipe's `polish-pdb` model on
  the first run (24.3 MB). The annotation is cached in `adnotacje.rds`, so Knit takes
  seconds after the first run.
- **Order:** lemmas; the stop list is defined; pairs counted on the full text and joined
  only when both words are outside the stop list (so "pani marszałek", O/E 122, does not
  come back); then the stop list, numbers and parts of speech; then `cast_dtm()` and
  `LDA()` with `alpha = 50 / k` written out, so k = 3 and k = 6 change it themselves.
- **The lab's own model** (the stored model of the exercises has no half-of-speeches
  threshold and no pairs, D189): budgets 26 of 27 in one topic, coal 21 of 31, KRS split
  35 / 26 between the judiciary and a political topic; 98 of 133 speeches mixed.
- **Checked:** the key knits from scratch in WSL; a copy of the starter filled with the
  page's code knits from an empty folder in 31 s with the model download, and gives the
  key's numbers. The errors in "Gdy utkniesz" were provoked in R.
- Exercise 73's note now points to lab 6.

**Audit round 1** (student ~85, expert ~80, instructor ~82). Fixed:
- **Joining bug:** in "krajowy rada sądownictwo" the old code also dropped "sądownictwo"
  (258 words lost). Now a phrase does not start where the previous word could start one
  (`start`); 881 phrases, 881 words removed, "sądownictwo" 145. A simplification: in
  four-word chains 45 phrase starts are lost; the page says so.
- **Phrases always kept** through the part-of-speech filter: udpipe tags "miliard" as X,
  so "miliard_złoty" (56) used to vanish.
- **Budgets:** the key said the two budgets "speak the same words"; a model on the
  budgets alone (k = 2) separates them, and more topics on the whole corpus do not (k = 6,
  k = 8): the model spends topics on the KRS debate, 52% of the words. A "Dla chętnych"
  item tests both.
- **Mixed speeches:** question 8 explains the alpha ceiling, (69 + 12.5) / (69 + 50) =
  0.68 at the median length; the key says 100 of 133 are mostly short speeches.
- **Stale cache:** `adnotacje.rds` is rebuilt when `sejm_mowy.csv` is newer.
- Inline code for the share of zeros and for numbers from the crosstab; a criterion for
  "a debate found"; reading the two top speeches per topic; numbers of question 9 may be
  typed; "izbo" replaces "proszę" (lemma "prosić", never matched); exercises 57 and 59 for
  udpipe; install notes (answer "no" to building from source, Fedora); model file from the
  teacher; time with the exercises; grading notes in the key; rubric checks the numbers and
  the k = 4, seed 2026 model; phone width of the help table.

**Audit round 2** (student ~89, expert ~89, instructor ~88). Fixed: the help table's column
order (1, 4, 3, 2 with this model, said as "not in order"); the `start` rule described as
the code does it, with the four-word example; the criterion "found" excludes two debates in
one topic; "ustawy okołobudżetowe" instead of budgets; the alpha ceiling as 69 + 4 · 12,5,
and speeches under 25 words are always mixed; three top speeches with their speakers, named
in the report and in the rubric; the `krzyzowa[[3]]` trap; a "Dla chętnych" section in the
starter; "sprawiedliwość" as the party name; perplexity "on the same speeches"; the cache
note for a replaced file; library-to-function mapping; grading notes for every question in
`PLAN6.md` (accepted names, the "found" table, phrases that are not names, trainer
numbers).

**Audit round 3** (student ~87, expert ~90, instructor ~86). Fixed: `reshape2` added to the
install line and the help table (`tidy()` for LDA calls `reshape2::melt`, a Suggests-only
dependency of tidytext); the "found" criterion now needs over half of the speeches and
excludes Oświadczenia and Inne, and the key's conclusions say the budgets are joined, not
found; the reading code ends in `pull()` (a tibble cut the text to the console width); the
mixed-speech explanation adds that alpha acts during sampling, not only through the ceiling;
the short question on why the budgets stay together; topic names under the question 7 table
in the key; caption `paste("... k =", k)`; console vs chunk for the extras; grading weights,
question 6 and 9 notes, the model file in Moodle and the third top speeches in `PLAN6.md`.

**Audit round 4** (student ~89, expert ~92, instructor ~88). Fixed: check numbers next to
questions 1, 3 and 5; the three-word joining example spelled out; participles tagged ADJ
with a verb lemma ("dotyczyć") explained; the seed explained in question 6; an inline
example for the speeches per debate; Oświadczenia among the top speeches is normal; "compare
topics by words"; the budgets share procedure words and differ in the rest (not "different
words"); "sprawiedliwość" explained by three-word names; a help row for a broken model
download (`external pointer is not valid`, delete the file, `options(timeout = 600)`);
topic numbers may be typed. `PLAN6.md`: the third budget speaker (H. Kowalczyk), rules for
39 vs 7 in question 2, "split" in question 8, trainer conclusions in question 9, point
splits and rubric deductions, the bonus size.

## D192. The topic lab replaces lab 4

The author decided that the topic-model lab (D191) is the course's lab 4, in place of the
rvest lab of D141, which is removed from the menu.

- Files: `lab/lab6.*` became `lab/lab4.html` and `lab/lab4.Rmd`; the local key and notes are
  `lab/lab4-klucz.Rmd` and `lab/PLAN4.md`. The old rvest lab's page, starter, key and notes
  are kept locally in `lab/archiwum-lab4-rvest/` (in `.git/info/exclude`); its page and
  starter are in git history.
- Data: the lab no longer depends on a CSV the student built earlier. `lab/pobierz_mowy.R`
  (replacing `pobierz_sejm.R`) downloads the 139 transcript pages from the Sejm API, one per
  second, and builds `sejm_mowy.csv` with the old lab 4 key's parsing and cleaning. Run from
  an empty folder in WSL it took 3 min 40 s and gave a file byte-identical to the old one
  (md5 `134306c3...`), so every number of D191 holds. `rvest` joins the install line; a help
  row covers a missing rvest and a missing CSV.
- Menu: one entry, "Laboratorium 4 w RStudio, tematy w tekście". Exercise texts and the
  trainer's notes now say "laboratorium 4" for the topic lab.
- Kept for now: the lecture 7 report page `lab/lab4-wyklad.*` with `lab4-strona.html` and
  "Co widzi rvest" (`lab4-rvest.html`). They still say that lab 4 builds the corpus with
  rvest; whether to remove or rewrite them is the author's call.

## D193. Lab 4 after three student runs

Three fresh agents played students (careful, hurried, weak) and did lab 4 from the published
site in WSL R: data script, every question, Knit. All check numbers matched; nothing broke.
Fixed from their reports:

- Question 4 said "„rada” zaczęła już frazę z „krajowy”"; the code starts the phrase at
  "krajowy", so it now says "„rada” weszła już do frazy".
- Question 8 says outright that a topic with over half the speeches of two debates finds
  neither of them (all three hesitated over the budgets).
- Help table: the "function not found" row names udpipe, cast_dtm, tidy, LDA and pivot_wider
  in its heading (the hurried student missed it under "LDA"); a new row for `sum(...) == 0`
  from a mistyped lemma ("krajowa_rada").
- One-sentence explanations where a weak student was lost: stopwords-iso (356 words), the
  UPOS tags, `cast_dtm()`, Gibbs with `burnin` and `iter`, what alpha means (before question
  8), `tidy()`, perplexity.
- Time: "dwie do trzech godzin" (students estimated 2.5-3.5 hours).
- "Pomoże: ćwiczenie N" are links `../#N`; the trainer opens exercise N from an address
  ending in `#N` once the person is chosen, then clears the hash (`openPlace`, app.js).

## D194. Exercise 70 shows `lead()` on the bare column first

The author found the first scene of exercise 70 misleading: its code built the table
`zdania` with `data.frame(...)` and only the last line used `lead()`. The table already
comes from the setup, so scene 1 is now just `lead(zdania$lemat)`: the picture draws each
word with the next one under it and NA at the end. Scene 2 puts the shifted column next to
the word with `mutate()` and shows the sentence-crossing trap ("sprawiedliwość" gets "to").
Seven scenes, as before.

## D195. Exercise 70 counts pairs in three short steps

Scene 4 of exercise 70 repeated scene 3's grouping and then mixed a pipe with
`pary$para <- paste(pary$lemat, pary$nastepne)`: seven lines and 24 steps for one idea, and
it never said why a three-word name matters. Now scene 3 saves its result as `pary` (with
`ungroup()`), the setup holds the same `pary` so that each scene runs on its own, and
scene 4 is one pipe: `filter(!is.na(nastepne))`, `mutate(para = paste(lemat, nastepne))`,
`count(para, sort = TRUE)` (11 steps). Its text says the pairs are of lemmas and that
"rada" counts twice. The "Twoja kolej" chips use the same pipe style. Same numbers: 12
pairs, "krajowy rada" and "rada sądownictwo" 2 each.

## D196. Exercise 70 draws the trigram conclusion

The author noted that scene 4 stopped one step short: the pairs "krajowy rada" and
"rada sądownictwo" overlap, and together they are the trigram "krajowy rada sądownictwo".
The scene now says so ("to razem trójka „krajowy rada sądownictwo”, 2 razy"), and the first
"Twoja kolej" chip builds trigrams with `lead(lemat, 2)` inside `group_by(zdanie)`; on the
three sentences it ranks "krajowy rada sądownictwo" first with 2 (checked in the browser).

## D197. Exercises 60 and 62 shift with `lag()`

Exercise 60 showed the word before each word with the base idiom
`n <- nrow(przeczenie); przeczenie$przed <- c(NA, przeczenie$lemat[-n])`, the same kind of
code the author found misleading in exercise 70 (D194). Scene 5 is now `lag(przeczenie$lemat)`
on the bare column (the picture draws NA first, then each word one place lower), and scene 6
makes the column `przed` with `lag()` and points at the "nie" before "praworządności". Exercise
62 makes `przed` with `lag()` too (scene code and the task's solution), so lecture 8 and
exercise 70 use one pair of functions, `lag()` and `lead()`. Its chip already used
`lag(tab$lemat, 2)`. Decimals in the texts of 60 and 62 are now Polish commas (2,1; 1,3).

## D198. Exercise 60: negation starts from the problem

The author found the negation part of exercise 60 confusing even with `lag()`: it began with
the tool, so it was not clear why the column is shifted. Now three scenes go problem, tool,
result. Scene 5 joins the sentence with the lexicon and gets one row, "praworządność" +1,
though the sentence says "a nie praworządności": the lexicon scores each word on its own.
Scene 6 says the word needs its neighbour and shows `mutate(przeczenie, przed = lag(lemat))`,
the picture drawing each word over the one before it. Scene 7 joins again and the plus now
has "nie" next to it ("Taki plus trzeba odwrócić"); exercise 62 turns it over. Seven scenes.

## D199. Exercise 60: the table after `lag()` reads as trigrams

The author's idea: in the table made by `mutate(przeczenie, przed = lag(lemat))` a mirrored
"L" reads three words in the order they were spoken. Two cells down column `przed`, then
left to `lemat`: rows 10-11 give "a nie praworządność", rows 2-3 "pan minister bodnar".
Scene 6 now prints the table (`print(przeczenie)`) and frames two such Ls, green for
"praworządność" and blue for "bodnar" (the window colours of exercise 54); the caption says
every row reads this way. The picture is a new scene option, `show.shift = {from, to,
words}` (focus.js `shiftClass`), read from the table so the frames always match the data.


## D200. Lecture 10 (QCA) opens with exercise 74, "Zbiór zamiast zmiennej"

Lecture 10 is qualitative comparative analysis, topic 7 of the syllabus, placed after the
text lectures (plan: docs/lecture-10-qca-design.md, which replaces the "out of the trainer"
line in curriculum.md for QCA). Module 16 "Zbiory i warunki". The data are Lipset's 18
inter-war European democracies as shipped with the QCA package (`data(LR)`, raw values),
typed into the setup. The package keeps the country codes as row names; the trainer has no
`rownames()`, so the setup carries them as a column `kraj` (`LR$kraj[rozwiniete]` instead of
the plan's `rownames(LR)[rozwiniete]`). Six scenes: the table; `LR$DEV > 550` as TRUE and
FALSE; the set of developed countries; `sum()` counts it (10); Poland (350) outside,
Czechoslovakia (586) and Finland (590) just inside; at 600 both survivors drop out, so the
threshold is a researcher's decision. Task: how many countries have `LIT > 75`? 13, with
messages for the complement (5), `length()` (18) and the DEV set (10).

## D201. Lecture 10 rebuilt from zero with the R of the course

The author's review of the first plan: the method had become harder than the code, as in
lecture 9, and second-year students meet QCA for the first time with only basic
statistics. The plan (docs/lecture-10-qca-design.md) is rewritten: the logic is built
from zero with tools from lectures 1-5 (`mutate()`, `filter()`, `mean()` of a TRUE/FALSE
column, `group_by()` + `summarise()`, `lm()`); no `calibrate()`, `truthTable()`,
`minimize()` or `pof()` on the site and no new engine code; the truth table on three
conditions (DEV, LIT, STB: 8 rows, 6 with countries) instead of five (32); crisp sets only,
fuzzy in a note and a lab extra. Seven exercises, 74-80; exercise 74 stays. Polish terms
follow Potocki and Lassota (Studia Politologiczne 59, 2021): "tabela prawdy", "spójność",
"pokrycie", "warunek konieczny / wystarczający". The real package appears in lab 5, where
it gives the answers the student found by hand.

## D202. Exercise 74 rewritten: the data set, and why not regression

The author asked exercise 74 to introduce the data set and, above all, to say why the
lecture does not use quantitative methods although the data look quantitative. Seven
scenes now: who the 18 countries are (Lipset 1959, 1918-1939, one row one country); what
`SURV` is (a regime score from -10 to 10, Poland -6); 18 rows are all such countries, not
a sample, and too few for a regression with five x; the `ggplot()` of DEV against SURV
with country codes, where the points do not lie on a line and the upper left is empty (no
poor country kept democracy); Austria and Germany, rich and fallen, which an average
effect does not show; so QCA asks "is the country in the set" (550 USD, 10 countries);
and the threshold 600 trap. The `sum()` scene and the separate Poland scene went; the task
is unchanged.

## D203. Exercises 75-80: QCA from zero, each step "why" before "how"

The author asked the rest of lecture 10 to follow exercise 74: explain the method from
zero and never present a step as obvious when it needs a reason; every exercise answers
why, what for, what we get and how it helps before it shows how. Six exercises, all with
the R of lectures 1-5 (no new engine code), numbers checked in WSL R and in FACTS:

- 75 "Tabela tak albo nie" (`qca-table`): Poland and Finland are hard to compare in
  numbers; yes/no answers make the comparison readable (`mutate()`, `zb`); STB turns
  round (`<`); the two countries differ only in wealth and stability; przypadek, warunek,
  wynik. Task `sum(zb$DEV & zb$STB)`, 8.
- 76 "Bez czego się nie da" (`qca-necessary`): the question first; survivors only;
  `mean()` of TRUE/FALSE as a share; DEV 1 = warunek konieczny; URB 0.5 is not; Austria and
  Germany show necessary is not enough. Task `mean(przetrwaly$LIT)`, 1.
- 77 "Co wystarcza" (`qca-sufficient`): the other question; developed 0.8 = spójność;
  the exceptions are unstable; developed and stable 1 = warunek wystarczający; pokrycie
  8 / 8 says the recipe takes in every survivor. Task: spójność of STB, 8 / 11.
- 78 "Tabela prawdy" (`qca-truth`): one combination at a time is slow, so group the
  countries (`group_by()` + `summarise()`) on the three necessary conditions; one row is a
  combination; Hungary and Poland share a row; 8 possible, 6 seen; the empty rows; survival
  only in one row. Task: rows where every democracy fell, 5.
- 79 "Dwa wiersze, jeden przepis" (`qca-reduce`): a shorter recipe is easier to check;
  the rule on a real pair (FI, IE against FR, SE, differing only in IND); for LIT there is
  no pair, so dropping it is an assumption about a country that never existed; two roads
  to collapse. Task: developed but unstable, 2.
- 80 "To samo przez lm()" (`qca-lm`): what regression says about the same 18 rows (DEV
  p = 0.051, R² 0.68), the QCA recipe as a `table()` with no exception, different
  questions. Task: R², 0.68.

The first scene that uses `zb` creates it on screen (the test rule for setup vectors), so
each exercise shows again how the set table is made.

## D204: lecture 10 after the first audit (student and expert)

Two auditors with no context (a second-year student on the live site, a QCA methodologist
with R) scored the lecture about 62. Confirmed in WSL R and in the engine, and fixed:

- Engine: `table()` with two named arguments returned `integer(0)`; it now raises the
  cross-table message, like `table(a, b)`. Exercise 80 counts the recipe with `count()`.
  The `geom_text()` caption no longer says "słupek" only (it draws on points too).
- 74: the 18 countries are a purposive selection, not "all such countries"; Lipset gave
  the theory, not the cases. The columns are named on screen. The case against plain
  regression is honest: the correlation is 0.74, but the empty corner is a pattern, and
  Austria and Germany are a question, not noise.
- 76: why only survivors (necessity means "present wherever the outcome is"); LIT is
  trivially necessary (13 of 18).
- 77: spójność with its direction; coverage `sum(oba$SURV) / sum(zb$SURV)` (the old
  `nrow()` form gave 1.375 for STB); Austria's 10 governments: at `STB <= 10` spójność
  drops to 0.89.
- 78-79 (variant A): the truth table is built on DEV, URB, STB, chosen from theory. The
  old choice, the three necessary conditions, made the single survival row circular, and
  the FI/IE vs FR/SE pair came from a five-condition table the student never built. Now
  the two survival rows differ only in URB, the rule works on the student's own rows, and
  `minimize()` gives `DEV*STB` with and without remainders. Task 78: 4. Terms named once:
  sprzeczność, reszta logiczna, rozwiązanie. Collapse is analysed on its own, as
  sufficiency of ~DEV and of ~STB.
- 80: R² as separate average effects; regression with a "rich and stable" column reaches
  R² = 1 too, but only when the combination is guessed (the engine has no `*` in formulas,
  so the column is made with `mutate()`).

Left out: hiding the goal ("CEL") of a task, which is the same in all 80 exercises.


## D205: lecture 10 after blind audit rounds 2-8

Rounds of three blind auditors (a second-year student in the browser, a QCA methodologist
with R and the QCA package, a teacher with a headless browser) were run until the scores
stopped moving for structural reasons. Round 8: expert 86, student 80, teacher 78 (the
teacher's main finding, the 79 check, is fixed after that round). No auditor found a
number that disagrees with R in any round. Fixed, each confirmed in the engine or in R:

- Engine: `summarise(.groups = ...)` is honoured; `lm()` reads a TRUE/FALSE outcome as
  0/1, as R does; `&&`/`||` on whole columns get their own message instead of the `if()`
  one; `ungroup()` has its own caption; the "Twój wynik" box is no longer green when the
  answer was rejected; summary() captions say "wierszach", not only "obserwacjach".
- Checks: every task now reads only the student's own code (`ownCode()`), so the starter
  cannot satisfy a pattern. Typed or hidden numbers (`x <- 8`, `/ 11`) are rejected.
  Answers that hit the goal by chance are rejected with their own message: survivors
  over stable countries (77), "someone survived" in any form (79), the wrong column
  (77), filtering on LIT itself (76), an extra column in the model (80). Correct
  variants are accepted: `== FALSE`, `!przetrwalo`, the consistency column, the
  complement in 78; `przetrwalo / krajow == 1` in 79; rounding in 77; `liczby$` in 80.
  New near-miss messages: a table instead of a count, a percent instead of a share,
  `min()`/`all()`, a fraction threshold, the STB sign, the threshold applied twice.
- Texts: the 550 threshold and calibration are explained in the scenes; the 18
  countries "tried democracy after 1918"; urbanisation, not "large towns"; necessity
  consistency is named and its 0.9 benchmark explained; the 0.75-0.8 sufficiency
  threshold no longer contradicts the contradiction in 78; Lipset and the reason for
  adding STB are in 78; 79 says asymmetry honestly: the mirror `~DEV + ~STB` rests on
  the logical remainders, without them the collapse is `~DEV*~URB + DEV*~STB`; 80
  compares models on the same 0/1 outcome, scopes the result to these 18 cases and
  thresholds, and a last scene bridges to `truthTable()` and `minimize()` in the lab.

Left out: two deliberate dead-code cheats (an unused variable that only holds a word the
check looks for); plot label overlap in 74, decimal points in engine captions and the
375 px width of wide tables, which are engine-wide.

## D206: lecture 10 after audit round 9 (weak-model students)

Round 9 used two weaker models as students (Haiku, Sonnet) next to the usual expert and
teacher. Scores: expert 87, teacher 83, Sonnet student 67, Haiku student 50 (the
round-8 student on the stronger model gave 80). The weak students did not find new
method errors; they showed where a term is introduced in one clause and used at once
(spójność konieczności, przepis, reszty logiczne, asymetria, ekwifinalność), and they
found real check bugs. Fixed:

- 77: own recoding with `mutate()` and the `LR` route (`filter(LR, STB < 10)`) were
  rejected as "threshold again"; the rule now looks only at `zb`. The necessity
  direction (`filter(zb, SURV)` then `$STB`) gets the "necessary" message, not "by
  chance"; `sum(filter(zb, SURV)$STB) / sum(zb$STB)` is accepted.
- 79: the outcome as a grouping key is rejected ("outcome"); counting countries gets its
  own message instead of "from the URB table"; row sizes (`krajow == 2`) get "sizes";
  `sum(!SURV) == 0` is accepted. 78: `<= 0` accepted, `krajow - przetrwalo` gets
  "partial". 75: a third condition and hidden numbers rejected. 74: `|` and other
  thresholds rejected with their own message.
- Texts: 76 drops a duplicate scene and the muddled 0.9 reason; LIT "mało odróżnia"
  instead of "trywialny"; 78 says STB is the researchers' political condition, not
  chosen because it explained AU and DE; 79 scene 7 no longer says "lustro", the note
  says the short collapse formula covers the empty row; 80 says this dataset is unusually
  clean and that the package does by hand what the lecture did.

Not changed: a student who deletes the starter line gets "Nie znaleziono obiektu"; the
hint does not say how to restore it (engine-wide).

## D207: Lecture 9 after audit round 4 (Haiku and Sonnet students, Opus expert)

Scores: Haiku student 51, Sonnet student 63, expert 87. The expert recomputed every
figure of 66-73 (base R and the day's models in WSL R) and found no wrong number; the
students showed where terms arrive without explanation. Fixed:

- Checks. 73: seed 7 at k = 6 also gives 3 topics (17, 18, 22), so the answer now needs
  seed 2026 in the code ("seed" message). 68: `count(zdania, lemat, sort = TRUE) |>
  head(1)` returned "polski" by a tie with "sędzia"; the answer now needs `distinct()`,
  `n_distinct()` or `unique()` ("occurrences" message). Both added as near misses.
- 72 and 73 setups no longer say "model z laboratorium": the stored models had no half
  threshold and no glued pairs, so a student's lab table differs from them.
- 72: scene 2 lists what topic 3 holds instead of calling it "górnictwo i rząd"; scene 5
  gives the evidence for alpha: the same model with alpha = 0.1 has 4 speeches with
  gamma < 0.5 instead of 88 (WSL R, topicmodels 0.2.17, recomputed); scene 6 says the
  0.71 ceiling is for the median speech of 77 words.
- 71: the code comment names the word factor as beta of exercise 72; the general message
  says to take out row 2 (`zdania[-2, ]`); the note no longer says "tysiąc razy" builds
  the result: topicmodels runs burnin + iter sweeps and returns the last state.
- 70: O/E success and note say that O/E grows for rare words and that 1076 is the
  ceiling here ("kamienny" only follows "węgiel"), hence O ≥ 8 in the lab; a comment says
  what E is.
- 66: scene 5 names the +1 as alpha; the note says six sentences are one lucky run.
- 68: scene 1 says what a stop list is.
- Lab 4: the stop-list hint explains 7 new frequent lemmas against 6 in exercise 68
  ("dziękować" is a lab phrase, "mieć" and "rok" fell with stopwords-iso there); the LDA
  paragraph says the result is the state after the last sweep, not an average.

Not changed: the goal box that shows the expected value (engine-wide design); a scene
that joins top-gamma speeches to their text for reading (lab question 8 needs it, a
candidate for exercise 72); matching topics across seeds by top words; held-out
perplexity and coherence in 73.

## D208: Lab 4 after a Haiku student run

A Haiku agent did lab 4 from the published page in WSL R: data script, all nine
questions, Knit. Every number matched the local key (133 speeches, 40899 words, 67
phrases, 133 × 3140 table, the debate × topic table, 100 mixed speeches, seed 7 and
k = 3 / 6). Fixed:

- Question 3 says the O/E column is called `OE` in the code.
- `pobierz_mowy.R` prints progress every 20 pages, and the page says so: the student
  saw nothing for three minutes. Run fresh in WSL: same `sejm_mowy.csv` (133 speeches).

Rejected after checking: the club of a speaker is to be checked on the Sejm site, as the
page says; reshape2 and stopwords are in the page's `install.packages()` line; the
agent's missing packages came from its own empty library path; the `#66`–`#73` links work
once a person is chosen (D193); expected values for questions 6, 8 and 9 stay in the
local key only.

## D209: Exercise 71 shows the method before the code

The author: the exercise is the hardest for students who meet topic models for the first
time in this lecture. Too much new code, and the sentences with the formula in numbers and
with "p[1]" say nothing to them. It asked for an animation of the method at the start.

- New picture `gibbs` (`src/ui/viz/gibbs.js`), two modes on one board of six sentences,
  every word with the colour and the number of its topic.
  - `run` (scene 1) plays the method: random topics, one sweep word by word, then nine
    more sweeps. A real run of the sampler with R's `runif()`, seed 1086, chosen from
    3000 seeds because after 10 sweeps it is exactly in the lesson's table (7 seeds get
    there within 30). Same path in R 4.6.2. The suite checks that it ends in the table.
  - `step` (scenes 2 and 3) shows one step in five clicks: take the word out, ask the
    sentence, ask the word, chances as a strip from 0 to 1, a random number falls on it.
    "rada" is decided by its sentence, "sędzia" by the word. It waits for clicks: the
    captions need reading. The suite compares the counts with R's.
- Code from scene 4 on. The counts are pairs typed in from the picture instead of six
  lines of subsetting; two lines, one per question (`ze_zdania`, `beta`), then `waga`
  and `p`. The formula in numbers is gone from the texts. alpha = 0 stays as scene 7,
  the default 50 / k = 25 is a chip.
- The task ("mandat", 0.285) changes one pair in ready code; the trap is counting the word
  itself. New messages: word left in its sentence, in its topic, pair swapped. The long
  solution that counts everything from the table is still accepted.
- With reduced motion the run does not start by itself. On a phone the picture stands under
  its buttons, caption first.

Known, not changed: on a phone the pictures `window`, `ratio`, `lexicon` and `topics`
(exercise 66 among them) stand below the glossary, far from the text of the scene.

## D210: Exercise 71 after a Haiku student

A Haiku agent without context went through exercise 71 on the live site as a second-year
humanities student: 6/10. Scenes 1-3 and 7 were clear (4/5 each), scenes 4-6, the sandbox
and the task were not. It retold the step and both questions correctly. Checked against
the course, part of the complaints belong to earlier exercises it had not seen (topic, k,
topicmodels: 66; `set.seed()`: 43; `unique()`: 51; `count()`, `group_by()`: 15-16).

Confirmed and changed:
- The task asked to count the words of sentence 1, which was nowhere on the screen (the
  table is a thumbnail in memory). `task.picture` now draws that sentence above the goal,
  "mandat" taken out, and the prompt says what `w_zdaniu` holds.
- Why a draw and not the likelier topic: said in scene 6 and in the last step of the
  picture (always taking the bigger chance could get stuck after a bad random start).
- Scene 5 names the line of each question; the comments in the code say it too, and where
  alpha and delta go.
- `runif()` and `ifelse()` had only the general caption; now they say what was drawn and
  which way the condition went. The caption of `set.seed()` no longer promises `sample()`.
- Scene 7: "a topic no other word of sentence 3 has" (the student read the old sentence as
  "a topic without this word"). The sandbox asks a question instead of quoting 50 / k.

## D211: Lecture 9 after audit rounds 5 and 6 (goal: every reader at 90 or more)

Fresh agents without context went through all of 66-73 and scored them with a fixed
100-point rubric: Opus as the expert, Sonnet as a strong student, Haiku as a weak
humanities student. Scores: round 5 86 / 91 / 62, round 6 88 / 94.5 / 73. The goal is 90
for each and is **not reached yet**: round 7, on the state of this commit, was started and
paused by the author. In round 6 the readers also got the list of functions taught in
exercises 1-65, so part of the rise may come from the brief.

- **Terms under the sentence.** The budget of 90 characters left new words unexplained. A
  lesson now has `terms` (new words, columns, where stored figures come from, up to 190
  characters each), a scene names up to two of them, and the practice step and the task fold
  them all. A test checks that every term is shown in a scene.
- **66:** alpha is explained where it appears; a colour key; a word may be in several topics.
- **67, 70:** stored figures have names in the code. 67 accepts a rounded answer.
- **68:** `count(zdania, zdanie, lemat) |> count(lemat)` is accepted (it was refused with a
  false message); a typed "polski" is not. "Would cut the KRS topic" is gone: refitted, the
  model still finds that topic. Topic B shows its real top eight.
- **69:** the speaking topic goes because the filter removes verbs; 17 of its 27 KRS
  speeches stay together (recomputed in WSL R).
- **70:** "pani marszałek" (134) is the second most frequent pair of the day, so the scene
  no longer says that the top two are "to być" and "nie być".
- **71:** the formula takes two scenes instead of one; removing row 12 is only in the
  picture; delta = 0 is a chip; the played run says that its start was chosen.
- **72:** a scene that reads the speeches: the three with the largest gamma in topic 4 are
  KRS-debate speeches about the media and the government. The gamma ceiling left (lab 4 has it).
- **73:** how to choose k: for k = 3, 4, 6, how many of the ten top words of each topic come
  back under seed 7 (8 6 10 / 8 8 9 4 / 8 6 8 7 7 7; WSL R, topicmodels 0.2.17). The task
  asks for the share of stable topics at k = 6 (5 of 6); the old one tested only filtering.
- **Engine:** a link `#72` works on an open page; a real R function the trainer lacks is no
  longer called a spelling mistake; `sum(x$y = 1)` is told about `==`; `lead()` moves up and
  `lag()` down in the glossary too.
- **Lab 4:** says that its "wypowiedź" is the "mowa" of the exercises.

Rejected: `%in%`, `set.seed()` and the negative index are taught earlier (52, 43, 5).

## D212: Lecture 9 after audit rounds 7 to 15 (goal: every reader at 90 or more)

Same readers and rubric as D211, fresh agents every round, the page itself as the only
source for the students. A dash means that the reader did not take part.

| Round | Opus, expert | Sonnet, strong student | Haiku, weak student |
|---|---|---|---|
| 7 | 89 | 93 | 74 |
| 8 | 91 | 94.5 | 76 |
| 9 | - | - | 69 |
| 10 | - | - | 64 |
| 11 | - | - | 78 |
| 12 | - | - | 78 |
| 13 | - | - | 80 |
| 14 | 88 | 94.5 | - |
| 15 | 90 | - | - |

The goal is reached by the expert and the strong student. The weak student stopped at 80
("understood most, some places need the teacher"): the last three rounds gave 78, 78, 80,
with losses of a quarter to two points each. **The author accepted 80** (2026-12-22)
instead of shortening the lecture.

How far to trust the numbers: Haiku's score moved by up to 14 points between agents. The
brief was corrected on the way (operators taught before lecture 9 after round 8, how the
chips and the editor work after round 10), so part of the rise may come from it. In round 8
Opus saw older scores in these documents, and the students were interrupted and resumed.
After round 15 a few minor findings were fixed without another round.

- **Engine, all exercises:** the picture of `count()`, `group_by()` and `arrange()` on a
  table of more than 40 rows showed rows of NA, because the row numbers pointed past the 40
  rows the picture holds. Results were right. A big table now shows the first rows of every
  group, or the first 40 sorted rows (test in `behaviour.mjs`). Found by Haiku in round 10.
- **Engine:** `count(wt = )`; a missing column is named; `d["b"]` stays a table; a sum's
  caption says "Suma tych komórek"; comparing a whole table says that RStudio can do it.
- **66:** beta has a number; "the model is wrong" became "a topic is not a debate".
- **68:** frequent words "usually" separate topics poorly; "ustawa" and "prawo" are the
  exceptions. The task refuses code that only picks some of the sentences.
- **69:** scene 2 opens the three-column table, not the full one where `upos` is off screen.
- **70:** the reason for pairs comes first; where E comes from; the pairs are a selection.
- **71:** one question per scene instead of 25 lines at once; the whole step is the practice.
- **72:** the two alphas in a table; words that are frequent in one topic only; no pairs
  were joined in this model; one name, "główny temat".
- **73:** each topic is compared with seven other seeds (`powrot`, 91 rows). The task: in
  what share of comparisons at k = 6 do at least 7 of 10 words come back (64%; 75% at k = 4,
  95% at k = 3). A small k returns the words, not the split of the speeches. The perplexity
  models are VEM, which also starts at random (seed 2026).
- **Lab 4:** why "mieć" and "rok" are not among the frequent lemmas; about two hours of
  exercises; the stop list is only prepared before the pairs.

Two false statements were written while simplifying for the weak student ("VEM has no
seed", "frequent words do not separate topics") and caught by the expert in round 14: a
simplified text needs the expert again.

Not changed: no task asks for a topic's name, which cannot be checked automatically (lab 4,
questions 7 and 8); a number typed into a variable passes in 71 and 72 (self-study, not an
exam); the step control opens on its last step, as in every exercise.
