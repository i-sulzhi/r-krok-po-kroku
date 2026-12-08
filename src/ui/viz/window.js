/**
 * Words in a window and the 2x2 table of a collocation, drawn as a diagram (D157).
 *
 * A scene without code (D27), like the machine-learning picture (D115): exercise 54
 * used to build the 2x2 table out of four sums in a data.frame, and its stage then
 * explained c() and data.frame() instead of the table. Here every word is a chip:
 *
 *   examples real collocations of the transcript as chip pairs, before any counting
 *   windows  the words in order, each window around the centre word in its colour
 *            (the first green, the second blue, a word in both carries both)
 *   cells    the same chips fly into four cells: the word asked about or another,
 *            in a window or outside
 *   o11      the cell "word in a window" lit and named
 *   margins  R1, C1 and N written on the margins of the table
 *   e11      R1 * C1 / N next to O11
 *
 * Everything is read from the lesson's own table through the engine (the words, the
 * window flags), so the picture and the R code of the next scene cannot disagree.
 */

import { el } from '../dom.js';
import { RSession } from '../../core/session.js';
import { getNames } from '../../core/rvalue.js';
import { t } from '../../i18n/index.js';

export const WINDOW_STEPS = ['examples', 'windows', 'cells', 'o11', 'margins', 'e11'];

const round1 = (x) => String(Math.round(x * 10) / 10);

/**
 * The words, their window colours and the four cells, from the setup.
 * @param {string} setup
 * @param {{table: string, words: string, flag: string, center: string, word: string, span?: number}} p
 */
export function windowData(setup, p) {
  const s = new RSession({ trace: false });
  s.run(setup);
  const df = s.run(p.table).value;
  const names = (getNames(df)?.values || []).map(String);
  const col = (name) => {
    const at = names.indexOf(name);
    if (at < 0) throw new Error(`the window picture needs column ${name} in ${p.table}`);
    return df.values[at].values;
  };
  const words = col(p.words).map(String);
  const flags = col(p.flag).map((x) => x === true);
  const span = p.span ?? 2;
  const cores = words.map((w, i) => (w === p.center ? i : -1)).filter((i) => i >= 0);
  if (!cores.length) throw new Error(`the window picture's centre ${p.center} is not in ${p.words}`);
  // Windows alternate green and blue, so neighbouring windows are told apart.
  const tag = (k) => (k % 2 === 0 ? 'a' : 'b');
  const items = words.map((w, i) => {
    const core = cores.indexOf(i);
    const wins = flags[i] ? [...new Set(cores.map((c, k) => (Math.abs(c - i) <= span ? tag(k) : null)).filter(Boolean))] : [];
    return {
      text: w,
      ring: core >= 0 ? `core-${tag(core)}` : wins.join(''),
      isWord: w === p.word,
      inWindow: flags[i],
      cell: `${w === p.word ? 1 : 2}${flags[i] ? 1 : 2}`,
    };
  });
  const count = (f) => items.filter(f).length;
  const o11 = count((x) => x.isWord && x.inWindow);
  const r1 = count((x) => x.isWord);
  const c1 = count((x) => x.inWindow);
  const n = items.length;
  const both = items.find((x) => x.ring === 'ab')?.text || null;
  return { items, o11, r1, c1, n, e11: (r1 * c1) / n, both, word: p.word, center: p.center };
}

/**
 * @param {Object} picture  {kind: 'window', step, table, words, flag, center, word, span}
 * @param {string} setup
 * @returns {{left: Node, stage: Node, play: Function}}
 */
