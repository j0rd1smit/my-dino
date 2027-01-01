// Wishes: the heart of the game loop (notes/game-loop.md).
//
// One dinosaur wants one thing and shows it in a thought bubble that stays over
// its head. The child works out what the picture means and does it for THAT
// dinosaur: a star and growth for it. A wish nobody fulfils sorts itself out
// after a while, without a reward and without a sad face.
//
//  - never more than one wish while there is a single dinosaur, never more than
//    two otherwise (a squabble or an ouch counts as one of them);
//  - quiet stretches in between, so free play is never nagged;
//  - the youngest dinosaur asks most often: babies need more care, and raising
//    the baby is how the next egg is earned (in a park with two babies, #186: both).
//
// Kinds:  food (item = a food it likes)   cuddle   play (item = a toy)   sleepy   outfit (item = a hat it is not wearing)
//         place (item = its favourite decoration, which has been tidied away)   teeth (after a meal: a toothbrush)
//         trick (item = 'paw' | 'sit' | 'spin' | 'speak' | 'bow' | 'roll' | 'jump' | 'flop': one this dinosaur knows, dino/tricks.js)   wash (it is muddy: the sponge)
//         game (item = a table game he has: 'memory', 'whois', 'hide' …; its menu picture in the bubble, #217)
// Who fulfils them:
//   food    Actor (eating food that was given to it) · Visit (feeding by hand)
//   cuddle  Actor.pet · Visit.rubbing
//   play    the toys in world/items.js and Actor (kick, pop, fetch, bounce)
//   sleepy  Game.setNight (the moon); its star is paid when it wakes up: Actor.wakeUp → woke (#62)
//   outfit  Game.wear
//   place   Decor.add → Favourites.placed (that decoration is put in the park)
//   teeth   Visit (brushing in the close-up)
//   trick   Visit.trick (the picture in the close-up's play row, or a gesture)
//   wash    Visit (the sponge in the close-up scrubs the last patch of mud off: dino/mud.js)
//   game    Table._payEnd (that game played with it, a reasonable try: scenes/table.js) · HideSeek._end (scenes/games/hide.js);
//           no try (left early, walked away, mashed) drops it: drop(), #239
import { t, dinoText } from '../engine/i18n.js';
import { favouriteOf } from './favourites.js';
import { knownTricks, trickFor } from './tricks.js';

const rand = (a, b) => a + Math.random() * (b - a);
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

/** Seconds a wish waits for the child before the dinosaur helps itself. */
export const WISH_TIME = 90;
/**
 * The first wishes of a new game, in this order; each brings its button if it is not there yet
 * (`save.intro` counts how many have been asked). Play comes before the cuddle: feeding and
 * stroking alone is thin (owner play-test). Nothing here can block: a wish that is ignored
 * ends after INTRO_TIME, and every button also arrives by the clock (LATEST).
 */
const INTRO = [['food', 'food'], ['toys', 'play'], ['visit', 'cuddle']];
const INTRO_TIME = 40;
/** Seconds of play after which a button is there whatever happened (never stuck on a step). */
const LATEST = { food: 0, toys: 40, visit: 80, night: 150, look: 240, dress: 420, place: 600 };
/**
 * Toys a dinosaur can wish for (if they are in the toy box): every one of them (owner, December 2026). Each is answered the
 * same way, by taking it out of the pocket (Game.useItem → brought): music is a dance, the rest come into the park.
 */
/**
 * A game wish (#217, notes/games/pt3/economy.md R1): at most one per GAME_WISH_GAP seconds of park play (`save.playT`;
 * `save.games.wishAt` the last), never in the first GAME_WISH_IN seconds of a visit, one pick in 1 / GAME_WISH_P when it may
 * come; never at night, with a box waiting, or when the table cannot open.
 */
export const GAME_WISH_GAP = 600, GAME_WISH_IN = 120, GAME_WISH_P = 0.1;
const WISH_TOYS = ['ball', 'bubbles', 'stick', 'trampoline', 'frisbee', 'drum', 'kite', 'music', 'tugrope', 'bigball', 'sandpit', 'seesaw', 'sprinkler', 'hulahoop', 'bowling', 'ballpit'];

