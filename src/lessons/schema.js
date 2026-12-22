/**
 * What a lesson is, and how an answer is judged.
 *
 * A lesson is data, not code (decision D12): a few scenes, a sandbox and a task,
 * with every student-facing string in Polish. Keeping it declarative means new
 * lessons are content work rather than programming, and lets test/lessons.mjs run
 * every piece of code a lesson contains -- scenes, sandbox chips, the solution and
 * each anticipated wrong answer.
 *
 * @typedef {Object} Lesson
 * @property {string} id            stable slug, used as the progress key
 * @property {number} module        curriculum module (see docs/curriculum.md)
 * @property {number} lecture       the lecture this exercise follows (D33)
 * @property {string[]} [requires]  ids that should come first
 * @property {string} title
 * @property {string} setup         R code run silently before everything: the data
 * @property {Object<string, {name: string, say: string}>} [terms]  the lesson's new words,
 *                                  columns and stored figures (D211); a scene names the keys
 *                                  it shows, the practice step and the task fold them all
 * @property {Scene[]} scenes       2-7 short scenes; the first one carries the idea
 * @property {Object} play          {say?, code, chips: string[], keep?} -- the sandbox;
 *                                  `keep` is code that stays above every chip (a table
 *                                  prepared first), so a chip is still one short line
 * @property {Task} task
 * @property {Task} [extra]       a second task for those who want more (D41): the same
 *                                  shape, its own record; the exercise is finished without it
 *
 * @typedef {Object} Scene
 * @property {string} say    ONE sentence (**bold** and `code` allowed) -- where to look
 * @property {string} code   runs live; the student may edit it
 * @property {string[]} [terms]  keys of the lesson's `terms` explained under the sentence
 * @property {Object} [picture]  instead of `code` (D27): a survey question and what a
 *                           factor makes of its answers, drawn by viz/survey.js:
 *   kind: 'verb'      a table before and after dplyr verbs (D29, viz/before-after.js):
 *                     {question, code}; the code must be typed in a later scene
 *   kind: 'codebook' | 'pairs' | 'order'
 *   question: string  the question as the questionnaire asks it
 *   factor: string    R code giving the factor the picture is about
 *   answers: string   R code giving the raw answers (the sheet's column)
 *   column: string    that column's name; open: true for a question with no options
 * @property {string} [pick] code text of the expression selected on arrival
 * @property {string} [tap]  code text that pulses "click here"
 * @property {Object} [show] what the picture points out on arrival, so the sentence
 *                           need not describe it (dropped once the code is edited):
 *   absent: string[]  count table -- values the data could hold but does not,
 *                     drawn as hollow rows marked as missing from the result
 *   lit: number       factor -- a code whose elements and level start lit up
 *   sheet: true       table -- drawn as a spreadsheet (letters, row 1 = names);
 *   excel: {kind, col?, name?}  the same step as a spreadsheet does it, beside the
 *                     R picture: 'mixed' (c() of mixed types), 'fill' (x op k,
 *                     a dragged-down formula), 'blank' (an aggregate over gaps)
 *   shift: {from, to, words}  table -- mirrored "L"s of lag(), up to two: two cells of
 *                     `to` down to the row of each word, then left to it in `from`
 *   rows: true        condition on a table column (df$x == v) -- drawn along the
 *                     table's rows, the answer as a column beside them
 *                     a column taken with $ lies down with its sheet addresses
 *
 * @typedef {Object} Task
 * @property {string} prompt        one or two sentences; the goal value is shown beside it
 * @property {string} starter       initial editor content
 * @property {string} solution      reference answer -- also produces the goal picture
 * @property {Function} check       ({value, code, session}) => {ok, reason?, detail?}
 * @property {string[]} hints       progressive; never the answer at step one
 * @property {Object} messages      diagnosis key -> one sentence
 * @property {string} success       shown when solved
 * @property {string} [note]        what to notice once it works
 * @property {Array} nearMisses     [{name, code, expect}] -- regression cases for diagnose()
 * @property {Function} diagnose    ({value, code, result}) => key into messages
 */

