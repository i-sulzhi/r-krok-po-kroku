/**
 * The stage: what one clicked piece of code did.
 *
 * Given an entry from the evaluation log -- one evaluation of one sub-expression --
 * this decides which picture shows it best, writes the one-line caption, and adds
 * the context around it: the code itself, how many times it ran (once per group,
 * once per loop pass), the path of enclosing expressions, and, for a pipe or a nest
 * of calls, the whole chain of intermediate values.
 *
 * Captions are one sentence with the numbers in it. The picture carries the rest.
 */

import { el } from '../dom.js';
import { packageOf } from '../../core/packages.js';
import { makeBaseEnv } from '../../core/builtins/index.js';
import { EV } from '../../trace/events.js';
import { ownEvents, eventsWithin } from '../../trace/evallog.js';
import {
  isNA, isAtomic, isFactor, isDataFrame, rLength, getNames,
} from '../../core/rvalue.js';
import { formatScalar, formatValue, formatPval, formatG } from '../../core/format.js';
import { factorLabelsAreNumbers } from '../../core/arith.js';
import { renderValue, renderMini, renderThumb, typeLabel, renderDataFrame, sheetColumn } from './value.js';
import {
  renderElementwise, renderCombine, renderFunnel, renderMap, renderPick, renderPickRows,
  renderDollar, renderFactorMake, renderFactorOut, renderCounts, renderAssemble,
  renderMachine, renderAssign, renderPlain, renderMembership, renderErrorPic, arrow, renderRowMask,
} from './pictures.js';
import {
  renderFilter, renderSelect, renderMutate, renderArrange, renderGroup, renderSummarise, renderPivotWider, renderPivotLonger, renderJoin,
} from './table-ops.js';
import { renderRegex } from './regex.js';
import { renderRecode } from './recode.js';
import { renderBuilt, renderPlotThumb, renderMapping, renderLayerTable } from './plot.js';
import { buildPlot } from '../../core/builtins/ggplot.js';
import { isModel, isModelSummary } from '../../core/builtins/models.js';
import { simpleLine, slopeStep, renderModelPlot, groupModel, renderGroupPlot, parallelModel, renderParallelPlot, pointsLine } from './model.js';
import { releaseLinks } from './links.js';
import { sheetPanel, sideBySide } from './sheet.js';
import { highlightCode } from '../codebox.js';
import { t, has } from '../../i18n/index.js';

const AGGREGATES = new Set(['mean', 'sum', 'length', 'max', 'min', 'median', 'prod', 'sd', 'var']);
const CONVERSIONS = new Set(['as.numeric', 'as.double', 'as.integer', 'as.character', 'as.logical']);
const VERBS = new Set(['filter', 'select', 'pull', 'rename', 'mutate', 'transmute', 'arrange',
  'group_by', 'summarise', 'summarize', 'count', 'slice', 'distinct', 'ungroup']);
/** Calls whose first argument is one part among equals, not "the thing being transformed". */
const NOT_A_CHAIN = new Set(['c', 'data.frame', 'list', 'paste', 'paste0', 'ifelse', 'tibble', 'cbind', 'rbind']);

export const calleeName = (node) => (node?.type === 'Call' && node.callee.type === 'Ident' ? node.callee.name : null);

/** The evaluation of one argument node inside a call entry. */
export const childFor = (entry, argNode) => (argNode ? entry.children.find((c) => c.node === argNode) || null : null);

const positional = (entry, k) => childFor(entry, (entry.node.args || []).filter((a) => !a.name)[k]?.value);
const named = (entry, name) => childFor(entry, (entry.node.args || []).find((a) => a.name === name)?.value);

export const codeOf = (entry, source) => {
  const s = entry?.node?.span;
  return s ? source.slice(s.start, s.end) : '';
};

const isTrue = (v) => v && isAtomic(v) && v.values[0] === true;
const fmt = (x) => (isNA(x) ? 'NA' : formatScalar(x, 'double'));

// ---------------------------------------------------------------------------
// the picture for one entry
// ---------------------------------------------------------------------------

/**
 * @returns {{pic: Element, caption: string, tone?: string, frames?: number, frame?: (k) => Element}}
 *   `frames`/`frame` describe an animation the stage can play (elementwise steps).
 */
export function describeEntry(entry, ctx) {
  // A setting of a plot (vjust = -0.5, binwidth = 5, ncol = 1) says what it does (D83).
  const setting = plotSetting(entry);
  if (setting) return setting;
  const d = describeStep(entry, ctx);
  // A scene may ask for the spreadsheet version of the same step beside it
  // (`show.excel`, see sheet.js); the panel is built from this step's own values.
  const spec = ctx.show?.excel;
  if (!spec || entry.error || !d.pic) return d;
  const node = entry.node;
  const val = (n) => (n ? childFor(entry, n)?.value : undefined);
  const panel = sheetPanel(spec, {
    parts: node.type === 'Call' ? (node.args || []).map((a) => val(a.value)) : null,
    left: val(node.left),
    right: val(node.right),
    op: node.op,
    result: entry.value,
    input: node.type === 'Call' ? positional(entry, 0)?.value : undefined,
    fname: node.type === 'Call' ? calleeName(node) : null,
  });
  if (!panel) return d;
  // An animated step redraws its picture frame by frame; each frame keeps the sheet.
  return {
    ...d,
    pic: sideBySide(panel, d.pic),
    frame: d.frame ? (k) => sideBySide(panel, d.frame(k)) : d.frame,
  };
}

function describeStep(entry, ctx) {
  if (entry.error) {
    const e = entry.error;
    const message = e.key ? t(e.key, e.params) : e.message;
    // `if` given a whole column (D51): the comparison did its job for every person,
    // and the picture shows those answers, so the error reads as "too many answers
    // for one if", not as "the rest of the column was dropped".
    const cond = e.key === 'err.condLength' && entry.node.type === 'If' ? childFor(entry, entry.node.cond)?.value : null;
    if (cond && isAtomic(cond) && rLength(cond) > 1) {
      return {
        pic: el('div.pic-if-many', renderPlain(cond), renderErrorPic(message)),
        caption: t('fx.if.many', { n: rLength(cond) }),
        tone: 'error',
      };
    }
    return { pic: renderErrorPic(message), caption: t('fx.error'), tone: 'error' };
  }
  const node = entry.node;
  // A model, or a piece of one, is shown on the model's own plot (D91).
  const mstep = modelStep(entry, ctx);
  if (mstep) return mstep;
  // A plot, or a part of one, is shown as a plot whatever code produced it (D45).
  if (entry.value?.gg) return plotStep(entry, ctx);
  if (entry.value?.part || entry.value?.aes) return plotPartStep(entry, ctx);
  // show.col on any expression that gives a table (`print(tab)` as well as `tab`): the new
  // column lit and described. The name case keeps its label in ident().
  if (ctx.show?.col && isDataFrame(entry.value) && node.type !== 'Ident') {
    const fresh = columnCaption(entry.value, ctx.show.col, ctx.show);
    if (fresh) return { pic: el('div.pic-plain', renderDataFrame(entry.value, { newCols: [fresh.at] })), caption: fresh.caption };
  }
  // show.shift on a table: the "L" that lag() makes (D199).
  const shifted = ctx.show?.shift && isDataFrame(entry.value) ? shiftClass(entry.value, ctx.show.shift) : null;
  if (shifted) {
    return {
      pic: el('div.pic-plain', renderDataFrame(entry.value, { label: node.type === 'Ident' ? node.name : null, cellClass: shifted.cell })),
      caption: shifted.caption,
    };
  }
  switch (node.type) {
    case 'Paren': {
      const inner = childFor(entry, node.expr);
      return inner ? describeStep(inner, ctx) : plain(entry);
    }
    case 'Num': case 'Str': case 'Bool': case 'NAConst': case 'Null':
      return literal(entry);
    case 'Ident':
      return ident(entry, ctx);
    case 'Assign':
      return assign(entry, ctx);
    case 'Binary':
      return binary(entry, ctx);
    case 'Unary': {
      const operand = childFor(entry, node.operand);
      return {
        pic: renderMap(operand?.value, entry.value, { label: node.op }),
        caption: t(node.op === '!' ? 'fx.not' : 'fx.neg'),
      };
    }
    case 'Index':
      return index(entry, ctx);
    case 'Extract':
      return dollar(entry, ctx);
    case 'Call':
      return call(entry, ctx);
    case 'If':
      return ifChain(entry, ctx);
    default:
      return plain(entry);
  }
}

// ---------------------------------------------------------------------------
// linear models (lecture 5, D91)
// ---------------------------------------------------------------------------

const n3 = (x) => (isNA(x) ? 'NA' : formatScalar(Number(Number(x).toPrecision(3)), 'double'));

/** The equation of the line in words a student reads: godziny = 8.25 - 0.123 × wiek. */
const equation = (line) => `${line.yCode} = ${n3(line.b0)} ${line.b1 < 0 ? '-' : '+'} ${n3(Math.abs(line.b1))} × ${line.xCode}`;

/** The model an entry belongs to: its own value, or its first argument. */
function modelOf(entry) {
  if (isModel(entry.value)) return entry.value;
  if (entry.node.type === 'Call') {
    const first = positional(entry, 0)?.value ?? named(entry, 'object')?.value;
    if (isModel(first)) return first;
  }
  return null;
}

/** coef(m) or m$coefficients: the entry whose value is the model's coefficients. */
function coefSource(entry) {
  if (!entry) return null;
  if (entry.node.type === 'Call' && ['coef', 'coefficients'].includes(calleeName(entry.node))) return modelOf(entry);
  if (entry.node.type === 'Extract' && entry.node.name === 'coefficients') {
    const obj = childFor(entry, entry.node.object)?.value;
    return isModel(obj) ? obj : null;
  }
  return null;
}

/** A number written in the code, `0.1` or `-0.1`. */
const numLit = (n) => {
  if (n?.type === 'Num') return n.value;
  if (n?.type === 'Unary' && n.op === '-' && n.operand?.type === 'Num') return -n.operand.value;
  return null;
};

/**
 * A line typed by hand, `8 - 0.1 * wiek` (exercise 34): its intercept and slope as
 * written, and the node of the column it runs along. Null for anything else.
 */
function handLine(node) {
  while (node?.type === 'Paren') node = node.expr;
  if (!node || node.type !== 'Binary') return null;
  const slopeTerm = (n) => {
    while (n?.type === 'Paren') n = n.expr;
    if (n?.type !== 'Binary' || n.op !== '*') return null;
    if (numLit(n.left) != null && numLit(n.right) == null) return { b: numLit(n.left), x: n.right };
    if (numLit(n.right) != null && numLit(n.left) == null) return { b: numLit(n.right), x: n.left };
    return null;
  };
  if (node.op === '*') { const s = slopeTerm(node); return s ? { a: 0, ...s } : null; }
  if (node.op !== '+' && node.op !== '-') return null;
  const sign = node.op === '-' ? -1 : 1;
  if (numLit(node.left) != null) {
    const s = slopeTerm(node.right);
    return s ? { a: numLit(node.left), b: sign * s.b, x: s.x } : null;
  }
  if (numLit(node.right) != null) {
    const s = slopeTerm(node.left);
    return s ? { a: sign * numLit(node.right), b: s.b, x: s.x } : null;
  }
  return null;
}

/** The evaluation of `node` anywhere under `entry`. */
function entryUnder(entry, node) {
  if (!entry) return null;
  if (entry.node === node) return entry;
  for (const c of entry.children) { const hit = entryUnder(c, node); if (hit) return hit; }
  return null;
}

const unparen = (entry) => {
  let e = entry;
  while (e && e.node.type === 'Paren') e = childFor(e, e.node.expr);
  return e;
};
const numbers = (v) => (v && isAtomic(v) && (v.type === 'double' || v.type === 'integer') && !isFactor(v) ? v.values : null);

/**
 * Squared residuals and their sum (exercise 34): `sum(residuals(m)^2)`, `residuals(m)^2`,
 * and the same for a line typed by hand, `sum((ankieta$godziny - (8 - 0.1 * ankieta$wiek))^2)`.
 * Every number drawn comes from the run: the residuals, the predictions, the sum.
 */
function squaresStep(entry, ctx) {
  let pow = entry;
  let total = null;
  if (calleeName(entry.node) === 'sum') {
    pow = unparen(positional(entry, 0));
    if (isAtomic(entry.value) && rLength(entry.value) === 1) total = entry.value.values[0];
  }
  if (!pow || pow.node.type !== 'Binary' || pow.node.op !== '^' || numLit(pow.node.right) !== 2) return null;
  const inner = unparen(childFor(pow, pow.node.left));
  if (!inner) return null;
  if (['residuals', 'resid'].includes(calleeName(inner.node))) {
    const model = modelOf(inner);
    if (!model) return null;
    return modelPic(model, 'squares', (l) => (total != null
      ? t('fx.lm.squares', { total: n3(total) })
      : t('fx.lm.squared', { row: l.rows[farthest(l)], sq: n3(l.residuals[farthest(l)] ** 2) })), { total });
  }
  if (inner.node.type !== 'Binary' || inner.node.op !== '-') return null;
  const yEntry = childFor(inner, inner.node.left);
  const fEntry = unparen(childFor(inner, inner.node.right));
  const hand = fEntry && handLine(fEntry.node);
  if (!yEntry || !hand) return null;
  const xEntry = entryUnder(fEntry, hand.x);
  const ys = numbers(yEntry.value);
  const xs = numbers(xEntry?.value);
  const fitted = numbers(fEntry.value);
  if (!ys || !xs || !fitted || xs.length !== ys.length || fitted.length !== ys.length) return null;
  if (ys.some(isNA) || xs.some(isNA)) return null;
  const name = (n) => (n.type === 'Extract' ? n.name : codeOf({ node: n }, ctx.source));
  const line = {
    b0: hand.a, b1: hand.b, xs, ys, fitted,
    residuals: ys.map((y, i) => y - fitted[i]),
    xCode: name(hand.x), yCode: name(inner.node.left),
    rows: ys.map((_, i) => String(i + 1)),
    xmin: Math.min(...xs), xmax: Math.max(...xs),
  };
  const eq = equation(line);
  return {
    pic: el('div.pic-model', renderModelPlot(line, { focus: 'squares', total, hand: true })),
    caption: total != null ? t('fx.lm.squaresHand', { eq, total: n3(total) }) : t('fx.lm.squaredHand', { eq }),
  };
}

