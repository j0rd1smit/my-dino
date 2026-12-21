// Writes the part of each page's <head> that search engines and link previews read: title,
// description, canonical address, Open Graph / Twitter card, hreflang and JSON-LD. Also writes
// sitemap.xml (the list of pages for search engines).
//   node tools/make-meta.mjs           rewrite the blocks between "meta:start" and "meta:end", and sitemap.xml
//   node tools/make-meta.mjs --check   fail if a page is out of date (part of `npm run check`)
//
// THE ADDRESS OF THE GAME LIVES HERE AND NOWHERE ELSE IN THE PUBLISHED FILES. These tags need
// absolute addresses; everything else in the site is relative. If the game moves (as for #29:
// /My-dino/ → /my-dino/), change SITE, run this tool, commit. The check below fails when the
// address turns up anywhere outside the generated blocks.
// The text of the about pages themselves is written by hand in about/index.html (English) and
// about/nl/index.html (Dutch); this tool only owns their <head> block.
import { readFileSync, writeFileSync, existsSync, readdirSync, statSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const SITE = 'https://jordismit.com/my-dino/';

const SHARE = 'assets/share.jpg'; // 1200 × 630, a real screenshot (how it was made: notes/architecture.md)
const SHOTS = ['about/eggs.jpg', 'about/wish.jpg', 'about/night.jpg'];
const ABOUT = { en: 'about/', nl: 'about/nl/' };
const SITEMAP = 'sitemap.xml';

const GAME = {
  en: {
    title: 'My Dino – a gentle dinosaur game for toddlers (free, no ads)',
    description: 'A calm dinosaur pet game for children from about 3. Hatch an egg, feed and stroke the baby, watch it grow. No reading, no ads, no purchases. Free to play.',
    alt: 'Three friendly dinosaurs in a sunny park: a Triceratops, a T. rex with a party hat and a baby Stegosaurus.',
  },
  nl: {
    alt: 'Drie vrolijke dinosaurussen in een zonnig park: een Triceratops, een T. rex met een feesthoedje en een baby-Stegosaurus.',
  },
};

const PAGES = [
  {
    file: 'index.html', path: '', lang: 'en', name: 'My Dino',
    title: GAME.en.title, description: GAME.en.description, alt: GAME.en.alt,
    // One address plays in English or Dutch (it follows the device), so the game has no
    // hreflang of its own; the two about pages are each other's translation and do.
    data: {
      '@context': 'https://schema.org',
      '@type': ['VideoGame', 'WebApplication'],
      '@id': `${SITE}#game`,
      name: 'My Dino',
      alternateName: 'Mijn Dino',
      url: SITE,
      description: GAME.en.description,
      image: SITE + SHARE,
      screenshot: SHOTS.map((f) => SITE + f),
      genre: ['Virtual pet', 'Educational game'],
      applicationCategory: 'GameApplication',
      operatingSystem: 'Any',
      browserRequirements: 'A current browser with JavaScript and WebGL',
      gamePlatform: 'Web browser',
      playMode: 'https://schema.org/SinglePlayer',
      inLanguage: ['en', 'nl'],
      isAccessibleForFree: true,
      isFamilyFriendly: true,
      typicalAgeRange: '3-',
      audience: { '@type': 'PeopleAudience', suggestedMinAge: 3 },
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'EUR', availability: 'https://schema.org/InStock' },
      featureList: ['No ads', 'No purchases', 'No accounts', 'No data collection', 'Works offline', 'No reading needed', 'Spoken names and facts in English and Dutch'],
      subjectOf: { '@type': 'AboutPage', url: SITE + ABOUT.en },
    },
  },
  {
    file: 'about/index.html', path: ABOUT.en, lang: 'en', name: 'My Dino', alternates: ABOUT,
    title: 'About My Dino – a dinosaur game for toddlers, explained for parents',
    description: 'What My Dino is and what a child does in it. No ads, no purchases, no accounts, nothing leaves the device. How to play together and add it to the home screen.',
    alt: GAME.en.alt,
    data: {
      '@context': 'https://schema.org', '@type': 'AboutPage', url: SITE + ABOUT.en, inLanguage: 'en',
      name: 'About My Dino', primaryImageOfPage: SITE + SHARE, about: { '@id': `${SITE}#game` },
    },
  },
  {
    file: 'about/nl/index.html', path: ABOUT.nl, lang: 'nl', name: 'Mijn Dino', alternates: ABOUT,
    title: 'Mijn Dino – gratis dinosaurusspel voor peuters, zonder reclame',
    description: 'Een rustig dinospel voor kinderen vanaf een jaar of 3: een ei uitbroeden, de baby voeren en aaien. Zonder lezen, reclame, aankopen of account. Uitleg voor ouders.',
    alt: GAME.nl.alt,
    data: {
      '@context': 'https://schema.org', '@type': 'AboutPage', url: SITE + ABOUT.nl, inLanguage: 'nl',
      name: 'Over Mijn Dino', primaryImageOfPage: SITE + SHARE, about: { '@id': `${SITE}#game` },
    },
  },
];

