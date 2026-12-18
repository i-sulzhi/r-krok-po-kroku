/**
 * Linear models from the stats package (syllabus topic 5, lecture 5).
 *
 * A formula and an `lm` object are built the way R builds them, so a student can
 * reach into the result as in RStudio (`m$coefficients`, `coef(m)`, `residuals(m)`).
 * The `lm` value is an ordinary R list with class "lm". Beside its R elements it
 * carries `.lm`: the model matrix, the rows used and the rows dropped. The pictures
 * read only that, never a hand-made illustration of what a model should be.
 *
 * Supported: `y ~ x`, `y ~ x1 + x2`, numeric and categorical terms (treatment
 * contrasts, the first level as the base), `factor(x)` inside a formula, rows with NA
 * dropped as `na.omit` does. Interactions, transformations and polynomials exist in R
 * and are refused here with a sentence saying so.
 *
 * The fit is a Householder QR of the model matrix, as R's `lm.fit` does, with the
 * same rule for a column that adds nothing (it is skipped and its coefficient is NA).
 */

import { deparse } from '../deparse.js';
import {
  NA, isNA, mkAtomic, mkDouble, mkInteger, mkCharacter, mkList, mkLogical, R_NULL,
  isAtomic, rLength, getAttr, isFactor, isDataFrame, getNames, hasClass,
} from '../rvalue.js';
import { RError, coerceVector } from '../coerce.js';
import { factorToCharacter } from '../arith.js';
import { makeFactor, summarise, makeDataFrame } from './structures.js';
import { Env } from '../env.js';
import { t } from '../../i18n/index.js';
import { ptUpper, pfUpper } from './distributions.js';

// ---------------------------------------------------------------------------
// values
// ---------------------------------------------------------------------------

const classed = (cls, extra) => Object.freeze({
  kind: 'list',
  values: Object.freeze([]),
  attributes: Object.freeze({ class: mkCharacter(cls) }),
  ...extra,
});

/** `y ~ x` unevaluated, with the environment it was written in. */
export const mkFormula = (node, env) => classed(['formula'], { formula: Object.freeze({ node, env }) });
export const isFormula = (v) => Boolean(v && v.formula);

/** A call kept as text, the way `m$call` prints it. */
const mkCallText = (text) => classed(['call'], { callText: text });

export const isModel = (v) => Boolean(v && v.lm && hasClass(v, 'lm'));

// ---------------------------------------------------------------------------
// formula terms
// ---------------------------------------------------------------------------

/** The right side of a formula split on `+`, left to right. */
function splitPlus(node, out = []) {
  if (node.type === 'Binary' && node.op === '+') {
    splitPlus(node.left, out);
    out.push(node.right);
  } else if (node.type === 'Paren') {
    splitPlus(node.expr, out);
  } else {
    out.push(node);
  }
  return out;
}

// Real R, not here yet: said so, never "check the spelling".
const UNSUPPORTED_CALLS = new Set(['I', 'log', 'log10', 'log2', 'sqrt', 'exp', 'scale', 'ns', 'bs',
  'offset', 'interaction', 'cut', 'abs']);

function checkTerm(term) {
  const code = deparse(term);
  if (term.type === 'Binary' || term.type === 'Unary') throw new RError('err.lmTermUnsupported', term, { term: code });
  if (term.type === 'Ident' && term.name === '.') throw new RError('err.lmTermUnsupported', term, { term: code });
  if (term.type === 'Num' && term.value !== 1) throw new RError('err.lmTermUnsupported', term, { term: code });
  if (term.type === 'Call' && term.callee?.type === 'Ident' && UNSUPPORTED_CALLS.has(term.callee.name)) {
    throw new RError('err.lmTermUnsupported', term, { term: code });
  }
}

/** A data mask: the table's columns over the formula's own environment. */
function maskOf(data, parent) {
  if (!data) return parent;
  const mask = new Env(parent, { name: t('env.dataMask') });
  const names = (getNames(data)?.values || []).map(String);
  data.values.forEach((col, i) => mask.vars.set(names[i], col));
  return mask;
}

const nrowOf = (df) => (df.values.length ? rLength(df.values[0]) : 0);

/** A categorical term as plain strings plus its levels in R's order. */
function asCategories(v) {
  if (isFactor(v)) {
    const chr = factorToCharacter(v);
    return { values: chr.values.map((x) => (isNA(x) ? NA : String(x))), levels: getAttr(v, 'levels').values.map(String) };
  }
  if (v.type === 'logical') {
    return { values: v.values.map((x) => (isNA(x) ? NA : x ? 'TRUE' : 'FALSE')), levels: ['FALSE', 'TRUE'] };
  }
  const f = makeFactor(v);
  return asCategories(f);
}