const farthest = (l) => {
  let far = 0;
  l.residuals.forEach((e, i) => { if (Math.abs(e) > Math.abs(l.residuals[far])) far = i; });
  return far;
};

/** A model of a number by one category (D95): what each focus says about its groups. */
function groupCaption(g, focus) {
  const diffs = g.levels.slice(1).map((l, k) => `${l} ${g.diffs[k] > 0 ? '+' : ''}${n3(g.diffs[k])}`).join(', ');
  if (focus === 'intercept') return t('fx.lm.groupBase', { base: g.base, b0: n3(g.b0), x: g.xCode });
  if (focus === 'response') return t('fx.lm.response', { y: g.yCode });
  if (focus === 'term') return t('fx.lm.termCat', { x: g.xCode, base: g.base });
  return t('fx.lm.groups', { base: g.base, b0: n3(g.b0), diffs });
}

/**
 * summary() of a model (D96): R's own printout, with the four things a report needs
 * lit and numbered: how much (the slope), how sure (its p), how much is explained (R²),
 * on how many people (n, or the line saying how many rows were dropped).
 */
function summaryLines(sv, lit) {
  const s = sv.slm;
  const lines = formatValue(sv);
  const term = s.rows.find((r) => r.name !== '(Intercept)');
  const marks = new Map();
  const at = (pred) => lines.findIndex(pred);
  const coefRow = term ? at((l) => l.startsWith(`${term.name} `)) : -1;
  const r2Row = at((l) => l.startsWith('Multiple R-squared'));
  const nRow = s.dropped ? at((l) => l.includes('deleted due to missingness')) : at((l) => l.startsWith('Residual standard error'));
  const add = (i, key) => { if (i >= 0) marks.set(i, [...(marks.get(i) || []), t(key)]); };
  if (lit === 'all' || lit === 'coef') { add(coefRow, 'sum.howMuch'); add(coefRow, 'sum.howSure'); }
  if (lit === 'all' || lit === 'r2' || lit === 'adj') add(r2Row, 'sum.explained');
  if (lit === 'f') add(at((l) => l.startsWith('F-statistic')), 'sum.fTest');
  if (lit === 'all' || lit === 'n') add(nRow, 'sum.howMany');
  if (lit === 'sigma') add(at((l) => l.startsWith('Residual standard error')), 'sum.typical');
  return el('pre.sum-print', lines.map((line, i) => el('div', { class: marks.has(i) ? 'sum-line sum-lit' : 'sum-line' },
    el('span', line || ' '),
    marks.has(i) ? el('span.sum-badge', marks.get(i).join(' · ')) : null)));
}

function summaryStep(entry) {
  const node = entry.node;
  let sv = entry.value;
  let lit = 'all';
  if (node.type === 'Extract' && isModelSummary(childFor(entry, node.object)?.value)) {
    sv = childFor(entry, node.object).value;
    lit = { coefficients: 'coef', 'r.squared': 'r2', 'adj.r.squared': 'adj', sigma: 'sigma', df: 'n', fstatistic: 'f' }[node.name] || 'all';
  } else if (calleeName(node) === 'coef' && isModelSummary(positional(entry, 0)?.value)) {
    sv = positional(entry, 0).value;
    lit = 'coef';
  }
  if (!isModelSummary(sv)) return null;
  const s = sv.slm;
  const term = s.rows.find((r) => r.name !== '(Intercept)');
  const p = term ? formatPval([term.p], 3)[0] : '';
  let caption;
  // R² as the printout writes it (formatC, 4 digits), so caption and printout agree.
  const r2 = formatG(s.r2, 4);
  // The first row after the intercept: a slope for a number, a difference for a group.
  const numeric = (s.model.lm.terms || []).some((tm) => tm.kind === 'numeric' && tm.code === term?.name);
  const what = numeric ? t('fx.lm.whatSlope') : t('fx.lm.whatDiff', { term: term?.name ?? '' });
  if (lit === 'adj') caption = t('fx.lm.adjR2', { adj: formatG(s.adj, 4), r2 });
  else if (lit === 'f') caption = s.fstat ? t('fx.lm.fstat', { f: formatG(s.fstat.value, 4), p: formatPval([s.fp], 4)[0] }) : t('fx.lm.r2', { r2, y: s.model.lm.responseCode });
  else if (lit === 'r2') caption = t('fx.lm.r2', { r2, y: s.model.lm.responseCode });
  else if (lit === 'sigma') caption = t('fx.lm.sigma', { s: n3(s.sigma), y: s.model.lm.responseCode });
  else if (lit === 'coef') caption = t(term && term.p < 0.05 ? 'fx.lm.sumCoef' : 'fx.lm.sumCoefNot', { term: term?.name ?? '', p });
  else if (s.dropped) caption = t('fx.lm.summaryDropped', { what, b1: n3(term?.est ?? NaN), p, r2, n: s.n, k: s.dropped });
  else caption = t('fx.lm.summary', { what, b1: n3(term?.est ?? NaN), p, r2, n: s.n });
  return { pic: summaryLines(sv, lit), caption };
}

/** nobs(m) (D96): the table the model came from, the rows it left out dimmed. */
function nobsStep(entry) {
  const model = modelOf(entry);
  if (!model || calleeName(entry.node) !== 'nobs') return null;
  const info = model.lm;
  const rows = info.dropped.map((i) => info.rowNames[i]).join(', ');
  const pic = info.data
    ? el('div.pic-plain', renderDataFrame(info.data, { dimRows: new Set(info.dropped), label: info.dataCode, showBadge: false }))
    : renderPlain(entry.value);
  return { pic, caption: info.dropped.length ? t('fx.lm.nobsDropped', { n: info.n, rows }) : t('fx.lm.nobs', { n: info.n }) };
}

function modelPic(model, focus, caption, opts = {}) {
  const line = simpleLine(model.lm);
  if (!line) {
    const g = groupModel(model.lm);
    if (g) return { pic: el('div.pic-model', renderGroupPlot(g, { focus })), caption: groupCaption(g, focus) };
    // A category and a number (D97): one line per group, the same slope.
    const pm = parallelModel(model.lm);
    if (pm) {
      const [a, b] = pm.groups;
      return {
        pic: el('div.pic-model', renderParallelPlot(pm)),
        caption: focus === 'response' ? t('fx.lm.response', { y: pm.yCode })
          : t('fx.lm.parallel', { cat: pm.catCode, b1: n3(pm.b1), level: b.level, base: a.level, d: n3(b.diff), x: pm.xCode }),
      };
    }
    const coef = model.values[0];
    return { pic: renderPlain(coef), caption: t('fx.lm.many', { n: coef.values.length }) };
  }
  return { pic: el('div.pic-model', renderModelPlot(line, { focus, ...opts })), caption: typeof caption === 'function' ? caption(line) : caption };
}

function modelStep(entry, ctx) {
  const node = entry.node;
  const parentModel = entry.parent && isModel(entry.parent.value) && calleeName(entry.parent.node) === 'lm' ? entry.parent.value : null;
  // Inside lm(): the formula, and each side of it.
  if (parentModel) {
    const info = parentModel.lm;
    if (entry.value?.formula) {
      return modelPic(parentModel, 'line', (l) => t('fx.lm.formula', { y: l.yCode, x: l.xCode }));
    }
    if (node === info.formulaNode.left) {
      return modelPic(parentModel, 'response', (l) => t('fx.lm.response', { y: l.yCode }));
    }
    const term = info.terms.find((tm) => tm.node === node);
    if (term) {
      return modelPic(parentModel, term.kind === 'factor' ? 'term' : 'slope', (l) => t('fx.lm.term', { x: l.xCode, y: l.yCode, b1: n3(l.b1) }));
    }
  }
  if (entry.value?.formula) return { pic: renderPlain(entry.value), caption: t('fx.lm.formulaAlone') };
  const squares = squaresStep(entry, ctx);
  if (squares) return squares;
  // cor(...)^2 (D102): the bridge from correlation to the model's R².
  if (node.type === 'Binary' && node.op === '^' && numLit(node.right) === 2 && calleeName(unparen(childFor(entry, node.left))?.node) === 'cor'
    && isAtomic(entry.value) && rLength(entry.value) === 1 && !isNA(entry.value.values[0])) {
    const corEntry = unparen(childFor(entry, node.left));
    const d = modelStep(corEntry, ctx);
    return { pic: d?.pic ?? renderPlain(entry.value), caption: t('fx.cor2', { r2: n3(entry.value.values[0]) }) };
  }
  const sum = summaryStep(entry);
  if (sum) return sum;
  const nobs = nobsStep(entry);
  if (nobs) return nobs;

  const fname = node.type === 'Call' ? calleeName(node) : null;
  // One coefficient picked out of coef(m): the intercept or the slope.
  if (node.type === 'Index') {
    const model = coefSource(childFor(entry, node.object));
    const v = entry.value;
    if (model && v && isAtomic(v) && rLength(v) === 1) {
      const name = String(getNames(v)?.values[0] ?? '');
      if (name === '(Intercept)') {
        return modelPic(model, 'intercept', (l) => t('fx.lm.intercept', { x: l.xCode, b0: n3(l.b0), min: n3(l.xmin), max: n3(l.xmax) }));
      }
      return modelPic(model, 'slope', (l) => {
        const step = slopeStep(l);
        return t('fx.lm.slope', { x: l.xCode, y: l.yCode, b1: n3(l.b1), step, delta: n3(l.b1 * step) });
      });
    }
    return null;
  }
  if (coefSource(entry)) {
    // poly(x, k): k columns, the powers of x made orthogonal. Not read one by one (D117).
    const src = coefSource(entry);
    const curve = simpleLine(src.lm);
    if (curve?.curve) return modelPic(src, 'line', t('fx.lm.coefPoly', { k: curve.degree, x: curve.xCode, term: src.lm.terms[0].code }));
    return modelPic(coefSource(entry), 'slope', (l) => {
      const step = slopeStep(l);
      return t('fx.lm.coef', { b0: n3(l.b0), b1: n3(l.b1), x: l.xCode, step, delta: n3(l.b1 * step) });
    });
  }
  if (fname === 'cor' && isAtomic(entry.value) && rLength(entry.value) === 1) {
    // Step zero: the two columns as points, the correlation written beside them, no line.
    const short = (c) => String(c || '').replace(/^.*\$/, '');
    const x = short(codeOf({ node: (node.args || []).filter((a) => !a.name)[0]?.value }, ctx.source)) || 'x';
    const y = short(codeOf({ node: (node.args || []).filter((a) => !a.name)[1]?.value }, ctx.source)) || 'y';
    const r = entry.value.values[0];
    const xs = positional(entry, 0)?.value;
    const ys = positional(entry, 1)?.value;
    const pts = isAtomic(xs) && isAtomic(ys) && rLength(xs) === rLength(ys) ? pointsLine(xs.values, ys.values, x, y) : null;
    const pic = pts ? el('div.pic-model', renderModelPlot(pts, { focus: 'cor', corValue: isNA(r) ? NaN : r })) : renderPlain(entry.value);
    if (isNA(r)) return { pic, caption: t('fx.corNA'), tone: 'trap' };
    const a = Math.abs(r);
    const sign = r < 0 ? 'Neg' : 'Pos';
    const strength = a < 0.1 ? t('cor.none') : t(`cor.${a < 0.3 ? 'weak' : a < 0.5 ? 'mid' : 'strong'}${sign}`, { x, y });
    return { pic, caption: t('fx.cor', { r: n3(r), strength, y }) };
  }
  const model = modelOf(entry);
  if (!model) return null;
  const info = model.lm;
  if (isModel(entry.value)) {
    if (simpleLine(info)?.curve) {
      return modelPic(model, 'line', (l) => t('fx.lm.curve', { n: info.n, degree: l.degree, bends: l.degree - 1, x: l.xCode }));
    }
    return modelPic(model, 'line', (l) => (info.dropped.length
      ? t('fx.lm.lineDropped', { n: info.n, eq: equation(l), rows: info.dropped.map((i) => info.rowNames[i]).join(', ') })
      : t('fx.lm.line', { n: info.n, eq: equation(l) })));
  }
  if (fname === 'residuals' || fname === 'resid') {
    return modelPic(model, 'residuals', (l) => t(l.curve ? 'fx.lm.residualsCurve' : 'fx.lm.residuals', { row: l.rows[farthest(l)], res: n3(l.residuals[farthest(l)]) }));
  }
  const newdata = fname === 'predict' ? (named(entry, 'newdata') || positional(entry, 1))?.value : null;
  if (fname === 'fitted' || fname === 'fitted.values' || (fname === 'predict' && !newdata)) {
    return modelPic(model, 'fitted', t('fx.lm.fitted', { n: info.n }));
  }
  // New data as a table, or as a named list, which predict() takes too.
  if (fname === 'predict' && newdata && (isDataFrame(newdata) || (newdata.kind === 'list' && getNames(newdata))) && isAtomic(entry.value)) {
    const line = simpleLine(info);
    if (!line) return modelPic(model, 'line', '');
    const names = (getNames(newdata)?.values || []).map(String);
    const col = newdata.values[names.indexOf(line.xCode)];
    if (!col) return null;
    // A test set brings its real answers along: the picture shows how far each forecast landed.
    const real = newdata.values[names.indexOf(line.yCode)];
    const actualOf = (i) => (real && isAtomic(real) && !isNA(real.values[i]) ? Number(real.values[i]) : null);
    const predictions = col.values.map((x, i) => ({ x, y: entry.value.values[i], inside: x >= line.xmin && x <= line.xmax, actual: actualOf(i) }))
      .filter((p) => !isNA(p.x) && !isNA(p.y));
    if (real && predictions.length && predictions.every((p) => p.actual != null)) {
      const far = predictions.reduce((a, p) => (Math.abs(p.actual - p.y) > Math.abs(a.actual - a.y) ? p : a));
      return modelPic(model, 'predict', t(line.curve ? 'fx.lm.predictTestCurve' : 'fx.lm.predictTest', {
        n: info.n, k: predictions.length, y: line.yCode, x: line.xCode, xv: n3(far.x), pred: n3(far.y), real: n3(far.actual),
      }), { predictions });
    }
    const list = predictions.map((p) => `${n3(p.x)} → ${n3(p.y)}`).join(', ');
    const out = predictions.some((p) => !p.inside);
    return modelPic(model, 'predict',
      t(out ? 'fx.lm.predictOut' : 'fx.lm.predict', { x: line.xCode, list, min: n3(line.xmin), max: n3(line.xmax) }),
      { predictions });
  }
  return null;
}

