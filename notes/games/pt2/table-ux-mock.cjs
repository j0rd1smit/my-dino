// A visual MOCK of the proposal (page monkey-patched in the browser; no project file changed).
const { chromium } = require('/opt/node-tools/node_modules/playwright');
const OUT = '/tmp/claude-0/s/731410968978/scratchpad/games-lab/brainstorm/ux';
const patch = () => {
  const T = game.table, G = game;
  const css = document.createElement('style'); css.textContent = `
#hud[data-mode="table"] .full { opacity:.7 !important; visibility: visible !important; pointer-events:auto !important; }
#hud[data-mode="table"] .top .right { flex-direction: column-reverse; align-items: center; }
.gtable.solo .gside { display:none; }
.gtable .gfaces.col { position:absolute; display:flex; flex-wrap:wrap; justify-content:center; gap:8px; pointer-events:auto; }
.gtable .gfaces.col .gface { width: var(--fs); height: var(--fs); background:#ffffffaa; }
.gtable:not([data-phase="menu"]) .gfaces.col { display:none; }
.gtable .ggames.grid { display:grid !important; gap: var(--gg); justify-content:center; }
.gtable .ggames.grid .ggame { width: var(--gs) !important; height: var(--gs) !important; }`;
  document.head.append(css);
  const box0 = T._box.bind(T);
  const solo = () => T.kind && T.plugin && !T.plugin.turns;
  T._box = () => { const b = box0(); if (!solo()) return b; return b.stack ? { ...b, y1: 0.26 } : { ...b, x1: 0.22 }; };
  const lay0 = T.layout.bind(T);
  T.layout = () => {
    lay0();
    const W = T.root.clientWidth, H = T.root.clientHeight, B = T._box();
    const x0 = Math.round(W * B.x1 * !B.stack), y0 = Math.round(H * B.y1 * B.stack), pad = Math.max(8, H * 0.025);
    const xr = G.hud.xBtn.getBoundingClientRect(), gut = B.stack ? pad : (W - xr.left) + pad;
    T.root.classList.toggle('solo', !!solo());
    if (!T.kind) { // the menu: faces in the dinosaur's column, the games bigger in a grid
      const row = T.menu.querySelector('.gfaces') || T.root.querySelector('.gfaces.col');
      if (row) { row.classList.add('col'); T.root.append(row);
        const fs = Math.round(Math.min(64, Math.max(52, (B.stack ? W * 0.07 : W * B.x1 / 3.6))));
        row.style.setProperty('--fs', fs + 'px');
        if (B.stack) Object.assign(row.style, { left: pad + 'px', top: (y0 - fs - pad - 6) + 'px', width: 'auto' });
        else Object.assign(row.style, { left: pad + 'px', width: (x0 - 2 * pad) + 'px', bottom: pad + 'px', top: 'auto' });
      }
      const gm = T.menu.querySelector('.ggames');
      if (gm) { gm.classList.add('grid');
        const mw = W - x0 - gut - pad, mh = H - y0 - 2 * pad, n = gm.children.length, gap = Math.max(8, Math.min(18, mh * 0.03));
        let best = { s: 0, c: 1 };
        for (let c = 1; c <= n; c++) { const r = Math.ceil(n / c), s = Math.min((mw - gap * (c - 1)) / c, (mh - gap * (r - 1)) / r, 200); if (s > best.s) best = { s, c }; }
        gm.style.gridTemplateColumns = `repeat(${best.c}, ${Math.floor(best.s)}px)`; gm.style.setProperty('--gs', Math.floor(best.s * 0.94) + 'px'); gm.style.setProperty('--gg', gap + 'px');
        Object.assign(T.menu.style, { left: x0 + pad + 'px', width: mw + 'px' });
        window.__menu = { cols: best.c, size: Math.floor(best.s * 0.94), mw, mh };
      }
      return;
    }
    if (!solo() || !T.g) return;
    const bx = x0 + pad + 6, by = y0 + pad, bw = W - bx - gut, bh = H - y0 - pad * 2;
    Object.assign(T.board.style, { left: bx + 'px', top: by + 'px', width: bw + 'px', height: bh + 'px' });
    T.plugin.layout(T, bw, bh);
    if (T.kind === 'jigsaw') jig(T, bw, bh, B.stack);
    window.__board = { bx, by, bw, bh };
  };
  // the jigsaw's L layout: the frame in a corner, the loose pieces on a grid of cells 1.3 pieces wide around it, never overlapping
  function jig(T, bw, bh, stack) {
    const g = T.g, side = g.side, n = side * side, m = 12;
    let L = null;
    for (let F = Math.min(bw, bh, 620); F >= 30 * side; F -= 2) {
      const p = Math.floor(F / side), Fp = p * side, c = Math.ceil(p * 1.3);
      const fx = stack ? Math.round((bw - Fp) / 2) : m, fy = m;
      const cols = Math.floor(bw / c), rows = Math.floor(bh / c), ox = (bw - cols * c) / 2, oy = (bh - rows * c) / 2, free = [];
      for (let r = 0; r < rows; r++) for (let k = 0; k < cols; k++) { const x = ox + k * c, y = oy + r * c; if (x + c > fx - m && x < fx + Fp + m && y + c > fy - m && y < fy + Fp + m) continue; free.push([x, y]); }
      if (free.length >= n) { L = { F: Fp, p, c, fx, fy, free }; break; }
    }
    g.frame.style.left = L.fx + 'px'; g.frame.style.top = L.fy + 'px'; g.frame.style.width = g.frame.style.height = L.F + 'px';
    g.slots.forEach((s, i) => Object.assign(s.style, { left: `${L.fx + (i % side) * L.p}px`, top: `${L.fy + Math.floor(i / side) * L.p}px`, width: `${L.p}px`, height: `${L.p}px` }));
    const cells = L.free.slice(); for (let i = cells.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [cells[i], cells[j]] = [cells[j], cells[i]]; }
    g.pieces.forEach((x, k) => { const [cx, cy] = cells[k], sl = L.c - L.p; x.x = cx + sl / 2 + (Math.random() - 0.5) * sl * 0.6; x.y = cy + sl / 2 + (Math.random() - 0.5) * sl * 0.6;
      Object.assign(x.el.style, { left: x.x + 'px', top: x.y + 'px', width: L.p + 'px', height: L.p + 'px', backgroundSize: `${L.F}px ${L.F}px`, backgroundPosition: `${-x.c * L.p}px ${-x.r * L.p}px`, transform: `rotate(${(Math.random() - 0.5) * 12}deg)` }); });
    window.__jig = { F: L.F, p: L.p, free: L.free.length, n };
  }
};
(async () => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  for (const [w, h, n, lv] of [[844, 390, 'phone', 5], [1180, 820, 'tablet', 6], [820, 1180, 'upright', 6]]) {
    const p = await (await b.newContext({ viewport: { width: w, height: h } })).newPage();
    p.on('pageerror', (e) => console.log('ERR', e.message));
    await p.goto('http://localhost:8331/?try=games&autostart=1&q=1&seed=1&fixed=1&calm=weather,games&nosw=1&still=0&fast=4');
    await p.waitForFunction('window.game && game.started && game.mode === "play" && game.actors.length === 3', null, { timeout: 90000 });
    await p.evaluate(() => { game.wishes.off = true; game.openTable(game.actors.find((a) => a.data.id === 1), 'park'); });
    await p.waitForFunction('game.table.state.phase === "menu"', null, { timeout: 30000 });
    await p.waitForTimeout(1500);
    await p.evaluate(patch);
    await p.evaluate(() => { game.table.showMenu('shadow'); });
    await p.waitForTimeout(800);
    await p.screenshot({ path: `${OUT}/mock-menu-${n}.png` });
    console.log(n, 'menu', JSON.stringify(await p.evaluate(() => window.__menu)));
    for (const k of ['jigsaw', 'shadow', 'song', 'spotdiff']) {
      await p.evaluate(([k, lv]) => { game.table.palmUntil = 0; game.save.games.jigsaw = { level: lv }; game.table.start(k); game.table.frame(); }, [k, lv]);
      await p.waitForTimeout(2200);
      await p.screenshot({ path: `${OUT}/mock-${k}-${n}.png` });
      console.log(n, k, JSON.stringify(await p.evaluate(() => ({ board: window.__board, jig: window.__jig }))));
      await p.evaluate(() => { game.table.palmUntil = 0; game.table._leaveGame(); game.table.showMenu(); });
      await p.waitForTimeout(300);
    }
  }
  await b.close();
})();
