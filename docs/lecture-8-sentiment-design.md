# Session 8: the sentiment of the Sejm debates

Plan accepted by the author on 2026-11-30 (D159): every recommendation of section 9. Session 8 is sentiment only (D147); the cleaning first
planned for it went to lecture 7 (`docs/lecture-8-design.md` keeps that plan under its old
name). Input: the lab 4 table `sejm_mowy.csv`, 133 speeches of the Sejm sitting of
2023-12-20 (D143).

Numbers below were computed on 2026-11-30 in WSL R 4.5.2 with udpipe 0.8.16 (model
`polish-pdb-ud-2.5-191206`), syuzhet 1.0.7, tidytext 0.4.2 and plWordNet-emo
(scripts `sent1.R`-`sent3.R` in the scratchpad and in `~/sent8` in WSL; not in the repo).
Recomputed on 2026-12-02 under the sense-aware polarity rule (D172, scratchpad `recalc.R`):
every number below that depends on the lexicon is the new one.

## 1. Scope and the one idea

Syllabus topic 11, sentiment, was "out of the trainer, deliberately" (curriculum, D8): the
real work needs packages and a lexicon the trainer cannot carry. Lecture 6 (caret) and
lecture 7 (rvest, stringr) showed the way: the trainer shows the hidden mechanism on a few
real words, RStudio does the real analysis.

The idea of the session in one sentence: **dictionary sentiment is a join of words to a
list, and the result says as much about the list as about the text.** Every trap below is
a case of it, and each is silent: the code runs and the numbers look plausible.

## 2. The lexicon

| Option | What it is | Licence | Verdict |
|---|---|---|---|
| **plWordNet-emo** (Słowosieć 4.0 emotive annotation, Zaśko-Zielińska et al.) | 178 514 annotations of 60 159 lemmas: polarity `+ m`, `+ s`, `- m`, `- s`, `amb`, emotions, values, example sentences | CC BY 4.0, CLARIN-PL, handle 11321/553 | **Recommended** |
| NRC in syuzhet, `language = "polish"` | machine translation of the English NRC list, 12 729 rows | NRC terms (research and teaching) | Only as a warning (section 3) |
| tidytext lexicons (afinn, bing, nrc) | English only | various | No |
| polVADER, Wawer's dictionary | Python, or research data without a package | various | No |

From plWordNet-emo one polarity per lemma (D172): positive when the polar annotations are
at least half of all the lemma's annotations and the positive ones at least twice the
negative ones, negative the other way round, otherwise none. Polarity in plWordNet-emo is per
word sense, so a lemma whose senses are mostly neutral ("wysoki", "złoty", "władza",
"pamiętać") gets no sign. That gives **14 294 lemmas with a polarity** (4 402 positive,
9 892 negative) out of 60 159; 2 069 of them are multi-word and never match one token, so the
lessons count the **12 225 one-word lemmas** (3 784 positive, 8 441 negative; D175). (The
first rule, D159, ignored the neutral senses and gave 16 829.) The column `jednostka_nacechowana` is inverted: rows with "Tak" never carry a
polarity, so the polarity is read from `stopien_nacechowania`. The list holds
base forms ("dobry"), not the forms in the text ("dobrych").

## 3. What the numbers show

| Step | Words counted | Share of 40 899 tokens |
|---|---|---|
| Join on the word form as written | 1 052 | 2.6% |
| Join on the lemma (udpipe, 12 seconds for all 133 speeches) | 2 759 | 6.7% |

- **Fourteen words in fifteen are never counted.** `inner_join()` drops them without a word.
- **Lemmas more than double the coverage.** "dobrych", "dobrym" and "dobrymi" match "dobry" only
  through the lemma. Some words are missing from the list altogether ("kłamstwo",
  "sukces").
- **The most "positive" words are forms of address.** Top positive lemmas: "pani" 245,
  "szanowny" 95; together 340 of the 1 817 positive hits (942 negative). Without them the
  balance per 100 words of the whole day falls from 2.1 to 1.3. (Under the first rule
  "wysoki" and "złoty", the currency, were positive too; their senses are mostly neutral.)
- **The most "negative" words are the domain.** "wyrok" 82 (a court ruling, in the KRS
  debate), "poprawka" 19 (an amendment), and function words the list marks: "aby" 56, "raz"
  48, "gdzie" 21.
