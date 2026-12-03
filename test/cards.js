// Test-only page: draws both Share Cards through the template's own renderer and shows them as images.
// Usage: node test/cards.js <out-dir>   Writes cards-full.html and cards-long.html (sample.js variants).
// No <out-dir> writes to a fresh temp directory (never into the repo; `node --test` runs this file bare).
import { writeFileSync, mkdirSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildPage } from '../bin/cc-unwrapped.js';
import { variants } from './sample.js';

// Runs inside the template's closure, after the player starts, so it reaches drawCard.
const snippet = `
  document.getElementById('stage').style.display = 'none';
  document.documentElement.style.overflow = document.body.style.overflow = 'auto';
  document.body.style.height = 'auto';
  [[1080, 1920], [1080, 1080]].forEach(function (d) {
    var img = new Image();
    img.src = drawCard(stats.card, d[0], d[1]).toDataURL('image/png');
    img.style.cssText = 'width:' + d[0] / 2 + 'px;margin:10px;vertical-align:top';
    document.body.appendChild(img);
  });
`;

export function cardsPage(stats) {
  const html = buildPage(stats);
  const tail = 'fromHash();\n})();';
  if (!html.includes(tail)) throw new Error('template tail changed; update test/cards.js');
  return html.replace(tail, () => 'fromHash();' + snippet + '})();');
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const dir = process.argv[2] ?? mkdtempSync(join(tmpdir(), 'ccu-cards-'));
  mkdirSync(dir, { recursive: true });
  for (const name of ['full', 'long']) {
    const file = join(dir, `cards-${name}.html`);
    writeFileSync(file, cardsPage(variants[`sample-${name}`]));
    console.log(file);
  }
}
