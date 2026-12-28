// MeshBuilder: accumulates skinned vertices + triangles for one dinosaur and
// turns them into a single BufferGeometry with three material groups:
//   group 0 = skin (patterned texture + scale bump)
//   group 1 = dull "hard parts" (claws, teeth, mouth interior; vertex colours only)
//   group 2 = the other hard parts (horns, spikes, crests, plates, sail: they light up in a show, model.js glow)
//
// Normals are computed by us (not three) so that vertices that share a position
// *and* a part id get one smooth normal. That lets us duplicate vertices along
// UV seams without getting a visible shading crease.
import * as THREE from '../three.js';

export const SKIN = 0;
export const HARD = 1;
/** Hard parts that never light up (the geometry's material group 1; the other hard parts are group 2). */
const DULL = new Set(['palate', 'mouthfloor', 'throat', 'cheekIn', 'ellipsoid', 'tooth', 'claw', 'toe', 'thumb']);

export class MeshBuilder {
  constructor() {
    this.pos = [];
    this.uv = [];
    this.uv1 = [];
    this.col = [];
    this.skinI = [];
    this.skinW = [];
    this.part = [];
    this.idx = [[], []];
    this._part = 0;
    this.partNames = ['none'];
    this.count = 0;
  }

  /** A new smoothing group. Vertices only share normals inside one part. */
  newPart(name = 'part') { this.partNames.push(name); return ++this._part; }

  /**
   * Add a vertex.
   * @param {THREE.Vector3} p position (rest pose, dino-local)
   * @param {number[]} uv   [u,v] into the pattern texture
   * @param {number[]} uv1  [u,v] tiling coords for the scale bump map
   * @param {number[]} col  [r,g,b] linear vertex colour multiplier
   * @param {Array<[number,number]>} skin up to 4 [boneIndex, weight] pairs
   * @param {number} part smoothing group id
   */
  v(p, uv, uv1, col, skin, part) {
    this.pos.push(p.x, p.y, p.z);
    this.uv.push(uv[0], uv[1]);
    this.uv1.push(uv1[0], uv1[1]);
    this.col.push(col[0], col[1], col[2]);
    let total = 0;
    for (let k = 0; k < 4; k++) total += skin[k] ? skin[k][1] : 0;
    for (let k = 0; k < 4; k++) {
      this.skinI.push(skin[k] ? skin[k][0] : 0);
      this.skinW.push(skin[k] ? skin[k][1] / total : 0);
    }
    this.part.push(part);
    return this.count++;
  }

  tri(a, b, c, group = SKIN) { this.idx[group].push(a, b, c); }

  /**
   * Quads between consecutive rows of vertex indices.
   * Rows advance along the surface "tangent", columns go clockwise when
   * looking down the tangent, which gives outward-facing triangles.
   */
  grid(rows, group = SKIN, flip = false) {
    for (let i = 0; i < rows.length - 1; i++) {
      const r0 = rows[i], r1 = rows[i + 1];
      for (let j = 0; j < r0.length - 1; j++) {
        const a = r0[j], b = r0[j + 1], c = r1[j + 1], d = r1[j];
        if (flip) { this.tri(a, c, d, group); this.tri(a, b, c, group); }
        else { this.tri(a, d, c, group); this.tri(a, c, b, group); }
      }
    }
  }

  /**
   * Triangle fan from a centre vertex to a row (used for caps).
   * Default faces the same way the rows advance (an end cap); flip for a start cap.
   */
  fan(center, row, group = SKIN, flip = false) {
    for (let j = 0; j < row.length - 1; j++) {
      if (flip) this.tri(center, row[j], row[j + 1], group);
      else this.tri(center, row[j + 1], row[j], group);
    }
  }

  /** Debug: signed volume per part. Closed, outward-facing parts are positive. */
  signedVolumes() {
    const vol = new Map();
    const P = this.pos;
    for (const idx of this.idx) {
      for (let t = 0; t < idx.length; t += 3) {
        const a = idx[t] * 3, b = idx[t + 1] * 3, c = idx[t + 2] * 3;
        const v = (P[a] * (P[b + 1] * P[c + 2] - P[b + 2] * P[c + 1])
          - P[a + 1] * (P[b] * P[c + 2] - P[b + 2] * P[c])
          + P[a + 2] * (P[b] * P[c + 1] - P[b + 1] * P[c])) / 6;
        const name = this.partNames[this.part[idx[t]]];
        vol.set(name, (vol.get(name) ?? 0) + v);
      }
    }
    return vol;
  }

  build() {
    const n = this.count;
    const pos = new Float32Array(this.pos);
    const nor = new Float32Array(n * 3);
    // Accumulate area-weighted face normals per welded vertex.
    const keyOf = new Int32Array(n);
    const map = new Map();
    let welded = 0;
    for (let i = 0; i < n; i++) {
      const k = `${this.part[i]}|${Math.round(pos[i * 3] * 2000)}|${Math.round(pos[i * 3 + 1] * 2000)}|${Math.round(pos[i * 3 + 2] * 2000)}`;
      let id = map.get(k);
      if (id === undefined) { id = welded++; map.set(k, id); }
      keyOf[i] = id;
    }
    const acc = new Float32Array(welded * 3);
    const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
    const ab = new THREE.Vector3(), ac = new THREE.Vector3();
    // the hard parts in two groups: the dull ones (mouth, teeth, claws, toes, round knobs) and those that may light up in a
    // show (horns, spikes, crests, plates, a sail: model.js `glow`; #166: the Dilophosaurus's claws flashed with its crests)
    const dull = [], shiny = [];
    for (let t = 0; t < this.idx[1].length; t += 3) (DULL.has(this.partNames[this.part[this.idx[1][t]]]) ? dull : shiny).push(this.idx[1][t], this.idx[1][t + 1], this.idx[1][t + 2]);
    const all = this.idx[0].concat(dull, shiny);
    for (let t = 0; t < all.length; t += 3) {
      const i0 = all[t], i1 = all[t + 1], i2 = all[t + 2];
      a.fromArray(pos, i0 * 3); b.fromArray(pos, i1 * 3); c.fromArray(pos, i2 * 3);
      ab.subVectors(b, a); ac.subVectors(c, a); ab.cross(ac);
      for (const i of [i0, i1, i2]) {
        const k = keyOf[i] * 3;
        acc[k] += ab.x; acc[k + 1] += ab.y; acc[k + 2] += ab.z;
      }
    }
    for (let i = 0; i < n; i++) {
      const k = keyOf[i] * 3;
      const x = acc[k], y = acc[k + 1], z = acc[k + 2];
      const l = Math.hypot(x, y, z) || 1;
      nor[i * 3] = x / l; nor[i * 3 + 1] = y / l; nor[i * 3 + 2] = z / l;
    }

    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(this.uv), 2));
    g.setAttribute('uv1', new THREE.BufferAttribute(new Float32Array(this.uv1), 2));
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(this.col), 3));
    g.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint16Array(this.skinI), 4));
    g.setAttribute('skinWeight', new THREE.BufferAttribute(new Float32Array(this.skinW), 4));
    g.setIndex(all);
    g.addGroup(0, this.idx[0].length, 0);
    g.addGroup(this.idx[0].length, dull.length, 1);
    g.addGroup(this.idx[0].length + dull.length, shiny.length, 2);
    g.computeBoundingSphere();
    g.computeBoundingBox();
    return g;
  }
}
