// quick check of the design's memory opponent numbers
const R = Math.random, pick = (a) => a[Math.floor(R() * a.length)];
function game(n, s, q, childFirst, close = true) {
  const cards = []; for (let i = 0; i < n; i++) cards.push(i, i);
  for (let i = cards.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [cards[i], cards[j]] = [cards[j], cards[i]]; }
  const gone = new Set(), seen = new Set(); // seen: positions turned up at least once
  const sc = [0, 0]; let turn = childFirst ? 0 : 1;
  const down = () => cards.map((_, i) => i).filter((i) => !gone.has(i));
  while (gone.size < cards.length) {
    const me = turn; let pBase = 0.7 * s;
    if (close) { const d = sc[0] - sc[1]; if (d <= -2) pBase -= 0.15; if (d >= 2) pBase += 0.10; }
    const recall = me === 0 ? () => R() < q : () => R() < pBase;
    // memory: which seen face-down positions this player "remembers" this turn
    const know = new Map(); for (const i of down()) if (seen.has(i) && recall()) know.set(i, cards[i]);
    let a = null;
    const byFace = {}; for (const [i, f] of know) (byFace[f] ??= []).push(i);
    const pair = Object.values(byFace).find((x) => x.length === 2);
    const unseen = down().filter((i) => !seen.has(i));
    a = pair ? pair[0] : unseen.length ? pick(unseen) : pick(down());
    seen.add(a);
    let b;
    const m = [...know].find(([i, f]) => f === cards[a] && i !== a);
    if (m) b = m[0];
    else {
      const un2 = down().filter((i) => !seen.has(i) && i !== a);
      const seenWrong = down().filter((i) => seen.has(i) && i !== a);
      if (me === 1 && seenWrong.length && R() < 0.3 * (1 - pBase)) b = pick(seenWrong);
      else { let pool = un2.length ? un2 : down().filter((i) => i !== a); if (me === 1 && R() > s) { const miss = pool.filter((i) => cards[i] !== cards[a]); if (miss.length) pool = miss; } b = pick(pool); }
    }
    seen.add(b);
    if (cards[a] === cards[b]) { gone.add(a); gone.add(b); sc[me]++; } else turn = 1 - turn;
  }
  return sc[0] > sc[1] ? 1 : sc[0] < sc[1] ? -1 : 0;
}
const N = 20000;
console.log('win rate (ties half) of the child vs fixed s, 3 and 5 pairs, child starts half the games');
for (const q of [0, 0.3, 0.7]) for (const n of [3, 5]) {
  const row = [];
  for (const s of [0.05, 0.15, 0.3, 0.5, 0.7, 0.9]) { let w = 0; for (let k = 0; k < N; k++) { const r = game(n, s, q, k % 2 === 0); w += r === 1 ? 1 : r === 0 ? 0.5 : 0; } row.push(`s=${s}:${(100 * w / N).toFixed(0)}%`); }
  console.log(`q=${q} n=${n}  ` + row.join('  '));
}
// the adaptive run: 20 games
console.log('\n20 adaptive games (design rules), 2000 runs each');
for (const q of [0, 0.3, 0.7]) {
  let wins = 0, sEnd = 0, nEnd = {}, lossesFirst10 = 0, wins10 = 0, total = 0;
  for (let run = 0; run < 2000; run++) {
    let s = 0.15, n = 3, last = [], streak = 0;
    for (let g = 0; g < 20; g++) {
      const sPlay = streak >= 2 ? Math.max(0.05, s - 0.15) : s;
      const r = game(n, sPlay, q, g % 2 === 0);
      if (r === 1) { s += 0.05; wins++; streak = 0; } else if (r === -1) { s -= 0.10; streak++; if (g < 10) lossesFirst10++; } else { s += 0.02; streak = 0; }
      s = Math.min(0.9, Math.max(0.05, s)); total++;
      last.push(r === 1 ? 1 : r === -1 ? -1 : 0); if (last.length > 4) last.shift();
      if (last.length === 4 && last.filter((x) => x === 1).length >= 3 && n < 5) { n++; }
      else if (last.length === 4 && last.filter((x) => x === -1).length >= 3 && n > 3) { n--; }
    }
    sEnd += s; nEnd[n] = (nEnd[n] ?? 0) + 1;
  }
  console.log(`q=${q}: child won ${(100 * wins / total).toFixed(0)}% of 20 games; mean s after 20: ${(sEnd / 2000).toFixed(2)}; pairs after 20: ${JSON.stringify(nEnd)}; losses in first 10 games: ${(lossesFirst10 / 2000).toFixed(1)}`);
}