const LOCALE = { en: 'en_GB', nl: 'nl_NL' };
const START = '<!-- meta:start (written by tools/make-meta.mjs: change it there, then run `node tools/make-meta.mjs`) -->';
const END = '<!-- meta:end -->';
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

function block(p) {
  const url = SITE + p.path, img = SITE + SHARE;
  const lines = [
    START,
    `<title>${esc(p.title)}</title>`,
    `<meta name="description" content="${esc(p.description)}">`,
    `<link rel="canonical" href="${url}">`,
  ];
  if (p.alternates) {
    for (const [lang, path] of Object.entries(p.alternates)) lines.push(`<link rel="alternate" hreflang="${lang}" href="${SITE + path}">`);
    lines.push(`<link rel="alternate" hreflang="x-default" href="${SITE + p.alternates.en}">`);
  }
  lines.push(
    '<meta property="og:type" content="website">',
    `<meta property="og:site_name" content="${esc(p.name)}">`,
    `<meta property="og:title" content="${esc(p.title)}">`,
    `<meta property="og:description" content="${esc(p.description)}">`,
    `<meta property="og:url" content="${url}">`,
    `<meta property="og:image" content="${img}">`,
    '<meta property="og:image:type" content="image/jpeg">',
    '<meta property="og:image:width" content="1200">',
    '<meta property="og:image:height" content="630">',
    `<meta property="og:image:alt" content="${esc(p.alt)}">`,
    `<meta property="og:locale" content="${LOCALE[p.lang]}">`,
    ...Object.keys(LOCALE).filter((l) => l !== p.lang).map((l) => `<meta property="og:locale:alternate" content="${LOCALE[l]}">`),
    '<meta name="twitter:card" content="summary_large_image">',
    `<meta name="twitter:title" content="${esc(p.title)}">`,
    `<meta name="twitter:description" content="${esc(p.description)}">`,
    `<meta name="twitter:image" content="${img}">`,
    `<meta name="twitter:image:alt" content="${esc(p.alt)}">`,
    `<script type="application/ld+json">${JSON.stringify(p.data).replace(/</g, '\\u003c')}</script>`,
    END,
  );
  return lines.join('\n  ');
}

/** The pages a search engine should know about (ours only: a sitemap may not list addresses above its own folder). */
function sitemap() {
  const rows = PAGES.map((p) => {
    const alt = p.alternates ? [...Object.entries(p.alternates), ['x-default', p.alternates.en]].map(([lang, path]) => `\n    <xhtml:link rel="alternate" hreflang="${lang}" href="${SITE + path}"/>`).join('') : '';
    return `  <url>\n    <loc>${SITE + p.path}</loc>${alt}\n  </url>`;
  });
  return `<?xml version="1.0" encoding="UTF-8"?>\n<!-- written by tools/make-meta.mjs -->\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${rows.join('\n')}\n</urlset>\n`;
}

/** Width and height of a JPEG file (from its "start of frame" header). */
function jpegSize(buf) {
  for (let i = 2; i + 9 < buf.length;) {
    if (buf[i] !== 0xff) return null;
    const marker = buf[i + 1], len = buf.readUInt16BE(i + 2);
    if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) return { h: buf.readUInt16BE(i + 5), w: buf.readUInt16BE(i + 7) };
    i += 2 + len;
  }
  return null;
}

