// Species definitions: pure data describing each dinosaur's adult shape.
// build.js turns these into geometry; applyAge() below morphs them into
// baby / kid proportions.
//
// spine  : [z, y, halfWidth, halfHeightUp, halfHeightDown?] from tail tip → head joint
//          (design units: the hip joint is roughly 1 unit above the ground)
// hip / chest : index into `spine` where the pelvis / shoulders sit
// head.st: [t, halfWidth, top, bottom] along the skull (t = 0 back … 1 snout tip)
// limbs  : segs = [relative length, rest angle in degrees (+ = forward)] hip → foot
// skin   : ONE signature palette per species (see notes/dino-builder.md "Colours"):
//          a three-year-old tells the animals apart by colour first.
// See notes/dino-builder.md for the full parameter guide.

const meat = 'meat', plants = 'plants', fish = 'fish';

export const SPECIES = {
  trex: {
    id: 'trex',
    diet: meat,
    likes: ['meat', 'fish'],
    favourite: 'roarrock',
    scale: 1.5,
    sq: 2.3,
    spine: [
      [-2.05, 0.95, 0.014, 0.018],
      [-1.62, 0.99, 0.05, 0.065],
      [-1.2, 1.03, 0.1, 0.125, 0.13],
      [-0.8, 1.06, 0.16, 0.2, 0.21],
      [-0.4, 1.08, 0.25, 0.29, 0.31],
      [0.0, 1.08, 0.35, 0.33, 0.4],
      [0.34, 1.05, 0.4, 0.34, 0.47],
      [0.66, 1.08, 0.37, 0.33, 0.44],
      [0.9, 1.19, 0.28, 0.27, 0.32],
      [1.04, 1.33, 0.22, 0.21, 0.24],
      [1.14, 1.44, 0.19, 0.17, 0.19],
      [1.24, 1.5, 0.17, 0.15, 0.16],
    ],
    hip: 5, chest: 7,
    bones: { tail: 6, spine: 2, neck: 2 },
    head: {
      len: 0.76, pitch: 8, sq: 2.8,
      st: [
        [0.0, 0.17, 0.17, 0.17],
        [0.12, 0.215, 0.22, 0.24],
        [0.3, 0.225, 0.24, 0.275],
        [0.44, 0.185, 0.195, 0.255],
        [0.64, 0.158, 0.175, 0.225],
        [0.84, 0.148, 0.162, 0.195],
        [0.95, 0.125, 0.13, 0.155],
        [1.0, 0.07, 0.07, 0.09],
      ],
      mouth: { hinge: 0.2, y0: -0.045, y1: -0.04, corner: 0.1, smile: 0.04, narrow: 0.9 },
      eye: { t: 0.31, y: 0.5, r: 0.074, fwd: 28 },
      teeth: { n: 5, len: 0.09, t0: 0.42 },
    },
    hind: {
      at: 5, x: 0.62, y: -0.05,
      segs: [[0.46, 38], [0.5, -34], [0.3, 24]],
      r: [0.4, 0.2, 0.095, 0.085], flat: 0.6, bulge: [0.08, 0.36, 0],
      footX: 0.85,
      foot: { type: 'toes', n: 3, len: 0.28, claw: 0.075, h: 0.06, spread: 26 },
    },
    fore: { // small arms at the front of the chest, just below the base of the neck
      at: 7.75, x: 0.72, y: -0.6, ground: false,
      segs: [[0.15, -25], [0.13, 55]],
      r: [0.06, 0.044, 0.034], bend: -1,
      foot: { type: 'hand', n: 2, claw: 0.055 },
    },
    extras: [
      { type: 'lumps', list: [{ t: 0.27, x: 0.135, y: 0.215, r: [0.06, 0.04, 0.085], v: 0.97 }] }, // brow ridges, set back so they do not frown
    ],
    // signature colour: terracotta red
    skin: {
      palettes: [{ base: 0xb5523a, back: 0x7a2c20, belly: 0xf6e4bf, mark: 0x571c14 }],
      pattern: 'stripes', depth: 0.42,
    },
    // the close-up's tricks, big enough to read from across the room (#83, notes/dino-builder.md "Tricks")
    tricks: ['bow', 'sit'], sit: { pitch: 1.0 }, bow: 0.7, // (its arms are far too short to give a paw: it bows; a little deeper than the 0.55 a bow gets by default, owner, #83)
    learns: ['flop'], // (#108: no roll over – a toothy head upside down, #83; it flops on its side, mouth closed)
    neckGrow: { binocs: 1.35 }, // (a grown-up's binoculars, sized by its thin neck, were small on that big body: #145; a baby's stay as they are)
    voice: 'roar',
  },

  triceratops: {
    id: 'triceratops',
    diet: plants,
    likes: ['fern', 'fruit'],
    favourite: 'ferns',
    scale: 1.25,
    sq: 2.3,
    spine: [ // short, thick, drooping tail: less than a third of the animal
      [-1.04, 0.4, 0.03, 0.035],
      [-0.84, 0.52, 0.09, 0.1],
      [-0.62, 0.7, 0.17, 0.18],
      [-0.4, 0.87, 0.26, 0.25, 0.27],
      [-0.18, 0.99, 0.35, 0.3, 0.35],
      [0.0, 1.05, 0.42, 0.33, 0.42],
      [0.4, 1.03, 0.52, 0.36, 0.5],
      [0.8, 0.97, 0.47, 0.33, 0.46],
      [1.04, 0.92, 0.33, 0.26, 0.32],
      [1.2, 0.89, 0.24, 0.2, 0.22],
    ],
    hip: 5, chest: 7,
    bones: { tail: 4, spine: 2, neck: 1 },
    head: {
      len: 0.74, pitch: 20, sq: 2.4,
      st: [
        [0.0, 0.2, 0.21, 0.2],
        [0.15, 0.25, 0.26, 0.245],
        [0.36, 0.235, 0.245, 0.24],
        [0.58, 0.165, 0.18, 0.2],
        [0.78, 0.115, 0.14, 0.165],
        [0.9, 0.08, 0.1, 0.14],
        [0.97, 0.05, 0.05, 0.14],
        [1.0, 0.02, 0.008, 0.125],
      ],
      // hooked parrot beak: the upper beak curves down in front of the shorter lower jaw
      mouth: { hinge: 0.46, y0: -0.08, y1: -0.055, corner: 0.08, smile: 0.03, narrow: 0.88, jawEnd: 0.92, hook: 0.07 },
      eye: { t: 0.4, y: 0.42, r: 0.06, fwd: 12 },
      beak: { t: 0.88, color: 0xe2d2a6 },
      nostril: { t: 0.8, v: 0.7 },
      hatT: 0.36, hatLift: 0.3, // (a hat may sit a little off the skull, wedged between the brow horns and the frill: outfits.js fitHat)
      hatPerch: ['frill', 'frillBack'], // (…and one that would be small there perches on the crest of the frill instead: outfits.js visibleHat)
    },
    hind: {
      at: 5, x: 0.5, y: -0.1,
      segs: [[0.5, 20], [0.5, -18]],
      r: [0.36, 0.17, 0.135], flat: 0.72, bulge: [0.04, 0.1],
      foot: { type: 'stump', h: 0.1, nails: 3 },
    },
    fore: {
      at: 7, x: 0.58, y: -0.2,
      segs: [[0.42, -14], [0.42, 12]],
      r: [0.27, 0.14, 0.12], flat: 0.72, bend: -1, bulge: [0, 0.08],
      foot: { type: 'stump', h: 0.1, nails: 3 },
    },
    extras: [
      { type: 'frill', t: 0.16, len: 0.62, tilt: 46, dish: -20, span: 116, thick: 0.06, wide: 1.05, rim: 0xcf3d2a, spot: 0x8c2f1c, studs: 0.03 },
      { type: 'horns', list: [
        { t: 0.36, x: 0.13, y: 0.215, dir: [0.3, 0.75, 0.75], bend: [0.15, 0.1, 1], curl: 0.55, len: 0.56, r: 0.058 },
        { t: 0.75, x: 0, y: 0.145, dir: [0, 1, 0.45], len: 0.17, r: 0.05, sym: false },
      ] },
    ],
    // signature colour: sandy orange (frill with a red rim and two dark spots)
    skin: {
      palettes: [{ base: 0xe89a3c, back: 0xb96a22, belly: 0xf9ecc9, mark: 0x8a4318 }],
      pattern: 'blotches', count: 9, depth: 0.36, speckle: 60,
    },
    scarfAt: 0.78, // neck wear sits at the throat, tucked under the frill
    ringAt: -0.75, // …but the fat swim ring would cut through the frill: it goes round its middle behind the frill, like a dog's (outfits.js fitNeck)
    // the close-up's tricks, big enough to read from across the room (#83, notes/dino-builder.md "Tricks")
    paw: { ang: 160, out: 0.7, lean: 0.2, rear: 0.6, sink: 0, tuck: 1 }, sit: { pitch: 0.95 },
    learns: ['flop', 'roll'], jump: { stomp: true, rear: 0.35 }, flop: { flat: true }, // (#108: a grown-up stomps, a big one flops belly down)
    voice: 'bellow',
  },

  stegosaurus: {
    id: 'stegosaurus',
    diet: plants,
    likes: ['fern', 'fruit'],
    favourite: 'sunrock',
    scale: 1.2,
    sq: 2.2,
    ringAt: 1.28, ringGrow: 1.2, // the swim ring round the back of its head, in front of the first plate (outfits.js fitNeck)
    spine: [
      [-1.9, 0.55, 0.012, 0.015],
      [-1.5, 0.66, 0.06, 0.07],
      [-1.1, 0.82, 0.13, 0.15],
      [-0.7, 1.0, 0.22, 0.24],
      [-0.3, 1.13, 0.33, 0.33, 0.34],
      [0.0, 1.17, 0.4, 0.38, 0.44],
      [0.4, 1.1, 0.45, 0.39, 0.52],
      [0.8, 0.9, 0.36, 0.3, 0.4],
      [1.05, 0.73, 0.2, 0.18, 0.2],
      [1.3, 0.62, 0.115, 0.11, 0.12],
      [1.5, 0.58, 0.085, 0.085, 0.09],
    ],
    hip: 5, chest: 7,
    bones: { tail: 6, spine: 2, neck: 2 },
    head: {
      len: 0.38, pitch: 6, sq: 2.3,
      st: [
        [0.0, 0.078, 0.082, 0.082],
        [0.2, 0.095, 0.1, 0.094],
        [0.5, 0.078, 0.084, 0.084],
        [0.8, 0.058, 0.058, 0.066],
        [1.0, 0.024, 0.024, 0.036],
      ],
      mouth: { hinge: 0.42, y0: -0.02, y1: -0.016, corner: 0.08, smile: 0.03, narrow: 0.9 },
      eye: { t: 0.32, y: 0.5, r: 0.04, fwd: 12 },
      beak: { t: 0.9, color: 0x6a6048 },
      nostril: { t: 0.86, v: 0.75 },
    },
    hind: {
      at: 5, x: 0.5, y: -0.1,
      segs: [[0.55, 16], [0.55, -14]],
      r: [0.36, 0.16, 0.125], flat: 0.7, bulge: [0.04, 0.1],
      foot: { type: 'stump', h: 0.1, nails: 3 },
    },
    fore: {
      at: 7, x: 0.6, y: -0.3,
      segs: [[0.3, -16], [0.3, 14]],
      r: [0.22, 0.12, 0.105], flat: 0.75, bend: -1,
      foot: { type: 'stump', h: 0.08, nails: 3 },
    },
    extras: [
      // 17 thin kite-shaped plates in two staggered rows: small on the neck, biggest over the hips
      { type: 'plates', n: 17, f0: 9.7, f1: 1.5, size: 0.56, min: 0.22, skew: 1.2, wide: 1.0, spread: 0.2, lean: 0.14, base: 0xf7d27a, tip: 0xee5a24 },
      { type: 'tailSpikes', pairs: 2, f0: 0.25, f1: 0.75, len: 0.36, r: 0.04, up: 0.75, back: 0.6 },
    ],
    // signature colour: teal (with orange plates)
    skin: {
      palettes: [{ base: 0x3fa59b, back: 0x1f6f6c, belly: 0xeaf0d2, mark: 0x15534f }],
      pattern: 'spots', count: 60, depth: 0.5, spotR: 8,
    },
    // the close-up's tricks, big enough to read from across the room (#83, notes/dino-builder.md "Tricks")
    paw: { ang: 160, out: 0.7, lean: 0.2, rear: 0.85, sink: 0.1, tuck: 1 }, sit: { pitch: 1.0 },
    seat: { pitch: 1.6 }, // (on the seesaw: its back slopes down to its short front legs; at the others' 1.35 it hunched forward over the rim)
    learns: ['flop'], jump: { stomp: true, rear: 0.4 }, flop: { flat: true }, // (#108: no roll – it would lie on its plates)
    voice: 'grunt',
  },

  brachiosaurus: {
    id: 'brachiosaurus',
    diet: plants,
    likes: ['fern', 'fruit'],
    favourite: 'tree',
    scale: 1.62, // clearly the biggest animal in the park
    sq: 2.15,
    spine: [ // shoulders well above the hips: the back slopes down to the tail
      [-1.75, 0.4, 0.014, 0.018],
      [-1.35, 0.56, 0.06, 0.07],
      [-0.95, 0.72, 0.13, 0.14],
      [-0.55, 0.87, 0.22, 0.24],
      [-0.2, 0.97, 0.33, 0.32, 0.34],
      [0.0, 1.03, 0.4, 0.36, 0.42],
      [0.4, 1.17, 0.46, 0.4, 0.5],
      [0.8, 1.36, 0.42, 0.38, 0.48],
      [1.06, 1.62, 0.29, 0.29, 0.33],
      [1.3, 1.98, 0.2, 0.2, 0.215],
      [1.5, 2.38, 0.155, 0.15, 0.165],
      [1.66, 2.78, 0.125, 0.12, 0.13],
      [1.78, 3.1, 0.11, 0.105, 0.11],
    ],
    hip: 5, chest: 7,
    bones: { tail: 6, spine: 2, neck: 5 },
    head: {
      len: 0.5, pitch: 14, sq: 2.3,
      st: [ // domed forehead, broad snout
        [0.0, 0.1, 0.105, 0.105],
        [0.2, 0.125, 0.16, 0.12],
        [0.38, 0.122, 0.19, 0.12],
        [0.58, 0.112, 0.125, 0.11],
        [0.82, 0.108, 0.085, 0.1],
        [1.0, 0.055, 0.036, 0.055],
      ],
      mouth: { hinge: 0.5, y0: -0.04, y1: -0.035, corner: 0.08, smile: 0.04, narrow: 0.92 },
      eye: { t: 0.3, y: 0.3, r: 0.058, fwd: 12 },
      nostril: { t: 0.8, v: 0.82 },
      hatT: 0.36,
    },
    hind: {
      at: 5, x: 0.5, y: -0.1,
      segs: [[0.5, 10], [0.5, -8]],
      r: [0.34, 0.165, 0.14], flat: 0.75, bulge: [0, 0.06],
      foot: { type: 'stump', h: 0.11, nails: 3 },
    },
    fore: {
      at: 7, x: 0.52, y: -0.15,
      segs: [[0.62, -6], [0.6, 6]],
      r: [0.29, 0.15, 0.13], flat: 0.75, bend: -1, bulge: [0, 0.04],
      foot: { type: 'stump', h: 0.11, nails: 1, nail: 0.34 },
    },
    // signature colour: slate blue
    skin: {
      palettes: [{ base: 0x7896c4, back: 0x486598, belly: 0xeef0e4, mark: 0x35507e }],
      pattern: 'bands', gap: 44, depth: 0.36,
    },
    eat: { nose: 62 },
    gait: { f0: 0.6, lift: 0.14 },
    // the close-up's tricks, big enough to read from across the room (#83, notes/dino-builder.md "Tricks")
    paw: { ang: 150, out: 0.6, lean: 0.25, rear: 0.3, sink: 0.3 }, sit: { pitch: 0.75 },
    learns: ['flop'], jump: { stomp: true, rear: 0.22 }, flop: { flat: true }, // (#108: no roll – the neck goes into the ground; 40 t do not jump)
    voice: 'rumble',
  },

  ankylosaurus: {
    id: 'ankylosaurus',
    diet: plants,
    likes: ['fern', 'fruit'],
    favourite: 'mud',
    scale: 1.25,
    sq: 2.7,
    spine: [ // low, wide and flat: the belly is close to the ground; the tail is carried low
      [-1.62, 0.36, 0.05, 0.05],
      [-1.3, 0.38, 0.06, 0.055],
      [-0.95, 0.42, 0.1, 0.085],
      [-0.6, 0.5, 0.22, 0.15],
      [-0.25, 0.57, 0.44, 0.2, 0.22],
      [0.0, 0.6, 0.58, 0.23, 0.27],
      [0.4, 0.6, 0.7, 0.25, 0.31],
      [0.8, 0.57, 0.6, 0.22, 0.29],
      [1.05, 0.54, 0.37, 0.17, 0.2],
      [1.2, 0.52, 0.28, 0.15, 0.16],
    ],
    hip: 5, chest: 7,
    scarfAt: 0.92, // neck wear right behind the head, where the short neck is narrowest
    ringAt: -0.3, ringGrow: 1.2, // (the swim ring: round its middle, clear of the cheek horns, loose over the armour)
    bones: { tail: 5, spine: 2, neck: 1 },
    head: {
      len: 0.46, pitch: 10, sq: 3,
      st: [
        [0.0, 0.2, 0.14, 0.14],
        [0.2, 0.255, 0.165, 0.16],
        [0.48, 0.22, 0.15, 0.15],
        [0.78, 0.165, 0.115, 0.13],
        [0.94, 0.12, 0.075, 0.1],
        [1.0, 0.055, 0.035, 0.055],
      ],
      mouth: { hinge: 0.42, y0: -0.04, y1: -0.035, corner: 0.08, smile: 0.035, narrow: 0.9 },
      eye: { t: 0.42, y: 0.32, r: 0.05, fwd: 14 },
      beak: { t: 0.92, color: 0x5e4630 },
      nostril: { t: 0.88, v: 0.72 },
    },
    hind: {
      at: 5, x: 0.6, y: -0.25,
      segs: [[0.36, 16], [0.34, -14]],
      r: [0.27, 0.15, 0.13], flat: 0.8, bulge: [0, 0.08],
      foot: { type: 'stump', h: 0.08, nails: 3 },
    },
    fore: {
      at: 7, x: 0.62, y: -0.3,
      segs: [[0.32, -14], [0.3, 12]],
      r: [0.23, 0.135, 0.115], flat: 0.8, bend: -1,
      foot: { type: 'stump', h: 0.08, nails: 3 },
    },
    extras: [
      // rows of large pale keeled scutes over the back, getting smaller down the tail
      { type: 'armor', rows: 6, f0: 4.25, f1: 7.75, angles: [0.2, 0.62, 1.04], size: 0.105, height: 0.55, taper: true, color: 0xe2cf9c, tipColor: 0xfff6dc },
      { type: 'armor', rows: 3, f0: 2.4, f1: 3.7, angles: [0, 0.75], size: 0.075, height: 0.6, color: 0xe2cf9c, tipColor: 0xfff6dc },
      // two half rings of fused plates across the neck
      { type: 'armor', rows: 2, f0: 8.2, f1: 8.75, angles: [0, 0.5, 1.0], size: 0.075, wide: 1.25, long: 0.85, height: 0.5, color: 0xe2cf9c, tipColor: 0xfff6dc },
      // a fringe of short spikes low along the flanks
      { type: 'armor', rows: 6, f0: 3.9, f1: 7.7, angles: [1.5], size: 0.07, spiky: true, spikeLen: 2.3, lift: 0.1, color: 0xe2cf9c, tipColor: 0xfff6dc },
      { type: 'club', f: 0.12, r: 0.28, color: 0xc4a274, dark: 0x5a3d28 },
      { type: 'horns', list: [
        { t: 0.12, x: 0.22, y: 0.12, dir: [1, 0.5, -0.5], len: 0.15, r: 0.065 },
        { t: 0.26, x: 0.24, y: -0.09, dir: [1, -0.35, -0.3], len: 0.13, r: 0.06 },
      ] },
    ],
    // signature colour: warm brown under pale armour, dark tail club
    skin: {
      palettes: [{ base: 0xa3714a, back: 0x7d5034, belly: 0xf2e1bd, mark: 0x4f2f1c }],
      pattern: 'none', speckle: 120,
    },
    tailStiff: 0.55, // the back half of the tail is a stiff handle for the club
    tailLiftK: 0.15, // …and it stays low: no curling up when roaring
    // the close-up's tricks, big enough to read from across the room (#83, notes/dino-builder.md "Tricks")
    tricks: ['roll', 'sit'], sit: { pitch: 0.95 },
    learns: ['flop'], jump: { stomp: true, rear: 0.5 }, flop: { flat: true }, // (#108: it rolls over already)
    voice: 'grunt',
  },

  parasaurolophus: {
    id: 'parasaurolophus',
    diet: plants,
    likes: ['fern', 'fruit'],
    favourite: 'log',
    scale: 1.3,
    sq: 2.2,
    spine: [ // deep, flat-sided tail
      [-2.0, 0.85, 0.014, 0.03],
      [-1.6, 0.92, 0.045, 0.12],
      [-1.2, 1.0, 0.08, 0.19],
      [-0.8, 1.06, 0.12, 0.25],
      [-0.4, 1.1, 0.2, 0.29, 0.3],
      [0.0, 1.1, 0.29, 0.31, 0.36],
      [0.4, 1.04, 0.33, 0.31, 0.41],
      [0.8, 0.98, 0.29, 0.27, 0.36],
      [1.0, 1.06, 0.19, 0.2, 0.24],
      [1.14, 1.2, 0.14, 0.15, 0.16],
      [1.24, 1.34, 0.115, 0.12, 0.12],
      [1.34, 1.43, 0.105, 0.105, 0.105],
    ],
    hip: 5, chest: 7,
    bones: { tail: 6, spine: 2, neck: 3 },
    head: {
      len: 0.56, pitch: 22, sq: 2.3,
      st: [ // long face ending in a broad, flat duck bill
        [0.0, 0.1, 0.11, 0.11],
        [0.2, 0.112, 0.128, 0.118],
        [0.45, 0.098, 0.108, 0.1],
        [0.66, 0.09, 0.08, 0.084],
        [0.84, 0.118, 0.052, 0.062],
        [0.95, 0.122, 0.034, 0.045],
        [1.0, 0.085, 0.014, 0.024],
      ],
      mouth: { hinge: 0.5, y0: -0.038, y1: -0.022, corner: 0.08, smile: 0.035, narrow: 0.92 },
      eye: { t: 0.32, y: 0.45, r: 0.052, fwd: 12 },
      beak: { t: 0.86, color: 0x8a5a2a },
      nostril: { t: 0.8, v: 0.72 },
      hatT: 0.4, hatS: 1.25,
    },
    hind: {
      at: 5, x: 0.62, y: -0.2,
      segs: [[0.44, 26], [0.46, -24], [0.24, 14]],
      r: [0.27, 0.135, 0.075, 0.068], flat: 0.62, bulge: [0.05, 0.24, 0],
      footX: 0.9,
      foot: { type: 'toes', n: 3, len: 0.17, claw: 0.03, h: 0.05, spread: 24 },
    },
    fore: {
      at: 7.1, x: 0.62, y: -0.5,
      segs: [[0.38, -8], [0.4, 6]],
      r: [0.13, 0.07, 0.06], flat: 0.8, bend: -1,
      foot: { type: 'stump', h: 0.05, nails: 2, nail: 0.4, flare: 1.25 },
    },
    extras: [
      // the tube crest carries the line of the snout and forehead on backwards in one curve
      { type: 'crest', path: [[0.37, 0.035], [-0.1, 0.21], [-0.62, 0.21]], r0: 0.115, r1: 0.075, flat: 0.72, taper: 0.3, color0: 0xe9b92e, color: 0xd6246e, blend: 0.4 },
    ],
    // signature colour: golden yellow (with a magenta crest)
    skin: {
      palettes: [{ base: 0xe9b92e, back: 0xb7801c, belly: 0xfbf1cf, mark: 0xa8452e }],
      pattern: 'stripes', gap: 34, stripeW: 12, depth: 0.4,
    },
    gait: { duty: 0.6, runUp: [2.6, 3.4] }, // walks on four legs, runs on two
    // the close-up's tricks, big enough to read from across the room (#83, notes/dino-builder.md "Tricks")
    paw: { ang: 160, out: 0.7, lean: 0.2, rear: 0.85, sink: 0.1, tuck: 1 }, sit: { pitch: 0.95 },
    learns: ['flop', 'roll'], // (#108)
    voice: 'honk',
  },

  velociraptor: {
    id: 'velociraptor',
    diet: meat,
    likes: ['meat', 'fish'],
    favourite: 'grass',
    scale: 1.15,
    sq: 2.2,
    spine: [
      [-2.0, 1.03, 0.008, 0.01],
      [-1.5, 1.04, 0.02, 0.025],
      [-1.0, 1.05, 0.045, 0.055],
      [-0.5, 1.05, 0.09, 0.1],
      [-0.2, 1.05, 0.15, 0.16],
      [0.0, 1.05, 0.2, 0.19, 0.21],
      [0.3, 1.04, 0.22, 0.2, 0.23],
      [0.55, 1.07, 0.19, 0.18, 0.21],
      [0.72, 1.19, 0.125, 0.13, 0.14],
      [0.8, 1.35, 0.095, 0.1, 0.105],
      [0.87, 1.5, 0.085, 0.088, 0.088],
      [0.97, 1.59, 0.08, 0.082, 0.082],
    ],
    hip: 5, chest: 7,
    bones: { tail: 6, spine: 2, neck: 3 },
    head: {
      len: 0.46, pitch: 6, sq: 2.3,
      st: [
        [0.0, 0.078, 0.082, 0.082],
        [0.15, 0.098, 0.102, 0.098],
        [0.35, 0.092, 0.096, 0.098],
        [0.6, 0.068, 0.066, 0.08],
        [0.85, 0.052, 0.052, 0.062],
        [1.0, 0.024, 0.022, 0.034],
      ],
      mouth: { hinge: 0.24, y0: -0.024, y1: -0.018, corner: 0.1, smile: 0.04, narrow: 0.9 },
      eye: { t: 0.3, y: 0.5, r: 0.056, fwd: 25 },
      teeth: { n: 5, len: 0.032, t0: 0.45 },
    },
    hind: {
      at: 5, x: 0.7, y: -0.15,
      segs: [[0.4, 40], [0.52, -36], [0.34, 22]],
      r: [0.21, 0.1, 0.048, 0.044], flat: 0.6, bulge: [0.05, 0.28, 0],
      footX: 0.85,
      // the inner toe is held up and carries the big sickle claw
      foot: { type: 'toes', n: 3, len: 0.2, claw: 0.06, h: 0.04, spread: 24, sickle: 0.2 },
    },
    fore: {
      at: 7.05, x: 0.8, y: -0.35, ground: false,
      segs: [[0.2, -48], [0.22, 34]],
      r: [0.05, 0.038, 0.028], bend: -1,
      foot: { type: 'hand', n: 3, claw: 0.06 },
      // wing feathers along the forearm: white with a dark bar and blue tips
      wing: { n: 7, len: 0.42, wid: 0.1, splay: 0.28, cols: [0xd97a34, 0xfff8e6, 0xfff8e6, 0x4a2a16, 0x3f8fe0] },
      fold: [0.5, -0.3],
    },
    extras: [
      // soft feathered outline: a shaggy mane down the neck and back
      { type: 'feathers', n: 15, f0: 10.7, f1: 4.0, th: 0, plane: 'up', len: 0.2, len0: 1.2, len1: 0.8, wid: 0.17, back: 1, out: 0.42, tip: 0.75, cols: [0x9c4a1c, 0xc8642a, 0xe89a58] },
      // feather fan at the end of the stiff tail, banded like a raccoon's, blue at the tip
      { type: 'fan', f0: 1.75, f1: 0, ext: 0.22, wid: 0.3, tilt: 40, n: 12, cols: [0xd97a34, 0xfff8e6, 0x4a2a16, 0xfff8e6, 0x4a2a16, 0xfff8e6, 0x3f8fe0] },
      // a soft blue crest instead of spines
      { type: 'plume', n: 5, t: 0.24, dt: 0.22, y: 0.088, len: 0.2, wid: 0.09, a0: 10, a1: 48, cols: [0xd97a34, 0x3f8fe0, 0x7fc0ff] },
    ],
    // signature colour: ginger over white, with blue feather tips
    skin: {
      palettes: [{ base: 0xd97a34, back: 0x9c4a1c, belly: 0xfff8e6, mark: 0x6a3214 }],
      pattern: 'stripes', gap: 22, stripeW: 6, depth: 0.36, bellyStart: 0.42, bellyEnd: 0.6,
    },
    tailStiff: 0.6, // stiffened tail: it only bends near the hips
    gait: { f0: 1.3 },
    // the close-up's tricks, big enough to read from across the room (#83, notes/dino-builder.md "Tricks")
    paw: { arm: [2.0, -0.3, 1.6], rear: 0.5, lean: 0.35, other: 0.2 }, sit: { pitch: 1.0 }, // (the feathered arm held out wide, a wing to shake)
    learns: ['flop'], // (#108: no roll – on its back the S-neck puts the head into the ground)
    voice: 'chirp',
  },

  spinosaurus: {
    id: 'spinosaurus',
    diet: fish,
    likes: ['fish', 'meat'],
    favourite: 'pond', // the decoration it loves: given when it grows up, and it goes there by itself (favourites.js)
    scale: 1.42, // longer than T. rex, shorter than Brachiosaurus
    sq: 2.2,
    spine: [ // the tail is a tall, flat-sided paddle (like a newt's)
      [-2.3, 0.92, 0.012, 0.1, 0.05],
      [-1.8, 0.95, 0.035, 0.3, 0.13],
      [-1.3, 0.98, 0.06, 0.34, 0.17],
      [-0.8, 1.0, 0.11, 0.3, 0.21],
      [-0.4, 1.02, 0.2, 0.26, 0.26],
      [0.0, 1.02, 0.29, 0.28, 0.33],
      [0.4, 1.0, 0.33, 0.29, 0.38],
      [0.8, 1.02, 0.29, 0.26, 0.34],
      [1.05, 1.12, 0.2, 0.19, 0.22],
      [1.25, 1.28, 0.145, 0.14, 0.15],
      [1.4, 1.42, 0.12, 0.118, 0.122],
      [1.52, 1.5, 0.112, 0.108, 0.108],
    ],
    hip: 5, chest: 7,
    bones: { tail: 7, spine: 2, neck: 3 },
    head: {
      len: 0.8, pitch: 12, sq: 2.4, jawOpen: 0.44,
      st: [
        [0.0, 0.095, 0.105, 0.105],
        [0.12, 0.12, 0.132, 0.128],
        [0.28, 0.112, 0.125, 0.126],
        [0.45, 0.08, 0.084, 0.1],
        [0.65, 0.064, 0.064, 0.084],
        [0.82, 0.06, 0.058, 0.078],
        [0.93, 0.07, 0.054, 0.074],
        [1.0, 0.034, 0.026, 0.04],
      ],
      mouth: { hinge: 0.22, y0: -0.03, y1: -0.02, corner: 0.1, smile: 0.035, narrow: 0.9 },
      eye: { t: 0.27, y: 0.5, r: 0.056, fwd: 20 },
      teeth: { n: 7, len: 0.04, t0: 0.4 },
      nostril: { t: 0.7, v: 0.86 },
    },
    hind: {
      at: 5, x: 0.68, y: -0.15,
      segs: [[0.38, 36], [0.42, -32], [0.25, 22]],
      r: [0.3, 0.15, 0.076, 0.07], flat: 0.62, bulge: [0.05, 0.28, 0],
      footX: 0.88,
      foot: { type: 'toes', n: 3, len: 0.24, claw: 0.065, h: 0.05, spread: 28 },
    },
    fore: { // stout arms with big claws
      at: 7.2, x: 0.8, y: -0.55, ground: false,
      segs: [[0.3, -20], [0.28, 50]],
      r: [0.115, 0.085, 0.062], bend: -1, bulge: [0.1, 0.05],
      foot: { type: 'hand', n: 3, claw: 0.16, clawR: 0.5 },
    },
    extras: [
      // long, low sail with a flat top, from the shoulders to past the hips; bright bands
      { type: 'sail', f0: 3.5, f1: 8.1, h: 0.62, thick: 0.035, pow: 0.3, skew: 1.0, n: 24, bandW: 2, bands: [0xff8a1e, 0xe2452a], baseColor: 0x54489a, edge: 0xffd23f },
    ],
    // signature colour: blue-violet (with an orange-and-red banded sail)
    skin: {
      palettes: [{ base: 0x6c5fb8, back: 0x3f3680, belly: 0xf1ecdc, mark: 0x2c265e }],
      pattern: 'bands', gap: 38, depth: 0.46,
    },
    // the close-up's tricks, big enough to read from across the room (#83, notes/dino-builder.md "Tricks")
    paw: { arm: [2.8, 0.4, 1.2], rear: 0.45, lean: 0.25 }, sit: { pitch: 0.9 }, // (a big clawed hand up beside the head)
    learns: ['flop'], // (#108: no roll – the sail would go into the ground; on its side the sail lies out like a fan)
    voice: 'roar',
  },

  // ---- #111: two more, after the first eight (SPECIES_IDS is the egg order: old saves keep theirs) ----

  pachycephalosaurus: {
    id: 'pachycephalosaurus',
    diet: plants,
    likes: ['fruit', 'fern'], // leaves, seeds and fruit: the fruit first, so it is the plant-eater that wishes for fruit
    favourite: 'bonkstone', // a big round wobble-stone it bumps with its dome (favourites.js)
    scale: 1.3, // about 4.5 m: a little bigger than the (big-drawn) raptor, well under the Parasaurolophus
    sq: 2.2,
    spine: [ // short deep body with a round belly, long stiff tail
      [-1.75, 0.94, 0.012, 0.02],
      [-1.4, 0.97, 0.04, 0.06],
      [-1.0, 1.0, 0.08, 0.11],
      [-0.6, 1.03, 0.14, 0.17, 0.18],
      [-0.28, 1.06, 0.22, 0.24, 0.27],
      [0.0, 1.06, 0.32, 0.28, 0.36],
      [0.34, 1.02, 0.36, 0.29, 0.43],
      [0.64, 1.03, 0.3, 0.26, 0.36],
      [0.82, 1.12, 0.19, 0.18, 0.21],
      [0.93, 1.24, 0.15, 0.145, 0.15],
      [1.02, 1.33, 0.13, 0.13, 0.13],
    ],
    hip: 5, chest: 7,
    bones: { tail: 6, spine: 2, neck: 2 },
    head: {
      len: 0.56, pitch: 16, sq: 2.4,
      st: [ // a short face under a tall round dome
        [0.0, 0.13, 0.12, 0.12],
        [0.18, 0.155, 0.16, 0.15],
        [0.4, 0.145, 0.15, 0.15],
        [0.6, 0.11, 0.11, 0.12],
        [0.8, 0.075, 0.075, 0.095],
        [0.94, 0.05, 0.05, 0.07],
        [1.0, 0.025, 0.025, 0.04],
      ],
      mouth: { hinge: 0.45, y0: -0.035, y1: -0.025, corner: 0.08, smile: 0.04, narrow: 0.9 },
      eye: { t: 0.5, y: 0.2, r: 0.058, fwd: 18 },
      beak: { t: 0.9, color: 0x7a4a52 },
      nostril: { t: 0.86, v: 0.72 },
      hatT: 0.3, hatS: 1.3,
    },
    hind: {
      at: 5, x: 0.6, y: -0.12,
      segs: [[0.42, 32], [0.46, -30], [0.26, 18]],
      r: [0.25, 0.12, 0.065, 0.058], flat: 0.62, bulge: [0.05, 0.24, 0],
      footX: 0.88,
      foot: { type: 'toes', n: 3, len: 0.2, claw: 0.04, h: 0.045, spread: 24 },
    },
    fore: { // small five-fingered arms (three drawn)
      at: 7.1, x: 0.75, y: -0.45, ground: false,
      segs: [[0.17, -30], [0.15, 46]],
      r: [0.065, 0.048, 0.036], bend: -1,
      foot: { type: 'hand', n: 3, claw: 0.035 },
    },
    extras: [
      // the thick bony dome, broad and fairly flat: the head's pink up its lower half, a freckled ochre top (build.js,
      // skin.js; a pale or flat-coloured dome read as an egg on its head, a bald scalp), a few blunt knobs of uneven size
      // bunched at the back corners of the skull (a ring of them read as a pearl headband) and two skin bumps on the snout
      { type: 'dome', t: 0.27, y: 0.085, r: [0.175, 0.118, 0.215], cap: [0.62, 0.9], color: 0xc9925e, freckle: 0x86512e,
        knobs: { n: 3, r: 0.042, len: 0.052, sizes: [1.2, 0.75, 1.0], ring: 0.97, drop: 0.4, up: 0.45, a0: 0.58, a1: 0.3, col: 0xc08a5c, tip: 0x94564c },
        nose: { n: 2, t: 0.76, r: 0.024 } },
    ],
    // signature colour: rose pink (with a tan dome)
    skin: {
      palettes: [{ base: 0xe07a9c, back: 0xa8456c, belly: 0xfcece6, mark: 0x8a2f55 }],
      pattern: 'spots', count: 40, depth: 0.42, spotR: 7, bellyStart: 0.6, bellyEnd: 0.84, // (the deep chest: a belly from the middle up looked like a white bib)
    },
    tailStiff: 0.45, // tail stiffened by bony tendons (it goes soft lying down: model.js)
    lie: { roll: -1.1 }, // asleep its head lies on its cheek, so the face shows (from above a dome in front of the curled body was an egg)
    gait: { f0: 1.15 },
    // the close-up's tricks: a bow shows the dome to the child; it sits up like a teddy (its arms are far too small for a paw)
    tricks: ['bow', 'sit'], bow: 0.65, sit: { pitch: 0.95 },
    learns: ['bonk', 'roll'], // (#111: its own trick first, the gentle bonk of a ball; then it rolls over)
    roll: { head: 1.0, lift: 0.9 }, // on its back the head turns right way up, held up off the grass (upside down the dome sank into the ground)
    voice: 'hoot',
    ballBonk: true, // its ball kick is a gentle bonk with the dome (ballplay.js)
  },

  iguanodon: {
    id: 'iguanodon',
    diet: plants,
    likes: ['fern', 'fruit'],
    favourite: 'cones', // a heap of big monkey-puzzle cones it cracks with its thumb spike (favourites.js)
    scale: 1.45, // about 10 m: as long as the Spinosaurus, much bulkier; the Brachiosaurus stays the biggest
    sq: 2.25,
    spine: [ // hips higher than the shoulders; deep, flat-sided tail
      [-2.2, 0.92, 0.014, 0.03],
      [-1.75, 0.97, 0.05, 0.13],
      [-1.3, 1.03, 0.09, 0.2],
      [-0.85, 1.09, 0.15, 0.26],
      [-0.42, 1.14, 0.25, 0.31, 0.33],
      [0.0, 1.15, 0.34, 0.34, 0.4],
      [0.45, 1.09, 0.39, 0.34, 0.47],
      [0.88, 1.0, 0.33, 0.3, 0.41],
      [1.1, 1.04, 0.22, 0.22, 0.26],
      [1.27, 1.16, 0.17, 0.17, 0.18],
      [1.4, 1.28, 0.14, 0.14, 0.14],
    ],
    hip: 5, chest: 7,
    bones: { tail: 6, spine: 2, neck: 2 },
    head: {
      len: 0.64, pitch: 12, sq: 2.3,
      st: [ // a long horse-like face, deeper than wide, carried deep all the way to a broad flat beak
        // (a narrowing round snout with a dark tip, hanging low, read as an anteater or a tapir)
        [0.0, 0.088, 0.15, 0.15],
        [0.2, 0.098, 0.175, 0.162],
        [0.42, 0.084, 0.152, 0.138],
        [0.62, 0.072, 0.13, 0.12],
        [0.8, 0.07, 0.115, 0.104],
        [0.93, 0.076, 0.084, 0.078],
        [1.0, 0.068, 0.038, 0.044],
      ],
      mouth: { hinge: 0.5, y0: -0.035, y1: -0.025, corner: 0.08, smile: 0.035, narrow: 0.9 },
      eye: { t: 0.3, y: 0.45, r: 0.054, fwd: 12 },
      beak: { t: 0.88, color: 0xb3a08c }, // (light horn, broad and flat: a dark round tip was a tapir's nose, a pink one a pig's)
      nostril: { t: 0.82, v: 0.74 },
      hatT: 0.32, hatS: 1.65, // (a hat sized by the narrow skull alone was tiny: about 1.4 × the first one)
    },
    hind: {
      at: 5, x: 0.62, y: -0.2,
      segs: [[0.46, 26], [0.48, -24], [0.25, 14]],
      r: [0.32, 0.16, 0.09, 0.082], flat: 0.62, bulge: [0.05, 0.24, 0],
      footX: 0.9,
      foot: { type: 'toes', n: 3, len: 0.2, claw: 0.03, h: 0.055, spread: 22 },
    },
    fore: { // strong arms: it walks on its hands (three hoofed middle fingers), a big thumb spike on each
      at: 7.1, x: 0.64, y: -0.45,
      segs: [[0.42, -10], [0.42, 8]],
      r: [0.17, 0.09, 0.08], flat: 0.8, bend: -1, bulge: [0, 0.06],
      foot: { type: 'stump', h: 0.06, nails: 3, nail: 0.38, flare: 1.2, thumb: { len: 0.42, r: 0.78, at: 0.55, in: 0.55, fwd: 0.75, dir: [0.15, 1, 0.6], col: 0xe6cfa2, tip: 0x6e4e36, fade: 1.8 } }, // (the spike stands up at the wrist like a little horn: the paw's twist turns it to the sky)
    },
    extras: [],
    // signature colour: plum purple, pale lilac stripes over the back
    skin: {
      palettes: [{ base: 0x9b62b0, back: 0x6a3c86, belly: 0xf5ecf2, mark: 0xe4c9ee }],
      pattern: 'stripes', gap: 30, stripeW: 10, depth: 0.4,
    },
    gait: { duty: 0.62, runUp: [2.4, 3.2] }, // walks on four legs, runs on two
    // the close-up's tricks: thumbs up (it stands up, holds one hand out at its shoulder and turns it, so the thumb spike points at the
    // sky: a hand held high pointed the spike down beside the mouth, a tusk); it sits like the Parasaurolophus
    paw: { ang: 35, out: 0.8, lean: 0.2, rear: 0.85, sink: 0.1, tuck: 1, twist: -1.1 }, sit: { pitch: 0.95 },
    learns: ['thumbs', 'flop'], // (#111: its own trick first, two thumbs up; then the flop on its side)
    voice: 'moo',
  },

  // ---- December 2026: four more after the first ten (the egg order: appended, so old saves keep theirs). Each is built from
  // the closest of the first ten and carries one big signature a three-year-old dinosaur expert knows it by ----

  allosaurus: { // (from the T. rex: slimmer, a long low head with red-orange horns over the eyes, long three-fingered arms)
    id: 'allosaurus',
    diet: meat,
    likes: ['meat', 'fish'],
    favourite: 'bone', // a giant chew bone it gnaws lying down, like a dog (favourites.js)
    scale: 1.46, // a little smaller than the T. rex
    sq: 2.25,
    spine: [
      [-2.1, 0.97, 0.012, 0.016],
      [-1.66, 1.0, 0.04, 0.055],
      [-1.22, 1.03, 0.085, 0.11, 0.115],
      [-0.8, 1.06, 0.14, 0.18, 0.19],
      [-0.4, 1.08, 0.22, 0.26, 0.28],
      [0.0, 1.08, 0.3, 0.3, 0.36],
      [0.34, 1.05, 0.34, 0.3, 0.42],
      [0.64, 1.08, 0.3, 0.28, 0.37],
      [0.86, 1.18, 0.21, 0.21, 0.25],
      [1.0, 1.31, 0.17, 0.165, 0.185],
      [1.1, 1.42, 0.15, 0.14, 0.15],
      [1.2, 1.48, 0.135, 0.125, 0.13],
    ],
    hip: 5, chest: 7,
    bones: { tail: 6, spine: 2, neck: 2 },
    head: {
      len: 0.7, pitch: 8, sq: 2.6,
      st: [ // longer, lower and narrower than the T. rex's box of a head
        [0.0, 0.13, 0.15, 0.15],
        [0.12, 0.165, 0.19, 0.2],
        [0.3, 0.17, 0.2, 0.225],
        [0.46, 0.14, 0.165, 0.2],
        [0.66, 0.118, 0.145, 0.17],
        [0.84, 0.108, 0.13, 0.145],
        [0.95, 0.09, 0.105, 0.115],
        [1.0, 0.05, 0.055, 0.065],
      ],
      mouth: { hinge: 0.22, y0: -0.04, y1: -0.035, corner: 0.1, smile: 0.045, narrow: 0.9 },
      eye: { t: 0.31, y: 0.5, r: 0.07, fwd: 26 },
      teeth: { n: 4, len: 0.04, t0: 0.46 }, // (few and small: a friendly smile)
      hatT: 0.2,
    },
    hind: {
      at: 5, x: 0.6, y: -0.06,
      segs: [[0.44, 38], [0.5, -34], [0.3, 24]],
      r: [0.32, 0.16, 0.08, 0.072], flat: 0.6, bulge: [0.07, 0.32, 0],
      footX: 0.86,
      foot: { type: 'toes', n: 3, len: 0.26, claw: 0.065, h: 0.055, spread: 26 },
    },
    fore: { // long arms with three big fingers: unlike the T. rex it CAN give a paw
      at: 7.4, x: 0.78, y: -0.45, ground: false,
      segs: [[0.3, -30], [0.28, 55]],
      r: [0.085, 0.062, 0.046], bend: -1, bulge: [0.08, 0.04],
      foot: { type: 'hand', n: 3, claw: 0.08, clawR: 0.45 },
    },
    extras: [
      // the red-orange horns in front of the eyes: blunt, round knobs (its signature), and a low ridge down the snout
      { type: 'horns', list: [{ t: 0.4, x: 0.1, y: 0.2, dir: [0.3, 1, 0.25], len: 0.13, r: 0.06, col: 0xf0602a, tip: 0xffa23a, blunt: true }] },
      { type: 'lumps', list: [{ t: 0.62, x: 0.06, y: 0.15, r: [0.035, 0.03, 0.1], v: 0.97 }] },
    ],
    // signature colour: charcoal with bright yellow stripes (a bumblebee), a pale yellow belly
    skin: {
      palettes: [{ base: 0x58606c, back: 0x363c46, belly: 0xfbeeb4, mark: 0xf5c518 }],
      pattern: 'stripes', gap: 26, stripeW: 9, depth: 0.5,
    },
    // the close-up's tricks: it gives a paw (a big three-fingered hand up and out) and sits up
    paw: { arm: [2.5, 0.3, 1.2], rear: 0.4, lean: 0.25 }, sit: { pitch: 1.0 },
    learns: ['clap', 'flop'], // (its own trick first: it claps its hands; then it flops on its side)
    voice: 'growl',
  },

  styracosaurus: { // (from the Triceratops: a frill crowned with six long spikes, one big horn on the nose, no brow horns)
    id: 'styracosaurus',
    diet: plants,
    likes: ['fern', 'fruit'],
    favourite: 'stump', // a scratching stump it rubs its side on like a bear (favourites.js)
    scale: 1.15, // a little smaller than the Triceratops
    sq: 2.3,
    spine: [
      [-1.04, 0.4, 0.03, 0.035],
      [-0.84, 0.52, 0.09, 0.1],
      [-0.62, 0.7, 0.17, 0.18],
      [-0.4, 0.87, 0.26, 0.25, 0.27],
      [-0.18, 0.99, 0.35, 0.3, 0.35],
      [0.0, 1.05, 0.42, 0.33, 0.42],
      [0.4, 1.03, 0.5, 0.36, 0.5],
      [0.8, 0.97, 0.45, 0.33, 0.46],
      [1.04, 0.92, 0.32, 0.26, 0.32],
      [1.2, 0.89, 0.24, 0.2, 0.22],
    ],
    hip: 5, chest: 7,
    bones: { tail: 4, spine: 2, neck: 1 },
    head: {
      len: 0.7, pitch: 20, sq: 2.4,
      st: [
        [0.0, 0.2, 0.21, 0.2],
        [0.15, 0.24, 0.25, 0.24],
        [0.36, 0.225, 0.235, 0.235],
        [0.58, 0.16, 0.18, 0.2],
        [0.78, 0.115, 0.145, 0.165],
        [0.9, 0.08, 0.1, 0.14],
        [0.97, 0.05, 0.05, 0.14],
        [1.0, 0.02, 0.008, 0.125],
      ],
      mouth: { hinge: 0.46, y0: -0.08, y1: -0.055, corner: 0.08, smile: 0.03, narrow: 0.88, jawEnd: 0.92, hook: 0.07 },
      eye: { t: 0.4, y: 0.42, r: 0.062, fwd: 12 },
      beak: { t: 0.88, color: 0xe2c6b0 },
      nostril: { t: 0.8, v: 0.7 },
      hatT: 0.34, hatLift: 0.3,
      hatPerch: ['frill', 'frillBack'],
    },
    hind: {
      at: 5, x: 0.5, y: -0.1,
      segs: [[0.5, 20], [0.5, -18]],
      r: [0.35, 0.165, 0.13], flat: 0.72, bulge: [0.04, 0.1],
      foot: { type: 'stump', h: 0.1, nails: 3 },
    },
    fore: {
      at: 7, x: 0.58, y: -0.2,
      segs: [[0.42, -14], [0.42, 12]],
      r: [0.26, 0.135, 0.115], flat: 0.72, bend: -1, bulge: [0, 0.08],
      foot: { type: 'stump', h: 0.1, nails: 3 },
    },
    extras: [
      // a shorter, rounder shield than the Triceratops', a golden rim, and the crown: six long spikes out of the rim (cream, yellow tips)
      { type: 'frill', t: 0.16, len: 0.46, tilt: 50, dish: -14, span: 112, thick: 0.06, wide: 1.0, rim: 0xe8a23a, spot: 0x8a2450, spotW: 0.3,
        spikes: { at: [0.08, 0.32, 0.56], sizes: [1.1, 1.0, 0.82], len: 0.5, r: 0.064, up: 0.35, col: 0xfff2d2, tip: 0xffb300, fade: 0.9 } },
      // one big straight horn on the nose; no brow horns, only two small bumps
      { type: 'horns', list: [
        { t: 0.75, x: 0, y: 0.15, dir: [0, 1, 0.32], len: 0.42, r: 0.075, sym: false },
        { t: 0.36, x: 0.12, y: 0.205, dir: [0.4, 0.8, 0.3], len: 0.06, r: 0.04, blunt: true },
      ] },
    ],
    // signature colour: raspberry red (and its crown of cream spikes with yellow tips)
    skin: {
      palettes: [{ base: 0xc23c6e, back: 0x8a2450, belly: 0xfbe8ee, mark: 0x6e1a40 }],
      pattern: 'spots', count: 50, depth: 0.42, spotR: 7,
    },
    scarfAt: 0.78, ringAt: -0.75,
    glow: 0xff7a1a, // (its own trick: the spikes of the crown light up)
    paw: { ang: 160, out: 0.7, lean: 0.2, rear: 0.6, sink: 0, tuck: 1 }, sit: { pitch: 0.95 },
    learns: ['crown', 'flop'], jump: { stomp: true, rear: 0.35 }, flop: { flat: true }, // (its own trick first: it shows the child its crown)
    voice: 'bellow',
  },

  diplodocus: { // (from the Brachiosaurus: the neck held level and forward, hips higher than the shoulders, a very long whip tail)
    id: 'diplodocus',
    diet: plants,
    likes: ['fern', 'fruit'],
    favourite: 'leafpile', // a pile of autumn leaves its tail swishes through (favourites.js)
    scale: 1.3,
    sq: 2.15,
    spine: [ // a long whip of a tail, the back highest over the hips, a long neck held out level
      [-3.1, 0.58, 0.007, 0.009],
      [-2.7, 0.63, 0.016, 0.02],
      [-2.3, 0.7, 0.032, 0.038],
      [-1.9, 0.78, 0.058, 0.066],
      [-1.5, 0.88, 0.095, 0.105],
      [-1.1, 0.98, 0.15, 0.16],
      [-0.6, 1.1, 0.25, 0.26, 0.27],
      [-0.22, 1.16, 0.35, 0.33, 0.36],
      [0.0, 1.17, 0.4, 0.36, 0.42],
      [0.4, 1.13, 0.44, 0.38, 0.48],
      [0.8, 1.05, 0.4, 0.35, 0.44],
      [1.08, 1.06, 0.26, 0.25, 0.28],
      [1.4, 1.12, 0.185, 0.175, 0.195],
      [1.75, 1.2, 0.145, 0.135, 0.145],
      [2.1, 1.33, 0.12, 0.112, 0.118],
      [2.42, 1.44, 0.105, 0.098, 0.102],
    ],
    hip: 8, chest: 10,
    bones: { tail: 8, spine: 2, neck: 5 },
    head: {
      len: 0.52, pitch: 22, sq: 2.3,
      st: [ // a long low head with a rounded snout
        [0.0, 0.1, 0.105, 0.105],
        [0.22, 0.125, 0.145, 0.115],
        [0.42, 0.118, 0.13, 0.108],
        [0.66, 0.102, 0.095, 0.094],
        [0.88, 0.098, 0.07, 0.084],
        [1.0, 0.058, 0.038, 0.056],
      ],
      mouth: { hinge: 0.5, y0: -0.035, y1: -0.03, corner: 0.08, smile: 0.045, narrow: 0.92 },
      eye: { t: 0.3, y: 0.36, r: 0.068, fwd: 14 },
      nostril: { t: 0.42, v: 0.9 },
      hatT: 0.32,
    },
    hind: {
      at: 8, x: 0.5, y: -0.1,
      segs: [[0.6, 10], [0.58, -8]],
      r: [0.35, 0.165, 0.14], flat: 0.75, bulge: [0, 0.06],
      foot: { type: 'stump', h: 0.11, nails: 3 },
    },
    fore: {
      at: 10, x: 0.52, y: -0.15,
      segs: [[0.52, -6], [0.5, 6]],
      r: [0.27, 0.14, 0.125], flat: 0.75, bend: -1, bulge: [0, 0.04],
      foot: { type: 'stump', h: 0.1, nails: 1, nail: 0.34 },
    },
    extras: [
      // a row of small orange spines along the middle of the back, from the neck down the tail (big on a baby too)
      { type: 'armor', rows: 22, f0: 13.3, f1: 2.6, angles: [0], size: 0.055, spiky: true, spikeLen: 2.3, lift: 0.4, sweep: 0.35, color: 0xf08a2a, tipColor: 0xffc24a },
    ],
    // signature colour: warm elephant grey with darker bands (the Brachiosaurus is slate blue)
    skin: {
      palettes: [{ base: 0x9d968e, back: 0x6e675f, belly: 0xf4eee2, mark: 0x5a544d }],
      pattern: 'bands', gap: 30, depth: 0.42,
    },
    ringAt: 1.3, // (the swim ring round the back of its head: its spines run all down the neck)
    eat: { nose: 62 },
    gait: { f0: 0.62, lift: 0.14 },
    paw: { ang: 150, out: 0.6, lean: 0.25, rear: 0.3, sink: 0.3 }, sit: { pitch: 0.7 },
    learns: ['swish', 'flop'], jump: { stomp: true, rear: 0.25 }, flop: { flat: true }, // (its own trick first: the tail swish)
    voice: 'rumble',
  },

  corythosaurus: { // (from the Parasaurolophus: a round half-moon helmet crest instead of the long tube)
    id: 'corythosaurus',
    diet: plants,
    likes: ['fruit', 'fern'],
    favourite: 'blossom', // a blossom tree: petals shower down on it, a happy sneeze (favourites.js)
    scale: 1.28,
    sq: 2.2,
    spine: [
      [-2.0, 0.85, 0.014, 0.03],
      [-1.6, 0.92, 0.045, 0.12],
      [-1.2, 1.0, 0.08, 0.19],
      [-0.8, 1.06, 0.12, 0.25],
      [-0.4, 1.1, 0.2, 0.29, 0.3],
      [0.0, 1.1, 0.29, 0.31, 0.36],
      [0.4, 1.04, 0.33, 0.31, 0.41],
      [0.8, 0.98, 0.29, 0.27, 0.36],
      [1.0, 1.06, 0.19, 0.2, 0.24],
      [1.14, 1.2, 0.14, 0.15, 0.16],
      [1.24, 1.34, 0.115, 0.12, 0.12],
      [1.34, 1.43, 0.105, 0.105, 0.105],
    ],
    hip: 5, chest: 7,
    bones: { tail: 6, spine: 2, neck: 3 },
    head: {
      len: 0.52, pitch: 22, sq: 2.3,
      st: [ // a shorter face than the Parasaurolophus', ending in a broad duck bill
        [0.0, 0.1, 0.11, 0.11],
        [0.2, 0.112, 0.13, 0.12],
        [0.45, 0.098, 0.11, 0.1],
        [0.66, 0.09, 0.082, 0.084],
        [0.84, 0.115, 0.054, 0.062],
        [0.95, 0.12, 0.036, 0.045],
        [1.0, 0.085, 0.015, 0.024],
      ],
      mouth: { hinge: 0.5, y0: -0.038, y1: -0.022, corner: 0.08, smile: 0.04, narrow: 0.92 },
      eye: { t: 0.3, y: 0.42, r: 0.056, fwd: 12 },
      beak: { t: 0.86, color: 0x2a5c6a },
      nostril: { t: 0.8, v: 0.72 },
      hatT: 0.2, hatS: 1.2,
    },
    hind: {
      at: 5, x: 0.62, y: -0.2,
      segs: [[0.44, 26], [0.46, -24], [0.24, 14]],
      r: [0.27, 0.135, 0.075, 0.068], flat: 0.62, bulge: [0.05, 0.24, 0],
      footX: 0.9,
      foot: { type: 'toes', n: 3, len: 0.17, claw: 0.03, h: 0.05, spread: 24 },
    },
    fore: {
      at: 7.1, x: 0.62, y: -0.5,
      segs: [[0.38, -8], [0.4, 6]],
      r: [0.13, 0.07, 0.06], flat: 0.8, bend: -1,
      foot: { type: 'stump', h: 0.05, nails: 2, nail: 0.4, flare: 1.25 },
    },
    extras: [
      // the round half-moon helmet on top of the head (a flat, tall, rounded crest, bright orange-red), big on a baby too
      { type: 'crest', path: [[0.31, 0.05], [0.15, 0.37], [-0.05, 0.13]], r0: 0.1, r1: 0.11, flat: 0.42, taper: 0.22, color0: 0x2fb0cf, color: 0xf2552c, blend: 0.3, grow: 0.62 },
    ],
    // signature colour: turquoise (with an orange-red helmet)
    skin: {
      palettes: [{ base: 0x2fb0cf, back: 0x1a7896, belly: 0xeef8f2, mark: 0x135f78 }],
      pattern: 'stripes', gap: 30, stripeW: 9, depth: 0.4,
    },
    gait: { duty: 0.6, runUp: [2.6, 3.4] },
    paw: { ang: 160, out: 0.7, lean: 0.2, rear: 0.85, sink: 0.1, tuck: 1 }, sit: { pitch: 0.95 },
    learns: ['trumpet', 'flop', 'roll'], // (its own trick first: it trumpets through its helmet)
    voice: 'toot',
  },

  // ---- December 2026, the second wave: two more after the first fourteen (appended: the live park gets them as its next eggs) ----

  dilophosaurus: { // (from the Allosaurus, slimmer, no feathers: a long low head with TWO thin crests. No neck frill and no
    // spitting: those are a film's, not the animal's, and would copy a film character)
    id: 'dilophosaurus',
    diet: meat,
    likes: ['fish', 'meat'], // (it may well have fished: the fish first, so it is the meat-eater that wishes for fish)
    favourite: 'stones', // singing stepping stones: it hops along them, each one chimes a higher note (favourites.js)
    scale: 1.3, // about 7 m: longer than the raptor, slimmer and smaller than the Allosaurus
    sq: 2.25,
    spine: [
      [-2.15, 0.98, 0.01, 0.014],
      [-1.7, 1.0, 0.035, 0.045],
      [-1.24, 1.03, 0.07, 0.09, 0.095],
      [-0.8, 1.05, 0.12, 0.15, 0.16],
      [-0.4, 1.07, 0.19, 0.22, 0.24],
      [0.0, 1.07, 0.25, 0.25, 0.3],
      [0.32, 1.05, 0.28, 0.25, 0.34],
      [0.6, 1.08, 0.24, 0.23, 0.3],
      [0.8, 1.2, 0.15, 0.15, 0.17],
      [0.93, 1.36, 0.115, 0.115, 0.12],
      [1.02, 1.52, 0.1, 0.1, 0.1],
      [1.12, 1.63, 0.095, 0.092, 0.092],
    ],
    hip: 5, chest: 7,
    bones: { tail: 6, spine: 2, neck: 3 },
    head: {
      len: 0.62, pitch: 10, sq: 2.4,
      st: [ // long, low and narrow, with the little kink in the upper jaw behind the nose
        [0.0, 0.095, 0.1, 0.1],
        [0.14, 0.115, 0.125, 0.125],
        [0.3, 0.11, 0.12, 0.125],
        [0.48, 0.085, 0.092, 0.1],
        [0.66, 0.068, 0.072, 0.085],
        [0.75, 0.062, 0.062, 0.08],
        [0.85, 0.066, 0.068, 0.078],
        [0.95, 0.056, 0.056, 0.064],
        [1.0, 0.03, 0.028, 0.038],
      ],
      mouth: { hinge: 0.22, y0: -0.03, y1: -0.024, corner: 0.1, smile: 0.045, narrow: 0.9 },
      eye: { t: 0.3, y: 0.5, r: 0.064, fwd: 24 },
      teeth: { n: 4, len: 0.03, t0: 0.5 }, // (few and small: a friendly smile)
      nostril: { t: 0.9, v: 0.8 },
      hatT: 0.08, // (behind its crests: the fit slides a wide hat back further, or lets it touch them a little)
    },
    hind: {
      at: 5, x: 0.6, y: -0.08,
      segs: [[0.42, 38], [0.5, -34], [0.3, 24]],
      r: [0.27, 0.13, 0.065, 0.058], flat: 0.6, bulge: [0.06, 0.3, 0],
      footX: 0.86,
      foot: { type: 'toes', n: 3, len: 0.24, claw: 0.055, h: 0.05, spread: 26 },
    },
    fore: {
      at: 7.3, x: 0.78, y: -0.42, ground: false,
      segs: [[0.24, -36], [0.24, 45]],
      r: [0.068, 0.052, 0.038], bend: -1, bulge: [0.08, 0.04],
      foot: { type: 'hand', n: 3, claw: 0.06, clawR: 0.45 },
    },
    extras: [
      // its signature: two thin crests side by side along the top of the head, from the nose to behind the eyes, tallest at
      // the back; red with a white rim (big on a baby too: `grow`)
      { type: 'fins', list: [{ t: 0.6, x: 0.034, y: 0.096, y1: 0.05, len: 0.43, h: 0.2, lean: 0.22, color: 0xff4a32, base: 0xe0362a, rim: 0xfff6e8, rimW: 0.2,
        outline: [[-0.5, 0], [-0.47, 0.62], [-0.36, 0.95], [-0.2, 1.0], [0.02, 0.8], [0.26, 0.48], [0.5, 0.04]], name: 'plate', grow: 0.7 }] },
    ],
    // signature colour: chartreuse with dark stripes, a cream belly
    skin: {
      palettes: [{ base: 0xb3c832, back: 0x6f8a1c, belly: 0xfbf6d6, mark: 0x2f3a12 }],
      pattern: 'stripes', gap: 24, stripeW: 7, depth: 0.45,
    },
    glow: 0xffd84a, // (the crest dance: its crests flash, model.js `glow`)
    // the close-up's tricks: it gives a paw (its arm held out) and sits up
    paw: { arm: [2.3, 0.25, 1.25], rear: 0.4, lean: 0.25 }, sit: { pitch: 1.0 },
    learns: ['crests', 'flop'], // (its own trick first: the crest dance; then it flops on its side)
    voice: 'trill',
  },

  therizinosaurus: { // (a new body plan on the biped rig: upright, a round pot belly, a long neck, a small beaked head, long arms
    // with three giant dark claws for pulling down branches, never shown as a threat; a coat of soft fluff)
    id: 'therizinosaurus',
    diet: plants,
    likes: ['fruit', 'fern'],
    favourite: 'fruittree', // a springy fruit tree: it hooks a branch down with a claw, munches, lets go … boing (favourites.js)
    scale: 1.36, // about 9 m, and tall
    sq: 2.2,
    spine: [ // a short tail; the body tipped up from the hips; the belly hangs forward (halfHeightDown) like a pot
      [-1.5, 0.66, 0.012, 0.02],
      [-1.18, 0.75, 0.045, 0.07],
      [-0.86, 0.84, 0.09, 0.12],
      [-0.52, 0.93, 0.16, 0.2, 0.2],
      [-0.22, 1.01, 0.27, 0.28, 0.32],
      [0.04, 1.08, 0.36, 0.33, 0.44],
      [0.24, 1.25, 0.4, 0.3, 0.52],
      [0.38, 1.47, 0.32, 0.26, 0.38],
      [0.47, 1.68, 0.2, 0.19, 0.22],
      [0.56, 1.88, 0.15, 0.145, 0.15],
      [0.65, 2.06, 0.125, 0.12, 0.125],
      [0.76, 2.2, 0.112, 0.108, 0.11],
    ],
    hip: 5, chest: 7,
    bones: { tail: 5, spine: 2, neck: 3 },
    head: {
      len: 0.46, pitch: 12, sq: 2.3,
      st: [ // small and rounded, ending in a toothless beak
        [0.0, 0.088, 0.095, 0.095],
        [0.18, 0.104, 0.118, 0.11],
        [0.38, 0.096, 0.106, 0.104],
        [0.6, 0.074, 0.078, 0.084],
        [0.8, 0.058, 0.058, 0.066],
        [0.94, 0.042, 0.04, 0.048],
        [1.0, 0.022, 0.02, 0.028],
      ],
      mouth: { hinge: 0.45, y0: -0.03, y1: -0.022, corner: 0.08, smile: 0.04, narrow: 0.9 },
      eye: { t: 0.32, y: 0.42, r: 0.062, fwd: 18 },
      beak: { t: 0.84, color: 0xa89078 }, // (light horn: a dark round tip read as a dog's nose from the front)
      nostril: { t: 0.8, v: 0.74 },
      hatT: 0.26,
    },
    hind: {
      at: 5, x: 0.62, y: -0.1,
      segs: [[0.42, 28], [0.44, -26], [0.24, 16]],
      r: [0.33, 0.17, 0.09, 0.082], flat: 0.62, bulge: [0.05, 0.26, 0],
      footX: 0.88,
      foot: { type: 'toes', n: 3, len: 0.2, claw: 0.045, h: 0.055, spread: 24 },
    },
    fore: { // long arms hanging in front of the belly; three giant claws, dark, gently curved, resting down
      at: 7.0, x: 0.8, y: -0.22, ground: false,
      segs: [[0.42, 8], [0.42, 34]],
      r: [0.1, 0.075, 0.055], bend: -1, bulge: [0.1, 0.05],
      foot: { type: 'hand', n: 3, claw: 0.4, clawR: 0.58, clawBaby: 1.1 }, // (its signature: as big on a baby, for its size)
      fold: [0.4, -0.2],
    },
    extras: [
      // a shaggy coat: soft pointed tufts of fluff down the neck and back and along the top of the tail
      { type: 'feathers', low: true, n: 22, f0: 10.2, f1: 1.6, th: 0, plane: 'up', len: 0.15, len0: 0.9, len1: 0.6, wid: 0.13, back: 1.4, out: 0.3, tip: 0.15, cols: [0xb98a52, 0xd2aa6e, 0xe8cf9a] },
      { type: 'feathers', low: true, n: 12, f0: 9.8, f1: 4.0, th: 1.0, sym: true, len: 0.13, wid: 0.12, back: 1.3, out: 0.4, tip: 0.15, cols: [0xc49a60, 0xdcbc84, 0xefdcb0] },
      // russet feathers on its head and down the back of its neck: a shaggy russet crown
      { type: 'feathers', n: 8, f0: 11.0, f1: 9.3, th: 0, plane: 'up', len: 0.17, len0: 1.0, len1: 0.7, wid: 0.13, back: 1.2, out: 0.5, tip: 0.15, cols: [0x8e3a1e, 0xb04a26, 0xcc6634] },
      { type: 'plume', n: 11, t: 0.36, dt: 0.32, y: 0.084, len: 0.19, wid: 0.07, a0: 10, a1: 40, splay: 0.45, cols: [0x8e3a1e, 0xb5502a, 0xdc7a40] },
    ],
    // signature colour: soft cream-ochre, a cream belly, russet on the head
    skin: {
      palettes: [{ base: 0xd8b070, back: 0xa87840, belly: 0xf6e4c0, mark: 0x9a6a36 }],
      pattern: 'spots', count: 26, depth: 0.3, spotR: 6, bellyStart: 0.62, bellyEnd: 0.88,
    },
    tailStiff: 0.3,
    gait: { f0: 1.0 },
    // the close-up's tricks: one long arm held out to the side, the big claws hanging down from the hand (offered, never raised), and it sits
    paw: { arm: [1.15, 0.15, 1.15], rear: 0.15, lean: 0.2, other: 0.15 }, sit: { pitch: 0.66, arms: [0.3, 0.45] }, seat: { arms: [-0.3, 0.2] } /* (in the seesaw's tub it leans far back: the hands lower still, so the claws stay down at its tummy, review 27 Dec 2026) */, // (sitting up: the hands rest low on its tummy, the claws never up by its face; a little more lean back to show it sits, #83)
    learns: ['tummy', 'flop'], // (its own trick first: the tummy scratch; then it flops on its side)
    voice: 'chuff',
  },
};

