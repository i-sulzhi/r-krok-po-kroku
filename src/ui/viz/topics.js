/**
 * What a topic model is, before any code (lecture 9, exercise 65, D179).
 *
 * A scene without code (D27), like the lexicon picture (D160). Six real sentences, one
 * word per row, and the topic LDA gave every word in RStudio (topicmodels, k = 2). Steps:
 * - `docs`: the sentences as the model gets them, words only, no debate;
 * - `words`: every word coloured by its topic;
 * - `topics`: the words of each topic, most frequent first (what beta ranks);
 * - `mix`: each sentence as a bar, its share of each topic (gamma);
 * - `terms`: the terms of the lecture, a card each.
 *
 * Everything is read from the lesson's table through the engine. The shares are
 * (words of the sentence in the topic + alpha) / (words of the sentence + k * alpha),
 * which is how topicmodels' Gibbs sampler reports gamma; with alpha = 1 they equal the
 * values of `tidy(m, matrix = "gamma")` in R (scratchpad toy3.R).
 */

import { el } from '../dom.js';
import { RSession } from '../../core/session.js';
import { getNames } from '../../core/rvalue.js';
import { markup } from '../markup.js';
import { t } from '../../i18n/index.js';

export const TOPIC_STEPS = ['docs', 'words', 'topics', 'mix', 'terms'];

/** A data frame's columns as plain arrays, by name. */
export function columns(df, what) {
  const names = (getNames(df)?.values || []).map(String);
  return (name) => {
    const at = names.indexOf(name);
    if (at < 0) throw new Error(`the topics picture needs column ${name} in ${what}`);
    return df.values[at].values;
  };
}

/**
 * @param {string} setup
 * @param {{words: string, doc: string, word: string, topic: string, alpha?: number}} p
 */
export function topicsData(setup, p) {
  const s = new RSession({ trace: false });
  s.run(setup);
  const c = columns(s.run(p.words).value, p.words);
  const docs = c(p.doc).map(String);
  const words = c(p.word).map(String);
  const topics = c(p.topic).map(Number);
  const k = Math.max(...topics);
  const alpha = p.alpha ?? 1;
  const order = [...new Set(docs)];
  const sentences = order.map((d) => {
    const items = words.map((w, i) => ({ w, topic: topics[i], doc: docs[i] })).filter((x) => x.doc === d);
    const counts = Array.from({ length: k }, (_, j) => items.filter((x) => x.topic === j + 1).length);
    const gamma = counts.map((n) => (n + alpha) / (items.length + k * alpha));
    return { doc: d, items, counts, gamma };
  });
  const lists = Array.from({ length: k }, (_, j) => {
    const tally = new Map();
    words.forEach((w, i) => { if (topics[i] === j + 1) tally.set(w, (tally.get(w) || 0) + 1); });
    return [...tally.entries()].map(([w, n]) => ({ w, n })).sort((a, b) => b.n - a.n || a.w.localeCompare(b.w, 'pl'));
  });
  return { sentences, lists, k, n: words.length, v: new Set(words).size };
}

const pct = (x) => `${Math.round(100 * x)}%`;

/**
 * @param {Object} picture  {kind: 'topics', step, words, doc, word, topic, alpha, terms}
 * @param {string} setup
 * @returns {{left: Node, stage: Node, play: Function}}
 */
export function renderTopics(picture, setup) {
  const d = topicsData(setup, picture);
  const coloured = picture.step !== 'docs';
  const chip = (x) => el('span', { class: `tp-tok${coloured ? ` tp-t${x.topic}` : ''}`, dataset: { topic: String(x.topic) } }, x.w);
  let pic;
  let caption;
  if (picture.step === 'docs' || picture.step === 'words') {
    // Which colour is which topic: the words carry no number here.
    const legend = coloured ? el('div.tp-doc-words.tp-legend', d.lists.map((_, j) => el('span', { class: `tp-key tp-t${j + 1}` }, t('tp.topic', { j: j + 1 })))) : null;
    pic = el('div.tp-docs', legend, d.sentences.map((s) => el('div.tp-doc',
      el('span.tp-doc-name', t('tp.doc', { d: s.doc })),
      el('span.tp-doc-words', s.items.map(chip)))));
    caption = picture.step === 'docs'
      ? t('tp.cap.docs', { docs: d.sentences.length, n: d.n, v: d.v })
      : t('tp.cap.words', { k: d.k, n1: d.sentences.reduce((a, s) => a + s.counts[0], 0), n: d.n });
  } else if (picture.step === 'topics') {
    pic = el('div.tp-lists', d.lists.map((list, j) => el('div.tp-list',
      el('div', { class: `tp-list-head tp-t${j + 1}` }, t('tp.topic', { j: j + 1 })),
      el('div.tp-list-body', list.map((x) => el('span', { class: `tp-tok tp-t${j + 1}` },
        x.w, x.n > 1 ? el('span.tp-n', `×${x.n}`) : null))))));
    const top = d.lists.map((l) => l[0]);
    caption = t('tp.cap.topics', { w1: top[0].w, n1: top[0].n, w2: top[1].w, n2: top[1].n });
  } else if (picture.step === 'mix') {
    pic = el('div.tp-mix', el('div.tp-doc-words.tp-legend', d.lists.map((_, j) => el('span', { class: `tp-key tp-t${j + 1}` }, t('tp.topic', { j: j + 1 })))), d.sentences.map((s) => el('div.tp-mix-row',
      el('span.tp-doc-name', t('tp.doc', { d: s.doc })),
      el('span.tp-bar', s.gamma.map((g, j) => el('span', { class: `tp-seg tp-t${j + 1}`, style: `width:${100 * g}%` }, pct(g)))))));
    const first = d.sentences[0];
    caption = t('tp.cap.mix', { d: first.doc, g1: pct(first.gamma[0]), g2: pct(first.gamma[1]) });
  } else {
    pic = el('div.ml-terms', (picture.terms || []).map((term) => el('div.ml-term',
      el('div.ml-term-name', { html: markup(term.name) }),
      el('div.ml-term-say', { html: markup(term.say) }))));
    caption = t('tp.cap.terms');
  }
  const stage = el('div.st.tp-stage', el('div.st-pic', pic), el('div.st-caption', caption));
  return { left: el('div.tp'), stage, play() {} };
}