export class Wishes {
  constructor(game) {
    this.game = game;
    this.list = [];
    this.gap = game.save.intro < INTRO.length ? 2.5 : 8; // seconds until the next wish may come (a new game: at once)
    this.sessT = 0; // seconds of play since the game was opened (nobody is sleepy in the first minute)
    this.slept = false; // one sleepy wish a day
    this.done = 0; // fulfilled by the child this session
  }

  get K() { return this.game.careK ?? 1; }
  /**
   * How long this day has lasted (nobody gets sleepy in the morning). Kept in the save: play
   * sessions are three to five minutes, and a day that started again with every visit would
   * never reach its evening.
   */
  get dayT() { return this.game.save.dayT ?? 0; }
  set dayT(v) { this.game.save.dayT = v; }
  of(actor) { return this.list.find((w) => w.actor === actor) ?? null; }

  /** How many things may be asked at once. */
  get max() { return this.game.actors.filter((a) => !a.removed).length <= 1 ? 1 : 2; }

  /**
   * Things asked right now: wishes, and a squabble, an ouch or a pile each count as one.
   * Thirsty flowers do not (owner on #58: "water does not count as asked", #73): the can stands
   * beside them and the rain waters them anyway, so they never hold a wish back.
   */
  get asked() {
    const G = this.game;
    return this.list.length + (G.squabble ? 1 : 0) + G.actors.filter((a) => a.data.ouch).length + G.items.poops.filter((p) => p.phase === 'sit').length;
  }

  /** May this kind of wish be asked yet? (The bar grows with the child: see Game.opened.) */
  _can(kind) {
    const G = this.game;
    if (kind === 'food') return G.opened('food');
    if (kind === 'cuddle') return G.opened('visit');
    if (kind === 'play') return G.opened('toys') && this._toys().length > 0;
    if (kind === 'sleepy') return G.opened('night') && !this.slept && this.dayT > 240 && this.sessT > 60;
    if (kind === 'wash') return G.opened('visit');
    if (kind === 'game') {
      const S = G.save;
      if (G.labOn?.('games') || !G.table || this.sessT < GAME_WISH_IN || (S.playT ?? 0) - (S.games?.wishAt ?? -1e9) < GAME_WISH_GAP) return false;
      // (the stage free for the table: not at night, nor with a box flying or waiting, on the way elsewhere, in a scene or a
      // show: director.js STAGE.table; nor with a nest waiting here, nor before the games button has come)
      if (G.here?.pending || !G.gamesOn?.() || !G.director.free('table')) return false;
      return this._games().some((k) => k !== S.games?.wishK); // (never the game asked for last: when that is the only one ready, none this time)
    }
    return false;
  }

  /**
   * The table's games he has (in his park: the lab's are a lab) whose bubble picture is ready. A game's picture is its
   * menu picture on its tile (Table.giftPic), made once a page, one a call (a snapshot of a dinosaur can cost a slow
   * tablet 100 ms); it is drawn again half a second after it is made (one may finish later), and a bubble keeps the
   * picture it was first drawn with: a game is wished for once its picture is a second old.
   */
  _games() {
    const G = this.game, m = (this.pics ??= new Map());
    let made = false;
    return G.table.games().filter((k) => {
      let e = m.get(k);
      if (!e && !made) { made = true; m.set(k, (e = { pic: G.table.giftPic(k), at: G.time })); }
      return !!e && G.time - e.at >= 1;
    });
  }

  /** Hats, glasses and neck pieces from the dress-up box that this dinosaur is not wearing. */
  _outfits(actor) {
    const G = this.game, o = actor.data.outfit ?? {};
    if (!G.opened('dress')) return [];
    return G.outfitsOwned.filter((id) => o.hat !== id && o.eyes !== id && o.neck !== id);
  }

  /** Its favourite thing, if that is in the toy box but not in the park (and the place tray is open): something to wish for. */
  _place(actor) {
    const G = this.game, id = favouriteOf(actor.data.sp);
    return id && G.opened('place') && G.decorOwned.includes(id) && !G.decor.has(id) ? id : null;
  }