// ---------------------------------------------------------------------------
// QR least squares
// ---------------------------------------------------------------------------

/**
 * Least squares by Householder QR, column by column. A column whose remaining
 * length falls below 1e-7 of its original length adds nothing new: it is skipped
 * and its coefficient is NA, as LINPACK's dqrdc2 does for R.
 */
export function qrFit(X, y) {
  const n = y.length;
  const p = X.length ? X[0].length : 0;
  const A = X.map((row) => row.slice());
  const qty = y.slice();
  const kept = [];
  const aliased = new Array(p).fill(false);
  const reflectors = [];
  const norm0 = Array.from({ length: p }, (_, j) => Math.hypot(...A.map((r) => r[j])));
  let k = 0;
  for (let j = 0; j < p; j++) {
    // Apply the reflectors so far to this column.
    for (const { v, at } of reflectors) applyReflector(A, v, at, j);
    let len = 0;
    for (let i = k; i < n; i++) len += A[i][j] * A[i][j];
    len = Math.sqrt(len);
    if (k >= n || len < 1e-7 * (norm0[j] || 1) || norm0[j] === 0) { aliased[j] = true; continue; }
    const alpha = A[k][j] > 0 ? -len : len;
    const v = new Array(n).fill(0);
    for (let i = k; i < n; i++) v[i] = A[i][j];
    v[k] -= alpha;
    const vnorm2 = v.reduce((s, x) => s + x * x, 0);
    const refl = { v, at: k, vnorm2 };
    if (vnorm2 > 0) {
      reflectors.push(refl);
      applyReflector(A, v, k, j, vnorm2);
      applyToVector(qty, v, k, vnorm2);
    }
    kept.push({ j, row: k });
    k++;
  }
  const rank = kept.length;
  // Back-solve R beta = (Q'y)[0..rank).
  const beta = new Array(rank).fill(0);
  for (let a = rank - 1; a >= 0; a--) {
    const { j, row } = kept[a];
    let s = qty[row];
    for (let b = a + 1; b < rank; b++) s -= A[row][kept[b].j] * beta[b];
    beta[a] = s / A[row][j];
  }
  const coef = new Array(p).fill(NA);
  kept.forEach(({ j }, a) => { coef[j] = beta[a]; });
  const fitted = X.map((row) => kept.reduce((s, { j }, a) => s + row[j] * beta[a], 0));
  const R = kept.map(({ row }) => kept.map(({ j }) => A[row][j]));
  return { coef, aliased, rank, fitted, residuals: y.map((yi, i) => yi - fitted[i]), R, keptCols: kept.map((x) => x.j), effects: qty };
}

function applyReflector(A, v, at, j, vnorm2 = null) {
  const n2 = vnorm2 ?? v.reduce((s, x) => s + x * x, 0);
  if (!n2) return;
  let dot = 0;
  for (let i = at; i < A.length; i++) dot += v[i] * A[i][j];
  const f = (2 * dot) / n2;
  for (let i = at; i < A.length; i++) A[i][j] -= f * v[i];
}

function applyToVector(y, v, at, n2) {
  let dot = 0;
  for (let i = at; i < y.length; i++) dot += v[i] * y[i];
  const f = (2 * dot) / n2;
  for (let i = at; i < y.length; i++) y[i] -= f * v[i];
}

// ---------------------------------------------------------------------------
// poly() inside a formula (lecture 6, exercise 44)
// ---------------------------------------------------------------------------

/**
 * Orthogonal polynomials as R's poly() builds them. R takes Q times the diagonal of R
 * from a QR of the centred powers; that is the sequence of monic polynomials
 * orthogonal on the data, which the three-term recurrence of predict.poly() also
 * gives. So one recurrence serves both: on the data it records alpha and norm2 (R's
 * "coefs" attribute), on new data it reuses them. Columns are scaled to length 1.
 */
function polyColumns(x, degree, coefs = null) {
  const n = x.length;
  const alpha = coefs ? coefs.alpha : [];
  const norm2 = coefs ? coefs.norm2 : [1, n];
  const P = [new Array(n).fill(1)];
  for (let k = 0; k < degree; k++) {
    if (!coefs) {
      const pk = P[k];
      let sx = 0;
      for (let i = 0; i < n; i++) sx += x[i] * pk[i] * pk[i];
      alpha.push(sx / norm2[k + 1]);
    }
    const next = new Array(n);
    for (let i = 0; i < n; i++) {
      next[i] = (x[i] - alpha[k]) * P[k][i] - (k > 0 ? (norm2[k + 1] / norm2[k]) * P[k - 1][i] : 0);
    }
    P.push(next);
    if (!coefs) norm2.push(next.reduce((acc, v) => acc + v * v, 0));
  }
  const cols = P.slice(1).map((col, k) => col.map((v) => v / Math.sqrt(norm2[k + 2])));
  return { cols, coefs: { alpha, norm2 } };
}

