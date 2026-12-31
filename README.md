# My Dino 🦖

A gentle dinosaur pet game for a three-year-old dinosaur expert. Pick an egg, help it hatch,
and look after whoever comes out: feed them, cuddle them, play ball, dress them up, put them
to bed. Care earns stars, stars bring presents, presents bring new eggs, hats and places.

- **No reading needed.** Every button is a picture; names and facts are spoken (English or Dutch).
- **Nothing can go wrong.** Nobody dies, gets hurt or is sad. Everyone is friends.
- **Real dinosaurs.** Sixteen species with believable shapes, three ages each, correct diets.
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

**How long it lasts:** with the 90 gifts, 16 species, 6 places and 14 later binocular sights of 27 December 2026
(`src/ladder.js`; from the 61st gift on each box costs a little more, `boxPrice`), a child who answers every wish has
every gift after about **10½ hours of play** (one simulated run: gift box 60 at about 6 hours, box 84 at 561 minutes,
the volcano island with box 86 at 581, box 90 at 628; the 60 gifts alone took 6–6½ hours). The jungle (the fifth place)
comes with the 65th gift, at about 6¼ hours. After the last gift the eggs and the sights keep coming, further apart, up
to about 12½ hours; the longest stretch without anything new was about 45 minutes. Earlier measurements (60 gifts, 10 species): a child who answers
about half the wishes had all 60 gifts after 9–9¾ hours, one who mostly ignores them 46 of the 60 after 10 hours. In
15 minutes a day the gifts alone last about a month for a keen child. Measured with `node tools/pace.mjs 780 1 keen`
(simulated children playing in 5-minute sessions and moving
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

My Dino is shared under the [PolyForm Noncommercial License 1.0.0](LICENSE): anyone may play it,
read the code, learn from it and change it for a noncommercial purpose (for themselves, a family,
a school or a charity), but not use it commercially. The license text is what counts.
Versions published before 31 December 2026 (up to and including commit `a3b064e`) were shared
under the MIT License.

Third-party parts keep their own licenses: three.js (MIT) and qrcode-generator (MIT) in `vendor/`.
Voice: Piper – the English clips in `assets/voice/en/` are made with the
[Piper](https://github.com/OHF-Voice/piper1-gpl) voice *en_GB-cori-high*, trained on
public-domain LibriVox recordings; the Dutch clips in `assets/voice/nl/` with the Piper voice
*nl_BE-nathalie-medium* (CC0).

## For parents

The game has no words in it. [GUIDE.md](GUIDE.md) explains what the pictures mean and how to play it together (English and Dutch); the same page, with pictures, is inside the game: on the start screen and at the top of the grown-ups panel (hold the gear). A page with pictures is also published next to the game: [`about/`](about/index.html) (English) and [`about/nl/`](about/nl/index.html) (Dutch).
