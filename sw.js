// Service worker: makes the game work offline (car rides!).
// Strategy: "network first". Every file is asked from the network (revalidated,
// so a new version shows on the very next visit) and copied into the cache; if
// the network fails or takes longer than 2.5 s, the saved copy answers instead.
// Recorded voice clips (assets/voice/<lang>/<hash>.mp3, #140) are not in the install list: the game fetches the
// clips of the language in use in the background after the start (src/engine/speech.js), and they are kept from
// there (the voice list and the manifests are in the install list). Clips of an older recording are taken out of the
// cache by speech.js once the new ones are in. A clip's name is the hash of its content, so a kept clip never goes stale: it is answered from the cache
// without asking the network (cache first). A changed line gets a new name.
// Bump VERSION when old caches must be thrown away.
const VERSION = 'my-dino-v3';
const CORE = [
  './', 'index.html', 'css/style.css', 'manifest.webmanifest', 'assets/icon.svg', 'assets/icon-192.png',
  'assets/voice/voices.json', 'assets/voice/en/manifest.json', 'assets/voice/nl/manifest.json', // (which clip says what: offline too)
  'vendor/three.min.js', 'vendor/qrcode.mjs',
  'src/main.js', 'src/game.js', 'src/ladder.js', 'src/holidays.js', 'src/prizes.js', 'src/three.js',
  'src/dino/actor.js', 'src/dino/ballplay.js', 'src/dino/build.js', 'src/dino/care.js', 'src/dino/emotes.js', 'src/dino/favourites.js', 'src/dino/growth.js', 'src/dino/learn.js', 'src/dino/meshbuilder.js', 'src/dino/model.js', 'src/dino/mud.js', 'src/dino/together.js', 'src/dino/tricks.js', 'src/dino/wishes.js', 'src/dino/ladder.js', 'src/dino/skill.js',
  'src/dino/outfits.js', 'src/dino/fit.js', 'src/dino/skin.js', 'src/dino/species.js',
  'src/engine/audio.js', 'src/engine/director.js', 'src/engine/i18n.js', 'src/engine/mic.js', 'src/engine/save.js', 'src/engine/slot.js', 'src/engine/params.js', 'src/engine/photos.js', 'src/engine/rng.js', 'src/engine/screen.js', 'src/engine/speech.js', 'src/engine/testflags.js',
  'src/scenes/lookout.js', 'src/scenes/reward.js', 'src/scenes/table.js', 'src/scenes/games/memory.js', 'src/scenes/games/ttt.js', 'src/scenes/games/index.js', 'src/scenes/games/whois.js', 'src/scenes/games/whois-deal.js', 'src/scenes/games/whois-pics.js', 'src/scenes/games/fossil-draw.js', 'src/scenes/games/jigsaw.js', 'src/scenes/games/jigsaw-pic.js', 'src/scenes/games/song.js', 'src/scenes/games/spotdiff.js', 'src/scenes/games/spotdiff-pic.js', 'src/scenes/games/connect4.js', 'src/scenes/games/hide.js', 'src/scenes/games/levels.js', 'src/dino/connect4.js', 'src/dino/memory-bot.js', 'src/dino/ttt-bot.js', 'src/dino/c4-bot.js', 'src/scenes/visit.js', 'src/ui/coach.js', 'src/ui/dom.js', 'src/ui/hud.js', 'src/ui/icons.js', 'src/ui/prize.js', 'src/scenes/games/hide-spots.js',
  'src/world/beds.js', 'src/world/decor.js', 'src/world/fx.js', 'src/world/garden.js', 'src/world/gifttoys.js', 'src/world/gifttoys2.js', 'src/world/items.js', 'src/world/props.js', 'src/world/seesaw.js', 'src/world/sights.js', 'src/world/visitors.js', 'src/world/weather.js', 'src/world/world.js',
];

const CLIP = /\/assets\/voice\/[a-z]+\/[0-9a-f]+\.mp3$/;

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(CORE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  // Only our own old caches: the game shares its origin (and so its cache storage) with the
  // rest of the website it is hosted on, whose caches are none of our business.
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k.startsWith('my-dino-') && k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  e.respondWith((async () => {
    const cache = await caches.open(VERSION);
    const hit = await cache.match(req, { ignoreSearch: req.mode === 'navigate' });
    if (hit && CLIP.test(req.url)) return hit;
    // 'no-cache' = ask the server whether the file changed (cheap "not modified" answer if not)
    const fresh = fetch(req.url, { cache: 'no-cache' }).then((res) => { if (res.ok) cache.put(req, res.clone()); return res; });
    if (!hit) return fresh;
    const res = await Promise.race([fresh.catch(() => null), new Promise((done) => setTimeout(done, 2500, null))]);
    if (res && res.ok) return res;
    e.waitUntil(fresh.catch(() => {})); // slow network: let it finish for next time
    return hit;
  })());
});
