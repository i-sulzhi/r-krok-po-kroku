/**
 * quanteda: collocations of a word "out of the box" (lecture 7, exercise 56, D182).
 *
 * In RStudio the recipe of the exercise runs on the 133 speeches of the lab:
 *
 *   tokeny <- tokens(mowy$tekst, remove_punct = TRUE, split_hyphens = TRUE) |>
 *     tokens_tolower()
 *   w_oknie <- tokens_keep(tokeny, "krs", window = 5) |> tokens_remove("krs")
 *   poza <- tokens_remove(tokeny, "krs", window = 5)
 *   macierz <- rbind(dfm(w_oknie), dfm(poza))
 *   wynik <- textstat_keyness(macierz, target = seq_len(ndoc(w_oknie)), measure = "lr")
 *
 * The trainer has neither the transcript (it is not published) nor quanteda. Each step here
 * returns an object that only remembers its settings (`.qtd`); `textstat_keyness()` checks
 * that the recipe is the one above and answers with the real output stored in
 * quanteda-data.js for the window, split_hyphens and measure chosen. Anything else says
 * plainly that it runs in RStudio. The objects print the first line quanteda prints.
 */

import { NA, isNull, mkCharacter, mkDouble, mkInteger, mkList } from '../rvalue.js';
import { coerceVector, RError } from '../coerce.js';
import { arg, namedArg, asFlag, asNum, asStr } from './base.js';
import { makeDataFrame } from './structures.js';
import { KEYNESS } from './quanteda-data.js';

const DOCS = 133;
/** The stand-in for the speeches: the lesson's `mowy$tekst` holds these labels. */
const LABELS = Array.from({ length: DOCS }, (_, i) => `mowa ${i + 1}`);

const mkQ = (cls, qtd) => Object.freeze({
  ...mkList([], { class: mkCharacter(cls) }),
  qtd: Object.freeze(qtd),
});
const q = (v) => (v && v.qtd) || null;

export function registerQuanteda(reg) {
  reg('tokens', ({ args, node }) => {
    const x = arg(args, 0, 'x');
    const texts = x == null || isNull(x) ? [] : coerceVector(x, 'character', { trace: null }).values.map(String);
    if (texts.length !== DOCS || texts.some((s, i) => s !== LABELS[i])) throw new RError('err.qtdCorpus', node, {});
    return mkQ(['tokens'], {
      kind: 'tokens',
      docs: DOCS,
      punct: asFlag(namedArg(args, 'remove_punct'), false),
      split: asFlag(namedArg(args, 'split_hyphens'), false),
      lower: false,
      sel: null,
    });
  });

  const needTokens = (v, node) => {
    const t = q(v);
    if (!t || t.kind !== 'tokens') throw new RError('err.qtdPipeline', node, {});
    return t;
  };

  reg('tokens_tolower', ({ args, node }) => {
    const t = needTokens(arg(args, 0, 'x'), node);
    return mkQ(['tokens'], { ...t, lower: true });
  });

  reg('tokens_keep', ({ args, node }) => {
    const t = needTokens(arg(args, 0, 'x'), node);
    const pattern = asStr(arg(args, 1, 'pattern'), '');
    const window = asNum(namedArg(args, 'window'), 0);
    if (t.sel || pattern !== 'krs' || !(window > 0)) throw new RError('err.qtdPipeline', node, {});
    return mkQ(['tokens'], { ...t, sel: { side: 'in', window, center: true } });
  });

  reg('tokens_remove', ({ args, node }) => {
    const t = needTokens(arg(args, 0, 'x'), node);
    const pattern = asStr(arg(args, 1, 'pattern'), '');
    const window = asNum(namedArg(args, 'window'), 0);
    if (pattern !== 'krs') throw new RError('err.qtdPipeline', node, {});
    // In the windows, removing the word itself leaves its neighbours only.
    if (t.sel && t.sel.side === 'in' && t.sel.center && !window) {
      return mkQ(['tokens'], { ...t, sel: { ...t.sel, center: false } });
    }
    if (!t.sel && window > 0) return mkQ(['tokens'], { ...t, sel: { side: 'out', window } });
    throw new RError('err.qtdPipeline', node, {});
  });

  reg('dfm', ({ args, node }) => {
    const t = needTokens(arg(args, 0, 'x'), node);
    return mkQ(['dfm'], { kind: 'dfm', docs: t.docs, parts: [t] });
  });

  reg('rbind', ({ args, node }) => {
    const parts = args.map((a) => q(a.value));
    if (!parts.length || parts.some((p) => !p || p.kind !== 'dfm')) throw new RError('err.rbindQtd', node, {});
    return mkQ(['dfm'], { kind: 'dfm', docs: parts.reduce((s, p) => s + p.docs, 0), parts: parts.flatMap((p) => p.parts) });
  });

  reg('ndoc', ({ args, node }) => {
    const t = q(arg(args, 0, 'x'));
    if (!t) throw new RError('err.qtdPipeline', node, {});
    return mkInteger([t.docs]);
  });

  reg('textstat_keyness', ({ args, node }) => {
    const m = q(arg(args, 0, 'x'));
    if (!m || m.kind !== 'dfm' || m.parts.length !== 2) throw new RError('err.qtdPipeline', node, {});
    const [a, b] = m.parts;
    const recipe = a.sel?.side === 'in' && !a.sel.center && b.sel?.side === 'out'
      && a.sel.window === b.sel.window && a.split === b.split && a.lower && b.lower && a.punct && b.punct;
    if (!recipe) throw new RError('err.qtdPipeline', node, {});
    const target = arg(args, 1, 'target');
    const tv = target == null || isNull(target) ? [] : coerceVector(target, 'double', { trace: null }).values;
    if (tv.length !== DOCS || tv.some((v, i) => v !== i + 1)) throw new RError('err.qtdTarget', node, {});
    const measure = asStr(namedArg(args, 'measure'), 'chi2');
    const hit = KEYNESS[`${a.split ? 'T' : 'F'}|${a.sel.window}|${measure}`];
    if (!hit) throw new RError('err.qtdVariant', node, {});
    const num = (xs) => mkDouble(xs.map((x) => (x === null ? NA : x)));
    return makeDataFrame(
      [mkCharacter(hit.feature), num(hit.score), num(hit.p), mkDouble(hit.n_target), mkDouble(hit.n_reference)],
      ['feature', hit.col, 'p', 'n_target', 'n_reference'],
      { node },
    );
  });
}

export const isQuanteda = (v) => Boolean(v && v.qtd);
export const QUANTEDA_LABELS = LABELS;