function run(check) {
  const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
  process.chdir(root);
  const problems = [];
  const walk = (d) => readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(`${d}/${e.name}`) : [`${d}/${e.name}`]));

  let written = 0;
  for (const p of PAGES) {
    if (!existsSync(p.file)) { problems.push(`${p.file}: does not exist`); continue; }
    const text = readFileSync(p.file, 'utf8');
    const a = text.indexOf('<!-- meta:start'), b = text.indexOf(END);
    if (a < 0 || b < a) { problems.push(`${p.file}: no "<!-- meta:start … -->" … "${END}" block in the <head>`); continue; }
    const next = text.slice(0, a) + block(p) + text.slice(b + END.length);
    if (next !== text) {
      if (check) problems.push(`${p.file}: the search / share tags are out of date – run "node tools/make-meta.mjs"`);
      else { writeFileSync(p.file, next); written++; }
    }
    if (!new RegExp(`<html lang="${p.lang}"`).test(text)) problems.push(`${p.file}: expected <html lang="${p.lang}">`);
    // the address belongs in the generated block only: everything else is relative
    const rest = text.slice(0, a) + text.slice(b);
    if (rest.includes(new URL(SITE).host)) problems.push(`${p.file}: the site address is written outside the meta block; use a relative link`);
  }
  const map = sitemap();
  if (!existsSync(SITEMAP) || readFileSync(SITEMAP, 'utf8') !== map) {
    if (check) problems.push(`${SITEMAP}: out of date – run "node tools/make-meta.mjs"`);
    else { writeFileSync(SITEMAP, map); written++; }
  }
  for (const f of ['manifest.webmanifest', 'sw.js', 'css/style.css', ...walk('src')]) {
    if (readFileSync(f, 'utf8').includes(new URL(SITE).host)) problems.push(`${f}: mentions the site address; keep it in tools/make-meta.mjs only`);
  }

  // dev/ is published (scenarios, labs) but is not for search engines
  for (const f of walk('dev').filter((f) => f.endsWith('.html'))) {
    if (!/<meta name="robots" content="noindex">/.test(readFileSync(f, 'utf8'))) problems.push(`${f}: needs <meta name="robots" content="noindex"> (dev pages are not for search engines)`);
  }

  for (const f of [SHARE, ...SHOTS]) if (!existsSync(f)) problems.push(`${f}: missing (the tags point at it)`);
  if (existsSync(SHARE)) {
    const size = jpegSize(readFileSync(SHARE)), kb = statSync(SHARE).size / 1024;
    if (!size || size.w !== 1200 || size.h !== 630) problems.push(`${SHARE}: must be a 1200 × 630 JPEG (is ${size ? `${size.w} × ${size.h}` : 'not a JPEG'})`);
    if (kb > 300) problems.push(`${SHARE}: ${Math.round(kb)} kB is heavy for a link preview (aim for under 200)`);
  }

  // what is not copied by the deployment does not exist on the live site
  const flow = '.github/workflows/deploy.yml';
  const cp = existsSync(flow) ? /^\s*cp -r (.*) _site\/\s*$/m.exec(readFileSync(flow, 'utf8'))?.[1].split(/\s+/) : null;
  if (!cp) problems.push(`${flow}: could not find the "cp -r … _site/" line`);
  else for (const top of new Set([SITEMAP, SHARE, ...SHOTS, ...PAGES.map((p) => p.file)].map((f) => f.split('/')[0]))) {
    if (!cp.includes(top)) problems.push(`${flow}: "${top}" is not copied into the published site`);
  }

  if (problems.length) { console.log(`${problems.length} problem(s):\n- ${problems.join('\n- ')}`); process.exit(1); }
  console.log(check ? `ok – search and share tags of ${PAGES.length} pages and the sitemap are up to date (${SITE})` : `wrote ${written} file(s) (${SITE})`);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) run(process.argv.includes('--check'));