/**
 * Plain `if` / `else if` / `else` for one value (D50), drawn as the recode picture
 * with a single row: the conditions in reading order, the first TRUE lit, the ones
 * after it blank. case_when() draws the same table with a row per person, which is
 * what "vectorised" means here.
 */
function ifChain(entry, ctx) {
  const conditions = [];
  const labels = [];
  let took = 'none';
  let hasElse = false;
  for (let cur = entry; cur; ) {
    const cond = childFor(cur, cur.node.cond)?.value;
    if (!cond || !isAtomic(cond) || cond.type !== 'logical' || rLength(cond) !== 1) return plain(entry);
    conditions.push(cond.values);
    labels.push(short(codeOf({ node: cur.node.cond }, ctx.source), 14));
    if (cond.values[0] === true) { took = conditions.length - 1; break; }
    const alt = cur.node.alt;
    if (alt?.type === 'If') { cur = childFor(cur, alt); continue; }
    if (alt) { hasElse = true; took = 'rest'; }
    break;
  }
  const v = entry.value;
  if (!v || !isAtomic(v) || rLength(v) !== 1) return plain(entry);
  // An `else` written after the branch that was taken still belongs in the picture.
  let last = entry.node;
  while (last.alt?.type === 'If') last = last.alt;
  hasElse = hasElse || !!last.alt;
  const data = { fname: 'if', conditions, took: [took], values: v.values, type: v.type, hasDefault: hasElse };
  return { pic: renderRecode(data, labels, { rest: 'else' }), caption: t('fx.if.chain') };
}

/**
 * The package of the function this step calls (D53), shown beside its code. Only for
 * functions the trainer provides: a student's own function belongs to no package.
 */
function stagePackage(entry, ctx) {
  const fname = calleeName(entry.node);
  // A call after `|>` leaves no call event of its own, so the name is looked up among
  // the functions the trainer provides instead.
  if (!fname || !providedNames().has(fname)) return null;
  const pkg = packageOf(fname);
  return el('span', { class: `pkg st-pkg pkg-${pkg === 'base' ? 'base' : 'lib'}`, title: pkg === 'base' ? t('pkg.baseTitle') : t('pkg.libTitle', { pkg }) },
    pkg === 'base' ? t('pkg.base') : pkg);
}

let PROVIDED = null;
const providedNames = () => (PROVIDED ||= new Set([...makeBaseEnv().vars.entries()].filter(([, v]) => v?.kind === 'builtin').map(([k]) => k)));

function plain(entry, caption = '') {
  return { pic: renderPlain(entry.value), caption };
}

function literal(entry) {
  const v = entry.value;
  let key = 'fx.literal.num';
  if (entry.node.type === 'Str') key = 'fx.literal.str';
  else if (entry.node.type === 'Bool') key = 'fx.literal.lgl';
  else if (entry.node.type === 'NAConst') key = 'fx.literal.na';
  else if (entry.node.type === 'Null') key = 'fx.literal.null';
  return { pic: renderPlain(v), caption: t(key) };
}

function ident(entry, ctx) {
  const name = entry.node.name;
  const lookup = ownEvents(ctx.trace, entry).find((e) => e.type === EV.LOOKUP);
  const inMask = lookup && lookup.data.foundInName === t('env.dataMask');
  if (inMask) {
    const group = groupOf(entry, ctx);
    return {
      pic: renderPlain(entry.value, name),
      caption: group ? t('fx.ident.columnGroup', { name, group: group.label }) : t('fx.ident.column', { name }),
    };
  }
  // A scene may ask for a table drawn as the spreadsheet the learner knows.
  if (ctx.show?.sheet && isDataFrame(entry.value)) {
    const v = entry.value;
    return {
      pic: el('div.pic-plain', renderDataFrame(v, { sheet: true, label: name, showBadge: false })),
      caption: t('fx.sheet', { rows: v.values.length ? rLength(v.values[0]) : 0, cols: v.values.length }),
    };
  }
  // A table growing by one column per scene (show.col, exercises 47-48): the new column
  // lit, and the caption says what it holds instead of "R took the table from memory".
  const fresh = ctx.show?.col && isDataFrame(entry.value) ? columnCaption(entry.value, ctx.show.col, ctx.show) : null;
  if (fresh) {
    return {
      pic: el('div.pic-plain', renderDataFrame(entry.value, { label: name, newCols: [fresh.at] })),
      caption: fresh.caption,
    };
  }
  const ring = ringClass(entry.value, ctx.show?.ring);
  if (ring) {
    return {
      pic: el('div.pic-plain', renderDataFrame(entry.value, { label: name, cellClass: (r) => ring(r) })),
      caption: t('fx.ident', { name }),
    };
  }
  // A table shown by its name says what it holds, not only that R found it (D171).
  if (isDataFrame(entry.value)) {
    const cols = (getNames(entry.value)?.values || []).map(String);
    const listed = cols.length > 5 ? `${cols.slice(0, 5).join(', ')} ${t('fx.index.changesMore', { n: cols.length - 5 })}` : cols.join(', ');
    const rows = entry.value.values.length ? rLength(entry.value.values[0]) : 0;
    return { pic: renderPlain(entry.value, name), caption: t('fx.ident.table', { name, rows, cols: listed }) };
  }
  return { pic: renderPlain(entry.value, name), caption: t('fx.ident', { name }) };
}

function assign(entry, ctx) {
  const target = entry.node.target;
  const name = target?.type === 'Ident' ? target.name : codeOf({ node: target }, ctx.source);
  const ev = ownEvents(ctx.trace, entry).find((e) => e.type === EV.ASSIGN && !e.data.attribute);
  const replaced = ev?.data.replaced;
  if (target?.type !== 'Ident') {
    return { pic: renderAssign(name, entry.value), caption: t('fx.assign.part', { name }) };
  }
  // The same value again (a table the scene rebuilds on screen) is not a loss (D77).
  const printed = (v) => { try { return String(formatValue(v)); } catch { return null; } };
  if (replaced && ev.data.previous && printed(ev.data.previous) !== null && printed(ev.data.previous) === printed(entry.value)) {
    return { pic: renderAssign(name, entry.value), caption: t('fx.assign.same', { name }) };
  }
  return {
    pic: renderAssign(name, entry.value, replaced ? ev.data.previous : null),
    caption: t(replaced ? 'fx.assign.replace' : 'fx.assign', { name }),
    tone: replaced ? 'trap' : null,
  };
}

function binary(entry, ctx) {
  const { node } = entry;
  const op = node.op;
  const left = childFor(entry, node.left);
  const right = childFor(entry, node.right);

  if (op === ':') {
    const v = entry.value;
    return { pic: renderPlain(v), caption: t('fx.seq', { from: fmt(v.values[0]), to: fmt(v.values[v.values.length - 1]) }) };
  }
  if (op === '%in%') {
    return { pic: renderMembership(left?.value, right?.value, entry.value), caption: t('fx.in') };
  }
  if (op === '&&' || op === '||') return plain(entry, t('fx.shortCircuit', { op }));

  // A condition on a table's column, where the scene is about rows (show.rows): the
  // answer read along the table's rows. The recycling of the short side, which the
  // default picture draws, is lesson 3's subject and only noise here.
  const compareOp = ['==', '!=', '<', '>', '<=', '>='].includes(op);
  if (ctx.show?.rows && compareOp && left?.node?.type === 'Extract' && isAtomic(entry.value)) {
    const table = childFor(left, left.node.object);
    if (table && isDataFrame(table.value) && rLength(table.value.values[0]) === rLength(entry.value)) {
      const label = short(`${left.node.name} ${op} ${codeOf(right, ctx.source)}`, 18);
      return { pic: renderRowMask(table.value, left.node.name, entry.value, label), caption: t('fx.compare.rows') };
    }
  }

  const own = ownEvents(ctx.trace, entry);
  const steps = own.filter((e) => e.type === EV.ELEMENTWISE);
  const recycle = own.find((e) => e.type === EV.RECYCLE) || null;
  const na = own.find((e) => e.type === EV.NA_PROPAGATE);
  const compare = ['==', '!=', '<', '>', '<=', '>='].includes(op);
  const logic = op === '&' || op === '|';

  let caption;
  let tone = null;
  const n = steps.length || rLength(entry.value);
  // x^2 on a vector (lecture 6, as in 36): what the square does, not the recycling of 2.
  const squared = op === '^' && right?.value && isAtomic(right.value) && rLength(right.value) === 1 && right.value.values[0] === 2;
  if (squared && n > 1) {
    caption = t('fx.op.square', { n });
  } else if (recycle && !recycle.data.fits) {
    caption = t('fx.op.recyclePartial', { short: recycle.data.shortLen, long: recycle.data.longLen });
    tone = 'warn';
  } else if (recycle && recycle.data.shortLen === 1) {
    caption = t('fx.op.recycleOne', { long: recycle.data.longLen });
  } else if (recycle) {
    caption = t('fx.op.recycle', { short: recycle.data.shortLen, long: recycle.data.longLen, times: recycle.data.times });
  } else if (n === 1 && isAtomic(entry.value) && rLength(entry.value) === 1) {
    // One value on each side: one comparison, not "each cell" (D68).
    caption = t(compare ? 'fx.compare.one' : logic ? 'fx.logic.one' : 'fx.op.one', { result: formatScalar(entry.value.values[0], entry.value.type) });
  } else if (compare) {
    caption = t('fx.compare', { n });
  } else if (logic) {
    caption = t('fx.logic', { n });
  } else {
    caption = t('fx.op', { n });
  }
  if (na) caption += ` ${t('fx.op.na')}`;

  if (!steps.length) {
    return { pic: renderMachine(op, [{ value: left?.value }, { value: right?.value }], entry.value), caption, tone };
  }
  const labels = {
    recycle,
    leftLabel: short(codeOf(left, ctx.source)),
    rightLabel: short(codeOf(right, ctx.source)),
    resultType: entry.value?.type,
  };
  const shownFrames = Math.min(steps.length, 12);
  return {
    pic: renderElementwise(steps, { ...labels, upTo: shownFrames }),
    caption,
    tone,
    frames: shownFrames,
    frame: (k) => renderElementwise(steps, { ...labels, upTo: k }),
  };
}

const short = (s, max = 22) => (s.length > max ? `${s.slice(0, max - 1)}…` : s);

/**
 * "„ma.” → „ma”, … Bez zmian: „pis-u”." for a table of words before (`from`) and after
 * (`to`) a cleaning step: up to three changes, then the words the step left whole.
 */
function changeCaption(df, { from, to }) {
  if (!isDataFrame(df)) return null;
  const names = (getNames(df)?.values || []).map(String);
  const a = df.values[names.indexOf(from)];
  const b = df.values[names.indexOf(to)];
  if (!a || !b) return null;
  const q = (s) => `„${s}”`;
  const changed = [];
  const same = [];
  a.values.forEach((x, i) => (String(x) === String(b.values[i]) ? same : changed).push([String(x), String(b.values[i])]));
  const shown = changed.slice(0, 3).map(([x, y]) => `${q(x)} → ${q(y)}`).join(', ');
  const pairs = changed.length > 3 ? `${shown} ${t('fx.index.changesMore', { n: changed.length - 3 })}` : shown;
  const kept = [...new Set(same.map(([x]) => x))].slice(0, 3).map(q).join(', ');
  if (!changed.length) return kept ? t('fx.index.changesNone', { kept }) : null;
  return kept ? t('fx.index.changesKept', { pairs, kept }) : t('fx.index.changes', { pairs });
}