  /** The toys it may wish for now: in the toy box, and not already in the park (owner: never a wish for a toy lying there, nor for bubbles still floating). */
  _toys() {
    const G = this.game;
    return G.toysOwned.filter((t) => WISH_TOYS.includes(t) && !G.items.isOut(t) && !(t === 'bubbles' && G.items.bubbles.some((b) => !b.gone)));
  }

  update(dt) {
    const G = this.game;
    // wishes rest (and their bubbles hide) while something else has the stage
    const live = G.director.free('wish') && ['play', 'visit'].includes(G.mode);
    for (let i = this.list.length - 1; i >= 0; i--) {
      const w = this.list[i], a = w.actor;
      if (a.removed) { this.list.splice(i, 1); continue; }
      // (a sleepy, a decoration or a game wish cannot be answered in the close-up: it rests there, its time standing still, #135, #217)
      const playing = !!a.script && a.script === G.together?.game; // (it plays with an old wish, #206: the bubble comes along, its time stands still)
      const show = live && !a.asleep && (!a.script || playing) && !a.data.ouch && !a.growing && !(G.mode === 'visit' && a === G.visit?.actor && (w.kind === 'sleepy' || w.kind === 'place' || w.kind === 'game'));
      if (!show) { if (w.bubble) { G.fx.clearBubble(a); w.bubble = null; } continue; }
      if (!playing) w.age += dt;
      if (w.given) { // the toy it asked for is in the park: that is what it wanted
        w.givenT = (w.givenT ?? 0) + dt;
        if (w.givenT > 7) { this._end(w, true); continue; }
      }
      if (w.age > w.ttl && !w.given && !a.busy && G.mode === 'play') { this._end(w, false); continue; } // (a given one is paid within 7 s: it never runs out under the child)
      // the bubble stays; another bubble (a "no, I eat this") may cover it for a moment
      if (!G.fx.bubbles.some((b) => b.actor === a && b.age < b.time - 0.25)) w.bubble = G.fx.bubble(a, w.icon, 1e6);
      w.actT -= dt;
      if (w.actT < 0 && G.mode === 'play' && !a.busy && !a.frozen && !a.underFinger && (a.state === 'idle' || a.state === 'sit')) { w.actT = rand(8, 12); this._act(w); } // (not under his finger: it stays, #132)
    }
    if (!live) return;
    if (G.mode !== 'play') return; // new wishes only come up in the park
    if (G.still) return; // nobody has touched the screen for a minute: the day, the clocks and new wishes wait for him (#64)
    this.dayT += dt * this.K;
    this.sessT += dt * this.K;
    this.gap -= dt * this.K;
    // the clock brings every button sooner or later, whether or not the wishes were understood
    const S = G.save;
    S.playT = (S.playT ?? 0) + dt * this.K;
    for (const key in LATEST) if (S.playT >= LATEST[key] && !G.opened(key)) { if (key === 'look' && !S.unlocked.includes('look')) S.unlocked.push('look'); G.openUp(key); }
    if (this.off || this.gap > 0 || this.asked >= this.max) return; // (off: a test asks for wishes by hand)
    if (G.together?.on) return; // (no new wish while they play a game of their own: the gap has run out, so it comes right after, #21)
    if (!this._next()) this.gap = 4;
  }