/** The pieces of `poly(x, degree, raw = FALSE)` in a formula. */
function polyCall(tn) {
  if (tn.type !== 'Call' || tn.callee?.type !== 'Ident' || tn.callee.name !== 'poly') return null;
  const args = (tn.args || []).filter((a) => !a.empty && a.value);
  const pos = args.filter((a) => !a.name);
  const xNode = (args.find((a) => a.name === 'x') || pos.shift())?.value;
  const dNode = (args.find((a) => a.name === 'degree') || pos.shift())?.value;
  const rNode = args.find((a) => a.name === 'raw')?.value;
  return { xNode, dNode, rNode };
}

/** Columns of a poly() term on given x values. */
function polyTermColumns(tm, xs) {
  if (tm.raw) return Array.from({ length: tm.degree }, (_, k) => xs.map((x) => x ** (k + 1)));
  return polyColumns(xs, tm.degree, tm.coefs).cols;
}

/**
 * The fitted curve of a model whose only term is poly(x, k), as a function of x, for
 * the pictures (lecture 6, exercise 44). The same columns predict() uses, so the
 * curve drawn is the curve that forecasts.
 */
export function polyCurve(info) {
  if (!info || info.terms.length !== 1 || info.terms[0].kind !== 'poly') return null;
  const tm = info.terms[0];
  const coef = info.fit.coef;
  if (coef.some((c) => isNA(c))) return null;
  return (x) => {
    const cols = polyTermColumns(tm, [x]);
    return cols.reduce((s, col, j) => s + coef[j + 1] * col[0], coef[0]);
  };
}

// ---------------------------------------------------------------------------
// lm()
// ---------------------------------------------------------------------------

const LM_ARGS = ['formula', 'data'];

/**
 * lm() takes its arguments unevaluated, so it can recognise two beginner slips
 * before R would only say "object not found": a comma where the tilde belongs
 * (`lm(godziny, wiek, data = a)`) and an argument the trainer does not know.
 */
function fnLm({ args: raw, env, node, interp }) {
  const given = raw.filter((a) => !a.empty && a.value);
  for (const a of given) {
    if (a.name && !LM_ARGS.includes(a.name)) throw new RError('err.lmArgUnsupported', a.value, { name: a.name });
  }
  const unnamed = given.filter((a) => !a.name);
  const isFormulaNode = (n) => n && (n.type === 'Formula' || (n.type === 'Binary' && n.op === '~'));
  const lead = given.find((a) => a.name === 'formula') || unnamed[0];
  if (lead && !isFormulaNode(lead.value) && unnamed.length >= 2 && !given.some((a) => a.name === 'formula')) {
    const second = unnamed[1].value;
    const dataNode = given.find((a) => a.name === 'data')?.value;
    if (dataNode && lead.value.type === 'Ident' && second.type === 'Ident') {
      throw new RError('err.lmCommaNotTilde', lead.value, { left: lead.value.name, right: second.name, data: deparse(dataNode) });
    }
  }
  const args = given.map((a) => ({ name: a.name, value: interp.eval(a.value, env), node: a.value }));
  const real = args;
  const positional = real.filter((a) => !a.name);
  const pick = (name) => real.find((a) => a.name === name) || positional.shift();
  const fArg = pick('formula');
  const dArg = pick('data');
  if (positional.length) throw new RError('err.lmArgUnsupported', positional[0].node || node, { name: deparse(positional[0].node) });
  if (!fArg || !isFormula(fArg.value)) throw new RError('err.lmNotFormula', fArg?.node || node);
  const fnode = fArg.value.formula.node;
  if (fnode.type !== 'Binary') throw new RError('err.lmNoResponse', fnode);
  let data = null;
  if (dArg) {
    data = dArg.value;
    if (!isDataFrame(data)) throw new RError('err.lmDataNotFrame', dArg.node || node, { code: deparse(dArg.node) });
  }
  const callText = `lm(formula = ${deparse(fArg.node)}${dArg ? `, data = ${deparse(dArg.node)}` : ''})`;
  return fitModel({ fnode, formulaEnv: fArg.value.formula.env || env, data, dataCode: dArg ? deparse(dArg.node) : null, callText, node, interp });
}