import { rLength, getNames, isNull, isAtomic, isList, isNA, getAttr, isDataFrame, isFactor } from '../core/rvalue.js';
import { plotsEqual, plotsMatch } from '../core/builtins/ggplot.js';

/** A sandbox's code under the lines it keeps (Lesson.play.keep): a chip changes the last part only. */
export const withKeep = (play, code) => (play.keep ? `${play.keep}\n${code}` : code);

/**
 * Compare two R values for teaching purposes.
 *
 * Deliberately forgiving about things that do not indicate misunderstanding
 * (integer vs double, tiny floating-point error, column order) and strict about the
 * things that do (which columns exist, how many rows, what the values are).
 */
export function valuesEqual(a, b, { tolerance = 1e-8, ignoreColumnOrder = true, names = false, ignoreRowOrder = false, decorations = false } = {}) {
  if (a === b) return true;
  if (!a || !b) return false;
  if (isNull(a) || isNull(b)) return isNull(a) && isNull(b);

  if (isDataFrame(a) || isDataFrame(b)) {
    if (!isDataFrame(a) || !isDataFrame(b)) return false;
    const nameA = (getNames(a)?.values || []).map(String);
    const nameB = (getNames(b)?.values || []).map(String);
    if (nameA.length !== nameB.length) return false;
    if (!ignoreColumnOrder && nameA.join() !== nameB.join()) return false;
    if ([...nameA].sort().join() !== [...nameB].sort().join()) return false;
    // Opt-in: `group_by(plec, pytanie)` and `group_by(pytanie, plec)` hold the same
    // rows in another order. Both tables are put in one order before they are compared.
    const rowsOf = (v) => (v.values.length ? rLength(v.values[0]) : 0);
    if (ignoreRowOrder && rowsOf(a) !== rowsOf(b)) return false;
    const sorted = [...nameA].sort();
    const orderOf = (v, nm) => {
      const cols = sorted.map((name) => v.values[nm.indexOf(name)]);
      const key = (r) => cols.map((c) => {
        const x = c.values[r];
        return isNA(x) ? '\u0000' : typeof x === 'number' ? x.toPrecision(6).padStart(24) : String(x);
      }).join('\u0001');
      return Array.from({ length: rowsOf(v) }, (_, r) => r).sort((p, q) => (key(p) < key(q) ? -1 : key(p) > key(q) ? 1 : 0));
    };
    const pick = (col, order) => (order ? { ...col, values: order.map((r) => col.values[r]) } : col);
    const orderA = ignoreRowOrder ? orderOf(a, nameA) : null;
    const orderB = ignoreRowOrder ? orderOf(b, nameB) : null;
    return nameA.every((nm) => {
      const colA = pick(a.values[nameA.indexOf(nm)], orderA);
      const colB = pick(b.values[nameB.indexOf(nm)], orderB);
      return valuesEqual(colA, colB, { tolerance });
    });
  }

  // Plots (D45) are compared by what they draw, not by how they were written.
  // With `decorations` (D62) a colour, a flip, a theme or an extra layer is allowed.
  if (a.gg || b.gg) return Boolean(a.gg && b.gg) && (decorations ? plotsMatch : plotsEqual)(a, b, { tolerance: Math.max(tolerance, 1e-6) });

  if (isList(a) || isList(b)) {
    if (!isList(a) || !isList(b)) return false;
    if (rLength(a) !== rLength(b)) return false;
    return a.values.every((v, i) => valuesEqual(v, b.values[i], { tolerance }));
  }

  if (!isAtomic(a) || !isAtomic(b)) return false;
  if (rLength(a) !== rLength(b)) return false;

  // Opt-in: a count table's names ARE its answer -- 0 2 1 3 2 under the digits
  // "1".."5" is not the table of "bardzo zle".."bardzo dobrze".
  if (names) {
    const na = (getNames(a)?.values || []).map(String).join('\u0001');
    const nb = (getNames(b)?.values || []).map(String).join('\u0001');
    if (na !== nb) return false;
  }

  // A factor and a character vector of the same labels count as different: the
  // difference between them is exactly what several lessons are about.
  if (isFactor(a) !== isFactor(b)) return false;
  if (isFactor(a)) {
    const la = (getAttr(a, 'levels')?.values || []).map(String);
    const lb = (getAttr(b, 'levels')?.values || []).map(String);
    if (la.join() !== lb.join()) return false;
  }

  const numeric = (v) => v.type === 'double' || v.type === 'integer';
  if (numeric(a) !== numeric(b)) return false;

  return a.values.every((x, i) => {
    const y = b.values[i];
    if (isNA(x) || isNA(y)) return isNA(x) && isNA(y);
    if (typeof x === 'number' && typeof y === 'number') {
      if (Number.isNaN(x) || Number.isNaN(y)) return Number.isNaN(x) && Number.isNaN(y);
      return Math.abs(x - y) <= tolerance * Math.max(1, Math.abs(x), Math.abs(y));
    }
    return String(x) === String(y);
  });
}

