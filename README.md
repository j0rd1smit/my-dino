# My Dino 🦖

A gentle dinosaur pet game for a three-year-old dinosaur expert. Pick an egg, help it hatch,
and look after whoever comes out: feed them, cuddle them, play ball, dress them up, put them
to bed. Care earns stars, stars bring presents, presents bring new eggs, hats and places.

- **No reading needed.** Every button is a picture; names and facts are spoken (English or Dutch).
- **Nothing can go wrong.** Nobody dies, gets hurt or is sad. Everyone is friends.
- **Real dinosaurs.** Fourteen species with believable shapes, three ages each, correct diets.
- **Private.** A static page: no accounts, no servers, no API keys, no tracking. Works offline.

Built with three.js. Models, textures, animation, sounds and music are all generated in the
browser. Apart from the icons, the only asset files are the recorded voice: every line the game
says, made in advance with an open-source voice (`tools/make-voice.mjs`).

## Play

Open the page on a tablet or phone and tap the big play button.

| | |
| --- | --- |
| Tap a dinosaur | it reacts and says who it is |
| Rub a dinosaur | cuddles |
| Hold a finger on the ground | everybody follows |
| 🍖 | food – each dinosaur only eats what its kind ate |
| ⚽ | ball, bubbles, dance music |
| 🎉 hat | dress-up |
| 🏞 | change the place, put decorations in the park |
| 🌙 / ☀️ | bedtime / morning |
| 📣 | call everyone |
| 🐾 | album of all species |
| ⭐ top left | fills up as you care; when full a present drops into the park |

### For grown-ups

Hold the small gear (top right) for a second: language, sound, music, spoken names, calling
the dinosaurs by voice (microphone loudness only – nothing is recorded), full screen, moving
the park to another device and starting over.

**Moving to another device:** open the grown-ups panel and scan the QR code with the other
device (or copy the link / save a file). Progress is stored in the browser of each device.

**Trying a situation without playing up to it:** https://jordismit.com/my-dino/dev/scenarios.html
has ready-made parks (a full valley, a waiting nest, night, everything unlocked, an old save …),
each with a QR code to scan with the tablet. They play in a separate test slot: the real park is
never touched.

**How long it lasts:** with the 60 gifts and 10 species of December 2026 (a toy about every seventh gift, the
places when they are nice to have: `src/ladder.js`), a child who answers every wish needs about **6–6½ hours of play** until everything is
unlocked (simulated runs: the last gift at 369, 380, 389 and 393 minutes; with 57 gifts single runs ranged from 6½ to 8½
hours). The first three toys come within the first hour, then one about every 50 minutes. Along the way: the first 8 species after about 1¼ hours, all ten after 3⅓–4 hours (a late nest waits until
everybody is grown up), every dinosaur grown up after about 4¼–6¼ hours, and the last of nine later binocular
sights at about 8½ hours. A child who answers fewer wishes takes longer: one who answers about half had all 60 gifts
after 9–9¾ hours (541 and 584 minutes), one who mostly ignores them 46 of the 60 after 10 hours. In 15 minutes a day that is about four to five weeks for a
keen child. After the last gift no more gift boxes come, and the park is a place to care for and play with the
family he has. Measured with `node tools/pace.mjs` (simulated children playing in 5-minute sessions and moving
between the places); a real child may well be slower. The aim is about 10 hours for a keen child, reached by adding
more later: new gifts, species and sights need no migration (see "Making it last longer" in
`notes/game-loop.md`).

**Install as an app:** "Add to Home Screen" in Safari or Chrome. It then runs full screen
and offline.

## Run locally

```sh
npm start          # http://localhost:8123 – that is all the game needs

# only for the tests and screenshot tools:
npm install && npx playwright install chromium
npm run check                 # quick source check, no browser needed (also runs before each deploy)
npm test                      # headless smoke test (server must be running)
node tools/monkey.mjs 200     # "toddler test": random taps, smears and whole-hand presses
```

There is no build step: the repository is the site.

## Publish on GitHub Pages

Every push to `main` is checked and published by `.github/workflows/deploy.yml`.

One-time switch: repository **Settings → Pages → Build and deployment → Source:
"GitHub Actions"**. Then push (or re-run the workflow from the Actions tab). A minute
later the game is at `https://<user>.github.io/<repository>/`.

- The version that is live is shown at the bottom of the grown-ups panel (commit and time).
- A new version shows on the next visit; without a connection the saved copy is used.
- `dev/review.html` on the same site is the review sheet: every species, age, pose and face as
  still pictures, for giving feedback on the models. `dev/lab.html` is the live 3-D viewer.

## For developers

Read [`notes/README.md`](notes/README.md) first – the `notes/` folder holds the design
decisions, the architecture, how the procedural dinosaurs work, lessons learned and the
roadmap.

## Licence

See [LICENSE](LICENSE). Third-party: three.js (MIT), qrcode-generator (MIT) in `vendor/`.
Voice: Piper – the English clips in `assets/voice/en/` are made with the
[Piper](https://github.com/OHF-Voice/piper1-gpl) voice *en_GB-cori-high*, trained on
public-domain LibriVox recordings; the Dutch clips in `assets/voice/nl/` with the Piper voice
*nl_BE-nathalie-medium* (CC0).

## For parents

The game has no words in it. [GUIDE.md](GUIDE.md) explains what the pictures mean and how to play it together (English and Dutch); the same page, with pictures, is inside the game: on the start screen and at the top of the grown-ups panel (hold the gear). A page with pictures is also published next to the game: [`about/`](about/index.html) (English) and [`about/nl/`](about/nl/index.html) (Dutch).