- **All debates come out positive and alike.** Balance per 100 words (positive minus
  negative), full list: Budżet 2.10, Energia 2.08, KRS 2.13. The ordering is fragile; the
  level is mostly the list.
- **The translated NRC list is unusable for Polish.** By lemma it counts "nie" as negative
  616 times, "że" as positive 547 times, "pan" both positive and negative 396 times, and
  "Wysoka" as both. This is the strongest single argument for checking a lexicon before
  trusting it.
- **Negation is rarer than expected here.** Only 41 lexicon hits stand right after "nie"
  ("nie lubię", "nie wstyd"), but the cleaning of lecture 7 removes "nie" with the stop list
  (exercise 52), and then "nie popieramy" becomes "popieramy".
- **Reading is the check.** The most negative speeches (at least 100 words) score about −4
  per 100 words, the most positive about +10. Whether that matches what the speakers say has
  to be read, not assumed; "kamienny" among the top negative lemmas needs a look (a
  lemmatisation of a name?).

## 4. The silent traps, for the exercises

| Trap | What happens | How it can be shown |
|---|---|---|
| A lexicon is a join | `inner_join()` keeps 1 word in 15 (by lemma, the whole day); the rest vanish | `left_join()` beside it: NA where the list says nothing |
| Form, not lemma | "dobrych" is not "dobry" | the same words joined by `slowo` and by `lemat` |
| The list does not know the Sejm | "pani", "szanowny" positive; "wyrok", "aby" negative | the words behind the score, then an own exclusion list |
| "nie" was removed | the stop list of lecture 7 drops it | one sentence scored with and without the stop list |
| A translated list | "nie" negative, "że" positive | the top words of the NRC list on the same speeches |
| Sum against rate | long speeches weigh more | the same rule as exercise 50: per 100 words |

## 5. Trainer exercises (proposed: four, lecture 8, a new module 14 "Wydźwięk")

Each on a few real words: a sentence or two from the transcript, the lemmas udpipe gave
them, and the polarity plWordNet-emo gives those lemmas. The engine has every join already
(module 9, exercise "joining"); no new R functions are needed.

| # | Title (draft) | One idea | Silent trap | Task (draft) |
|---|---|---|---|---|
| 56 | Od tekstu do lematów | Lemmatisation is a cleaning step with decisions | `udpipe()` gives one row per token with its lemma and part of speech; the punctuation rows go, letters are lowered (D173) | Lemmas of a second sentence, without punctuation, in lower case |
| 57 | Słownik to złączenie | A score is a join of words to a list | `inner_join()` keeps only the words on the list; the rest vanish | What share of the words did the list count? (`left_join()`, `is.na()`) |
| 58 | Forma czy lemat | Join on the lemma, not on the form | "dobrych" is not "dobry"; 2.6% against 6.7% of the words | Count the hits joined on `lemat` |
| 59 | Kto tu jest pozytywny? | Look at the words behind a score | "pani" and "szanowny" make the Sejm positive | The balance per 100 words without the forms of address |
| 60 | Lista z tłumacza | A lexicon must be checked before it is trusted | the translated NRC list: "nie" negative, "że" positive | Which of two lists counts function words? (or: score one sentence with and without "nie") |

**A picture, not code, where the stage would explain the scaffolding** (D157, D158): exercise
56 opens with a diagram of the join. The words of a sentence are chips; each drops onto the
list and either finds its polarity (green +, red −) or falls through as NA. The share of
chips that fall through is the point. Exercise 59 can reuse the bar picture of D158: words
by their contribution to the score, the forms of address at the top.

The order follows the lecture: a join, then lemmas, then reading the words behind a number,
then trusting a list. Exercise 52 ("nie" on the stop list) is the bridge already built.

## 5a. The cleaning decisions (added 2026-12-01, D166)