/** Everything lm() does after its arguments are sorted out. Exported for tests. */
export function fitModel({ fnode, formulaEnv, data, dataCode, callText, node, interp }) {
  const mask = maskOf(data, formulaEnv);
  const responseCode = deparse(fnode.left);
  // Without data = the columns are not in sight. R says only "object not found".
  const evalIn = (expr) => {
    try {
      return interp.eval(expr, mask);
    } catch (e) {
      if (!data && e.key === 'err.objNotFound') {
        const table = tableWithColumn(formulaEnv, e.params?.name);
        if (table) throw new RError('err.lmNoData', expr, { name: e.params.name, table, formula: deparse(fnode) });
      }
      throw e;
    }
  };
  // A TRUE/FALSE outcome is read as 1/0, as R does.
  const raw = evalIn(fnode.left);
  const response = isAtomic(raw) && !isFactor(raw) && raw.type === 'logical' ? coerceVector(raw, 'double') : raw;
  if (!isAtomic(response) || isFactor(response) || !['double', 'integer'].includes(response.type)) {
    throw new RError('err.lmResponseNotNumber', fnode.left, { code: responseCode });
  }
  const n = rLength(response);

  const termNodes = splitPlus(fnode.right);
  termNodes.forEach(checkTerm);
  const terms = [];
  for (const tn of termNodes) {
    if (tn.type === 'Num') continue;                 // `y ~ 1`, `y ~ x + 1`: the intercept, always there
    const code = deparse(tn);
    if (terms.some((x) => x.code === code)) continue;
    const pc = polyCall(tn);
    if (pc) {
      if (!pc.xNode) throw new RError('err.polyArgs', tn);
      const xv = evalIn(pc.xNode);
      if (!isAtomic(xv) || isFactor(xv) || !['double', 'integer'].includes(xv.type)) throw new RError('err.polyNotNumber', tn, { term: code });
      if (rLength(xv) !== n) throw new RError('err.lmLengths', tn, { term: code });
      if (xv.values.some((v) => isNA(v) || Number.isNaN(v))) throw new RError('err.polyNA', tn, { term: code });
      const dv = pc.dNode ? evalIn(pc.dNode) : null;
      const degree = dv ? Number(coerceVector(dv, 'double').values[0]) : 1;
      if (!Number.isInteger(degree) || degree < 1) throw new RError('err.polyDegree', tn, { term: code });
      const raw = pc.rNode ? coerceVector(evalIn(pc.rNode), 'logical').values[0] === true : false;
      const unique = new Set(xv.values).size;
      if (!raw && degree >= unique) throw new RError('err.polyUnique', tn, { term: code, degree, unique });
      terms.push({ code, node: tn, kind: 'poly', values: xv.values, degree, raw, xNode: pc.xNode });
      continue;
    }
    const v = evalIn(tn);
    if (!isAtomic(v)) throw new RError('err.lmTermNotColumn', tn, { term: code });
    if (rLength(v) !== n) throw new RError('err.lmLengths', tn, { term: code });
    const numeric = !isFactor(v) && (v.type === 'double' || v.type === 'integer');
    terms.push(numeric
      ? { code, node: tn, kind: 'numeric', values: v.values }
      : { code, node: tn, kind: 'factor', ...asCategories(v) });
  }

  // na.omit: a row with a gap in any variable of the model is left out.
  const rowNames = data ? rowNamesOf(data) : Array.from({ length: n }, (_, i) => String(i + 1));
  const used = [];
  const dropped = [];
  for (let i = 0; i < n; i++) {
    const gap = isNA(response.values[i]) || Number.isNaN(response.values[i]) || terms.some((tm) => isNA(tm.values[i]));
    (gap ? dropped : used).push(i);
  }
  if (!used.length) throw new RError('err.lmNoRows', node);

  // A category keeps only the levels present in the rows used (drop.unused.levels).
  for (const tm of terms) {
    if (tm.kind !== 'factor') continue;
    const present = new Set(used.map((i) => tm.values[i]));
    tm.levels = tm.levels.filter((l) => present.has(l));
  }

  // poly(): columns built on the rows used; their coefs are kept for predict().
  for (const tm of terms) {
    if (tm.kind !== 'poly') continue;
    const xs = used.map((i) => tm.values[i]);
    if (tm.raw) tm.cols = polyTermColumns(tm, xs);
    else ({ cols: tm.cols, coefs: tm.coefs } = polyColumns(xs, tm.degree));
  }
  const colNames = ['(Intercept)'];
  const colTerm = [-1];
  terms.forEach((tm, k) => {
    if (tm.kind === 'numeric') { colNames.push(tm.code); colTerm.push(k); }
    else if (tm.kind === 'poly') tm.cols.forEach((_, j) => { colNames.push(`${tm.code}${j + 1}`); colTerm.push(k); });
    else tm.levels.slice(1).forEach((l) => { colNames.push(`${tm.code}${l}`); colTerm.push(k); });
  });
  const X = used.map((i, r) => {
    const row = [1];
    for (const tm of terms) {
      if (tm.kind === 'numeric') row.push(tm.values[i]);
      else if (tm.kind === 'poly') tm.cols.forEach((col) => row.push(col[r]));
      else tm.levels.slice(1).forEach((l) => row.push(tm.values[i] === l ? 1 : 0));
    }
    return row;
  });
  const y = used.map((i) => response.values[i]);
  const fit = qrFit(X, y);

  const usedNames = used.map((i) => rowNames[i]);
  const named = (vals, names) => mkDouble(vals, { names: mkCharacter(names) });
  const modelCols = [mkDouble(y), ...terms.map((tm) => (tm.kind === 'numeric' || tm.kind === 'poly'
    ? mkDouble(used.map((i) => tm.values[i]))
    : makeFactor(mkCharacter(used.map((i) => tm.values[i])), { levels: mkCharacter(tm.levels) })))];
  const model = mkList(modelCols, {
    names: mkCharacter([responseCode, ...terms.map((tm) => tm.code)]),
    class: mkCharacter(['data.frame']),
    'row.names': rowNamesValue(usedNames),
  });
  const dfResidual = used.length - fit.rank;
  const elements = [
    ['coefficients', named(fit.coef, colNames)],
    ['residuals', named(fit.residuals, usedNames)],
    ['rank', mkInteger([fit.rank])],
    ['fitted.values', named(fit.fitted, usedNames)],
    ['df.residual', mkInteger([dfResidual])],
    ['call', mkCallText(callText)],
    ['model', model],
  ];
  const value = mkList(elements.map((e) => e[1]), {
    names: mkCharacter(elements.map((e) => e[0])),
    class: mkCharacter(['lm']),
  });
  return Object.freeze({
    ...value,
    lm: Object.freeze({
      callText,
      responseCode,
      dataCode,
      formulaNode: fnode,
      formulaEnv,
      // Each term keeps its values on the rows used: the pictures place people by them.
      terms: terms.map(({ code, node: tn, kind, levels, values, degree, raw, coefs, xNode }) => ({
        code, node: tn, kind, levels: levels || null, values: used.map((i) => values[i]),
        ...(kind === 'poly' ? { degree, raw, coefs, xNode, xCode: deparse(xNode) } : {}),
      })),
      colNames,
      colTerm,
      X,
      y,
      fit,
      used,
      dropped,
      rowNames,
      n: used.length,
      dfResidual,
      data,
    }),
  });
}

