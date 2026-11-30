# Session 8: the sentiment of the Sejm debates

Plan accepted by the author on 2026-11-30 (D159): every recommendation of section 9. Session 8 is sentiment only (D147); the cleaning first
planned for it went to lecture 7 (`docs/lecture-8-design.md` keeps that plan under its old
name). Input: the lab 4 table `sejm_mowy.csv`, 133 speeches of the Sejm sitting of
2023-12-20 (D143).

Numbers below were computed on 2026-11-30 in WSL R 4.5.2 with udpipe 0.8.16 (model
`polish-pdb-ud-2.5-191206`), syuzhet 1.0.7, tidytext 0.4.2 and plWordNet-emo
(scripts `sent1.R`-`sent3.R` in the scratchpad and in `~/sent8` in WSL; not in the repo).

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

From plWordNet-emo one polarity per lemma: positive when positive annotations are at least
twice the negative ones, negative the other way round, otherwise none. That gives **16 829
lemmas with a polarity** (5 516 positive, 11 313 negative) out of 60 159. The list holds
base forms ("dobry"), not the forms in the text ("dobrych").

## 3. What the numbers show

| Step | Words counted | Share of 40 899 tokens |
|---|---|---|
| Join on the word form as written | 1 455 | 3.6% |
| Join on the lemma (udpipe, 12 seconds for all 133 speeches) | 4 683 | 11.5% |
| Lemma, without forms of address and domain words | 3 298 | 8.1% |

- **Nine words in ten are never counted.** `inner_join()` drops them without a word.
- **Lemmas triple the coverage.** "dobrych", "dobrym" and "dobrymi" match "dobry" only
  through the lemma. Some words are missing from the list altogether ("kłamstwo",
  "sukces").
- **The most "positive" words are forms of address.** Top positive lemmas: "pani" 245,
  "wysoki" 180 (from "Wysoka Izbo"), "złoty" 111 (the currency), "szanowny" 95. Forms of
  address are 16% of all positive hits. Without them the balance per 100 words falls from
  4.5 to 3.3 in every debate.
- **The most "negative" words are the domain.** "wyrok" 82 (a court ruling, in the KRS
  debate), "poprawka" 19 (an amendment), and function words the list marks: "aby" 56, "raz"
  48, "gdzie" 21.
- **All debates come out positive and alike.** Balance per 100 words (positive minus
  negative), full list: Budżet 4.45, Energia 3.96, KRS 4.57. After removing address and
  domain words: 2.97, 2.23, 2.52. The ordering is fragile; the level is mostly the list.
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
| A lexicon is a join | `inner_join()` keeps 1 word in 9; the rest vanish | `left_join()` beside it: NA where the list says nothing |
| Form, not lemma | "dobrych" is not "dobry" | the same words joined by `slowo` and by `lemat` |
| The list does not know the Sejm | "pani", "wysoki", "szanowny" positive; "wyrok" negative | the words behind the score, then an own exclusion list |
| "nie" was removed | the stop list of lecture 7 drops it | one sentence scored with and without the stop list |
| A translated list | "nie" negative, "że" positive | the top words of the NRC list on the same speeches |
| Sum against rate | long speeches weigh more | the same rule as exercise 50: per 100 words |

## 5. Trainer exercises (proposed: four, lecture 8, a new module 14 "Wydźwięk")

Each on a few real words: a sentence or two from the transcript, the lemmas udpipe gave
them, and the polarity plWordNet-emo gives those lemmas. The engine has every join already
(module 9, exercise "joining"); no new R functions are needed.

| # | Title (draft) | One idea | Silent trap | Task (draft) |
|---|---|---|---|---|
| 56 | Słownik to złączenie | A score is a join of words to a list | `inner_join()` keeps only the words on the list; the rest vanish | What share of the words did the list count? (`left_join()`, `is.na()`) |
| 57 | Forma czy lemat | Join on the lemma, not on the form | "dobrych" is not "dobry"; 3.6% against 11.5% of the words | Count the hits joined on `lemat` |
| 58 | Kto tu jest pozytywny? | Look at the words behind a score | "pani", "wysoki", "szanowny" make the Sejm positive | The balance per 100 words without the forms of address |
| 59 | Lista z tłumacza | A lexicon must be checked before it is trusted | the translated NRC list: "nie" negative, "że" positive | Which of two lists counts function words? (or: score one sentence with and without "nie") |

**A picture, not code, where the stage would explain the scaffolding** (D157, D158): exercise
56 opens with a diagram of the join. The words of a sentence are chips; each drops onto the
list and either finds its polarity (green +, red −) or falls through as NA. The share of
chips that fall through is the point. Exercise 58 can reuse the bar picture of D158: words
by their contribution to the score, the forms of address at the top.

The order follows the lecture: a join, then lemmas, then reading the words behind a number,
then trusting a list. Exercise 52 ("nie" on the stop list) is the bridge already built.

## 6. Lab 5 in RStudio (proposed)

Homework handed in as `.Rmd` and `.html`, like labs 2-4, on the lab 4 table.

1. Lemmas with `udpipe` on the 133 speeches (12 seconds), or read them from a prepared column
   (question 2).
2. The lexicon from plWordNet-emo reduced to one polarity per lemma (16 829 rows),
   prepared and shipped with the lab under CC BY 4.0, with the attribution.
3. Coverage first: what share of the words the list counts.
4. The words behind the score; an own list of forms of address and domain words, written
   down as a decision.
5. Balance per 100 words per debate and per speaker group; then read the two most negative
   and the two most positive speeches and say whether the numbers are right.
6. One paragraph: what this method can and cannot say about a parliamentary debate.

## 7. The session, 90 minutes (proposed)

| Minutes | Part |
|---|---|
| 10 | Why sentiment, and what a lexicon is |
| 15 | The join and coverage: 1 word in 9 |
| 15 | Lemmas with udpipe, live on one speech |
| 20 | The words behind the score: forms of address, domain words, a translated list |
| 15 | Debates compared per 100 words, and reading the extreme speeches |
| 15 | Lab 5 start; project milestone "topic and data" (lecture 7, section 11) |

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
exercises 56-59 with the join diagram, the session layout, lab 5 as homework).


1. **The lexicon:** plWordNet-emo, with one polarity per lemma as in section 2? The NRC list
   only as the warning of exercise 59?
2. **Lemmas in the lab:** students run udpipe (25.5 MB model on every computer, 12 seconds),
   or the lab 5 table ships with a `lemat` column and udpipe is shown live on one speech?
   Recommended: the column, plus the live demo.
3. **The four exercises 56-59** of section 5, and the join diagram in 56?
4. **The session layout** of section 7, and lab 5 as homework?
5. **The polarity rule** (positive when positive annotations are at least twice the
   negative ones): keep it simple like this, or use only the strong annotations (`+ s`,
   `- s`)?

## 10. Order of work

1. ~~The author answers section 9.~~ Answered 2026-11-30 (D159).
2. The reduced lexicon and the lemmatised table, built by a script kept with the lab tools.
3. ~~Exercises 56-59 on sentences from the corpus, one at a time, each shown before the next.~~
   Done (D160-D163).
4. The key of lab 5 in WSL, then the lab page, starter and data.
5. The lecture `.Rmd`, knitted and annotated.
6. Solve as a student; publish.