function index(entry, ctx) {
  const { node } = entry;
  const source = childFor(entry, node.object);
  const own = ownEvents(ctx.trace, entry);

  if (node.bracket === '[[') {
    return { pic: renderMachine('[[ ]]', [{ value: source?.value }], entry.value), caption: t('fx.index.double') };
  }
  const args = (node.args || []).filter((a) => a.name !== 'drop');
  if (args.length === 2) {
    const rows = args[0].empty ? null : childFor(entry, args[0].value);
    const cols = args[1].empty ? null : childFor(entry, args[1].value);
    const indexEvs = own.filter((e) => e.type === EV.INDEX);
    const drop = indexEvs.find((e) => e.data.kind === 'df-drop');
    // The row probe is the INDEX event over 1..nrow; the column pick (if any) comes first.
    const rowEv = rows ? indexEvs.filter((e) => e.data.kind !== 'df-drop').pop() : null;
    const keptRows = rowEv ? (rowEv.data.positions || []).filter((p) => typeof p === 'number') : null;
    const colNames = cols && cols.value && isAtomic(cols.value) && cols.value.type === 'character' ? cols.value.values.map(String) : null;
    const total = source?.value && isDataFrame(source.value) && source.value.values.length ? rLength(source.value.values[0]) : 0;
    // A scene comparing a word before and after a cleaning step (show.changes = {from,
    // to}, exercise 51): the caption names what changed, not how the rows were picked.
    const changes = ctx.show?.changes && !drop ? changeCaption(entry.value, ctx.show.changes) : null;
    // An NA in a logical row index gives a row of NAs (D175: udpipe's contracted-word rows).
    const naRows = rowEv && rows?.value?.type === 'logical' ? (rowEv.data.positions || []).length - keptRows.length : 0;
    return {
      pic: renderPickRows(source.value, entry.value, {
        keptRows,
        rowMask: rows && rows.value && isAtomic(rows.value) && rows.value.type === 'logical' ? rows.value.values : null,
        cols: colNames,
      }),
      caption: changes || (drop ? t('fx.index.drop')
        : naRows > 0 ? t('fx.index.rowsNA', { kept: keptRows.length, total, na: naRows })
          : keptRows ? t(rows?.value?.type === 'logical' ? 'fx.index.rows' : 'fx.index.rowsAt', { kept: keptRows.length, total })
            : t('fx.index.cols')),
      tone: drop || naRows > 0 ? 'trap' : null,
    };
  }
  if (!args.length || args[0].empty) return plain(entry, t('fx.index.empty'));

  const idx = childFor(entry, args[0].value);
  const ev = own.find((e) => e.type === EV.INDEX);
  if (!source || !ev || !isAtomic(source.value)) return plain(entry);
  const d = ev.data;
  const positions = (d.positions || []).filter((p) => typeof p === 'number');
  const pic = renderPick(source.value, idx?.value, entry.value, { positions, kind: d.kind });
  switch (d.kind) {
    case 'negative':
      return { pic, caption: t('fx.index.neg', { positions: (d.detail?.dropped || []).map((p) => p + 1).join(', ') }), tone: 'trap' };
    case 'logical':
      return { pic, caption: t('fx.index.mask', { kept: entry.value ? rLength(entry.value) : 0, total: rLength(source.value) }) };
    case 'name':
      return { pic, caption: t('fx.index.name') };
    default: {
      const out = d.detail?.outOfRange || [];
      return {
        pic,
        caption: out.length
          ? t('fx.index.out', { positions: out.join(', ') })
          : t('fx.index.pos', { positions: positions.map((p) => p + 1).join(', ') }),
        tone: out.length ? 'trap' : null,
      };
    }
  }
}

/**
 * Scene show.ring = {flag, column, word, span}: the rows whose `column` equals `word` are
 * the centres (rv-core), and each centre has its own window, the rows at most `span`
 * away whose logical column `flag` is TRUE. The first two windows get two colours
 * (rv-ring-a green, rv-ring-b blue); a row in both gets both (rv-ring-ab), so the
 * overlap is seen. Exercise 54 uses it for the windows around "krs". Read from the
 * table itself, so the frames always match the data.
 */
function ringClass(df, spec) {
  if (!spec || !isDataFrame(df)) return null;
  const names = (getNames(df)?.values || []).map(String);
  const flag = df.values[names.indexOf(spec.flag)];
  const words = df.values[names.indexOf(spec.column)];
  if (!flag || !words) return null;
  const span = spec.span ?? 2;
  const cores = words.values.map((w, i) => (String(w) === spec.word ? i : -1)).filter((i) => i >= 0);
  const tag = ['a', 'b'];
  return (r) => {
    const at = cores.indexOf(r);
    if (at >= 0) return `rv-core rv-core-${tag[Math.min(at, 1)]}`;
    if (flag.values[r] !== true) return null;
    const own = cores.map((c, k) => (Math.abs(c - r) <= span ? tag[Math.min(k, 1)] : null)).filter(Boolean);
    const key = [...new Set(own)].join('');
    return key ? `rv-ring rv-ring-${key}` : 'rv-ring rv-ring-a';
  };
}

/**
 * Scene show.shift = {from, to, words}: mirrored "L"s over the table that lag(from) made.
 * Down column `to` (the word before) over two rows, then left to the word in `from`: read
 * in that order the three cells give three words as they were spoken, a trigram. Each
 * word in `words` gets its own L, the first green, the second blue (the colours of the
 * windows in exercise 54); the word itself has the strong frame. Read from the table, so
 * the frames match the data.
 */
function shiftClass(df, spec) {
  const names = (getNames(df)?.values || []).map(String);
  const fi = names.indexOf(spec.from);
  const ti = names.indexOf(spec.to);
  if (fi < 0 || ti < 0) return null;
  const tag = ['a', 'b'];
  const ls = [].concat(spec.words || spec.word).slice(0, 2).map((w) => {
    const r = df.values[fi].values.findIndex((x) => String(x) === w);
    return r < 1 ? null : { r, words: [df.values[ti].values[r - 1], df.values[ti].values[r], w].map(String) };
  });
  if (!ls.length || ls.some((l) => !l)) return null;
  const said = (l) => `„${l.words.join(' ')}”`;
  return {
    cell: (row, col) => {
      for (let k = 0; k < ls.length; k++) {
        const { r } = ls[k];
        if (row === r && col === fi) return `rv-core rv-core-${tag[k]}`;
        if (col === ti && (row === r || row === r - 1)) return `rv-ring rv-ring-${tag[k]}`;
      }
      return null;
    },
    caption: t('fx.shift', { to: spec.to, first: said(ls[0]), more: ls.slice(1).map(said).join(', ') || said(ls[0]) }),
  };
}

/** What a table's column holds, in one sentence with its numbers (scene show.col). */
function columnCaption(df, col, opts = {}) {
  const names = (getNames(df)?.values || []).map(String);
  const at = names.indexOf(col);
  if (at < 0) return null;
  const v = df.values[at];
  const n = rLength(v);
  const xs = v.values;
  let caption;
  if (v.type === 'logical') {
    caption = t('fx.newCol.logical', { col, k: xs.filter((x) => x === true).length, n });
  } else if (v.type === 'double' || v.type === 'integer') {
    const nums = xs.map(Number);
    const max = Math.max(...nums);
    // show.noSum: a total that counts one word twice (exercise 59) means nothing.
    caption = opts.noSum
      ? t('fx.newCol.max', { col, m: fmt(max), r: nums.indexOf(max) + 1 })
      : t('fx.newCol.number', { col, s: fmt(nums.reduce((a, b) => a + b, 0)), m: fmt(max), r: nums.indexOf(max) + 1 });
  } else {
    const k = xs.filter((x) => !isNA(x)).length;
    caption = k === n ? t('fx.newCol.textAll', { col, n }) : t('fx.newCol.text', { col, k, n });
  }
  return { at, caption };
}

function dollar(entry, ctx) {
  const source = childFor(entry, entry.node.object);
  const ev = ownEvents(ctx.trace, entry).find((e) => e.type === EV.INDEX);
  const name = entry.node.name;
  if (ev?.data.missing) {
    return { pic: renderPlain(source?.value), caption: t('fx.dollar.missing', { name }), tone: 'trap' };
  }
  const full = ev?.data.partial ? String((getNames(source.value)?.values || [])[ev.data.positions[0]]) : name;
  const sheet = Boolean(ctx.show?.sheet) && isDataFrame(source?.value);
  if (sheet && !ev?.data.partial) {
    const letter = sheetColumn((getNames(source.value)?.values || []).map(String).indexOf(full));
    return { pic: renderDollar(source.value, entry.value, full, { sheet }), caption: t('fx.dollar.sheet', { letter }) };
  }
  return {
    pic: renderDollar(source?.value, entry.value, full, { rowClass: ringClass(source?.value, ctx.show?.ring) }),
    caption: ev?.data.partial ? t('fx.dollar.partial', { name, full }) : t('fx.dollar', { name }),
    tone: ev?.data.partial ? 'trap' : null,
  };
}

