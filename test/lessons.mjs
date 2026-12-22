/**
 * Lesson validation.
 *
 * Lessons are content, and content rots quietly: a renamed column, a chip that no
 * longer runs, a task whose own solution stopped working after an engine change.
 * This suite runs every piece of code every lesson contains, so that failure is loud.
 *
 * For each lesson it checks that:
 *   - the shape is complete (scenes, sandbox, task)
 *   - the text stays short: one sentence per scene, budgets per field (decision D12)
 *   - every scene runs, its pre-selected expression exists, its "click me" is in the code
 *   - the sandbox and every one-click variant run
 *   - the lesson's own solution passes its own check, and the starter does not
 *   - anticipated wrong answers are diagnosed into the intended message
 *   - `**bold**` and `code` markup is balanced everywhere
 */

import { LESSONS, lessonsByLecture } from '../src/lessons/index.js';
import { withKeep, valuesEqual } from '../src/lessons/schema.js';
import { RSession } from '../src/core/session.js';
import { surveyData, PICTURE_KINDS } from '../src/ui/viz/survey.js';
import { windowData, WINDOW_STEPS } from '../src/ui/viz/window.js';
import { ratioData, RATIO_STEPS } from '../src/ui/viz/ratio.js';
import { lexiconData, LEXICON_STEPS } from '../src/ui/viz/lexicon.js';
import { topicsData, TOPIC_STEPS } from '../src/ui/viz/topics.js';
import { gibbsData, GIBBS_MODES } from '../src/ui/viz/gibbs.js';
import { verbStages } from '../src/ui/viz/before-after.js';
import { numbersMatch } from './numbers.mjs';

/** Code compared without its layout: a pipeline may be typed on one line or several. */
const squash = (code) => String(code).replace(/\s+/g, '');

let passed = 0;
const failures = [];
const check = (name, fn) => {
  try {
    const problem = fn();
    if (problem) failures.push(`${name}: ${problem}`);
    else passed++;
  } catch (e) {
    failures.push(`${name}: threw ${e.stack?.split('\n')[0] || e.message}`);
  }
};

/** Run code in a quiet session that already has the lesson's data. */
function attempt(lesson, code) {
  const session = new RSession({ trace: false, persist: true });
  const setup = session.run(lesson.setup);
  if (!setup.ok) throw new Error(`setup failed: ${setup.error.message}`);
  const run = session.run(code);
  return { run, session };
}

/** Run code the way the live code box does: traced, with an evaluation log. */
function live(lesson, code) {
  const session = new RSession();
  if (lesson.setup) session.run(lesson.setup, { trace: false });
  return session.run(code);
}

/** A lesson's tasks: the one that counts and, where there is one, the extra one (D41). */
const tasksOf = (lesson) => [['task', lesson.task], ['extra', lesson.extra]].filter(([, tk]) => tk);