/** The first table in sight that has a column of this name. */
function tableWithColumn(env, name) {
  for (let e = env; e && e.role !== 'base'; e = e.parent) {
    for (const [key, v] of e.vars) {
      if (isDataFrame(v) && (getNames(v)?.values || []).map(String).includes(name)) return key;
    }
  }
  return null;
}

function rowNamesOf(df) {
  const rn = getAttr(df, 'row.names');
  const n = nrowOf(df);
  if (!rn || rLength(rn) !== n) return Array.from({ length: n }, (_, i) => String(i + 1));
  return rn.values.map(String);
}

function rowNamesValue(names) {
  const ints = names.every((s) => /^\d+$/.test(s));
  return ints ? mkInteger(names.map(Number)) : mkCharacter(names);
}

// ---------------------------------------------------------------------------
// what is read from a model
// ---------------------------------------------------------------------------

const element = (m, name) => {
  const names = getNames(m).values;
  return m.values[names.indexOf(name)];
};

function needModel(v, fname, node) {
  if (!isModel(v)) throw new RError('err.needModel', node, { fname });
  return v;
}

/** predict(): the line read at new values of the terms. */
function fnPredict({ args, env, node, interp }) {
  const real = args.filter((a) => !a.empty);
  const positional = real.filter((a) => !a.name);
  const objArg = real.find((a) => a.name === 'object') || positional.shift();
  const m = needModel(objArg?.value, 'predict', node);
  // predict.lm's own arguments the trainer does not do yet. Any other name, such as
  // wiek = 40, R swallows in `...` without a word and gives the fitted values of the
  // data: a trap, said here instead of imitated.
  const OWN = ['interval', 'level', 'type', 'se.fit', 'scale', 'df', 'terms', 'na.action', 'pred.var', 'weights'];
  for (const a of real) {
    if (!a.name || ['object', 'newdata'].includes(a.name)) continue;
    if (OWN.includes(a.name)) throw new RError('err.predictArgUnsupported', a.node || node, { name: a.name });
    throw new RError('err.predictLooseArg', a.node || node, { name: a.name, code: `${a.name} = ${deparse(a.node)}` });
  }
  const ndArg = real.find((a) => a.name === 'newdata') || positional.shift();
  if (!ndArg) return element(m, 'fitted.values');
  let nd = ndArg.value;
  // A named list of columns works as new data in R too.
  if (nd && nd.kind === 'list' && !isDataFrame(nd) && getNames(nd) && nd.values.every((v) => isAtomic(v))) {
    nd = makeDataFrame(nd.values, getNames(nd).values.map(String));
  }
  if (!isDataFrame(nd)) throw new RError('err.predictNewdata', ndArg.node || node, { code: deparse(ndArg.node) });
  const info = m.lm;
  const mask = maskOf(nd, info.formulaEnv);
  const n = nrowOf(nd);
  const ndNames = (getNames(nd)?.values || []).map(String);
  const cols = info.terms.map((tm) => {
    const varNode = tm.kind === 'poly' ? tm.xNode : tm.node;
    if (varNode.type === 'Ident' && !ndNames.includes(varNode.name)) {
      throw new RError('err.predictMissingColumn', ndArg.node || node, { term: varNode.name, code: deparse(ndArg.node) });
    }
    const v = interp.eval(varNode, mask);
    if (!isAtomic(v)) throw new RError('err.lmTermNotColumn', tm.node, { term: tm.code });
    const full = rLength(v) === n ? v : rLength(v) === 1 ? mkAtomic(v.type, Array(n).fill(v.values[0]), v.attributes) : null;
    if (!full) throw new RError('err.lmLengths', tm.node, { term: tm.code });
    if (tm.kind === 'numeric' || tm.kind === 'poly') {
      if (isFactor(full) || full.type === 'character') throw new RError('err.predictTermType', tm.node, { term: tm.code });
      if (tm.kind === 'numeric') return full.values;
      // A poly() term becomes its columns on the new values; a row with NA stays NA.
      const pcols = polyTermColumns(tm, full.values.map((x) => (isNA(x) ? 0 : x)));
      return full.values.map((x, i) => (isNA(x) ? NA : pcols.map((col) => col[i])));
    }
    const chr = isFactor(full) ? factorToCharacter(full) : coerceVector(full, 'character');
    return chr.values.map((x) => {
      if (isNA(x)) return NA;
      if (!tm.levels.includes(String(x))) throw new RError('err.predictNewLevel', tm.node, { term: tm.code, level: String(x) });
      return String(x);
    });
  });
  const coef = element(m, 'coefficients').values;
  const out = [];
  for (let i = 0; i < n; i++) {
    let s = isNA(coef[0]) ? 0 : coef[0];
    let gap = false;
    let c = 1;
    info.terms.forEach((tm, k) => {
      const x = cols[k][i];
      if (isNA(x)) { gap = true; return; }
      if (tm.kind === 'numeric') { if (!isNA(coef[c])) s += coef[c] * x; c++; }
      else if (tm.kind === 'poly') x.forEach((v) => { if (!isNA(coef[c])) s += coef[c] * v; c++; });
      else tm.levels.slice(1).forEach((l) => { if (!isNA(coef[c]) && x === l) s += coef[c]; c++; });
    });
    out.push(gap ? NA : s);
  }
  return mkDouble(out, { names: mkCharacter(rowNamesOf(nd)) });
}

