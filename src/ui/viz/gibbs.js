/**
 * How a topic model finds its topics (lecture 9, exercise 71, D209).
 *
 * A scene without code (D27), for students who meet Gibbs sampling for the first time.
 * Two modes on the same board, six sentences with every word coloured by its topic:
 * - `run`: the whole method. Topics start at random, one sweep goes word by word, the
 *   next ones at a time. It is a real run of the sampler with R's random numbers
 *   (`set.seed(seed)`, `runif()`), not a drawing: the seed is chosen so that the run ends
 *   in the lesson's table, the state topicmodels returned (scratchpad d209/search.R).
 * - `step`: one word of that table under a magnifying glass. The word is taken out, the
 *   sentence and the word's other uses are asked, the answers become chances on a strip
 *   from 0 to 1, and a random number falls on the strip.
 *
 * The chance of topic t for a word w of sentence d, w itself taken out:
 *   (words of d in t + alpha) x (uses of w in t + delta) / (words in t + V x delta).
 */

import { el, mount } from '../dom.js';
import { RSession } from '../../core/session.js';
import { columns } from './topics.js';
import { t } from '../../i18n/index.js';

export const GIBBS_MODES = ['run', 'step'];

const SLOW_MS = 1300; // the first words of the first sweep, slow enough to read
const WORD_MS = 420;
const SWEEP_MS = 750;
const STAGE_MS = 5000;
const SLOW_WORDS = 4;

/** The counts and the chances of both topics for word i, taken out of the table. */
export function gibbsStep(docs, words, z, i, { alpha, delta }) {
  const V = new Set(words).size;
  const count = (test) => [1, 2].map((k) => words.filter((_, j) => j !== i && z[j] === k && test(j)).length);
  const sentence = count((j) => docs[j] === docs[i]);
  const word = count((j) => words[j] === words[i]);
  const topic = count(() => true);
  const weight = [0, 1].map((k) => (sentence[k] + alpha) * (word[k] + delta) / (topic[k] + V * delta));
  const p = weight.map((x) => x / (weight[0] + weight[1]));
  return { sentence, word, topic, weight, p };
}

/** Everything the picture draws, read from the lesson's table through the engine. */
export function gibbsData(setup, p) {
  const s = new RSession({ trace: false });
  s.run(setup);
  const c = columns(s.run(p.words).value, p.words);
  const docs = c(p.doc).map(String);
  const words = c(p.word).map(String);
  const table = c(p.topic).map(Number);
  const n = words.length;
  const draw = (code) => s.run(code).value.values.map(Number);
  if (p.mode === 'step') {
    const i = p.row - 1;
    const step = gibbsStep(docs, words, table, i, p);
    const u = draw(`set.seed(${p.seed})\nrunif(1)`)[0];
    return { docs, words, table, i, u, ...step, next: u < step.p[0] ? 1 : 2 };
  }
  const u = draw(`set.seed(${p.seed})\nrunif(${n * (p.sweeps + 1)})`);
  const z = u.slice(0, n).map((x) => (x < 0.5 ? 1 : 2));
  const frames = [{ z: [...z], sweep: 0, i: null }];
  for (let sweep = 1; sweep <= p.sweeps; sweep++) {
    for (let i = 0; i < n; i++) {
      const was = z[i];
      z[i] = u[sweep * n + i] < gibbsStep(docs, words, z, i, p).p[0] ? 1 : 2;
      if (sweep === 1) frames.push({ z: [...z], sweep, i, was });
    }
    if (sweep > 1) frames.push({ z: [...z], sweep, i: null });
  }
  return { docs, words, table, frames, n };
}

/**
 * One sentence of the table above a task (D210): the words with their topics, the word of
 * the task taken out. The student counts here, so the counts themselves are not shown.
 * @param {Object} picture  {words, doc, word, topic, row}
 */
export function renderGibbsSentence(picture, setup) {
  const s = new RSession({ trace: false });
  s.run(setup);
  const c = columns(s.run(picture.words).value, picture.words);
  const docs = c(picture.doc).map(String);
  const words = c(picture.word).map(String);
  const topics = c(picture.topic).map(Number);
  const own = picture.row - 1;
  const doc = docs[own];
  const chip = (i) => el('span', { class: `tp-tok gb-tok ${i === own ? 'gb-out gb-now' : `tp-t${topics[i]}`}` },
    words[i], el('span.gb-mark', i === own ? '?' : String(topics[i])));
  return el('div.tp-stage.gb-sentence',
    el('div.tp-doc.gb-doc', el('span.tp-doc-name', t('tp.doc', { d: doc })),
      el('span.tp-doc-words', words.map((_, i) => i).filter((i) => docs[i] === doc).map(chip))),
    el('p.sv-hint', t('gb.task.hint', { w: words[own] })));
}