The author found lecture 8 incomplete without the cleaning step and its decisions. The
LADAL tutorial "Sentiment Analysis in R" (Schweinberger, 2026,
https://ladal.edu.au/tutorials/sentiment/sentiment.html) names its decisions openly: stop words
are removed for the counts, but kept when context matters, because a negator like "not"
changes a word. Lecture 7 taught the cleaning steps (exercises 51-53); for sentiment the same
steps are decided again, and each one moves the result.

Balance per 100 words (positive minus negative lexicon hits), plWordNet-emo by lemma, measured
in WSL (scratchpad recalc3.R, rule of D172, decisions as fixed in D175):

| Step | Budżet | Energia | KRS |
|---|---|---|---|
| 1. Word form as written | 0.69 | 0.95 | 0.81 |
| 2. Lemma (udpipe) | 2.10 | 2.08 | 2.13 |
| 3. Lemma, stop words removed by lemma or form (stopwords-iso) | 2.87 | 2.83 | 2.88 |
| 4. As 3, but "nie" turns the next word's sign, then leaves the count | 2.90 | 2.93 | 2.83 |
| 5. As 4, without the ten forms of address | 2.86 | 2.39 | 2.49 |

- **The stop list changes the denominator.** Removing stop words leaves fewer words, so "per
  100 words" after step 3 measures something else than before it. A silent trap of its own.
- **"nie" must stay** for step 4: the stop list of lecture 7 drops it (exercise 52). It turns
  16 lexicon hits and then leaves the count; kept as a word, its 616 occurrences would swell the
  denominator (D175). The rule sees one word back and misses 35 hits two places after "nie"
  ("nie jest rzetelny").
- **The stop list mixes lemmas and forms.** stopwords-iso has "jest", "które", "jego", which
  never occur as lemmas, so a word is a stop word when its lemma or its form is on the list.
- **udpipe splits contracted words** ("mieliście" into "mieli" and "ście") and keeps a row for
  the whole word with NA lemma and upos: 426 such rows on the day. A base-R subset on
  `upos != "PUNCT"` turns them into rows of NAs; the filter needs `!is.na(upos)` too.
- **The forms of address** are ten lemmas, "izbo" among them: udpipe lemmatises the vocative
  "Izbo" as "izbo" 96 times and as "izba" 26 times.
- **Forms of address** are a decision written down, as in exercise 59.
- **The emotion labels of plWordNet-emo need cleaning too:** the eight emotions of Plutchik
  (radość, zaufanie, strach, zaskoczenie, smutek, wstręt, złość, cieszenie się na coś
  oczekiwanego) appear with typos ("radośc"), shortened variants ("cieszenie się na",
  "zaskoczenie" beside "zaskoczenie czymś nieprzewidywanym") and an empty label in 43 454
  rows. Merging them into eight is a decision like any other.

**Trainer exercise 61, "Decyzje przed liczeniem"** (proposed): one short real speech as one
table whose columns are the steps (word, lemma, stop word?, form of address?, score, score after
"nie"), the rule of lecture 7 that a step's effect reads best as columns of one table. Then
the whole-day table above: which decision moves the balance most. Task: the balance of the
speech after the decisions, written as code that a reader can check.

## 5b. The analysis on plots (added 2026-12-01, D166)

The second missing part is the analysis itself. LADAL draws five plots; four carry over to the
Sejm and the trainer's ggplot already has what they need (`geom_col`, `position_dodge`,
`coord_flip`, `facet_wrap`, `reorder()`, `geom_line`, `scale_fill_manual`).

| LADAL | For the Sejm | Where |
|---|---|---|
| Part II, top emotive words (`facet_wrap`, `coord_flip`) | The lemmas behind the score per debate, coloured by sign; the forms of address stand out at once | Trainer 62 |
| Part III, polarity per text | Balance per debate before and after cleaning (`position_dodge`, fill = step) | Trainer 63 |
| Part IV, change along the text | Speech after speech in the KRS debate, `geom_col` in order, fill by sign: 48 of 61 speeches come out positive after every cleaning step, which says more about the method than about the debate | Trainer 63, lab 5 |
| Part I, emotion profile | Share of words per emotion per debate, after merging the labels; "pani" (245) is the top word of joy and "bardzo" (190) is in joy, sadness and disgust at once | Lab 5, lecture |
| Part V, context-aware scores (`sentimentr`) | English only; for Polish the hand rule "nie turns the sign" | Lecture, one slide |

**Trainer exercise 62, "Słowa za wynikiem na wykresie"** (proposed): real counts of the top
lemmas per debate with their sign; the student draws `geom_col()` with `coord_flip()` and
`fill` by sign, then `facet_wrap(~ debata)`.