/** cor(x, y): Pearson's correlation of two numeric vectors. */
function fnCor({ args, node }) {
  const real = args.filter((a) => !a.empty);
  const positional = real.filter((a) => !a.name);
  const xArg = real.find((a) => a.name === 'x') || positional.shift();
  const yArg = real.find((a) => a.name === 'y') || positional.shift();
  const use = real.find((a) => a.name === 'use');
  const method = real.find((a) => a.name === 'method');
  // cor(x, y, na.rm = TRUE), the habit of mean(): R stops with "unused argument" (D102).
  const stray = real.find((a) => a.name && !['x', 'y', 'use', 'method'].includes(a.name));
  if (stray) throw new RError(stray.name === 'na.rm' ? 'err.corNaRm' : 'err.corArg', stray.node || node, { name: stray.name });
  if (method) {
    const mm = isAtomic(method.value) ? String(method.value.values[0]) : '';
    if (mm !== 'pearson') throw new RError('err.corMethod', method.node || node, { method: mm });
  }
  if (!xArg) throw new RError('err.corNeedsTwo', node);
  if (isDataFrame(xArg.value) || (yArg && isDataFrame(yArg.value))) throw new RError('err.corTable', node);
  if (!yArg) throw new RError('err.corNeedsTwo', node);
  const num = (a) => {
    const v = a.value;
    if (!isAtomic(v) || isFactor(v) || v.type === 'character') throw new RError('err.corNotNumeric', a.node || node, { code: deparse(a.node) });
    return coerceVector(v, 'double').values;
  };
  const x = num(xArg);
  const y = num(yArg);
  if (x.length !== y.length) throw new RError('err.corLengths', node, { nx: x.length, ny: y.length });
  const useMode = use && isAtomic(use.value) ? String(use.value.values[0]) : 'everything';
  const USES = ['everything', 'all.obs', 'complete.obs', 'na.or.complete', 'pairwise.complete.obs'];
  if (!USES.includes(useMode)) throw new RError('err.corUse', use.node || node, { use: useMode });
  const pairs = [];
  for (let i = 0; i < x.length; i++) {
    const gap = isNA(x[i]) || isNA(y[i]);
    if (gap) {
      if (useMode === 'everything') return mkDouble([NA]);
      if (useMode === 'all.obs') throw new RError('err.corAllObs', node);
      continue;
    }
    pairs.push([x[i], y[i]]);
  }
  if (pairs.length < 2) return mkDouble([NA]);
  const mx = pairs.reduce((s, p) => s + p[0], 0) / pairs.length;
  const my = pairs.reduce((s, p) => s + p[1], 0) / pairs.length;
  let sxy = 0; let sxx = 0; let syy = 0;
  for (const [a, b] of pairs) { sxy += (a - mx) * (b - my); sxx += (a - mx) ** 2; syy += (b - my) ** 2; }
  if (!sxx || !syy) return mkDouble([NA]);
  return mkDouble([sxy / Math.sqrt(sxx * syy)]);
}