export function renderWindow(picture, setup) {
  const d = windowData(setup, picture);
  const step = picture.step;
  // 'examples' comes before the counting; the other steps keep their old positions.
  const at = WINDOW_STEPS.indexOf(step) - 1;
  // Window colours only while the windows explain where a chip goes; after that the
  // column says it, and the colours would be noise.
  const ringed = at <= 1;

  // The centre word keeps a dark frame on every step: in the table it lies "outside
  // the window", and without the frame that read as a contradiction.
  const isCore = (x) => x.ring.startsWith('core');
  const chip = (x) => el('span', {
    class: ['wn-tok', ringed && x.ring ? `wn-${x.ring}` : '', !ringed && isCore(x) ? 'wn-core' : '',
      at >= 1 && x.isWord ? 'wn-word' : ''].filter(Boolean).join(' '),
  }, x.text);

  const chips = d.items.map(chip);
  let pic;
  let caption;
  if (step === 'examples') {
    // Each collocation is a pair of chips held together, with how often it occurs.
    pic = el('div.wn-line', (picture.examples || []).map((x) => el('span.wn-pair',
      x.text.split(' ').map((w) => el('span.wn-tok.wn-a', w)), el('span.wn-times', `×${x.n}`))));
    caption = t('wn.cap.examples');
  } else if (step === 'windows') {
    pic = el('div.wn-line', chips);
    caption = d.both
      ? t('wn.cap.windowsBoth', { center: d.center, both: d.both })
      : t('wn.cap.windows', { center: d.center, c1: d.c1, n: d.n });
  } else {
    // O11 is one cell; on the margins step row 1 (R1) is tinted and column 1 (C1)
    // framed, so the two sums are told apart where they cross.
    const margins = step === 'margins';
    const cls = (key) => ['wn-cell',
      (step === 'o11' || step === 'e11') && key === '11' ? 'wn-hi' : '',
      margins && key[0] === '1' ? 'wn-hi-row' : '',
      margins && key[1] === '1' ? 'wn-hi-col' : ''].filter(Boolean).join(' ');
    const cell = (key) => el('div', { class: cls(key), dataset: { cell: key } },
      key === '11' && at >= 2 ? el('span.wn-badge', `O11 = ${d.o11}`) : null,
      d.items.map((x, i) => (x.cell === key ? chips[i] : null)));
    const margin = (text, kind = '') => el('div', { class: `wn-margin${margins && kind ? ` wn-m-${kind}` : ''}` }, at >= 3 ? text : '');
    pic = el('div.wn-grid',
      el('div.wn-head', ''), el('div.wn-head', t('wn.inWindow', { center: d.center })), el('div.wn-head', t('wn.outside')), el('div.wn-head', ''),
      el('div.wn-row', `„${d.word}”`), cell('11'), cell('12'), margin(`R1 = ${d.r1}`, 'row'),
      el('div.wn-row', t('wn.other')), cell('21'), cell('22'), margin(''),
      el('div.wn-head', ''), margin(`C1 = ${d.c1}`, 'col'), margin(''), margin(`N = ${d.n}`));
    if (step === 'e11') {
      pic = el('div', pic, el('div.wn-formula',
        el('span', `E11 = R1 · C1 / N = ${d.r1} · ${d.c1} / ${d.n} = `, el('b', round1(d.e11))),
        el('span', 'O11 = ', el('b', String(d.o11)))));
    }
    const vals = { word: d.word, center: d.center, n: d.n, o11: d.o11, r1: d.r1, c1: d.c1, e11: round1(d.e11) };
    caption = t(`wn.cap.${step}`, vals);
  }

  const stage = el('div.st.wn-stage', el('div.st-pic', pic), el('div.st-caption', caption));

  /**
   * The cells step: the chips fly from the line of the previous scene into the cells.
   * A hidden copy of the line is laid out to measure where each chip came from (FLIP).
   */
  function play() {
    if (step !== 'cells' || typeof requestAnimationFrame !== 'function') return;
    if (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    requestAnimationFrame(() => {
      const host = stage.querySelector('.st-pic');
      if (!host || !host.getBoundingClientRect) return;
      const ghost = el('div.wn-line.wn-ghost', d.items.map((x) => el('span', { class: `wn-tok wn-${x.ring || 'none'}` }, x.text)));
      host.prepend(ghost);
      const from = [...ghost.children].map((n) => n.getBoundingClientRect());
      ghost.remove();
      chips.forEach((c, i) => {
        const to = c.getBoundingClientRect();
        c.style.transition = 'none';
        c.style.transform = `translate(${from[i].left - to.left}px, ${from[i].top - to.top}px)`;
      });
      requestAnimationFrame(() => chips.forEach((c, i) => {
        c.style.transition = `transform .7s ease ${i * 40}ms`;
        c.style.transform = '';
      }));
    });
  }

  return { left: el('div.wn'), stage, play };
}