**Trainer exercise 63, "Debaty i mowy na wykresie"** (proposed): the balance per debate after
each cleaning step as dodged bars; then the 61 speeches of the KRS debate in order. The
closing point: a method that calls 48 of 61 speeches of a heated debate positive has to be
checked by reading, which is the last part of lab 5.

## 5c. From Text Mining with R, chapter 2 (added 2026-12-01, D169)

Silge and Robinson, "Sentiment analysis with tidy data" (https://www.tidytextmining.com/sentiment),
on Jane Austen's novels with AFINN, Bing and NRC. Five points carry over.

1. **"miss" is our "pani".** The most frequent negative word of Bing in Austen is "miss"
   (1 855 times), an address to an unmarried woman. The book's fix is an own stop list:
   `bind_rows(tibble(word = c("miss"), lexicon = c("custom")), stop_words)`. One sentence in
   the lecture beside exercise 59, and in lab 5 the way to write the decision down.
2. **Two lexicons on one text.** The book: AFINN, Bing and NRC give the same shape at
   different levels, because the lexicons hold different shares of positive and negative
   words. On the Sejm (WSL, scratchpad cmp2.R):

   | Lexicon | words + / − | Budżet | Energia | KRS |
   |---|---|---|---|---|
   | plWordNet-emo | 4 402 / 9 892 | 2.10 | 2.08 | 2.13 |
   | NRC (translated) | 1 944 / 2 599 | 4.66 | 2.50 | 4.12 |

   plWordNet-emo has twice as many negative words and the Sejm still comes out positive, so
   the level is set by the text (the forms of address), not by the lexicon's balance. The
   two agree on the debates but not on single speeches: the correlation of the two balances
   over 125 speeches of at least 100 words is 0.49, and the sign agrees in 100 of them. A
   lecture slide and a lab question; the argument for exercise 63 and for reading.
3. **The canonical tidytext pattern** for a trajectory:
   `count(index = ..., sentiment) |> pivot_wider(names_from = sentiment, values_from = n,
   values_fill = 0) |> mutate(sentiment = positive - negative)`. Exercise 63 and lab 5 use it
   for speech after speech (the trainer has `pivot_wider()`), instead of `group_by()` and
   `summarise()` alone, so students meet the standard route. The book's caveat: long chunks
   average toward zero, so the size of a chunk is a decision too.
4. **The most negative unit as a ratio** (negative words / all words per chapter, with
   `semi_join()` and `left_join()`): for us the most negative speech, read afterwards. Lab 5.
5. **Word clouds** (`wordcloud`, `comparison.cloud` with `reshape2::acast`): an option in lab 5
   only; the book notes that sizes are not comparable between the two sentiments.

Not in the chapter: Polish, lemmatisation, parliamentary text; those stay as planned.

## 6. Lab 5 in RStudio (proposed)

Homework handed in as `.Rmd` and `.html`, like labs 2-4, on the lab 4 table.

1. Lemmas with `udpipe` on the 133 speeches (12 seconds), or read them from a prepared column
   (question 2).
2. The lexicon from plWordNet-emo reduced to one polarity per lemma (16 829 rows),
   prepared and shipped with the lab under CC BY 4.0, with the attribution.
3. Coverage first: what share of the words the list counts.
4. The cleaning decisions of section 5a, each written down with its effect: stop words
   with "nie" kept, the negation rule, forms of address and domain words.
5. The words behind the score as a plot (`coord_flip`, `facet_wrap` per debate).
6. Balance per 100 words per debate before and after cleaning, and speech after speech in
   the KRS debate; then read the two most negative and the two most positive speeches and
   say whether the numbers are right.
7. The emotion profile per debate after merging the emotion labels (section 5a).
8. The same balances with the NRC list beside plWordNet-emo, per debate and per speech
   (section 5c): where the two lexicons agree and where they do not.
9. The most negative speech as a ratio of negative words, then read it (section 5c); the
   words behind the score with `facet_wrap(~ debata, scales = "free_y")`; optionally a
   comparison word cloud.
10. One paragraph: what this method can and cannot say about a parliamentary debate.

## 7. The session, 90 minutes, run from the trainer (D176)

The lecture can be given straight from exercises 56-64; each opens with its scenes on the
projector, the sandbox for a question from the room, and the task for the students.

| Minutes | Exercises | Part |
|---|---|---|
| 5 | 56, scene 1 | The question: what tone do the Sejm speeches have? A lexicon knows only lemmas |
| 10 | 56 | From text to lemmas with udpipe; the contracted words and their NA rows |
| 10 | 57-58 | A lexicon is a join; coverage 1 word in 15 by lemma, 1 in 38 by form |
| 15 | 59-60 | Who is positive here: the forms of address, "nie", a list from the translator |
| 15 | 61 | The decisions before counting, one column each; why 2.49 here and 1.3 in 59; the ranking moves |
| 10 | 62-63 | The words behind the score on a plot; debates and speeches |
| 20 | 63 scene 6, 64 | Validation: the extreme speeches (below), then does the score tell the truth |
| 5 | | The lesson of the lecture: a lexicon is a join plus decisions, checked against something else; lab 5 |

Exercise 62 shows the contributions before the decisions of 61 on purpose: it is the check
that says which decisions a new corpus needs. In class it can also be shown before 61.

**Material for the validation block** (KRS debate of 2023-12-20, after all decisions):

- **Speech 7, the lowest (-3.1).** Its minuses are the topic of the debate, not its tone:
  "wyrok" 12 times and "nieważny" 8 times in the legal sense ("nieważne były też tysiące
  wyroków"). The speech is critical, but the score measures how often it names court rulings.
- **Speech 20, the highest (14.2).** One of the sharpest attacks of the day ("kolesiostwo",
  "nepotyzm", "koryto", "czekiści"). plWordNet-emo has no "kolesiostwo", "nepotyzm" or
  "czekista", and "koryto" has no sign; its pluses are "niezawisłość" (5), "niezależność" (2)
  and "prawdziwy" (2), the vocabulary of the debate.
- **The question for the room:** what would a reader score these two speeches? What would a
  lexicon need to see what the reader sees? (A list of the corpus' own topic words to set
  aside, as with the forms of address; a check against a hand-coded sample in lab 5.)

## 7a. Questions a student meets in the trainer, and their answers (D177)

Fourteen questions that come from clicking through 56-63 rather than from reading the
slides. Numbers from WSL (scratchpad q14b.R, q14c.R, q14d.R, q64.R, q64b.R), the pipeline of
D175 on the day's 133 speeches. "64" means exercise 64, "Czy wynik mówi prawdę?".

| # | Question (where it arises) | Answer | Where |
|---|---|---|---|
| 1 | The lexicon is two-thirds minuses; why are 48 of 61 speeches positive? (57, 63) | Frequency, not size: 1 404 plus hits against 806. 313 positive lemmas are hit 4.5 times each, 303 negative ones 2.7 times; the pluses are common words ("rozwiązanie" 68, "swój" 66, "zasada" 52) | 64, scenes 1-2 |
| 2 | Why 1.3 in 59 and 2.5 in 61? (59, 61) | The stop list shrinks the denominator: each decision changes what a word is | 61, scene 6 |
| 3 | Which debate is most positive, if the order changes? (61) | It depends on the decisions: Energia is first after the negation, last at the end. Differences of 0.1-0.4 are not a finding | 61, scene 7 |
| 4 | Are short speeches too unstable? (63) | Yes: 45 speeches under 150 words run from -7.4 to 14.2 (sd 4.3), 16 longer ones from -3.5 to 5.8 (sd 2.8). One word in a 100-word speech is a whole point | 64, scene 4 |
| 5 | Why drop "szanowny" and keep "niezawisłość"? (59, 63) | Without the five polar topic words 46 speeches stay positive instead of 48, so they do not make the overall tilt, but they make the extremes: speech 7 goes from -3.1 to 1.8, speech 20 from 14.2 to 7.1. Dropping them to fit an expectation is a forking path; reporting with and without is honest | 64, scene 7 |
| 6 | Is the negation worth it? (61) | A two-word window turns 45 words, not 16; most new ones are right ("nie jest rzetelny"), some wrong ("nie szanować wyroku", "nikt"). KRS 2.49 to 2.29, the order of debates unchanged. One word is kept as the simpler rule | 61, header and note |
| 7 | Why does "ktoś" have a plus? (61) | plWordNet scores senses: "ktoś" has 3 positive senses of 5 (an important person). Only 45% of the day's hits come from a lemma whose every sense has that sign; "rozwiązanie" has 3 of 6 | 64, scene 3 |
| 8 | Does the order of decisions matter? (61) | Yes: the forms of address lower KRS by 0.77 on the lemma step and by 0.33 after the stop list, which already holds "pan" and "pani" | 61, header |
| 9 | Do we drop "pani" that names a person? (59) | Yes, and it is harmless: of 641 "pan"/"pani" only 216 are vocative, but neither use carries tone. Politeness itself could be counted from `feats` ("Case=Voc") | 59, header |
| 10 | How many lemma errors like "klimatyczć"? (58) | Outright errors are rare and unmarked; `anti_join()` and the frequent unpaired words find them. A systematic case is a convention: verbal nouns get the verb's lemma ("łamania" is "łamać") | 58, header and note |
| 11 | Compared with what? (60, 63) | A second lexicon agrees only moderately: NRC against plWordNet, r = 0.57 over 61 speeches; NRC makes 56 positive. Agreement of two lexicons with the same bias is not validity; a hand-coded sample is (lab 5) | 64, scene 6, task, note |
| 12 | What does the balance measure? (63) | Mostly the topic vocabulary and politeness: the insults of speech 20 are not in the lexicon ("nepotyzm" 4 times on the day, "kolesiostwo" and "czekista" once) | 63, 64 note |
| 13 | Why is irony invisible? (all) | The lexicon scores words, not intent. The only "brawo" of the day is ironic and conditional ("Wtedy bym brawo bił, jakby pan mówił o demokracji") and has no sign anyway; "dziękować", 128 times, has none either | 64 note, here |
| 14 | Speeches or speakers? (63) | 61 speeches by 46 people, ten speak more than once; two Bodnars (Izabela, speech 20, and the minister Adam, speech 48). A surname is not an id | 64, scene 5 |

## 8. Installation and hosting

- `udpipe` is on CRAN with Windows binaries; the Polish model is 25.5 MB, downloaded once
  per computer by `udpipe_download_model("polish-pdb")`, licence CC BY-NC-SA 4.0 (teaching
  is non-commercial). On the lab computers this needs a check, like lab 4's packages.
- The reduced lexicon (lemma, polarity) is small and CC BY 4.0: it can go into the public
  repo next to the lab with the attribution line.
- On this PC compiled packages run only in WSL (Smart App Control); a compiler
  (`build-essential`) was installed in WSL on 2026-11-30 to build udpipe.

## 9. Questions for the author

**Answered 2026-11-30: the author took every recommendation** (plWordNet-emo with the
twice-as-many rule, a `lemat` column in the lab 5 table plus udpipe live on one speech,
exercises 57-59 with the join diagram, the session layout, lab 5 as homework).


1. **The lexicon:** plWordNet-emo, with one polarity per lemma as in section 2? The NRC list
   only as the warning of exercise 60?
2. **Lemmas in the lab:** students run udpipe (25.5 MB model on every computer, 12 seconds),
   or the lab 5 table ships with a `lemat` column and udpipe is shown live on one speech?
   Recommended: the column, plus the live demo.
3. **The four exercises 57-59** of section 5, and the join diagram in 56?
4. **The session layout** of section 7, and lab 5 as homework?
5. **The polarity rule** (positive when positive annotations are at least twice the
   negative ones): keep it simple like this, or use only the strong annotations (`+ s`,
   `- s`)?

## 10. Order of work

1. ~~The author answers section 9.~~ Answered 2026-11-30 (D159).
2. The reduced lexicon and the lemmatised table, built by a script kept with the lab tools.
3. ~~Exercises 57-59 on sentences from the corpus, one at a time, each shown before the next.~~
   Done (D160-D163). Reviewed against lecture 7's problems (D164, D165).
3a. ~~Exercises 61-62 (sections 5a, 5b): cleaning decisions as one table, the words behind the
   score on a plot, debates and speeches on plots; one at a time.~~ Done (D167, D168, D170).
4. The key of lab 5 in WSL, then the lab page, starter and data.
5. The lecture `.Rmd`, knitted and annotated.
6. Solve as a student; publish.