// ---------------------------------------------------------------------------
// summary() of a model (exercise 37, D96)
// ---------------------------------------------------------------------------

export const isModelSummary = (v) => Boolean(v && v.slm);

/** Quantiles of type 7, R's default: Min, 1Q, Median, 3Q, Max. */
function quantiles5(xs) {
  const v = xs.slice().sort((a, b) => a - b);
  const q = (p) => {
    const h = (v.length - 1) * p;
    const lo = Math.floor(h);
    return v[lo] + (h - lo) * (v[Math.min(lo + 1, v.length - 1)] - v[lo]);
  };
  return [0, 0.25, 0.5, 0.75, 1].map(q);
}

/** The inverse of an upper-triangular matrix, by back-substitution. */
function invUpper(R) {
  const k = R.length;
  const inv = Array.from({ length: k }, () => new Array(k).fill(0));
  for (let j = 0; j < k; j++) {
    inv[j][j] = 1 / R[j][j];
    for (let i = j - 1; i >= 0; i--) {
      let s = 0;
      for (let l = i + 1; l <= j; l++) s += R[i][l] * inv[l][j];
      inv[i][j] = -s / R[i][i];
    }
  }
  return inv;
}

/**
 * summary(m): standard errors from (R'R)^-1 of the QR, t, two-sided p from Student's
 * t, R², adjusted R², F with its p. A list of class "summary.lm" whose
 * `coefficients` is the four-column matrix R prints, without the aliased rows.
 */
