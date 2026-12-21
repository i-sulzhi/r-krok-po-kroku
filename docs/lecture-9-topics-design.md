# Lecture 9 design: topics in the Sejm debates (topic modelling)

Status: plan agreed with the author, 2026-12-07 (all six questions of section 9 answered).
Being built: exercises 65-72 are done (D179, D180, D183-D188). Since D182 (a new exercise 56
in lecture 7) every number of this plan is one lower than on the site: 65-66 are 66-67 there,
and the planned 67-72 become 68-73. A hybrid like lecture 6
(D109): the site shows what happens inside a topic model and the preparation of the text
(stop words, collocations, n-grams), and the student trains a model on the whole corpus
at home in RStudio. Every number below was computed in WSL R 4.5.2 with topicmodels
0.2.17 and tidytext 0.4.2 on the 133 speeches of 2023-12-20 (scratchpad lda1.R, lda2.R,
lda3.R), with udpipe's lemmas from lecture 8 (`~/sent8/ann.rds`).

## 1. Scope and the split between site and RStudio

Syllabus topic 12 is "Wybrane pakiety do topic modellingu", the last of the course, right
after sentiment (topic 11, lecture 8). `docs/curriculum.md` put it out of the trainer,
because a simulated topic-model package teaches a fiction. As with caret (D109), that holds
for the package and not for the ideas underneath, which the trainer can run exactly:

- a corpus becomes a table of documents by words, almost all zeros;
- what goes into that table decides what the topics will be (stop words, forms of address,
  lemmas, parts of speech, collocations joined into one token);
- a topic is a list of word probabilities (beta), a document a mixture of topics (gamma);
- the model gets there by reassigning every word to a topic again and again, each time by
  two counts: how much the document uses the topic, how much the topic uses the word;
- the number of topics, the random seed and the smoothing are the researcher's choices,
  and the topics have no names until the researcher reads them.

**Site (lecture):** the preparation and the inside, on real Sejm text and on a toy corpus
small enough to follow by hand. The preparation builds on lecture 7 (tokens, stop words,
forms, the 2x2 table and O/E of collocations) and lecture 8 (udpipe lemmas, forms of
address, `lag()`), and adds what a topic model needs on top: the document-term matrix,
document frequency, n-grams.

**RStudio (lab 6, at home):** `topicmodels::LDA()` on the whole corpus with the student's own
preparation, a few values of k and two seeds, the topics read and named, and checked
against the agenda of the day, which the corpus carries in the column `punkt`. The agenda is
the ground truth that most topic-model exercises lack: the day had four big debates.

The exercises continue the numbering: lecture 8 ends at 64, so lecture 9 starts at 65 as
module 15, "Tematy".

## 2. What students get wrong without seeing it

Each becomes an exercise, a scene or a lab question. Numbers from section 3.

1. **Without preparation the topics are grammar.** On raw word forms, four topics have
   top words like "w na do o i" and "to nie jest panie i się ście": the model finds the
   most frequent words, not subjects.
