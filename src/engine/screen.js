// Phones and the way they are held (#70). A browser may only lock the screen's orientation in full
// screen, and only some can (Chrome on Android; an iPhone cannot do either). So on a phone the tap on
// the start screen asks for full screen held sideways: where that works the picture turns and the
// browser's bars (which a small hand taps by mistake) are gone; where it does not, nothing happens and
// he turns it himself: phones are played sideways only (owner, #84). Held upright, main.js shows a
// picture of a phone turning (no words) and the game waits behind it (Game.setTurned).

/** A phone: a touch screen whose short side is under 560 px (the same line as the park of three). The device's screen, not the window: World._frame's "how much of a phone" is the window's, on purpose (notes/architecture.md, "Four lines for a phone"). */
export function isPhone() {
  const s = Math.min(window.screen?.width ?? innerWidth, window.screen?.height ?? innerHeight);
  return s < 560 && !!window.matchMedia?.('(pointer: coarse)').matches;
}

/** Can this browser go full screen at all (a grown-up's switch is only shown where it can)? */
export const canFullscreen = () => !!document.documentElement.requestFullscreen;

/**
 * Full screen, held sideways. Must be called from inside a tap (the browser's rule). Quietly does
 * nothing where it is not allowed or not possible.
 */
export function goSideways() {
  const de = document.documentElement;
  if (!de.requestFullscreen || document.fullscreenElement) return;
  try {
    de.requestFullscreen({ navigationUI: 'hide' })
      .then(() => screen.orientation?.lock?.('landscape'))
      .catch(() => {});
  } catch { /* an old browser: fine */ }
}

/** Is the page in full screen now? */
export const isFullscreen = () => !!document.fullscreenElement;

/** Full screen on or off: on goes sideways too where it can (call it from a release: the browser's rule). */
export function toggleFullscreen() {
  if (document.fullscreenElement) { try { document.exitFullscreen?.()?.catch?.(() => {}); } catch { /* fine */ } return; }
  goSideways();
}

/** The ring a grown-up's hold button fills (holdToAct): put it first inside the button. */
export const HOLD_RING = '<span class="hold"><svg viewBox="0 0 100 100" aria-hidden="true"><circle class="track" cx="50" cy="50" r="44"/><circle class="fill" cx="50" cy="50" r="44" pathLength="100"/></svg></span>';

/**
 * A grown-up's button (owner, December 2026): only a press held for `ms` counts, so a three-year-old's tap does
 * nothing. While it is held a ring fills round it, drawn well outside the button (on a phone the thumb covers the
 * button itself); when it is full the action happens at once, with a short buzz where the device can (Android; an
 * iPhone or iPad has no vibration for web pages), so the grown-up never wonders whether it was long enough. Let go
 * early: the ring runs back empty and `onShort` (a hint for the grown-up, in words; for a child it is just nothing).
 * No sound and no show either way: a tap must never be fun. A finger that slides off (more than about a fingertip)
 * lets go too. `quick()`: this time a plain tap does it, on the release (entering full screen: a browser allows that
 * only from a finger lifting, not from a timer; leaving it, or opening a page, may happen while the finger is down).
 * Owner, 23 Dec 2026: "not clear when you pressed long enough … especially on phone where my thumb covers the button".
 */
export function holdToAct(b, action, { ms = 1300, onShort = null, quick = null } = {}) {
  let t0 = 0, down = false, fast = false, fired = false, raf = 0, x0 = 0, y0 = 0, p = 0;
  const fill = (v) => { p = v; const f = b.querySelector('.hold .fill'); if (f) f.style.strokeDashoffset = String(100 * (1 - v)); };
  const stopAnim = () => { cancelAnimationFrame(raf); raf = 0; };
  const drain = () => { // (the ring runs back: a quarter of a second from where it was)
    stopAnim(); const from = p, s0 = performance.now();
    const go = () => { const k = Math.min(1, (performance.now() - s0) / 250); fill(from * (1 - k)); if (k < 1) raf = requestAnimationFrame(go); else { raf = 0; b.classList.remove('holding'); } };
    raf = requestAnimationFrame(go);
  };
  const fire = () => {
    fired = true; stopAnim(); fill(1);
    b.classList.add('done'); setTimeout(() => { b.classList.remove('done', 'holding'); fill(0); }, 450);
    try { navigator.vibrate?.(25); } catch { /* no buzz here */ }
    action();
  };
  // (performance.now(), not the frame's own timestamp: that one can lag behind the clock the press started on, and the
  // ring then never fills – the smoke test's page showed it)
  const tick = () => { const k = (performance.now() - t0) / ms; if (k >= 1) { fire(); return; } fill(Math.max(0, k)); raf = requestAnimationFrame(tick); };
  const cancel = (hint) => {
    if (!down) return;
    down = false;
    if (fired || fast) return;
    drain();
    if (hint) onShort?.();
  };
  b.addEventListener('pointerdown', (e) => {
    e.preventDefault(); e.stopPropagation();
    stopAnim(); b.classList.remove('done');
    down = true; fired = false; fast = !!quick?.(); t0 = performance.now(); x0 = e.clientX; y0 = e.clientY;
    try { b.setPointerCapture?.(e.pointerId); } catch { /* fine */ }
    if (fast) return;
    b.classList.add('holding'); fill(0);
    raf = requestAnimationFrame(tick);
  });
  b.addEventListener('pointermove', (e) => { if (down && Math.hypot(e.clientX - x0, e.clientY - y0) > 40) cancel(false); });
  b.addEventListener('pointerup', (e) => {
    e.preventDefault(); e.stopPropagation();
    if (!down) return;
    if (fast) { down = false; action(); return; }
    if (!fired && performance.now() - t0 >= ms) { down = false; fire(); return; } // (a busy page may draw its last frame late: the time held decides)
    cancel(true);
  });
  b.addEventListener('pointercancel', () => cancel(false));
  b.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); });
  b.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); action(); } });
}
