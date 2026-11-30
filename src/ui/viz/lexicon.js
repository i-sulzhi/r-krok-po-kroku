/**
 * A sentiment lexicon as a join, drawn (D160).
 *
 * A scene without code (D27), like the window picture (D157): the words of a sentence are
 * chips, each with the lemma it is looked up by. In the `join` step they fly from the
 * sentence into two bins: the words the lexicon knows, each with its score, and the words
 * it does not, which get NA. The share that falls through is the point of exercise 56:
 * `inner_join()` drops those words without a word.
 *
 * Everything is read from the lesson's two tables through the engine.
 */

import { el } from '../dom.js';
import { RSession } from '../../core/session.js';
import { getNames } from '../../core/rvalue.js';
import { t } from '../../i18n/index.js';

export const LEXICON_STEPS = ['join'];

/** A data frame's columns as plain arrays, by name. */
function columns(df, what) {
  const names = (getNames(df)?.values || []).map(String);
  return (name) => {
    const at = names.indexOf(name);
    if (at < 0) throw new Error(`the lexicon picture needs column ${name} in ${what}`);
    return df.values[at].values;
  };
}

/**
 * @param {string} setup
 * @param {{words: string, lexicon: string, by: string, score: string, form?: string}} p
 */
export function lexiconData(setup, p) {
  const s = new RSession({ trace: false });
  s.run(setup);
  const w = columns(s.run(p.words).value, p.words);
  const l = columns(s.run(p.lexicon).value, p.lexicon);
  const keys = w(p.by).map(String);
  const forms = p.form ? w(p.form).map(String) : keys;
  const score = new Map(l(p.by).map((k, i) => [String(k), Number(l(p.score)[i])]));
  const items = keys.map((k, i) => ({ form: forms[i], key: k, score: score.has(k) ? score.get(k) : null }));
  const known = items.filter((x) => x.score !== null);
  return { items, known, n: items.length, k: known.length, total: known.reduce((a, x) => a + x.score, 0) };
}

/**
 * @param {Object} picture  {kind: 'lexicon', step, words, lexicon, by, score, form}
 * @param {string} setup
 * @returns {{left: Node, stage: Node, play: Function}}
 */
export function renderLexicon(picture, setup) {
  const d = lexiconData(setup, picture);
  const sign = (x) => (x > 0 ? `+${x}` : String(x));
  const chips = d.items.map((x) => el('span', {
    class: `lx-tok${x.score === null ? ' lx-none' : x.score > 0 ? ' lx-plus' : ' lx-minus'}`,
  },
  el('span.lx-form', x.form),
  x.key !== x.form ? el('span.lx-key', x.key) : null,
  el('span.lx-score', x.score === null ? 'NA' : sign(x.score))));

  const bin = (title, list) => el('div.lx-bin',
    el('div.lx-bin-head', title),
    el('div.lx-bin-body', list));
  const pic = el('div.lx-bins',
    bin(t('lx.known', { k: d.k }), d.items.map((x, i) => (x.score !== null ? chips[i] : null))),
    bin(t('lx.unknown', { m: d.n - d.k }), d.items.map((x, i) => (x.score === null ? chips[i] : null))));
  const caption = t('lx.cap.join', { k: d.k, n: d.n, m: d.n - d.k });
  const stage = el('div.st.lx-stage', el('div.st-pic', pic), el('div.st-caption', caption));

  /** The chips fly from the sentence, in its order, into the two bins (FLIP). */
  function play() {
    if (typeof requestAnimationFrame !== 'function') return;
    if (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    requestAnimationFrame(() => {
      const host = stage.querySelector('.st-pic');
      if (!host || !host.getBoundingClientRect) return;
      const ghost = el('div.lx-line.lx-ghost', d.items.map((x) => el('span.lx-tok',
        el('span.lx-form', x.form), x.key !== x.form ? el('span.lx-key', x.key) : null, el('span.lx-score', '?'))));
      host.prepend(ghost);
      const from = [...ghost.children].map((n) => n.getBoundingClientRect());
      ghost.remove();
      chips.forEach((c, i) => {
        const to = c.getBoundingClientRect();
        c.style.transition = 'none';
        c.style.transform = `translate(${from[i].left - to.left}px, ${from[i].top - to.top}px)`;
      });
      requestAnimationFrame(() => chips.forEach((c, i) => {
        c.style.transition = `transform .7s ease ${i * 50}ms`;
        c.style.transform = '';
      }));
    });
  }

  return { left: el('div.lx'), stage, play };
}
