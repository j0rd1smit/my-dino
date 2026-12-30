// The box a game's prize comes in (#217 decision 3; the rules: src/prizes.js). At the end of the tenth game of a kind played
// well, after the party, a small gift box lands on the board (after hide and seek: over the park). One tap opens it, like
// the park's gift boxes; it never waits for one: untouched, it opens by itself. The prize pops up out of it and goes where
// it lives: a wearable onto the friend he played with (and into the dress-up box), a decoration to the places pocket
// (its tile twinkles until he has used it: save.fresh).
//
// The prize is his before the box shows (Game.wonGame: save.unlocked, persisted): the box is only the show. Whatever cuts
// it short (the table closing, another game, another friend, night, a reload) loses nothing: finish() puts a wearable on
// at once, and a decoration is in its pocket already.
import { el } from './dom.js';
import { svgIcon } from './icons.js';
import { OUTFITS, applyOutfit } from '../dino/outfits.js';

/** Seconds after the game's end that the box lands (the party first), that it waits for a tap, and that the prize shows. */
export const PRIZE_LAND = 1.2, PRIZE_SELF = 4, PRIZE_SHOW = 1.4;

const FLY = {}; // (the flight's own timer owner: a box after it does not take it back)
const copy = (src) => { const c = document.createElement('canvas'); c.width = src.width; c.height = src.height; c.getContext('2d').drawImage(src, 0, 0); return c; };

export class PrizeBox {
  constructor(game) {
    this.game = game;
    this.cur = null; // { id, a, at, step: 'wait' | 'box' | 'open', root, given }
    this.toFly = null; // a decoration given at the table: its picture flies to the places tile once the park shows again
    this.goneAt = null; // the game time the last box went (the table's finished picture looks on from there: Table._endTogether)
  }

  /** What shows now (tests): null, or { id, step }. */
  get state() { return this.cur ? { id: this.cur.id, step: this.cur.step } : null; }

  /**
   * Prize id comes to `a` (the friend he played with) in a box. at: 'table' (over the board) or 'park' (the middle of the
   * screen). An earlier box still showing is finished first.
   */
  show(id, a, at = 'table') {
    this.finish();
    const cur = (this.cur = { id, a, at, step: 'wait', root: null, given: false });
    this.game.after(PRIZE_LAND, () => this._land(cur), this);
  }