  /** Pick who asks for what. Returns the wish, or null when nobody is free. */
  _next() {
    const G = this.game;
    const intro = !!INTRO[G.save.intro ?? 0]; // (the first wishes follow each other closely, also with one dinosaur)
    const free = G.actors.filter((a) => !a.removed && !a.asleep && !a.frozen && !a.script && !a.data.ouch && !a.growing && !this.of(a) && (intro || G.time - (a.wishAt ?? -1e9) > 20 / this.K));
    if (!free.length) return null;
    // the youngest asks most often, and with two babies both do (either one growing up brings the next nest, #186)
    const youngest = Math.max(...G.actors.map((a) => a.id));
    const bag = [];
    for (const a of free) for (let i = [3, 2, 1][a.stage] + (a.id === youngest || a.stage === 0 ? 2 : 0) + (this._muddy(a) ? 3 : 0); i > 0; i--) bag.push(a); // (a muddy one: "wash me!")
    const a = pick(bag), N = a.data.needs;
    // In a new game the first wishes bring the buttons, one at a time, each at the moment its
    // reason is on screen: hungry → food, cuddle → the close-up, play → the toy box, and after
    // a good while of play: sleepy → the moon (notes/game-loop.md, "When things arrive").
    const step = INTRO[G.save.intro ?? 0];
    if (step) {
      G.save.intro = (G.save.intro ?? 0) + 1;
      G.openUp(step[0]);
      const w = this.start(a, step[1], step[1] === 'play' ? 'ball' : null);
      if (w) { w.ttl = INTRO_TIME / Math.min(this.K, 6); w.intro = true; this.gap = 1e9; } // (the next one follows soon after this one ends: see _end)
      return w;
    }
    if (!G.opened('night') && this.dayT > 100 && this.sessT > 60) { G.openUp('night'); return this.start(a, 'sleepy'); }
    let kinds = [['food', N.food], ['cuddle', N.love], ['play', N.fun]].filter(([k]) => this._can(k) && k !== a.lastWish);
    if (!kinds.length) kinds = [['food', N.food], ['cuddle', N.love], ['play', N.fun]].filter(([k]) => this._can(k));
    if (!kinds.length) return null;
    kinds.sort((x, y) => x[1] - y[1]);
    // mostly what it needs most, sometimes something else: no two days alike
    let kind = (Math.random() < 0.7 ? kinds[0] : pick(kinds))[0];
    // (a present waiting shuts the close-up, #66: no wish that only the close-up answers meanwhile; camera review)
    const cu = !G.present && !G.presentFlying;
    if (this._can('sleepy') && Math.random() < 0.6) kind = 'sleepy';
    else if (!cu) { /* the park's wishes only */ }
    else if (this._muddy(a) && this._can('wash') && Math.random() < 0.8) kind = 'wash'; // muddy for a while: the sponge (once per mud)
    else if (a.lastWish !== 'teeth' && G.opened('visit') && G.time - (a.ateAt ?? -1e9) < 90 && Math.random() < 0.2) kind = 'teeth'; // just ate what he gave it: "brush my teeth!" (owner, #57: 4 in 10 was a bit much)
    else if (a.lastWish !== 'trick' && G.opened('visit') && (G.save.tips.trick ?? 0) > 0 && Math.random() < 0.1) kind = 'trick'; // "look what I can do!" (once tricks have been seen)
    else if (a.lastWish !== 'outfit' && this._outfits(a).length && Math.random() < 0.16) kind = 'outfit'; // "I want that hat" (now and then)
    else if (a.lastWish !== 'place' && this._place(a) && Math.random() < 0.2) kind = 'place'; // "where is my pond?" (now and then, while it is tidied away)
    if (kind !== 'sleepy' && this._can('game') && Math.random() < GAME_WISH_P) kind = 'game'; // "play memory with me!" (#217: now and then, at most one per 10 minutes of play)
    return this.start(a, kind);
  }