export function summariseModel(m) {
  const info = m.lm;
  const { fit, y } = info;
  const n = info.n;
  const p = fit.rank;
  const rdf = n - p;
  const rss = fit.residuals.reduce((s, r) => s + r * r, 0);
  const meanF = fit.fitted.reduce((s, f) => s + f, 0) / n;
  const mss = fit.fitted.reduce((s, f) => s + (f - meanF) ** 2, 0);
  const sigma = Math.sqrt(rss / rdf);
  const Rinv = invUpper(fit.R);
  const kept = fit.keptCols;
  const rows = kept.map((j, a) => {
    let v = 0;
    for (let l = 0; l < Rinv.length; l++) v += Rinv[a][l] * Rinv[a][l];
    const est = fit.coef[j];
    const se = sigma * Math.sqrt(v);
    const tv = est / se;
    return { name: info.colNames[j], est, se, t: tv, p: 2 * ptUpper(Math.abs(tv), rdf) };
  });
  const r2 = mss / (mss + rss);
  const adj = 1 - (1 - r2) * ((n - 1) / rdf);
  const fstat = p > 1 ? { value: (mss / (p - 1)) / (rss / rdf), numdf: p - 1, dendf: rdf } : null;
  const fp = fstat ? pfUpper(fstat.value, fstat.numdf, fstat.dendf) : null;

  const rowNames = rows.map((r) => r.name);
  const colNames = ['Estimate', 'Std. Error', 't value', 'Pr(>|t|)'];
  const matrix = mkDouble(
    [...rows.map((r) => r.est), ...rows.map((r) => r.se), ...rows.map((r) => r.t), ...rows.map((r) => r.p)],
    { dim: mkInteger([rows.length, 4]), dimnames: mkList([mkCharacter(rowNames), mkCharacter(colNames)]) },
  );
  const usedNames = info.used.map((i) => info.rowNames[i]);
  const elements = [
    ['call', mkCallText(info.callText)],
    ['residuals', mkDouble(fit.residuals, { names: mkCharacter(usedNames) })],
    ['coefficients', matrix],
    ['aliased', mkLogical(fit.aliased, { names: mkCharacter(info.colNames) })],
    ['sigma', mkDouble([sigma])],
    ['df', mkInteger([p, rdf, info.colNames.length])],
    ['r.squared', mkDouble([r2])],
    ['adj.r.squared', mkDouble([adj])],
    ...(fstat ? [['fstatistic', mkDouble([fstat.value, fstat.numdf, fstat.dendf], { names: mkCharacter(['value', 'numdf', 'dendf']) })]] : []),
  ];
  const value = mkList(elements.map((e) => e[1]), {
    names: mkCharacter(elements.map((e) => e[0])),
    class: mkCharacter(['summary.lm']),
  });
  return Object.freeze({
    ...value,
    slm: Object.freeze({
      model: m, callText: info.callText, residuals: fit.residuals, usedNames, rows,
      aliased: fit.aliased, colNames: info.colNames, sigma, rdf, p, r2, adj, fstat, fp,
      quantiles: quantiles5(fit.residuals), dropped: info.dropped.length, n,
    }),
  });
}

/**
 * relevel(f, ref): the same factor with `ref` as its first level, so a model takes it
 * as the base group. Text is refused, as in R: only a factor has levels to reorder.
 */
function fnRelevel({ args, node }) {
  const real = args.filter((a) => !a.empty);
  const positional = real.filter((a) => !a.name);
  const x = (real.find((a) => a.name === 'x') || positional.shift())?.value;
  const refArg = real.find((a) => a.name === 'ref') || positional.shift();
  if (!x || !isFactor(x)) throw new RError('err.relevelNotFactor', node);
  if (!refArg) throw new RError('err.relevelNoRef', node);
  const levels = getAttr(x, 'levels').values.map(String);
  const rv = refArg.value;
  let at = -1;
  if (isAtomic(rv) && rv.type === 'character') at = levels.indexOf(String(rv.values[0]));
  else if (isAtomic(rv) && rLength(rv) === 1) at = Number(rv.values[0]) - 1;
  if (at < 0 || at >= levels.length) throw new RError('err.relevelBadRef', refArg.node || node, { ref: isAtomic(rv) ? String(rv.values[0]) : '?', levels: levels.join(', ') });
  const order = [at, ...levels.map((_, i) => i).filter((i) => i !== at)];
  const newLevels = order.map((i) => levels[i]);
  const codes = x.values.map((c) => (isNA(c) ? NA : order.indexOf(c - 1) + 1));
  return mkAtomic('integer', codes, { ...x.attributes, levels: mkCharacter(newLevels) });
}

export function registerModels(reg) {
  reg('lm', fnLm, { special: true });
  // poly() is read inside a formula by lm(); on its own it would be a matrix.
  reg('poly', ({ node }) => { throw new RError('err.polyAlone', node); });
  reg('relevel', fnRelevel);
  reg('summary', ({ args, interp, node }) => {
    const x = args.find((a) => !a.name || a.name === 'object')?.value;
    return x && isModel(x) ? summariseModel(x) : summarise(x ?? R_NULL, interp, node);
  });
  // coef() of a summary is its coefficient matrix, as in R.
  reg('coef', ({ args, node }) => (isModelSummary(args[0]?.value) ? element(args[0].value, 'coefficients') : element(needModel(args[0]?.value, 'coef', node), 'coefficients')));
  reg('coefficients', ({ args, node }) => element(needModel(args[0]?.value, 'coefficients', node), 'coefficients'));
  for (const name of ['fitted', 'fitted.values']) reg(name, ({ args, node }) => element(needModel(args[0]?.value, name, node), 'fitted.values'));
  for (const name of ['residuals', 'resid']) reg(name, ({ args, node }) => element(needModel(args[0]?.value, name, node), 'residuals'));
  reg('nobs', ({ args, node }) => mkInteger([needModel(args[0]?.value, 'nobs', node).lm.n]));
  reg('predict', fnPredict);
  reg('cor', fnCor);
}