function call(entry, ctx) {
  const fname = calleeName(entry.node) || '';
  const own = ownEvents(ctx.trace, entry);
  const first = positional(entry, 0);
  const input = first?.value;
  const v = entry.value;

  if (fname === 'c') {
    const parts = (entry.node.args || []).map((a) => ({ name: a.name, value: childFor(entry, a.value)?.value })).filter((p) => p.value);
    const co = own.find((e) => e.type === EV.COERCE && e.data.reason === 'c-mixed');
    return {
      pic: renderCombine(parts, v, co),
      caption: co ? t('fx.c.coerce', { to: t(`badge.${co.data.to}`) }) : t('fx.c', { n: rLength(v) }),
      tone: co ? 'trap' : null,
    };
  }

  if (AGGREGATES.has(fname)) return aggregate(entry, ctx, fname, input, own);

  // str() and summary() of a table (D101): what each column is, and whether its numbers
  // make sense. A value far above the rest is named, as a survey code would be.
  if ((fname === 'str' || fname === 'summary') && input && isDataFrame(input)) {
    const names = (getNames(input)?.values || []).map(String);
    const pic = el('div.pic-plain', renderDataFrame(input, { label: codeOf({ node: first.node }, ctx.source), showBadge: false }));
    if (fname === 'str') {
      const kinds = input.values.map((col, i) => `${names[i]} ${isFactor(col) ? 'Factor' : { double: 'num', integer: 'int', character: 'chr', logical: 'logi' }[col.type] || col.type}`);
      return { pic, caption: t('fx.strFrame', { list: kinds.join(', ') }) };
    }
    // A maximum far above the upper quartile: Q3 + 3 × IQR, the boxplot's far-out rule.
    const far = input.values.map((col, i) => {
      if (isFactor(col) || (col.type !== 'double' && col.type !== 'integer')) return null;
      const xs = col.values.filter((x) => !isNA(x)).map(Number).sort((a, b) => a - b);
      if (xs.length < 4) return null;
      const q = (p) => { const h = (xs.length - 1) * p; const lo = Math.floor(h); return xs[lo] + (h - lo) * (xs[Math.ceil(h)] - xs[lo]); };
      const max = xs[xs.length - 1];
      return max > q(0.75) + 3 * (q(0.75) - q(0.25)) ? { name: names[i], max } : null;
    }).find(Boolean);
    return {
      pic,
      caption: far ? `${t('fx.summaryFrame')} ${t('fx.summaryFar', { col: far.name, max: fmt(far.max) })}` : t('fx.summaryFrame'),
      tone: far ? 'trap' : null,
    };
  }

  // which.min() / which.max() (D92): the winning cell lit in the input, and its
  // position and name said, since the name is often the row number a task asks for.
  if ((fname === 'which.min' || fname === 'which.max') && input && isAtomic(input) && v && isAtomic(v) && rLength(v) === 1) {
    const pos = v.values[0];
    const name = getNames(v)?.values[0];
    const kind = fname === 'which.min' ? 'Min' : 'Max';
    const value = fmt(input.values[pos - 1]);
    return {
      pic: el('div.pic-stack', renderValue(input, { highlight: [pos - 1] }), arrow(`${fname}()`), renderValue(v)),
      caption: name != null && String(name) !== String(pos)
        ? t(`fx.which${kind}.named`, { value, pos, name })
        : t(`fx.which${kind}`, { value, pos }),
    };
  }

  if (fname === 'nrow' || fname === 'ncol') {
    return { pic: renderFunnel(input, v, { fname }), caption: t(`fx.${fname}`, { n: v?.values[0] }) };
  }

  if (fname === 'n') {
    const group = groupOf(entry, ctx);
    return {
      pic: renderPlain(v),
      caption: group ? t('fx.n.group', { n: v.values[0], group: group.label }) : t('fx.n', { n: v?.values[0] }),
    };
  }

  if (CONVERSIONS.has(fname)) {
    if (input && isFactor(input)) {
      const labels = fname === 'as.character';
      // The codes are a trap only when the labels are numbers the student meant
      // (levels "2".."5", codes 1..4). On a word scale in scale order, the codes ARE
      // the scale points, and saying "trap" there would teach the wrong thing.
      const trap = !labels && codesBetrayLabels(input);
      return {
        pic: renderFactorOut(input, v, { fname, layer: labels ? 'labels' : 'codes', trap }),
        caption: t(labels ? 'fx.convert.labels' : trap ? 'fx.convert.codes' : 'fx.convert.codesScale'),
        tone: trap ? 'trap' : null,
      };
    }
    const co = own.find((e) => e.type === EV.COERCE);
    const lost = co?.data.lostPositions || [];
    return {
      pic: renderMap(input, v, { label: `${fname}()`, lost }),
      caption: lost.length
        ? t('fx.convert.lost', { n: lost.length })
        : t('fx.convert', { from: typeLabel(input), to: typeLabel(v) }),
      tone: lost.length ? 'trap' : null,
    };
  }

  if (fname === 'factor' || fname === 'as.factor') {
    const k = v && isFactor(v) ? (v.attributes?.levels?.values.length || 0) : 0;
    const d = own.find((e) => e.type === EV.COERCE && e.data.to === 'factor')?.data || {};
    const key = d.labelled ? 'fx.factor.labels'
      : d.levelsGiven ? 'fx.factor.levels'
        : d.from === 'factor' ? 'fx.factor.kept'
          : d.from === 'character' ? 'fx.factor' : 'fx.factor.sorted';
    const empty = d.levelsGiven && v && isFactor(v) ? emptyLevels(v) : [];
    let caption = t(key, { n: rLength(v), k });
    let guessed = false;
    // No levels given, numbers in: R takes the values present, sorted, and numbers them
    // from 1. When they are not 1..k already, every code differs from its value.
    if (key === 'fx.factor.sorted' && v && isFactor(v)) {
      const lv = v.attributes.levels.values.map(String);
      if (lv.some((l, i) => l !== String(i + 1))) {
        guessed = true;
        caption = t('fx.factor.guessed', { list: lv.join(', '), first: lv[0] });
      }
    }
    // A value that is not among the declared levels is dropped to NA without a word:
    // a typo in the data, or in the levels. That outranks the list of empty levels.
    const lost = d.levelsGiven && v && isFactor(v) && isAtomic(input)
      ? v.values.filter((code, i) => isNA(code) && !isNA(input.values[i])).length : 0;
    if (lost) {
      return {
        pic: renderFactorMake(input, v, { lit: ctx.show?.lit }),
        caption: t('fx.factor.lost', { n: lost }),
        tone: 'trap',
      };
    }
    return {
      pic: renderFactorMake(input, v, { lit: ctx.show?.lit }),
      caption: empty.length ? `${caption} ${t('fx.factor.empty', { names: empty.join(', ') })}` : caption,
      tone: guessed ? 'trap' : null,
    };
  }

  if (fname === 'levels' || fname === 'nlevels') {
    return { pic: renderFactorOut(input, v, { fname, layer: 'levels' }), caption: t('fx.levels') };
  }

  if (fname === 'is.na') {
    return { pic: renderMap(input, v, { label: 'is.na()' }), caption: t('fx.isna') };
  }

  if (fname === 'table') {
    const dropped = own.find((e) => e.type === EV.WARNING && e.data.kind === 'table-drops-na');
    // A factor is counted by its levels, so a level nobody chose shows up as 0 --
    // the reason to declare a survey scale's levels at all.
    const zero = input && isFactor(input) ? emptyLevels(input) : [];
    // A scene may name values the data could hold but does not (a scale point
    // nobody chose): R's table has no row for them, so the picture says so.
    const names = (getNames(v)?.values || []).map(String);
    const absent = (ctx.show?.absent || []).map(String).filter((x) => !names.includes(x));
    const base = zero.length ? t('fx.table.zero', { names: zero.join(', ') })
      : absent.length ? t('fx.table.absent', { names: absent.join(', ') }) : t('fx.table');
    return {
      pic: renderCounts(input, v, { absent }),
      caption: dropped ? `${base} ${t('fx.table.na', { n: dropped.data.dropped })}` : base,
      tone: dropped ? 'trap' : null,
    };
  }

  if (fname === 'typeof' || fname === 'class' || fname === 'mode') {
    return { pic: el('div.pic-inspect', renderValue(input), arrow(`${fname}()`), renderValue(v)), caption: t('fx.typeof', { result: v?.values?.[0] ?? '' }) };
  }

  if (fname === 'data.frame' || fname === 'tibble') {
    const parts = (entry.node.args || []).map((a) => ({ name: a.name, value: childFor(entry, a.value)?.value })).filter((p) => p.value);
    return { pic: renderAssemble(parts, v), caption: t('fx.df', { rows: v && isDataFrame(v) && v.values.length ? rLength(v.values[0]) : 0 }) };
  }

  if (VERBS.has(fname)) return verb(entry, ctx, fname, own);

  const rx = own.find((e) => e.type === EV.REGEX);
  if (rx) return { pic: renderRegex(rx), caption: regexCaption(rx.data) };

  const pv = own.filter((e) => e.type === EV.PIVOT).pop();
  if (pv && pv.data.direction === 'longer') {
    const d = pv.data;
    return {
      pic: renderPivotLonger(pv),
      caption: t(d.dropped ? 'fx.pivot.longerDropped' : 'fx.pivot.longer', { k: d.cols.length, rows: d.rowsIn, out: d.rowsOut, dropped: d.dropped }),
      tone: 'trap',
    };
  }
  if (pv) {
    const d = pv.data;
    const rowIs = d.ids.join(', ');
    return {
      pic: renderPivotWider(pv),
      caption: d.gaps && !d.filled ? t('fx.pivot.gap', { n: d.gaps })
        : d.gaps ? t('fx.pivot.filled', { n: d.gaps })
          : rowIs ? t('fx.pivot.wider', { from: d.from, ids: rowIs }) : t('fx.pivot.widerOne', { from: d.from }),
      tone: d.gaps && !d.filled ? 'trap' : null,
    };
  }

  const jn = own.filter((e) => e.type === EV.JOIN).pop();
  if (jn) return { pic: renderJoin(jn), ...joinCaption(jn.data) };

  const rc = own.filter((e) => e.type === EV.RECODE).pop();
  if (rc) return recode(entry, ctx, rc.data);

  // Missing data, said in numbers (D66): what each function removed, wrote or turned to NA.
  const rows = (df) => (df && isDataFrame(df) && df.values.length ? rLength(df.values[0]) : 0);
  const argCode = (k) => { const a = (entry.node.args || [])[k]; return a ? codeOf({ node: a.value }, ctx.source) : ''; };
  if (fname === 'drop_na' && input && isDataFrame(input) && v && isDataFrame(v)) {
    const cols = (entry.node.args || []).slice(1).map((a) => codeOf({ node: a.value }, ctx.source)).join(', ');
    const gone = rows(input) - rows(v);
    const many = (entry.node.args || []).length > 2;
    return { pic: renderPlain(v), caption: cols ? t(many ? 'fx.dropNa.colsMany' : 'fx.dropNa.cols', { n: gone, cols, left: rows(v) }) : t('fx.dropNa.all', { n: gone, left: rows(v) }), tone: cols ? null : 'trap' };
  }
  if (fname === 'complete' && input && isDataFrame(input) && v && isDataFrame(v)) {
    return { pic: renderPlain(v), caption: t('fx.complete', { n: rows(v) - rows(input) }) };
  }
  if (fname === 'na_if' && input && v && isAtomic(input) && isAtomic(v)) {
    const k = v.values.filter((x, i) => isNA(x) && !isNA(input.values[i])).length;
    return { pic: renderMap(input, v, { label: 'na_if()' }), caption: t('fx.naIf', { n: k, code: argCode(1) }) };
  }
  if (fname === 'replace_na' && input && v && isAtomic(input) && isAtomic(v)) {
    const k = input.values.filter((x, i) => isNA(x) && !isNA(v.values[i])).length;
    return { pic: renderMap(input, v, { label: 'replace_na()' }), caption: t('fx.replaceNa', { n: k, value: argCode(1) }) };
  }

  if (fname === 'list' && (entry.node.args || []).length) {
    const items = entry.node.args.map((a) => (a.name ? `${a.name} = ` : '') + codeOf({ node: a.value }, ctx.source)).join(', ');
    return { pic: renderValue(v), caption: t('fx.list', { items }) };
  }

  if (fname === 'desc') return { pic: renderMap(input, v, { label: 'desc()' }), caption: t('fx.desc') };

  // Functions that reorder a factor's levels (D80). They change no value, only the
  // order of levels, so "works on each cell" said the opposite of what they do.
  const FCT = { fct_infreq: 'fx.fct.infreq', fct_reorder: 'fx.fct.reorder', reorder: 'fx.fct.reorder', fct_rev: 'fx.fct.rev', fct_relevel: 'fx.fct.relevel', fct_inorder: 'fx.fct.inorder' };
  if (FCT[fname] && v && isFactor(v)) {
    const levels = (v.attributes?.levels?.values || []).map(String);
    const counts = levels.map((_, i) => v.values.filter((c) => c === i + 1).length);
    const list = fname === 'fct_infreq' ? levels.map((l, i) => `${l} (${counts[i]})`).join(', ') : levels.join(', ');
    const pic = input && isAtomic(input) && rLength(input) === rLength(v) ? renderMap(input, v, { label: `${fname}()` }) : renderValue(v);
    return { pic, caption: t(FCT[fname], { list, by: argCode(1) }) };
  }
  // paste0() and paste() glue pieces into one text per row (D80).
  if ((fname === 'paste0' || fname === 'paste') && v && isAtomic(v) && v.type === 'character' && rLength(v)) {
    const ex = v.values.slice(0, 2).map((x) => `„${x}”`).join(', ');
    return { pic: renderValue(v), caption: t('fx.paste', { fname, ex }) };
  }

  // sqrt() of one number; sqrt(mean(x^2)) is RMSE (lecture 6) and is named so.
  if (fname === 'sqrt' && v && isAtomic(v) && rLength(v) === 1 && input && isAtomic(input) && rLength(input) === 1) {
    const argNode = (entry.node.args || [])[0]?.value;
    const isRmse = argNode?.type === 'Call' && argNode.callee?.name === 'mean' && /\^\s*2/.test(codeOf({ node: argNode }, ctx.source) || '');
    const args = (entry.node.args || []).map((a) => ({ name: a.name, value: childFor(entry, a.value)?.value }));
    return { pic: renderMachine(fname, args, v), caption: t(isRmse ? 'fx.rmse' : 'fx.sqrt', { input: fmt(input.values[0]), result: fmt(v.values[0]) }) };
  }

  // set.seed() returns nothing visible; what it does is fix the draw that follows.
  if (fname === 'set.seed') {
    return { pic: renderPlain(v), caption: t('fx.setSeed', { seed: input && isAtomic(input) ? fmt(input.values[0]) : '' }) };
  }

  // sample() (lecture 6): a draw, not a cell-by-cell map, even when as long as its input.
  if (fname === 'sample' && v && isAtomic(v)) {
    const args = (entry.node.args || []).map((a) => ({ name: a.name, value: childFor(entry, a.value)?.value }));
    const single = input && isAtomic(input) && rLength(input) === 1 && Number(input.values[0]) >= 1;
    const n = single ? Math.floor(Number(input.values[0])) : rLength(input);
    const replace = args.some((a) => a.name === 'replace' && a.value && isAtomic(a.value) && a.value.values[0] === true);
    // All of a vector, without replacement: a shuffle (the folds of exercise 45).
    const shuffle = !single && !replace && rLength(v) === n;
    return { pic: renderMachine(fname, args, v), caption: t(replace ? 'fx.sample.replace' : shuffle ? 'fx.sample.shuffle' : 'fx.sample', { k: rLength(v), n }) };
  }

  // round(): what it did to the first value, "4.45 → 4.5", not the generic "per cell".
  if (fname === 'round' && input && v && isAtomic(input) && isAtomic(v) && rLength(v) && typeof input.values[0] === 'number') {
    const digits = Number(positional(entry, 1)?.value?.values?.[0] ?? named(entry, 'digits')?.value?.values?.[0] ?? 0);
    const before = Number(input.values[0].toPrecision(6));
    return {
      pic: renderMap(input, v, { label: 'round()' }),
      caption: t(rLength(v) > 1 ? 'fx.round.many' : 'fx.round', { from: fmt(before), to: fmt(v.values[0]), d: digits, n: rLength(v) }),
    };
  }

  // runif() and ifelse() (exercise 71, D210): what was drawn, which way the condition went.
  if (fname === 'runif' && v && isAtomic(v) && (entry.node.args || []).length === 1) {
    return { pic: renderMachine(fname, [{ value: input }], v), caption: t('fx.runif', { k: rLength(v), n: rLength(v) }) };
  }
  if (fname === 'ifelse' && v && isAtomic(v) && rLength(v)) {
    const args = (entry.node.args || []).map((a) => ({ name: a.name, value: childFor(entry, a.value)?.value }));
    const went = input && isAtomic(input) && rLength(input) === 1 ? input.values[0] : null;
    const value = typeof v.values[0] === 'number' ? fmt(v.values[0]) : String(v.values[0]);
    return {
      pic: renderMachine(fname, args, v),
      caption: went == null ? t('fx.ifelse.many') : t(went ? 'fx.ifelse.true' : 'fx.ifelse.false', { value }),
    };
  }

  // sort() reorders; the same length in and out made it look like a per-cell function.
  if (fname === 'sort' && input && v && isAtomic(v) && rLength(v)) {
    const down = named(entry, 'decreasing')?.value?.values?.[0] === true;
    const names = getNames(v)?.values;
    const top = names && names[0] != null && names[0] !== '' ? String(names[0]) : null;
    const first = typeof v.values[0] === 'number' ? fmt(v.values[0]) : String(v.values[0]);
    return {
      pic: el('div.pic-map', renderValue(input), arrow('sort()'), renderValue(v)),
      caption: top
        ? t(down ? 'fx.sort.downNamed' : 'fx.sort.upNamed', { top, n: first })
        : t(down ? 'fx.sort.down' : 'fx.sort.up', { n: first }),
    };
  }

  // str_split() (exercise 51): each text cut into pieces, a list with one vector per text.
  if (fname === 'str_split' && input && isAtomic(input) && v && v.kind === 'list') {
    const pieces = v.values.reduce((s, x) => s + (x && isAtomic(x) ? rLength(x) : 0), 0);
    return {
      pic: el('div.pic-map', renderValue(input), arrow('str_split()'), renderValue(v)),
      caption: t('fx.strSplit', { n: rLength(input), k: pieces }),
    };
  }

  // unlist(): the pieces of a list glued into one vector.
  if (fname === 'unlist' && input && input.kind === 'list' && v && isAtomic(v)) {
    return {
      pic: el('div.pic-map', renderValue(input), arrow('unlist()'), renderValue(v)),
      caption: t('fx.unlist', { n: input.values.length, k: rLength(v) }),
    };
  }

  // sapply() (exercise 45): the same code once per value, the results collected.
  if (fname === 'sapply' && input && v && isAtomic(input) && isAtomic(v) && rLength(input) === rLength(v)) {
    return { pic: renderMap(input, v, { label: `${fname}()` }), caption: t('fx.sapply', { n: rLength(v) }) };
  }

  // lead() and lag() (exercise 70): the vector moved by one place, not a cell-by-cell map.
  if ((fname === 'lead' || fname === 'lag') && input && v && isAtomic(input) && isAtomic(v) && rLength(input) === rLength(v)) {
    return { pic: renderMap(input, v, { label: `${fname}()` }), caption: t(fname === 'lead' ? 'fx.lead' : 'fx.lag', { fname }) };
  }

  if (input && v && isAtomic(input) && isAtomic(v) && rLength(input) === rLength(v) && rLength(v) > 1 && (entry.node.args || []).length <= 2) {
    return { pic: renderMap(input, v, { label: `${fname}()` }), caption: t(fname.startsWith('str_') ? 'fx.map.text' : 'fx.map', { fname }) };
  }

  // dim() and head() (lecture 9): what the numbers mean, and how much was kept.
  if (fname === 'dim' && isDataFrame(input) && v && rLength(v) === 2) {
    return { pic: el('div.pic-map', renderValue(input), arrow('dim()'), renderValue(v)), caption: t('fx.dim', { r: v.values[0], c: v.values[1] }) };
  }
  if (fname === 'head' && isDataFrame(input) && isDataFrame(v) && rLength(v.values[0])) {
    return { pic: el('div.pic-map', renderValue(input), arrow('head()'), renderValue(v)), caption: t('fx.head', { n: rLength(v.values[0]), all: rLength(input.values[0]) }) };
  }

  const args = (entry.node.args || []).map((a) => ({ name: a.name, value: childFor(entry, a.value)?.value }));
  const isClosure = eventsWithin(ctx.trace, entry).some((e) => e.type === EV.CALL_ENTER && e.data.fnName === fname && !e.data.builtin);
  return { pic: renderMachine(fname, args, v), caption: t(isClosure ? 'fx.closure' : 'fx.call', { fname }) };
}

