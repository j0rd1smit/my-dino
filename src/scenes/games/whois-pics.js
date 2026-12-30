// "Who is it?" (games/whois.js): the clue pictures. A dinosaur seen side on, the WHOLE animal (tail and feet in), head to
// the right: the same DinoModel snapshot as the album's portraits (icons.dino), only turned and not trimmed, so a clue's
// outline never matches a choice's picture (the 3/4 front half) pixel for pixel: that is what made "whose shadow?" "far
// too easy" (owner's play test 2, notes/games/pt2/who-is-it.md §0).
// Kept here (not in ui/icons.js) so the game is one folder: it uses the Icons' public snapshot and cache.
import * as THREE from '../../three.js';
import { DinoModel, PICTURE } from '../../dino/model.js';

const V3 = THREE.Vector3;
const SIZE = 320; // px: the square it is rendered in, before the crop
const META = new Map(); // key → where the parts are in the picture (fractions 0…1, y down)
const FALLBACK = { head: [0.8, 0.35], neck: [0.68, 0.4], chest: [0.58, 0.5], hips: [0.4, 0.5], tail: [0.1, 0.55], foot: [0.4, 0.95], aspect: 2 };

/**
 * The side view of sp (head to the right) as a canvas cropped to the animal (from a 320 px square), and where its parts
 * lie in it: { canvas, at: { head, neck, chest, hips, tail, foot: [x, y] fractions of the picture (y down), aspect } }.
 * silhouette: filled dark (a shadow). The canvas is the icons' cached one: copy it before putting it in the page.
 */
export function dinoSide(I, sp, seed = 1, stage = 2, silhouette = false) {
  const look = `side:${sp}:${seed}:${stage}`, key = `${look}:${silhouette ? 1 : 0}`;
  let fresh = null; // (the places of this call's own render, when it had to draw)
  const canvas = I._cached(key, () => {
    const m = new DinoModel(sp, { seed }, stage, PICTURE);
    m.group.rotation.y = Math.PI / 2; // (side on, head to the right)
    m.update(0.016); m.snap(); m.update(0.016);
    m.group.updateMatrixWorld(true);
    // (rendered bigger than the icons' 192 px: a long animal fills only a band of the square, and the clue is shown big)
    I._init(); const R = I.renderer, n0 = I.size; R.setSize(SIZE, SIZE, false);
    let sq;
    try { sq = I.snapshot(m.group, { dir: [0, 0.1, 1], margin: 1.04, size: SIZE }); } finally { R.setSize(n0, n0, false); }
    // where the parts came out: project the bones with the snapshot's own camera (it is left as it was)
    const cam = I.cam, p = new V3();
    const at = (name) => { const b = m.B[name]; if (!b) return null; b.getWorldPosition(p); p.project(cam); return [p.x * 0.5 + 0.5, 0.5 - p.y * 0.5]; };
    let k = 1; while (m.B['tail' + (k + 1)]) k++;
    const pts = { head: at('head'), chest: at('chest'), hips: at('hips'), tail: at('tail' + k) };
    // crop to the animal (a little room round it): a long one is a wide picture, a tall one a tall picture
    const d = sq.getContext('2d').getImageData(0, 0, SIZE, SIZE).data;
    let x0 = SIZE, x1 = 0, y0 = SIZE, y1 = 0;
    for (let y = 0; y < SIZE; y += 2) for (let x = 0; x < SIZE; x += 2) if (d[(y * SIZE + x) * 4 + 3] > 60) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    if (x1 <= x0) { x0 = 0; y0 = 0; x1 = SIZE - 1; y1 = SIZE - 1; }
    const pad = Math.round(SIZE * 0.03);
    x0 = Math.max(0, x0 - pad); y0 = Math.max(0, y0 - pad); x1 = Math.min(SIZE - 1, x1 + pad + 1); y1 = Math.min(SIZE - 1, y1 + pad + 1);
    const cv = document.createElement('canvas'); cv.width = x1 - x0; cv.height = y1 - y0;
    cv.getContext('2d').drawImage(sq, -x0, -y0);
    {
      const f = (q) => (q ? [+((q[0] * SIZE - x0) / cv.width).toFixed(3), +((q[1] * SIZE - y0) / cv.height).toFixed(3)] : null);
      const head = f(pts.head), chest = f(pts.chest), hips = f(pts.hips), tail = f(pts.tail) ?? hips;
      const neck = head && chest ? [(head[0] + chest[0]) / 2, (head[1] + chest[1]) / 2] : head;
      fresh = { head, neck, chest, hips, tail, foot: [hips[0], 0.95], aspect: cv.width / cv.height };
      // (only a render that worked keeps its places: a failed one is cropped to the whole square, and its places kept
      // would be wrong on every good picture after it, for the rest of the session: #183)
      if (!I.failed) META.set(look, fresh);
    }
    m.dispose();
    if (silhouette) {
      const g = cv.getContext('2d');
      g.globalCompositeOperation = 'source-in'; g.fillStyle = '#3d4760'; g.fillRect(0, 0, cv.width, cv.height);
      g.globalCompositeOperation = 'source-over';
    }
    return cv;
  }, look);
  return { canvas, at: META.get(look) ?? fresh ?? FALLBACK }; // (a failed render: its own places, or rough ones)
}

/** A copy of a canvas (safe to put in the page). */
export function copyCanvas(src) { const c = document.createElement('canvas'); c.width = src.width; c.height = src.height; c.getContext('2d').drawImage(src, 0, 0); return c; }