  /** This dinosaur now wishes for this (item: which food / which toy; chosen here if left out). */
  start(actor, kind, item = null) {
    const G = this.game;
    if (this.of(actor)) return null;
    if (kind === 'food') item ??= Math.random() < 0.7 ? actor.spec.likes[0] : pick(actor.spec.likes); // mostly its favourite: "a T. rex eats meat"
    if (kind === 'play') { item ??= pick(this._toys()); if (!item) return null; } // (picked here: never one that is out already; none left: no wish. Asked by name (the first play wish, a test): as asked)
    if (kind === 'outfit') { item ??= pick(this._outfits(actor)); if (!item) return null; }
    if (kind === 'place') { item ??= this._place(actor); if (!item) return null; }
    if (kind === 'trick') item = item ? trickFor(actor.spec, item, actor.data) : pick(knownTricks(actor.spec, actor.data)); // (its own tricks: a T. rex bows, an Ankylosaurus rolls over, #83; and any it has learned, #108)
    if (kind === 'wash') { if (!actor.mud) return null; actor.mud.asked = true; }
    if (kind === 'game') {
      const S = G.save, ks = this._games(), last = S.games?.wishK;
      item ??= pick(ks.filter((k) => k !== last)); // (never the same game twice in a row: with only that one ready, no game wish)
      if (!item || !G.table?.games().includes(item)) return null;
      if (!this.pics.has(item)) this.pics.set(item, { pic: G.table.giftPic(item), at: G.time }); // (asked by name, a test: its picture now)
      S.games = S.games && typeof S.games === 'object' ? S.games : {};
      S.games.wishAt = S.playT ?? 0; S.games.wishK = item; // (the next one waits GAME_WISH_GAP of play from here)
    }
    const icon = kind === 'game' ? this.pics.get(item).pic : kind === 'wash' ? G.icon('sponge') : kind === 'cuddle' ? G.icon('pet') : kind === 'sleepy' ? G.icon('moon') : kind === 'teeth' ? G.icon('toothbrush') : kind === 'trick' ? G.icon(item) : kind === 'outfit' ? G.icons.outfit(item) : kind === 'place' ? G.icons.decor(item) : G.icon(item); // (a hungry one always shows its food: the empty bowl was too hard, owner #81)
    const N = actor.data.needs;
    if (kind === 'food') N.food = Math.min(N.food, 0.35); // really hungry: it will eat, not burp
    if (kind === 'sleepy') this.slept = true;
    const w = { kind, item, actor, icon, age: 0, ttl: WISH_TIME / Math.min(this.K, 6), actT: 0.5, bubble: null };
    this.list.push(w);
    if (['teeth', 'trick', 'wash', 'outfit'].includes(kind)) G.hud?.refreshVisit?.(); // the close-up button beckons (and goes to this one)
    if (actor === G.visit?.actor && G.mode === 'visit') G.hud.wishChanged(true);
    const pk = { food: 'food', play: 'toys', place: 'place' }[kind]; // (its pocket is open in the park: its thing comes in front, ringed, so the hand can show it)
    if (G.mode === 'play' && pk && G.hud?.open === pk && !G.hud._drag) G.hud.refreshTray(); // in the close-up: the pocket of what it wants opens, its picture beckons
    actor.lastWish = kind;
    this.gap = rand(20, 40); // the second thing never comes right on top of the first
    G.persistSoon?.();
    if (kind === 'wash') G.hud?.refreshVisit?.(); // (the close-up button shows the sponge)
    return w;
  }

  /** Muddy for a little while and not yet asked to be washed (dino/mud.js). */
  _muddy(a) { return !!a.mud && !a.mud.asked && a.mud.age > 12 && a.mud.on.length > 2; }

  /** Acting it out, now and then, so the bubble is not the only clue. */
  _act(w) {
    const G = this.game, a = w.actor;
    if (w.n === undefined) w.n = 0;
    // every other time, come to the child's side of the park to ask
    if (w.n++ % 2 === 0 && a.pos.z < G.world.bounds.rz * 0.2) {
      a.goTo(a._freeSpot(true), { then: () => { a.faceCamera(); a.setState('idle'); a.idleFor = rand(2.5, 4); w.actT = 0.2; } });
      return;
    }
    a.stop(); a.setState('idle'); a.idleFor = rand(2.5, 4); a.faceCamera();
    this.mime(w);
    if (w.kind === 'game') { G.hud?.nudgeGames?.(); return; } // (the games button wiggles: the way to the table)
    G.hint?.(w.kind === 'play' ? 'fun' : w.kind === 'sleepy' ? 'sleep' : w.kind === 'cuddle' ? 'cuddle' : w.kind === 'teeth' || w.kind === 'trick' || w.kind === 'wash' ? 'care' : w.kind === 'outfit' ? 'dress' : w.kind === 'place' ? 'place' : 'food', a);
  }