for (const s of Object.values(SPECIES)) s._maxW = Math.max(...s.spine.map((r) => r[2]));

export const SPECIES_IDS = Object.keys(SPECIES);

const lerp = (a, b, t) => a + (b - a) * t;

/**
 * Morph an adult spec into a younger one. age 0 = hatchling, 1 = adult.
 * Babies get a bigger head and eyes, shorter snout/tail/neck, chubbier body.
 * Signature features (frill, plates, sail, armour, feathers) stay big enough to tell the
 * species at a glance; only what really grew late is small: horns are stubs, the
 * Parasaurolophus crest is a low bump and the Ankylosaurus club is a tiny knob.
 */
export function applyAge(spec, age) {
  const a = Math.min(1, Math.max(0, age));
  if (a >= 0.999) return spec;
  const k = 1 - a; // babyness
  const s = structuredClone(spec);
  const hipZ = spec.spine[spec.hip][0];
  const chest = spec.spine[spec.chest];
  const tailK = lerp(1, 0.68, k), neckK = lerp(1, 0.72, k), fat = lerp(1, 1.16, k);
  s.spine = spec.spine.map((r, i) => {
    const o = r.slice();
    if (i < spec.hip) o[0] = hipZ + (r[0] - hipZ) * tailK;
    if (i > spec.chest) { o[0] = chest[0] + (r[0] - chest[0]) * neckK; o[1] = chest[1] + (r[1] - chest[1]) * neckK; }
    const end = i === 0 ? 1 : fat;
    o[2] *= end; o[3] *= end; if (o[4] != null) o[4] *= end;
    return o;
  });
  const hk = lerp(1, 1.5, k); // head grows relative to body
  const snout = lerp(1, 0.8, k);
  s.head.len = spec.head.len * hk * snout;
  s.head.st = spec.head.st.map((r) => [r[0], r[1] * hk, r[2] * hk * lerp(1, 1.06, k), (r[3] ?? r[2]) * hk]);
  s.head.mouth.y0 *= hk; s.head.mouth.y1 *= hk;
  s.head.eye.r = spec.head.eye.r * hk * lerp(1, 1.18, k);
  if (s.head.hatLift) s.head.hatLift *= lerp(1, 0.5, k); // (short baby horns hold less up: a hat lifted far between them just floats)
  if (spec.neckGrow) s.neckGrow = Object.fromEntries(Object.entries(spec.neckGrow).map(([id, g]) => [id, lerp(g, 1, k)])); // (neck wear grows into its size: outfits.js fitNeck)
  if (s.head.teeth) { s.head.teeth.len *= lerp(1, 0.7, k) * hk; }
  for (const limb of [s.hind, s.fore]) {
    if (!limb) continue;
    limb.r = limb.r.map((r) => r * lerp(1, 1.22, k));
    if (limb.foot.claw) limb.foot.claw *= lerp(1, limb.foot.clawBaby ?? 0.8, k); // (clawBaby: the Therizinosaurus' giant claws stay its signature)
    if (limb.foot.sickle) limb.foot.sickle *= lerp(1, 0.75, k);
    if (limb.ground === false) limb.segs = limb.segs.map(([l, ang]) => [l * lerp(1, 1.1, k), ang]);
    if (limb.wing) { limb.wing.len *= lerp(1, 0.7, k); limb.wing.wid *= lerp(1, 1.15, k); } // downy stubs
    if (limb.foot.thumb) limb.foot.thumb.len *= lerp(1, 0.55, k); // (#111: the Iguanodon's thumb spike grew late: a stub on a baby)
  }
  const ek = lerp(1, 0.45, k);
  s.extras = (spec.extras ?? []).map((e) => {
    const o = structuredClone(e);
    if (o.type === 'horns') o.list.forEach((h) => { h.len *= ek * hk; h.r *= lerp(1, 0.8, k) * hk; h.x *= hk; h.y *= hk; });
    if (o.type === 'lumps') o.list.forEach((l) => { l.x *= hk; l.y *= hk; l.r = l.r.map((q) => q * hk * lerp(1, 0.8, k)); });
    if (o.type === 'frill') { o.len *= lerp(1, 0.72, k) * hk; o.thick *= hk; if (o.studs) o.studs *= hk * 0.8; if (o.spikes) { o.spikes.len *= hk * lerp(1, 0.55, k); o.spikes.r *= hk * lerp(1, 0.85, k); } } // (a baby's crown: short, still six)
    if (o.type === 'plates') { o.size *= lerp(1, 0.8, k); o.wide = (o.wide ?? 1) * lerp(1, 1.15, k); o.min = lerp(o.min ?? 0.2, 0.4, k); }
    if (o.type === 'tailSpikes') { o.len *= ek; o.r *= lerp(1, 0.7, k); }
    if (o.type === 'club') o.r *= lerp(1, 0.34, k);
    if (o.type === 'armor') { o.size *= lerp(1, 1.08, k); if (o.spikeLen) o.spikeLen *= lerp(1, 0.6, k); }
    if (o.type === 'sail') o.h *= lerp(1, 0.62, k);
    if (o.type === 'crest') {
      // hatchlings only have a low bump where the tube will grow
      const g = lerp(1, o.grow ?? 0.26, k); // (grow: how much of it a hatchling has; the Corythosaurus' helmet stays a clear half-moon)
      o.path = o.path.map(([z, y], i) => (i === 0 ? [z * hk * snout, y * hk] : [lerp(o.path[0][0] * snout, z, g) * hk, lerp(o.path[0][1], y, g) * hk]));
      o.r0 *= hk * lerp(1, 0.9, k); o.r1 *= hk * lerp(1, 1.1, k);
    }
    if (o.type === 'fins') o.list.forEach((f) => { f.h *= lerp(1, f.grow ?? 0.45, k) * hk; f.len *= hk * snout; f.x *= hk; f.y *= hk; if (f.y1 != null) f.y1 *= hk; }); // (grow: how tall a baby's are; the Dilophosaurus' twin crests stay clear)
    if (o.type === 'quills') o.len *= lerp(1, 0.7, k);
    if (o.type === 'feathers') { o.len *= lerp(1, 0.75, k); o.wid *= lerp(1, 1.2, k); }
    if (o.type === 'fan') o.wid *= lerp(1, 0.8, k);
    if (o.type === 'plume') { o.y *= hk; o.len *= lerp(1, 0.8, k) * hk; o.wid *= hk; }
    if (o.type === 'dome') { // (#111: the dome is the Pachycephalosaurus' signature: a baby keeps a clear one, flatter)
      o.y *= hk * lerp(1, 1.12, k); o.r = [o.r[0] * hk * lerp(1, 0.85, k), o.r[1] * hk * lerp(1, 0.78, k), o.r[2] * hk * lerp(1, 0.85, k)]; // (higher: a baby's skull is taller)
      if (o.knobs) { o.knobs.r *= hk * lerp(1, 0.8, k); o.knobs.len *= hk * lerp(1, 0.8, k); }
      if (o.nose) o.nose.r *= hk * lerp(1, 0.8, k);
    }
    return o;
  });
  s.scale = spec.scale * lerp(1, 0.5, k);
  s._maxW = spec._maxW * fat;
  return s;
}