  _land(cur) {
    if (this.cur !== cur) return;
    const G = this.game, root = el('div', 'prizebox'), box = el('div', 'pbox', svgIcon('gift'));
    root.dataset.id = cur.id; root.dataset.step = 'box';
    root.append(box);
    // over the board (its middle; a box a third of its shorter side, 96 … 180 px), else the middle of the screen
    const b = cur.at === 'table' ? G.table?.board?.getBoundingClientRect?.() : null;
    const W = innerWidth, H = innerHeight, x = b?.width ? b.left + b.width / 2 : W / 2, y = b?.height ? b.top + b.height / 2 : H * 0.48;
    const s = Math.round(Math.max(96, Math.min(180, 0.34 * Math.min(b?.width || W, b?.height || H))));
    root.style.cssText = `left:${x}px;top:${y}px;--ps:${s}px`;
    // one tap, anywhere on it: a finger on the box opens it (a palm too: nothing here can go wrong)
    root.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); this.open(); });
    G.hud.root.append(root);
    cur.root = root; cur.step = 'box';
    G.audio.sfx('plop'); G.audio.sfx('twinkle', { delay: 0.2, gain: 0.6 });
    G.after(PRIZE_SELF, () => { if (this.cur === cur && cur.step === 'box') this.open(); }, this); // (it never waits for a tap)
  }

  /** The box opens (a tap, or by itself): the prize pops up out of it. */
  open() {
    const cur = this.cur, G = this.game;
    if (!cur || cur.step !== 'box') return false;
    cur.step = 'open'; cur.root.dataset.step = 'open';
    const pic = el('div', 'ppic');
    try { const src = OUTFITS[cur.id] ? G.icons.outfit(cur.id) : G.icons.decor(cur.id); if (src) pic.append(copy(src)); } catch (e) { console.warn('a prize not drawn', e); } // (the box opens all the same: no picture, never a box left on the board)
    cur.root.append(pic);
    G.audio.sfx('pop'); G.audio.sfx('star', { delay: 0.15 });
    // (over the park the friend cheers; at the table its own end is playing, the sad after his win in full (the owner's
    // play test 2), and the box does not cut it short)
    if (G.mode !== 'table' && cur.a && !cur.a.removed && !cur.a.asleep) cur.a.play('cheer', true);
    G.after(PRIZE_SHOW, () => this._give(cur), this);
    return true;
  }

  /** The prize goes where it lives: a wearable onto the friend, a decoration to the places pocket. */
  _give(cur) {
    if (this.cur !== cur) return;
    const G = this.game, wear = !!OUTFITS[cur.id], root = cur.root;
    // (the box goes first: whatever the giving does, nothing is left on the board waiting)
    root.dataset.step = 'gone'; this.goneAt = G.time;
    G.after(0.6, () => root.remove(), root); // (its own owner: a box after it must not keep this one on the screen)
    this.cur = null;
    if (wear) this._wear(cur, true);
    else {
      cur.given = true;
      if (G.mode === 'table') this.toFly = cur.id; else this._fly(cur.id, root); // (the places tile shows in the park: from the table it flies there once the table closes)
    }
  }

  /**
   * Cut short (night; the table opening over a box from the park): a wearable goes on at once; a decoration is in its
   * pocket already (at the table its picture flies there once the park shows: parkAgain). Nothing is lost either way.
   * (At the table nothing else can cut it short: the menu, its faces and its games wait for the box, Table._afterPrize.)
   */
  finish(fly = false) {
    const cur = this.cur;
    if (!cur) return;
    this.cur = null; this.goneAt = this.game.time;
    this.game.cancel(this);
    cur.root?.remove();
    if (cur.given) return;
    if (OUTFITS[cur.id]) this._wear(cur, false);
    else { cur.given = true; if (fly || this.game.mode === 'table') this.toFly = cur.id; this.game.hud?.refreshNew?.(); } // (fly: the table opens over it; its picture flies once the park shows again)
  }

  /**
   * The table has closed and the park shows: a box still showing is done here, its wearable put on in front of him (a
   * sparkle in the park), and a decoration given at the table flies to the places tile now.
   */
  parkAgain() {
    const cur = this.cur;
    if (cur && !cur.given) {
      this.cur = null; this.game.cancel(this); cur.root?.remove();
      if (OUTFITS[cur.id]) this._wear(cur, true);
      else { cur.given = true; this.toFly = cur.id; this.game.hud?.refreshNew?.(); } // (a decoration cut short by the ✕: its picture flies to the tile all the same, the review of #217)
    }
    this.finish();
    const id = this.toFly;
    this.toFly = null;
    // (only over the park, by day: the table opened again before it, the night, a close-up the table went back to hide
    // the places tile; then the tile's twinkle alone says it is there, the review of #217: it flew across the table)
    if (id) this.game.after(0.6, () => { if (this.game.mode === 'play' && !this.game.night) this._fly(id, null); }, FLY);
  }

  _fly(id, from) {
    const G = this.game, r = from?.getBoundingClientRect?.();
    let pic = null;
    try { pic = G.icons.decor(id); } catch (e) { console.warn('a prize not drawn', e); return; } // (the tile twinkles all the same)
    G.hud.flyNew(id, pic, r?.width ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : null);
  }

  _wear(cur, show) {
    cur.given = true;
    const G = this.game, a = cur.a, o = OUTFITS[cur.id];
    G.hud?.refreshNew?.();
    if (!o || !a || a.removed || !a.data?.outfit) return; // (no friend any more: it waits in the dress-up box, his)
    a.data.outfit[o.slot] = cur.id;
    applyOutfit(a.model, a.data.outfit);
    if (show) {
      G.fx.sparkle(a.bubbleAnchor(), 12, 0.6);
      G.audio.sfx('dress');
      if (!a.asleep && G.mode !== 'table') { a.play('cheer', true); a.play('spin'); } // (at the table its own end plays on, and the menu after it: no spin over the menu)
    }
    G.persistSoon?.();
  }
}