function aggregate(entry, ctx, fname, input, own) {
  const v = entry.value;
  const naEv = own.find((e) => e.type === EV.NA_PROPAGATE);
  const naRm = isTrue(named(entry, 'na.rm')?.value);
  const result = v && isAtomic(v) ? v.values[0] : null;
  const known = input && isAtomic(input) ? input.values.filter((x) => !isNA(x)) : [];
  const logical = input && isAtomic(input) && input.type === 'logical';

  let pick = null;
  if ((fname === 'max' || fname === 'min') && input && isAtomic(input)) {
    pick = input.values.map((x, i) => (x === result ? i : -1)).filter((i) => i >= 0);
  }
  const pic = renderFunnel(input, v, { fname, naRemoved: naRm && !!naEv, pick, logicalCount: fname === 'sum' && logical });

  if (naEv && !naRm) {
    return { pic, caption: t('fx.agg.na', { fname }), tone: 'trap' };
  }
  const dropped = naEv && naRm ? naEv.data.naPositions.length : 0;
  let caption;
  switch (fname) {
    case 'mean': {
      const sum = known.reduce((a, b) => a + Number(b), 0);
      // The mean of a comparison is a share (D61): TRUE counts 1, FALSE 0.
      if (input && isAtomic(input) && !input.values.length) caption = t('fx.mean.empty');
      else if (logical) caption = t('fx.mean.logical', { k: sum, n: known.length, result: fmt(result) });
      else caption = t('fx.mean', { sum: fmt(sum), n: known.length, result: fmt(result) });
      break;
    }
    case 'sum':
      caption = logical ? t('fx.sum.logical', { result: fmt(result) }) : t('fx.sum', { result: fmt(result) });
      break;
    case 'length':
      caption = input && isDataFrame(input) ? t('fx.length.df', { n: result }) : t('fx.length', { n: result });
      break;
    case 'max': caption = t('fx.max', { result: fmt(result) }); break;
    case 'min': caption = t('fx.min', { result: fmt(result) }); break;
    case 'median': caption = t('fx.median', { result: fmt(result) }); break;
    default: caption = t('fx.agg', { fname, result: fmt(result) });
  }
  if (dropped) caption += ` ${t('fx.agg.dropped', { n: dropped })}`;
  const group = groupOf(entry, ctx);
  if (group) caption = `${t('fx.inGroup', { group: group.label })} ${caption}`;
  return { pic, caption };
}

/**
 * if_else() and case_when(): the conditions in reading order and who took each row.
 * The caption names the one thing that went unnoticed: rows nobody took, or rows
 * with no answer that `.default` took anyway.
 */
function recode(entry, ctx, data) {
  const args = entry.node.args || [];
  const labels = data.fname === 'case_when'
    ? args.filter((a) => a.name !== '.default').map((a) => short(codeOf({ node: a.value.left }, ctx.source), 14))
    : [short(codeOf({ node: (args.find((a) => a.name === 'condition') || args.filter((a) => !a.name)[0]).value }, ctx.source), 14)];
  const { none, swept, shadowed } = recodeTraps(data);
  const caption = shadowed >= 0 ? t('fx.recode.shadowed', { code: labels[shadowed] })
    : none ? t(data.fname === 'case_when' ? 'fx.recode.none' : 'fx.recode.ifNA', { n: none })
      : swept ? t('fx.recode.swept', { n: swept })
        : t(data.fname === 'case_when' ? 'fx.recode.first' : 'fx.recode.two');
  return { pic: renderRecode(data, labels), caption, tone: shadowed >= 0 || none || swept ? 'trap' : null };
}

/**
 * What a join did to the number of rows, in the order a student should worry about
 * it: rows that multiplied, rows of the left table with no partner, and only then
 * what the right table held that nobody asked for.
 * @returns {{caption: string, tone: string|null}}
 */
export function joinCaption(d) {
  if (d.filter) {
    return { caption: t(d.filter === 'unmatched' ? 'fx.join.anti' : 'fx.join.semi', { out: d.rowsOut, rows: d.rowsX }), tone: null };
  }
  const parts = [];
  // Name the keys without a partner, three at most (D73).
  // "ale, wszyscy, państwo i jeszcze 6": an ellipsis before the caption's full stop read "…."
  const named = (keys) => (keys.length > 3
    ? `${keys.slice(0, 3).join(', ')} ${t('fx.index.changesMore', { n: keys.length - 3 })}`
    : keys.join(', ')).replace(/\u0000NA/g, 'NA');
  if (d.multiplied) parts.push(t('fx.join.multiplied', { rows: d.rowsX, out: d.rowsOut }));
  if (d.unmatchedX.length) {
    // After "rows multiply", the row count is already said: "Było 12, jest 9" twice read as a slip.
    parts.push(d.keptX ? t('fx.join.na', { keys: named(d.keysX || []) })
      : t(d.multiplied ? 'fx.join.lostShort' : 'fx.join.lost', { keys: named(d.keysX || []), fname: d.fname, rows: d.rowsX, out: d.rowsOut }));
  }
  const trap = parts.length > 0;
  if (d.unmatchedY.length && parts.length < 2) {
    parts.push(t(d.keptY ? 'fx.join.extraY' : 'fx.join.unusedY', { keys: named(d.keysY || []) }));
  }
  if (!parts.length) parts.push(t('fx.join.clean', { rows: d.rowsX, added: d.added.join(', ') }));
  return { caption: parts.join(' '), tone: trap ? 'trap' : null };
}

/**
 * What went unnoticed in a recoding, from the RECODE event alone:
 * `none` rows no condition took, `swept` rows with no answer that `.default` took,
 * `shadowed` the first condition that is TRUE somewhere yet never got a row, because
 * a wider one stands above it (-1 when there is none).
 */
export function recodeTraps(data) {
  const at = (k, r) => data.conditions[k][data.conditions[k].length === 1 ? 0 : r];
  const rows = data.took.map((_, r) => r);
  const allNA = (r) => data.conditions.every((_, k) => isNA(at(k, r)));
  return {
    none: data.took.filter((x) => x === 'none').length,
    swept: data.hasDefault ? rows.filter((r) => data.took[r] === 'rest' && allNA(r)).length : 0,
    shadowed: data.conditions.findIndex((_, k) => rows.some((r) => at(k, r) === true) && !data.took.includes(k)),
  };
}

/** The code of each condition in filter(...): every argument but the data, which
 *  comes first whether it was written there or piped in (the parser puts it there). */
function conditionLabels(entry, ctx) {
  const args = (entry.node.args || []).filter((x) => !x.name);
  return args.slice(1).map((x) => short(codeOf({ node: x.value }, ctx.source), 16));
}

/** What a stringr call did with its pattern, in the words of that function. */
function regexCaption(d) {
  const key = {
    str_count: 'fx.regex.count',
    str_subset: 'fx.regex.subset',
    str_extract: 'fx.regex.extract',
    str_extract_all: 'fx.regex.extractAll',
    str_remove: 'fx.regex.removeFirst',
    str_remove_all: 'fx.regex.remove',
    str_replace: 'fx.regex.replace',
    str_replace_all: 'fx.regex.replace',
  }[d.fname] || 'fx.regex';
  return t(key, { matched: d.matched, total: d.total, hits: d.hits, chars: d.chars });
}

function verb(entry, ctx, fname, own) {
  const v = entry.value;
  const find = (type) => own.filter((e) => e.type === type).pop();
  switch (fname) {
    case 'filter': {
      const ev = find(EV.DPLYR_FILTER);
      if (!ev) break;
      const na = (ev.data.naDropped || []).length;
      return {
        pic: renderFilter(ev, conditionLabels(entry, ctx)),
        caption: na ? t('fx.filter.na', { kept: ev.data.kept, total: ev.data.total, na }) : t('fx.filter', { kept: ev.data.kept, total: ev.data.total }),
        tone: na ? 'trap' : null,
      };
    }
    case 'select': case 'pull': case 'rename': {
      const ev = find(EV.DPLYR_SELECT);
      if (!ev) break;
      if (ev.data.pulled) return { pic: el('div.pic-stack', renderSelect(ev), arrow('pull()'), renderValue(v)), caption: t('fx.pull', { name: ev.data.pulled }) };
      if (ev.data.renamed) return { pic: renderSelect(ev), caption: t('fx.rename') };
      // The result under the table: its column order, and that one column is still a table.
      return {
        pic: el('div.pic-stack', renderSelect(ev), arrow('select()'), renderValue(v)),
        caption: t('fx.select', { n: (ev.data.keptNames || []).length, total: (ev.data.allNames || []).length }),
      };
    }
    case 'mutate': case 'transmute': {
      const evs = own.filter((e) => e.type === EV.DPLYR_MUTATE);
      const ev = evs[evs.length - 1];
      if (!ev) break;
      const replaced = evs.find((e) => e.data.replaced);
      return {
        pic: renderMutate(ev),
        caption: replaced ? t('fx.mutate.replaced', { name: replaced.data.name })
          : ev.data.groups ? t('fx.mutate.grouped', { name: evs.map((e) => e.data.name).join(', '), by: ev.data.by.join(', '), n: ev.data.groups.length })
            : t('fx.mutate', { name: evs.map((e) => e.data.name).join(', ') }),
        tone: replaced ? 'trap' : null,
      };
    }
    case 'arrange': {
      const ev = find(EV.DPLYR_ARRANGE);
      if (!ev) break;
      const by = (ev.data.by || []).map((k) => (k.desc ? `desc(${k.name})` : k.name)).join(', ');
      const names = ev.data.preview?.names || [];
      const hasNA = (ev.data.by || []).some((k) => {
        const col = ev.data.preview?.columns[names.indexOf(k.name)];
        return col && col.values.some((x) => x === null);
      });
      return { pic: renderArrange(ev), caption: t(hasNA ? 'fx.arrange.na' : 'fx.arrange', { by }), tone: hasNA ? 'trap' : null };
    }
    case 'group_by': {
      const ev = find(EV.DPLYR_GROUP);
      if (!ev) break;
      return { pic: renderGroup(ev), caption: t('fx.group', { by: (ev.data.by || []).join(', '), n: ev.data.count }) };
    }
    case 'ungroup':
      return { pic: renderValue(v), caption: t('fx.ungroup') };
    case 'count': {
      const ev = find(EV.DPLYR_GROUP);
      if (!ev) break;
      return { pic: el('div.pic-stack', renderGroup(ev), arrow('count()'), renderValue(v)), caption: t(ev.data.weighted ? 'fx.count.wt' : 'fx.count', { n: ev.data.count }) };
    }
    case 'summarise': case 'summarize': {
      const ev = find(EV.DPLYR_SUMMARISE);
      if (!ev) break;
      return {
        pic: renderSummarise(ev),
        caption: ev.data.by?.length
          ? t('fx.summarise.cols', { n: ev.data.groupCount, cols: (getNames(v)?.values || []).map(String).filter((c) => !ev.data.by.includes(c)).join(', ') })
          : t('fx.summarise.whole', { rows: ev.data.rowsBefore }),
      };
    }
    case 'distinct': {
      const table = positional(entry, 0)?.value;
      if (!isDataFrame(table) || !isDataFrame(v)) break;
      const n = rLength(table.values[0]);
      const k = rLength(v.values[0]);
      return {
        pic: el('div.pic-stack', renderValue(table), arrow('distinct()'), renderValue(v)),
        caption: t(n === k ? 'fx.distinct.same' : 'fx.distinct', { n, k }),
      };
    }
    default:
      break;
  }
  const first = positional(entry, 0);
  return { pic: el('div.pic-stack', renderValue(first?.value), arrow(`${fname}()`), renderValue(v)), caption: t('fx.call', { fname }) };
}