  /**
   * He tapped its thought bubble: "I want THAT", the first thing a toddler taps (#134). Nothing is done for him and
   * nothing is paid: the bubble pops, the dinosaur turns to him and acts it once, and he is shown WHERE: the pocket that
   * helps opens with the thing ringed (and the hand on it at once), a close-up wish opens its close-up, a cuddle gets
   * the stroking hand, a sleepy one the moon. A present waiting comes first (the box wobbles; the hand is on it).
   */
  showMe(a) {
    const G = this.game, H = G.hud, w = this.of(a);
    if (!w || G.mode !== 'play' || a.asleep) return false;
    G.fx.bump(a);
    G.audio.sfx('pop', { gain: 0.6 });
    if (G.present || G.presentFlying) { if (G.present?.prop) G.present.prop.wob = 0.9; G.coach.poke('present'); return true; }
    if (!a.busy && !a.frozen && !a.script) { a.stop(); a.setState('idle'); a.idleFor = 2.5; a.faceCamera(); this.mime(w); w.actT = Math.max(w.actT, 4); }
    const id = G.coach.idOf(w), C = G.coach;
    const pocket = { food: 'food', play: 'toys', place: 'place' }[w.kind];
    if (pocket) {
      if (H.open !== pocket) H.openPocket(pocket);
      if (H.open === pocket) C.poke(w.kind === 'food' ? 'feed' : 'pick', w.kind === 'food' ? `feed:glide#${id}` : `pick#${id}`);
      else H.nudge(pocket);
    } else if (['teeth', 'trick', 'outfit', 'wash'].includes(w.kind)) {
      if (G.opened('visit')) { G.select(a, true); H.foldPocket(); G.openVisit(a, 'bubble'); } else H.nudge('visit');
    } else if (w.kind === 'cuddle') C.poke('pet', `pet:wish#${id}`);
    else if (w.kind === 'sleepy') { H.foldPocket(); H.nudge('sleep'); C.poke('moon', `moon#${id}`); }
    else if (w.kind === 'game') { H.foldPocket(); if (!G.openTable(a, 'wish')) H.nudgeGames?.(); } // (#217: the table opens with it seated and its game glowing)
    return true;
  }

  /** It shows what it wishes for (a sound and a move that go with the bubble): now and then by itself, and when it is tapped. */
  mime(w) {
    const a = w.actor;
    if (w.kind === 'food') { a.say('hungry'); a.play('sniff'); } else if (w.kind === 'cuddle') { a.say('purr'); a.play('peek'); } else if (w.kind === 'play') { a.say('chirp'); a.play('hop'); } else if (w.kind === 'outfit') { a.say('chirp'); a.play('spin'); } else if (w.kind === 'place') { a.say('hungry'); a.play('peek'); } else if (w.kind === 'wash') { a.say('giggle'); a.play('shiver'); } else if (w.kind === 'teeth') { a.say('chirp'); a.play('giggle'); } else if (w.kind === 'trick') { a.say('chirp'); a.play(w.item === 'spin' ? 'spin' : 'hop'); } else if (w.kind === 'game') { a.say('chirp'); a.play('hop'); } else a.play('yawn');
  }

  /**
   * The child did this for that dinosaur. Returns true if it was what the dinosaur wished for
   * (then the wish is done and paid here; the caller pays nothing else).
   */
  did(actor, kind, item = null) {
    const w = this.of(actor);
    if (!w || w.kind !== kind) return false;
    if ((kind === 'play' || kind === 'outfit' || kind === 'place' || kind === 'trick' || kind === 'game') && item && w.item !== item) return false;
    // a toy that was lying about already: it is happy, but the star is for bringing it (like food found on the ground)
    if (kind === 'play' && !w.given) { this._end(w, false, true); return false; }
    this._end(w, true);
    return true;
  }

  /**
   * The wish goes without being done: no star, no "oh well" (#239: a game wish he did not really play; maybe he does not
   * like the game: the next game wish is another game anyway, start's wishK). Returns whether there was such a wish.
   */
  drop(actor, kind, item = null) {
    const w = this.of(actor);
    if (!w || w.kind !== kind || (item && w.item !== item)) return false;
    this._end(w, false, true);
    return true;
  }

