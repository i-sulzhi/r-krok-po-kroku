/**
 * Observed against expected for each neighbour of a word, drawn as bars (D158).
 *
 * A scene without code (D27), the sequel of the window picture (D157): exercise 55 wrote
 * E11 and the ratio into the table with assignments, and the stage explained the
 * assignment ("a part of the object changes") instead of the comparison. Each neighbour
 * is a row with two bars on one scale, O11 solid and E11 hollow:
 *
 *   expected   rows by O11; the most frequent neighbour has both bars almost equal
 *   ratio      the rows fly into the order of O11 / E11, the ratio written beside
 *   top        the winner lit, with how few cases its ratio rests on
 *   threshold  a line at the minimum O11; rows below it dimmed, the new winner lit
 *
 * Everything is read from the lesson's table and its N and C1 through the engine.
 */

import { el } from '../dom.js';
import { RSession } from '../../core/session.js';
import { getNames } from '../../core/rvalue.js';
import { t } from '../../i18n/index.js';

export const RATIO_STEPS = ['expected', 'ratio', 'top', 'threshold'];

const one = (x) => String(Math.round(x * 10) / 10);

/**
 * @param {string} setup
 * @param {{table: string, min?: number}} p
 */
export function ratioData(setup, p) {
  const s = new RSession({ trace: false });
  s.run(setup);
  const df = s.run(p.table).value;
  const names = (getNames(df)?.values || []).map(String);
  const col = (name) => {
    const at = names.indexOf(name);
    if (at < 0) throw new Error(`the ratio picture needs column ${name} in ${p.table}`);
    return df.values[at].values;
  };
  const n = Number(s.run('N').value.values[0]);
  const c1 = Number(s.run('C1').value.values[0]);
  const words = col('slowo').map(String);
  const o11 = col('O11').map(Number);
  const r1 = col('R1').map(Number);
  const rows = words.map((w, i) => {
    const e11 = (r1[i] * c1) / n;
    return { word: w, o11: o11[i], r1: r1[i], e11, ratio: o11[i] / e11 };
  });
  const min = p.min ?? 10;
  const byO = [...rows].sort((a, b) => b.o11 - a.o11);
  const byRatio = [...rows].sort((a, b) => b.ratio - a.ratio);
  const kept = byRatio.filter((r) => r.o11 >= min);
  return { rows, n, c1, min, byO, byRatio, top: byRatio[0], frequent: byO[0], kept, winner: kept[0] || null };
}

/**
 * @param {Object} picture  {kind: 'ratio', step, table, min}
 * @param {string} setup
 * @returns {{left: Node, stage: Node, play: Function}}
 */
export function renderRatio(picture, setup) {
  const d = ratioData(setup, picture);
  const step = picture.step;
  const at = RATIO_STEPS.indexOf(step);
  const order = at === 0 ? d.byO : d.byRatio;
  const scale = Math.max(...d.rows.map((r) => Math.max(r.o11, r.e11)));
  const pct = (x) => `${(100 * x) / scale}%`;

  const rowOf = (r) => {
    const lit = (step === 'top' && r === d.top) || (step === 'threshold' && r === d.winner)
      || (step === 'expected' && r === d.frequent);
    const dim = step === 'threshold' && r.o11 < d.min;
    return el('div', { class: ['rt-row', lit ? 'rt-lit' : '', dim ? 'rt-dim' : ''].filter(Boolean).join(' '), dataset: { word: r.word } },
      el('span.rt-word', r.word),
      el('div.rt-bars',
        el('div.rt-bar.rt-o', { style: { width: pct(r.o11) } }),
        el('div.rt-bar.rt-e', { style: { width: pct(r.e11) } }),
        step === 'threshold' ? el('div.rt-cut', { style: { left: pct(d.min) } }) : null),
      el('span.rt-num', `${r.o11} / ${one(r.e11)}`),
      at >= 1 ? el('span.rt-ratio', `× ${one(r.ratio)}`) : null);
  };
  const rows = order.map(rowOf);
  const legend = el('div.rt-legend',
    el('span', el('i.rt-key.rt-o'), 'O11'),
    el('span', el('i.rt-key.rt-e'), t('rt.expected')),
    at >= 1 ? el('span', `× = O11 / E11`) : null,
    step === 'threshold' ? el('span', el('i.rt-key.rt-cutkey'), `O11 = ${d.min}`) : null);
  const pic = el('div', legend, el('div.rt-list', rows));

  const caption = {
    expected: () => t('rt.cap.expected', { word: d.frequent.word, o: d.frequent.o11, e: one(d.frequent.e11) }),
    ratio: () => t('rt.cap.ratio', { first: d.top.word, r: one(d.top.ratio), freq: d.frequent.word, rf: one(d.frequent.ratio) }),
    top: () => t('rt.cap.top', { first: d.top.word, o: d.top.o11, r1: d.top.r1 }),
    threshold: () => (d.winner
      ? t('rt.cap.threshold', { min: d.min, k: d.kept.length, win: d.winner.word, r: one(d.winner.ratio) })
      : t('rt.cap.thresholdNone', { min: d.min })),
  }[step]();

  const stage = el('div.st.rt-stage', el('div.st-pic', pic), el('div.st-caption', caption));

  /** The ratio step: rows fly from the order by O11 into the order by the ratio (FLIP). */
  function play() {
    if (step !== 'ratio' || typeof requestAnimationFrame !== 'function') return;
    if (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    requestAnimationFrame(() => {
      const list = stage.querySelector('.rt-list');
      if (!list || !list.getBoundingClientRect) return;
      const top = (node) => node.getBoundingClientRect().top;
      const after = new Map(rows.map((r) => [r.dataset.word, top(r)]));
      // Lay the same rows out in the old order to measure where each came from.
      d.byO.forEach((r) => list.appendChild(rows.find((x) => x.dataset.word === r.word)));
      const before = new Map(rows.map((r) => [r.dataset.word, top(r)]));
      d.byRatio.forEach((r) => list.appendChild(rows.find((x) => x.dataset.word === r.word)));
      rows.forEach((r) => {
        r.style.transition = 'none';
        r.style.transform = `translateY(${before.get(r.dataset.word) - after.get(r.dataset.word)}px)`;
      });
      requestAnimationFrame(() => rows.forEach((r) => {
        r.style.transition = 'transform .8s ease';
        r.style.transform = '';
      }));
    });
  }

  return { left: el('div.rt'), stage, play };
}