2. **A standard stop list is not enough; the corpus has its own.** With stopwords-iso on
   forms, one topic is the politeness of the chamber ("minister wysoka państwo izbo
   szanowni dziękuję"), and 21 of the 31 coal speeches are assigned to it.
3. **Verbs of speaking make a topic.** On lemmas without stop words and forms of address,
   one topic is "chcieć mówić powiedzieć prawo czas mieć dziękować" and takes 27 of the 61
   KRS speeches. Keeping nouns and adjectives (udpipe's `upos`) removes it.
4. **The words that are everywhere sit at the top of every topic.** "polski" is in 59% of
   the speeches, "państwo" and "prawo" in 57%, "ustawa" in 51%; they appear among the top
   words of several topics and say nothing about any. Document frequency, not word
   frequency, is the measure for a topic model.
5. **A frequent pair is not a phrase.** "to być" (151) and "nie być" (121) are the most
   frequent pairs of lemmas, at O/E 4-5; "krajowy rada" (116, O/E 260), "trybunał
   konstytucyjny" (60, 264) and "węgiel kamienny" (13, 1 076) are phrases. Lecture 7's
   ratio decides, with lecture 7's caveat about rare pairs (a name, "wiesław chrzanowski",
   6 of 6, has the top ratio).
6. **A three-word name split into pairs counts twice.** "krajowa rada sądownictwa" gives
   two bigrams, "krajowy_rada" and "rada_sądownictwo", both in the top words of the KRS
   topic. Added next to the single words, they count the same words again.
7. **The table is almost empty.** 133 speeches by 3 091 lemmas (nouns and adjectives) are
   97.5% zeros; 1 753 of the 3 091 lemmas occur in one speech only.
8. **A topic is not a debate, and a document is not one topic.** With the default
   smoothing of topicmodels' Gibbs sampler (alpha = 50 / k) 88 of the 133 speeches have no
   topic above 0.5; KRS speech 7 is 0.46, 0.26, 0.14, 0.14. Taking the top topic of each
   speech is a decision, and so is alpha.
9. **The seed changes the topics.** The same model with seed 7 instead of 2026 numbers the
   topics differently (topic 1 is no longer the budget) and splits the KRS debate along a
   different line. Topic 3 of one run is not topic 3 of another.
10. **The number of topics is not found by the data alone.** Perplexity falls with every k
    from 2 to 8 (703, 627, 541, 484, 464, 443, 407): "lower is better" never stops. k = 3
    finds the three big debates almost exactly; k = 6 splits KRS into three topics.
11. **The two budget debates are one topic.** At every k they share their topic: the same
    words ("ustawa projekt rok rozwiązanie wynagrodzenie"). A model finds vocabularies,
    not agenda items.
12. **Short and mixed documents scatter.** The ten "Oświadczenia" (statements on any
    subject) spread over all topics, which is the right answer.

## 3. What the real corpus shows

The corpus is lab 4's `sejm_mowy.csv`: 133 speeches of 2023-12-20, 40 582 words, 8 agenda
points. Four are debates: KRS (61 speeches), coal mining (31), the budget-related act for
2024 (15) and for 2023 (12); ten statements; four short points. Speeches have 58 to 1 327
words (median 198); after the preparation of variant D, 17 to 546 (median 77).

LDA by Gibbs sampling (`method = "Gibbs"`, 1 000 iterations, burn-in 200, seed 2026), k = 4,
each speech counted under its top topic:

| Variant | Preparation | Top words of the topics (8 each, abridged) | What happens |
|---|---|---|---|
| A | word forms, nothing removed (8 382 words) | "w na do o i ustawy"; "w że i nie to"; "w i z do sądownictwa sędziów"; "to nie jest panie się ście" | grammar; the contracted "ście" of lecture 8 makes the top 8 |
| B | forms, stopwords-iso (7 995) | KRS words; budget words; "minister wysoka państwo izbo szanowni dziękuję"; "marszałku dziękuję prawa izbo telewizji" | two politeness topics; coal goes to one of them (21 of 31) |
| C | lemmas, no stop words, no forms of address, no numbers (4 149) | "polski państwo rząd sytuacja europejski"; "chcieć mówić powiedzieć prawo czas mieć dziękować"; budget; KRS | a speaking topic takes 27 KRS speeches |
| D | C, nouns and adjectives only (3 091) | budget "ustawa projekt rok rozwiązanie wynagrodzenie"; KRS "sędzia sąd sądownictwo rada krajowy konstytucja"; coal and government "rząd polski pytanie sytuacja komisja spółka"; KRS politics "prawo polska uchwała telewizja wyrok" | budgets 26 of 27, coal 21 of 31, KRS split 37 / 22 |
| E | D, plus the 82 pairs of content lemmas seen at least 8 times as extra tokens | KRS topic now "krajowy_rada rada_sądownictwo" among its top words | barely changes D; the pairs repeat their words |

Variant D at other settings:

| Setting | Result |
|---|---|
| k = 3 | budget 25 of 27, KRS 52 of 61, coal 30 of 31: the three big debates |
| k = 6 | KRS in three topics (judiciary, "sąd sprawiedliwość władza obywatel", "polska uchwała konstytucja krs wyrok"), coal 20 of 31, a residual topic ("państwo wniosek koalicja chwila słowo") |
| seed 7 | topics in another order; KRS split into "prawo sprawiedliwość publiczny telewizja władza praworządność" and the judiciary; "węgiel" reaches the top 8 of the coal topic |
| perplexity (VEM, k = 2..8) | 703, 627, 541, 484, 464, 443, 407: falls at every k |

In the coal topic of D (seed 2026) "węgiel" has beta 0.010 and "górnictwo" 0.010, just
below the top 8, which the shared words "rząd", "polski", "pytanie" occupy. Point 4 of
section 2, seen in the data.

Pairs of adjacent lemmas in a sentence, N = 40 899 tokens, O/E as in lecture 7:

| Pair | O | O/E |
|---|---|---|
| to być | 151 | 4.2 |
| pani marszałek | 134 | 122 |
| nie być | 121 | 5.0 |
| krajowy rada | 116 | 260 |
| rada sądownictwo | 115 | 215 |
| w ten | 110 | 4.5 |
| wysoki izbo | 96 | 227 |
| trybunał konstytucyjny | 60 | 264 |
| projekt ustawa | 51 | 65 |
| wymiar sprawiedliwość | 43 | 303 |
| unia europejski | 36 | 487 |
| media publiczny | 23 | 206 |
| papier wartościowy | 15 | 2 045 |
| węgiel kamienny | 13 | 1 076 |
| wiesław chrzanowski | 6 | 6 817 |

Two kinds of high ratio: phrases of the debates ("trybunał konstytucyjny"), and names and
forms of address ("pani marszałek", "wysoki izbo"), which a stop step has to remove before
the pairs are counted, or the politeness topic comes back as pairs.

## 4. Exercises on the site

Eight exercises, 65 to 72, module 15. The shape of lectures 6 and 8: a question, scenes (at
most 7), a sandbox with chips, a task judged by its result, the silent trap in the scenes.
Two blocks: preparation (66-69) and inside the model (70-72), opened by a picture of the
whole (65) and closed by the choices of the researcher (72). Real Sejm text wherever the
point is the data; a toy corpus of six fragments where the point is the arithmetic.

**65. "Czym jest model tematów?"** (introduction, like 42 of lecture 6, D115). An
interactive picture: six short fragments of two debates, words coloured by topic, two bars
per fragment (its mixture), two word lists (the topics). Terms named where they first
appear: dokument, temat, beta (słowa tematu), gamma (tematy dokumentu), k. The one idea: the
model gets only the counts; it is told k and nothing else, and it does not name the topics.

**66. "Tabela dokument × słowo"** (the document-term matrix). From one word per row (lecture
7) to `count(dok, lemat)` and `pivot_wider(names_from = lemat, values_from = n,
values_fill = 0)`, which is what `cast_dtm()` stores. On six real speeches (two per
debate), nouns and adjectives. Scenes: the long table; the wide table; the zeros counted
(`mean(tab == 0)`); the whole day's figure, 97.5% zeros and 1 753 of 3 091 lemmas in one
speech only. Task: the share of zeros in the wide table. Silent trap: without
`values_fill = 0` the empty cells are NA, and `mean(tab == 0)` is NA (lecture 8's
`values_fill`, now with a reason).

**67. "Stop lista korpusu"** (stop words for topics). The point of section 2, items 2-4:
the most frequent words by document, not by count. `distinct(dok, lemat) |> count(lemat)`
gives document frequency; "polski" 78 of 133, "państwo" and "prawo" 76, "ustawa" 68. The
student sees variant B's politeness topic as a picture (its top words) and builds the
corpus' own list: stopwords-iso, the forms of address of lecture 8, the words in more than
half of the speeches. Task: the words present in more than half of the documents of a
small table. Silent trap: a word in every document can still be a topic word in a corpus
of one debate; the threshold is a decision, shown by one chip that sets it to 30% and
drops "sprawiedliwość".

**68. "Części mowy"** (POS filter). Variant C's speaking topic ("chcieć mówić powiedzieć")
on screen, then udpipe's `upos` column (known from 56) and `filter(upos %in% c("NOUN",
"ADJ"))`. Task: how many tokens of a sentence are left. Silent trap: "PROPN" (proper nouns,
"Bodnar", "Tusk") is dropped by a filter of NOUN and ADJ, and with it the people the debate
is about; one chip adds it.

**69. "Pary słów: n-gramy"** (bigrams and collocations). `lead()` makes the next word a
column (the mirror of 59's `lag()`), `paste()` makes the pair, `count()` ranks the pairs.
The top pairs are "to być" and "nie być"; lecture 7's O/E sorts them out ("krajowy rada"
260, "nie być" 5). Then the pair is joined into one token with `_` and the two single words
leave the count. Task: O/E of one pair from four numbers. Silent traps: pairs across a
sentence end (the last word of one sentence and the first of the next); a three-word name
as two pairs (item 6); counting pairs after stop words are removed makes pairs of words that
were not neighbours (the size of that effect to be counted when the exercise is built). The
order of decisions again (lecture 8, D177).

*Rebuilt in D209 (2026-12-21): the method is played as a picture before any code; see `docs/decisions.md`.*

**70. "Jeden krok w środku modelu"** (Gibbs sampling, by hand). The toy corpus: six
fragments, about ten content words, k = 2, every token already given a topic (a column
`temat`). One token is taken out; its new topic is drawn with probabilities proportional
to (tokens of the document in the topic + alpha) × (uses of the word in the topic + beta)
/ (tokens in the topic + V × beta). Scenes compute each factor with `count()` and
`filter()`, the two probabilities, and the draw itself with `runif(1)` against
`cumsum(p)`, under `set.seed()` (the engine's exact R generator, D109). Task: the
probability of topic 1 for the chosen token. Silent trap: alpha. With alpha = 0 a document
that has no token in a topic can never get one; with topicmodels' default for Gibbs, 50 / k,
the document counts barely matter in short documents, which is why 88 of 133 speeches end
with no topic above 0.5 (item 8). The last scene: the same step repeated for every token,
1 000 times, gives the stored result of `LDA()` on the toy corpus.

**71. "Co model oddaje: beta i gamma"** (reading the result). The stored real result of
variant D, k = 4, seed 2026, as two tidy tables (`tidy(m, matrix = "beta")` and
`"gamma"`). Scenes: `slice_max(beta, n = 8)` per topic; the shared words at the top of
several topics (item 4); a speech's gamma (KRS speech 7: 0.46, 0.26, 0.14, 0.14); the top
topic of each speech against the agenda, `table(debata, temat)`. Task: which share of
the budget speeches has the budget topic as its top topic (26 of 27). Silent trap: the
topic numbers are arbitrary, so "topic 1 = budget" is a reading, not an output (item 9,
shown in 72).

**72. "Wybory badacza: k i ziarno"** (the choices). Stored results of D for k = 3, 4, 6 and
seeds 2026 and 7: the crosstabs against the agenda side by side; perplexity by k on a line
plot that never turns (item 10); the two budgets always together (item 11); the statements
scattered (item 12). Ends, like 46 of lecture 6, with the lab's code, not run, each argument
tied to the exercise it came from (`k`, `method = "Gibbs"`, `control = list(seed, alpha)`).
Task: the k at which KRS falls into the most topics, from a small table of results. The
note: a topic gets its name from the researcher who read its words and its documents.

Each exercise stays within the budgets of the trainer (say 90, prompt 130, hint 110, message
130, success 60, note 120 characters; 2-7 scenes; code lines at most 54 characters).

## 5. What the engine needs

Most of it exists: `count()`, `distinct()`, `pivot_wider(values_fill =)`, `lead()` and
`lag()`, `paste()`, `table()`, `slice_max()`, `set.seed()` and `runif()` with R's own
generator (D109), `cumsum()`, ggplot2 bars and lines. New:

- **Stored model results**, the way `udpipe()` answers from stored real output (D173):
  `LDA()` on the toy corpus and on variant D (k = 3, 4, 6; seeds 2026 and 7) returns a
  stored object, and `tidy(m, matrix = "beta" / "gamma")` and `perplexity()` read it. A call
  with other data or settings says, in one message, that the model is trained in RStudio
  (as caret's names do, D109). No sampler in the browser: topicmodels' Gibbs sampler uses
  its own random numbers, and a fake one would teach a fiction.
- No `cast_dtm()`: the site builds the matrix with `pivot_wider()`, and `cast_dtm()` is
  run in lab 6 only (question 9.4, decided).
- **Pictures**: the document-term matrix with its zeros greyed; a topic as a bar list of
  beta; a document as a stacked bar of gamma; the one Gibbs step as the two counts and the
  product for each topic (the "what happens" panel of 70).

## 6. Lab 4 at home (written as lab 6): a model on the whole corpus

D192 made this lab the course's lab 4, in place of the rvest lab of D141: files
`lab/lab4.html`, `lab/lab4.Rmd`, `lab/pobierz_mowy.R`; key `lab/lab4-klucz.Rmd` and
`lab/PLAN4.md`. "Lab 6" below is the old name.

Written in D191: `lab/lab6.html` (questions), `lab/lab6.Rmd` (starter), key
`lab/lab6-klucz.Rmd` and `lab/PLAN6.md` (local only, in `.git/info/exclude`). In RStudio,
on lab 4's `sejm_mowy.csv`, with udpipe's `polish-pdb` model (about 25 MB, downloaded on the
first run; the annotation is cached in `adnotacje.rds`). Nine questions, each with the code
given and tied to an exercise:

1. Lemmas and parts of speech with `udpipe()` (56, 69), lower-cased; the debate of each
   speech from `punkt`.
2. The stop list: stopwords-iso, 11 forms of address, the lemmas in more than half of the
   speeches (68). Defined here, applied in step 5.
3. Pairs of adjacent lemmas in a sentence with O/E (70); phrases: O >= 8, O/E >= 20, both
   words outside the stop list and starting with a letter (no "pani marszałek", no
   "15 październik").
4. Phrases joined into one token on the full text, before anything is dropped (D189);
   the second word of a joined pair is removed, so overlapping pairs lose ("krajowy_rada"
   takes "rada" from "rada_sądownictwo").
5. Stop list and numbers out; NOUN, ADJ and PROPN kept (69); a joined pair keeps the part
   of speech of its first word.
6. `cast_dtm()`, then `LDA(dtm, k = k, method = "Gibbs", control = list(seed = 2026,
   alpha = 50 / k, iter = 1000, burnin = 200))` (67, 71).
7. Eight top words per topic, named by the student (72).
8. The top topic of each speech against the debate, `count(topic, debata)` so the columns
   come in order (72).
9. Seed 7, k = 3 and k = 6 tried in the console; the report keeps k = 4, seed 2026 (73).

For the strong: alpha 0.1 (mixed speeches 100 -> 5); a model on the KRS debate alone.

Key (WSL, R 4.5.2, udpipe 0.8.16, topicmodels 0.2.17, knitted from scratch in about 30 s
including the annotation): 40 899 tokens, 4 481 lemmas; 39 frequent lemmas (new beyond
stopwords-iso: "chcieć", "mieć", "państwo", "polski", "prawo", "rok", "ustawa"); 67 phrases;
"pani marszałek" O = 134, O/E = 122; "krajowy_rada" 104, "rada_sądownictwo" 6,
"sądownictwo" 145; 14 376 tokens and 3 140 lemmas left, shortest speech 15, median 69; dtm
133 x 3 140, 98% zeros. Topics: budgets (26 of 27), political dispute (KRS 24), coal and
government (coal 22 of 31), judiciary (KRS 36); 100 of 133 speeches mixed, mostly short ones
(alpha 12.5). The budgets are not one vocabulary: alone, k = 2 separates them (2024
teachers and local government, 2023 courts); k = 4 is too few.

## 7. The session, 90 minutes

| Minutes | Exercises | Part |
|---|---|---|
| 5 | 66 | The question: what was the Sejm talking about on 2023-12-20, if nobody had read the agenda? |
| 10 | 67 | The table of documents by words; almost all zeros |
| 15 | 68-69 | What goes into the table: the corpus' stop list, parts of speech |
| 15 | 70 | Pairs of words: n-grams and collocations, O/E again |
| 20 | 71 | One step inside the model, by hand; alpha |
| 15 | 72-73 | Reading beta and gamma; the choices: k, seed; checked against the agenda |
| 10 | | The lesson: a topic is a vocabulary, named by its reader; lab 6 explained |

## 8. Installation

topicmodels 0.2.17 needs GSL. On Windows, CRAN's binary carries it, so
`install.packages("topicmodels")` is enough on the lab computers and the students'
laptops; to be checked on one lab computer before the lab (question 9.2). In WSL on this PC
it was built from source on 2026-12-07 after `apt-get install libgsl-dev`. tidytext 0.4.2
and udpipe 0.8.16 are already in use (lab 4, lecture 8).

## 9. Questions for the author

1. **The corpus.** One sitting day, 133 speeches, is enough to show the method and has the
   agenda as a check. A topic model is usually trained on more: several sitting days (the
   Sejm publishes the transcripts; downloading them is syllabus topic 9, rvest). Keep the
   one day, or prepare a larger corpus for the lab (it would need its own key)?
   **Decided (author, 2026-12-07): one day, the 133 speeches of `sejm_mowy.csv`**, for the
   site and for lab 6. The agenda stays the check, and the key's numbers are those of
   section 3.
2. **Lab computers.** Can topicmodels be installed there, so that lab 6 can start in class
   like lab 1, or is it homework only?
   **Decided (author, 2026-12-07): homework only.** The starter has to run on a student's
   own laptop without help: its first chunk installs topicmodels, tidytext and udpipe and
   downloads udpipe's Polish model, and says what to do if the install fails (section 8).
3. **The package.** topicmodels with tidytext (Text Mining with R, chapter 6) is the
   proposal. stm (covariates, e.g. the club of the speaker) or seededlda (topics seeded with
   words) could be a home question; the syllabus says "wybrane pakiety", plural.
   **Decided (author, 2026-12-07): topicmodels with tidytext**, no stm. The packages of the
   lecture are topicmodels, tidytext and udpipe.
4. **The document-term matrix on the site.** `pivot_wider()` only, or also `cast_dtm()`
   answering as a stored sparse object?
   **Decided (author, 2026-12-07): only `pivot_wider()` on the site.** `cast_dtm()` appears
   once, as text at the end of 66 and in 72's lab code, and is first run in lab 6. The
   engine gets no `cast_dtm()`.
5. **Toy corpus for 70.** Six real fragments from two debates (KRS and coal), so that the
   by-hand step and the real model talk about the same words; or invented sentences, which
   make the arithmetic cleaner?
   **Decided (author, 2026-12-07): real fragments**, verbatim from the KRS and coal debates
   of 2023-12-20, nouns and adjectives as lemmas, chosen so that a handful of words carry
   both topics. The arithmetic stays small by choosing short fragments, not by inventing
   them.
6. **Eight exercises** (65-72) is one more than lecture 8 had. Merge 67 and 68 if the
   lecture runs long?
   **Decided (author, 2026-12-07): eight exercises, 65-72**, as in section 4.

## 10. Order of work

1. The author answers section 9 (done, 2026-12-07).
2. Engine: stored `LDA()` results and `tidy()`/`perplexity()` on them; pictures for the
   matrix, beta, gamma and the Gibbs step. Oracle cases against R for each stored result.
3. The toy corpus for 70, its stored model, and every number of 70 computed in R.
4. Exercises 65-72 one by one, each walked in the browser as a student.
5. Lab 6: starter, key, numbers recomputed on the starter's exact preparation.
6. A student, expert and lecturer read of the whole lecture, as D176 did for lecture 8.

## 11. Build notes (2026-12-07)

**Toy corpus for 70, chosen** (scratchpad toy2.R, toy3.R): six real sentences, nouns and
adjectives as udpipe's lemmas. KRS: "sędzia mandat demokratyczny kolejny sędzia" (speech
doc 37), "niezawisły niezależny sąd sędzia czas" (94), "krajowy rada sądownictwo" (53).
Coal: "polski górnictwo ustawa" (8), "katastrofa polski górnictwo" (20), "pomoc polski
spółka wydobywczy sytuacja" (6; udpipe gave the lemma "pomocy", corrected by hand). 24
tokens, 19 words. Of 100 combinations of candidate sentences this one is the only set that
LDA (k = 2, Gibbs, alpha = 1, delta = 0.1) splits into the two debates under all of seeds
2026, 7 and 1. Seed 2026: topic 1 "polski górnictwo" (beta 0.195, 0.132), topic 2 "sędzia"
(0.261); gamma of the coal sentences 0.80-0.86 on topic 1, of k40 0.86 on topic 2, while
k9 (0.43/0.57) and k21 (0.40/0.60) stay mixed.

**The hand step** uses the model's final word assignments (`m@wordassignments`) as the
current state. Example for "ustawa" in "polski górnictwo ustawa": without the token, topic
1 has 2 tokens of the sentence, 0 uses of "ustawa", 13 tokens; topic 2 has 0, 0, 10. With
alpha 1, delta 0.1, V 19: (2+1)(0+0.1)/(13+1.9) = 0.0201 and (0+1)(0+0.1)/(10+1.9) =
0.0084, so 0.71 and 0.29: a word the topics have never seen is placed by its sentence
alone. "sędzia" in k40 gives 0.99 for topic 2. `set.seed(2026); runif(1)` is 0.6987, which
draws topic 1 for "ustawa" (0.6987 < 0.7055).

**Simplification of section 5:** the stored results of 71-72 can be data frames in the
setup ("policzone w RStudio"), as lecture 8 did with `kroki` and `glosy`; no stored `LDA`
objects. The engine then needs only the topicmodels names answering with one message (as
caret's do) and the two new pictures (65, 70).

**Built (D179, 2026-12-08):** the `unsup.topicmodels` message (`LDA`, `CTM`, `cast_dtm`,
`DocumentTermMatrix`, `perplexity`, `posterior`, `terms`, `topics`, `tidy`); the `topics`
picture (`src/ui/viz/topics.js`: sentences, words coloured by topic, the topic lists, the
mixture bars with gamma = (n + alpha) / (length + k·alpha), terms); exercise 65
`topic-intro` on the six sentences of this section, with `temat` as stored in the setup.
Tests check the picture's counts and gammas against R.

**Built (D180, 2026-12-08):** exercise 66 `topic-dtm`. It uses the six sentences of 65,
not six whole speeches as section 4 planned: six speeches are hundreds of lemmas wide, the
sentences give a 6 × 19 table that fits the screen. Share of zeros 91 / 114 = 0.798
through `mean(unlist(dtm[, -1]) == 0)`; without `values_fill = 0` it is NA; 16 of 19
lemmas in one sentence only. The whole day, recomputed (scratchpad dtm66b.R): 133 × 3 091
= 411 103 cells, 10 430 non-zero, 97.46% zeros, 1 753 lemmas in one speech. The engine
cannot compare a whole data frame (`dtm == 0`) or run `is.na()` on one, because R answers
with a logical matrix; both now say to use `unlist()` (`err.cmpFrame`, `err.naFrame`).

**67 (68 on the site), D183.** Built as planned on the six sentences and a table of the
day's 30 lemmas with the most speeches (scratchpad sl68.R). After stopwords-iso the forms in
most speeches are "panie" 112, "marszałku" 105, "dziękuję" 98 of 133. The task: words in
at least 3 of the 6 sentences ("polski"); `count()` without `distinct()` adds "sędzia" (3
occurrences, 2 sentences). By occurrences "sędzia" and "sąd" are in the day's top six; at a
30% threshold the list has 27 lemmas, "sędzia" and "sąd" among them.

**68 (69 on the site), D184.** Built on Kaleta's sentence with its stored udpipe output:
NOUN and ADJ keep 6 of 13 rows, with PROPN 7 ("Bodnar"). The whole day after the stop list
(scratchpad pos69.R): 21 856 words, NOUN 10 862, ADJ 4 097, VERB 4 089, PROPN 1 012; the
three parts of speech keep 15 971. Variant D of section 3 and the 3 091 lemmas of 67
include PROPN, so "nouns and adjectives" in this plan means NOUN, ADJ and PROPN.

**69 (70 on the site), D185.** Three real sentences as lemmas, 15 words, 12 pairs within
sentences; the task is the O/E of "węgiel kamienny" (1 076). The plan's open figure: pairs
made after the stop words are removed join non-neighbours in 8 603 of 20 802 cases (41%);
without sentence groups 2 663 of 40 766 pairs cross a sentence end (scratchpad ng70.R).

**70 (71 on the site), D186.** One step for "rada" of sentence 3 (p 0.21 / 0.79; the draw
0.699 sends it to topic 2), alpha 0 gives p[1] = 0 and alpha 25 gives 0.43; the task is
p[1] for "mandat" of sentence 1 (0.285). The 1 000 repetitions are named in the note, not
run (scratchpad g71.R).

**71 (72 on the site), D187.** The model of variant D recomputed (scratchpad bg72b.R) and
stored as three small tables: the 12 top words per topic, the top topic and its gamma of
every speech, and speech 42's four gammas. The crosstab is drawn with `count()` and
`pivot_wider()`, since the engine has no two-way `table()`.

**72 (73 on the site), D188.** Variant D fitted for k = 3, 4, 6 and seeds 2026 and 7
(scratchpad ks73.R). The six debate × topic tables are stored as one long table. The task
became one number (KRS topics with at least 5 speeches at k = 6: 3); the answer to the plan's
question is the same, k = 6.

**Next:** all exercises of this plan are done. Lab 6 follows.