/**
 * Build a check function that compares the student's result to a reference answer
 * computed from `expected` R code, and additionally requires (or forbids) certain
 * function calls.
 *
 * `requireCalls` matters pedagogically: a task about `group_by` is not solved by
 * hand-filtering each city, even when the numbers come out right.
 *
 * @returns {(ctx) => {ok: boolean, reason?: string, detail?: Object}}
 */
export function resultCheck({ expected, requireCalls = [], forbidCalls = [], compare = {} }) {
  const check = ({ value, code, session }) => {
    for (const name of requireCalls) {
      if (!callsFunction(code, name)) return { ok: false, reason: 'missing-call', detail: { name } };
    }
    for (const name of forbidCalls) {
      if (callsFunction(code, name)) return { ok: false, reason: 'forbidden-call', detail: { name } };
    }
    let reference;
    try {
      reference = session.evaluate(expected);
    } catch (e) {
      return { ok: false, reason: 'reference-failed', detail: { message: e.message } };
    }
    if (!value) return { ok: false, reason: 'no-value' };
    if (!valuesEqual(value, reference, compare)) {
      return { ok: false, reason: 'wrong-value', detail: { reference } };
    }
    return { ok: true };
  };
  // The live goal-vs-result picture must judge "equal" the same way the check does.
  check.compare = compare;
  return check;
}

/**
 * Was the answer typed in by hand? True when the last line holds only numbers, signs and
 * c(): `-3.68`, `c(5.18, 2.73)`. Any name or other call means it was computed, even if
 * not the way a task wants, so the hint should speak about what came out instead.
 */
export function typedIn(code) {
  const lines = String(code || '').split('\n').map((l) => l.replace(/#.*$/, '').trim()).filter(Boolean);
  const last = (lines[lines.length - 1] || '').replace(/^[A-Za-z_.][\w.]*\s*<-\s*/, '').replace(/\bc\s*\(/g, '(');
  return /\d/.test(last) && !/[A-Za-z_$"'\[]/.test(last);
}

/** Does the code call `name(...)` anywhere? Text-level, but good enough for a task. */
export function callsFunction(code, name) {
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`\\b${escaped}\\s*\\(`).test(String(code || ''));
}

/**
 * A one-cell table read as its value. `formy |> filter(...) |> summarise(razem = sum(n))`
 * answers with the right number inside a table; the lecture and lab teach exactly that
 * pipeline, so a task asking for one number takes it too.
 */
export function oneCell(value) {
  if (!isDataFrame(value) || value.values.length !== 1) return value;
  return rLength(value.values[0]) === 1 ? value.values[0] : value;
}

/**
 * The one text column of a table read as a vector: `mowy |> filter(!slowo %in% moja)`
 * shows the right words as a column. Other tables come back unchanged.
 */
export function textColumn(value) {
  if (!isDataFrame(value)) return value;
  const text = value.values.filter((col) => isAtomic(col) && col.type === 'character');
  return text.length === 1 ? text[0] : value;
}

/** Is the right number inside a bigger table? `count(...) |> mutate(udzial = n / sum(n))` has it in a row. */
export function hasCell(value, goal, tolerance = 0.005) {
  return isDataFrame(value) && value.values.some((col) => isAtomic(col) && ['double', 'integer'].includes(col.type)
    && col.values.some((x) => typeof x === 'number' && Math.abs(x - goal) < tolerance));
}