/** Length a student reads: markup characters do not count. */
const visible = (s) => String(s).replace(/\*\*|`/g, '').length;

/**
 * "Less text" as a rule rather than a wish. A scene says where to look, in one
 * sentence; the picture explains. Budgets are characters of visible text.
 */
const BUDGET = { title: 32, say: 90, prompt: 130, hint: 110, message: 130, success: 60, note: 120, term: 190 };

// Numbers the texts state, each with the code that proves it on the lesson's data.
// A success message once said "Cztery osoby" where the data gives five: text and
// data are written apart, so nothing else would notice them drifting apart.
const FACTS = {
  recoding: [['**3 osoby** mają 40+', 'sum(ankieta$wiek >= 40, na.rm = TRUE)', 3], ['osoba 6', 'which(is.na(ankieta$wiek))', 6], ['Osoba 6', 'sum(is.na(ankieta$wiek)) + 5', 6]],
  'missing-data': [['wychodzi **25**', 'mean(ankieta$ocena, na.rm = TRUE)', 25],
    ['wynosi 3.86', 'round(mean(ankieta$ocena[ankieta$ocena != 99], na.rm = TRUE), 2)', 3.86],
    ['6 zamiast 7', 'sum(!is.na(ankieta$wiek) & !is.na(ankieta$ocena) & ankieta$ocena != 99)', 6],
    ['zamiast 7', 'sum(!is.na(ankieta$ocena) & ankieta$ocena != 99)', 7],
    ['Gdańsk 75% z czterech', 'sum(ankieta$miasto == "Gdańsk" & !is.na(ankieta$ocena) & ankieta$ocena != 99)', 4]],
  percentages: [['„dobra” to 50%', 'sum(ankieta$opinia == "dobra", na.rm = TRUE) / nrow(ankieta) * 100', 50],
    ['8 odpowiedzi', 'sum(!is.na(ankieta$opinia))', 8], ['nie 10 osób', 'nrow(ankieta)', 10],
    ['62.5%', 'sum(ankieta$opinia == "dobra", na.rm = TRUE) / sum(!is.na(ankieta$opinia)) * 100', 62.5],
    ['40% to Kraków', 'sum(ankieta$opinia == "dobra" & ankieta$miasto == "Kraków", na.rm = TRUE) / nrow(ankieta) * 100', 40],
    ['W Krakowie to 4 z 6', 'sum(ankieta$miasto == "Kraków")', 6],
    ['jedna osoba z trzech', 'sum(ankieta$miasto == "Gdańsk" & !is.na(ankieta$opinia))', 3]],
  crosstab: [['Pary Warszawa i M', 'sum(ankieta$miasto == "Warszawa" & ankieta$plec == "M")', 0],
    ['trzy miasta', 'length(unique(ankieta$miasto))', 3], ['to 10', 'nrow(ankieta)', 10]],
  battery: [['Cztery instytucje', 'ncol(ankieta) - 2', 4], ['Cztery średnie', 'ncol(ankieta) - 2', 4],
    ['Kobiety ufają najmniej sejmowi', 'which.min(c(mean(ankieta$sad[ankieta$plec == "K"]), mean(ankieta$policja[ankieta$plec == "K"]), mean(ankieta$sejm[ankieta$plec == "K"]), mean(ankieta$media[ankieta$plec == "K"])))', 3],
    ['mężczyźni mediom', 'which.min(c(mean(ankieta$sad[ankieta$plec == "M"]), mean(ankieta$policja[ankieta$plec == "M"]), mean(ankieta$sejm[ankieta$plec == "M"]), mean(ankieta$media[ankieta$plec == "M"])))', 4],
    ['na dole są media', 'which.min(c(mean(ankieta$sad), mean(ankieta$policja), mean(ankieta$sejm), mean(ankieta$media)))', 4],
    ['tylko 4 osoby', 'sum(ankieta$plec == "K")', 4], ['tylko 4 osoby', 'sum(ankieta$plec == "M")', 4],
    ['Policji ufa 75%', 'mean(ankieta$policja >= 4) * 100', 75], ['mediom nikt', 'sum(ankieta$media >= 4)', 0]],
  'plot-count': [['Słupek 15', 'sum(ankieta$ocena[ankieta$miasto == "Kraków"])', 15],
    ['Pięć kobiet', 'sum(ankieta$plec == "K")', 5], ['pięciu mężczyzn', 'sum(ankieta$plec == "M")', 5]],
  'plot-fill': [['To trzy osoby', 'sum(ankieta$miasto == "Warszawa")', 3]],
  'model-data': [['**99**', 'max(badanie$godziny, na.rm = TRUE)', 99],
    ['+0.41 na rok', 'round(coef(lm(godziny ~ wiek, data = badanie))[["wiek"]], 2)', 0.41],
    ['**-0.124** h na rok', 'round(coef(lm(godziny ~ wiek, data = badanie |> mutate(godziny = na_if(godziny, 99))))[["wiek"]], 3)', -0.124],
    ['na 18 osobach', 'nobs(lm(godziny ~ wiek, data = badanie |> mutate(godziny = na_if(godziny, 99))))', 18],
    ['a nie +0.41', 'round(coef(lm(godziny ~ wiek, data = badanie))[["wiek"]], 2)', 0.41],
    ['doba ma 24', '24', 24]],
  'model-cor': [['**-0.762**', 'round(cor(czyste$wiek, czyste$godziny, use = "complete.obs"), 3)', -0.762],
    ['Dobrze, -0.762', 'round(cor(czyste$wiek, czyste$godziny, use = "complete.obs"), 3)', -0.762],
    ['**-0.02**', 'round(cor(czyste$wiek, czyste$sen), 2)', -0.02],
    ['**-0.01**', 'round(cor(czyste$wiek, czyste$dochod), 2)', -0.01],
    ['do 40, potem', 'czyste$wiek[which.max(czyste$dochod)] <= 43 && czyste$wiek[which.max(czyste$dochod)] >= 38', true],
    ['tu **0.581**', 'round(cor(czyste$wiek, czyste$godziny, use = "complete.obs")^2, 3)', 0.581],
    ['to **R²**', 'round(summary(lm(godziny ~ wiek, data = czyste))$r.squared, 3)', 0.581]],
  'model-line': [['nie ma 0 lat', 'min(ankieta$wiek) > 0', true],
    ['-3.68', 'round(coef(lm(godziny ~ wiek, data = ankieta))[["wiek"]] * 30, 2)', -3.68],
    ['o 3.68 godziny', 'round(-coef(lm(godziny ~ wiek, data = ankieta))[["wiek"]] * 30, 2)', 3.68],
    ['tych 20 osób', 'nrow(ankieta)', 20]],
  'model-residuals': [['**41.6**', 'round(sum(residuals(lm(godziny ~ wiek, data = ankieta))^2), 1)', 41.6],
    ['**48.6**', 'round(sum((ankieta$godziny - (8 - 0.1 * ankieta$wiek))^2), 1)', 48.6],
    ['wiersz 11', 'as.numeric(which.min(residuals(lm(godziny ~ wiek, data = ankieta))))', 11],
    ['26 lat', 'ankieta$wiek[11]', 26], ['3 h)', 'ankieta$godziny[11]', 3],
    ['5.06 h', 'round(fitted(lm(godziny ~ wiek, data = ankieta))[[11]], 2)', 5.06],
    ['Reszta -2.06', 'round(residuals(lm(godziny ~ wiek, data = ankieta))[[11]], 2)', -2.06],
    ['wiersze 18 i 20', 'sum(which(ankieta$godziny == min(ankieta$godziny)) == c(18, 20))', 2]],
  "model-predict": [["**-2.8 h**", "round(predict(lm(godziny ~ wiek, data = ankieta), data.frame(wiek = 90)), 1)", -2.8],
    ["5.18", "round(predict(lm(godziny ~ wiek, data = ankieta), data.frame(wiek = 25)), 2)", 5.18],
    ["2.73", "round(predict(lm(godziny ~ wiek, data = ankieta), data.frame(wiek = 45)), 2)", 2.73],
    ["0.27 godziny", "round(predict(lm(godziny ~ wiek, data = ankieta), data.frame(wiek = 65)), 2)", 0.27],
    ["mniej niż 1 h", "min(ankieta$godziny)", 1],
    ["30 internautów", "nrow(ess)", 30],
    ["**2.6 minuty**", "round(-coef(lm(minuty ~ wiek, data = ess))[[2]], 1)", 2.6],
    ["**278,", "round(predict(lm(minuty ~ wiek, data = ess), data.frame(wiek = 20)))", 278],
    ["225 i", "round(predict(lm(minuty ~ wiek, data = ess), data.frame(wiek = 40)))", 225],
    ["173**", "round(predict(lm(minuty ~ wiek, data = ess), data.frame(wiek = 60)))", 173],
    ["**241 minut**", "round(max(abs(residuals(lm(minuty ~ wiek, data = ess)))))", 241]],
  "model-groups": [["o 0.5 h więcej", "round(coef(lm(godziny ~ plec, data = ankieta))[[2]], 4)", 0.5],
    ["średnia kobiet, 4.0", "mean(ankieta$godziny[ankieta$plec == \"K\"])", 4],
    ["najwyżej, +2.5", "round(coef(lm(zadowolenie ~ factor(wyksztalcenie), data = oceny))[[2]], 4)", 2.5],
    ["Najwyżej wypada wykształcenie średnie", "which.max(coef(lm(zadowolenie ~ factor(wyksztalcenie), data = oceny))[2:3])", 1]],
  "model-summary": [["-0.124 h na rok", "round(coef(lm(godziny ~ wiek, data = ankieta))[2], 3)", -0.124],
    ["**p** = 0.000378", "round(coef(summary(lm(godziny ~ wiek, data = ankieta)))[8] * 1e6)", 378],
    ["p = 0.117", "round(coef(summary(lm(godziny ~ wiek, data = ankieta[1:8, ])))[8], 3)", 0.117],
    ["R² = **0.58**", "round(summary(lm(godziny ~ wiek, data = ankieta))$r.squared, 2)", 0.58],
    ["**3 wiersze**", "sum(is.na(ankieta$godziny))", 3],
    ["17 osobach", "nobs(lm(godziny ~ wiek, data = ankieta))", 17],
    ["nie na 20", "nrow(ankieta)", 20],
    ["Dobrze, 17 osób", "nobs(lm(godziny ~ wiek, data = ankieta))", 17]],
  "model-control": [["o **2.3 h** dłużej", "round(-coef(lm(godziny ~ plec, data = siec))[[2]], 1)", 2.3],
    ["o **20 lat** młodsze", "round(coef(lm(wiek ~ plec, data = siec))[[2]])", 20],
    ["do **0.08 h**", "round(coef(lm(godziny ~ plec + wiek, data = siec))[[2]], 2)", 0.08],
    ["Dobrze, 0.08 h", "round(coef(lm(godziny ~ plec + wiek, data = siec))[[2]], 2)", 0.08]],
  'str-table': [['Jest ich **5**', 'sum(str_count(str_to_lower(mowy$tekst), "\\\\bpolsk") > 0)', 5],
    ['KRS ma **3** trafienia', 'sum(str_count(str_to_lower(mowy$tekst), "\\\\bpolsk")[mowy$debata == "KRS"])', 3],
    ['Energia **2**', 'sum(str_count(str_to_lower(mowy$tekst), "\\\\bpolsk")[mowy$debata == "Energia"])', 2],
    ['KRS ma **50** słów', 'sum(str_count(mowy$tekst, "\\\\S+")[mowy$debata == "KRS"])', 50],
    ['Energia **28**', 'sum(str_count(mowy$tekst, "\\\\S+")[mowy$debata == "Energia"])', 28],
    ['7.1 wobec 6.0', 'round(100 * sum(str_count(str_to_lower(mowy$tekst), "\\\\bpolsk")[mowy$debata == "Energia"]) / sum(str_count(mowy$tekst, "\\\\S+")[mowy$debata == "Energia"]), 1)', 7.1],
    ['KRS 6.0, Energia 7.1', 'round(100 * sum(str_count(str_to_lower(mowy$tekst), "\\\\bpolsk")[mowy$debata == "KRS"]) / sum(str_count(mowy$tekst, "\\\\S+")[mowy$debata == "KRS"]), 1)', 6],
    ['KRS **129** trafień', 'caly$hit[caly$debata == "KRS"]', 129],
    ['1000 słów 6.1', 'round(1000 * caly$hit[1] / caly$slowa[1], 1)', 6.1],
    ['wobec **7.7**', 'round(1000 * caly$hit[2] / caly$slowa[2], 1)', 7.7]],
  'str-clean': [['Zostało **31** słów', 'sum(str_count(str_remove_all(sejm$mowa, "\\\\(.*\\\\)"), "\\\\S+"))', 31],
    ['a powinno 37', 'sum(str_count(str_remove_all(sejm$mowa, "\\\\([^)]*\\\\)"), "\\\\S+"))', 37],
    ['Dobrze, 37 słów', 'sum(str_count(str_remove_all(sejm$mowa, "\\\\([^)]*\\\\)"), "\\\\S+"))', 37]],
  'str-pattern': [['trafia **10** fragmentów z 12', 'sum(str_detect(str_to_lower(sejm$fragment), "sąd"))', 10],
    ['Zostaje **7** fragmentów', 'sum(str_detect(str_to_lower(sejm$fragment), "\\\\bsąd"))', 7],
    ['zostają **2**', 'sum(str_detect(str_to_lower(sejm$fragment), "\\\\bsąd\\\\b"))', 2],
    ['też **7**', 'sum(str_detect(sejm$fragment, "\\\\b[Ss]ąd"))', 7],
    ['Dobrze, 7 fragmentów', 'sum(str_detect(str_to_lower(sejm$fragment), "\\\\bsąd"))', 7],
    ['Trzy fałszywe trafienia', 'sum(str_detect(str_to_lower(sejm$fragment), "sąd")) - sum(str_detect(str_to_lower(sejm$fragment), "\\\\bsąd"))', 3]],
  'str-detect': [['liczbę zdań: **3**', 'sum(str_detect(sejm$zdanie, "sąd"))', 3],
    ['mówi **5** zdań z 8', 'sum(str_detect(str_to_lower(sejm$zdanie), "sąd"))', 5],
    ['Czwarte ma ich **2**', 'str_count(str_to_lower(sejm$zdanie), "sąd")[4]', 2],
    ['Dobrze, 6 razy', 'sum(str_count(str_to_lower(sejm$zdanie), "sąd"))', 6],
    ['w 5 zdaniach z 8', 'sum(str_detect(str_to_lower(sejm$zdanie), "sąd"))', 5]],
  'model-cv': [['o **116**', 'set.seed(7); nr <- sample(nrow(ess), 20); u <- ess[nr, ]; t2 <- ess[-nr, ]; m <- lm(minuty ~ wiek, data = u); round(sqrt(mean((t2$minuty - predict(m, t2))^2)))', 116],
    ['po 6 osób', 'set.seed(2); ess$czesc <- sample(rep(1:5, 6)); as.numeric(max(table(ess$czesc)))', 6],
    ['o **147** minut', 'set.seed(2); ess$czesc <- sample(rep(1:5, 6)); u <- ess |> filter(czesc != 1); t2 <- ess |> filter(czesc == 1); m <- lm(minuty ~ wiek, data = u); round(sqrt(mean((t2$minuty - predict(m, t2))^2)))', 147],
    ['Prosta z 24 osób', 'set.seed(2); ess$czesc <- sample(rep(1:5, 6)); nrow(ess |> filter(czesc != 1))', 24],
    ['to **104** minuty', 'set.seed(2); ess$czesc <- sample(rep(1:5, 6)); w <- sapply(1:5, function(k) { u <- ess |> filter(czesc != k); t2 <- ess |> filter(czesc == k); m <- lm(minuty ~ wiek, data = u); sqrt(mean((t2$minuty - predict(m, t2))^2)) }); round(mean(w))', 104], ['średnio **128**', 'set.seed(2); ess$czesc <- sample(rep(1:5, 6)); w <- sapply(1:5, function(k) { u <- ess |> filter(czesc != k); t2 <- ess |> filter(czesc == k); m <- lm(minuty ~ poly(wiek, 5), data = u); sqrt(mean((t2$minuty - predict(m, t2))^2)) }); round(mean(w))', 128],
    ['daje 125 minut', 'set.seed(2); ess$czesc <- sample(rep(1:5, 6)); w <- sapply(1:5, function(k) { u <- ess |> filter(czesc != k); t2 <- ess |> filter(czesc == k); m <- lm(minuty ~ wiek, data = u); sqrt(mean((t2$minuty - predict(m, t2))^2)) }); round(w[3])', 125]],
  'model-overfit': [['R² **0.35**', 'set.seed(2); nr <- sample(nrow(ess), 20); u <- ess[nr, ]; t2 <- ess[-nr, ]; m1 <- lm(minuty ~ wiek, data = u); m5 <- lm(minuty ~ poly(wiek, 5), data = u); round(summary(m5)$r.squared, 2)', 0.35], ['u prostej 0.25', 'set.seed(2); nr <- sample(nrow(ess), 20); u <- ess[nr, ]; t2 <- ess[-nr, ]; m1 <- lm(minuty ~ wiek, data = u); m5 <- lm(minuty ~ poly(wiek, 5), data = u); round(summary(m1)$r.squared, 2)', 0.25],
    ['pomyłka **88**', 'set.seed(2); nr <- sample(nrow(ess), 20); u <- ess[nr, ]; t2 <- ess[-nr, ]; m1 <- lm(minuty ~ wiek, data = u); m5 <- lm(minuty ~ poly(wiek, 5), data = u); round(sqrt(mean(residuals(m5)^2)))', 88], ['0.25 i 94', 'set.seed(2); nr <- sample(nrow(ess), 20); u <- ess[nr, ]; t2 <- ess[-nr, ]; m1 <- lm(minuty ~ wiek, data = u); m5 <- lm(minuty ~ poly(wiek, 5), data = u); round(sqrt(mean(residuals(m1)^2)))', 94],
    ['o **145** minut', 'set.seed(2); nr <- sample(nrow(ess), 20); u <- ess[nr, ]; t2 <- ess[-nr, ]; m1 <- lm(minuty ~ wiek, data = u); m5 <- lm(minuty ~ poly(wiek, 5), data = u); round(sqrt(mean((t2$minuty - predict(m5, t2))^2)))', 145],     ['prosta o 131', 'set.seed(2); nr <- sample(nrow(ess), 20); u <- ess[nr, ]; t2 <- ess[-nr, ]; m1 <- lm(minuty ~ wiek, data = u); m5 <- lm(minuty ~ poly(wiek, 5), data = u); round(sqrt(mean((t2$minuty - predict(m1, t2))^2)))', 131]],
  'txt-tokens': [['Mamy **41**', 'length(unlist(str_split(sejm$mowa, "[[:space:]]+")))', 41],
    ['jest **36**', 'length(unique(unlist(str_split(sejm$mowa, "[[:space:]]+"))))', 36],
    ['słowo: **35**', 'length(unique(str_to_lower(unlist(str_split(sejm$mowa, "[[:space:]]+")))))', 35],
    ['Z trzech myślników', 'sum(str_remove_all(str_to_lower(unlist(str_split(sejm$mowa, "[[:space:]]+"))), "^[[:punct:]]+|[[:punct:]]+$") == "")', 3],
    ['33 różne słowa', 'x <- str_remove_all(str_to_lower(unlist(str_split(sejm$mowa, "[[:space:]]+"))), "^[[:punct:]]+|[[:punct:]]+$"); length(unique(x[x != ""]))', 33],
    ['z 41', 'length(unlist(str_split(sejm$mowa, "[[:space:]]+")))', 41]],
  'txt-stop': [['aż 3 razy', 'max(table(mowy$slowo))', 3], ['**12** słów', 'sum(!mowy$slowo %in% c("na", "to", "się", "nie", "ma", "w", "i", "z", "że", "jest", "tak", "bardzo", "dobrze"))', 12],
    ['z 20', 'nrow(mowy)', 20], ['40% tekstu', 'mean(mowy$slowo %in% c("na", "to", "się", "nie", "ma", "w", "i", "z", "że", "jest", "tak", "bardzo", "dobrze")) * 100', 40],
    ['Zostało 10 słów', 'sum(!mowy$slowo %in% c("na", "to", "się", "ma", "w", "i", "z", "że", "jest", "tak", "bardzo", "dobrze", "panie", "marszałku", "wysoka", "izbo"))', 10]],
  'txt-forms': [['tylko **13** razy', 'formy$n[formy$slowo == "sąd"]', 13], ['**365** słów', 'sum(formy$n)', 365],
    ['Padło 135 razy', 'formy$n[formy$slowo == "sądownictwa"]', 135],
    ['padł 194 razy', 'sum(formy$n[!str_detect(formy$slowo, "^sądow")])', 194], ['a nie 13', 'formy$n[formy$slowo == "sąd"]', 13]],
  'txt-window': [['na czterech zdaniach', '4', 4],
    ['**3** razy na 3', 'sum(tekst$slowo == "konstytucyjny" & tekst$okno)', 3],
    ['**9 z 33** słów', 'sum(tekst$okno)', 9], ['z 33', 'nrow(tekst)', 33],
    ['pada 3 razy', 'sum(tekst$slowo == "konstytucyjny")', 3],
    ['= **0.8** raza', 'round(sum(tekst$slowo == "konstytucyjny") * sum(tekst$okno) / nrow(tekst), 1)', 0.8],
    ['Stoi 3 razy', 'sum(tekst$slowo == "konstytucyjny" & tekst$okno)', 3],
    ['E11 = 0.55', 'round(sum(tekst$slowo == "krs") * sum(tekst$okno) / nrow(tekst), 2)', 0.55]],
  'sent-speeches': [['pierwsze **20** mów', 'length(unique(glosy$mowa))', 20],
    ['**15** z 20', 'p <- glosy$n[glosy$wydzwiek == "plus"]; m <- glosy$n[glosy$wydzwiek == "minus"]; sum(p > m)', 15],
    ['mowa, **7**', 'p <- glosy$n[glosy$wydzwiek == "plus"]; m <- glosy$n[glosy$wydzwiek == "minus"]; s <- glosy$slowa[glosy$wydzwiek == "plus"]; which.min((p - m) / s)', 7],
    ['Mowa 20 to', 'p <- glosy$n[glosy$wydzwiek == "plus"]; m <- glosy$n[glosy$wydzwiek == "minus"]; s <- glosy$slowa[glosy$wydzwiek == "plus"]; which.max((p - m) / s)', 20],
    ['„wyrok” 12 razy', 'slowa7$ile[slowa7$lemat == "wyrok"]', 12],
    ['na 100 słów', '100', 100]],
  'topic-intro': [['tu **k = 2**', 'max(zdania$temat)', 2],
    ['to 43%', 'round(100 * (sum(zdania$zdanie == 1 & zdania$temat == 1) + 1) / (sum(zdania$zdanie == 1) + 2))', 43],
    ['2 z 5 słów zdania 1', 'sum(zdania$zdanie == 1 & zdania$temat == 1)', 2],
    ['z 5 słów zdania 1', 'sum(zdania$zdanie == 1)', 5],
    ['14 słów z 24', 'sum(zdania$temat == 1)', 14],
    ['z 24', 'nrow(zdania)', 24],
    ['laboratorium 4', '4', 4]],
  'qca-table': [['Bogatych i stabilnych krajów jest 8', 'sum(LR$DEV > 550 & LR$STB < 10)', 8]],
  'qca-necessary': [['na te 8 krajów', 'sum(LR$SURV > 0)', 8],
    ['daje udział: 1', 'mean(LR$DEV[LR$SURV > 0] > 550)', 1],
    ['Dla `URB` tylko 0,5', 'mean(LR$URB[LR$SURV > 0] > 50)', 0.5],
    ['ma 13 z 18', 'sum(LR$LIT > 75)', 13]],
  'qca-sufficient': [['Przetrwała w 8 z 10', 'sum(LR$SURV[LR$DEV > 550] > 0)', 8],
    ['czyli 0,8', 'mean(LR$SURV[LR$DEV > 550] > 0)', 0.8],
    ['spójność 1', 'mean(LR$SURV[LR$DEV > 550 & LR$STB < 10] > 0)', 1],
    ['Tu 8 z 8', 'sum(LR$DEV > 550 & LR$STB < 10 & LR$SURV > 0)', 8],
    ['równo 10 rządów', 'LR$STB[LR$kraj == "AU"]', 10],
    ['spójność to 0,89', 'round(mean(LR$SURV[LR$DEV > 550 & LR$STB <= 10] > 0), 2)', 0.89],
    ['0,73: sama stabilność', 'round(mean(LR$SURV[LR$STB < 10] > 0), 2)', 0.73]],
  'qca-truth': [['tylko w 6 z nich', 'nrow(count(data.frame(a = LR$DEV > 550, b = LR$URB > 50, c = LR$STB < 10), a, b, c))', 6],
    ['= 8 kombinacji', '2 * 2 * 2', 8],
    ['kraje są w 9', 'nrow(count(data.frame(a = LR$DEV > 550, b = LR$URB > 50, c = LR$LIT > 75, d = LR$IND > 30, e = LR$STB < 10), a, b, c, d, e))', 9],
    ['krajów biednych i zurbanizowanych', 'sum(LR$DEV <= 550 & LR$URB > 50)', 0],
    ['to dwa przepisy', 'nrow(count(filter(data.frame(a = LR$DEV > 550, b = LR$URB > 50, c = LR$STB < 10, s = LR$SURV > 0), s), a, b, c))', 2],
    ['z 10 bogatych 8 przetrwało', 'sum(LR$SURV[LR$DEV > 550] > 0)', 8],
    ['W 4 z 6', 'nrow(filter(summarise(group_by(data.frame(a = LR$DEV > 550, b = LR$URB > 50, c = LR$STB < 10, s = LR$SURV > 0), a, b, c), p = sum(s)), p == 0))', 4]],
  'qca-reduce': [
    ['niestabilnych było 5', 'sum(LR$DEV <= 550 & LR$STB >= 10)', 5],
    ['Biedne upadły wszystkie', 'mean(LR$SURV[LR$DEV <= 550] <= 0)', 1],
    ['Dobrze. Są 2', 'nrow(filter(summarise(group_by(data.frame(a = LR$DEV > 550, b = LR$IND > 30, c = LR$STB < 10, s = LR$SURV > 0), a, b, c), k = n(), p = sum(s)), p == k, p > 0))', 2]],
  'qca-lm': [// p of DEV checked in WSL R (scratchpad qnew.R): 0.0506; the engine prints it in summary().
    ['(p = 0,051)', '0.051', 0.051],
    ['`R²` to 0,68', 'round(summary(lm(SURV ~ DEV + URB + LIT + IND + STB, data = LR))$r.squared, 2)', 0.68],
    ['`R²` = 1', 'summary(lm(SURV ~ oba, data = data.frame(SURV = as.numeric(LR$SURV > 0), oba = LR$DEV > 550 & LR$STB < 10)))$r.squared', 1],
    ['Dobrze. 0,81', 'round(summary(lm(SURV ~ DEV + STB, data = data.frame(SURV = as.numeric(LR$SURV > 0), DEV = LR$DEV > 550, STB = LR$STB < 10)))$r.squared, 2)', 0.81]],
  'qca-sets': [['18 krajów Europy', 'nrow(LR)', 18],
    ['Polska ma −6', '-LR$SURV[LR$kraj == "PL"]', 6],
    ['przetrwaniem to 0,74', 'round(cor(LR$DEV, LR$SURV), 2)', 0.74],
    ['Takich krajów jest 10', 'sum(LR$DEV > 550)', 10],
    ['od −9 do 10', 'min(LR$SURV) + 19', 10],
    ['bogate, a demokracja upadła', 'sum(LR$DEV > 550 & LR$SURV < 0)', 2],
    ['Lewy górny róg jest pusty', 'sum(LR$DEV < 550 & LR$SURV > 0)', 0],
    ['Przy 80% wypada Polska', 'sum(LR$LIT > 75) - sum(LR$LIT > 80)', 1],
    ['Polska (76,9%)', 'LR$LIT[LR$kraj == "PL"]', 76.9],
    ['krajów jest 13', 'sum(LR$LIT > 75)', 13]],
  'topic-dtm': [['to 114 komórek', 'length(unique(zdania$zdanie)) * length(unique(zdania$lemat))', 114],
    ['tylko 23 wiersze', 'nrow(count(zdania, zdanie, lemat))', 23],
    ['Zera to 80%', 'round(100 * (1 - nrow(count(zdania, zdanie, lemat)) / 114))', 80],
    ['Aż 16 z 19 słów', 'sum(count(count(zdania, zdanie, lemat), lemat)$n == 1)', 16],
    ['z 19', 'length(unique(zdania$lemat))', 19],
    ['aż 97,5%', 'round(100 * (1 - 10430 / (133 * 3091)), 1)', 97.5],
    ['w 133 mowach', '133', 133],
    ['91 komórek ze 114', 'sum(unlist(pivot_wider(count(zdania, zdanie, lemat), names_from = lemat, values_from = n, values_fill = 0)[, -1]) == 0)', 91]],
  'topic-stop': [['21 z 31', '31', 31],
    ['„sędzia” ma 3', 'sum(zdania$lemat == "sędzia")', 3],
    ['ale 2 z nich', 'sum(zdania$lemat[zdania$zdanie == 1] == "sędzia")', 2],
    ['„sędzia” 2', 'sum(distinct(zdania, zdanie, lemat)$lemat == "sędzia")', 2],
    ['dniu 6 lematów', 'nrow(filter(dzien, mowy > 133 / 2))', 6],
    ['ma 27 słów', 'nrow(filter(dzien, mowy > 0.3 * 133))', 27],
    ['w 3 zdaniach', 'sum(distinct(zdania, zdanie, lemat)$lemat == "polski")', 3]],
  'topic-pos': [['27 z 61', '61', 61],
    ['6 z 13 wierszy', 'nrow(udpipe(tekst2, "polish-pdb"))', 13],
    ['6 z 13', 'sum(udpipe(tekst2, "polish-pdb")$upos %in% c("NOUN", "ADJ"))', 6],
    ['Z 21856 słów', 'sum(czesci$n)', 21856],
    ['zostawia 15971', 'sum(czesci$n[czesci$upos %in% c("NOUN", "ADJ", "PROPN")])', 15971],
    ['Zostaje 7 słów', 'sum(udpipe(tekst2, "polish-pdb")$upos %in% c("NOUN", "ADJ", "PROPN"))', 7]],
  'topic-ngrams': [['padają po 2 razy', 'sum(paste(zdania$lemat[-(14:15)], zdania$lemat[-c(1, 15)], zdania$lemat[-(1:2)]) == "krajowy rada sądownictwo")', 2],
    ['„to być” 4,2', 'round(pary_dnia$O[1] / (pary_dnia$n1[1] * pary_dnia$n2[1] / N), 1)', 4.2],
    ['„krajowy rada” 260', 'round(pary_dnia$O[4] / (pary_dnia$n1[4] * pary_dnia$n2[4] / N))', 260],
    ['Po niej 41%', 'round(100 * 8603 / 20802)', 41],
    ['O/E = 1076', 'floor(wegiel$O / (wegiel$n1 * wegiel$n2 / N))', 1076]],
  'topic-gibbs': [['szanse 0,21 i 0,79', 'round(0.3 / 11.9 / (0.1 / 14.9 + 0.3 / 11.9), 2)', 0.79],
    ['więcej niż 0,21', 'round(0.1 / 14.9 / (0.1 / 14.9 + 0.3 / 11.9), 2)', 0.21],
    ['Wyszło 0,699', '{ set.seed(2026); round(runif(1), 3) }', 0.699],
    ['p[1] = 0,29', 'round(0.2 / 14.9 / (0.2 / 14.9 + 0.4 / 11.9), 2)', 0.29]],
  'topic-choices': [['52 z 61 mów', 'wyniki$n[wyniki$k == 3 & wyniki$ziarno == 2026 & wyniki$debata == "KRS" & wyniki$temat == 3]', 52],
    ['z 61 mów', 'sum(wyniki$n[wyniki$k == 3 & wyniki$ziarno == 2026 & wyniki$debata == "KRS"])', 61],
    ['17, 18 i 22 mowy', 'sort(wyniki$n[wyniki$k == 6 & wyniki$ziarno == 2026 & wyniki$debata == "KRS" & wyniki$n > 5])[1]', 17],
    ['17, 18 i 22 mowy', 'sort(wyniki$n[wyniki$k == 6 & wyniki$ziarno == 2026 & wyniki$debata == "KRS" & wyniki$n > 5])[2]', 18],
    ['17, 18 i 22 mowy', 'sort(wyniki$n[wyniki$k == 6 & wyniki$ziarno == 2026 & wyniki$debata == "KRS" & wyniki$n > 5])[3]', 22],
    ['budżety w temacie 2', 'wyniki$temat[wyniki$k == 4 & wyniki$ziarno == 7 & wyniki$debata == "Budżet24" & wyniki$n > 5]', 2],
    ['26 i 32', 'wyniki$n[wyniki$k == 4 & wyniki$ziarno == 7 & wyniki$debata == "KRS" & wyniki$temat == 3]', 26],
    ['26 i 32', 'wyniki$n[wyniki$k == 4 & wyniki$ziarno == 7 & wyniki$debata == "KRS" & wyniki$temat == 4]', 32],
    ['nie 37 i 22', 'wyniki$n[wyniki$k == 4 & wyniki$ziarno == 2026 & wyniki$debata == "KRS" & wyniki$temat == 2]', 37],
    ['nie 37 i 22', 'wyniki$n[wyniki$k == 4 & wyniki$ziarno == 2026 & wyniki$debata == "KRS" & wyniki$temat == 4]', 22],
    ['dzieli węgiel: 17 i 13', 'wyniki$n[wyniki$k == 3 & wyniki$ziarno == 7 & wyniki$debata == "Węgiel" & wyniki$temat == 1]', 17],
    ['dzieli węgiel: 17 i 13', 'wyniki$n[wyniki$k == 3 & wyniki$ziarno == 7 & wyniki$debata == "Węgiel" & wyniki$temat == 2]', 13],
    ['tylko 4 ma też', 'sum(slowa4$ziarno_2026 %in% slowa4$ziarno_7)', 4],
    ['Z jego 10 słów', 'nrow(slowa4)', 10],
    ['7 wspólnych słów z ziarnem 7', 'powrot$wspolne[powrot$k == 6 & powrot$temat == 5 & powrot$ziarno == 7]', 7],
    ['1 z ziarnem 2', 'powrot$wspolne[powrot$k == 6 & powrot$temat == 5 & powrot$ziarno == 2]', 1],
    ['Wraca 64%', 'round(100 * mean(powrot$wspolne[powrot$k == 6] >= 7))', 64],
    ['k = 4 to 75%', 'round(100 * mean(powrot$wspolne[powrot$k == 4] >= 7))', 75],
    ['k = 3 aż 95%', 'round(100 * mean(powrot$wspolne[powrot$k == 3] >= 7))', 95]],
  'topic-result': [['dopiero dziewiąty', 'which(tematy$slowo[tematy$temat == 3] == "węgiel")', 9],
    ['to 0,46 tematu 4', 'round(mowa42$gamma[4], 2)', 0.46],
    ['0,26 tematu 2', 'round(mowa42$gamma[2], 2)', 0.26],
    ['W 88 ze 133 mów', 'sum(mowy$gamma < 0.5)', 88],
    ['ze 133 mów', 'nrow(mowy)', 133],
    ['26 z 27 mów', 'sum(mowy$debata %in% c("Budżet23", "Budżet24") & mowy$temat == 1)', 26],
    ['z 27 mów', 'sum(mowy$debata %in% c("Budżet23", "Budżet24"))', 27]],
  'sent-check': [['trafiają **1404** razy', 'trafienia$razy[trafienia$znak == "plus"]', 1404],
    ['minusy 806', 'trafienia$razy[trafienia$znak == "minus"]', 806],
    ['średnio **4.5** razy', 'round(trafienia$razy[1] / trafienia$lematy[1], 1)', 4.5],
    ['na minus 2.7', 'round(trafienia$razy[2] / trafienia$lematy[2], 1)', 2.7],
    ['w **3** znaczeniach z 6', 'znaczenia$wszystkie[znaczenia$lemat == "rozwiązanie"]', 6],
    ['od −7.4 do', 'min(mowy$plwordnet[mowy$slowa < 150])', -7.4],
    ['do **14.2**', 'max(mowy$plwordnet[mowy$slowa < 150])', 14.2],
    ['Mów jest 61', 'nrow(mowy)', 61],
    ['osób **46**', 'length(unique(mowy$kto))', 46],
    ['korelacja **0.57**', 'round(cor(mowy$plwordnet, mowy$nrc), 2)', 0.57],
    ['mowa 7 ma **1.8**', 'mowy$bez_tematu[7]', 1.8],
    ['a nie −3.1', 'mowy$plwordnet[7]', -3.1],
    ['jest 46 mów','sum(mowy$plwordnet > 0 & mowy$nrc > 0)', 46]],
  'sent-decisions': [['fragmentowi **4**', 'sum(left_join(tab, slownik, by = "lemat")$wydzwiek, na.rm = TRUE)', 4],
    ['z **4** zostaje', 'sum(left_join(tab, slownik, by = "lemat")$wydzwiek, na.rm = TRUE)', 4],
    ['zostaje **0**', 't <- left_join(tab, slownik, by = "lemat"); s <- stop[stop != "nie"]; p <- c(NA, t$lemat[-nrow(t)]); o <- if_else(p %in% "nie", -t$wydzwiek, t$wydzwiek); sum(o[!(t$lemat %in% s | t$slowo %in% s) & !t$lemat %in% adres & t$lemat != "nie"], na.rm = TRUE)', 0],
    ['Zostaje −1', 't <- left_join(tab2, slownik, by = "lemat"); s <- stop[stop != "nie"]; p <- c(NA, t$lemat[-nrow(t)]); o <- if_else(p %in% "nie", -t$wydzwiek, t$wydzwiek); sum(o[!(t$lemat %in% s | t$slowo %in% s) & !t$lemat %in% adres & t$lemat != "nie"], na.rm = TRUE)', -1]],
  'sent-nrc': [['**616** razy', 'caly_nrc$ile[1]', 616], ['**547** razy', 'caly_nrc$ile[2]', 547]],
  'sent-address': [['na **0**', 'sum(inner_join(mowa, slownik, by = "lemat")$wydzwiek)', 0],
    ['zostaje **−2**', 'o <- inner_join(mowa, slownik, by = "lemat"); sum(o$wydzwiek[!o$lemat %in% adres])', -2],
    ['**340** plusów', 'caly$z_adresu', 340],
    ['z 2,1', 'round(100 * (caly$plus - caly$minus) / caly$slowa, 1)', 2.1],
    ['do 1,3', 'round(100 * (caly$plus - caly$z_adresu - caly$minus) / caly$slowa, 1)', 1.3],
    ['na 100 słów', '100', 100],
    ['zostaje 1:', 'o <- inner_join(mowa2, slownik, by = "lemat"); sum(o$wydzwiek[!o$lemat %in% adres])', 1]],
  'sent-lemma': [['z 13 słów', 'nrow(slowa)', 13], ['się **3** słowa', 'sum(slowa$lemat %in% slownik$lemat)', 3],
    ['**2.6%**', 'round(100 * caly$trafienia[1] / caly$slowa[1], 1)', 2.6],
    ['**6.7%**', 'round(100 * caly$trafienia[2] / caly$slowa[2], 1)', 6.7],
    ['lemacie 1', 'sum(zdanie$lemat %in% slownik$lemat)', 1]],
  'sent-udpipe': [['jej 17 kolumn', 'ncol(udpipe(tekst, "polish-pdb"))', 17],
    ['Potrzebne są trzy', 'length(c("token", "lemma", "upos"))', 3],
    ['wiersz NA', 'a <- udpipe(tekst3, "polish-pdb"); sum(is.na(a[a$upos != "PUNCT", ]$token))', 1]],
  'sent-join': [['**3** słowa', 'sum(slowa$lemat %in% slownik$lemat)', 3], ['**−1**', 'sum(inner_join(slowa, slownik, by = "lemat")$wydzwiek)', -1], ['Tu 10 z', 'nrow(slownik)', 10], ['słowa z 13', 'nrow(slowa)', 13],
    ['tylko 3 słowa', 'sum(slowa$lemat %in% slownik$lemat)', 3]],
  'txt-quanteda': [['tnie 133 mowy', 'nrow(mowy)', 133],
    ['okna pięciu słów', '5', 5],
    ['padły 3 razy albo raz', 'max(textstat_keyness(rbind(dfm(tokens_remove(tokens_keep(tokens_tolower(tokens(mowy$tekst, remove_punct = TRUE, split_hyphens = TRUE)), "krs", window = 5), "krs")), dfm(tokens_remove(tokens_tolower(tokens(mowy$tekst, remove_punct = TRUE, split_hyphens = TRUE)), "krs", window = 5))), target = 1:133, measure = "pmi")$n_target[1:8])', 3],
    ['Okno 10 słów', '10', 10],
    ['stoi tam 20 razy', 'k <- textstat_keyness(rbind(dfm(tokens_remove(tokens_keep(tokens_tolower(tokens(mowy$tekst, remove_punct = TRUE, split_hyphens = TRUE)), "krs", window = 10), "krs")), dfm(tokens_remove(tokens_tolower(tokens(mowy$tekst, remove_punct = TRUE, split_hyphens = TRUE)), "krs", window = 10))), target = 1:133, measure = "lr"); k$n_target[k$feature == "sędziów"]', 20],
    ['60 pierwszych wierszy', '60', 60]],
  'txt-pairs': [['„w” (45 razy)', 'max(sasiedzi$O11)', 45], ['N = 40 508', 'N', 40508], ['C1 = 1 182', 'C1', 1182],
    ['aż 45 razy', 'max(sasiedzi$O11)', 45],
    ['tylko **1.3**', 'round(45 / (1193 * C1 / N), 1)', 1.3], ['z 33.3', 'round(33 / (34 * C1 / N), 1)', 33.3],
    ['„powołana”, **34.3**', 'round(3 / (3 * C1 / N), 1)', 34.3], ['3 przypadki na 3', 'sasiedzi$O11[9] + sasiedzi$R1[9]', 6]],
  'model-error': [['MAE po 2', 'mean(abs(c(0, 0, 0, 8)))', 2], ['RMSE 2 i **4**', 'sqrt(mean(c(0, 0, 0, 8)^2))', 4],
    ['średnio o 109 minut', 'set.seed(2); nr <- sample(nrow(ess), 20); u <- ess[nr, ]; t2 <- ess[-nr, ]; m <- lm(minuty ~ wiek, data = u); b <- t2$minuty - predict(m, t2); round(mean(abs(b)))', 109],
    ['o 21.5 minuty', 'set.seed(2); nr <- sample(nrow(ess), 20); u <- ess[nr, ]; t2 <- ess[-nr, ]; m <- lm(minuty ~ wiek, data = u); b <- t2$minuty - predict(m, t2); round(sqrt(mean(b^2)) - mean(abs(b)), 1)', 21.5],
['**131 minut**', 'set.seed(2); nr <- sample(nrow(ess), 20); u <- ess[nr, ]; t2 <- ess[-nr, ]; m <- lm(minuty ~ wiek, data = u); b <- t2$minuty - predict(m, t2); round(sqrt(mean(b^2)))', 131], ['daje **94**', 'set.seed(2); nr <- sample(nrow(ess), 20); u <- ess[nr, ]; t2 <- ess[-nr, ]; m <- lm(minuty ~ wiek, data = u); b <- t2$minuty - predict(m, t2); round(sqrt(mean(residuals(m)^2)))', 94],
    ['średnią 211.5', 'set.seed(2); nr <- sample(nrow(ess), 20); u <- ess[nr, ]; t2 <- ess[-nr, ]; m <- lm(minuty ~ wiek, data = u); b <- t2$minuty - predict(m, t2); mean(u$minuty)', 211.5], ['pomyłka to **138**', 'set.seed(2); nr <- sample(nrow(ess), 20); u <- ess[nr, ]; t2 <- ess[-nr, ]; m <- lm(minuty ~ wiek, data = u); b <- t2$minuty - predict(m, t2); round(sqrt(mean((t2$minuty - mean(u$minuty))^2)))', 138],
    ['R² prostej to 0.25', 'set.seed(2); nr <- sample(nrow(ess), 20); u <- ess[nr, ]; t2 <- ess[-nr, ]; m <- lm(minuty ~ wiek, data = u); b <- t2$minuty - predict(m, t2); round(summary(m)$r.squared, 2)', 0.25], ['to tu 109', 'set.seed(2); nr <- sample(nrow(ess), 20); u <- ess[nr, ]; t2 <- ess[-nr, ]; m <- lm(minuty ~ wiek, data = u); b <- t2$minuty - predict(m, t2); round(mean(abs(b)))', 109]],
  'model-split': [['dostaje 263 minuty', 'set.seed(2); nr <- sample(nrow(ess), 20); u <- ess[nr, ]; t2 <- ess[-nr, ]; p <- predict(lm(minuty ~ wiek, data = u), t2); round(p[[1]])', 263], ['a ma 360', 'set.seed(2); nr <- sample(nrow(ess), 20); u <- ess[nr, ]; t2 <- ess[-nr, ]; p <- predict(lm(minuty ~ wiek, data = u), t2); t2$minuty[1] + 0 * p[[1]]', 360],
    ['od 14', 'set.seed(2); nr <- sample(nrow(ess), 20); u <- ess[nr, ]; t2 <- ess[-nr, ]; p <- predict(lm(minuty ~ wiek, data = u), t2); round(min(abs(t2$minuty - p)))', 14], ['do 256 minut', 'set.seed(2); nr <- sample(nrow(ess), 20); u <- ess[nr, ]; t2 <- ess[-nr, ]; p <- predict(lm(minuty ~ wiek, data = u), t2); round(max(abs(t2$minuty - p)))', 256],
    ['20-latek', 'set.seed(2); nr <- sample(nrow(ess), 20); u <- ess[nr, ]; t2 <- ess[-nr, ]; p <- predict(lm(minuty ~ wiek, data = u), t2); t2$wiek[1] + 0 * p[[1]]', 20]],
  "model-report": [["8.25", "round(coef(lm(godziny ~ wiek, data = ankieta))[[1]], 2)", 8.25],
    ["0.123 × wiek", "round(-coef(lm(godziny ~ wiek, data = ankieta))[[2]], 3)", 0.123],
    ["około 7 minut", "round(-coef(lm(godziny ~ wiek, data = ankieta))[[2]] * 60)", 7],
    ["n = 20", "nrow(ankieta)", 20],
    ["R² = 0.60", "round(summary(lm(godziny ~ wiek, data = ankieta))$r.squared, 2)", 0.6],
    ["p < 0.001", "coef(summary(lm(godziny ~ wiek, data = ankieta)))[8] < 0.001", true]],
  'plot-types': [['Kobieta z 10 h odstaje', 'max(ankieta$godziny[ankieta$plec == "K"])', 10],
    ['kobiet to 25', 'median(ankieta$wiek[ankieta$plec == "K"])', 25], ['mężczyzn 26.5', 'median(ankieta$wiek[ankieta$plec == "M"])', 26.5],
    ['Kobieta z 61 latami', 'max(ankieta$wiek[ankieta$plec == "K"])', 61]],
  'plot-build': [['100% w Warszawie to dwie osoby', 'wyniki$n[wyniki$miasto == "Warszawa" & wyniki$procent == 100]', 2],
    ['100% w grupie 30+ to dwie osoby', 'wedlug_wieku$n[wedlug_wieku$grupa == "30+" & wedlug_wieku$procent == 100]', 2]],
  'plot-report': [['62.5%', 'sum(ankieta$opinia == "dobra", na.rm = TRUE) / sum(!is.na(ankieta$opinia)) * 100', 62.5],
    ['n = 5', 'sum(ankieta$opinia == "dobra", na.rm = TRUE)', 5],
    ['100% z czterech osób', 'wedlug_plci$n[wedlug_plci$plec == "K"]', 4], ['40% z pięciu', 'wedlug_plci$n[wedlug_plci$plec == "M"]', 5]],
  reporting: [['75% i 50%', 'mean(ankieta$ocena[!is.na(ankieta$wiek) & ankieta$wiek < 30] >= 4) * 100', 75],
    ['po cztery osoby', 'sum(!is.na(ankieta$wiek) & !is.na(ankieta$ocena) & ankieta$wiek >= 30)', 4],
    ['to dwie osoby', 'sum(!is.na(ankieta$wiek) & !is.na(ankieta$ocena) & ankieta$wiek >= 50)', 2],
    ['u kobiet 30+ to jedna osoba', 'sum(!is.na(ankieta$wiek) & !is.na(ankieta$ocena) & ankieta$wiek >= 30 & ankieta$plec == "K")', 1],
    ['60% z pięciu osób', 'sum(!is.na(ankieta$wiek) & !is.na(ankieta$ocena) & ankieta$wiek < 40)', 5],
    ['67% z trzech', 'round(mean(ankieta$ocena[!is.na(ankieta$wiek) & ankieta$wiek >= 40] >= 4) * 100)', 67],
    ['przy ośmiu osobach', 'sum(!is.na(ankieta$wiek) & !is.na(ankieta$ocena))', 8]],
  joining: [['Osoba 6', 'which(is.na(left_join(ankieta, miasta, by = "miasto")$region))', 6],
    ['Jest 5 wierszy', 'nrow(inner_join(ankieta, miasta, by = "miasto"))', 5],
    ['wierszy jest 8', 'nrow(left_join(ankieta, uczelnie, by = "miasto"))', 8],
    ['dwie** uczelnie', 'sum(uczelnie$miasto == "Kraków")', 2],
    ['Cztery wiersze', 'nrow(count(left_join(ankieta, miasta, by = "miasto"), region))', 4],
    ['razem sześć osób', 'nrow(ankieta)', 6]],
  types: [['36.4', 'mean(as.numeric(wiek_tekst))', 36.4]],
  vectorised: [['Osiem odchyleń', 'length(oceny)', 8]],
  missing: [['3.875', 'mean(oceny, na.rm = TRUE)', 3.875], ['z ośmiu odpowiedzi', 'sum(!is.na(oceny))', 8],
    ['n = 8 z 10', 'length(oceny)', 10]],
  subsetting: [['Pięć osób starszych', 'length(wiek[wiek > mean(wiek)])', 5]],
  tables: [['31 lat', 'mean(ankieta$wiek[ankieta$plec == "K"])', 31], ['cztery kobiety', 'sum(ankieta$plec == "K")', 4]],
  filtering: [['Zostały dwie osoby', 'nrow(filter(ankieta, plec == "M", wiek > 35, !is.na(ocena)))', 2],
    ['byłyby trzy wiersze', 'nrow(filter(ankieta, plec == "M", wiek > 35))', 3],
    ['Pięć osób', 'nrow(filter(ankieta, ocena > 3))', 5], ['daje dwa wiersze', 'nrow(filter(ankieta, ocena <= 3))', 2],
    ['5 + 2 = 7', 'nrow(filter(ankieta, ocena > 3)) + nrow(filter(ankieta, ocena <= 3))', 7], ['osób było 8', 'nrow(ankieta)', 8]],
  selecting: [['sześć wierszy', 'nrow(ankieta)', 6], ['Cztery osoby', 'sum(ankieta$ocena >= 4)', 4]],
  mutating: [['Siedem kolumn', 'ncol(ankieta) + 1', 7], ['Trzy osoby', 'sum(ankieta$wiek > mean(ankieta$wiek))', 3],
    ['36.67', 'round(mean(ankieta$wiek), 2)', 36.67]],
  arranging: [['Pięć osób', 'sum(!is.na(ankieta$ocena))', 5]],
  grouping: [['średnio 42 lata', 'round(mean(ankieta$wiek[ankieta$miasto == "Warszawa"]))', 42],
    ['Trzy miasta', 'length(unique(ankieta$miasto))', 3],
    ['z dwóch odpowiedzi', 'sum(ankieta$miasto == "Warszawa" & !is.na(ankieta$ocena))', 2],
    ['respondentów było trzech', 'sum(ankieta$miasto == "Warszawa")', 3]],
  factors: [['2, 3, 4, 5', 'paste(levels(factor(odpowiedzi)), collapse = ", ")', '2, 3, 4, 5']],
  'factor-table': [['Pięć kobiet', 'sum(ankieta$plec == "K")', 5], ['trzech mężczyzn', 'sum(ankieta$plec == "M")', 3]],
  pipeline: [['Warszawa to jedna osoba', 'sum(ankieta$miasto == "Warszawa" & !is.na(ankieta$ocena))', 1],
    ['średnio 45 lat', 'mean(ankieta$wiek[ankieta$wiek > 25 & ankieta$plec == "M"])', 45],
    ['niecałe 34', 'floor(mean(ankieta$wiek[ankieta$wiek > 25 & ankieta$plec == "K"]))', 33]],
  'factor-numbers': [['kod 4', 'as.numeric(dzieci)[4]', 4], ['Zamiast 5 jest 4', 'as.numeric(as.character(dzieci))[4]', 5],
    ['1.375', 'mean(as.numeric(as.character(dzieci)))', 1.375], ['2.125', 'mean(as.numeric(dzieci))', 2.125]],
  counting: [['Kraków 4', 'sum(ankieta$miasto == "Kraków" & !is.na(ankieta$ocena))', 4],
    ['Gdańsk 3', 'sum(ankieta$miasto == "Gdańsk" & !is.na(ankieta$ocena))', 3],
    ['Warszawa 1', 'sum(ankieta$miasto == "Warszawa" & !is.na(ankieta$ocena))', 1],
    ['Warszawa miałaby 3', 'sum(ankieta$miasto == "Warszawa")', 3],
    ['10 respondentów', 'nrow(ankieta)', 10], ['8 odpowiedzi', 'sum(!is.na(ankieta$ocena))', 8],
    ['W Warszawie było trzech', 'sum(ankieta$miasto == "Warszawa")', 3],
    ['jedna odpowiedź', 'sum(ankieta$miasto == "Warszawa" & !is.na(ankieta$ocena))', 1]],
};

for (const lesson of LESSONS) {
  const id = lesson.id;
  const { task } = lesson;

  check(`${id}: shape is complete`, () => {
    for (const field of ['id', 'module', 'lecture', 'title', 'scenes', 'play', 'task']) {
      if (!lesson[field]) return `missing ${field}`;
    }
    if (typeof lesson.setup !== 'string') return 'setup must be a string (may be empty)';
    if (lesson.scenes.length < 2 || lesson.scenes.length > 7) return `${lesson.scenes.length} scenes; keep 2-7`;
    // Pictures prepare the code; they never replace it.
    if (lesson.scenes.filter((sc) => sc.code).length < 2) return 'needs at least two scenes with code';
    if (!lesson.play.code || (lesson.play.chips || []).length < 2) return 'sandbox needs code and at least two chips';
    // `starter` may legitimately be an empty string, so test for absence, not falsiness.
    for (const [slot, tk] of tasksOf(lesson)) {
      for (const f of ['prompt', 'solution', 'success', 'check', 'diagnose']) if (!tk[f]) return `${slot}.${f} missing`;
      if (tk.starter === undefined) return `${slot}.starter missing`;
      if ((tk.hints || []).length < 2) return `${slot} needs at least two hints`;
      if (!tk.messages?.general) return `${slot}: no general fallback message`;
    }
    return null;
  });

  // The student should see where every name comes from. A data table stands for a
  // file read from disk (lesson 1 introduces it); a small vector is something they
  // can write themselves, so the scene that first uses it also creates it.
  check(`${id}: every vector the scenes use is created on screen first`, () => {
    for (const [, name, rhs] of (lesson.setup || '').matchAll(/^([A-Za-z.][\w.]*)\s*<-\s*(\S+)/gm)) {
      if (rhs.startsWith('data.frame(')) continue;
      const uses = new RegExp(`(^|[^\\w.])${name.replace(/\./g, '\\.')}([^\\w.]|$)`);
      const first = lesson.scenes.findIndex((sc) => uses.test(sc.code));
      if (first < 0) continue;
      if (!new RegExp(`^${name.replace(/\./g, '\\.')}\\s*<-`, 'm').test(lesson.scenes[first].code)) {
        return `${name} is first used in scene ${first + 1}, which does not create it`;
      }
    }
    return null;
  });

  // At 1366x768 the code box shows about 56 characters; a longer line is cut at the
  // edge (a 58-character comment once was). Keep a margin.
  check(`${id}: code lines fit the code box`, () => {
    const codes = [...lesson.scenes.filter((sc) => sc.code).map((sc) => sc.code), withKeep(lesson.play, lesson.play.code)];
    const long = codes.flatMap((c) => c.split('\n')).filter((line) => line.length > 54);
    return long.length ? `too wide (>54): ${long.map((l) => JSON.stringify(l)).join(', ')}` : null;
  });

  if (FACTS[id]) {
    check(`${id}: numbers in the texts match the data`, () => {
      const text = [...lesson.scenes.map((sc) => sc.say),
        ...tasksOf(lesson).flatMap(([, tk]) => [tk.prompt, tk.success, tk.note])].join('\n');
      for (const [phrase, code, expected] of FACTS[id]) {
        if (!text.includes(phrase)) return `the texts no longer say "${phrase}": update FACTS with them`;
        const r = live(lesson, code);
        const got = r.ok ? r.value.values[0] : `error ${r.error?.message}`;
        if (got !== expected) return `"${phrase}": ${code} gives ${got}, not ${expected}`;
      }
      return null;
    });
  }

  check(`${id}: text stays within its budget`, () => {
    const over = [];
    const test = (kind, s) => { if (s != null && visible(s) > BUDGET[kind]) over.push(`${kind} (${visible(s)}>${BUDGET[kind]}): "${String(s).slice(0, 50)}…"`); };
    test('title', lesson.title);
    lesson.scenes.forEach((s) => test('say', s.say));
    Object.values(lesson.terms || {}).forEach((x) => test('term', x.say));
    for (const [, tk] of tasksOf(lesson)) {
      test('prompt', tk.prompt);
      tk.hints.forEach((h) => test('hint', h));
      Object.values(tk.messages).forEach((m) => test('message', m));
      test('success', tk.success);
      test('note', tk.note);
      // The success line is shown as plain text: markup in it would be printed as typed.
      if (/[`*]/.test(tk.success)) over.push(`success holds markup that is not rendered: "${tk.success}"`);
    }
    return over.length ? over.join('; ') : null;
  });

  // The new words of a lesson (D211): every one is shown in a scene, and every key exists.
  if (lesson.terms) {
    check(`${id}: every term is shown in a scene, at most two at once`, () => {
      const used = lesson.scenes.flatMap((s) => s.terms || []);
      const missing = used.find((k) => !lesson.terms[k]);
      if (missing) return `unknown term ${missing}`;
      const idle = Object.keys(lesson.terms).find((k) => !used.includes(k));
      if (idle) return `term ${idle} is in no scene`;
      return lesson.scenes.some((s) => (s.terms || []).length > 2) ? 'more than two terms in a scene' : null;
    });
  }

  check(`${id}: every scene runs, and what it points at exists`, () => {
    for (const [i, scene] of lesson.scenes.entries()) {
      // A scene without code (D27) shows a survey question and its factor instead.
      if (scene.picture) {
        const p = scene.picture;
        if (!scene.say || scene.code) return `scene ${i + 1}: a picture scene has a sentence and no code`;
        // A table before and after its verbs (D29): the code must run and change the table.
        if (p.kind === 'verb') {
          if (!p.question || !p.code) return `scene ${i + 1}: a verb picture needs a question and code`;
          let m;
          try { m = verbStages(lesson.setup, p); } catch (e) { return `scene ${i + 1}: ${e.message}`; }
          if (m.stages[0].rows.length > 10) return `scene ${i + 1}: ${m.stages[0].rows.length} rows do not fit the picture`;
          // The scenes after it must show the same code typed, so the picture is recognised.
          const typed = lesson.scenes.some((sc) => sc.code && squash(sc.code).includes(squash(p.code)));
          if (!typed) return `scene ${i + 1}: no later scene types the picture's code: ${p.code}`;
          continue;
        }
        // What machine learning is (D115): an interactive picture computed from the setup.
        if (p.kind === 'ml') {
          if (!['predict', 'split', 'error', 'flex', 'terms'].includes(p.step)) return `scene ${i + 1}: unknown ml step ${p.step}`;
          if (p.step === 'terms' && !(p.terms || []).every((x) => x.name && x.say)) return `scene ${i + 1}: a term needs a name and a sentence`;
          if (!live(lesson, 'nrow(ess)').ok) return `scene ${i + 1}: the ml picture needs \`ess\` in the setup`;
          continue;
        }
        // A collocation's window and its 2x2 table (D157): every number the diagram draws
        // must be what R computes on the same table.
        if (p.kind === 'window') {
          if (!WINDOW_STEPS.includes(p.step)) return `scene ${i + 1}: unknown window step ${p.step}`;
          let d;
          try { d = windowData(lesson.setup, p); } catch (e) { return `scene ${i + 1}: ${e.message}`; }
          const words = `${p.table}$${p.words}`;
          const flag = `${p.table}$${p.flag}`;
          const r = (code) => { const x = live(lesson, code); return x.ok ? Number(x.value.values[0]) : NaN; };
          const want = {
            o11: r(`sum(${words} == "${p.word}" & ${flag})`),
            r1: r(`sum(${words} == "${p.word}")`),
            c1: r(`sum(${flag})`),
            n: r(`length(${words})`),
          };
          for (const [k, v] of Object.entries(want)) if (d[k] !== v) return `scene ${i + 1}: the window picture draws ${k} = ${d[k]}, R gives ${v}`;
          if (Math.abs(d.e11 - (want.r1 * want.c1) / want.n) > 1e-9) return `scene ${i + 1}: E11 differs from R1 * C1 / N`;
          continue;
        }
        // A lexicon as a join (D160): the known words drawn must be those R's join keeps.
        if (p.kind === 'lexicon') {
          if (!LEXICON_STEPS.includes(p.step)) return `scene ${i + 1}: unknown lexicon step ${p.step}`;
          let d;
          try { d = lexiconData(lesson.setup, p); } catch (e) { return `scene ${i + 1}: ${e.message}`; }
          const r = live(lesson, `nrow(inner_join(${p.words}, ${p.lexicon}, by = "${p.by}"))`);
          if (!r.ok || Number(r.value.values[0]) !== d.k) return `scene ${i + 1}: the lexicon picture knows ${d.k} words, inner_join keeps ${r.ok ? r.value.values[0] : 'an error'}`;
          const tot = live(lesson, `sum(inner_join(${p.words}, ${p.lexicon}, by = "${p.by}")$${p.score})`);
          if (Number(tot.value.values[0]) !== d.total) return `scene ${i + 1}: the lexicon picture sums to ${d.total}, R to ${tot.value.values[0]}`;
          continue;
        }
        // What a topic model is (D179): the counts and shares drawn must be R's on the same table.
        if (p.kind === 'topics') {
          if (!TOPIC_STEPS.includes(p.step)) return `scene ${i + 1}: unknown topics step ${p.step}`;
          if (p.step === 'terms' && !(p.terms || []).every((x) => x.name && x.say)) return `scene ${i + 1}: a term needs a name and a sentence`;
          let d;
          try { d = topicsData(lesson.setup, p); } catch (e) { return `scene ${i + 1}: ${e.message}`; }
          const tab = `${p.words}`;
          const r = (code) => { const x = live(lesson, code); return x.ok ? x.value.values.map(Number) : []; };
          const n1 = r(`sum(${tab}$${p.topic} == 1)`)[0];
          if (d.sentences.reduce((a, s) => a + s.counts[0], 0) !== n1) return `scene ${i + 1}: the topics picture puts a different number of words in topic 1 than R (${n1})`;
          const a = p.alpha ?? 1;
          const g = d.sentences.map((s) => r(`(sum(${tab}$${p.doc} == "${s.doc}" & ${tab}$${p.topic} == 1) + ${a}) / (sum(${tab}$${p.doc} == "${s.doc}") + ${d.k} * ${a})`)[0]);
          if (g.length !== d.sentences.length) return `scene ${i + 1}: R gives ${g.length} shares, the picture ${d.sentences.length}`;
          const bad = d.sentences.findIndex((s, k) => Math.abs(s.gamma[0] - g[k]) > 1e-9);
          if (bad >= 0) return `scene ${i + 1}: the topics picture draws gamma ${d.sentences[bad].gamma[0]} for sentence ${d.sentences[bad].doc}, R gives ${g[bad]}`;
          continue;
        }
        // How the model finds topics (D209): the run ends in the lesson's table, and the
        // counts of one step are what R counts once the word is taken out.
        if (p.kind === 'gibbs') {
          if (!GIBBS_MODES.includes(p.mode)) return `scene ${i + 1}: unknown gibbs mode ${p.mode}`;
          let d;
          try { d = gibbsData(lesson.setup, p); } catch (e) { return `scene ${i + 1}: ${e.message}`; }
          if (p.mode === 'run') {
            const end = d.frames[d.frames.length - 1].z.join();
            if (end !== d.table.join()) return `scene ${i + 1}: the run ends in ${end}, the lesson's table is ${d.table.join()}`;
            if (d.frames.length !== d.n + p.sweeps) return `scene ${i + 1}: ${d.frames.length} frames for ${p.sweeps} sweeps`;
            continue;
          }
          const r = (code) => { const x = live(lesson, `reszta <- ${p.words}[-${p.row}, ]\n${code}`); return x.ok ? x.value.values.map(Number) : []; };
          const at = (col) => `${p.words}$${col}[${p.row}]`;
          const pair = (test) => r(`c(sum(${test}reszta$${p.topic} == 1), sum(${test}reszta$${p.topic} == 2))`).join();
          const want = { sentence: pair(`reszta$${p.doc} == ${at(p.doc)} & `), word: pair(`reszta$${p.word} == ${at(p.word)} & `), topic: pair('') };
          for (const [name, value] of Object.entries(want)) {
            if (d[name].join() !== value) return `scene ${i + 1}: the picture counts ${name} ${d[name].join()}, R ${value}`;
          }
          continue;
        }
        // Observed against expected (D158): the ratios drawn must be R's.
        if (p.kind === 'ratio') {
          if (!RATIO_STEPS.includes(p.step)) return `scene ${i + 1}: unknown ratio step ${p.step}`;
          let d;
          try { d = ratioData(lesson.setup, p); } catch (e) { return `scene ${i + 1}: ${e.message}`; }
          const r = live(lesson, `${p.table}$O11 / (${p.table}$R1 * C1 / N)`);
          if (!r.ok) return `scene ${i + 1}: the ratio picture needs O11, R1, C1 and N`;
          const want = r.value.values.map(Number);
          const bad = d.rows.findIndex((row, k) => Math.abs(row.ratio - want[k]) > 1e-9);
          if (bad >= 0) return `scene ${i + 1}: the ratio picture draws ${d.rows[bad].ratio} for ${d.rows[bad].word}, R gives ${want[bad]}`;
          const top = live(lesson, `${p.table}$slowo[which.max(${p.table}$O11 / (${p.table}$R1 * C1 / N))]`);
          if (String(top.value.values[0]) !== d.top.word) return `scene ${i + 1}: the ratio picture's winner is ${d.top.word}, R says ${top.value.values[0]}`;
          continue;
        }
        if (!PICTURE_KINDS.includes(p.kind)) return `scene ${i + 1}: unknown picture kind ${p.kind}`;
        if (!p.question || !p.factor) return `scene ${i + 1}: picture needs a question and a factor`;
        if (p.kind !== 'pairs' && !p.answers) return `scene ${i + 1}: picture ${p.kind} needs the raw answers`;
        let d;
        try { d = surveyData(lesson.setup, p); } catch (e) { return `scene ${i + 1}: ${e.message}`; }
        if (d.levels.length < 2 || !d.codes.length) return `scene ${i + 1}: the picture's factor is empty`;
        if (d.codes.length > 10) return `scene ${i + 1}: ${d.codes.length} people do not fit the picture`;
        continue;
      }
      if (!scene.say || !scene.code) return `scene ${i + 1}: say and code are required`;
      const r = live(lesson, scene.code);
      if (!r.ok) return `scene ${i + 1} failed: ${r.error.message}`;
      if (scene.pick) {
        const entry = r.evalLog.findByText(scene.code, scene.pick);
        if (!entry) return `scene ${i + 1}: pick ${JSON.stringify(scene.pick)} is not an evaluated expression`;
      }
      if (scene.tap && !scene.code.includes(scene.tap)) return `scene ${i + 1}: tap ${JSON.stringify(scene.tap)} is not in the code`;
      // A pointer the picture cannot honour would point at nothing.
      if (scene.show) {
        const v = scene.pick ? r.evalLog.findByText(scene.code, scene.pick)?.value : r.value;
        const unknown = Object.keys(scene.show).filter((k) => !['absent', 'lit', 'sheet', 'excel', 'rows', 'ring', 'changes', 'col', 'noSum', 'shift'].includes(k));
        if (unknown.length) return `scene ${i + 1}: unknown show keys ${unknown.join(', ')}`;
        // show.col lights the column a scene adds; it must be in the picked table.
        if (scene.show.col && !(v?.attributes?.names?.values || []).map(String).includes(scene.show.col)) {
          return `scene ${i + 1}: show.col ${scene.show.col} is not a column of the picked table`;
        }
        // show.changes names words before and after a step: both columns must be in the
        // picked table, or the caption silently falls back to "rows with TRUE".
        if (scene.show.changes) {
          const cols = (v?.attributes?.names?.values || []).map(String);
          const { from, to } = scene.show.changes;
          if (!cols.includes(from) || !cols.includes(to)) return `scene ${i + 1}: show.changes needs columns ${from} and ${to} in the picked table`;
        }
        // show.ring frames rows of a table by a logical column: the table, the column
        // and the centre word must exist, or the scene silently draws no frame.
        if (scene.show.ring) {
          const { flag, column, word } = scene.show.ring;
          // The framed table: the picked value itself, or the table before `$`.
          const isDf = (x) => x?.attributes?.class?.values.includes('data.frame');
          const table = isDf(v) ? v : r.evalLog.entries.map((e) => e.value).find(isDf);
          const names = (table?.attributes?.names?.values || []).map(String);
          if (!names.includes(flag) || !names.includes(column)) return `scene ${i + 1}: show.ring needs columns ${flag} and ${column}`;
          const col = table.values[names.indexOf(column)].values.map(String);
          if (!col.includes(word)) return `scene ${i + 1}: show.ring word ${word} is not in ${column}`;
          const flags = table.values[names.indexOf(flag)].values;
          if (!flags.some((x) => x === true)) return `scene ${i + 1}: show.ring frames nothing`;
        }
        if (scene.show.absent) {
          const names = (v?.attributes?.names?.values || []).map(String);
          if (!v?.attributes?.class?.values.includes('table')) return `scene ${i + 1}: show.absent needs a table`;
          const present = scene.show.absent.filter((x) => names.includes(String(x)));
          if (present.length) return `scene ${i + 1}: show.absent names values that ARE in the table: ${present}`;
        }
        if (scene.show.excel && !['mixed', 'fill', 'blank'].includes(scene.show.excel.kind)) {
          return `scene ${i + 1}: show.excel.kind must be mixed, fill or blank`;
        }
        if (scene.show.lit != null && !(v?.values || []).includes(scene.show.lit)) {
          return `scene ${i + 1}: show.lit ${scene.show.lit} is not a code of the picked factor`;
        }
      }
    }
    return null;
  });

  check(`${id}: the sandbox and every chip run`, () => {
    for (const code of [lesson.play.code, ...lesson.play.chips].map((c) => withKeep(lesson.play, c))) {
      const r = live(lesson, code);
      if (!r.ok) return `${JSON.stringify(code)} failed: ${r.error.message}`;
    }
    return null;
  });

  for (const [slot, tk] of tasksOf(lesson)) {
    const what = slot === 'task' ? id : `${id} extra`;
    check(`${what}: its own solution passes its own check`, () => {
      const { run, session } = attempt(lesson, tk.solution);
      if (!run.ok) return `solution failed: ${run.error.message}`;
      const verdict = tk.check({ value: run.value, code: tk.solution, session });
      if (!verdict.ok) return `check rejected the solution: ${verdict.reason}`;
      return null;
    });

    check(`${what}: the starter does NOT pass`, () => {
      const { run, session } = attempt(lesson, tk.starter);
      if (run.ok) {
        const verdict = tk.check({ value: run.value, code: tk.starter, session });
        if (verdict.ok) return 'the starter already solves the task';
      }
      return null;
    });
  }

  // The extra task (D41) is a second question, not the first one again: its answer
  // must differ, the first task's solution must not pass it, and its solution must
  // fit the box that shows it.
  if (lesson.extra) {
    check(`${id} extra: it asks for something else than the task`, () => {
      const main = attempt(lesson, task.solution);
      if (lesson.extra.check({ value: main.run.value, code: task.solution, session: main.session }).ok) return 'the task\'s solution solves the extra task too';
      const extra = attempt(lesson, lesson.extra.solution);
      if (task.check({ value: extra.run.value, code: lesson.extra.solution, session: extra.session }).ok) return 'the extra solution solves the task too';
      const long = lesson.extra.solution.split('\n').filter((line) => line.length > 54);
      return long.length ? `solution lines too wide (>54): ${long.map((l) => JSON.stringify(l)).join(', ')}` : null;
    });
  }

  check(`${id}: markup is balanced`, () => {
    const strings = [
      lesson.title, ...lesson.scenes.map((s) => s.say), lesson.play.say || '',
      ...Object.values(lesson.terms || {}).flatMap((x) => [x.name, x.say]),
      ...tasksOf(lesson).flatMap(([, tk]) => [tk.prompt, ...tk.hints, ...Object.values(tk.messages), tk.success, tk.note || '']),
    ];
    const broken = strings.find((s) => (String(s).match(/\*\*/g) || []).length % 2 || (String(s).match(/`/g) || []).length % 2);
    return broken ? `unbalanced ** or \` in: ${JSON.stringify(broken).slice(0, 80)}` : null;
  });

  // The course's plain style (the teacher's own): short sentences joined by
  // "więc", "a", "bo", never an em dash. The en dash stays for ranges (1–5).
  check(`${id}: no em dashes in student-facing text`, () => {
    const strings = [
      lesson.title, ...lesson.scenes.map((s) => s.say), lesson.play.say || '',
      ...Object.values(lesson.terms || {}).flatMap((x) => [x.name, x.say]),
      ...tasksOf(lesson).flatMap(([, tk]) => [tk.prompt, ...tk.hints, ...Object.values(tk.messages), tk.success, tk.note || '']),
    ];
    const dashed = strings.find((s) => String(s).includes('—'));
    return dashed ? `em dash in: ${JSON.stringify(dashed).slice(0, 80)}` : null;
  });
}

// ---------------------------------------------------------------------------
// Near-misses: each lesson's own regression suite
// ---------------------------------------------------------------------------

for (const [lesson, slot, tk] of LESSONS.flatMap((l) => tasksOf(l).map(([slot, tk]) => [l, slot, tk]))) {
  const what = slot === 'task' ? lesson.id : `${lesson.id} extra`;
  for (const nm of tk.nearMisses || []) {
    check(`${what}: "${nm.name}" is diagnosed as ${nm.expect}`, () => {
      const { run, session } = attempt(lesson, nm.code);
      if (!run.ok) {
        // Some near-misses are meant to fail outright; those declare expect: 'error'.
        return nm.expect === 'error' ? null : `code failed to run: ${run.error.message}`;
      }
      if (nm.expect === 'error') return 'expected this to fail, but it ran';

      const result = tk.check({ value: run.value, code: nm.code, session });
      if (result.ok) return 'this near-miss was accepted as correct';
      const key = tk.diagnose?.({ value: run.value, code: nm.code, result });
      if (key !== nm.expect) return `diagnosed as "${key}", expected "${nm.expect}"`;
      if (!tk.messages[key]) return `no message for "${key}"`;
      return null;
    });
  }

  check(`${what}: has near-misses of its own`, () =>
    (tk.nearMisses || []).length >= 2 ? null : 'declare at least two near-misses');

  // A message nobody can reach is text that will rot: every key a task can say is
  // either the fallback, a missing call, or shown by a near-miss.
  if (slot === 'extra') {
    check(`${what}: every message is reached by a near-miss`, () => {
      const reached = new Set((tk.nearMisses || []).map((nm) => nm.expect));
      const idle = Object.keys(tk.messages).filter((k) => k !== 'general' && !k.startsWith('missing.') && !reached.has(k));
      return idle.length ? `no near-miss shows: ${idle.join(', ')}` : null;
    });
  }
}

// ---------------------------------------------------------------------------
// Lesson-specific extras
// ---------------------------------------------------------------------------

// D41: every exercise of lecture 2 offers a task for those who want more.
check('every exercise of lectures 2 and 3 has an extra task (D41, D64)', () => {
  const without = LESSONS.filter((l) => (l.lecture === 2 || l.lecture === 3) && !l.extra).map((l) => l.id);
  return without.length ? `no extra task: ${without.join(', ')}` : null;
});

check('lesson ids are unique and prerequisites exist', () => {
  const ids = LESSONS.map((l) => l.id);
  if (new Set(ids).size !== ids.length) return 'duplicate lesson id';
  for (const l of LESSONS) for (const r of l.requires || []) if (!ids.includes(r)) return `${l.id} requires unknown ${r}`;
  return null;
});

// Exercise 19 (D55): right answers written another way are right.
const percentagesLesson = LESSONS.find((l) => l.id === 'percentages');
if (percentagesLesson) {
  const ways = {
    'the keys the other way round': 'ankieta |> filter(!is.na(opinia)) |> count(opinia, miasto) |> group_by(miasto) |> mutate(procent = n / sum(n) * 100)',
    'group_by() and summarise(n = n()) instead of count()': 'ankieta |> filter(!is.na(opinia)) |> group_by(miasto, opinia) |> summarise(n = n()) |> mutate(procent = n / sum(n) * 100)',
    'drop_na() instead of filter()': 'ankieta |> drop_na(opinia) |> count(miasto, opinia) |> group_by(miasto) |> mutate(procent = n / sum(n) * 100)',
  };
  for (const [name, code] of Object.entries(ways)) {
    check(`percentages: ${name} is accepted`, () => {
      const { run, session } = attempt(percentagesLesson, code);
      if (!run.ok) return `failed: ${run.error.message}`;
      const v = percentagesLesson.task.check({ value: run.value, code, session });
      return v.ok ? null : `rejected: ${v.reason}`;
    });
  }
}

// Exercise 20 (D57): the gap filled another way is still filled.
const crosstabLesson = LESSONS.find((l) => l.id === 'crosstab');
if (crosstabLesson) {
  const S = 'ankieta |> count(plec, miasto) |> ';
  const ways = {
    'values_fill as a list': S + 'pivot_wider(names_from = miasto, values_from = n, values_fill = list(n = 0))',
    'replace_na() after the pivot': S + 'pivot_wider(names_from = miasto, values_from = n) |> replace_na(list(Warszawa = 0))',
    'replace_na() inside mutate()': S + 'pivot_wider(names_from = miasto, values_from = n) |> mutate(Warszawa = replace_na(Warszawa, 0))',
  };
  for (const [name, code] of Object.entries(ways)) {
    check(`crosstab: ${name} is accepted`, () => {
      const { run, session } = attempt(crosstabLesson, code);
      if (!run.ok) return `failed: ${run.error.message}`;
      const v = crosstabLesson.task.check({ value: run.value, code, session });
      return v.ok ? null : `rejected: ${v.reason}`;
    });
  }
}

// Exercise 21 (D58, D70, D74): a rounded mean, n beside it, or the pair grouped the
// other way round are still the ranking.
const batteryLesson = LESSONS.find((l) => l.id === 'battery');
if (batteryLesson) {
  const L = 'ankieta |> pivot_longer(sad:media, names_to = "instytucja", values_to = "zaufanie") |> ';
  const ways = {
    'a rounded mean': L + 'group_by(plec, instytucja) |> summarise(srednia = round(mean(zaufanie), 2)) |> arrange(plec, srednia)',
    'n of the ratings beside the mean': L + 'group_by(plec, instytucja) |> summarise(srednia = mean(zaufanie), n = n()) |> arrange(plec, srednia)',
    'the pair grouped the other way round': L + 'group_by(instytucja, plec) |> summarise(srednia = mean(zaufanie)) |> arrange(plec, srednia)',
    'men above women': L + 'group_by(plec, instytucja) |> summarise(srednia = mean(zaufanie)) |> arrange(desc(plec), srednia)',
    'a mean rounded to one decimal': L + 'group_by(plec, instytucja) |> summarise(srednia = round(mean(zaufanie), 1)) |> arrange(plec, srednia)',
    'arrange() inside each group': L + 'group_by(plec, instytucja) |> summarise(srednia = mean(zaufanie)) |> arrange(srednia, .by_group = TRUE)',
    'na.rm = TRUE out of habit': L + 'group_by(plec, instytucja) |> summarise(srednia = mean(zaufanie, na.rm = TRUE)) |> arrange(plec, srednia)',
    'the ratings picked by -c(id, plec)': 'ankieta |> pivot_longer(-c(id, plec), names_to = "instytucja", values_to = "zaufanie") |> group_by(plec, instytucja) |> summarise(srednia = mean(zaufanie)) |> arrange(plec, srednia)',
  };
  for (const [name, code] of Object.entries(ways)) {
    check(`battery: ${name} is accepted`, () => {
      const { run, session } = attempt(batteryLesson, code);
      if (!run.ok) return `failed: ${run.error.message}`;
      const v = batteryLesson.task.check({ value: run.value, code, session });
      return v.ok ? null : `rejected: ${v.reason}`;
    });
  }
}

// References to other exercises are written by id and numbered at load (D65): a new
// exercise moves the numbers after it, and a hard-written one would point elsewhere.
{
  const { readdirSync, readFileSync } = await import('node:fs');
  const dir = new URL('../src/lessons/', import.meta.url);
  check('no exercise number is written by hand in a lesson', () => {
    const bad = [];
    for (const f of readdirSync(dir).filter((x) => x.endsWith('.js'))) {
      readFileSync(new URL(f, dir), 'utf8').split('\n').forEach((line, i) => {
        if (/^\s*(\*|\/\/)/.test(line)) return;
        if (/ćw\.\s?\d|ćwiczeni\w*\s\d/.test(line)) bad.push(`${f}:${i + 1}`);
      });
    }
    return bad.length ? bad.join(', ') : null;
  });
  check('references by id become the right numbers', () => {
    const l = LESSONS.find((x) => x.id === 'reporting');
    const want = `ćw. ${LESSONS.findIndex((x) => x.id === 'crosstab') + 1}`;
    return l.scenes.some((sc) => (sc.say || '').includes(want)) && !JSON.stringify(LESSONS).includes('{ćw:') ? null : 'unresolved or wrong';
  });
}

check('reporting: the capstone lays its report out across, with pivot_wider() (D64)', () => {
  const l = LESSONS.find((x) => x.id === 'reporting');
  return l.scenes.some((sc) => /pivot_wider\(/.test(sc.code || '')) ? null : 'no scene with pivot_wider()';
});

// D67: lecture 3 read as a student. Right answers by another road pass, and the
// engine says what RStudio would say.
for (const [id, slot, code] of [
  ['percentages', 'extra', 'ankieta |> group_by(miasto) |> summarise(procent = mean(opinia == "dobra", na.rm = TRUE) * 100)'],
  ['crosstab', 'task', 'ankieta |> group_by(plec, miasto) |> summarise(n = n()) |> pivot_wider(names_from = miasto, values_from = n, values_fill = 0)'],
  ['crosstab', 'task', 'ankieta |> count(plec, miasto) |> pivot_wider(names_from = miasto, values_from = n, values_fill = 0) |> mutate(razem = Gdańsk + Kraków + Warszawa)'],
  ['battery', 'extra', 'ankieta |> pivot_longer(sad:media, names_to = "instytucja", values_to = "zaufanie") |> group_by(instytucja) |> summarise(procent = mean(zaufanie >= 4) * 100, n = n()) |> arrange(desc(procent))'],
  ['battery', 'extra', 'ankieta |> pivot_longer(sad:media, names_to = "instytucja", values_to = "zaufanie") |> group_by(instytucja) |> summarise(procent = mean(zaufanie >= 4) * 100, srednia = mean(zaufanie)) |> arrange(desc(procent))'],
  ['battery', 'extra', 'ankieta |> pivot_longer(sad:media, names_to = "instytucja", values_to = "zaufanie") |> group_by(instytucja) |> summarise(procent = sum(zaufanie >= 4) / n() * 100) |> arrange(desc(procent))'],
  ['joining', 'task', 'ankieta |> left_join(miasta, by = "miasto") |> count(region) |> mutate(region = replace_na(region, "brak danych"))'],
  ['plot-report', 'task', 'ggplot(wedlug_plci, aes(x = plec, y = procent)) + geom_col() + geom_text(aes(label = paste0("n = ", n)), vjust = -0.5) + labs(title = "Zadowoleni z zajęć")'],
  ['plot-report', 'task', 'ggplot(wedlug_plci, aes(x = plec, y = procent, label = n)) + geom_col() + geom_text(vjust = -0.5) + labs(title = "Zadowoleni z zajęć")'],
  ['plot-order', 'task', 'ankieta |> mutate(praktyka = fct_relevel(praktyka, "za mało", "w sam raz", "za dużo")) |> ggplot(aes(x = praktyka)) + geom_bar()'],
  ['plot-first', 'task', 'ggplot(srednie, aes(x = miasto, y = round(srednia, 1))) + geom_col() + labs(y = "Średnia ocena")'],
  ['plot-count', 'task', 'ggplot(ankieta, aes(x = plec)) + geom_bar(width = 0.5, fill = "grey")'],
  ['plot-fill', 'task', 'ggplot(ankieta, aes(x = miasto, fill = plec)) + geom_bar(position = "fill") + scale_fill_manual(values = c(K = "tomato", M = "steelblue"))'],
  ['plot-first', 'task', 'ggplot(srednie, aes(x = miasto, y = srednia)) + geom_col(width = 0.5) + labs(y = "Średnia ocena")'],
  ['reporting', 'task', 'ankieta |> filter(!is.na(wiek), !is.na(ocena)) |> mutate(grupa = if_else(wiek >= 40, "40+", "do 39")) |> group_by(grupa) |> summarise(n = n(), procent = mean(ocena >= 4) * 100)'],
  ['reporting', 'extra', 'ankieta |> drop_na(wiek, ocena) |> mutate(grupa = if_else(wiek >= 40, "40+", "do 39")) |> group_by(grupa) |> summarise(n = n(), procent = mean(ocena >= 4) * 100) |> ggplot(aes(x = grupa, y = procent)) + geom_bar(stat = "identity")'],
]) {
  check(`${id}${slot === 'extra' ? ' extra' : ''}: a right answer by another road passes (D67): ${code.slice(0, 60)}`, () => {
    const lesson = LESSONS.find((l) => l.id === id);
    const { run, session } = attempt(lesson, code);
    if (!run.ok) return `failed: ${run.error.message}`;
    const v = lesson[slot].check({ value: run.value, code, session });
    return v.ok ? null : `rejected: ${v.reason}`;
  });
}

for (const [what, code, key] of [
  ['na_if() with a text code on numbers', 'na_if(c(4, 99), "99")', 'err.naIfTextCode'],
  ['na_if() with a number code on text', 'na_if(c("a", "nie wiem"), 9)', 'err.naIfNumberCode'],
  ['.by in summarise()', 'data.frame(g = c("a", "b"), x = 1:2) |> summarise(m = mean(x), .by = g)', 'err.dotBy'],
  ['values_fn in pivot_wider()', 'data.frame(g = c("a", "b"), k = c("x", "x"), v = 1:2) |> pivot_wider(names_from = k, values_from = v, values_fn = mean)', 'err.pivotValuesFn'],
  ['.by in mutate()', 'data.frame(g = c("a", "b"), x = 1:2) |> mutate(m = mean(x), .by = g)', 'err.dotBy'],
]) {
  check(`engine (D67): ${what} stops as in RStudio`, () => {
    const r = new RSession({ trace: false }).run(code);
    return !r.ok && r.error.key === key ? null : `got ${r.ok ? 'no error' : r.error.key}`;
  });
}

// D76: lecture 4 read with the one-idea lens. A column as a label setting is the
// fill slip again; real ggplot2 the trainer lacks is named, never "a typo".
{
  const T = 'tab <- data.frame(g = c("K", "M"), p = c(100, 40), n = c(4, 5))\n';
  for (const [what, code, key, says] of [
    ['a column as the label setting', 'ggplot(tab, aes(x = g, y = p)) + geom_col() + geom_text(label = n)', 'err.ggOutsideAes', 'aes(label = n)'],
    ['scale_x_discrete() for the order', 'ggplot(tab, aes(x = g, y = p)) + geom_col() + scale_x_discrete(limits = c("M", "K"))', 'err.unsupportedFn', 'levels'],
    ['scale_y_continuous()', 'ggplot(tab, aes(x = g, y = p)) + geom_col() + scale_y_continuous()', 'err.unsupportedFn', 'ggplot2'],
    ['geom_label()', 'ggplot(tab, aes(x = g, y = p)) + geom_col() + geom_label(aes(label = n))', 'err.unsupportedFn', 'ggplot2'],
    ['ggsave()', 'ggsave("wykres.png")', 'err.unsupportedFn', 'Dalej w RStudio'],
    // D77, exercise 25 read as a student.
    ['a column name in quotes on y', 'ggplot(tab, aes(x = g, y = "p")) + geom_col()', 'err.ggQuotedColumn', 'aes(y = p)'],
    ['a layer inside ggplot() after a comma', 'ggplot(tab, aes(x = g, y = p), geom_col())', 'err.ggLayerInside', '+ geom_col()'],
    ['a layer in place of aes()', 'ggplot(tab, geom_col())', 'err.ggLayerInside', '+ geom_col()'],
    ['a layer without brackets', 'ggplot(tab, aes(x = g, y = p)) + geom_col', 'err.ggPlusFunction', '+ geom_col()'],
    ['after_stat() from a tutorial', 'ggplot(tab, aes(x = g, y = after_stat(count))) + geom_bar()', 'err.unsupportedFn', 'liczy sam'],
    // D86: the third fill.
    ['too few colours for the groups', 'tab2 <- data.frame(g = c("a", "b"), s = c("K", "M"))\nggplot(tab2, aes(x = g, fill = s)) + geom_bar() + scale_fill_manual(values = "red")', 'err.ggScaleFew', 'kolorów 1'],
    ['element_text() inside theme()', 'ggplot(tab, aes(x = g, y = p)) + geom_col() + theme(axis.text.x = element_text(angle = 45))', 'err.unsupportedFn', 'legend.position'],
  ]) {
    check(`engine (D76): ${what} gets a message of its own`, () => {
      const r = new RSession({ trace: false }).run(T + code);
      if (r.ok) return 'no error';
      return r.error.key === key && r.error.message.includes(says) ? null : `got ${r.error.key}: ${r.error.message}`;
    });
  }
}

check('engine (D67): a name may hold Polish letters, as in R', () => {
  const r = new RSession({ trace: false }).run('średnia <- 3\nśrednia + 1');
  return r.ok && r.value?.values?.[0] === 4 ? null : `got ${r.ok ? JSON.stringify(r.value?.values) : r.error.message}`;
});

// Exercise 23's extra task (D61): the report drawn and decorated is still the report.
const reportingLesson = LESSONS.find((l) => l.id === 'reporting');
if (reportingLesson) {
  const base = reportingLesson.extra.starter;
  const ways = {
    'a fixed colour': base + 'ggplot(aes(x = grupa, y = procent)) +\n  geom_col(fill = "steelblue")',
    'a colour per group': base + 'ggplot(aes(x = grupa, y = procent, fill = grupa)) +\n  geom_col()',
    'the bars turned': base + 'ggplot(aes(x = grupa, y = procent)) +\n  geom_col() +\n  coord_flip()',
    'n written on the bars': base + 'ggplot(aes(x = grupa, y = procent)) +\n  geom_col() +\n  geom_text(aes(label = n), vjust = -0.5)',
  };
  for (const [name, code] of Object.entries(ways)) {
    check(`reporting extra: ${name} is accepted`, () => {
      const { run, session } = attempt(reportingLesson, code);
      if (!run.ok) return `failed: ${run.error.message}`;
      const v = reportingLesson.extra.check({ value: run.value, code, session });
      return v.ok ? null : `rejected: ${v.reason}`;
    });
  }
}

// Exercise 24 (D62): the right plot decorated, or drawn with geom_bar(stat = "identity").
const plotFirstLesson = LESSONS.find((l) => l.id === 'plot-first');
if (plotFirstLesson) {
  const B = 'ggplot(srednie, aes(x = miasto, y = srednia))';
  const L = ' + labs(y = "Średnia ocena")';
  const ways = {
    'a fixed colour': `${B} + geom_col(fill = "steelblue")${L}`,
    'the bars turned': `${B} + geom_col()${L} + coord_flip()`,
    'the means written on the bars': `${B} + geom_col() + geom_text(aes(label = srednia), vjust = -0.5)${L}`,
    'geom_bar(stat = "identity")': `${B} + geom_bar(stat = "identity")${L}`,
  };
  for (const [name, code] of Object.entries(ways)) {
    check(`plot-first: ${name} is accepted`, () => {
      const { run, session } = attempt(plotFirstLesson, code);
      if (!run.ok) return `failed: ${run.error.message}`;
      const v = plotFirstLesson.task.check({ value: run.value, code, session });
      return v.ok ? null : `rejected: ${v.reason}`;
    });
  }
  // Decoration is not a different answer, and a different answer is not decoration.
  check('plot-first: the counts, decorated, are still refused', () => {
    const code = 'ggplot(liczby, aes(x = miasto, y = n)) + geom_col(fill = "steelblue") + labs(y = "Średnia ocena")';
    const { run, session } = attempt(plotFirstLesson, code);
    return plotFirstLesson.task.check({ value: run.value, code, session }).ok ? 'accepted' : null;
  });
}

const grouping = LESSONS.find((l) => l.id === 'grouping');
if (grouping) {
  check('grouping: column order and integer/double do not matter', () => {
    const code = 'ankieta |> group_by(miasto) |> summarise(srednia_ocena = mean(ocena, na.rm = TRUE), liczba = n() * 1.0)';
    const { run, session } = attempt(grouping, code);
    if (!run.ok) return `failed: ${run.error.message}`;
    const verdict = grouping.task.check({ value: run.value, code, session });
    return verdict.ok ? null : `rejected a correct variant: ${verdict.reason}`;
  });

  check('grouping: the data really contains the missing answer the task depends on', () => {
    const { run } = attempt(grouping, 'sum(is.na(ankieta$ocena))');
    return run.value?.values[0] === 1 ? null : `expected exactly one NA, got ${run.value?.values[0]}`;
  });

  check('grouping: the key scene evaluates mean(wiek) once per group', () => {
    const scene = grouping.scenes.find((sc) => sc.tap === 'mean(wiek)');
    if (!scene) return 'no scene points at mean(wiek)';
    const r = live(grouping, scene.code);
    const node = r.evalLog.findByText(scene.code, 'mean(wiek)')?.node;
    const n = node ? r.evalLog.entriesFor(node).length : 0;
    return n === 3 ? null : `mean(wiek) evaluated ${n} times, the scene promises 3`;
  });
}

const factorsLesson = LESSONS.find((l) => l.id === 'factors');
if (factorsLesson) {
  check('factors: nobody chose 1 -- the empty level the lesson is built on', () => {
    const { run } = attempt(factorsLesson, 'c(sum(odpowiedzi == 1), min(odpowiedzi), max(odpowiedzi))');
    const [ones, lo, hi] = run.value?.values || [];
    return ones === 0 && lo === 2 && hi === 5 ? null : `expected no 1s and answers 2..5, got ${ones} / ${lo}..${hi}`;
  });

  for (const code of [
    'ocena <- factor(odpowiedzi, levels = 1:5, labels = skala)\ntable(ocena)',
    'table(factor(skala[odpowiedzi], levels = skala))',
  ]) {
    check(`factors: a correct variant is accepted: ${JSON.stringify(code)}`, () => {
      const { run, session } = attempt(factorsLesson, code);
      if (!run.ok) return `failed: ${run.error.message}`;
      const verdict = factorsLesson.task.check({ value: run.value, code, session });
      return verdict.ok ? null : `rejected a correct variant: ${verdict.reason}`;
    });
  }

  check('factors: scene 3 really puts code 3 under the answer 4', () => {
    const { run } = attempt(factorsLesson, 'as.integer(factor(odpowiedzi))[odpowiedzi == 4]');
    const codes = run.value?.values || [];
    return codes.length && codes.every((c) => c === 3) ? null : `codes under 4: ${codes.join(', ')}`;
  });
}

// Correct answers written the way students write them, not the way the lesson does
// (D156: a walk through exercises 50-53 found two of them rejected).
const ACCEPTED = {
  'topic-stop': [
    'count(zdania, zdanie, lemat) |> count(lemat) |> filter(n >= 3)',
    'zdania |> group_by(lemat, zdanie) |> summarise(n = n()) |> count(lemat) |> filter(n >= 3)',
    'zdania |> group_by(lemat) |> summarise(ile = n_distinct(zdanie)) |> filter(ile >= 3)',
  ],
  'topic-dtm': [
    'slowa <- count(zdania, zdanie, lemat)\ndtm <- pivot_wider(slowa, names_from = lemat, values_from = n, values_fill = 0)\nround(mean(unlist(dtm[, -1]) == 0), 1)',
  ],
  'str-table': [
    String.raw`mowy |>
  mutate(hit = str_count(tekst, regex("\\bpolsk", ignore_case = TRUE)),
         slowa = str_count(tekst, "\\S+")) |>
  group_by(debata) |>
  summarise(na_100 = 100 * sum(hit) / sum(slowa))`,
    'mowy |>\n  mutate(tekst = str_to_lower(tekst), hit = str_count(tekst, "polsk"), slowa = str_count(tekst, " ") + 1) |>\n  group_by(debata) |>\n  summarise(na_100 = round(100 * sum(hit) / sum(slowa), 1))',
    'mowy |>\n  group_by(debata) |>\n  summarise(na_100 = 100 * sum(str_count(str_to_lower(tekst), "polsk")) / sum(lengths(str_split(tekst, " "))))',
  ],
  'txt-tokens': [
    String.raw`slowa <- unlist(str_split(sejm$mowa, " "))
czyste <- str_remove_all(str_to_lower(slowa), "^\\p{P}+|\\p{P}+$")
unique(czyste[nchar(czyste) > 0])`,
  ],
  'txt-stop': [
    'slowa <- mowy$slowo\nmoja <- c(setdiff(c("na", "to", "się", "nie", "ma", "w", "i", "z", "że", "jest", "tak", "bardzo", "dobrze"), "nie"), "panie", "marszałku", "wysoka", "izbo")\nslowa[!(slowa %in% moja)]',
    'moja <- c("na", "to", "się", "ma", "w", "i", "z", "że", "jest", "tak", "bardzo", "dobrze", "panie", "marszałku", "wysoka", "izbo")\nmowy |> filter(!slowo %in% moja)',
  ],
  'txt-forms': [
    'formy |>\n  filter(!str_detect(slowo, "^sądow")) |>\n  summarise(razem = sum(n))',
    'formy |>\n  filter(!str_detect(slowo, "^sądow")) |>\n  pull(n) |>\n  sum()',
    'sum(formy$n[!grepl("^sądow", formy$slowo)])',
  ],
};
for (const [id, codes] of Object.entries(ACCEPTED)) {
  const lesson = LESSONS.find((l) => l.id === id);
  codes.forEach((code, k) => check(`${id}: student variant ${k + 1} is accepted`, () => {
    const { run, session } = attempt(lesson, code);
    if (!run.ok) return `failed: ${run.error.message}`;
    const verdict = lesson.task.check({ value: run.value, code, session });
    return verdict.ok ? null : `rejected a correct variant: ${verdict.reason}`;
  }));
}

// D39: an answer whose rows come in another order is the same answer, where a task says so.
check('row order can be ignored when comparing tables, and nothing else is', () => {
  const s = new RSession({ trace: false });
  const table = (code) => s.run(code).value;
  const a = table('data.frame(g = c("K", "K", "M"), q = c("p1", "p2", "p1"), x = c(3, 2.5, 4.666667))');
  const moved = table('data.frame(q = c("p1", "p1", "p2"), g = c("K", "M", "K"), x = c(3, 4.6666667, 2.5))');
  const changed = table('data.frame(g = c("K", "K", "M"), q = c("p1", "p2", "p1"), x = c(3, 2.5, 4))');
  const swapped = table('data.frame(g = c("K", "K", "M"), q = c("p2", "p1", "p1"), x = c(3, 2.5, 4.666667))');
  if (valuesEqual(a, moved)) return 'rows in another order pass without being asked';
  if (!valuesEqual(a, moved, { ignoreRowOrder: true, tolerance: 1e-6 })) return 'the same rows in another order are refused';
  if (valuesEqual(a, changed, { ignoreRowOrder: true })) return 'a changed value passes';
  return valuesEqual(a, swapped, { ignoreRowOrder: true }) ? 'values attached to other rows pass' : null;
});

// Exercise 33 (D91): the change over 30 years computed another way is still that change.
const modelLineLesson = LESSONS.find((l) => l.id === 'model-line');
if (modelLineLesson) {
  const M = 'm <- lm(godziny ~ wiek, data = ankieta)\n';
  const ways = {
    'the slope by position': M + 'coef(m)[2] * 30',
    'the slope from m$coefficients': M + 'm$coefficients["wiek"] * 30',
    'thirty times first': M + '30 * coef(m)[["wiek"]]',
    'rounded to two decimals': M + 'round(coef(m)["wiek"] * 30, 2)',
    'rounded to one decimal': M + 'round(coef(m)["wiek"] * 30, 1)',
    'the prediction at 50 minus at 20': M + 'predict(m, data.frame(wiek = 50)) - predict(m, data.frame(wiek = 20))',
    'the model built inside': 'coef(lm(godziny ~ wiek, data = ankieta))["wiek"] * 30',
  };
  for (const [name, code] of Object.entries(ways)) {
    check(`model-line: ${name} is accepted`, () => {
      const { run, session } = attempt(modelLineLesson, code);
      if (!run.ok) return `failed: ${run.error.message}`;
      const v = modelLineLesson.task.check({ value: run.value, code, session });
      return v.ok ? null : `rejected: ${v.reason}`;
    });
  }
}

// Exercise 34 (D92): the row below the line, found another way, is still that row.
const modelResidualsLesson = LESSONS.find((l) => l.id === 'model-residuals');
if (modelResidualsLesson) {
  const M = 'm <- lm(godziny ~ wiek, data = ankieta)\n';
  const ways = {
    'resid() for residuals()': M + 'which.min(resid(m))',
    'the first of the order': M + 'order(residuals(m))[1]',
    'the name of the smallest': M + 'names(which.min(residuals(m)))',
    'real minus fitted': M + 'which.min(ankieta$godziny - fitted(m))',
    'which() of the minimum': M + 'which(residuals(m) == min(residuals(m)))',
    'the row of the table': M + 'ankieta[which.min(residuals(m)), ]',
  };
  for (const [name, code] of Object.entries(ways)) {
    check(`model-residuals: ${name} is accepted`, () => {
      const { run, session } = attempt(modelResidualsLesson, code);
      if (!run.ok) return `failed: ${run.error.message}`;
      const v = modelResidualsLesson.task.check({ value: run.value, code, session });
      return v.ok ? null : `rejected: ${v.reason}`;
    });
  }
}

// D93: the R lines beside Python run in the engine and give the number on screen;
// the Python lines are run by diff-python.mjs. The notes keep to the note budget.
for (const lesson of LESSONS.filter((l) => l.play?.python)) {
  const spec = lesson.play.python;
  check(`${lesson.id}: the R lines beside Python give the numbers on screen`, () => {
    const session = new RSession({ trace: false, persist: true });
    session.run(lesson.setup);
    if (lesson.play.keep) session.run(lesson.play.keep);
    for (const row of spec.rows) {
      const r = session.run(row.r);
      if (!r.ok) return `${row.r}: ${r.error.message}`;
      if (row.out == null) continue;
      const v = r.value;
      const problem = numbersMatch(row.out, v && v.kind === 'atomic' ? v.values.map(Number) : null);
      if (problem) return `${row.r}: ${problem}`;
    }
    return null;
  });
  check(`${lesson.id}: the Python notes stay short and balanced`, () => {
    const long = spec.notes.filter((n) => visible(n) > BUDGET.message);
    if (long.length) return `over ${BUDGET.message}: ${long.join(' | ')}`;
    const odd = spec.notes.filter((n) => (n.match(/`/g) || []).length % 2);
    return odd.length ? `unbalanced code marks: ${odd.join(' | ')}` : null;
  });
}

// Step zero (D101): the table prepared another way is still the prepared table, and the
// correlation counted another way is still -0.762.
{
  const lesson = LESSONS.find((l) => l.id === "model-data");
  const ways = {
    "filter out the code": "badanie |> filter(godziny != 99)",
    "ifelse in mutate": "badanie |> mutate(godziny = ifelse(godziny == 99, NA, godziny))",
    "base R assignment": "badanie$godziny[which(badanie$godziny == 99)] <- NA\nbadanie",
    "a saved table": "czyste <- badanie |> mutate(godziny = na_if(godziny, 99))\nczyste",
  };
  for (const [name, code] of Object.entries(ways)) {
    check(`model-data: ${name} is accepted`, () => {
      const { run, session } = attempt(lesson, code);
      if (!run.ok) return `failed: ${run.error.message}`;
      const v = lesson.task.check({ value: run.value, code, session });
      return v.ok ? null : `rejected: ${v.reason}`;
    });
  }
}
{
  const lesson = LESSONS.find((l) => l.id === "model-cor");
  const ways = {
    "the other way round": "cor(czyste$godziny, czyste$wiek, use = \"complete.obs\")",
    "pairwise": "cor(czyste$wiek, czyste$godziny, use = \"pairwise.complete.obs\")",
    "after drop_na": "pary <- czyste |> drop_na(godziny)\ncor(pary$wiek, pary$godziny)",
    "after filter": "pary <- czyste |> filter(!is.na(godziny))\ncor(pary$wiek, pary$godziny)",
    "rounded": "round(cor(czyste$wiek, czyste$godziny, use = \"complete.obs\"), 3)",
    "dplyr summarise": "czyste |> summarise(r = cor(wiek, godziny, use = \"complete.obs\"))",
    "drop_na then summarise": "czyste |> drop_na(godziny) |> summarise(r = cor(wiek, godziny))",
  };
  for (const [name, code] of Object.entries(ways)) {
    check(`model-cor: ${name} is accepted`, () => {
      const { run, session } = attempt(lesson, code);
      if (!run.ok) return `failed: ${run.error.message}`;
      const v = lesson.task.check({ value: run.value, code, session });
      return v.ok ? null : `rejected: ${v.reason}`;
    });
  }
}

// Exercise 35 (D94): the line read at 25, 45 and 65 another way is still that reading.
{
  const lesson = LESSONS.find((l) => l.id === "model-predict");
  const M = "m <- lm(godziny ~ wiek, data = ankieta)\n";
  const ways = {
    "newdata named": M + "predict(m, newdata = data.frame(wiek = c(25, 45, 65)))",
    "rounded to two decimals": M + "round(predict(m, data.frame(wiek = c(25, 45, 65))), 2)",
    "the line written out": M + "coef(m)[1] + coef(m)[2] * c(25, 45, 65)",
    "a table made first": M + "nowi <- data.frame(wiek = c(25, 45, 65))\npredict(m, nowi)",
    "the model built inside": "predict(lm(godziny ~ wiek, data = ankieta), data.frame(wiek = c(25, 45, 65)))",
  };
  for (const [name, code] of Object.entries(ways)) {
    check(`model-predict: ${name} is accepted`, () => {
      const { run, session } = attempt(lesson, code);
      if (!run.ok) return `failed: ${run.error.message}`;
      const v = lesson.task.check({ value: run.value, code, session });
      return v.ok ? null : `rejected: ${v.reason}`;
    });
  }
}

// Exercise 36 (D95): a model whose groups get their own means is right, however written.
{
  const lesson = LESSONS.find((l) => l.id === "model-groups");
  const M = "";
  const ways = {
    "as.character() in the formula": M + "lm(zadowolenie ~ as.character(wyksztalcenie), data = oceny)",
    "a factor column made first": M + "oceny$wyksztalcenie <- factor(oceny$wyksztalcenie)\nlm(zadowolenie ~ wyksztalcenie, data = oceny)",
    "a labelled factor with mutate()": M + "oceny <- oceny |> mutate(poziom = factor(wyksztalcenie, levels = 1:3, labels = c(\"podstawowe\", \"średnie\", \"wyższe\")))\nlm(zadowolenie ~ poziom, data = oceny)",
    "another base group": M + "lm(zadowolenie ~ relevel(factor(wyksztalcenie), \"2\"), data = oceny)",
    "the coefficients": M + "coef(lm(zadowolenie ~ factor(wyksztalcenie), data = oceny))",
    "the model saved": M + "m <- lm(zadowolenie ~ factor(wyksztalcenie), data = oceny)\nm",
  };
  for (const [name, code] of Object.entries(ways)) {
    check(`model-groups: ${name} is accepted`, () => {
      const { run, session } = attempt(lesson, code);
      if (!run.ok) return `failed: ${run.error.message}`;
      const v = lesson.task.check({ value: run.value, code, session });
      return v.ok ? null : `rejected: ${v.reason}`;
    });
  }
}

// Exercise 37 (D96): the number of people in the model, counted another way, is still 17.
{
  const lesson = LESSONS.find((l) => l.id === "model-summary");
  const M = "m <- lm(godziny ~ wiek, data = ankieta)\n";
  const ways = {
    "length of the residuals": M + "length(residuals(m))",
    "length of the fitted values": M + "length(fitted(m))",
    "rows of the model frame": M + "nrow(m$model)",
    "the answers that are there": M + "sum(!is.na(ankieta$godziny))",
    "rows minus gaps": M + "nrow(ankieta) - sum(is.na(ankieta$godziny))",
    "degrees of freedom added up": M + "sum(summary(m)$df[1:2])",
    "counted by dplyr": M + "ankieta |> filter(!is.na(godziny)) |> count()",
  };
  for (const [name, code] of Object.entries(ways)) {
    check(`model-summary: ${name} is accepted`, () => {
      const { run, session } = attempt(lesson, code);
      if (!run.ok) return `failed: ${run.error.message}`;
      const v = lesson.task.check({ value: run.value, code, session });
      return v.ok ? null : `rejected: ${v.reason}`;
    });
  }
}

// Exercise 38 (D97): the gap at the same age, however it is taken out, is still 0.08.
{
  const lesson = LESSONS.find((l) => l.id === "model-control");
  const M = "";
  const ways = {
    "the model saved first": M + "m <- lm(godziny ~ plec + wiek, data = siec)\ncoef(m)[\"plecM\"]",
    "the other order of terms": M + "coef(lm(godziny ~ wiek + plec, data = siec))[\"plecM\"]",
    "by position": M + "coef(lm(godziny ~ plec + wiek, data = siec))[2]",
    "rounded": M + "round(coef(lm(godziny ~ plec + wiek, data = siec))[2], 2)",
    "women against men": M + "coef(lm(godziny ~ relevel(factor(plec), \"M\") + wiek, data = siec))[2]",
    "from the summary": M + "summary(lm(godziny ~ plec + wiek, data = siec))$coefficients[2]",
  };
  for (const [name, code] of Object.entries(ways)) {
    check(`model-control: ${name} is accepted`, () => {
      const { run, session } = attempt(lesson, code);
      if (!run.ok) return `failed: ${run.error.message}`;
      const v = lesson.task.check({ value: run.value, code, session });
      return v.ok ? null : `rejected: ${v.reason}`;
    });
  }
}

// Exercise 39 (D98): the points with lm()'s line, drawn another way, are still that plot.
{
  const lesson = LESSONS.find((l) => l.id === "model-report");
  const M = "";
  const ways = {
    "without the band": M + "ggplot(ankieta, aes(x = wiek, y = godziny)) + geom_point() + geom_smooth(method = \"lm\", se = FALSE)",
    "method as a function": M + "ggplot(ankieta, aes(x = wiek, y = godziny)) + geom_point() + geom_smooth(method = lm)",
    "the line drawn first": M + "ggplot(ankieta, aes(x = wiek, y = godziny)) + geom_smooth(method = \"lm\") + geom_point()",
    "with labels": M + "ggplot(ankieta, aes(x = wiek, y = godziny)) + geom_point() + geom_smooth(method = \"lm\") + labs(x = \"Wiek\", y = \"Godziny\", title = \"Wiek a internet\")",
    "a coloured line": M + "ggplot(ankieta, aes(x = wiek, y = godziny)) + geom_point() + geom_smooth(method = \"lm\", colour = \"red\")",
    "the formula written out": M + "ggplot(ankieta, aes(x = wiek, y = godziny)) + geom_point() + geom_smooth(method = \"lm\", formula = y ~ x)",
    "a minimal theme": M + "ggplot(ankieta, aes(x = wiek, y = godziny)) + geom_point() + geom_smooth(method = \"lm\") + theme_minimal()",
  };
  for (const [name, code] of Object.entries(ways)) {
    check(`model-report: ${name} is accepted`, () => {
      const { run, session } = attempt(lesson, code);
      if (!run.ok) return `failed: ${run.error.message}`;
      const v = lesson.task.check({ value: run.value, code, session });
      return v.ok ? null : `rejected: ${v.reason}`;
    });
  }
}

// D33, D34, D45, D91, D110: lecture 1 is everything before dplyr, lecture 2 the verbs, lecture 3
// the quick analyses, lecture 4 the plots, lecture 5 the linear models, lecture 6 prediction,
// lecture 7 text from the web, lecture 8 sentiment, lecture 9 topics.
check('the contents list splits into lectures, in walking order', () => {
  const lectures = lessonsByLecture();
  const ids = (modules) => modules.flatMap(([, lessons]) => lessons.map((l) => l.id));
  if (lectures.map(([n]) => n).join() !== '1,2,3,4,5,6,7,8,9,10') return `lectures: ${lectures.map(([n]) => n).join()}`;
  const [first, second, third, fourth, fifth, sixth, seventh, eighth, ninth, tenth] = lectures.map(([, modules]) => ids(modules));
  if (first.length !== 10 || second[0] !== 'filtering') return `lecture 1 has ${first.length}, lecture 2 starts with ${second[0]}`;
  if (second.length !== 7 || third[0] !== 'recoding') return `lecture 2 has ${second.length}, lecture 3 starts with ${third[0]}`;
  if (LESSONS.some((l) => (l.module === 7) !== (l.lecture === 2))) return 'a dplyr exercise outside lecture 2, or the reverse';
  if (third.length !== 7 || fourth[0] !== 'plot-first') return `lecture 3 has ${third.length}, lecture 4 starts with ${fourth[0]}`;
  if (LESSONS.some((l) => (l.module === 10) !== (l.lecture === 4))) return 'a plot exercise outside lecture 4, or the reverse';
  if (fifth[0] !== 'model-data') return `lecture 5 starts with ${fifth[0]}`;
  if (LESSONS.some((l) => (l.module === 11) !== (l.lecture === 5))) return 'a model exercise outside lecture 5, or the reverse';
  if (sixth[0] !== 'ml-intro') return `lecture 6 starts with ${sixth[0]}`;
  if (LESSONS.some((l) => (l.module === 12) !== (l.lecture === 6))) return 'a lecture 6 exercise outside module 12, or the reverse';
  if (seventh[0] !== 'str-detect') return `lecture 7 starts with ${seventh[0]}`;
  // Lecture 7 holds stringr (module 8) and, since D147, text cleaning (module 13).
  if (LESSONS.some((l) => (l.module === 8 || l.module === 13) !== (l.lecture === 7))) return 'a text exercise outside lecture 7, or the reverse';
  if (seventh[seventh.length - 1] !== 'txt-quanteda') return `lecture 7 ends with ${seventh[seventh.length - 1]}`;
  // Lecture 8 is sentiment (module 14, D159).
  if (eighth[0] !== 'sent-udpipe') return `lecture 8 starts with ${eighth[0]}`;
  if (LESSONS.some((l) => (l.module === 14) !== (l.lecture === 8))) return 'a sentiment exercise outside lecture 8, or the reverse';
  // Lecture 9 is topic modelling (module 15, D178).
  if (ninth[0] !== 'topic-intro') return `lecture 9 starts with ${ninth[0]}`;
  if (LESSONS.some((l) => (l.module === 15) !== (l.lecture === 9))) return 'a topics exercise outside lecture 9, or the reverse';
  // Lecture 10 is QCA (module 16, D200).
  if (tenth[0] !== 'qca-sets') return `lecture 10 starts with ${tenth[0]}`;
  if (LESSONS.some((l) => (l.module === 16) !== (l.lecture === 10))) return 'a QCA exercise outside lecture 10, or the reverse';
  const flat = [...first, ...second, ...third, ...fourth, ...fifth, ...sixth, ...seventh, ...eighth, ...ninth, ...tenth].join();
  return flat === LESSONS.map((l) => l.id).join() ? null : `menu order differs from walking order: ${flat}`;
});

console.log(`lessons: ${passed}/${passed + failures.length} checks passed (${LESSONS.length} lesson(s))`);
for (const f of failures) console.log(`  FAIL  ${f}`);
process.exit(failures.length ? 1 : 0);