  /** The right toy has come into the park for this dinosaur (it still has to get to it). */
  brought(item) {
    const w = this.list.find((x) => x.kind === 'play' && x.item === item && !x.given);
    if (w) w.given = true;
    return w?.actor ?? null;
  }

  /** It got what it wanted without the child working it out (food it found on the ground): no reward, no fuss. */
  quiet(actor) {
    const w = this.of(actor);
    if (w) this._end(w, false, true);
  }

  /**
   * Night falls: everybody forgets its wish. The sleepy one got what it asked for, but its star
   * waits for the morning (#62, owner: "maybe the sleep star should be given after waking up"):
   * a star that flies to the meter before it is even in its bed brought a gift box or a nest
   * into the dark. `save.sleepy` remembers who is owed it (a reload at night keeps it).
   */
  nightfall() {
    for (const w of [...this.list]) {
      if (w.kind === 'sleepy') this.game.save.sleepy = w.actor.id;
      this._end(w, false, true);
    }
    this.dayT = 0; this.slept = false;
    this.gap = rand(12, 20);
  }

  /** This dinosaur wakes up: if it was the sleepy one, its wish is paid now (hearts, a star, growth). */
  woke(actor) {
    const S = this.game.save;
    if (S.sleepy == null || S.sleepy !== actor.id || this.game.night) return false;
    S.sleepy = null;
    this._pay(actor, 'sleepy');
    return true;
  }

  /** A little while into the morning: a sleepy one that never lay down (sun right after moon) is paid too; one still in bed when it gets up. */
  morning() {
    const G = this.game, S = G.save;
    if (S.sleepy == null || G.night) return;
    const a = G.actorById(S.sleepy);
    if (!a || a.removed) { S.sleepy = null; return; } // (not in the park this morning: a reload on a smaller screen)
    if (a.asleep || a.state === 'drowsy') { G.after(1, () => this.morning(), 'morning'); return; } // (still in bed: it is paid as it gets up, not over a sleeping head)
    this.woke(a);
  }

  /** The child did it: a star and growth for that dinosaur, and it is delighted. */
  _pay(a, kind) {
    const G = this.game;
    this.done++;
    G.save.wishes = (G.save.wishes ?? 0) + 1;
    if (G.save.games && typeof G.save.games === 'object') G.save.games.stars = null; // (taking care of a dinosaur: games pay stars again, scenes/table.js GAME_STARS)
    G.fx.stars(a.centre(), 7);
    if (kind === 'sleepy') G.fx.hearts(a.bubbleAnchor(), 3); // (good morning!)
    G.audio.sfx('heart');
    if (!a.asleep && !a.frozen) a.play('cheer');
    G.reward(a, 'wish', 2, 1);
    if (kind === 'food') G.speech.say(t('likes', { name: dinoText(a.data.sp).say })); // "oh, it likes that": the two taps were right
  }

  _end(w, byChild, silent = false) {
    const G = this.game, a = w.actor, N = a.data.needs;
    const i = this.list.indexOf(w);
    if (i >= 0) this.list.splice(i, 1);
    G.hud?.refreshVisit?.(); // (whatever the door showed for this wish – a hat, a sponge, a toothbrush – goes: review of #52)
    if (w.actor === G.visit?.actor && G.mode === 'visit') G.hud.wishChanged(false); // (and stops beckoning when it is done)
    G.fx.clearBubble(a);
    a.wishAt = G.time;
    this.gap = w.intro ? rand(6, 10) : Math.max(this.gap, rand(15, 35)); // the first wishes follow each other briskly
    if (w.kind === 'food') N.food = Math.max(N.food, 0.8); else if (w.kind === 'cuddle') N.love = 1; else if (w.kind === 'play' || w.kind === 'outfit' || w.kind === 'place' || w.kind === 'game') N.fun = 1;
    if (byChild) this._pay(a, w.kind);
    else if (!silent && !a.busy && !a.frozen) {
      a.play('peek'); // "oh well" – and off it goes to help itself
    }
    G.hud?.refreshWish?.();
    if (w.kind === 'wash') G.hud?.refreshVisit?.();
  }
}