/**
 * Which group an evaluation belongs to, when it ran inside a grouped summarise():
 * the k-th evaluation of an argument is the k-th group.
 */
export function groupOf(entry, ctx) {
  let cur = entry;
  while (cur && cur.parent) {
    const p = cur.parent;
    const fname = calleeName(p.node);
    if (fname === 'summarise' || fname === 'summarize') {
      const same = p.children.filter((c) => c.node === cur.node);
      const k = same.indexOf(cur);
      const ev = ownEvents(ctx.trace, p).find((e) => e.type === EV.DPLYR_SUMMARISE);
      const g = ev?.data.groups?.[k];
      return g && g.labels.length ? { index: k, label: g.labels.join(' · '), size: g.size, count: ev.data.groups.length } : null;
    }
    // A grouped mutate() works its expression out once per group, in group order (D55).
    if (fname === 'mutate') {
      const same = p.children.filter((c) => c.node === cur.node);
      const k = same.indexOf(cur);
      const ev = ownEvents(ctx.trace, p).find((e) => e.type === EV.DPLYR_MUTATE && e.data.groups);
      const g = ev?.data.groups?.[k];
      return g && g.labels.length ? { index: k, label: g.labels.join(' · '), size: g.rows.length, count: ev.data.groups.length } : null;
    }
    cur = p;
  }
  return null;
}

// ---------------------------------------------------------------------------
// plots (D45)
// ---------------------------------------------------------------------------

/**
 * The value of a named setting of a ggplot2 function, explained with its own value
 * (D83). Students meet vjust = -0.5 or ncol = 1 in a scene and could not ask what the
 * number does; clicking it now says. `-0.5` is reached from its 0.5 as well.
 */
const PLOT_FNS = /^(geom_\w+|labs|xlab|ylab|ggtitle|theme|facet_wrap|position_(dodge|stack|fill)|scale_(fill|colou?r)_manual)$/;
const SETTINGS = ['values', 'vjust', 'hjust', 'width', 'binwidth', 'bins', 'alpha', 'fill', 'colour', 'color', 'size', 'linewidth', 'position', 'ncol', 'nrow',
  'title', 'subtitle', 'caption', 'x', 'y', 'legend.position'];
function plotSetting(entry) {
  let e = entry;
  if (e.parent?.node.type === 'Unary' && e.parent.node.op === '-') e = e.parent;
  const call = e.parent;
  if (!call || call.node.type !== 'Call' || call.node.callee?.type !== 'Ident' || !PLOT_FNS.test(call.node.callee.name)) return null;
  const fname = call.node.callee.name;
  const args = call.node.args || [];
  const at = args.findIndex((a) => a.value === e.node);
  if (at < 0) return null;
  let name = args[at].name;
  // position_dodge(0.9): its first argument is the width.
  if (!name && fname === 'position_dodge' && at === 0) name = 'dodgeWidth';
  if (!name || (!SETTINGS.includes(name) && name !== 'dodgeWidth')) return null;
  const v = e.value;
  const isNull = v?.kind === 'null' || v == null || (v.values && v.values.length === 0);
  const raw = isNull ? 'NULL' : v.values?.[0];
  const num = typeof raw === 'number' ? raw : Number(raw);
  const pct = Number.isFinite(num) ? Math.round(num * 100) : null;
  const isLabs = /^(labs|xlab|ylab|ggtitle)$/.test(fname);
  let key;
  if (isLabs) key = isNull ? `fx.arg.labs.none` : `fx.arg.labs.${name === 'color' ? 'colour' : name}`;
  else if (name === 'position') key = `fx.arg.position.${raw}`;
  else if (name === 'legend.position') key = `fx.arg.legend.${raw}`;
  else if (name === 'width' && fname === 'geom_boxplot') key = 'fx.arg.boxWidth';
  else if ((name === 'colour' || name === 'color') && /^geom_(col|bar|histogram)$/.test(fname)) key = 'fx.arg.colourBars';
  else key = `fx.arg.${name === 'color' ? 'colour' : name}`;
  if (!has(key)) return null;
  const shown = isNull ? 'NULL' : typeof raw === 'string' ? `"${raw}"` : String(raw);
  return { pic: renderValue(v ?? null), caption: t(key, { name, v: shown, n: num, pct, axis: name }) };
}

/** The part a `+` just added to a plot, or null when the entry is not such a step. */
const addedPart = (entry) => (entry.node.type === 'Binary' && entry.node.op === '+'
  ? childFor(entry, entry.node.right)?.value?.part || null : null);

/**
 * One step of a plot. A layer is shown with the table it draws from on the left:
 * for geom_bar() that is the count it made itself, which is the whole difference
 * between it and geom_col().
 */
function plotStep(entry, ctx) {
  let built;
  try {
    built = buildPlot(entry.value);
  } catch (e) {
    return { pic: renderErrorPic(e.message), caption: t('fx.error'), tone: 'error' };
  }
  const part = addedPart(entry);
  const size = 'full';
  const last = built.layers.length - 1;
  const plain = () => renderBuilt(built, { size });
  const note = (kind) => built.notes.find((x) => x.kind === kind);

  if (!built.layers.length) return { pic: plain(), caption: t('fx.gg.blank') };

  if (part?.kind === 'layer') {
    const layer = built.layers[last];
    const table = renderLayerTable(built, last);
    const pic = table
      ? el('div.pic-plot', el('div.pic-plot-from', el('div.pic-plot-table', el('div.pic-plot-head', t(layer.geom === 'smooth' ? 'gp.model' : layer.stat ? 'gp.counted' : 'gp.given', { fname: part.fname })), table), arrow(`${part.fname}()`)), el('div.gp-box.gp-box-full', renderBuilt(built, { size, lit: last })))
      : renderBuilt(built, { size, lit: last });
    const removed = built.notes.find((x) => x.kind === 'removed' && x.layer === last);
    const piled = built.notes.find((x) => x.kind === 'piled' && x.layer === last);
    const constant = note('constantInAes');
    let caption;
    let tone = null;
    if (constant) { caption = t(constant.aes === 'x' ? 'fx.gg.constantX' : 'fx.gg.constant', { code: constant.code }); tone = 'trap'; }
    else if (piled) { caption = t('fx.gg.piled', { rows: piled.rows, bars: piled.bars }); tone = 'trap'; }
    else if (layer.geom === 'hist') {
      // The four kinds of plot of D81, said in their own numbers.
      const top = layer.marks.reduce((p, q) => (q.ymax > p.ymax ? q : p), layer.marks[0]);
      // Whole numbers in a bin like 17.5–22.5 are 18 to 22 (D85): the half is only the edge.
      const whole = layer.stat.whole && !Number.isInteger(top.xmin) ? t('fx.gg.histWhole', { a: Math.floor(top.xmin) + 1, b: Math.floor(top.xmax) }) : '';
      caption = t('fx.gg.hist', { n: layer.stat.rowsIn, w: Number(layer.stat.binwidth.toPrecision(4)), top: top.xKey.replace('-', '–'), k: top.ymax, whole });
      if (built.notes.some((x) => x.kind === 'bins30' && x.layer === last)) caption += ` ${t('fx.gg.bins30')}`;
    } else if (layer.geom === 'box') {
      const r = (v) => Number(v.toPrecision(4));
      caption = t('fx.gg.box', { list: layer.marks.map((m) => `${m.xKey}: ${r(m.middle)} (${r(m.lower)}–${r(m.upper)})`).join(', ') });
      caption += ` ${t('fx.gg.boxWhiskers')}`;
      const out = layer.marks.flatMap((m) => m.outliers.map((o) => `${r(o)} (${m.xKey})`));
      if (out.length) caption += ` ${t('fx.gg.boxOut', { n: out.length, list: out.join(', ') })}`;
    } else if (layer.geom === 'point') caption = t('fx.gg.point', { n: layer.marks.length, x: layer.aes.x, y: layer.aes.y });
    else if (layer.geom === 'smooth') {
      // The line of lm() on the plot (D98), said with its own numbers.
      const fits = layer.stat.fits;
      if (fits.length === 1) {
        const f = fits[0];
        const r3 = (v) => Number(Number(v).toPrecision(3));
        const eq = `${layer.aes.y} = ${r3(f.b0)} ${f.b1 < 0 ? '-' : '+'} ${r3(Math.abs(f.b1))} × ${layer.aes.x}`;
        caption = t(layer.stat.se ? 'fx.gg.smoothSe' : 'fx.gg.smooth', { n: f.n, eq });
      } else caption = t('fx.gg.smoothGroups', { n: fits.length, by: [layer.aes.colour || layer.aes.fill, layer.aes.group].filter(Boolean).join(', ') });
    }
    else if (layer.geom === 'line') {
      const groups = new Set(layer.marks.map((m) => m.fillKey ?? '')).size;
      caption = t('fx.gg.line', { x: layer.aes.x, n: groups });
      // fill = grupa on a line (D88): two lines, both black, no legend.
      if (layer.aes.fill && !layer.aes.colour) { caption += ` ${t('fx.gg.lineFill', { by: layer.aes.fill })}`; tone = 'trap'; }
    } else if (layer.geom === 'text') {
      caption = t(/^[\p{L}._][\p{L}\p{N}._]*$/u.test(layer.aes.label || '') ? 'fx.gg.text' : 'fx.gg.textExpr', { label: layer.aes.label });
      // Where vjust put the text, said beside it so nobody has to guess the number (D83).
      const vj = layer.params.vjust;
      if (vj != null && vj < 0) caption += ` ${t('fx.gg.textAbove', { v: vj })}`;
      else if (vj != null && vj > 1) caption += ` ${t('fx.gg.textInside', { v: vj })}`;
    }
    else if (layer.position === 'fill') caption = t('fx.gg.fill');
    else if (layer.position === 'dodge') caption = t('fx.gg.dodge', { n: layer.marks.length });
    else {
      // Groups stacked in one bar (D80): say how many bars and parts there are, and that
      // ready numbers are added up, since stacking percentages gives a sum that means nothing.
      const bars = new Set(layer.marks.map((mk) => mk.xKey)).size;
      const grouped = layer.marks.some((mk) => mk.fillKey != null) && bars < layer.marks.length;
      if (grouped && layer.stat) caption = t('fx.gg.barGroups', { rows: built.rows, bars, parts: layer.marks.length, by: layer.aes.fill });
      else if (grouped) caption = t('fx.gg.colGroups', { bars, parts: layer.marks.length, top: Number(Math.max(...layer.marks.map((mk) => mk.ymax)).toPrecision(6)) });
      else if (layer.stat) caption = t('fx.gg.bar', { rows: built.rows, n: layer.marks.length });
      else caption = t('fx.gg.col', { n: layer.marks.length });
    }
    if (layer.geom !== 'text' && layer.params.fill != null && !constant) {
      // A fixed colour over groups made by aes(fill = ...) (D87): the groups stay, unseen.
      const hidden = layer.marks.some((mk) => mk.fillKey != null);
      caption += ` ${t(hidden ? 'fx.gg.fixedHidesGroups' : 'fx.gg.fixedFill', { colour: layer.params.fill, by: layer.aes.fill })}`;
      if (hidden) tone = 'trap';
    }
    // An order that is not the alphabet's was chosen by someone: say which it is.
    if (built.x.discrete && layer.geom !== 'text' && !constant && !piled) {
      const abc = [...built.x.levels].sort((p, q) => (p === 'NA') - (q === 'NA') || p.localeCompare(q, 'pl')).join();
      if (abc !== built.x.levels.join()) caption += ` ${t('fx.gg.order', { list: built.x.levels.join(', ') })}`;
    }
    if (removed) { caption += ` ${t('fx.gg.removed', { n: removed.rows.length })}`; tone = 'trap'; }
    const noWidth = built.notes.find((x) => x.kind === 'dodgeNoWidth' && x.layer === last);
    if (noWidth) { caption += ` ${t('fx.gg.dodgeNoWidth')}`; tone = 'trap'; }
    // A category axis keeps a missing answer as a bar of its own, where a number axis
    // drops it (D78): say so, or the two chips side by side look alike.
    else if (built.x.discrete && layer.geom !== 'text' && built.x.levels.includes('NA')) caption += ` ${t('fx.gg.naBar')}`;
    return { pic, caption, tone };
  }
  if (part?.kind === 'labels') return { pic: plain(), caption: t('fx.gg.labs', { list: Object.keys(part.labels).join(', ') }) };
  if (part?.kind === 'coord') return { pic: plain(), caption: t('fx.gg.flip') };
  // The third fill (D86): which colours the groups of aes(fill = ...) get.
  if (part?.kind === 'scale' && built.fill) {
    return { pic: plain(), caption: t('fx.gg.scaleManual', { list: built.fill.keys.map((k) => `${k.label} → ${k.colour}`).join(', '), by: built.fill.title }) };
  }
  // facet_wrap() (D82): the same plot per group, with what each panel holds.
  if (part?.kind === 'facet' && built.panels) {
    const list = built.panels.map((p) => `${p.label} (${p.built.layers[0]?.stat ? p.built.layers[0].marks.reduce((k, m) => k + (m.count ?? 0), 0) : p.built.layers[0]?.marks.length ?? 0})`).join(', ');
    return { pic: plain(), caption: t('fx.gg.facet', { n: built.panels.length, by: built.facet.code, list }) };
  }
  if (part?.kind === 'theme') {
    const where = built.legend && built.legend !== 'right' && part.fname === 'theme' ? t(`fx.gg.legend.${built.legend}`) : null;
    return { pic: plain(), caption: where ? t('fx.gg.legend', { where }) : t('fx.gg.theme') };
  }
  const constant = note('constantInAes');
  if (constant) return { pic: plain(), caption: t('fx.gg.constant', { code: constant.code }), tone: 'trap' };
  return { pic: plain(), caption: t('fx.gg.plot', { n: built.layers.length }) };
}

