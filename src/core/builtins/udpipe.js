/**
 * udpipe(): tokens, lemmas and parts of speech (lecture 8, D173).
 *
 * In RStudio `udpipe(tekst, "polish-pdb")` downloads the Polish model once and annotates any
 * text. The trainer cannot carry the model, so it answers from the real output stored in
 * udpipe-data.js, for the sentences the lessons use, and says so plainly for any other text.
 * Several texts at once are numbered doc1, doc2, ... as udpipe numbers them.
 */

import { NA, isNA, isNull, mkCharacter, mkInteger, rLength } from '../rvalue.js';
import { coerceVector, RError } from '../coerce.js';
import { arg } from './base.js';
import { makeDataFrame } from './structures.js';
import { UDPIPE_COLUMNS, UDPIPE_INTEGER, UDPIPE_OUTPUT } from './udpipe-data.js';

export function registerUdpipe(reg) {
  reg('udpipe', ({ args, node }) => {
    const x = arg(args, 0, 'x');
    const object = arg(args, 1, 'object');
    if (x == null) throw new RError('err.udpipeArg', node, { name: 'x' });
    if (object == null) throw new RError('err.udpipeArg', node, { name: 'object' });
    const texts = isNull(x) ? [] : coerceVector(x, 'character', { trace: null }).values;
    const cols = Object.fromEntries(UDPIPE_COLUMNS.map((c) => [c, []]));
    texts.forEach((text, i) => {
      const known = !isNA(text) && UDPIPE_OUTPUT[String(text)];
      if (!known) throw new RError('err.udpipeUnknown', node, {});
      const rows = known.doc_id.length;
      for (const c of UDPIPE_COLUMNS) {
        const vals = c === 'doc_id' ? Array(rows).fill(`doc${i + 1}`) : known[c];
        cols[c].push(...vals.map((v) => (v === null ? NA : v)));
      }
    });
    const vectors = UDPIPE_COLUMNS.map((c) => (UDPIPE_INTEGER.includes(c) ? mkInteger(cols[c]) : mkCharacter(cols[c])));
    if (!vectors.length || rLength(vectors[0]) === 0) throw new RError('err.udpipeUnknown', node, {});
    return makeDataFrame(vectors, UDPIPE_COLUMNS, { node });
  });
}
