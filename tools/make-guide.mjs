// Writes GUIDE.md from the words of the parents' page in the game (src/engine/i18n.js), so
// the two cannot drift apart.   node tools/make-guide.mjs          ← write it
//                               node tools/make-guide.mjs --check  ← fail if it is out of date (npm run check)
import { readFileSync, writeFileSync } from 'node:fs';
import { t, setLang } from '../src/engine/i18n.js';

const list = (key) => t(key).split('|');
const pairs = (key) => { const a = list(key), out = []; for (let i = 0; i + 1 < a.length; i += 2) out.push([a[i], a[i + 1]]); return out; };

function page(lang) {
  setLang(lang);
  const out = [];
  out.push(`**${t('about_lead')}** ${t('about_sub')}`, '');
  for (const [a, b] of pairs('about_badges')) out.push(`- **${a}.** ${b}.`);
  out.push('', `### ${t('guide')}`, '');
  pairs('guide_steps').forEach(([a, b], i) => out.push(`${i + 1}. **${a}.** ${b}`));
  out.push('', t('guide_wrong'), '', t('guide_out'), '', `### ${t('guide_pics')}`, '', '| | |', '| --- | --- |');
  for (const [a, b] of pairs('guide_tiles')) out.push(`| **${a}** | ${b} |`);
  out.push('', `### ${t('guide_earn')}`, '');
  for (const [a, b] of pairs('guide_earns')) out.push(`- **${a}.** ${b}`);
  out.push('', `### ${t('guide_ask')}`, '', list('guide_qs').join(' · '), '', `### ${t('guide_more')}`, '');
  for (const q of list('guide_notes')) out.push(`- ${q}`);
  return out.join('\n');
}

const text = `# My Dino — for parents / voor ouders

The game has no words in it (the players are about three). These are the words, for whoever
decides whether to hand over the tablet and for whoever plays along. The same page, with its
pictures, is in the game: on the start screen (*${(setLang('en'), t('about_open'))}*) and at the top of
the grown-ups panel (hold the gear for a second).

*Nederlands staat hieronder.*

<!-- Written by tools/make-guide.mjs from src/engine/i18n.js: change the words there, then run the tool. -->

## English

${page('en')}

## Nederlands

${page('nl')}
`;

const file = new URL('../GUIDE.md', import.meta.url);
if (process.argv.includes('--check')) {
  if (readFileSync(file, 'utf8') !== text) { console.error('GUIDE.md is out of date: run  node tools/make-guide.mjs'); process.exit(1); }
  console.log('ok – GUIDE.md matches the words in the game');
} else { writeFileSync(file, text); console.log('GUIDE.md written'); }