/** A clicked part: `aes(...)` shows what it maps, a layer shows the step that added it. */
function plotPartStep(entry, ctx) {
  const v = entry.value;
  // The nearest plot this part went into.
  let host = entry.parent;
  while (host && !host.value?.gg) host = host.parent;
  if (v.aes) {
    const names = Object.keys(v.aes.mapping);
    if (!host || !names.length) return { pic: renderPlain(v), caption: t('fx.gg.aesEmpty') };
    // aes() inside a layer belongs to that layer; inside ggplot() to the whole plot.
    const layers = host.value.gg.layers;
    const inLayer = entry.parent?.value?.part?.kind === 'layer';
    const all = inLayer && layers.length ? layers[layers.length - 1].aes : host.value.gg.aes;
    const mine = Object.fromEntries(names.filter((k) => all[k]).map((k) => [k, all[k]]));
    const constant = Object.values(mine).find((a) => a.constant);
    return {
      pic: renderMapping(mine, renderValue),
      caption: constant ? t('fx.gg.constant', { code: constant.code }) : t('fx.gg.aes', { list: names.map((k) => `${mine[k]?.code ?? ''} → ${k}`).join(', ') }),
      tone: constant ? 'trap' : null,
    };
  }
  if (host && host.node.type === 'Binary' && childFor(host, host.node.right) === entry) return plotStep(host, ctx);
  // position_dodge(0.9) is an argument of a layer, not a part added with + (D80).
  if (v.part?.kind === 'position') {
    const { kind, width } = v.part.position;
    if (kind === 'dodge') return { pic: renderPlain(v), caption: t('fx.gg.posDodge', { w: width ?? 0.9 }) };
    return { pic: renderPlain(v), caption: t('fx.gg.position', { fname: `position_${kind}` }) };
  }
  return { pic: renderPlain(v), caption: t('fx.gg.part') };
}

/**
 * The steps of a plot built with `+`: the bare plot first, then one card per part.
 * Climbs from any entry inside the chain, so a clicked layer shows where it stands.
 */
export function plotChainOf(entry) {
  let top = entry;
  while (top && !top.value?.gg) top = top.parent;
  if (!top) return null;
  const isPlus = (e) => e?.node.type === 'Binary' && e.node.op === '+' && Boolean(e.value?.gg);
  while (isPlus(top.parent) && childFor(top.parent, top.parent.node.left) === top) top = top.parent;
  const steps = [];
  let cur = top;
  while (isPlus(cur)) { steps.unshift(cur); cur = childFor(cur, cur.node.left); }
  if (cur?.value?.gg) steps.unshift(cur);
  return steps.length >= 2 ? steps : null;
}

/**
 * What one step of a plot added, in words under its card (D79): the strip then reads
 * as the plot being built, not as a list of function names.
 */
function stepAdds(step, k, part) {
  if (k === 0) return t('fx.gg.step.axes');
  if (!part) return '';
  if (part.kind === 'layer') {
    if (part.geom === 'text') {
      let built = null;
      try { built = buildPlot(step.value); } catch { built = null; }
      const label = built?.layers.at(-1)?.aes?.label;
      return label ? t('fx.gg.step.text', { label }) : t('fx.gg.step.textAny');
    }
    if (part.geom === 'hist') return t('fx.gg.step.hist');
    if (part.geom === 'box') return t('fx.gg.step.box');
    if (part.geom === 'point') return t('fx.gg.step.point');
    if (part.geom === 'line') return t('fx.gg.step.line');
    if (part.geom === 'smooth') return t('fx.gg.step.smooth');
    const pos = part.position?.kind;
    if (pos === 'dodge') return t('fx.gg.step.dodge');
    if (pos === 'fill') return t('fx.gg.step.fill');
    return t(part.geom === 'bar' ? 'fx.gg.step.bar' : 'fx.gg.step.col');
  }
  if (part.kind === 'labels') return t('fx.gg.step.labs', { list: Object.keys(part.labels).join(', ') });
  if (part.kind === 'coord') return t('fx.gg.step.flip');
  if (part.kind === 'scale') return t('fx.gg.step.scale');
  if (part.kind === 'facet') return t('fx.gg.step.facet', { by: step.value?.gg?.facet?.code ?? '' });
  if (part.kind === 'theme') return t(part.fname === 'theme' ? 'fx.gg.step.themeSet' : 'fx.gg.step.theme');
  return '';
}

function renderPlotChain(steps, entry, ctx) {
  // The step the clicked entry belongs to: itself, or the `+` whose right side it is.
  let on = entry;
  while (on && !steps.includes(on)) on = on.parent;
  const cards = [];
  steps.forEach((step, k) => {
    const part = addedPart(step);
    const label = k === 0 ? 'ggplot()' : `${part?.fname || '+'}()`;
    if (k > 0) cards.push(el('div.ch-arrow', el('code', '+'), el('span.ch-arrow-line')));
    cards.push(el('button', {
      type: 'button',
      class: ['ch-card', 'ch-card-plot', step === on ? 'ch-on' : ''].filter(Boolean).join(' '),
      title: codeOf(step, ctx.source),
      onClick: () => ctx.onSelect?.(step),
    },
    el('div.ch-pic', renderPlotThumb(step.value)),
    el('div.ch-label', el('code', label)),
    el('div.ch-what', stepAdds(step, k, part))));
  });
  return el('div.ch-strip', el('div.ch-title', t('fx.gg.chain')), el('div.ch-cards', pairArrows(cards)));
}

// ---------------------------------------------------------------------------
// chains: pipes and nests of calls
// ---------------------------------------------------------------------------

const isLink = (entry) => entry?.node.type === 'Call' && !NOT_A_CHAIN.has(calleeName(entry.node))
  && (entry.node.args || []).length > 0 && !entry.node.args[0].name;

const firstChild = (entry) => childFor(entry, entry.node.args?.[0]?.value);

/**
 * The chain an entry belongs to, source first: `ankieta`, `filter(...)`, `select(...)`.
 * Only chains of two or more calls are worth a strip; one call is its own picture.
 */
export function chainOf(entry) {
  if (!entry) return null;
  let top = entry;
  while (top.parent && isLink(top.parent) && firstChild(top.parent) === top) top = top.parent;
  const steps = [];
  let cur = top;
  while (cur) {
    steps.unshift(cur);
    if (!isLink(cur)) break;
    cur = firstChild(cur);
  }
  return steps.length >= 3 && steps.includes(entry) ? steps : null;
}

/**
 * An arrow and the card it points to wrap as one (D80): on a phone the strip breaks
 * into rows, and an arrow left at the end of a row pointed at nothing.
 */
function pairArrows(cards) {
  const out = [];
  for (let i = 0; i < cards.length; i++) {
    const isArrow = String(cards[i].className || '').split(' ').includes('ch-arrow');
    if (isArrow && cards[i + 1]) { out.push(el('div.ch-step', cards[i], cards[i + 1])); i++; } else out.push(cards[i]);
  }
  return out;
}

function renderChain(steps, current, ctx) {
  const cards = [];
  steps.forEach((step, k) => {
    if (k > 0) {
      const fname = calleeName(step.node) || '';
      cards.push(el('div.ch-arrow', el('code', `${fname}()`), el('span.ch-arrow-line')));
    }
    const v = step.value;
    const label = k === 0 ? short(codeOf(step, ctx.source), 16) : `${calleeName(step.node)}()`;
    cards.push(el('button', {
      type: 'button',
      class: ['ch-card', step === current ? 'ch-on' : ''].filter(Boolean).join(' '),
      title: codeOf(step, ctx.source),
      onClick: () => ctx.onSelect?.(step),
    },
    el('div.ch-pic', v && isDataFrame(v) ? renderThumb(v) : renderMini(v, { max: 4 })),
    el('div.ch-label', k === 0 ? el('code', label) : dims(v))));
  });
  return el('div.ch-strip', el('div.ch-title', t('fx.chain')), el('div.ch-cards', pairArrows(cards)));
}

const dims = (v) => {
  if (!v) return '';
  if (isDataFrame(v)) return t('val.dims', { rows: v.values.length ? rLength(v.values[0]) : 0, cols: v.values.length });
  return `${typeLabel(v)} · ${rLength(v)}`;
};

// ---------------------------------------------------------------------------
// the whole stage
// ---------------------------------------------------------------------------

let animation = null;
let stageSeq = 0;

/** Stop any running animation -- the stage is about to show something else. */
export function stopStage() {
  if (animation) { clearInterval(animation); animation = null; }
  releaseLinks();
}

/**
 * Build the stage for an entry.
 * @param {Object} entry
 * @param {Object} ctx  {trace, log, source, onSelect(entry)}
 */
export function renderStage(entry, ctx) {
  stopStage();
  const mine = ++stageSeq;
  if (!entry) return el('div.st-idle', el('div.st-idle-hand', '👆'), el('div', t('fx.idle')));

  const d = describeEntry(entry, ctx);
  const siblings = ctx.log.entriesFor(entry.node);
  const at = siblings.indexOf(entry);
  const group = groupOf(entry, ctx);

  const counter = siblings.length > 1
    ? el('div.st-times',
      el('button.st-mini-btn', { type: 'button', title: t('fx.prevRun'), disabled: at <= 0, onClick: () => ctx.onSelect?.(siblings[at - 1]) }, '‹'),
      el('span', group ? t('fx.runGroup', { k: at + 1, n: siblings.length, group: group.label }) : t('fx.run', { k: at + 1, n: siblings.length })),
      el('button.st-mini-btn', { type: 'button', title: t('fx.nextRun'), disabled: at >= siblings.length - 1, onClick: () => ctx.onSelect?.(siblings[at + 1]) }, '›'))
    : null;

  // The path of enclosing expressions: click to climb out.
  const path = [];
  for (let e = entry.parent; e && path.length < 3; e = e.parent) path.unshift(e);
  const crumbs = path.length
    ? el('div.st-path', path.map((p) => el('button.st-crumb', {
      type: 'button', title: codeOf(p, ctx.source), onClick: () => ctx.onSelect?.(p),
    }, el('code', short(oneLine(codeOf(p, ctx.source)), 26)))), el('span.st-crumb-sep', '›'))
    : null;

  // A plot's own chain is its layers; the pipe that fed it stands behind the first card.
  const plotChain = plotChainOf(entry);
  const chain = plotChain ? null : chainOf(entry);
  const picHost = el('div.st-pic', d.pic);
  const replay = d.frames > 1
    ? el('button.st-mini-btn.st-replay', { type: 'button', title: t('fx.replay'), onClick: () => play() }, '↻')
    : null;

  const stage = el('div', { class: ['st', d.tone ? `st-${d.tone}` : ''].filter(Boolean).join(' ') },
    el('div.st-head',
      crumbs,
      el('div.st-code', el('code', { html: highlightCode(oneLine(codeOf(entry, ctx.source))) })),
      stagePackage(entry, ctx),
      counter,
      replay),
    plotChain ? renderPlotChain(plotChain, entry, ctx) : chain ? renderChain(chain, entry, ctx) : null,
    picHost,
    d.caption ? el('div.st-caption', d.caption) : null);

  // Frames are redrawn from scratch; a stale timer from a stage that has since been
  // replaced must never draw into it, hence the sequence check.
  function play() {
    if (!(d.frames > 1) || mine !== stageSeq) return;
    stopStage();
    let k = 1;
    picHost.replaceChildren(d.frame(k));
    animation = setInterval(() => {
      k++;
      if (k > d.frames || mine !== stageSeq) { clearInterval(animation); animation = null; return; }
      releaseLinks();
      picHost.replaceChildren(d.frame(k));
    }, 260);
  }
  if (d.frames > 1 && !ctx.still) requestAnimationFrame(play);
  return stage;
}

const oneLine = (s) => s.replace(/\s*\n\s*/g, ' ');

/** Labels of the levels no element uses: an answer nobody chose. */
function emptyLevels(f) {
  const labels = (f.attributes?.levels?.values || []).map(String);
  const used = new Set(f.values.filter((c) => !isNA(c)));
  return labels.filter((_, k) => !used.has(k + 1));
}

/** Number labels whose codes differ from them: as.numeric() would silently mislead. */
function codesBetrayLabels(f) {
  if (!factorLabelsAreNumbers(f)) return false;
  const labels = (f.attributes?.levels?.values || []).map(Number);
  return labels.some((x, k) => x !== k + 1);
}
