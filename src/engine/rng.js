// A small seeded random (mulberry32): the same seed draws the same numbers. No imports, so any module can use it
// without pulling in others (#181: it was copied in skin.js, jigsaw-pic.js and fossil-draw.js; testflags.js keeps its own
// copy on purpose, it must seed Math.random before any other module runs).

/** A random-number function (0 ≤ x < 1) for a seed (any number: its low 32 bits count). */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