const comma = (x, digits = 2) => x.toFixed(digits).replace('.', ',');

/**
 * @param {Object} picture  {kind: 'gibbs', mode, words, doc, word, topic, alpha, delta, seed, sweeps | row}
 * @param {string} setup
 * @returns {{left: Node, stage: Node, play: Function, show: Function, destroy: Function}}
 */
export function renderGibbs(picture, setup) {
  const d = gibbsData(setup, picture);
  const run = picture.mode === 'run';

  // --- the board: every word exists once and only changes its colour ---
  const marks = d.words.map(() => el('span.gb-mark'));
  const toks = d.words.map((w, i) => el('span.tp-tok.gb-tok', w, marks[i]));
  const rows = [...new Set(d.docs)].map((doc) => ({
    doc,
    node: el('div.tp-doc.gb-doc', el('span.tp-doc-name', t('tp.doc', { d: doc })),
      el('span.tp-doc-words', toks.filter((_, i) => d.docs[i] === doc))),
  }));
  const paint = (i, topic) => {
    toks[i].classList.toggle('tp-t1', topic === 1);
    toks[i].classList.toggle('tp-t2', topic === 2);
    toks[i].classList.toggle('gb-out', topic == null);
    marks[i].textContent = topic == null ? '?' : String(topic);
  };
  const extra = el('div.gb-extra');
  const caption = el('div.st-caption', { 'aria-live': 'polite' });
  const stage = el('div.st.tp-stage.gb-stage',
    el('div.st-pic', el('div.tp-docs', rows.map((r) => r.node)), extra), caption);
  const left = el('div.sv.gb-side');
  // On a phone the stage moves here, next to the buttons (app.js, placeStage).
  const slot = el('div.lv-slot');

  const total = run ? d.frames.length : 5;
  const stops = run
    ? [[0, t('gb.run.start')], [d.n, t('gb.run.one')], [total - 1, t('gb.run.all', { s: picture.sweeps })]]
    : [[0, t('gb.step.out')], [1, t('gb.step.sentence')], [2, t('gb.step.word')], [3, t('gb.step.chance')], [4, t('gb.step.draw')]];
  let at = 0;
  let timer = null;
  const stop = () => { if (timer) { clearTimeout(timer); timer = null; } };

  function drawRun() {
    const f = d.frames[at];
    f.z.forEach((topic, i) => paint(i, topic));
    toks.forEach((node, i) => node.classList.toggle('gb-now', i === f.i));
    const inTopic = (docs, k) => f.z.filter((topic, i) => docs.includes(Number(d.docs[i])) && topic === k).length;
    const [a, b] = picture.groups;
    const facts = {
      s: f.sweep, n: d.n, a: inTopic(a, 2), an: d.docs.filter((x) => a.includes(Number(x))).length,
      b: inTopic(b, 1), bn: d.docs.filter((x) => b.includes(Number(x))).length,
    };
    if (f.i != null) {
      const word = { j: f.i + 1, n: d.n, w: d.words[f.i], from: f.was, to: f.z[f.i] };
      caption.textContent = f.was === f.z[f.i] ? t('gb.cap.stays', word) : t('gb.cap.moves', word);
    } else if (at === 0) caption.textContent = t('gb.cap.start', facts);
    else if (at === total - 1) caption.textContent = t('gb.cap.end', facts);
    else caption.textContent = t('gb.cap.sweep', facts);
  }

  function drawStep() {
    const w = d.words[d.i];
    const doc = d.docs[d.i];
    d.table.forEach((topic, i) => paint(i, i === d.i ? (at === 4 ? d.next : null) : topic));
    toks.forEach((node, i) => {
      node.classList.toggle('gb-now', i === d.i);
      node.classList.toggle('gb-lit', at === 2 && i !== d.i && d.words[i] === w);
    });
    rows.forEach((r) => r.node.classList.toggle('gb-dim', at <= 1 && r.doc !== doc));
    const answer = (question, cell) => el('div.gb-row', el('span.gb-q', question),
      [0, 1].map((k) => el('span', { class: `gb-a tp-t${k + 1}` }, cell(k))));
    const parts = [];
    if (at >= 1) {
      parts.push(el('div.gb-row.gb-head', el('span.gb-q', ''),
        [1, 2].map((j) => el('span', { class: `gb-a tp-t${j}` }, t('tp.topic', { j })))));
      parts.push(answer(t('gb.q.sentence', { d: doc }), (k) => String(d.sentence[k])));
    }
    if (at >= 2) parts.push(answer(t('gb.q.word', { w }), (k) => t('gb.of', { x: d.word[k], n: d.topic[k] })));
    if (at >= 3) {
      parts.push(answer(t('gb.q.chance'), (k) => comma(d.p[k])));
      parts.push(el('div.gb-strip',
        at === 4 ? el('span.gb-pin', { style: `left:${100 * d.u}%` }, el('span.gb-pin-text', comma(d.u, 3)), '▼') : null,
        el('div.tp-bar.gb-bar', d.p.map((x, k) => el('span', { class: `tp-seg tp-t${k + 1}`, style: `width:${100 * x}%` },
          x > 0.12 ? t('tp.topic', { j: k + 1 }) : ''))),
        el('div.gb-scale', el('span', '0'),
          el('span.gb-cut', { style: `left:${100 * d.p[0]}%` }, d.p[0] > 0.08 ? comma(d.p[0]) : ''), el('span', '1'))));
    }
    mount(extra, ...parts);
    const [s1, s2] = d.sentence;
    const [w1, w2] = d.word;
    caption.textContent = [
      () => t('gb.cap.out', { w }),
      () => (s1 === s2 ? t('gb.cap.sentenceEven', { x: s1 }) : t('gb.cap.sentence', { s1, s2, d: doc })),
      () => (w1 + w2 === 0 ? t('gb.cap.wordEven', { w, n1: d.topic[0], n2: d.topic[1] }) : t('gb.cap.word', { w, w1, w2, n1: d.topic[0], n2: d.topic[1] })),
      () => t('gb.cap.chance', { p1: comma(d.p[0]), p2: comma(d.p[1]) }),
      () => t('gb.cap.draw', { u: comma(d.u, 3), k: d.next, w }),
    ][at]();
  }

  function drawSide() {
    // The button of the last stop already passed is the one that is on.
    const on = stops.reduce((best, [k], j) => (at >= k ? j : best), 0);
    mount(left,
      el('div.sv-card',
        el('div.sv-kicker', t(run ? 'gb.kicker.run' : 'gb.kicker.step', run ? {} : { w: d.words[d.i], d: d.docs[d.i] })),
        el('div.ba-steps', stops.map(([k, label], j) => el('button', {
          type: 'button',
          class: ['ba-step', j === on ? 'sv-on' : ''].filter(Boolean).join(' '),
          'aria-pressed': j === on ? 'true' : 'false',
          onClick: () => { stop(); show(k); },
        }, label)),
        el('button.ba-replay', { type: 'button', title: t('ba.replay'), 'aria-label': t('ba.replay'), onClick: () => animate() }, '▶'))),
      el('p.sv-hint', t(run ? 'gb.hint.run' : 'gb.hint.step')),
      slot);
  }

  function show(k) {
    at = Math.max(0, Math.min(k, total - 1));
    if (run) drawRun(); else drawStep();
    drawSide();
  }

  const wait = () => {
    if (!run) return STAGE_MS;
    if (at <= SLOW_WORDS) return SLOW_MS;
    return at < d.n ? WORD_MS : SWEEP_MS;
  };
  function animate() {
    stop();
    show(0);
    const next = () => {
      if (at >= total - 1) { timer = null; return; }
      show(at + 1);
      timer = setTimeout(next, wait());
    };
    timer = setTimeout(next, run ? 2 * SLOW_MS : STAGE_MS);
  }

  /** The run plays by itself once; the step waits for clicks, its captions need reading. */
  function play() {
    if (!run) return;
    if (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    animate();
  }

  show(0);
  return { left, stage, show: (k) => { stop(); show(k); }, play, destroy: stop, playing: () => timer != null, total, stops: stops.map(([k]) => k) };
}
